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
 const taskId=typeof req.body?.task_id==="string"?req.body.task_id:"",assignee=req.body?.assignee_user_id===null?null:(typeof req.body?.assignee_user_id==="string"?req.body.assignee_user_id:"");
 if(!/^[0-9a-f-]{36}$/i.test(taskId)||(assignee!==null&&assignee.length>128))return res.status(400).json({error:"Choose a valid task and assignee, or clear the assignment."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT workspace_id,role FROM public.memberships WHERE auth_user_id=${userId} AND workspace_id=${selectedWorkspaceId} AND workspace_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select a workspace before assigning tasks.":"Workspace membership required."});
  if(!["owner","admin","manager"].includes(m[0].role))return res.status(403).json({error:"Only workspace owners, administrators and managers can assign tasks."});
  const rows=await sql`WITH target AS (SELECT t.id,t.assignee_user_id FROM public.tasks t JOIN public.projects p ON p.id=t.project_id WHERE t.id=${taskId} AND p.workspace_id=${m[0].workspace_id} FOR UPDATE OF t), valid_assignee AS (SELECT auth_user_id FROM public.memberships WHERE workspace_id=${m[0].workspace_id} AND auth_user_id=${assignee}), changed AS (UPDATE public.tasks t SET assignee_user_id=${assignee} FROM target x WHERE t.id=x.id AND (${assignee}::text IS NULL OR EXISTS(SELECT 1 FROM valid_assignee)) RETURNING t.id,t.title,t.assignee_user_id,x.assignee_user_id AS previous_assignee), activity AS (INSERT INTO public.activity_events(workspace_id,actor_user_id,entity_type,entity_id,action,details) SELECT ${m[0].workspace_id},${userId},'task',id,'assignee_changed',jsonb_build_object('from',previous_assignee,'to',assignee_user_id) FROM changed RETURNING id) SELECT * FROM changed`;
  if(!rows.length)return res.status(400).json({error:"Task not found in this workspace, or the selected assignee is not a workspace member."});
  return res.status(200).json({task:rows[0]});
 }catch{return res.status(503).json({error:"Task assignment could not be saved. Please try again."});}
}