import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const taskId=typeof req.body?.task_id==="string"?req.body.task_id:"",body=typeof req.body?.body==="string"?req.body.body.trim():"";
 if(!/^[0-9a-f-]{36}$/i.test(taskId)||body.length<1||body.length>5000)return res.status(400).json({error:"Choose a task and enter a comment of up to 5,000 characters."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT workspace_id,role FROM public.memberships WHERE auth_user_id=${userId} AND workspace_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select a workspace before commenting.":"Workspace membership required."});
  if(!["owner","admin","manager","member"].includes(m[0].role))return res.status(403).json({error:"Your role cannot comment on tasks."});
  const rows=await sql`WITH target AS (SELECT t.id,p.workspace_id FROM public.tasks t JOIN public.projects p ON p.id=t.project_id WHERE t.id=${taskId} AND p.workspace_id=${m[0].workspace_id}), created AS (INSERT INTO public.task_comments(task_id,author_user_id,body) SELECT id,${userId},${body} FROM target RETURNING id,task_id,author_user_id,body,created_at), activity AS (INSERT INTO public.activity_events(workspace_id,actor_user_id,entity_type,entity_id,action,details) SELECT ${m[0].workspace_id},${userId},'task',task_id,'comment_added',jsonb_build_object('comment_id',id) FROM created RETURNING id) SELECT c.* FROM created c`;
  if(!rows.length)return res.status(404).json({error:"Task not found in this workspace."});
  return res.status(201).json({comment:rows[0]});
 }catch{return res.status(503).json({error:"The task comment could not be saved. Please try again."});}
}