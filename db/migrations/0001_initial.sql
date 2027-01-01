-- Initial domain schema. Applied only to the isolated development branch.
CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE organization_members (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner','admin','manager','staff','viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id,user_id)
);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_org_created_idx ON audit_events(organization_id,created_at DESC);

CREATE TABLE projects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), name text NOT NULL, code text NOT NULL, description text, status text NOT NULL DEFAULT 'active' CHECK(status IN ('planning','active','on_hold','completed','cancelled')), start_date date, due_date date, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(organization_id,code));
CREATE TABLE project_members (project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE, user_id text NOT NULL, role text NOT NULL DEFAULT 'member' CHECK(role IN ('owner','manager','member','viewer')), PRIMARY KEY(project_id,user_id));
CREATE TABLE milestones (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE, title text NOT NULL, due_date date, status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','done','blocked')));
CREATE TABLE tasks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE, milestone_id uuid REFERENCES milestones(id), parent_task_id uuid REFERENCES tasks(id), title text NOT NULL, description text, status text NOT NULL DEFAULT 'todo' CHECK(status IN ('backlog','todo','in_progress','in_review','done','blocked')), priority text NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')), assignee_user_id text, start_date date, due_date date, position integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE task_dependencies (task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, depends_on_task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, PRIMARY KEY(task_id,depends_on_task_id), CHECK(task_id<>depends_on_task_id));
CREATE TABLE task_comments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, author_user_id text NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE project_activity (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE, actor_user_id text, action text NOT NULL, entity_type text NOT NULL, entity_id uuid, created_at timestamptz NOT NULL DEFAULT now());
