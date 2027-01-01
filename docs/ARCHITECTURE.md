# Project Management — Technical Architecture

## Architecture decision
Standalone React + TypeScript application with Supabase Auth/PostgreSQL, optional private Storage for attachments, and Edge Functions for scheduled/privileged work. Dedicated Supabase and Vercel projects.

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

## Integrations
Email notifications first; calendar integrations and external chat tools later.

## Quality gates
Test workspace isolation, guest permissions, dependency cycles, concurrent task updates, timezone boundaries, and notification retries.
