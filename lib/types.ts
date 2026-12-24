export type RoleView = "lead" | "tester" | "developer" | "product";

export type Priority = "P0" | "P1" | "P2" | "P3";
export type RiskLevel = "high" | "medium" | "low";
export type RequirementStatus =
  | "draft"
  | "reviewing"
  | "approved"
  | "in_dev"
  | "ready_for_test"
  | "verified";
export type CasePriority = "P0" | "P1" | "P2" | "P3";
export type CaseType = "functional" | "regression" | "boundary" | "exception" | "usability" | "security";
export type ReviewStatus = "draft" | "in_review" | "active" | "changes_requested";
export type EntityLifecycle = "active" | "archived";
export type PlanStatus = "draft" | "active" | "completed" | "archived";
export type PlanType = "standard" | "regression";
export type ExecutionStatus = "todo" | "passed" | "failed" | "blocked" | "skipped";
export type Severity = "blocker" | "critical" | "major" | "minor" | "trivial";
export type DefectStatus =
  | "new"
  | "triaged"
  | "in_progress"
  | "resolved"
  | "pending_retest"
  | "closed"
  | "reopened"
  | "rejected"
  | "deferred";
export type ReleaseStatus = "planning" | "testing" | "in_review" | "approved" | "blocked";
export type MemberRole = RoleView;

export interface WorkspaceMeta {
  id: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  code: string;
  description: string;
  currentVersionId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Version {
  id: string;
  workspaceId: string;
  name: string;
  code: string;
  status: "planning" | "testing" | "released";
  objective: string;
  releaseDate: string;
  createdAt: string;
}

export interface Member {
  id: string;
  workspaceId: string;
  name: string;
  role: MemberRole;
  title: string;
  color: string;
  initials: string;
}

export interface Requirement {
  id: string;
  workspaceId: string;
  code: string;
  versionId: string;
  module: string;
  title: string;
  description: string;
  acceptanceCriteria: string[];
  priority: Priority;
  risk: RiskLevel;
  status: RequirementStatus;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  sortOrder: number;
}

export interface TestCaseStep {
  action: string;
  expected: string;
}

export interface TestCase {
  id: string;
  workspaceId: string;
  code: string;
  module: string;
  title: string;
  precondition: string;
  steps: TestCaseStep[];
  priority: CasePriority;
  type: CaseType;
  reviewStatus: ReviewStatus;
  status: EntityLifecycle;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  version: number;
  tags: string[];
}

export interface RequirementCase {
  workspaceId: string;
  requirementId: string;
  caseId: string;
}

export interface TestPlan {
  id: string;
  workspaceId: string;
  code: string;
  title: string;
  type: PlanType;
  versionId: string;
  build: string;
  environment: string;
  ownerId: string;
  status: PlanStatus;
  startDate: string;
  dueDate: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export interface ExecutionSnapshot {
  title: string;
  caseCode: string;
  module: string;
  precondition: string;
  steps: TestCaseStep[];
  priority: CasePriority;
  type: CaseType;
  caseVersion: number;
  requirementIds: string[];
  requirementCodes: string[];
  requirementTitles: string[];
}

export interface ActualResult {
  step: number;
  actual: string;
}

export interface Execution {
  id: string;
  workspaceId: string;
  planId: string;
  caseId: string;
  assigneeId: string;
  status: ExecutionStatus;
  snapshot: ExecutionSnapshot;
  actualResults: ActualResult[];
  environment: string;
  build: string;
  memo: string;
  executedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Defect {
  id: string;
  workspaceId: string;
  code: string;
  title: string;
  description: string;
  severity: Severity;
  priority: Priority;
  status: DefectStatus;
  versionId: string;
  module: string;
  environment: string;
  build: string;
  requirementId: string | null;
  caseId: string | null;
  executionId: string | null;
  reporterId: string;
  assigneeId: string;
  resolution: string;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export interface DefectComment {
  id: string;
  workspaceId: string;
  defectId: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface ReleaseReview {
  id: string;
  workspaceId: string;
  versionId: string;
  code: string;
  title: string;
  status: ReleaseStatus;
  decision: "pending" | "pass" | "pass_with_risk" | "blocked";
  notes: string;
  productConfirmedBy: string | null;
  productConfirmedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  workspaceId: string;
  entityType: string;
  entityId: string;
  action: string;
  detail: string;
  actorId: string;
  actorName: string;
  createdAt: string;
}

export interface WorkspaceSnapshot {
  workspace: WorkspaceMeta;
  project: Project;
  versions: Version[];
  members: Member[];
  requirements: Requirement[];
  cases: TestCase[];
  requirementCases: RequirementCase[];
  plans: TestPlan[];
  executions: Execution[];
  defects: Defect[];
  comments: DefectComment[];
  releases: ReleaseReview[];
  auditLogs: AuditLog[];
}

export interface QualityGate {
  id: string;
  label: string;
  description: string;
  passed: boolean;
  value: string;
  target: string;
}

export interface VersionMetrics {
  versionId: string;
  requirementTotal: number;
  requirementCovered: number;
  requirementCoverage: number;
  highPriorityCoverage: number;
  caseTotal: number;
  executionTotal: number;
  executionDone: number;
  executionProgress: number;
  passed: number;
  failed: number;
  blocked: number;
  skipped: number;
  todo: number;
  passRate: number;
  defectTotal: number;
  activeDefects: number;
  closedDefects: number;
  criticalOpen: number;
  regressionPending: number;
  gates: QualityGate[];
  gatesPassed: number;
  gatesTotal: number;
  releaseReady: boolean;
}

export interface ActionResult {
  ok: true;
  snapshot: WorkspaceSnapshot;
  message: string;
}

export interface ActionError {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string[]>;
}
