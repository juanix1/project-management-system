# First operational implementation

Waypoint — live dashboard reads projects and task delivery status; authorized users can create projects with date validation. Create endpoint: `POST /api/create-record` (projects). Roles: owner, admin, manager.

## Shared security controls

- Browser requests carry the signed-in user's Neon Auth bearer token.
- Server routes verify the token signature and issuer against the project's Neon Auth JWKS.
- The server resolves the user's membership in the product's own Neon development database.
- Queries and inserts are scoped to that membership's organisation or workspace.
- Create routes enforce product-specific membership roles and validate submitted fields.
- Database credentials remain server-side; no database secret is sent to the browser.

## Verification status

SQL query shapes and insert column sets were checked against the existing development-branch PostgreSQL schemas with non-executing EXPLAIN statements. The newest frontend and API changes still require a successful Vercel preview build and authenticated browser testing before they can be called deployed or end-to-end verified.

## Next-stage operational endpoint

`POST /api/create-task` creates a task under an active workspace project, assigns it to the signed-in member and validates priority. Task status transitions, comments and dependencies remain to be added.

The new endpoint is committed on the development branch. It has not yet been deployed or browser-tested; the current verification is limited to schema inspection and non-executing SQL planning checks.

## Interface connection

The dashboard now includes a task form populated from active projects and supports priority and due date.

The form and API are committed to the development branch. The current deployment quota still prevents a fresh preview build, so this interface change has not yet been browser-tested.

## Task workflow

`POST /api/update-task-status` now supports the defined task states (`backlog`, `todo`, `in_progress`, `blocked`, `done`, `cancelled`). It scopes the task through its project/workspace, locks the target task during the update and writes an `activity_events` record for a real status change. Multi-workspace accounts fail closed until an explicit workspace selector is implemented. Deployment and authenticated browser verification are still pending.


## Task collaboration

`POST /api/create-task-comment` stores task comments within the selected workspace and writes an activity event. Owners, administrators, managers and members can comment; guests are read-only. The API is not yet wired to a comments panel or browser-tested.


## Task assignment

`POST /api/assign-task` lets owners, administrators and managers assign or unassign tasks. A selected assignee must be a member of the same workspace, and every change is recorded in the activity feed. The assignment API still needs a UI control and runtime tests.


## Task assignment interface
- Managers, admins and owners can assign open tasks to workspace members from the project workspace.
- The UI uses the protected `POST /api/assign-task` endpoint; the API validates the task's project workspace and the assignee's workspace membership and records an activity event.
- The overview now fails closed for multiple workspace memberships and exposes tenant-scoped task/member options.


## Build verification (1 January 2027)
- The current development-branch frontend completed its production build in an isolated Node 22 build sandbox.
- This confirms frontend compilation and bundling only; authenticated browser workflows, API runtime behaviour and provider integrations still require separate verification.
- The latest source is committed on `development`. A fresh Vercel preview deployment remains subject to the team's daily deployment quota; no new deployment is claimed here.


## Milestones and task dependencies
- Added project milestone creation, exposed open milestones in the workspace and allowed tasks to be linked to a milestone in the same project.
- Added `POST /api/add-task-dependency`. It only links tasks in the same project/workspace, serializes dependency changes with a workspace advisory lock and rejects circular dependency chains.
- Task completion is now blocked while any prerequisite task is not done. Completed/cancelled tasks cannot receive new prerequisites.
- Fixed task creation to fail closed when a user belongs to multiple workspaces rather than silently selecting the first.
- The dependency and completion SQL statements passed non-executing PostgreSQL EXPLAIN checks. A fresh frontend build and authenticated browser workflow test remain outstanding.


## Latest development build verification (1 January 2027)
- The milestone and dependency workflow passed `npm install --no-audit --no-fund` and `npm run build` in a Node 22 sandbox. This confirms frontend production bundling; authenticated workflow tests remain outstanding.


## Organisation membership safety audit (1 January 2027)
- The operational record-creation endpoint now rejects ambiguous multi-organisation membership with HTTP 409 rather than silently choosing the first membership.
- Protected operational endpoints were reviewed for first-membership selection. The remaining `LIMIT 1` uses are limited to the workspace-creation existence guard and the `/api/me` membership-list response; neither is used to select an organisation for a business operation.
- Multi-workspace accounts now require an explicit active-workspace choice; protected requests are scoped to that selected workspace and the API verifies membership on every protected request.


## Final workspace and infrastructure verification — 2 January 2027

- Multi-workspace accounts now require an explicit active-workspace choice when more than one membership exists. The choice is persisted in browser storage, changing it updates the active selection, and protected interface requests send the selected workspace ID.
- Every protected API route is covered by the workspace-security test: bearer-token verification, selected-workspace header, membership validation, tenant-scoped lookup, and fail-closed handling unless exactly one membership matches.
- The development security/build workflow passed after the explicit selector change: security tests, production build, and runtime smoke test.
- The production Neon branch has its product migration applied and the public application tables verified. Production Neon Auth is provisioned, localhost origins are disabled, and the production Vercel origin is trusted.
- Production-only database and Neon Auth environment variables are saved in the matching Vercel project. This does not mean a new production deployment has occurred.
- Fresh Vercel deployments are currently blocked by the team's daily deployment API quota. The tested code remains on the `development` branch; production `main` has not been replaced.
