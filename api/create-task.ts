import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL, issuer=process.env.NEON_AUTH_ISSUER, databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
const clean=(v:unknown,min=1,max=200)=>typeof v==="string"&&v.trim().length>=min&&v.trim().length<=max?v.trim():null;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization, token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;
 try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw new Error();userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const body=req.body&&typeof req.body==="object"?req.body:{};
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl);
  const memberships=await sql`SELECT workspace_id AS scope_id, role FROM public.memberships WHERE auth_user_id=${userId} AND workspace_id=${selectedWorkspaceId} LIMIT 2`;
  if(memberships.length!==1)return res.status(memberships.length?409:403).json({error:memberships.length?"Select a workspace before creating tasks.":"Workspace membership required."});
  if(!["owner","admin","manager","member"].includes(memberships[0].role))return res.status(403).json({error:"Your workspace role cannot perform this operation."});
  const scopeId=memberships[0].scope_id;
  
  const projectId=clean(body.project_id,36,36),title=clean(body.title,2,200),description=body.description?clean(body.description,1,1200):null,milestoneId=body.milestone_id?clean(body.milestone_id,36,36):null,priority=["low","normal","high","urgent"].includes(body.priority)?body.priority:"normal",due=body.due_at?clean(body.due_at,10,40):null;
  if(!projectId||!title)return res.status(400).json({error:"Choose a project and enter a task title."});
  const project=await sql`SELECT id FROM public.projects WHERE id=${projectId} AND workspace_id=${scopeId} AND status NOT IN ('completed','archived')`;
  if(!project.length)return res.status(400).json({error:"Choose an active project in this workspace."});
  if(milestoneId){const milestone=await sql`SELECT id FROM public.milestones WHERE id=${milestoneId} AND project_id=${projectId} AND status='open'`;if(!milestone.length)return res.status(400).json({error:'Choose an open milestone in this project.'});}
  const rows=await sql`INSERT INTO public.tasks(project_id,milestone_id,title,description,status,priority,assignee_user_id,due_at) VALUES(${projectId},${milestoneId},${title},${description},'todo',${priority},${userId},${due}) RETURNING id,title,status,priority,due_at`;
  return res.status(201).json({task:rows[0]});
 }catch(error){
  if(error&&typeof error==="object"&&"code" in error&&(error as any).code==="23505")return res.status(409).json({error:"A duplicate or conflicting record already exists."});
  return res.status(503).json({error:"The operation could not be completed. Please check the details and try again."});
 }
}
