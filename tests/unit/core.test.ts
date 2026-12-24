import { describe, expect, it } from "vitest";
import {
  canDefectTransition,
  canRequirementTransition
} from "@/lib/domain";
import {
  computeVersionMetrics,
  getExecutionTrend,
  isActiveDefect
} from "@/lib/metrics";
import type { WorkspaceSnapshot } from "@/lib/types";
import { candidateCaseIds, nextNumericCode } from "@/lib/workflow-helpers";

function createSnapshot(): WorkspaceSnapshot {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 2 * 86_400_000).toISOString();
  return {
    workspace: {
      id: "ws-test",
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(Date.now() + 14 * 86_400_000).toISOString()
    },
    project: {
      id: "project",
      workspaceId: "ws-test",
      name: "测试项目",
      code: "DEMO",
      description: "",
      currentVersionId: "v2",
      createdAt: now,
      updatedAt: now
    },
    versions: [
      { id: "v2", workspaceId: "ws-test", name: "v2.0", code: "v2.0", status: "testing", objective: "", releaseDate: now.slice(0, 10), createdAt: now }
    ],
    members: [
      { id: "lead", workspaceId: "ws-test", name: "负责人", role: "lead", title: "测试负责人", color: "#000", initials: "负" },
      { id: "tester", workspaceId: "ws-test", name: "测试员", role: "tester", title: "测试工程师", color: "#000", initials: "测" },
      { id: "dev", workspaceId: "ws-test", name: "开发", role: "developer", title: "开发", color: "#000", initials: "开" },
      { id: "product", workspaceId: "ws-test", name: "产品", role: "product", title: "产品", color: "#000", initials: "产" }
    ],
    requirements: [
      {
        id: "r1", workspaceId: "ws-test", code: "REQ-001", versionId: "v2", module: "订单", title: "提交订单",
        description: "", acceptanceCriteria: ["可以提交"], priority: "P0", risk: "high", status: "ready_for_test",
        ownerId: "product", createdAt: now, updatedAt: now, archived: false, sortOrder: 1
      },
      {
        id: "r2", workspaceId: "ws-test", code: "REQ-002", versionId: "v2", module: "订单", title: "取消订单",
        description: "", acceptanceCriteria: ["可以取消"], priority: "P1", risk: "medium", status: "ready_for_test",
        ownerId: "product", createdAt: now, updatedAt: now, archived: false, sortOrder: 2
      }
    ],
    cases: [
      {
        id: "c1", workspaceId: "ws-test", code: "TC-001", module: "订单", title: "正常提交订单",
        precondition: "", steps: [{ action: "提交", expected: "成功" }], priority: "P0", type: "functional",
        reviewStatus: "active", status: "active", createdBy: "tester", createdAt: now, updatedAt: now,
        archived: false, version: 2, tags: []
      },
      {
        id: "c2", workspaceId: "ws-test", code: "TC-002", module: "订单", title: "取消待支付订单",
        precondition: "", steps: [{ action: "取消", expected: "库存释放" }], priority: "P1", type: "functional",
        reviewStatus: "active", status: "active", createdBy: "tester", createdAt: now, updatedAt: now,
        archived: false, version: 1, tags: []
      }
    ],
    requirementCases: [
      { workspaceId: "ws-test", requirementId: "r1", caseId: "c1" },
      { workspaceId: "ws-test", requirementId: "r2", caseId: "c2" }
    ],
    plans: [
      {
        id: "plan", workspaceId: "ws-test", code: "PLAN-001", title: "全量测试", type: "standard", versionId: "v2",
        build: "2.0.0", environment: "测试环境", ownerId: "lead", status: "active",
        startDate: earlier.slice(0, 10), dueDate: now.slice(0, 10), description: "", createdAt: earlier,
        updatedAt: now, archived: false
      }
    ],
    executions: [
      {
        id: "e1", workspaceId: "ws-test", planId: "plan", caseId: "c1", assigneeId: "tester", status: "passed",
        snapshot: {
          title: "正常提交订单", caseCode: "TC-001", module: "订单", precondition: "", steps: [{ action: "提交", expected: "成功" }],
          priority: "P0", type: "functional", caseVersion: 1, requirementIds: ["r1"], requirementCodes: ["REQ-001"], requirementTitles: ["提交订单"]
        },
        actualResults: [{ step: 1, actual: "成功" }], environment: "测试环境", build: "2.0.0", memo: "",
        executedAt: earlier, createdAt: earlier, updatedAt: earlier
      },
      {
        id: "e2", workspaceId: "ws-test", planId: "plan", caseId: "c2", assigneeId: "tester", status: "failed",
        snapshot: {
          title: "取消待支付订单", caseCode: "TC-002", module: "订单", precondition: "", steps: [{ action: "取消", expected: "库存释放" }],
          priority: "P1", type: "functional", caseVersion: 1, requirementIds: ["r2"], requirementCodes: ["REQ-002"], requirementTitles: ["取消订单"]
        },
        actualResults: [{ step: 1, actual: "库存未释放" }], environment: "测试环境", build: "2.0.0", memo: "",
        executedAt: now, createdAt: earlier, updatedAt: now
      }
    ],
    defects: [
      {
        id: "d1", workspaceId: "ws-test", code: "BUG-001", title: "取消订单后库存未释放", description: "",
        severity: "critical", priority: "P0", status: "in_progress", versionId: "v2", module: "订单",
        environment: "测试环境", build: "2.0.0", requirementId: "r2", caseId: "c2", executionId: "e2",
        reporterId: "tester", assigneeId: "dev", resolution: "", dueDate: now.slice(0, 10), createdAt: now,
        updatedAt: now, closedAt: null
      },
      {
        id: "d2", workspaceId: "ws-test", code: "BUG-002", title: "历史问题", description: "",
        severity: "minor", priority: "P3", status: "closed", versionId: "v2", module: "订单",
        environment: "测试环境", build: "2.0.0", requirementId: "r1", caseId: "c1", executionId: "e1",
        reporterId: "tester", assigneeId: "dev", resolution: "已修复", dueDate: now.slice(0, 10), createdAt: earlier,
        updatedAt: now, closedAt: now
      }
    ],
    comments: [],
    releases: [],
    auditLogs: []
  };
}

describe("质量指标", () => {
  it("从真实需求、执行与缺陷计算覆盖率和通过率", () => {
    const snapshot = createSnapshot();
    const metrics = computeVersionMetrics(snapshot, "v2");

    expect(metrics.requirementTotal).toBe(2);
    expect(metrics.requirementCovered).toBe(2);
    expect(metrics.requirementCoverage).toBe(100);
    expect(metrics.highPriorityCoverage).toBe(100);
    expect(metrics.caseTotal).toBe(2);
    expect(metrics.executionProgress).toBe(100);
    expect(metrics.passed).toBe(1);
    expect(metrics.failed).toBe(1);
    expect(metrics.passRate).toBe(50);
    expect(metrics.activeDefects).toBe(1);
    expect(metrics.criticalOpen).toBe(1);
    expect(metrics.releaseReady).toBe(false);
    expect(metrics.gates.find((gate) => gate.id === "pass-rate")?.passed).toBe(false);
    expect(metrics.gates.find((gate) => gate.id === "coverage")?.passed).toBe(true);
  });

  it("关闭缺陷或重新执行后指标会变化", () => {
    const snapshot = createSnapshot();
    snapshot.defects[0].status = "closed";
    snapshot.executions[1].status = "passed";
    const metrics = computeVersionMetrics(snapshot, "v2");

    expect(metrics.activeDefects).toBe(0);
    expect(metrics.criticalOpen).toBe(0);
    expect(metrics.passRate).toBe(100);
    expect(metrics.releaseReady).toBe(true);
    expect(metrics.gates.every((gate) => gate.passed)).toBe(true);
  });

  it("趋势图点数固定为请求天数，且累计值来自执行记录", () => {
    const snapshot = createSnapshot();
    const trend = getExecutionTrend(snapshot, "v2", 7);
    expect(trend).toHaveLength(7);
    expect(trend.at(-1)?.cumulativePassed).toBe(1);
    expect(trend.at(-1)?.cumulativeFailed).toBe(1);
  });
});

describe("状态机和业务规则", () => {
  it("只允许合法需求流转", () => {
    expect(canRequirementTransition("draft", "reviewing")).toBe(true);
    expect(canRequirementTransition("reviewing", "approved")).toBe(true);
    expect(canRequirementTransition("draft", "verified")).toBe(false);
  });

  it("支持缺陷修复待回归、回归关闭和重新打开", () => {
    expect(canDefectTransition("in_progress", "pending_retest")).toBe(true);
    expect(canDefectTransition("reopened", "pending_retest")).toBe(true);
    expect(canDefectTransition("pending_retest", "closed")).toBe(true);
    expect(canDefectTransition("pending_retest", "reopened")).toBe(true);
    expect(canDefectTransition("closed", "in_progress")).toBe(false);
  });

  it("区分活跃缺陷与终态缺陷", () => {
    expect(isActiveDefect({ status: "new" })).toBe(true);
    expect(isActiveDefect({ status: "pending_retest" })).toBe(true);
    expect(isActiveDefect({ status: "closed" })).toBe(false);
    expect(isActiveDefect({ status: "rejected" })).toBe(false);
    expect(isActiveDefect({ status: "deferred" })).toBe(false);
  });

  it("回归候选范围由失败执行和活跃缺陷关联推导", () => {
    const snapshot = createSnapshot();
    expect(candidateCaseIds(snapshot, "v2").sort()).toEqual(["c2"]);

    snapshot.executions[1].status = "passed";
    snapshot.defects[0].requirementId = "r1";
    snapshot.defects[0].caseId = null;
    expect(candidateCaseIds(snapshot, "v2")).toEqual(["c1"]);
  });

  it("业务编号按当前最大数字递增", () => {
    expect(nextNumericCode(["BUG-001", "BUG-017", "BUG-009"], "BUG", 0)).toBe(18);
    expect(nextNumericCode([], "PLAN", 20)).toBe(21);
  });
});
