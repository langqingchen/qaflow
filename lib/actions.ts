import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";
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
import {
  canDefectTransition,
  canRequirementTransition
} from "@/lib/domain";
import { computeVersionMetrics } from "@/lib/metrics";
import type {
  CasePriority,
  CaseType,
  DefectStatus,
  ExecutionSnapshot,
  ExecutionStatus,
  Member,
  Priority,
  RequirementStatus,
  RiskLevel,
  TestPlan
} from "@/lib/types";
import { nextNumericCode } from "@/lib/workflow-helpers";
import {
  appendAudit,
  ensureVisitorWorkspace,
  getOrCreateVisitorId,
  loadWorkspaceSnapshot,
  touchWorkspace
} from "@/lib/workspace-server";
import {
  caseCreateSchema,
  caseUpdateSchema,
  commentSchema,
  defectCreateSchema,
  defectFromExecutionSchema,
  defectResolveSchema,
  defectRetestSchema,
  defectTransitionSchema,
  defectUpdateSchema,
  executionReassignSchema,
  executionSaveSchema,
  planCreateSchema,
  planStatusSchema,
  regressionCreateSchema,
  releaseConfirmSchema,
  releaseCreateSchema,
  releaseUpdateSchema,
  requirementCreateSchema,
  requirementUpdateSchema,
  transitionSchema
} from "@/lib/validation";
import { isoNow, safeJsonParse } from "@/lib/utils";
import { z, ZodError } from "zod";

export class DomainError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "DomainError";
    this.status = status;
  }
}

async function getMember(workspaceId: string, actorId?: string): Promise<Member | null> {
  if (!actorId) return null;
  const db = await ensureDatabase();
  const rows = await db
    .select()
    .from(members)
    .where(and(eq(members.workspaceId, workspaceId), eq(members.id, actorId)))
    .limit(1);
  if (!rows[0]) return null;
  return {
    ...rows[0],
    role: rows[0].role as Member["role"]
  };
}

async function auditActor(
  workspaceId: string,
  actorId: string | undefined,
  payload: { entityType: string; entityId: string; action: string; detail: string }
): Promise<void> {
  const actor = await getMember(workspaceId, actorId);
  await appendAudit(workspaceId, {
    ...payload,
    actorId: actor?.id ?? actorId ?? "visitor",
    actorName: actor?.name ?? "演示访客"
  });
}

async function assertVersion(workspaceId: string, versionId: string) {
  const db = await ensureDatabase();
  const rows = await db
    .select()
    .from(versions)
    .where(and(eq(versions.workspaceId, workspaceId), eq(versions.id, versionId)))
    .limit(1);
  if (!rows[0]) throw new DomainError("所选版本不存在");
}

function splitCriteria(input: string): string[] {
  return input
    .split(/\r?\n/)
    .map((item) => item.replace(/^[-*•\d.、)\s]+/, "").trim())
    .filter(Boolean);
}

export async function executeWorkspaceAction(
  workspaceId: string,
  action: string,
  payload: unknown
): Promise<string> {
  const db = await ensureDatabase();
  const now = isoNow();

  switch (action) {
    case "requirement.create": {
      const input = requirementCreateSchema.parse(payload);
      await assertVersion(workspaceId, input.versionId);
      const existing = await db
        .select({ code: requirements.code })
        .from(requirements)
        .where(eq(requirements.workspaceId, workspaceId));
      const code = `REQ-${String(nextNumericCode(existing.map((r) => r.code), "REQ", 100)).padStart(3, "0")}`;
      const id = randomUUID();
      const countRows = await db
        .select({ value: sql<number>`count(*)` })
        .from(requirements)
        .where(eq(requirements.workspaceId, workspaceId));
      await db.insert(requirements).values({
        id,
        workspaceId,
        code,
        versionId: input.versionId,
        module: input.module,
        title: input.title,
        description: input.description,
        acceptanceCriteria: JSON.stringify(splitCriteria(input.acceptanceCriteria)),
        priority: input.priority,
        risk: input.risk,
        status: "draft",
        ownerId: input.ownerId,
        createdAt: now,
        updatedAt: now,
        archived: false,
        sortOrder: Number(countRows[0]?.value ?? 0) + 1
      });
      await auditActor(workspaceId, input.ownerId, {
        entityType: "requirement",
        entityId: id,
        action: "requirement.create",
        detail: `创建需求 ${code}：${input.title}`
      });
      return `需求 ${code} 已创建`;
    }

    case "requirement.update": {
      const input = requirementUpdateSchema.parse(payload);
      const existing = await db
        .select()
        .from(requirements)
        .where(and(eq(requirements.workspaceId, workspaceId), eq(requirements.id, input.id)))
        .limit(1);
      if (!existing[0] || existing[0].archived) throw new DomainError("需求不存在或已归档");
      await db
        .update(requirements)
        .set({
          title: input.title,
          module: input.module,
          versionId: input.versionId,
          description: input.description,
          acceptanceCriteria: JSON.stringify(splitCriteria(input.acceptanceCriteria)),
          priority: input.priority,
          risk: input.risk,
          ownerId: input.ownerId,
          updatedAt: now
        })
        .where(eq(requirements.id, input.id));
      await auditActor(workspaceId, input.ownerId, {
        entityType: "requirement",
        entityId: input.id,
        action: "requirement.update",
        detail: `更新需求 ${existing[0].code}：${input.title}`
      });
      return `需求 ${existing[0].code} 已更新`;
    }

    case "requirement.transition": {
      const input = transitionSchema.parse(payload);
      const existing = await db
        .select()
        .from(requirements)
        .where(and(eq(requirements.workspaceId, workspaceId), eq(requirements.id, input.id)))
        .limit(1);
      const req = existing[0];
      if (!req || req.archived) throw new DomainError("需求不存在或已归档");
      if (!canRequirementTransition(req.status as RequirementStatus, input.to)) {
        throw new DomainError(`需求不能从“${req.status}”直接流转为“${input.to}”`);
      }
      await db
        .update(requirements)
        .set({ status: input.to, updatedAt: now })
        .where(eq(requirements.id, input.id));
      await auditActor(workspaceId, input.actorId, {
        entityType: "requirement",
        entityId: input.id,
        action: "requirement.transition",
        detail: `需求 ${req.code} 状态流转为 ${input.to}`
      });
      return `需求 ${req.code} 状态已更新`;
    }

    case "requirement.archive": {
      const input = zId.parse(payload);
      const existing = await db
        .select()
        .from(requirements)
        .where(and(eq(requirements.workspaceId, workspaceId), eq(requirements.id, input.id)))
        .limit(1);
      if (!existing[0]) throw new DomainError("需求不存在");
      await db
        .update(requirements)
        .set({ archived: true, updatedAt: now })
        .where(eq(requirements.id, input.id));
      await auditActor(workspaceId, input.actorId, {
        entityType: "requirement",
        entityId: input.id,
        action: "requirement.archive",
        detail: `归档需求 ${existing[0].code}，历史关联仍被保留`
      });
      return `需求 ${existing[0].code} 已归档`;
    }

    case "case.create": {
      const input = caseCreateSchema.parse(payload);
      const existing = await db
        .select({ code: testCases.code })
        .from(testCases)
        .where(eq(testCases.workspaceId, workspaceId));
      const code = `TC-${String(nextNumericCode(existing.map((r) => r.code), "TC", 0)).padStart(3, "0")}`;
      const id = randomUUID();
      await db.insert(testCases).values({
        id,
        workspaceId,
        code,
        module: input.module,
        title: input.title,
        precondition: input.precondition,
        steps: JSON.stringify(input.steps),
        priority: input.priority,
        type: input.type,
        reviewStatus: "draft",
        status: "active",
        createdBy: input.createdBy ?? "visitor",
        createdAt: now,
        updatedAt: now,
        archived: false,
        version: 1,
        tags: JSON.stringify([])
      });
      if (input.requirementIds.length > 0) {
        await db.insert(requirementCases).values(
          Array.from(new Set(input.requirementIds)).map((requirementId) => ({
            workspaceId,
            requirementId,
            caseId: id
          }))
        );
      }
      await auditActor(workspaceId, input.createdBy, {
        entityType: "case",
        entityId: id,
        action: "case.create",
        detail: `创建测试用例 ${code}：${input.title}`
      });
      return `用例 ${code} 已创建`;
    }

    case "case.update": {
      const input = caseUpdateSchema.parse(payload);
      const existing = await db
        .select()
        .from(testCases)
        .where(and(eq(testCases.workspaceId, workspaceId), eq(testCases.id, input.id)))
        .limit(1);
      const item = existing[0];
      if (!item || item.archived) throw new DomainError("用例不存在或已归档");
      await db
        .update(testCases)
        .set({
          title: input.title,
          module: input.module,
          precondition: input.precondition,
          steps: JSON.stringify(input.steps),
          priority: input.priority,
          type: input.type,
          version: item.version + 1,
          reviewStatus: item.reviewStatus === "active" ? "changes_requested" : item.reviewStatus,
          updatedAt: now
        })
        .where(eq(testCases.id, input.id));
      await db
        .delete(requirementCases)
        .where(
          and(
            eq(requirementCases.workspaceId, workspaceId),
            eq(requirementCases.caseId, input.id)
          )
        );
      if (input.requirementIds.length > 0) {
        await db.insert(requirementCases).values(
          Array.from(new Set(input.requirementIds)).map((requirementId) => ({
            workspaceId,
            requirementId,
            caseId: input.id
          }))
        );
      }
      await auditActor(workspaceId, input.createdBy, {
        entityType: "case",
        entityId: input.id,
        action: "case.update",
        detail: `更新用例 ${item.code}，当前版本升至 v${item.version + 1}，历史执行快照保持不变`
      });
      return `用例 ${item.code} 已更新为 v${item.version + 1}`;
    }

    case "case.clone": {
      const input = zId.parse(payload);
      const existing = await db
        .select()
        .from(testCases)
        .where(and(eq(testCases.workspaceId, workspaceId), eq(testCases.id, input.id)))
        .limit(1);
      const item = existing[0];
      if (!item || item.archived) throw new DomainError("用例不存在或已归档");
      const allCodes = await db
        .select({ code: testCases.code })
        .from(testCases)
        .where(eq(testCases.workspaceId, workspaceId));
      const code = `TC-${String(nextNumericCode(allCodes.map((r) => r.code), "TC", 0)).padStart(3, "0")}`;
      const id = randomUUID();
      await db.insert(testCases).values({
        ...item,
        id,
        code,
        title: `${item.title}（副本）`,
        reviewStatus: "draft",
        version: 1,
        createdAt: now,
        updatedAt: now
      });
      const links = await db
        .select()
        .from(requirementCases)
        .where(
          and(
            eq(requirementCases.workspaceId, workspaceId),
            eq(requirementCases.caseId, item.id)
          )
        );
      if (links.length) {
        await db.insert(requirementCases).values(
          links.map((link) => ({
            workspaceId,
            requirementId: link.requirementId,
            caseId: id
          }))
        );
      }
      await auditActor(workspaceId, input.actorId, {
        entityType: "case",
        entityId: id,
        action: "case.clone",
        detail: `复制用例 ${item.code} 为 ${code}`
      });
      return `已复制为 ${code}`;
    }

    case "case.review": {
      const input = zCaseReview.parse(payload);
      const existing = await db
        .select()
        .from(testCases)
        .where(and(eq(testCases.workspaceId, workspaceId), eq(testCases.id, input.id)))
        .limit(1);
      if (!existing[0] || existing[0].archived) throw new DomainError("用例不存在或已归档");
      await db
        .update(testCases)
        .set({ reviewStatus: input.reviewStatus, updatedAt: now })
        .where(eq(testCases.id, input.id));
      await auditActor(workspaceId, input.actorId, {
        entityType: "case",
        entityId: input.id,
        action: "case.review",
        detail: `用例 ${existing[0].code} 评审状态更新为 ${input.reviewStatus}`
      });
      return input.reviewStatus === "active" ? `用例 ${existing[0].code} 已通过评审` : `用例 ${existing[0].code} 已退回修改`;
    }

    case "case.archive": {
      const input = zId.parse(payload);
      const existing = await db
        .select()
        .from(testCases)
        .where(and(eq(testCases.workspaceId, workspaceId), eq(testCases.id, input.id)))
        .limit(1);
      if (!existing[0]) throw new DomainError("用例不存在");
      await db
        .update(testCases)
        .set({ archived: true, status: "archived", updatedAt: now })
        .where(eq(testCases.id, input.id));
      await auditActor(workspaceId, input.actorId, {
        entityType: "case",
        entityId: input.id,
        action: "case.archive",
        detail: `归档用例 ${existing[0].code}，历史执行记录保持不变`
      });
      return `用例 ${existing[0].code} 已归档`;
    }

    case "plan.create": {
      const input = planCreateSchema.parse(payload);
      await assertVersion(workspaceId, input.versionId);
      const selectedCases = await db
        .select()
        .from(testCases)
        .where(
          and(
            eq(testCases.workspaceId, workspaceId),
            inArray(testCases.id, input.caseIds),
            eq(testCases.archived, false)
          )
        );
      if (selectedCases.length !== new Set(input.caseIds).size) {
        throw new DomainError("部分所选用例不存在或已归档，请刷新后重试");
      }
      const caseMap = new Map(selectedCases.map((item) => [item.id, item]));
      const allReqRows = await db
        .select()
        .from(requirements)
        .where(eq(requirements.workspaceId, workspaceId));
      const reqMap = new Map(allReqRows.map((item) => [item.id, item]));
      const links = await db
        .select()
        .from(requirementCases)
        .where(eq(requirementCases.workspaceId, workspaceId));
      const planRows = await db
        .select({ code: testPlans.code })
        .from(testPlans)
        .where(eq(testPlans.workspaceId, workspaceId));
      const planCode = `PLAN-${String(nextNumericCode(planRows.map((r) => r.code), "PLAN", 20)).padStart(3, "0")}`;
      const planId = randomUUID();
      await db.insert(testPlans).values({
        id: planId,
        workspaceId,
        code: planCode,
        title: input.title,
        type: input.type,
        versionId: input.versionId,
        build: input.build,
        environment: input.environment,
        ownerId: input.ownerId,
        status: "active",
        startDate: input.startDate,
        dueDate: input.dueDate,
        description: input.description,
        createdAt: now,
        updatedAt: now,
        archived: false
      });
      const uniqueCaseIds = Array.from(new Set(input.caseIds));
      await db.insert(executions).values(
        uniqueCaseIds.map((caseId) => {
          const item = caseMap.get(caseId)!;
          const linkedReqIds = links.filter((link) => link.caseId === caseId).map((link) => link.requirementId);
          const linkedReqs = linkedReqIds.map((id) => reqMap.get(id)).filter(Boolean);
          const snapshot: ExecutionSnapshot = {
            title: item.title,
            caseCode: item.code,
            module: item.module,
            precondition: item.precondition,
            steps: safeJsonParse(item.steps, []),
            priority: item.priority as CasePriority,
            type: item.type as CaseType,
            caseVersion: item.version,
            requirementIds: linkedReqIds,
            requirementCodes: linkedReqs.map((req) => req!.code),
            requirementTitles: linkedReqs.map((req) => req!.title)
          };
          return {
            id: randomUUID(),
            workspaceId,
            planId,
            caseId,
            assigneeId: input.assigneeId,
            status: "todo" as const,
            snapshot: JSON.stringify(snapshot),
            actualResults: JSON.stringify(snapshot.steps.map((_, index) => ({ step: index + 1, actual: "" }))),
            environment: input.environment,
            build: input.build,
            memo: "",
            executedAt: null,
            createdAt: now,
            updatedAt: now
          };
        })
      );
      await auditActor(workspaceId, input.ownerId, {
        entityType: "plan",
        entityId: planId,
        action: "plan.create",
        detail: `创建测试计划 ${planCode}「${input.title}」并分配 ${uniqueCaseIds.length} 项任务`
      });
      return `计划 ${planCode} 已创建，共 ${uniqueCaseIds.length} 项任务`;
    }

    case "plan.status": {
      const input = planStatusSchema.parse(payload);
      const existing = await db
        .select()
        .from(testPlans)
        .where(and(eq(testPlans.workspaceId, workspaceId), eq(testPlans.id, input.id)))
        .limit(1);
      if (!existing[0]) throw new DomainError("计划不存在");
      await db
        .update(testPlans)
        .set({ status: input.status, updatedAt: now })
        .where(eq(testPlans.id, input.id));
      await auditActor(workspaceId, undefined, {
        entityType: "plan",
        entityId: input.id,
        action: "plan.status",
        detail: `计划 ${existing[0].code} 状态更新为 ${input.status}`
      });
      return `计划 ${existing[0].code} 状态已更新`;
    }

    case "plan.archive": {
      const input = zId.parse(payload);
      const existing = await db
        .select()
        .from(testPlans)
        .where(and(eq(testPlans.workspaceId, workspaceId), eq(testPlans.id, input.id)))
        .limit(1);
      if (!existing[0]) throw new DomainError("计划不存在");
      await db
        .update(testPlans)
        .set({ archived: true, status: "archived", updatedAt: now })
        .where(eq(testPlans.id, input.id));
      await auditActor(workspaceId, input.actorId, {
        entityType: "plan",
        entityId: input.id,
        action: "plan.archive",
        detail: `归档计划 ${existing[0].code}`
      });
      return `计划 ${existing[0].code} 已归档`;
    }

    case "execution.save": {
      const input = executionSaveSchema.parse(payload);
      const existing = await db
        .select()
        .from(executions)
        .where(and(eq(executions.workspaceId, workspaceId), eq(executions.id, input.id)))
        .limit(1);
      const execution = existing[0];
      if (!execution) throw new DomainError("执行任务不存在");
      const planRows = await db
        .select()
        .from(testPlans)
        .where(and(eq(testPlans.workspaceId, workspaceId), eq(testPlans.id, execution.planId)))
        .limit(1);
      if (!planRows[0] || planRows[0].archived) throw new DomainError("该计划已归档，不能修改执行结果");
      const snapshot = safeJsonParse<ExecutionSnapshot>(execution.snapshot, {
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
      });
      if (input.status === "failed") {
        const finalStep = input.actualResults.filter((item) => item.actual.trim()).at(-1);
        if (!finalStep) throw new DomainError("标记失败前，请至少填写一条实际结果");
      }
      await db
        .update(executions)
        .set({
          status: input.status,
          actualResults: JSON.stringify(input.actualResults),
          memo: input.memo,
          executedAt: now,
          updatedAt: now
        })
        .where(eq(executions.id, input.id));
      const siblings = await db
        .select({ status: executions.status })
        .from(executions)
        .where(and(eq(executions.workspaceId, workspaceId), eq(executions.planId, execution.planId)));
      const hasTodo = siblings.some((item) => item.status === "todo");
      if (!hasTodo && planRows[0].status === "active") {
        await db
          .update(testPlans)
          .set({ status: "completed", updatedAt: now })
          .where(eq(testPlans.id, execution.planId));
      }
      const label = { passed: "通过", failed: "失败", blocked: "阻塞", skipped: "跳过" }[input.status];
      await auditActor(workspaceId, input.actorId, {
        entityType: "execution",
        entityId: input.id,
        action: "execution.save",
        detail: `将 ${snapshot.caseCode || "用例"}「${snapshot.title}」标记为${label}`
      });
      return `${snapshot.caseCode || "用例"} 已记录为“${label}”`;
    }

    case "execution.reassign": {
      const input = executionReassignSchema.parse(payload);
      const existing = await db
        .select()
        .from(executions)
        .where(and(eq(executions.workspaceId, workspaceId), eq(executions.id, input.id)))
        .limit(1);
      if (!existing[0]) throw new DomainError("执行任务不存在");
      await db
        .update(executions)
        .set({ assigneeId: input.assigneeId, updatedAt: now })
        .where(eq(executions.id, input.id));
      await auditActor(workspaceId, input.actorId, {
        entityType: "execution",
        entityId: input.id,
        action: "execution.reassign",
        detail: "重新分配执行任务负责人"
      });
      return "任务负责人已更新";
    }

    case "defect.createFromExecution": {
      const input = defectFromExecutionSchema.parse(payload);
      const existing = await db
        .select()
        .from(executions)
        .where(and(eq(executions.workspaceId, workspaceId), eq(executions.id, input.executionId)))
        .limit(1);
      const execution = existing[0];
      if (!execution) throw new DomainError("执行记录不存在");
      if (execution.status !== "failed" && execution.status !== "blocked") {
        throw new DomainError("只有失败或阻塞的执行记录可以创建缺陷");
      }
      const linked = await db
        .select()
        .from(defects)
        .where(
          and(
            eq(defects.workspaceId, workspaceId),
            eq(defects.executionId, input.executionId)
          )
        )
        .limit(1);
      if (linked[0]) throw new DomainError(`该执行记录已关联缺陷 ${linked[0].code}`);
      const planRows = await db
        .select()
        .from(testPlans)
        .where(and(eq(testPlans.workspaceId, workspaceId), eq(testPlans.id, execution.planId)))
        .limit(1);
      if (!planRows[0]) throw new DomainError("关联计划不存在");
      const snapshot = safeJsonParse<ExecutionSnapshot>(execution.snapshot, {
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
      });
      const existingDefects = await db
        .select({ code: defects.code })
        .from(defects)
        .where(eq(defects.workspaceId, workspaceId));
      const code = `BUG-${String(nextNumericCode(existingDefects.map((d) => d.code), "BUG", 0)).padStart(3, "0")}`;
      const id = randomUUID();
      await db.insert(defects).values({
        id,
        workspaceId,
        code,
        title: input.title,
        description: input.description,
        severity: input.severity,
        priority: input.priority,
        status: "new",
        versionId: planRows[0].versionId,
        module: snapshot.module,
        environment: execution.environment,
        build: execution.build,
        requirementId: snapshot.requirementIds[0] ?? null,
        caseId: execution.caseId,
        executionId: execution.id,
        reporterId: input.reporterId,
        assigneeId: input.assigneeId,
        resolution: "",
        dueDate: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
        createdAt: now,
        updatedAt: now,
        closedAt: null
      });
      await auditActor(workspaceId, input.reporterId, {
        entityType: "defect",
        entityId: id,
        action: "defect.createFromExecution",
        detail: `从执行记录创建缺陷 ${code}：${input.title}`
      });
      return `缺陷 ${code} 已创建并自动关联执行证据`;
    }

    case "defect.create": {
      const input = defectCreateSchema.parse(payload);
      await assertVersion(workspaceId, input.versionId);
      const existingDefects = await db
        .select({ code: defects.code })
        .from(defects)
        .where(eq(defects.workspaceId, workspaceId));
      const code = `BUG-${String(nextNumericCode(existingDefects.map((d) => d.code), "BUG", 0)).padStart(3, "0")}`;
      const id = randomUUID();
      await db.insert(defects).values({
        id,
        workspaceId,
        code,
        title: input.title,
        description: input.description,
        severity: input.severity,
        priority: input.priority,
        status: "new",
        versionId: input.versionId,
        module: input.module,
        environment: input.environment,
        build: input.build,
        requirementId: input.requirementId || null,
        caseId: input.caseId || null,
        executionId: null,
        reporterId: input.reporterId,
        assigneeId: input.assigneeId,
        resolution: "",
        dueDate: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
        createdAt: now,
        updatedAt: now,
        closedAt: null
      });
      await auditActor(workspaceId, input.reporterId, {
        entityType: "defect",
        entityId: id,
        action: "defect.create",
        detail: `手动创建缺陷 ${code}：${input.title}`
      });
      return `缺陷 ${code} 已创建`;
    }

    case "defect.update": {
      const input = defectUpdateSchema.parse(payload);
      const existing = await db
        .select()
        .from(defects)
        .where(and(eq(defects.workspaceId, workspaceId), eq(defects.id, input.id)))
        .limit(1);
      if (!existing[0]) throw new DomainError("缺陷不存在");
      await db
        .update(defects)
        .set({
          title: input.title,
          description: input.description,
          severity: input.severity,
          priority: input.priority,
          module: input.module,
          assigneeId: input.assigneeId,
          updatedAt: now
        })
        .where(eq(defects.id, input.id));
      await auditActor(workspaceId, input.actorId, {
        entityType: "defect",
        entityId: input.id,
        action: "defect.update",
        detail: `更新缺陷 ${existing[0].code} 的处理信息`
      });
      return `缺陷 ${existing[0].code} 已更新`;
    }

    case "defect.transition": {
      const input = defectTransitionSchema.parse(payload);
      const existing = await db
        .select()
        .from(defects)
        .where(and(eq(defects.workspaceId, workspaceId), eq(defects.id, input.id)))
        .limit(1);
      const defect = existing[0];
      if (!defect) throw new DomainError("缺陷不存在");
      if (!canDefectTransition(defect.status as DefectStatus, input.to)) {
        throw new DomainError(`缺陷不能从当前状态直接流转为“${input.to}”`);
      }
      if (["resolved", "pending_retest", "closed"].includes(input.to)) {
        throw new DomainError("请使用“提交修复”或“回归验证”操作完成对应流转");
      }
      await db
        .update(defects)
        .set({
          status: input.to,
          updatedAt: now,
          closedAt: input.to === "closed" ? now : input.to === "reopened" ? null : defect.closedAt
        })
        .where(eq(defects.id, input.id));
      if (input.note) {
        await db.insert(defectComments).values({
          id: randomUUID(),
          workspaceId,
          defectId: defect.id,
          authorId: (await getMember(workspaceId, input.actorId))?.id ?? "visitor",
          content: input.note,
          createdAt: now
        });
      }
      await auditActor(workspaceId, input.actorId, {
        entityType: "defect",
        entityId: input.id,
        action: "defect.transition",
        detail: `缺陷 ${defect.code} 从 ${defect.status} 流转为 ${input.to}`
      });
      return `缺陷 ${defect.code} 状态已更新`;
    }

    case "defect.resolve": {
      const input = defectResolveSchema.parse(payload);
      const existing = await db
        .select()
        .from(defects)
        .where(and(eq(defects.workspaceId, workspaceId), eq(defects.id, input.id)))
        .limit(1);
      const defect = existing[0];
      if (!defect) throw new DomainError("缺陷不存在");
      if (!canDefectTransition(defect.status as DefectStatus, "pending_retest")) {
        throw new DomainError("只有“处理中”或“重新打开”的缺陷可以提交修复");
      }
      await db
        .update(defects)
        .set({
          status: "pending_retest",
          resolution: input.resolution,
          updatedAt: now
        })
        .where(eq(defects.id, input.id));
      await db.insert(defectComments).values({
        id: randomUUID(),
        workspaceId,
        defectId: defect.id,
        authorId: (await getMember(workspaceId, input.actorId))?.id ?? "visitor",
        content: `提交修复：${input.resolution}`,
        createdAt: now
      });
      await auditActor(workspaceId, input.actorId, {
        entityType: "defect",
        entityId: input.id,
        action: "defect.resolve",
        detail: `缺陷 ${defect.code} 已提交修复并进入待回归`
      });
      return `缺陷 ${defect.code} 已提交修复，进入待回归`;
    }

    case "defect.retest": {
      const input = defectRetestSchema.parse(payload);
      const existing = await db
        .select()
        .from(defects)
        .where(and(eq(defects.workspaceId, workspaceId), eq(defects.id, input.id)))
        .limit(1);
      const defect = existing[0];
      if (!defect) throw new DomainError("缺陷不存在");
      if (defect.status !== "pending_retest") {
        throw new DomainError("只有“待回归”的缺陷可以执行回归验证");
      }
      const nextStatus: DefectStatus = input.passed ? "closed" : "reopened";
      if (!input.passed && !input.note.trim()) {
        throw new DomainError("回归未通过时请填写复现说明");
      }
      await db
        .update(defects)
        .set({
          status: nextStatus,
          closedAt: input.passed ? now : null,
          updatedAt: now
        })
        .where(eq(defects.id, input.id));
      await db.insert(defectComments).values({
        id: randomUUID(),
        workspaceId,
        defectId: defect.id,
        authorId: (await getMember(workspaceId, input.actorId))?.id ?? "visitor",
        content: input.passed
          ? "回归验证通过，关闭缺陷。" + (input.note ? ` 备注：${input.note}` : "")
          : `回归验证未通过，重新打开缺陷。${input.note}`,
        createdAt: now
      });
      await auditActor(workspaceId, input.actorId, {
        entityType: "defect",
        entityId: input.id,
        action: "defect.retest",
        detail: input.passed
          ? `缺陷 ${defect.code} 回归通过并关闭`
          : `缺陷 ${defect.code} 回归失败并重新打开`
      });
      return input.passed
        ? `缺陷 ${defect.code} 回归通过并关闭`
        : `缺陷 ${defect.code} 已重新打开`;
    }

    case "defect.comment": {
      const input = commentSchema.parse(payload);
      const existing = await db
        .select()
        .from(defects)
        .where(and(eq(defects.workspaceId, workspaceId), eq(defects.id, input.defectId)))
        .limit(1);
      if (!existing[0]) throw new DomainError("缺陷不存在");
      const id = randomUUID();
      await db.insert(defectComments).values({
        id,
        workspaceId,
        defectId: input.defectId,
        authorId: input.authorId,
        content: input.content,
        createdAt: now
      });
      await db
        .update(defects)
        .set({ updatedAt: now })
        .where(eq(defects.id, input.defectId));
      await auditActor(workspaceId, input.authorId, {
        entityType: "defect",
        entityId: input.defectId,
        action: "defect.comment",
        detail: `评论了缺陷 ${existing[0].code}`
      });
      return "评论已发布";
    }

    case "regression.create": {
      const input = regressionCreateSchema.parse(payload);
      await assertVersion(workspaceId, input.versionId);
      const snapshot = await loadWorkspaceSnapshot(workspaceId);
      const candidateIds = new Set(input.caseIds);
      const validCases = snapshot.cases.filter(
        (item) => candidateIds.has(item.id) && !item.archived
      );
      if (validCases.length === 0) throw new DomainError("所选回归用例不存在或已归档");
      const planCode = `PLAN-${String(nextNumericCode(snapshot.plans.map((p) => p.code), "PLAN", 20)).padStart(3, "0")}`;
      const planId = randomUUID();
      await db.insert(testPlans).values({
        id: planId,
        workspaceId,
        code: planCode,
        title: input.title,
        type: "regression",
        versionId: input.versionId,
        build: input.build,
        environment: input.environment,
        ownerId: input.ownerId,
        status: "active",
        startDate: now.slice(0, 10),
        dueDate: input.dueDate,
        description:
          input.note ||
          "根据失败用例、关联需求及待回归缺陷自动生成的回归范围。",
        createdAt: now,
        updatedAt: now,
        archived: false
      });
      const reqMap = new Map(snapshot.requirements.map((item) => [item.id, item]));
      await db.insert(executions).values(
        validCases.map((item) => {
          const linkedReqIds = snapshot.requirementCases
            .filter((link) => link.caseId === item.id)
            .map((link) => link.requirementId);
          const reqs = linkedReqIds.map((id) => reqMap.get(id)).filter(Boolean);
          const executionSnapshot: ExecutionSnapshot = {
            title: item.title,
            caseCode: item.code,
            module: item.module,
            precondition: item.precondition,
            steps: item.steps,
            priority: item.priority,
            type: item.type,
            caseVersion: item.version,
            requirementIds: linkedReqIds,
            requirementCodes: reqs.map((req) => req!.code),
            requirementTitles: reqs.map((req) => req!.title)
          };
          return {
            id: randomUUID(),
            workspaceId,
            planId,
            caseId: item.id,
            assigneeId: input.assigneeId,
            status: "todo" as const,
            snapshot: JSON.stringify(executionSnapshot),
            actualResults: JSON.stringify(item.steps.map((_, index) => ({ step: index + 1, actual: "" }))),
            environment: input.environment,
            build: input.build,
            memo: "回归范围由系统基于当前失败与待回归证据生成。",
            executedAt: null,
            createdAt: now,
            updatedAt: now
          };
        })
      );
      await auditActor(workspaceId, input.ownerId, {
        entityType: "plan",
        entityId: planId,
        action: "regression.create",
        detail: `生成回归计划 ${planCode}，包含 ${validCases.length} 条用例`
      });
      return `回归计划 ${planCode} 已生成，共 ${validCases.length} 条用例`;
    }

    case "release.create": {
      const input = releaseCreateSchema.parse(payload);
      await assertVersion(workspaceId, input.versionId);
      const existing = await db
        .select()
        .from(releaseReviews)
        .where(
          and(
            eq(releaseReviews.workspaceId, workspaceId),
            eq(releaseReviews.versionId, input.versionId)
          )
        )
        .limit(1);
      if (existing[0]) throw new DomainError(`该版本已存在发布评审 ${existing[0].code}`);
      const rows = await db
        .select({ code: releaseReviews.code })
        .from(releaseReviews)
        .where(eq(releaseReviews.workspaceId, workspaceId));
      const code = `REL-${String(nextNumericCode(rows.map((r) => r.code), "REL", 0)).padStart(3, "0")}`;
      const id = randomUUID();
      await db.insert(releaseReviews).values({
        id,
        workspaceId,
        versionId: input.versionId,
        code,
        title: input.title,
        status: "in_review",
        decision: "pending",
        notes: input.notes,
        productConfirmedBy: null,
        productConfirmedAt: null,
        createdBy: input.createdBy,
        createdAt: now,
        updatedAt: now
      });
      await auditActor(workspaceId, input.createdBy, {
        entityType: "release",
        entityId: id,
        action: "release.create",
        detail: `创建发布评审 ${code}：${input.title}`
      });
      return `发布评审 ${code} 已创建`;
    }

    case "release.update": {
      const input = releaseUpdateSchema.parse(payload);
      const existing = await db
        .select()
        .from(releaseReviews)
        .where(and(eq(releaseReviews.workspaceId, workspaceId), eq(releaseReviews.id, input.id)))
        .limit(1);
      if (!existing[0]) throw new DomainError("发布评审不存在");
      await db
        .update(releaseReviews)
        .set({ title: input.title, notes: input.notes, updatedAt: now })
        .where(eq(releaseReviews.id, input.id));
      await auditActor(workspaceId, input.actorId, {
        entityType: "release",
        entityId: input.id,
        action: "release.update",
        detail: `更新发布评审 ${existing[0].code} 的意见`
      });
      return `发布评审 ${existing[0].code} 已更新`;
    }

    case "release.confirm": {
      const input = releaseConfirmSchema.parse(payload);
      const existing = await db
        .select()
        .from(releaseReviews)
        .where(and(eq(releaseReviews.workspaceId, workspaceId), eq(releaseReviews.id, input.id)))
        .limit(1);
      const review = existing[0];
      if (!review) throw new DomainError("发布评审不存在");
      const snapshot = await loadWorkspaceSnapshot(workspaceId);
      const metrics = computeVersionMetrics(snapshot, review.versionId);
      const decision = metrics.releaseReady ? "pass" : "pass_with_risk";
      await db
        .update(releaseReviews)
        .set({
          status: "approved",
          decision,
          notes: input.notes,
          productConfirmedBy: input.confirmedBy,
          productConfirmedAt: now,
          updatedAt: now
        })
        .where(eq(releaseReviews.id, input.id));
      await auditActor(workspaceId, input.confirmedBy, {
        entityType: "release",
        entityId: input.id,
        action: "release.confirm",
        detail:
          decision === "pass"
            ? `产品负责人确认 ${review.code} 发布通过`
            : `产品负责人带风险确认 ${review.code} 发布`
      });
      return decision === "pass"
        ? "发布确认完成：全部质量门槛通过"
        : "已带风险确认发布；评审报告记录了当前未通过的门槛";
    }

    case "workspace.reset": {
      await seedWorkspace(db, workspaceId);
      await touchWorkspace(workspaceId);
      return "演示数据已恢复到初始状态";
    }

    default:
      throw new DomainError(`未知操作：${action}`, 404);
  }
}

export async function handleActionRequest(action: string, payload: unknown): Promise<{
  ok: true;
  message: string;
  snapshot: Awaited<ReturnType<typeof loadWorkspaceSnapshot>>;
} | {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string[]>;
}> {
  try {
    const { visitorId } = await getOrCreateVisitorId();
    await ensureVisitorWorkspace(visitorId);
    const message = await executeWorkspaceAction(visitorId, action, payload);
    const snapshot = await loadWorkspaceSnapshot(visitorId);
    return { ok: true, message, snapshot };
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        ok: false,
        error: error.issues[0]?.message ?? "提交的数据格式不正确",
        fieldErrors: error.flatten().fieldErrors as Record<string, string[]>
      };
    }
    if (error instanceof DomainError) {
      return { ok: false, error: error.message };
    }
    console.error("[QAFlow action error]", error);
    return { ok: false, error: "操作失败，请稍后重试" };
  }
}

const zId = z.object({
  id: z.string().min(1),
  actorId: z.string().optional()
});
const zCaseReview = z.object({
  id: z.string().min(1),
  reviewStatus: z.enum(["draft", "in_review", "active", "changes_requested"]),
  actorId: z.string().optional()
});
