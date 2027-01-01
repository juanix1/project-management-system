import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
const issuer = process.env.NEON_AUTH_ISSUER;
const databaseUrl = process.env.DATABASE_URL;
const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;

export default async function handler(request: any, response: any) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }
  const authorization = request.headers.authorization;
  const token = typeof authorization === "string" && authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return response.status(401).json({ error: "Authentication required." });
  if (!jwks || !issuer || !databaseUrl) return response.status(503).json({ error: "Overview is not configured." });
  let userId: string;
  try {
    const verified = await jwtVerify(token, jwks, { issuer });
    if (typeof verified.payload.sub !== "string" || !verified.payload.sub) return response.status(401).json({ error: "Invalid session identity." });
    userId = verified.payload.sub;
  } catch {
    return response.status(401).json({ error: "Session is invalid or expired." });
  }
  const selectedWorkspaceId = typeof request.headers["x-workspace-id"] === "string" ? request.headers["x-workspace-id"] : "";
  if (!selectedWorkspaceId) return response.status(400).json({ error: "Select an active workspace." });
  try {
    const sql = neon(databaseUrl);
    const memberships = await sql`SELECT workspace_id AS scope_id, role FROM public.memberships WHERE auth_user_id = ${userId} AND workspace_id = ${selectedWorkspaceId} LIMIT 2`;
    if (memberships.length !== 1) return response.status(403).json({ error: "The selected workspace is not available to this account." });
    const scopeId = memberships[0].scope_id;
    const [projects, tasks, recent] = await Promise.all([
      sql`SELECT COUNT(*) FILTER (WHERE status = 'active')::int AS active, COUNT(*)::int AS total FROM public.projects WHERE workspace_id = ${scopeId}`,
      sql`SELECT COUNT(*) FILTER (WHERE t.status = 'in_progress')::int AS moving, COUNT(*) FILTER (WHERE t.due_at >= now() AND t.due_at < now() + interval '7 days' AND t.status NOT IN ('done','cancelled'))::int AS due_soon FROM public.tasks t JOIN public.projects p ON p.id = t.project_id WHERE p.workspace_id = ${scopeId}`,
      sql`SELECT t.title, p.code, t.status, t.priority, t.due_at FROM public.tasks t JOIN public.projects p ON p.id = t.project_id WHERE p.workspace_id = ${scopeId} ORDER BY t.created_at DESC LIMIT 6`
    ]);
        const [projectOptions, assignableTasks, memberOptions, milestoneOptions] = await Promise.all([
      sql`SELECT id, code, name FROM public.projects WHERE workspace_id = ${scopeId} AND status NOT IN ('completed','archived') ORDER BY name LIMIT 100`,
      sql`SELECT t.id, t.title, p.code AS project_code FROM public.tasks t JOIN public.projects p ON p.id=t.project_id WHERE p.workspace_id=${scopeId} AND t.status NOT IN ('done','cancelled') ORDER BY t.created_at DESC LIMIT 200`,
      ["owner","admin","manager"].includes(memberships[0].role) ? sql`SELECT auth_user_id, role FROM public.memberships WHERE workspace_id=${scopeId} ORDER BY role,auth_user_id LIMIT 200` : sql`SELECT auth_user_id, role FROM public.memberships WHERE workspace_id=${scopeId} AND auth_user_id=${userId}`,
      sql`SELECT m.id,m.project_id,m.name,m.due_date,p.code AS project_code FROM public.milestones m JOIN public.projects p ON p.id=m.project_id WHERE p.workspace_id=${scopeId} AND m.status='open' ORDER BY m.due_date NULLS LAST,m.name LIMIT 200`
    ]);
    return response.status(200).json({ metrics: [["Active projects", String(projects[0].active), projects[0].total+" total projects"], ["Tasks in progress", String(tasks[0].moving), "Across your projects"], ["Due this week", String(tasks[0].due_soon), "Open tasks approaching deadline"]], records: recent.map((r:any)=>[r.code, r.title, r.due_at?new Date(r.due_at).toLocaleDateString("en-KE"):r.priority, r.status]) , projects: projectOptions, assignableTasks, members: memberOptions, milestones: milestoneOptions});
  } catch {
    return response.status(503).json({ error: "Workspace overview could not be loaded." });
  }
}
