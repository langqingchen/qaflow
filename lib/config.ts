import type {
  CaseType,
  DefectStatus,
  ExecutionStatus,
  PlanStatus,
  Priority,
  ReleaseStatus,
  RequirementStatus,
  ReviewStatus,
  RiskLevel,
  RoleView,
  Severity
} from "@/lib/types";

export const PRODUCT = {
  name: "QAFlow",
  chineseName: "质量流",
  headline: "让软件质量，有迹可循",
  subheadline:
    "从一条需求，到一次执行、一个缺陷、一轮回归和最终发布，把散落的测试证据连成一条清晰的质量链路。",
  description: "软件测试全流程管理平台 · 个人作品公开演示",
  authorPlaceholder: "你的名字",
  projectName: "云栈商城",
  projectCode: "CLOUDMALL",
  projectDescription:
    "面向成长型零售团队的全渠道商城项目。当前演示聚焦 v2.4「结算与履约体验升级」迭代，同时保留历史版本用于趋势分析。"
} as const;

export const ROLE_META: Record<
  RoleView,
  { label: string; short: string; description: string; accent: string }
> = {
  lead: {
    label: "测试负责人",
    short: "负责人",
    description: "关注计划、风险、覆盖、质量门槛与发布结论",
    accent: "#0d6b60"
  },
  tester: {
    label: "测试人员",
    short: "测试",
    description: "关注待执行任务、失败记录、缺陷提交与回归验证",
    accent: "#3f6fa5"
  },
  developer: {
    label: "开发人员",
    short: "开发",
    description: "关注待处理缺陷、修复详情与关联用例",
    accent: "#9a6420"
  },
  product: {
    label: "产品负责人",
    short: "产品",
    description: "关注需求验收、覆盖情况、风险确认与发布结论",
    accent: "#9b5262"
  }
};

export const PRIORITY_META: Record<Priority, { label: string; tone: string }> = {
  P0: { label: "P0 紧急", tone: "danger" },
  P1: { label: "P1 高", tone: "coral" },
  P2: { label: "P2 中", tone: "info" },
  P3: { label: "P3 低", tone: "neutral" }
};

export const RISK_META: Record<RiskLevel, { label: string; tone: string }> = {
  high: { label: "高风险", tone: "danger" },
  medium: { label: "中风险", tone: "amber" },
  low: { label: "低风险", tone: "success" }
};

export const REQUIREMENT_STATUS_META: Record<RequirementStatus, { label: string; tone: string }> = {
  draft: { label: "草稿", tone: "neutral" },
  reviewing: { label: "评审中", tone: "info" },
  approved: { label: "已通过", tone: "brand" },
  in_dev: { label: "开发中", tone: "amber" },
  ready_for_test: { label: "待测试", tone: "coral" },
  verified: { label: "已验证", tone: "success" }
};

export const CASE_TYPE_LABEL: Record<CaseType, string> = {
  functional: "功能测试",
  regression: "回归测试",
  boundary: "边界值",
  exception: "异常场景",
  usability: "易用性",
  security: "安全校验"
};

export const REVIEW_STATUS_META: Record<ReviewStatus, { label: string; tone: string }> = {
  draft: { label: "草稿", tone: "neutral" },
  in_review: { label: "待评审", tone: "info" },
  active: { label: "已生效", tone: "success" },
  changes_requested: { label: "需修改", tone: "coral" }
};

export const PLAN_STATUS_META: Record<PlanStatus, { label: string; tone: string }> = {
  draft: { label: "草稿", tone: "neutral" },
  active: { label: "进行中", tone: "info" },
  completed: { label: "已完成", tone: "success" },
  archived: { label: "已归档", tone: "neutral" }
};

export const EXECUTION_STATUS_META: Record<ExecutionStatus, { label: string; tone: string }> = {
  todo: { label: "待执行", tone: "neutral" },
  passed: { label: "通过", tone: "success" },
  failed: { label: "失败", tone: "danger" },
  blocked: { label: "阻塞", tone: "amber" },
  skipped: { label: "跳过", tone: "info" }
};

export const SEVERITY_META: Record<Severity, { label: string; tone: string; weight: number }> = {
  blocker: { label: "致命", tone: "danger", weight: 5 },
  critical: { label: "严重", tone: "coral", weight: 4 },
  major: { label: "一般", tone: "amber", weight: 3 },
  minor: { label: "轻微", tone: "info", weight: 2 },
  trivial: { label: "提示", tone: "neutral", weight: 1 }
};

export const DEFECT_STATUS_META: Record<DefectStatus, { label: string; tone: string }> = {
  new: { label: "新建", tone: "coral" },
  triaged: { label: "已确认", tone: "amber" },
  in_progress: { label: "处理中", tone: "info" },
  resolved: { label: "已解决", tone: "brand" },
  pending_retest: { label: "待回归", tone: "violet" },
  closed: { label: "已关闭", tone: "success" },
  reopened: { label: "重新打开", tone: "danger" },
  rejected: { label: "已拒绝", tone: "neutral" },
  deferred: { label: "已延期", tone: "neutral" }
};

export const RELEASE_STATUS_META: Record<ReleaseStatus, { label: string; tone: string }> = {
  planning: { label: "准备中", tone: "neutral" },
  testing: { label: "测试中", tone: "info" },
  in_review: { label: "评审中", tone: "amber" },
  approved: { label: "已批准", tone: "success" },
  blocked: { label: "暂缓发布", tone: "danger" }
};

export const DEFECT_BOARD_COLUMNS: DefectStatus[] = [
  "new",
  "triaged",
  "in_progress",
  "pending_retest",
  "closed"
];

export const DEFECT_TRANSITIONS: Record<DefectStatus, DefectStatus[]> = {
  new: ["triaged", "in_progress", "rejected", "deferred"],
  triaged: ["in_progress", "deferred", "rejected"],
  in_progress: ["resolved", "pending_retest", "deferred"],
  resolved: ["pending_retest"],
  pending_retest: ["closed", "reopened"],
  reopened: ["in_progress", "resolved", "pending_retest"],
  closed: ["reopened"],
  rejected: ["new"],
  deferred: ["triaged", "in_progress"]
};

export const REQUIREMENT_TRANSITIONS: Record<RequirementStatus, RequirementStatus[]> = {
  draft: ["reviewing"],
  reviewing: ["approved", "draft"],
  approved: ["in_dev", "ready_for_test"],
  in_dev: ["ready_for_test"],
  ready_for_test: ["verified", "in_dev"],
  verified: ["in_dev"]
};

export const NAV_ITEMS = [
  { href: "/workspace", label: "总览", icon: "LayoutDashboard" },
  { href: "/workspace/requirements", label: "需求管理", icon: "FileText" },
  { href: "/workspace/cases", label: "用例库", icon: "ListChecks" },
  { href: "/workspace/plans", label: "测试计划", icon: "CalendarRange" },
  { href: "/workspace/execution", label: "执行工作台", icon: "PlayCircle" },
  { href: "/workspace/defects", label: "缺陷管理", icon: "Bug" },
  { href: "/workspace/regression", label: "回归测试", icon: "RefreshCcw" },
  { href: "/workspace/release", label: "发布评审", icon: "BadgeCheck" },
  { href: "/workspace/traceability", label: "追溯矩阵", icon: "Network" },
  { href: "/workspace/reports", label: "质量报告", icon: "ChartNoAxesCombined" },
  { href: "/workspace/data", label: "数据管理", icon: "Database" }
] as const;

export const DEMO_PERSONS = [
  { id: "lead-1", name: "陈知夏", role: "lead", title: "测试负责人", color: "#0d6b60", initials: "陈" },
  { id: "tester-1", name: "林一舟", role: "tester", title: "测试工程师", color: "#3f6fa5", initials: "林" },
  { id: "tester-2", name: "许言", role: "tester", title: "测试工程师", color: "#6f60a8", initials: "许" },
  { id: "dev-1", name: "周远", role: "developer", title: "后端开发", color: "#9a6420", initials: "周" },
  { id: "dev-2", name: "沈川", role: "developer", title: "前端开发", color: "#ad5b45", initials: "沈" },
  { id: "product-1", name: "顾宁", role: "product", title: "产品负责人", color: "#9b5262", initials: "顾" }
] as const;
