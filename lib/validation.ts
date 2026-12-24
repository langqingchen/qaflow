import { z } from "zod";

const id = z.string().min(1).max(120);
const shortText = z.string().trim().min(1, "此项不能为空").max(160, "内容过长");
const longText = z.string().trim().min(1, "此项不能为空").max(8000, "内容过长");
const optionalText = z.string().trim().max(8000).optional().default("");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "请选择有效日期");

export const stepSchema = z.object({
  action: z.string().trim().min(1, "操作步骤不能为空").max(500),
  expected: z.string().trim().min(1, "预期结果不能为空").max(500)
});

export const requirementCreateSchema = z.object({
  title: shortText,
  module: shortText,
  versionId: id,
  description: longText,
  acceptanceCriteria: z.string().trim().min(1, "至少填写一条验收标准").max(4000),
  priority: z.enum(["P0", "P1", "P2", "P3"]),
  risk: z.enum(["high", "medium", "low"]),
  ownerId: id
});

export const requirementUpdateSchema = requirementCreateSchema.extend({ id });

export const transitionSchema = z.object({
  id,
  to: z.enum(["draft", "reviewing", "approved", "in_dev", "ready_for_test", "verified"]),
  actorId: id.optional()
});

export const caseCreateSchema = z.object({
  title: shortText,
  module: shortText,
  precondition: optionalText,
  steps: z.array(stepSchema).min(1, "至少填写一个步骤").max(30),
  priority: z.enum(["P0", "P1", "P2", "P3"]),
  type: z.enum(["functional", "regression", "boundary", "exception", "usability", "security"]),
  requirementIds: z.array(id).max(20).default([]),
  createdBy: id.optional()
});

export const caseUpdateSchema = caseCreateSchema.extend({ id });

export const planCreateSchema = z
  .object({
    title: shortText,
    type: z.enum(["standard", "regression"]).default("standard"),
    versionId: id,
    build: shortText,
    environment: shortText,
    ownerId: id,
    assigneeId: id,
    startDate: isoDate,
    dueDate: isoDate,
    description: optionalText,
    caseIds: z.array(id).min(1, "请至少选择一条用例").max(200)
  })
  .refine((value) => value.dueDate >= value.startDate, {
    message: "计划结束日期不能早于开始日期",
    path: ["dueDate"]
  });

export const planStatusSchema = z.object({
  id,
  status: z.enum(["draft", "active", "completed", "archived"])
});

export const executionSaveSchema = z.object({
  id,
  status: z.enum(["passed", "failed", "blocked", "skipped"]),
  actualResults: z
    .array(
      z.object({
        step: z.number().int().min(1),
        actual: z.string().max(2000)
      })
    )
    .max(30),
  memo: z.string().max(4000).optional().default(""),
  actorId: id.optional()
});

export const executionReassignSchema = z.object({
  id,
  assigneeId: id,
  actorId: id.optional()
});

export const defectFromExecutionSchema = z.object({
  executionId: id,
  title: shortText,
  description: longText,
  severity: z.enum(["blocker", "critical", "major", "minor", "trivial"]),
  priority: z.enum(["P0", "P1", "P2", "P3"]),
  assigneeId: id,
  reporterId: id
});

export const defectCreateSchema = z.object({
  title: shortText,
  description: longText,
  severity: z.enum(["blocker", "critical", "major", "minor", "trivial"]),
  priority: z.enum(["P0", "P1", "P2", "P3"]),
  versionId: id,
  module: shortText,
  environment: shortText,
  build: shortText,
  requirementId: id.nullable().optional(),
  caseId: id.nullable().optional(),
  assigneeId: id,
  reporterId: id
});

export const defectUpdateSchema = z.object({
  id,
  title: shortText,
  description: longText,
  severity: z.enum(["blocker", "critical", "major", "minor", "trivial"]),
  priority: z.enum(["P0", "P1", "P2", "P3"]),
  module: shortText,
  assigneeId: id,
  actorId: id.optional()
});

export const defectTransitionSchema = z.object({
  id,
  to: z.enum([
    "new",
    "triaged",
    "in_progress",
    "resolved",
    "pending_retest",
    "closed",
    "reopened",
    "rejected",
    "deferred"
  ]),
  actorId: id.optional(),
  note: z.string().trim().max(2000).optional().default("")
});

export const defectResolveSchema = z.object({
  id,
  resolution: z.string().trim().min(4, "请填写修复说明").max(3000),
  actorId: id.optional()
});

export const defectRetestSchema = z.object({
  id,
  passed: z.boolean(),
  note: z.string().trim().max(2000).optional().default(""),
  actorId: id.optional()
});

export const commentSchema = z.object({
  defectId: id,
  authorId: id,
  content: z.string().trim().min(1, "评论内容不能为空").max(2000)
});

export const regressionCreateSchema = z.object({
  versionId: id,
  title: shortText,
  build: shortText,
  environment: shortText,
  ownerId: id,
  assigneeId: id,
  dueDate: isoDate,
  note: z.string().trim().max(2000).optional().default(""),
  caseIds: z.array(id).min(1, "当前没有可纳入回归的用例")
});

export const releaseCreateSchema = z.object({
  versionId: id,
  title: shortText,
  notes: optionalText,
  createdBy: id
});

export const releaseUpdateSchema = z.object({
  id,
  title: shortText,
  notes: z.string().trim().max(8000).optional().default(""),
  actorId: id.optional()
});

export const releaseConfirmSchema = z.object({
  id,
  confirmedBy: id,
  notes: z.string().trim().min(4, "请填写发布确认意见").max(4000)
});
