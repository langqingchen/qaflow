import { isActiveDefect } from "@/lib/metrics";
import type { WorkspaceSnapshot } from "@/lib/types";

export function nextNumericCode(codes: string[], prefix: string, minimum = 0): number {
  const pattern = new RegExp(`^${prefix}-(\\d+)$`);
  const highest = codes.reduce((max, code) => {
    const match = code.match(pattern);
    return match ? Math.max(max, Number(match[1])) : max;
  }, minimum);
  return highest + 1;
}

export function candidateCaseIds(snapshot: WorkspaceSnapshot, versionId: string): string[] {
  const planIds = new Set(
    snapshot.plans
      .filter((plan) => plan.versionId === versionId && !plan.archived)
      .map((plan) => plan.id)
  );
  const result = new Set<string>();

  snapshot.executions.forEach((execution) => {
    if (
      planIds.has(execution.planId) &&
      (execution.status === "failed" || execution.status === "blocked")
    ) {
      result.add(execution.caseId);
    }
  });

  snapshot.defects.forEach((defect) => {
    if (defect.versionId !== versionId || !isActiveDefect(defect)) return;
    if (defect.caseId) result.add(defect.caseId);
    if (defect.requirementId) {
      snapshot.requirementCases
        .filter((link) => link.requirementId === defect.requirementId)
        .forEach((link) => result.add(link.caseId));
    }
  });

  const validCaseIds = new Set(
    snapshot.cases.filter((item) => !item.archived).map((item) => item.id)
  );
  return Array.from(result).filter((caseId) => validCaseIds.has(caseId));
}

export function latestPlanForVersion(snapshot: WorkspaceSnapshot, versionId: string) {
  return snapshot.plans
    .filter((plan) => plan.versionId === versionId && !plan.archived)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}
