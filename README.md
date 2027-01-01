# Waypoint — Project Management System

A multi-tenant project delivery workspace for project planning, task ownership, status tracking, collaboration, milestones and task dependencies.

## Current capabilities
- Neon Auth sign-in and server-side JWT verification.
- Tenant/workspace-scoped projects, tasks and members.
- Project creation with date validation.
- Task creation with priority and due date.
- Task states: backlog, todo, in progress, blocked, done and cancelled.
- Task comments and activity events.
- Assignment/unassignment by authorised owners, admins and managers.
- Assignee must be a member of the same workspace.
- Project milestones and task-to-milestone linking.
- Task dependencies limited to tasks in the same project/workspace.
- Recursive dependency check rejects circular chains.
- Task completion is blocked while prerequisite tasks remain unfinished.

## Typical workflow
1. Create a project and define milestones.
2. Add tasks with priority, due date and optional milestone.
3. Assign tasks to workspace members.
4. Link prerequisite tasks to represent delivery dependencies.
5. Collaborate through comments and activity events.
6. Update task status; a task cannot be marked done while its dependencies are open.

## Roles and security
Protected APIs verify Neon Auth JWTs and scope records to the user's workspace. Owners/admins/managers control project and assignment operations; workspace membership is validated for assignees. Multiple workspace memberships currently fail closed pending an explicit workspace selector.

## Technology
React, TypeScript, Vite, serverless TypeScript API routes, Neon Postgres and Neon Auth. PostgreSQL recursive CTEs and advisory/row locks support dependency integrity and concurrent updates.

## Local development
Requirements: Node.js 22+ and npm.

```bash
git clone https://github.com/juanix1/project-management-system.git
cd project-management-system
npm install
npm run dev
npm run build
```

## Environment variables
- `VITE_NEON_AUTH_URL` — browser-facing Neon Auth endpoint.
- `DATABASE_URL` — server-only Neon Postgres connection string.
- `NEON_AUTH_JWKS_URL` — token verification JWKS URL.
- `NEON_AUTH_ISSUER` — expected JWT issuer.

Use this project's dedicated Neon development branch. Keep all database secrets server-side.

## API overview
- `POST /api/create-record` — create supported project records.
- `POST /api/create-task` — create a task under a workspace project.
- `POST /api/update-task-status` — update task status with dependency checks.
- `POST /api/create-task-comment` — add a task comment and activity event.
- `POST /api/assign-task` — assign/unassign a task.
- `POST /api/add-task-dependency` — add a validated task dependency.
- Milestone creation is available through the project workspace API/UI.

Protected endpoints require a valid bearer token and enforce role, workspace and membership checks.

## Verification and limitations
The current development branch passed production build checks and selected SQL planning checks. Authenticated multi-user browser testing, notification delivery and complete permission/tenant isolation testing remain outstanding.

## Planned work
Due-date notifications and reminders; richer timelines/boards and reporting; file attachments; workload/capacity planning; configurable project templates; explicit workspace selector; automated API/security tests and end-to-end collaboration testing.

## Project status
Active development on `development`; production deployment is pending.

## Workspace selection and automated checks

After sign-in, the application loads the user's workspace memberships and displays a workspace selector with each workspace name and role. Protected interface requests send the active workspace in the `x-workspace-id` header. Protected API handlers verify the bearer token, require exactly one membership matching the selected workspace, and use the verified membership scope for tenant-owned data operations. Missing or non-member workspace selections fail closed.

GitHub Actions runs on pushes to `development` and pull requests targeting `development`. It runs the workspace security regression checks, the TypeScript/Vite production build, and a local built-application HTTP smoke test. These automated checks do not replace authenticated end-to-end tests against a live Neon database.
