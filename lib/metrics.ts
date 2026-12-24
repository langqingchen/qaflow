import {
  DEFECT_STATUS_META,
  SEVERITY_META
} from "@/lib/config";
import type {
  Defect,
  DefectStatus,
  Execution,
  QualityGate,
  Requirement,
  VersionMetrics,
  WorkspaceSnapshot
} from "@/lib/types";
import { clamp } from "@/lib/utils";

export const TERMINAL_DEFECT_STATUSES: DefectStatus[] = ["closed", "rejected", "deferred"];

export function isActiveDefect(defect: Pick<Defect, "status">): boolean {
  return !TERMINAL_DEFECT_STATUSES.includes(defect.status);
}

export function computeVersionMetrics(snapshot: WorkspaceSnapshot, versionId: string): VersionMetrics {
  const versionReqs = snapshot.requirements.filter((req) => req.versionId === versionId && !req.archived);
  const reqIds = new Set(versionReqs.map((req) => req.id));
  const requirementCases = snapshot.requirementCases.filter((link) => reqIds.has(link.requirementId));
  const coveredReqIds = new Set(requirementCases.map((link) => link.requirementId));
  const linkedCaseIds = new Set(requirementCases.map((link) => link.caseId));
  const activeCases = snapshot.cases.filter((item) => !item.archived && linkedCaseIds.has(item.id));

  const versionPlans = snapshot.plans.filter((plan) => plan.versionId === versionId && !plan.archived);
  const planIds = new Set(versionPlans.map((plan) => plan.id));
  const versionExecutions = snapshot.executions.filter((execution) => planIds.has(execution.planId));
  const countStatus = (status: Execution["status"]) =>
    versionExecutions.filter((execution) => execution.status === status).length;

  const passed = countStatus("passed");
  const failed = countStatus("failed");
  const blocked = countStatus("blocked");
  const skipped = countStatus("skipped");
  const todo = countStatus("todo");
  const executionDone = passed + failed + blocked + skipped;
  const passDenominator = passed + failed + blocked;

  const versionDefects = snapshot.defects.filter((defect) => defect.versionId === versionId);
  const activeDefects = versionDefects.filter(isActiveDefect);
  const closedDefects = versionDefects.filter((defect) => defect.status === "closed");
  const criticalOpen = activeDefects.filter(
    (defect) => defect.severity === "blocker" || defect.severity === "critical"
  ).length;
  const regressionPending = activeDefects.filter(
    (defect) => defect.status === "pending_retest" || defect.status === "resolved"
  ).length;

  const highPriorityReqs = versionReqs.filter((req) => req.priority === "P0" || req.priority === "P1");
  const highPriorityCovered = highPriorityReqs.filter((req) => coveredReqIds.has(req.id)).length;
  const highPriorityCoverage = highPriorityReqs.length
    ? (highPriorityCovered / highPriorityReqs.length) * 100
    : 100;
  const requirementCoverage = versionReqs.length
    ? (versionReqs.filter((req) => coveredReqIds.has(req.id)).length / versionReqs.length) * 100
    : 0;
  const executionProgress = versionExecutions.length
    ? (executionDone / versionExecutions.length) * 100
    : 0;
  const passRate = passDenominator ? (passed / passDenominator) * 100 : 0;

  const gates: QualityGate[] = [
    {
      id: "coverage",
      label: "核心需求覆盖",
      description: "所有 P0 / P1 需求至少关联一条有效测试用例",
      passed: highPriorityReqs.length > 0 && highPriorityCoverage === 100,
      value: `${highPriorityCovered}/${highPriorityReqs.length}`,
      target: "100%"
    },
    {
      id: "execution",
      label: "测试执行完成",
      description: "版本关联计划中的执行任务均已有明确结果",
      passed: versionExecutions.length > 0 && todo === 0,
      value: `${executionDone}/${versionExecutions.length}`,
      target: "全部完成"
    },
    {
      id: "pass-rate",
      label: "用例通过率",
      description: "已执行用例中通过比例不低于 90%（跳过不计入分母）",
      passed: passDenominator > 0 && passRate >= 90,
      value: `${passRate.toFixed(1)}%`,
      target: "≥ 90%"
    },
    {
      id: "critical",
      label: "严重缺陷清零",
      description: "不存在未关闭的致命或严重级缺陷",
      passed: criticalOpen === 0,
      value: `${criticalOpen} 项未关闭`,
      target: "0 项"
    },
    {
      id: "retest",
      label: "待回归缺陷清零",
      description: "已解决的缺陷全部完成回归验证并关闭",
      passed: regressionPending === 0,
      value: `${regressionPending} 项待回归`,
      target: "0 项"
    }
  ];
  const gatesPassed = gates.filter((gate) => gate.passed).length;

  return {
    versionId,
    requirementTotal: versionReqs.length,
    requirementCovered: versionReqs.filter((req) => coveredReqIds.has(req.id)).length,
    requirementCoverage,
    highPriorityCoverage,
    caseTotal: activeCases.length,
    executionTotal: versionExecutions.length,
    executionDone,
    executionProgress,
    passed,
    failed,
    blocked,
    skipped,
    todo,
    passRate,
    defectTotal: versionDefects.length,
    activeDefects: activeDefects.length,
    closedDefects: closedDefects.length,
    criticalOpen,
    regressionPending,
    gates,
    gatesPassed,
    gatesTotal: gates.length,
    releaseReady: gates.every((gate) => gate.passed)
  };
}

export function getSeverityDistribution(snapshot: WorkspaceSnapshot, versionId?: string) {
  const pool = versionId
    ? snapshot.defects.filter((defect) => defect.versionId === versionId)
    : snapshot.defects;
  return (["blocker", "critical", "major", "minor", "trivial"] as const).map((severity) => ({
    severity,
    label: SEVERITY_META[severity].label,
    value: pool.filter((defect) => defect.severity === severity).length,
    active: pool.filter((defect) => defect.severity === severity && isActiveDefect(defect)).length,
    color:
      severity === "blocker"
        ? "#8f2d2d"
        : severity === "critical"
          ? "#d45a45"
          : severity === "major"
            ? "#d2952f"
            : severity === "minor"
              ? "#4d7dae"
              : "#7a8580"
  }));
}

export function getDefectStatusDistribution(snapshot: WorkspaceSnapshot, versionId?: string) {
  const pool = versionId
    ? snapshot.defects.filter((defect) => defect.versionId === versionId)
    : snapshot.defects;
  return (Object.keys(DEFECT_STATUS_META) as DefectStatus[])
    .map((status) => ({
      status,
      label: DEFECT_STATUS_META[status].label,
      value: pool.filter((defect) => defect.status === status).length
    }))
    .filter((item) => item.value > 0);
}

export function getExecutionTrend(snapshot: WorkspaceSnapshot, versionId?: string, days = 12) {
  const versionPlans = versionId
    ? new Set(snapshot.plans.filter((plan) => plan.versionId === versionId).map((plan) => plan.id))
    : null;
  const executions = snapshot.executions.filter(
    (execution) => !versionPlans || versionPlans.has(execution.planId)
  );
  const pointDays = Array.from({ length: days }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (days - 1 - index));
    return date;
  });

  let cumulativePassed = 0;
  let cumulativeFailed = 0;
  return pointDays.map((day) => {
    const dayKey = day.toISOString().slice(0, 10);
    const dailyExecutions = executions.filter(
      (execution) => execution.executedAt?.slice(0, 10) === dayKey
    );
    const passed = dailyExecutions.filter((execution) => execution.status === "passed").length;
    const failed = dailyExecutions.filter((execution) => execution.status === "failed").length;
    const blocked = dailyExecutions.filter((execution) => execution.status === "blocked").length;
    cumulativePassed += passed;
    cumulativeFailed += failed;
    return {
      date: `${day.getMonth() + 1}/${day.getDate()}`,
      isoDate: dayKey,
      passed,
      failed,
      blocked,
      cumulativePassed,
      cumulativeFailed,
      executed: passed + failed + blocked
    };
  });
}

export function getModuleQuality(snapshot: WorkspaceSnapshot, versionId: string) {
  const reqs = snapshot.requirements.filter((req) => req.versionId === versionId && !req.archived);
  const modules = Array.from(new Set(reqs.map((req) => req.module)));
  return modules.map((module) => {
    const moduleReqs = reqs.filter((req) => req.module === module);
    const reqIds = new Set(moduleReqs.map((req) => req.id));
    const coveredReqIds = new Set(
      snapshot.requirementCases
        .filter((link) => reqIds.has(link.requirementId))
        .map((link) => link.requirementId)
    );
    const covered = coveredReqIds.size;
    const defects = snapshot.defects.filter(
      (defect) => defect.versionId === versionId && defect.module === module
    );
    const open = defects.filter(isActiveDefect).length;
    const weightedOpen = defects
      .filter(isActiveDefect)
      .reduce((sum, defect) => sum + SEVERITY_META[defect.severity].weight, 0);
    return {
      module,
      requirements: moduleReqs.length,
      covered,
      coverage: moduleReqs.length ? clamp((covered / moduleReqs.length) * 100) : 0,
      defects: defects.length,
      openDefects: open,
      riskScore: weightedOpen
    };
  });
}

export function getRequirementCoverageDetail(snapshot: WorkspaceSnapshot, requirement: Requirement) {
  const links = snapshot.requirementCases.filter((link) => link.requirementId === requirement.id);
  const caseIds = new Set(links.map((link) => link.caseId));
  const cases = snapshot.cases.filter((item) => caseIds.has(item.id) && !item.archived);
  const executions = snapshot.executions.filter((execution) => caseIds.has(execution.caseId));
  const defects = snapshot.defects.filter((defect) => defect.requirementId === requirement.id);
  const latestByCase = new Map<string, Execution>();
  executions
    .slice()
    .sort((a, b) => (b.executedAt ?? b.updatedAt).localeCompare(a.executedAt ?? a.updatedAt))
    .forEach((execution) => {
      if (!latestByCase.has(execution.caseId)) latestByCase.set(execution.caseId, execution);
    });
  const latest = Array.from(latestByCase.values());
  const passed = latest.filter((execution) => execution.status === "passed").length;
  const failed = latest.filter((execution) => execution.status === "failed").length;
  return {
    cases,
    latestExecutions: latest,
    defects,
    passed,
    failed,
    coverage: cases.length > 0 ? 100 : 0
  };
}

export function getOverallMetrics(snapshot: WorkspaceSnapshot) {
  const currentVersionId = snapshot.project.currentVersionId;
  const current = computeVersionMetrics(snapshot, currentVersionId);
  const activeDefects = snapshot.defects.filter(isActiveDefect);
  const allExecutions = snapshot.executions;
  const totalPassed = allExecutions.filter((e) => e.status === "passed").length;
  const totalDenominator = allExecutions.filter((e) =>
    ["passed", "failed", "blocked"].includes(e.status)
  ).length;
  return {
    current,
    activeDefects: activeDefects.length,
    criticalOpen: activeDefects.filter((d) => d.severity === "blocker" || d.severity === "critical").length,
    allPassRate: totalDenominator ? (totalPassed / totalDenominator) * 100 : 0,
    totalExecutions: allExecutions.length,
    totalCases: snapshot.cases.filter((c) => !c.archived).length,
    totalRequirements: snapshot.requirements.filter((r) => !r.archived).length,
    totalDefects: snapshot.defects.length
  };
}
