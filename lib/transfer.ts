import "server-only";

import { eq } from "drizzle-orm";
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
import type { WorkspaceSnapshot } from "@/lib/types";

export const BACKUP_FORMAT = "qaflow-backup-v1";

export function buildBackupEnvelope(snapshot: WorkspaceSnapshot) {
  return {
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    product: "QAFlow",
    note: "该备份仅包含当前匿名演示空间的数据，可在 QAFlow 数据管理中导入恢复。",
    snapshot
  };
}

function assertBackupShape(input: unknown): asserts input is { format: string; snapshot: WorkspaceSnapshot } {
  if (!input || typeof input !== "object") {
    throw new Error("备份文件格式不正确");
  }
  const envelope = input as Record<string, unknown>;
  if (envelope.format !== BACKUP_FORMAT) {
    throw new Error("不支持该备份格式，请导入 QAFlow 导出的 JSON 文件");
  }
  const snapshot = envelope.snapshot as Record<string, unknown> | undefined;
  if (!snapshot || typeof snapshot !== "object") {
    throw new Error("备份中缺少 snapshot 数据");
  }
  const arrayKeys = [
    "versions",
    "members",
    "requirements",
    "cases",
    "requirementCases",
    "plans",
    "executions",
    "defects",
    "comments",
    "releases",
    "auditLogs"
  ];
  for (const key of arrayKeys) {
    if (!Array.isArray(snapshot[key])) {
      throw new Error(`备份字段 ${key} 缺失或格式不正确`);
    }
  }
  if (!snapshot.project || typeof snapshot.project !== "object") {
    throw new Error("备份中缺少项目数据");
  }
}

export async function importBackupIntoWorkspace(
  workspaceId: string,
  rawInput: unknown
): Promise<void> {
  assertBackupShape(rawInput);
  const incoming = rawInput.snapshot as WorkspaceSnapshot;
  const db = await ensureDatabase();
  const now = new Date().toISOString();
  const idMap = new Map<string, string>();
  const mapId = (oldId: string | null | undefined): string | null => {
    if (!oldId) return null;
    if (!idMap.has(oldId)) idMap.set(oldId, randomUUID());
    return idMap.get(oldId)!;
  };

  // 先为全部对象建立映射，避免备份来自其他访客时发生全局主键冲突。
  [incoming.project, ...incoming.versions, ...incoming.members, ...incoming.requirements,
    ...incoming.cases, ...incoming.plans, ...incoming.executions, ...incoming.defects,
    ...incoming.comments, ...incoming.releases, ...incoming.auditLogs
  ].forEach((item) => mapId(item.id));

  try {
    await db.delete(auditLogs).where(eq(auditLogs.workspaceId, workspaceId));
    await db.delete(defectComments).where(eq(defectComments.workspaceId, workspaceId));
    await db.delete(releaseReviews).where(eq(releaseReviews.workspaceId, workspaceId));
    await db.delete(defects).where(eq(defects.workspaceId, workspaceId));
    await db.delete(executions).where(eq(executions.workspaceId, workspaceId));
    await db.delete(testPlans).where(eq(testPlans.workspaceId, workspaceId));
    await db.delete(requirementCases).where(eq(requirementCases.workspaceId, workspaceId));
    await db.delete(testCases).where(eq(testCases.workspaceId, workspaceId));
    await db.delete(requirements).where(eq(requirements.workspaceId, workspaceId));
    await db.delete(members).where(eq(members.workspaceId, workspaceId));
    await db.delete(versions).where(eq(versions.workspaceId, workspaceId));
    await db.delete(projects).where(eq(projects.workspaceId, workspaceId));

    await db.insert(versions).values(
      incoming.versions.map((item) => ({
        ...item,
        id: mapId(item.id)!,
        workspaceId
      }))
    );
    await db.insert(projects).values({
      ...incoming.project,
      id: mapId(incoming.project.id)!,
      workspaceId,
      currentVersionId: mapId(incoming.project.currentVersionId)!,
      updatedAt: now
    });
    await db.insert(members).values(
      incoming.members.map((item) => ({
        ...item,
        id: mapId(item.id)!,
        workspaceId
      }))
    );
    await db.insert(requirements).values(
      incoming.requirements.map((item) => ({
        id: mapId(item.id)!,
        workspaceId,
        code: item.code,
        versionId: mapId(item.versionId)!,
        module: item.module,
        title: item.title,
        description: item.description,
        acceptanceCriteria: JSON.stringify(item.acceptanceCriteria ?? []),
        priority: item.priority,
        risk: item.risk,
        status: item.status,
        ownerId: mapId(item.ownerId) ?? "visitor",
        createdAt: item.createdAt ?? now,
        updatedAt: item.updatedAt ?? now,
        archived: Boolean(item.archived),
        sortOrder: item.sortOrder ?? 0
      }))
    );
    await db.insert(testCases).values(
      incoming.cases.map((item) => ({
        id: mapId(item.id)!,
        workspaceId,
        code: item.code,
        module: item.module,
        title: item.title,
        precondition: item.precondition ?? "",
        steps: JSON.stringify(item.steps ?? []),
        priority: item.priority,
        type: item.type,
        reviewStatus: item.reviewStatus,
        status: item.status,
        createdBy: mapId(item.createdBy) ?? "visitor",
        createdAt: item.createdAt ?? now,
        updatedAt: item.updatedAt ?? now,
        archived: Boolean(item.archived),
        version: item.version ?? 1,
        tags: JSON.stringify(item.tags ?? [])
      }))
    );
    if (incoming.requirementCases.length) {
      await db.insert(requirementCases).values(
        incoming.requirementCases.map((item) => ({
          workspaceId,
          requirementId: mapId(item.requirementId)!,
          caseId: mapId(item.caseId)!
        }))
      );
    }
    await db.insert(testPlans).values(
      incoming.plans.map((item) => ({
        ...item,
        id: mapId(item.id)!,
        workspaceId,
        versionId: mapId(item.versionId)!,
        ownerId: mapId(item.ownerId)!,
        archived: Boolean(item.archived)
      }))
    );
    await db.insert(executions).values(
      incoming.executions.map((item) => ({
        id: mapId(item.id)!,
        workspaceId,
        planId: mapId(item.planId)!,
        caseId: mapId(item.caseId)!,
        assigneeId: mapId(item.assigneeId)!,
        status: item.status,
        snapshot: JSON.stringify(item.snapshot),
        actualResults: JSON.stringify(item.actualResults ?? []),
        environment: item.environment,
        build: item.build,
        memo: item.memo ?? "",
        executedAt: item.executedAt ?? null,
        createdAt: item.createdAt ?? now,
        updatedAt: item.updatedAt ?? now
      }))
    );
    await db.insert(defects).values(
      incoming.defects.map((item) => ({
        id: mapId(item.id)!,
        workspaceId,
        code: item.code,
        title: item.title,
        description: item.description,
        severity: item.severity,
        priority: item.priority,
        status: item.status,
        versionId: mapId(item.versionId)!,
        module: item.module,
        environment: item.environment,
        build: item.build,
        requirementId: mapId(item.requirementId),
        caseId: mapId(item.caseId),
        executionId: mapId(item.executionId),
        reporterId: mapId(item.reporterId)!,
        assigneeId: mapId(item.assigneeId)!,
        resolution: item.resolution ?? "",
        dueDate: item.dueDate,
        createdAt: item.createdAt ?? now,
        updatedAt: item.updatedAt ?? now,
        closedAt: item.closedAt ?? null
      }))
    );
    if (incoming.comments.length) {
      await db.insert(defectComments).values(
        incoming.comments.map((item) => ({
          id: mapId(item.id)!,
          workspaceId,
          defectId: mapId(item.defectId)!,
          authorId: mapId(item.authorId) ?? "visitor",
          content: item.content,
          createdAt: item.createdAt ?? now
        }))
      );
    }
    if (incoming.releases.length) {
      await db.insert(releaseReviews).values(
        incoming.releases.map((item) => ({
          id: mapId(item.id)!,
          workspaceId,
          versionId: mapId(item.versionId)!,
          code: item.code,
          title: item.title,
          status: item.status,
          decision: item.decision,
          notes: item.notes ?? "",
          productConfirmedBy: mapId(item.productConfirmedBy),
          productConfirmedAt: item.productConfirmedAt ?? null,
          createdBy: mapId(item.createdBy) ?? "visitor",
          createdAt: item.createdAt ?? now,
          updatedAt: item.updatedAt ?? now
        }))
      );
    }
    if (incoming.auditLogs.length) {
      const entityMaps: Record<string, Map<string, string>> = {
        requirement: new Map(incoming.requirements.map((item) => [item.id, mapId(item.id)!])),
        case: new Map(incoming.cases.map((item) => [item.id, mapId(item.id)!])),
        plan: new Map(incoming.plans.map((item) => [item.id, mapId(item.id)!])),
        execution: new Map(incoming.executions.map((item) => [item.id, mapId(item.id)!])),
        defect: new Map(incoming.defects.map((item) => [item.id, mapId(item.id)!])),
        release: new Map(incoming.releases.map((item) => [item.id, mapId(item.id)!]))
      };
      await db.insert(auditLogs).values(
        incoming.auditLogs.slice(0, 200).map((item) => ({
          id: mapId(item.id)!,
          workspaceId,
          entityType: item.entityType,
          entityId: entityMaps[item.entityType]?.get(item.entityId) ?? mapId(item.entityId) ?? "visitor",
          action: item.action,
          detail: item.detail,
          actorId: mapId(item.actorId) ?? "visitor",
          actorName: item.actorName ?? "演示访客",
          createdAt: item.createdAt ?? now
        }))
      );
    }
    await db
      .update(workspaces)
      .set({ updatedAt: now })
      .where(eq(workspaces.id, workspaceId));
  } catch (error) {
    console.error("[QAFlow import failed]", error);
    await seedWorkspace(db, workspaceId);
    throw new Error("导入失败，当前演示空间已恢复到初始数据");
  }
}
