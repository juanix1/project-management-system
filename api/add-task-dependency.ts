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
 const taskId=typeof req.body?.task_id==="string"?req.body.task_id:"",dependsOn=typeof req.body?.depends_on_task_id==="string"?req.body.depends_on_task_id:"";
 if(!/^[0-9a-f-]{36}$/i.test(taskId)||!/^[0-9a-f-]{36}$/i.test(dependsOn)||taskId===dependsOn)return res.status(400).json({error:"Choose two different valid tasks."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT workspace_id,role FROM public.memberships WHERE auth_user_id=${userId} AND workspace_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select a workspace before adding dependencies.":"Workspace membership required."});
  if(!["owner","admin","manager"].includes(m[0].role))return res.status(403).json({error:"Your role cannot change task dependencies."});
  const targets=await sql`SELECT t.id,t.project_id,t.status FROM public.tasks t JOIN public.projects p ON p.id=t.project_id WHERE t.id IN (${taskId},${dependsOn}) AND p.workspace_id=${m[0].workspace_id}`;
  if(targets.length!==2||targets[0].project_id!==targets[1].project_id)return res.status(400).json({error:"Both tasks must belong to the same project in this workspace."});
  const dependent=targets.find((t:any)=>t.id===taskId);if(dependent?.status==="done"||dependent?.status==="cancelled")return res.status(409).json({error:"Completed or cancelled tasks cannot receive new prerequisites."});
  const rows=await sql`WITH RECURSIVE guard AS MATERIALIZED (SELECT pg_advisory_xact_lock(hashtextextended(${m[0].workspace_id}::text,0))), reachable(id) AS (SELECT depends_on_task_id FROM public.task_dependencies WHERE task_id=${dependsOn} UNION SELECT td.depends_on_task_id FROM public.task_dependencies td JOIN reachable r ON td.task_id=r.id), inserted AS (INSERT INTO public.task_dependencies(task_id,depends_on_task_id) SELECT ${taskId},${dependsOn} FROM guard WHERE NOT EXISTS(SELECT 1 FROM reachable WHERE id=${taskId}) ON CONFLICT(task_id,depends_on_task_id) DO NOTHING RETURNING task_id,depends_on_task_id), event AS (INSERT INTO public.activity_events(workspace_id,actor_user_id,entity_type,entity_id,action,details) SELECT ${m[0].workspace_id},${userId},'task',task_id,'dependency_added',jsonb_build_object('depends_on_task_id',depends_on_task_id) FROM inserted RETURNING id) SELECT * FROM inserted`;
  if(!rows.length){const existing=await sql`SELECT 1 FROM public.task_dependencies WHERE task_id=${taskId} AND depends_on_task_id=${dependsOn}`;if(existing.length)return res.status(200).json({dependency:{task_id:taskId,depends_on_task_id:dependsOn},unchanged:true});return res.status(409).json({error:"That dependency would create a circular task chain."});}
  return res.status(201).json({dependency:rows[0]});
 }catch{return res.status(503).json({error:"Task dependency could not be saved."});}
}