import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  expiresAt: text("expires_at").notNull()
});

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  code: text("code").notNull(),
  description: text("description").notNull(),
  currentVersionId: text("current_version_id").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull()
});

export const versions = sqliteTable(
  "versions",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    status: text("status").notNull(),
    objective: text("objective").notNull(),
    releaseDate: text("release_date").notNull(),
    createdAt: text("created_at").notNull()
  },
  (table) => [index("versions_ws_idx").on(table.workspaceId)]
);

export const members = sqliteTable(
  "members",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role").notNull(),
    title: text("title").notNull(),
    color: text("color").notNull(),
    initials: text("initials").notNull()
  },
  (table) => [index("members_ws_idx").on(table.workspaceId)]
);

export const requirements = sqliteTable(
  "requirements",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    versionId: text("version_id").notNull(),
    module: text("module").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    acceptanceCriteria: text("acceptance_criteria").notNull(),
    priority: text("priority").notNull(),
    risk: text("risk").notNull(),
    status: text("status").notNull(),
    ownerId: text("owner_id").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0)
  },
  (table) => [index("requirements_ws_version_idx").on(table.workspaceId, table.versionId)]
);

export const testCases = sqliteTable(
  "test_cases",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    module: text("module").notNull(),
    title: text("title").notNull(),
    precondition: text("precondition").notNull(),
    steps: text("steps").notNull(),
    priority: text("priority").notNull(),
    type: text("type").notNull(),
    reviewStatus: text("review_status").notNull(),
    status: text("status").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    version: integer("version").notNull().default(1),
    tags: text("tags").notNull().default("[]")
  },
  (table) => [index("cases_ws_idx").on(table.workspaceId)]
);

export const requirementCases = sqliteTable(
  "requirement_cases",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    requirementId: text("requirement_id").notNull(),
    caseId: text("case_id").notNull()
  },
  (table) => [
    primaryKey({ columns: [table.requirementId, table.caseId] }),
    index("req_cases_ws_idx").on(table.workspaceId)
  ]
);

export const testPlans = sqliteTable(
  "test_plans",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    title: text("title").notNull(),
    type: text("type").notNull(),
    versionId: text("version_id").notNull(),
    build: text("build").notNull(),
    environment: text("environment").notNull(),
    ownerId: text("owner_id").notNull(),
    status: text("status").notNull(),
    startDate: text("start_date").notNull(),
    dueDate: text("due_date").notNull(),
    description: text("description").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false)
  },
  (table) => [index("plans_ws_version_idx").on(table.workspaceId, table.versionId)]
);

export const executions = sqliteTable(
  "executions",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    planId: text("plan_id").notNull(),
    caseId: text("case_id").notNull(),
    assigneeId: text("assignee_id").notNull(),
    status: text("status").notNull(),
    snapshot: text("snapshot").notNull(),
    actualResults: text("actual_results").notNull(),
    environment: text("environment").notNull(),
    build: text("build").notNull(),
    memo: text("memo").notNull(),
    executedAt: text("executed_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull()
  },
  (table) => [index("executions_ws_plan_idx").on(table.workspaceId, table.planId)]
);

export const defects = sqliteTable(
  "defects",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    severity: text("severity").notNull(),
    priority: text("priority").notNull(),
    status: text("status").notNull(),
    versionId: text("version_id").notNull(),
    module: text("module").notNull(),
    environment: text("environment").notNull(),
    build: text("build").notNull(),
    requirementId: text("requirement_id"),
    caseId: text("case_id"),
    executionId: text("execution_id"),
    reporterId: text("reporter_id").notNull(),
    assigneeId: text("assignee_id").notNull(),
    resolution: text("resolution").notNull(),
    dueDate: text("due_date").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    closedAt: text("closed_at")
  },
  (table) => [index("defects_ws_version_idx").on(table.workspaceId, table.versionId)]
);

export const defectComments = sqliteTable(
  "defect_comments",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    defectId: text("defect_id").notNull(),
    authorId: text("author_id").notNull(),
    content: text("content").notNull(),
    createdAt: text("created_at").notNull()
  },
  (table) => [index("comments_ws_defect_idx").on(table.workspaceId, table.defectId)]
);

export const releaseReviews = sqliteTable(
  "release_reviews",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    versionId: text("version_id").notNull(),
    code: text("code").notNull(),
    title: text("title").notNull(),
    status: text("status").notNull(),
    decision: text("decision").notNull(),
    notes: text("notes").notNull(),
    productConfirmedBy: text("product_confirmed_by"),
    productConfirmedAt: text("product_confirmed_at"),
    createdBy: text("created_by").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull()
  },
  (table) => [index("releases_ws_version_idx").on(table.workspaceId, table.versionId)]
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    action: text("action").notNull(),
    detail: text("detail").notNull(),
    actorId: text("actor_id").notNull(),
    actorName: text("actor_name").notNull(),
    createdAt: text("created_at").notNull()
  },
  (table) => [index("audit_ws_idx").on(table.workspaceId, table.createdAt)]
);
