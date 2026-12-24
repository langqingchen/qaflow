"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bug,
  CalendarClock,
  Check,
  ChevronRight,
  CircleAlert,
  CircleDot,
  Clock3,
  FileText,
  ListChecks,
  PlayCircle,
  RefreshCcw,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
  X
} from "lucide-react";
import { useMemo } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import { ExecutionTrendChart } from "@/components/charts/quality-charts";
import {
  Avatar,
  DefectStatusBadge,
  ExecutionStatusBadge,
  PageHeader,
  PriorityBadge,
  RiskBadge,
  SeverityBadge,
  StatCard
} from "@/components/ui/data-display";
import { Badge, Button, EmptyState, Progress } from "@/components/ui/primitives";
import { PRODUCT, ROLE_META } from "@/lib/config";
import {
  computeVersionMetrics,
  getDefectStatusDistribution,
  getExecutionTrend,
  isActiveDefect
} from "@/lib/metrics";
import type { Defect, Execution, Requirement, RoleView } from "@/lib/types";
import { cn, formatDate, formatDateTime, relativeTime } from "@/lib/utils";

function getRoleWorkItems(
  roleView: RoleView,
  snapshot: NonNullable<ReturnType<typeof useWorkspace>["snapshot"]>,
  versionId: string
): Array<{
  id: string;
  title: string;
  meta: string;
  href: string;
  tone: "danger" | "amber" | "info" | "brand" | "neutral";
}> {
  const planIds = new Set(
    snapshot.plans.filter((plan) => plan.versionId === versionId && !plan.archived).map((plan) => plan.id)
  );
  const execs = snapshot.executions.filter((item) => planIds.has(item.planId));
  const defects = snapshot.defects.filter((item) => item.versionId === versionId);
  const requirements = snapshot.requirements.filter((item) => item.versionId === versionId && !item.archived);

  if (roleView === "lead") {
    return [
      ...defects
        .filter((defect) => isActiveDefect(defect) && (defect.status === "new" || defect.status === "triaged"))
        .slice(0, 3)
        .map((defect) => ({
          id: defect.id,
          title: `${defect.code} · ${defect.title}`,
          meta: `${defect.status === "new" ? "待确认" : "待分派"} · ${defect.module}`,
          href: `/workspace/defects/${defect.id}`,
          tone: "danger" as const
        })),
      ...execs
        .filter((execution) => execution.status === "todo")
        .slice(0, 2)
        .map((execution) => ({
          id: execution.id,
          title: `${execution.snapshot.caseCode} · ${execution.snapshot.title}`,
          meta: "尚未执行 · 需要跟进",
          href: "/workspace/plans",
          tone: "amber" as const
        }))
    ];
  }

  if (roleView === "tester") {
    return [
      ...execs
        .filter((execution) => execution.status === "todo")
        .slice(0, 4)
        .map((execution) => ({
          id: execution.id,
          title: `${execution.snapshot.caseCode} · ${execution.snapshot.title}`,
          meta: `${execution.build} · 待执行`,
          href: "/workspace/execution",
          tone: "info" as const
        })),
      ...defects
        .filter((defect) => defect.status === "pending_retest")
        .slice(0, 2)
        .map((defect) => ({
          id: defect.id,
          title: `${defect.code} · ${defect.title}`,
          meta: "待回归验证",
          href: `/workspace/defects/${defect.id}`,
          tone: "brand" as const
        }))
    ];
  }

  if (roleView === "developer") {
    return defects
      .filter(
        (defect) =>
          isActiveDefect(defect) &&
          ["new", "triaged", "in_progress", "reopened"].includes(defect.status)
      )
      .slice(0, 5)
      .map((defect) => ({
        id: defect.id,
        title: `${defect.code} · ${defect.title}`,
        meta: `${defect.status === "in_progress" ? "处理中" : defect.status === "triaged" ? "待开始" : defect.status === "reopened" ? "重新打开" : "待确认"} · ${defect.module}`,
        href: `/workspace/defects/${defect.id}`,
        tone: ["blocker", "critical"].includes(defect.severity) ? ("danger" as const) : ("amber" as const)
      }));
  }

  return [
    ...requirements
      .filter((req) => req.status === "reviewing" || req.status === "ready_for_test" || req.status === "verified")
      .slice(0, 4)
      .map((req) => ({
        id: req.id,
        title: `${req.code} · ${req.title}`,
        meta:
          req.status === "reviewing"
            ? "等待需求评审"
            : req.status === "ready_for_test"
              ? "已进入待测试 / 验收跟踪"
              : "已完成验证，可查看覆盖证据",
        href: "/workspace/requirements",
        tone: req.status === "reviewing" ? ("amber" as const) : ("brand" as const)
      })),
    ...defects
      .filter((defect) => isActiveDefect(defect) && ["blocker", "critical"].includes(defect.severity))
      .slice(0, 2)
      .map((defect) => ({
        id: defect.id,
        title: `${defect.code} · 需关注发布风险`,
        meta: defect.title,
        href: `/workspace/release`,
        tone: "danger" as const
      }))
  ];
}

export function OverviewModule() {
  const { snapshot, loading, activeVersion, activeVersionId, roleView } = useWorkspace();

  const data = useMemo(() => {
    if (!snapshot || !activeVersion) return null;
    const metrics = computeVersionMetrics(snapshot, activeVersion.id);
    const plans = snapshot.plans
      .filter((plan) => plan.versionId === activeVersion.id && !plan.archived)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const focusPlan = plans.find((plan) => plan.status === "active") ?? plans[0] ?? null;
    const planExecs = focusPlan
      ? snapshot.executions.filter((execution) => execution.planId === focusPlan.id)
      : [];
    const activeDefects = snapshot.defects.filter(
      (defect) => defect.versionId === activeVersion.id && isActiveDefect(defect)
    );
    const workItems = getRoleWorkItems(roleView, snapshot, activeVersion.id);
    const trend = getExecutionTrend(snapshot, activeVersion.id, 10);
    const statusDistribution = getDefectStatusDistribution(snapshot, activeVersion.id);
    const memberMap = new Map(snapshot.members.map((member) => [member.id, member]));
    return {
      metrics,
      plans,
      focusPlan,
      planExecs,
      activeDefects,
      workItems,
      trend,
      statusDistribution,
      memberMap,
      release: snapshot.releases.find((release) => release.versionId === activeVersion.id) ?? null
    };
  }, [snapshot, activeVersion, roleView]);

  if (loading || !snapshot || !activeVersion || !data) return <WorkspaceLoading />;

  const { metrics, focusPlan, planExecs, activeDefects, workItems, trend, statusDistribution, memberMap, release } = data;
  const roleMeta = ROLE_META[roleView];
  const planDone = planExecs.filter((item) => item.status !== "todo").length;
  const planProgress = planExecs.length ? (planDone / planExecs.length) * 100 : 0;
  const focusMeta: Record<RoleView, { title: string; action: string; href: string }> = {
    lead: { title: `${roleMeta.label}驾驶舱`, action: "查看发布评审", href: "/workspace/release" },
    tester: { title: "今天先完成这些", action: "打开执行工作台", href: "/workspace/execution" },
    developer: { title: "待处理缺陷队列", action: "查看全部缺陷", href: "/workspace/defects" },
    product: { title: "需求验收与发布判断", action: "进入发布评审", href: "/workspace/release" }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${snapshot.project.code} / ${activeVersion.code}`}
        title={
          activeVersion.status === "planning"
            ? "规划中的版本，等待新的质量输入"
            : activeVersion.status === "released"
              ? "已发布版本的完整质量档案"
              : "质量状态，一目了然"
        }
        description={
          activeVersion.status === "planning"
            ? activeVersion.objective
            : `${activeVersion.objective}。当前以「${roleMeta.label}」视角展示，所有数据与操作实时联动。`
        }
        actions={
          <>
            <Link href="/workspace/reports"><Button variant="secondary"><Activity className="h-4 w-4" />查看质量报告</Button></Link>
            <Link href={focusMeta[roleView].href}><Button>{focusMeta[roleView].action}<ArrowUpRight className="h-4 w-4" /></Button></Link>
          </>
        }
      />

      <div
        className="flex flex-col gap-3 rounded-2xl border px-4 py-3.5 sm:flex-row sm:items-center"
        style={{ borderColor: `${roleMeta.accent}24`, backgroundColor: `${roleMeta.accent}0b` }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: roleMeta.accent }}>
            <Users className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink">{roleMeta.label}关注：{roleMeta.description}</p>
            <p className="mt-0.5 text-[11px] text-muted">体验视角只调整推荐入口与待办重点，不是真实的账号权限。</p>
          </div>
        </div>
        <Link href={focusMeta[roleView].href} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand hover:underline">
          快捷入口 <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="需求覆盖率"
          value={`${metrics.requirementCoverage.toFixed(0)}%`}
          sublabel={`${metrics.requirementCovered} / ${metrics.requirementTotal} 项需求已关联用例`}
          icon={<Target className="h-5 w-5" />}
          accent="brand"
        />
        <StatCard
          label="执行通过率"
          value={`${metrics.passRate.toFixed(1)}%`}
          sublabel={`${metrics.passed} 通过 · ${metrics.failed} 失败 · ${metrics.blocked} 阻塞`}
          icon={<ShieldCheck className="h-5 w-5" />}
          accent="info"
        />
        <StatCard
          label="活跃缺陷"
          value={metrics.activeDefects}
          sublabel={`${metrics.criticalOpen} 项严重及以上 · ${metrics.closedDefects} 项已关闭`}
          icon={<Bug className="h-5 w-5" />}
          accent="coral"
        />
        <StatCard
          label="发布质量门槛"
          value={`${metrics.gatesPassed} / ${metrics.gatesTotal}`}
          sublabel={metrics.releaseReady ? "全部达标，可进入发布确认" : `尚有 ${metrics.gatesTotal - metrics.gatesPassed} 项未满足`}
          icon={<BadgeCheck className="h-5 w-5" />}
          accent={metrics.releaseReady ? "brand" : "amber"}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.48fr_.72fr]">
        <div className="space-y-5">
          <section className="surface-card p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="eyebrow">ACTIVE PLAN</p>
                <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em]">当前测试计划</h2>
              </div>
              <Link href="/workspace/plans" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                全部计划 <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {focusPlan ? (
              <>
                <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-brand">{focusPlan.code}</span>
                      <Badge tone={focusPlan.type === "regression" ? "violet" : "info"}>{focusPlan.type === "regression" ? "回归测试" : "标准测试"}</Badge>
                      <Badge tone="neutral">{focusPlan.build}</Badge>
                    </div>
                    <h3 className="mt-2 text-base font-semibold">{focusPlan.title}</h3>
                    <p className="mt-1.5 text-xs leading-5 text-muted">{focusPlan.description}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted">
                      <span className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" />{formatDate(focusPlan.startDate)} – {formatDate(focusPlan.dueDate)}</span>
                      <span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{memberMap.get(focusPlan.ownerId)?.name ?? "演示成员"}</span>
                      <span>{focusPlan.environment}</span>
                    </div>
                  </div>
                  <div className="grid min-w-[220px] grid-cols-4 gap-2 rounded-2xl border border-line bg-canvas/70 p-3">
                    {[
                      { label: "通过", value: planExecs.filter((x) => x.status === "passed").length, color: "text-[#17694b]" },
                      { label: "失败", value: planExecs.filter((x) => x.status === "failed").length, color: "text-danger" },
                      { label: "阻塞/跳过", value: planExecs.filter((x) => x.status === "blocked" || x.status === "skipped").length, color: "text-amber" },
                      { label: "待执行", value: planExecs.filter((x) => x.status === "todo").length, color: "text-muted" }
                    ].map((item) => (
                      <div key={item.label} className="text-center">
                        <p className={cn("text-xl font-semibold tracking-[-0.04em]", item.color)}>{item.value}</p>
                        <p className="mt-0.5 text-[9px] text-muted">{item.label}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <span className="text-muted">任务完成进度</span>
                    <span className="font-mono font-bold text-ink">{planDone} / {planExecs.length} · {planProgress.toFixed(0)}%</span>
                  </div>
                  <Progress value={planProgress} className="h-2" />
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link href="/workspace/execution"><Button size="sm"><PlayCircle className="h-3.5 w-3.5" />进入执行工作台</Button></Link>
                  <Link href="/workspace/plans"><Button variant="secondary" size="sm">查看计划详情</Button></Link>
                  <Link href="/workspace/regression"><Button variant="ghost" size="sm"><RefreshCcw className="h-3.5 w-3.5" />生成回归范围</Button></Link>
                </div>
              </>
            ) : (
              <EmptyState
                icon={<CalendarClock className="h-5 w-5" />}
                title="这个版本还没有测试计划"
                description="为该版本选择用例范围、构建版本和执行负责人，开始建立测试任务。"
                action={<Link href="/workspace/plans"><Button size="sm">创建测试计划</Button></Link>}
              />
            )}
          </section>

          <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
            <section className="surface-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">YOUR FOCUS</p>
                  <h2 className="mt-1.5 text-base font-semibold">{focusMeta[roleView].title}</h2>
                </div>
                <span className="grid h-9 w-9 place-items-center rounded-xl text-white" style={{ backgroundColor: roleMeta.accent }}>
                  <UserCheck className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-4 space-y-2">
                {workItems.length ? workItems.slice(0, 5).map((item) => (
                  <Link
                    key={`${item.id}-${item.title}`}
                    href={item.href}
                    className="group flex items-start gap-3 rounded-xl border border-transparent px-2.5 py-2.5 transition hover:border-line hover:bg-canvas/70"
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                        item.tone === "danger" && "bg-danger",
                        item.tone === "amber" && "bg-amber",
                        item.tone === "info" && "bg-info",
                        item.tone === "brand" && "bg-brand",
                        item.tone === "neutral" && "bg-muted"
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-ink group-hover:text-brand-dark">{item.title}</p>
                      <p className="mt-0.5 truncate text-[10px] text-muted">{item.meta}</p>
                    </div>
                    <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted/50 transition group-hover:translate-x-0.5 group-hover:text-brand" />
                  </Link>
                )) : (
                  <div className="rounded-xl border border-dashed border-line py-8 text-center text-xs text-muted">当前视角下没有待处理事项</div>
                )}
              </div>
              <Link href={focusMeta[roleView].href} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                {focusMeta[roleView].action} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>

            <section className="surface-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">DEFECT FLOW</p>
                  <h2 className="mt-1.5 text-base font-semibold">缺陷状态分布</h2>
                </div>
                <Link href="/workspace/defects" className="text-xs font-semibold text-brand hover:underline">查看全部</Link>
              </div>
              <div className="mt-5 flex h-[132px] items-end gap-2.5">
                {statusDistribution.length ? statusDistribution.slice(0, 6).map((item) => {
                  const max = Math.max(...statusDistribution.map((x) => x.value), 1);
                  return (
                    <div key={item.status} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      <span className="font-mono text-[10px] font-bold">{item.value}</span>
                      <div className="w-full max-w-8 rounded-t-md bg-brand/75 transition-all hover:bg-brand" style={{ height: `${Math.max(8, (item.value / max) * 88)}%` }} />
                      <span className="whitespace-nowrap text-[8px] text-muted">{item.label}</span>
                    </div>
                  );
                }) : <div className="w-full text-center text-xs text-muted">暂无缺陷数据</div>}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3 text-[11px]">
                <span className="text-muted">当前活跃缺陷</span>
                <span className="font-semibold text-coral">{activeDefects.length} 项</span>
              </div>
            </section>
          </div>

          <section className="surface-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">EXECUTION PULSE</p>
                <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em]">近 10 天执行趋势</h2>
              </div>
              <div className="flex items-center gap-3 text-[10px] text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" />累计通过</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-coral" />累计失败</span>
              </div>
            </div>
            <div className="mt-4">
              <ExecutionTrendChart data={trend} height={235} />
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="surface-card overflow-hidden">
            <div className="border-b border-line/75 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">RELEASE GATE</p>
                  <h2 className="mt-1.5 text-base font-semibold">发布就绪度</h2>
                </div>
                <div className={cn(
                  "grid h-10 w-10 place-items-center rounded-xl",
                  metrics.releaseReady ? "bg-[#e8f5ef] text-[#17694b]" : "bg-amber-soft text-amber"
                )}>
                  {metrics.releaseReady ? <Check className="h-5 w-5" /> : <CircleDot className="h-5 w-5" />}
                </div>
              </div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tracking-[-0.055em]">{metrics.gatesPassed}</span>
                <span className="text-base text-muted">/ {metrics.gatesTotal} 项门槛通过</span>
              </div>
              <Progress value={(metrics.gatesPassed / metrics.gatesTotal) * 100} tone={metrics.releaseReady ? "brand" : "amber"} className="mt-3 h-2" />
            </div>
            <div className="p-3">
              {metrics.gates.map((gate) => (
                <div key={gate.id} className="flex items-start gap-3 rounded-xl px-2 py-2.5">
                  <span className={cn(
                    "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full",
                    gate.passed ? "bg-[#e8f5ef] text-[#17694b]" : "bg-amber-soft text-amber"
                  )}>
                    {gate.passed ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold">{gate.label}</p>
                      <span className={cn("font-mono text-[9px] font-bold", gate.passed ? "text-[#17694b]" : "text-amber")}>{gate.value}</span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-4 text-muted">目标：{gate.target}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-line/75 p-4">
              <Link href="/workspace/release">
                <Button className="w-full" variant={metrics.releaseReady ? "primary" : "secondary"}>
                  <BadgeCheck className="h-4 w-4" />打开发布评审
                </Button>
              </Link>
            </div>
          </section>

          <section className="surface-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">ACTIVE DEFECTS</p>
                <h2 className="mt-1.5 text-base font-semibold">需要关注的问题</h2>
              </div>
              <Bug className="h-5 w-5 text-coral" />
            </div>
            <div className="mt-4 space-y-2.5">
              {activeDefects
                .slice()
                .sort((a, b) => (["blocker", "critical", "major", "minor", "trivial"].indexOf(a.severity) - ["blocker", "critical", "major", "minor", "trivial"].indexOf(b.severity)))
                .slice(0, 4)
                .map((defect) => (
                  <Link key={defect.id} href={`/workspace/defects/${defect.id}`} className="group block rounded-xl border border-line/75 bg-canvas/45 p-3 transition hover:border-coral/25 hover:bg-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] font-bold text-coral">{defect.code}</span>
                      <SeverityBadge value={defect.severity} />
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs font-semibold leading-5 text-ink group-hover:text-brand-dark">{defect.title}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted">
                      <span>{defect.module}</span>
                      <DefectStatusBadge value={defect.status} />
                    </div>
                  </Link>
                ))}
              {activeDefects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line py-7 text-center text-xs text-muted">当前版本没有活跃缺陷</div>
              ) : null}
            </div>
          </section>

          <section className="surface-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">RECENT ACTIVITY</p>
                <h2 className="mt-1.5 text-base font-semibold">近期动态</h2>
              </div>
              <Clock3 className="h-4 w-4 text-muted" />
            </div>
            <div className="mt-4 space-y-0">
              {snapshot.auditLogs.slice(0, 6).map((log, index) => {
                const member = memberMap.get(log.actorId);
                return (
                  <div key={log.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {index < Math.min(snapshot.auditLogs.length, 6) - 1 ? <span className="absolute left-[13px] top-7 h-[calc(100%-14px)] w-px bg-line" /> : null}
                    <Avatar initials={member?.initials ?? "访"} name={log.actorName} color={member?.color ?? "#7b8581"} size="sm" className="relative z-10" />
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="text-xs leading-5 text-ink"><span className="font-semibold">{log.actorName}</span> {log.detail}</p>
                      <p className="mt-1 font-mono text-[9px] text-muted/75">{relativeTime(log.createdAt)} · {formatDateTime(log.createdAt)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
