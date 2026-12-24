import "server-only";

import type { Client } from "@libsql/client";

const statements = [
  `PRAGMA foreign_keys = ON`,
  `CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    description TEXT NOT NULL,
    current_version_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS versions (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    status TEXT NOT NULL,
    objective TEXT NOT NULL,
    release_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    title TEXT NOT NULL,
    color TEXT NOT NULL,
    initials TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS requirements (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    version_id TEXT NOT NULL,
    module TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    acceptance_criteria TEXT NOT NULL,
    priority TEXT NOT NULL,
    risk TEXT NOT NULL,
    status TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS test_cases (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    module TEXT NOT NULL,
    title TEXT NOT NULL,
    precondition TEXT NOT NULL,
    steps TEXT NOT NULL,
    priority TEXT NOT NULL,
    type TEXT NOT NULL,
    review_status TEXT NOT NULL,
    status TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0,
    version INTEGER NOT NULL DEFAULT 1,
    tags TEXT NOT NULL DEFAULT '[]'
  )`,
  `CREATE TABLE IF NOT EXISTS requirement_cases (
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    requirement_id TEXT NOT NULL,
    case_id TEXT NOT NULL,
    PRIMARY KEY (requirement_id, case_id)
  )`,
  `CREATE TABLE IF NOT EXISTS test_plans (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    version_id TEXT NOT NULL,
    build TEXT NOT NULL,
    environment TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    status TEXT NOT NULL,
    start_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS executions (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL,
    case_id TEXT NOT NULL,
    assignee_id TEXT NOT NULL,
    status TEXT NOT NULL,
    snapshot TEXT NOT NULL,
    actual_results TEXT NOT NULL,
    environment TEXT NOT NULL,
    build TEXT NOT NULL,
    memo TEXT NOT NULL,
    executed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS defects (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    severity TEXT NOT NULL,
    priority TEXT NOT NULL,
    status TEXT NOT NULL,
    version_id TEXT NOT NULL,
    module TEXT NOT NULL,
    environment TEXT NOT NULL,
    build TEXT NOT NULL,
    requirement_id TEXT,
    case_id TEXT,
    execution_id TEXT,
    reporter_id TEXT NOT NULL,
    assignee_id TEXT NOT NULL,
    resolution TEXT NOT NULL,
    due_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    closed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS defect_comments (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    defect_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS release_reviews (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    version_id TEXT NOT NULL,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL,
    decision TEXT NOT NULL,
    notes TEXT NOT NULL,
    product_confirmed_by TEXT,
    product_confirmed_at TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS versions_ws_idx ON versions(workspace_id)`,
  `CREATE INDEX IF NOT EXISTS members_ws_idx ON members(workspace_id)`,
  `CREATE INDEX IF NOT EXISTS requirements_ws_version_idx ON requirements(workspace_id, version_id)`,
  `CREATE INDEX IF NOT EXISTS cases_ws_idx ON test_cases(workspace_id)`,
  `CREATE INDEX IF NOT EXISTS req_cases_ws_idx ON requirement_cases(workspace_id)`,
  `CREATE INDEX IF NOT EXISTS plans_ws_version_idx ON test_plans(workspace_id, version_id)`,
  `CREATE INDEX IF NOT EXISTS executions_ws_plan_idx ON executions(workspace_id, plan_id)`,
  `CREATE INDEX IF NOT EXISTS defects_ws_version_idx ON defects(workspace_id, version_id)`,
  `CREATE INDEX IF NOT EXISTS comments_ws_defect_idx ON defect_comments(workspace_id, defect_id)`,
  `CREATE INDEX IF NOT EXISTS releases_ws_version_idx ON release_reviews(workspace_id, version_id)`,
  `CREATE INDEX IF NOT EXISTS audit_ws_idx ON audit_logs(workspace_id, created_at)`
];

export async function initializeDatabase(client: Client): Promise<void> {
  for (const statement of statements) {
    await client.execute(statement);
  }
}
