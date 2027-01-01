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
 const projectId=typeof req.body?.project_id==="string"?req.body.project_id:"",name=typeof req.body?.name==="string"?req.body.name.trim():"",due=req.body?.due_date?String(req.body.due_date):null;
 if(!/^[0-9a-f-]{36}$/i.test(projectId)||name.length<2||name.length>160||(due&&!/^\d{4}-\d{2}-\d{2}$/.test(due)))return res.status(400).json({error:"Enter a project and milestone name with a valid optional due date."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT workspace_id,role FROM public.memberships WHERE auth_user_id=${userId} AND workspace_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select a workspace before creating milestones.":"Workspace membership required."});
  if(!["owner","admin","manager"].includes(m[0].role))return res.status(403).json({error:"Your role cannot create milestones."});
  const rows=await sql`INSERT INTO public.milestones(project_id,name,due_date) SELECT p.id,${name},${due}::date FROM public.projects p WHERE p.id=${projectId} AND p.workspace_id=${m[0].workspace_id} AND p.status NOT IN ('completed','archived') RETURNING id,project_id,name,due_date,status`;
  if(!rows.length)return res.status(404).json({error:"Active project not found in this workspace."});
  return res.status(201).json({milestone:rows[0]});
 }catch{return res.status(503).json({error:"Milestone could not be created."});}
}