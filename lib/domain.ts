import {
  DEFECT_TRANSITIONS,
  REQUIREMENT_TRANSITIONS
} from "@/lib/config";
import type { DefectStatus, RequirementStatus } from "@/lib/types";

export function canRequirementTransition(from: RequirementStatus, to: RequirementStatus): boolean {
  return REQUIREMENT_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canDefectTransition(from: DefectStatus, to: DefectStatus): boolean {
  return DEFECT_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isReleaseBlockingSeverity(severity: string): boolean {
  return severity === "blocker" || severity === "critical";
}

export function allowedDefectTargets(from: DefectStatus): DefectStatus[] {
  return DEFECT_TRANSITIONS[from] ?? [];
}
