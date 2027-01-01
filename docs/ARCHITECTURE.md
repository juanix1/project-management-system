# Project Management — Technical Architecture

## Architecture decision
Standalone React + TypeScript application with Neon-hosted PostgreSQL, optional private object storage for attachments, and server-side API routes/functions for privileged work. Deploy independently on Vercel. Neon is the database provider; authentication, storage, realtime and scheduled processing are separate components.

## Platform boundaries
- Database: one dedicated Neon project/database for Project Management; use pooled connections for serverless workloads.
- Backend: server-side functions for validated mutations and privileged operations.
- Authentication: provider and session strategy remain an explicit implementation decision; enforce workspace and guest permissions server-side.
- File storage: private object storage for attachments if enabled; provider to be selected.
- Notifications/realtime: select managed services or a worker approach during implementation; Neon alone does not deliver notifications or live updates.
- Hosting/source: dedicated Vercel project and this GitHub repository.

## Application modules
Workspaces and invitations; projects; milestones; tasks and dependencies; board/list views; comments and activity; notifications; reports.

## Core data domains
Workspaces, memberships/roles, invitations, projects, project_members, milestones, tasks, task_dependencies, labels, task_comments, attachments, activity_events, notification_preferences, and notifications.

## Key rules
- Workspace membership is the primary tenant boundary; project guests receive explicit scoped access.
- Dependency creation must reject cycles.
- Task changes and activity events are committed together.
- Store timestamps consistently and render them in the user's selected timezone.
- Attachments use private storage and permission checks.
- Notifications are delivered asynchronously and can be retried idempotently.
- Keep database credentials and privileged operations on the server.

## Integrations
Email notifications first; calendar integrations and external chat tools later.

## Quality gates
Test workspace isolation, guest permissions, dependency cycles, concurrent task updates, timezone boundaries, and notification retries.
