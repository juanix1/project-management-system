import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
const allowed=["backlog","todo","in_progress","blocked","done","cancelled"];
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const taskId=typeof req.body?.task_id==="string"?req.body.task_id:"",status=typeof req.body?.status==="string"?req.body.status:"";
 if(!/^[0-9a-f-]{36}$/i.test(taskId)||!allowed.includes(status))return res.status(400).json({error:"Choose a valid task and status."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT workspace_id,role FROM public.memberships WHERE auth_user_id=${userId} AND workspace_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select a workspace before updating tasks.":"Workspace membership required."});
  if(!["owner","admin","manager","member"].includes(m[0].role))return res.status(403).json({error:"Your role cannot update tasks."});
  const rows=await sql`WITH target AS (SELECT t.id,t.status AS old_status,p.workspace_id FROM public.tasks t JOIN public.projects p ON p.id=t.project_id WHERE t.id=${taskId} AND p.workspace_id=${m[0].workspace_id} FOR UPDATE OF t), changed AS (UPDATE public.tasks t SET status=${status} FROM target x WHERE t.id=x.id AND x.old_status<>${status} AND (${status}<>'done' OR NOT EXISTS(SELECT 1 FROM public.task_dependencies td JOIN public.tasks dependency ON dependency.id=td.depends_on_task_id WHERE td.task_id=t.id AND dependency.status<>'done')) RETURNING t.id,t.title,t.status,x.workspace_id,x.old_status), event AS (INSERT INTO public.activity_events(workspace_id,actor_user_id,entity_type,entity_id,action,details) SELECT workspace_id,${userId},'task',id,'status_changed',jsonb_build_object('from',old_status,'to',status) FROM changed RETURNING id) SELECT id,title,status FROM changed`;
  if(!rows.length){const found=await sql`SELECT t.status,EXISTS(SELECT 1 FROM public.task_dependencies td JOIN public.tasks dependency ON dependency.id=td.depends_on_task_id WHERE td.task_id=t.id AND dependency.status<>'done') AS has_blockers FROM public.tasks t JOIN public.projects p ON p.id=t.project_id WHERE t.id=${taskId} AND p.workspace_id=${m[0].workspace_id}`;if(!found.length)return res.status(404).json({error:"Task not found in this workspace."});if(status==="done"&&found[0].has_blockers)return res.status(409).json({error:"Complete all prerequisite tasks before marking this task done."});return res.status(200).json({task:{id:taskId,status:found[0].status},unchanged:true});}
  return res.status(200).json({task:rows[0]});
 }catch{return res.status(503).json({error:"Task status could not be updated. Please try again."});}
}