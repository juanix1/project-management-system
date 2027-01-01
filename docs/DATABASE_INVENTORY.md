# Development database inventory

**Environment:** Neon development branch `project-management-system-dev`  
**Database:** `neondb`  
**Status:** Existing schema inspected; no schema changes made during this inventory.

## Existing application tables

- `activity_events`
- `memberships`
- `milestones`
- `projects`
- `task_comments`
- `task_dependencies`
- `tasks`
- `workspaces`

## Membership roles observed

`owner`, `admin`, `manager`, `member`, `guest`.

## Verified project model details

- Projects belong to a workspace and include name, code, description, status, start date, due date, and creation timestamp.
- Project codes are unique within a workspace.
- Due dates cannot precede start dates when both dates are present.
- Observed project statuses: `planned`, `active`, `on_hold`, `completed`, `archived`.

## Baseline notes

- Confirm task assignment, dependency-cycle prevention, and workspace access rules before implementing collaboration APIs.
- Managed Auth tables live in `neon_auth`; do not manually alter them.
- This is an observed baseline, not a migration. Make future changes additive and versioned.
