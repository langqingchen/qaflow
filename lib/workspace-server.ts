import "server-only";

import { and, asc, desc, eq, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { ensureDatabase } from "@/db/client";
import {
  auditLogs,
  defectComments,
  defects,
  executions,
  members,
  projects,
  releaseReviews,
  requirementCases,
  requirements,
  testCases,
  testPlans,
  versions,
  workspaces
} from "@/db/schema";
import { seedWorkspace } from "@/db/seed";
import type {
  ActualResult,
  AuditLog,
  Defect,
  DefectComment,
  Execution,
  ExecutionSnapshot,
  Member,
  MemberRole,
  Project,
  ReleaseReview,
  ReleaseStatus,
  Requirement,
  RequirementCase,
  RequirementStatus,
  TestCase,
  TestCaseStep,
  TestPlan,
  Version,
  WorkspaceSnapshot
} from "@/lib/types";
import { safeJsonParse } from "@/lib/utils";

export const VISITOR_COOKIE = "qaflow_visitor";
const DEFAULT_SESSION_DAYS = 14;

function sessionDays(): number {
  const parsed = Number(process.env.QAFLOW_SESSION_DAYS);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.min(parsed, 90) : DEFAULT_SESSION_DAYS;
}

export async function getOrCreateVisitorId(): Promise<{ visitorId: string; isNew: boolean }> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(VISITOR_COOKIE)?.value;
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (existing && uuidPattern.test(existing)) {
    return { visitorId: existing, isNew: false };
  }
  const visitorId = randomUUID();
  cookieStore.set(VISITOR_COOKIE, visitorId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionDays() * 24 * 60 * 60
  });
  return { visitorId, isNew: true };
}

export async function readVisitorId(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(VISITOR_COOKIE)?.value ?? null;
}

export async function ensureVisitorWorkspace(visitorId?: string): Promise<string> {
  const id = visitorId ?? (await getOrCreateVisitorId()).visitorId;
  const db = await ensureDatabase();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionDays() * 86_400_000).toISOString();
  const existing = await db.select().from(workspaces).where(eq(workspaces.id, id)).limit(1);

  if (existing.length === 0) {
    await db.insert(workspaces).values({
      id,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      expiresAt
    });
    await seedWorkspace(db, id);
    return id;
  }

  if (new Date(existing[0].expiresAt).getTime() < Date.now()) {
    await seedWorkspace(db, id);
  }
  await db
    .update(workspaces)
    .set({ updatedAt: now.toISOString(), expiresAt })
    .where(eq(workspaces.id, id));
  return id;
}

export async function cleanupExpiredWorkspaces(): Promise<number> {
  const db = await ensureDatabase();
  const now = new Date().toISOString();
  const expired = await db.select({ id: workspaces.id }).from(workspaces).where(lt(workspaces.expiresAt, now));
  for (const row of expired) {
    await db.delete(workspaces).where(eq(workspaces.id, row.id));
  }
  return expired.length;
}

function parseRequirement(row: typeof requirements.$inferSelect): Requirement {
  return {
    ...row,
    acceptanceCriteria: safeJsonParse<string[]>(row.acceptanceCriteria, []),
    priority: row.priority as Requirement["priority"],
    risk: row.risk as Requirement["risk"],
    status: row.status as RequirementStatus
  };
}

function parseCase(row: typeof testCases.$inferSelect): TestCase {
  return {
    ...row,
    steps: safeJsonParse<TestCaseStep[]>(row.steps, []),
    tags: safeJsonParse<string[]>(row.tags, []),
    priority: row.priority as TestCase["priority"],
    type: row.type as TestCase["type"],
    reviewStatus: row.reviewStatus as TestCase["reviewStatus"],
    status: row.status as TestCase["status"],
    archived: Boolean(row.archived)
  };
}

function parseExecution(row: typeof executions.$inferSelect): Execution {
  return {
    ...row,
    status: row.status as Execution["status"],
    snapshot: safeJsonParse<ExecutionSnapshot>(row.snapshot, {
      title: "",
      caseCode: "",
      module: "",
      precondition: "",
      steps: [],
      priority: "P2",
      type: "functional",
      caseVersion: 1,
      requirementIds: [],
      requirementCodes: [],
      requirementTitles: []
    }),
    actualResults: safeJsonParse<ActualResult[]>(row.actualResults, [])
  };
}

function parseDefect(row: typeof defects.$inferSelect): Defect {
  return {
    ...row,
    severity: row.severity as Defect["severity"],
    priority: row.priority as Defect["priority"],
    status: row.status as Defect["status"]
  };
}

function parseRelease(row: typeof releaseReviews.$inferSelect): ReleaseReview {
  return {
    ...row,
    status: row.status as ReleaseStatus,
    decision: row.decision as ReleaseReview["decision"]
  };
}

export async function loadWorkspaceSnapshot(workspaceId: string): Promise<WorkspaceSnapshot> {
  const db = await ensureDatabase();
  const [wsRows, projectRows, versionRows, memberRows] = await Promise.all([
    db.select().from(workspaces).where(eq(workspaces.id, workspaceId)).limit(1),
    db.select().from(projects).where(eq(projects.workspaceId, workspaceId)).limit(1),
    db.select().from(versions).where(eq(versions.workspaceId, workspaceId)).orderBy(asc(versions.createdAt)),
    db.select().from(members).where(eq(members.workspaceId, workspaceId))
  ]);

  if (!wsRows[0] || !projectRows[0]) {
    throw new Error("演示空间不存在或已过期，请刷新页面重新创建。");
  }

  const [
    requirementRows,
    caseRows,
    reqCaseRows,
    planRows,
    executionRows,
    defectRows,
    commentRows,
    releaseRows,
    logRows
  ] = await Promise.all([
    db
      .select()
      .from(requirements)
      .where(eq(requirements.workspaceId, workspaceId))
      .orderBy(asc(requirements.sortOrder)),
    db
      .select()
      .from(testCases)
      .where(eq(testCases.workspaceId, workspaceId))
      .orderBy(asc(testCases.code)),
    db.select().from(requirementCases).where(eq(requirementCases.workspaceId, workspaceId)),
    db
      .select()
      .from(testPlans)
      .where(eq(testPlans.workspaceId, workspaceId))
      .orderBy(desc(testPlans.createdAt)),
    db
      .select()
      .from(executions)
      .where(eq(executions.workspaceId, workspaceId))
      .orderBy(asc(executions.createdAt)),
    db
      .select()
      .from(defects)
      .where(eq(defects.workspaceId, workspaceId))
      .orderBy(desc(defects.createdAt)),
    db
      .select()
      .from(defectComments)
      .where(eq(defectComments.workspaceId, workspaceId))
      .orderBy(asc(defectComments.createdAt)),
    db
      .select()
      .from(releaseReviews)
      .where(eq(releaseReviews.workspaceId, workspaceId))
      .orderBy(desc(releaseReviews.createdAt)),
    db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.workspaceId, workspaceId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(80)
  ]);

  return {
    workspace: wsRows[0],
    project: projectRows[0] as Project,
    versions: versionRows.map((row) => ({
      ...row,
      status: row.status as Version["status"]
    })) as Version[],
    members: memberRows.map((row) => ({
      ...row,
      role: row.role as MemberRole
    })) as Member[],
    requirements: requirementRows.map(parseRequirement),
    cases: caseRows.map(parseCase),
    requirementCases: reqCaseRows as RequirementCase[],
    plans: planRows.map((row) => ({
      ...row,
      type: row.type as TestPlan["type"],
      status: row.status as TestPlan["status"],
      archived: Boolean(row.archived)
    })) as TestPlan[],
    executions: executionRows.map(parseExecution),
    defects: defectRows.map(parseDefect),
    comments: commentRows as DefectComment[],
    releases: releaseRows.map(parseRelease),
    auditLogs: logRows as AuditLog[]
  };
}

export async function getOrCreateWorkspaceSnapshot(): Promise<{
  visitorId: string;
  snapshot: WorkspaceSnapshot;
}> {
  const { visitorId } = await getOrCreateVisitorId();
  await ensureVisitorWorkspace(visitorId);
  const snapshot = await loadWorkspaceSnapshot(visitorId);
  return { visitorId, snapshot };
}

export async function appendAudit(
  workspaceId: string,
  input: {
    entityType: string;
    entityId: string;
    action: string;
    detail: string;
    actorId?: string;
    actorName?: string;
  }
): Promise<void> {
  const db = await ensureDatabase();
  await db.insert(auditLogs).values({
    id: randomUUID(),
    workspaceId,
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    detail: input.detail,
    actorId: input.actorId ?? "visitor",
    actorName: input.actorName ?? "演示访客",
    createdAt: new Date().toISOString()
  });
  await db
    .update(workspaces)
    .set({ updatedAt: new Date().toISOString() })
    .where(eq(workspaces.id, workspaceId));
}

export async function touchWorkspace(workspaceId: string): Promise<void> {
  const db = await ensureDatabase();
  await db
    .update(workspaces)
    .set({ updatedAt: new Date().toISOString() })
    .where(eq(workspaces.id, workspaceId));
}

export async function getVersions(workspaceId: string) {
  const db = await ensureDatabase();
  return db.select().from(versions).where(eq(versions.workspaceId, workspaceId));
}

export async function getRequirementById(workspaceId: string, id: string) {
  const db = await ensureDatabase();
  const rows = await db
    .select()
    .from(requirements)
    .where(and(eq(requirements.workspaceId, workspaceId), eq(requirements.id, id)))
    .limit(1);
  return rows[0] ?? null;
}
