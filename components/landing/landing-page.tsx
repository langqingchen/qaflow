"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bug,
  CalendarRange,
  Check,
  ChevronRight,
  CircleDot,
  Database,
  FileCheck2,
  FileText,
  GitBranch,
  Layers3,
  ListChecks,
  Pause,
  Play,
  PlayCircle,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  TimerReset,
  UserRound,
  Workflow,
  XCircle
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PublicHeader } from "@/components/brand/public-header";
import { BrandLogo, BrandMark } from "@/components/brand/logo";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Avatar, PriorityBadge, SeverityBadge } from "@/components/ui/data-display";
import { Badge, Button } from "@/components/ui/primitives";
import { PRODUCT, ROLE_META } from "@/lib/config";
import {
  computeVersionMetrics,
  getExecutionTrend,
  isActiveDefect
} from "@/lib/metrics";
import { cn, formatDateTime, relativeTime } from "@/lib/utils";

const flowSteps = [
  { key: "requirements", index: "01", label: "需求", title: "从验收标准开始", icon: FileText, href: "/workspace/requirements" },
  { key: "cases", index: "02", label: "用例", title: "把风险变成步骤", icon: ListChecks, href: "/workspace/cases" },
  { key: "plans", index: "03", label: "计划", title: "圈定范围与责任", icon: CalendarRange, href: "/workspace/plans" },
  { key: "execution", index: "04", label: "执行", title: "留下每次证据", icon: PlayCircle, href: "/workspace/execution" },
  { key: "defects", index: "05", label: "缺陷", title: "推动问题闭环", icon: Bug, href: "/workspace/defects" },
  { key: "regression", index: "06", label: "回归", title: "验证修复边界", icon: RefreshCcw, href: "/workspace/regression" },
  { key: "release", index: "07", label: "发布", title: "按门槛做决策", icon: BadgeCheck, href: "/workspace/release" },
  { key: "reports", index: "08", label: "报告", title: "让质量可被度量", icon: FileCheck2, href: "/workspace/reports" }
] as const;

function QualityFlowPanel({
  paused,
  onToggle
}: {
  paused: boolean;
  onToggle: () => void;
}) {
  const { snapshot, activeVersionId } = useWorkspace();
  const versionId = snapshot?.project.currentVersionId ?? activeVersionId;
  const metrics = useMemo(
    () => (snapshot && versionId ? computeVersionMetrics(snapshot, versionId) : null),
    [snapshot, versionId]
  );
  const activeDefects = snapshot?.defects.filter(
    (defect) => defect.versionId === versionId && isActiveDefect(defect)
  ) ?? [];
  const latestLogs = snapshot?.auditLogs.slice(0, 4) ?? [];
  const [tickerIndex, setTickerIndex] = useState(0);

  useEffect(() => {
    if (paused || latestLogs.length === 0) return;
    const timer = window.setInterval(() => {
      setTickerIndex((index) => (index + 1) % latestLogs.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [paused, latestLogs.length]);

  const currentLog = latestLogs[tickerIndex % Math.max(latestLogs.length, 1)];
  const nodes = [
    { label: "需求", value: metrics ? `${metrics.requirementTotal}` : "—", note: "已评审", tone: "brand" },
    { label: "用例", value: metrics ? `${metrics.caseTotal}` : "—", note: "已关联", tone: "brand" },
    { label: "执行", value: metrics ? `${metrics.executionProgress.toFixed(0)}%` : "—", note: "完成度", tone: "info" },
    { label: "缺陷", value: metrics ? `${metrics.activeDefects}` : "—", note: "处理中", tone: "coral" },
    { label: "发布", value: metrics ? `${metrics.gatesPassed}/${metrics.gatesTotal}` : "—", note: "质量门槛", tone: metrics?.releaseReady ? "success" : "amber" }
  ];

  return (
    <div className={cn("relative", paused && "panel-paused")}>
      <div className="absolute -inset-5 -z-10 rounded-[2.2rem] bg-gradient-to-br from-brand/12 via-transparent to-coral/14 blur-2xl" />
      <div className="relative overflow-hidden rounded-[1.8rem] border border-white/75 bg-[#12251f] p-3 shadow-[0_30px_90px_rgba(19,38,32,.22)] sm:p-4">
        <div className="dot-grid absolute inset-0 opacity-[0.13]" />
        <div className="relative flex items-center justify-between border-b border-white/10 px-1 pb-3 sm:px-2">
          <div className="flex items-center gap-2.5">
            <span className="flex gap-1.5">
              <span className="h-2 w-2 rounded-full bg-coral/85" />
              <span className="h-2 w-2 rounded-full bg-amber/80" />
              <span className="h-2 w-2 rounded-full bg-[#60c5a8]" />
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.17em] text-white/45">quality trace / live summary</span>
          </div>
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.055] px-2.5 py-1.5 text-[10px] font-medium text-white/65 transition hover:bg-white/10 hover:text-white"
            aria-label={paused ? "继续播放动态效果" : "暂停动态效果"}
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            {paused ? "继续" : "暂停"}
          </button>
        </div>

        <div className="relative mt-4 grid gap-4 xl:grid-cols-[1.05fr_.95fr]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/40">CURRENT RELEASE</p>
                <p className="mt-1.5 text-sm font-semibold text-white">
                  {snapshot?.versions.find((v) => v.id === versionId)?.name ?? "云栈商城 v2.4"}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#68cfb3]/20 bg-[#68cfb3]/10 px-2.5 py-1 text-[9px] font-semibold text-[#8ee0ca]">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-[#68cfb3]" />
                  <span className="relative h-1.5 w-1.5 rounded-full bg-[#68cfb3]" />
                </span>
                实时数据
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-black/15 p-3">
                <div className="flex items-center justify-between text-[10px] text-white/45">
                  <span>需求覆盖</span>
                  <Target className="h-3.5 w-3.5" />
                </div>
                <p className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-white">
                  {metrics ? `${metrics.requirementCoverage.toFixed(0)}%` : "—"}
                </p>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-[#63c8ab] transition-[width] duration-700" style={{ width: `${metrics?.requirementCoverage ?? 0}%` }} />
                </div>
              </div>
              <div className="rounded-xl bg-black/15 p-3">
                <div className="flex items-center justify-between text-[10px] text-white/45">
                  <span>执行通过率</span>
                  <ShieldCheck className="h-3.5 w-3.5" />
                </div>
                <p className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-white">
                  {metrics ? `${metrics.passRate.toFixed(0)}%` : "—"}
                </p>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-info transition-[width] duration-700" style={{ width: `${metrics?.passRate ?? 0}%` }} />
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-coral/15 text-[#f69279]">
                <Bug className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] text-white/42">当前活跃缺陷</p>
                <p className="mt-0.5 text-xs font-semibold text-white">
                  {metrics?.activeDefects ?? "—"} 项，其中 {metrics?.criticalOpen ?? "—"} 项严重及以上
                </p>
              </div>
              <Link href="/workspace/defects" className="grid h-7 w-7 place-items-center rounded-lg text-white/45 transition hover:bg-white/10 hover:text-white" aria-label="查看缺陷">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="relative rounded-2xl border border-white/10 bg-[#f9f7f1] p-4 text-ink">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted/70">QUALITY TRACE</p>
                <p className="mt-1 text-sm font-semibold">一条证据链</p>
              </div>
              <span className="rounded-lg bg-brand-soft px-2 py-1 font-mono text-[9px] font-bold text-brand-dark">v2.4</span>
            </div>
            <div className="mt-4 space-y-1.5">
              {nodes.map((node, index) => (
                <div key={node.label} className="relative flex items-center gap-2.5">
                  {index < nodes.length - 1 ? (
                    <svg className="absolute left-[13px] top-[25px] h-[15px] w-[15px]" viewBox="0 0 16 16" aria-hidden="true">
                      <line x1="8" y1="0" x2="8" y2="16" stroke="#0d6b60" strokeOpacity=".35" strokeWidth="1.5" className="path-flow" />
                    </svg>
                  ) : null}
                  <span
                    className={cn(
                      "relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-[10px] font-bold",
                      node.tone === "brand" && "border-brand/15 bg-brand-soft text-brand",
                      node.tone === "info" && "border-info/15 bg-info-soft text-info",
                      node.tone === "coral" && "border-coral/15 bg-coral-soft text-coral",
                      node.tone === "amber" && "border-amber/20 bg-amber-soft text-amber",
                      node.tone === "success" && "border-[#25825f]/15 bg-[#e8f5ef] text-[#17694b]"
                    )}
                  >
                    {index + 1}
                  </span>
                  <div className="flex h-8 flex-1 items-center justify-between rounded-lg border border-ink/[0.065] bg-white px-2.5">
                    <span className="text-[11px] font-medium text-muted">{node.label}</span>
                    <span className="flex items-baseline gap-1.5">
                      <span className="text-[10px] text-muted/70">{node.note}</span>
                      <span className="text-xs font-bold text-ink">{node.value}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div
              className={cn(
                "mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-[10px] font-semibold",
                metrics?.releaseReady ? "bg-[#e8f5ef] text-[#17694b]" : "bg-amber-soft text-[#8d601d]"
              )}
            >
              {metrics?.releaseReady ? <Check className="h-3.5 w-3.5" /> : <CircleDot className="h-3.5 w-3.5" />}
              {metrics?.releaseReady
                ? "质量门槛已全部满足，可进入发布确认"
                : `仍有 ${(metrics?.gatesTotal ?? 0) - (metrics?.gatesPassed ?? 0)} 项质量门槛待满足`}
            </div>
          </div>
        </div>

        <div className="relative mt-3 flex min-h-[46px] items-center gap-3 rounded-xl border border-white/10 bg-white/[0.045] px-3 py-2 text-white">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10">
            <Workflow className="h-3.5 w-3.5 text-[#8ee0ca]" />
          </span>
          {currentLog ? (
            <p key={currentLog.id} className="min-w-0 flex-1 animate-fade-up truncate text-[11px] text-white/70">
              <span className="font-semibold text-white">{currentLog.actorName}</span>
              <span className="mx-1.5 text-white/30">/</span>
              {currentLog.detail}
            </p>
          ) : (
            <span className="h-3 w-52 animate-pulse rounded bg-white/10" />
          )}
          {currentLog ? <span className="shrink-0 font-mono text-[9px] text-white/35">{relativeTime(currentLog.createdAt)}</span> : null}
        </div>
      </div>

      <div className="absolute -bottom-5 -left-4 hidden animate-float-soft items-center gap-2 rounded-2xl border border-white/70 bg-surface/95 px-3 py-2.5 shadow-lift backdrop-blur sm:flex">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-soft text-brand">
          <Database className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[9px] text-muted">独立演示空间</p>
          <p className="text-[11px] font-semibold">操作会真实保存</p>
        </div>
      </div>
    </div>
  );
}

function WorkbenchPreview() {
  const { snapshot, activeVersionId } = useWorkspace();
  const versionId = snapshot?.project.currentVersionId ?? activeVersionId;
  const plan = snapshot?.plans.find((item) => item.versionId === versionId && item.status === "active");
  const execution = snapshot?.executions.find(
    (item) => item.planId === plan?.id && item.status === "failed"
  ) ?? snapshot?.executions.find((item) => item.planId === plan?.id);
  const linkedDefect = snapshot?.defects.find((item) => item.executionId === execution?.id);
  const members = new Map(snapshot?.members.map((member) => [member.id, member]) ?? []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/75 bg-[#f7f5f0] p-3 shadow-[0_20px_55px_rgba(23,35,31,.12)]">
      <div className="flex items-center justify-between border-b border-line/80 px-1 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-lg bg-brand text-white">
            <PlayCircle className="h-3.5 w-3.5" />
          </span>
          <span className="text-[11px] font-semibold">连续执行工作台</span>
        </div>
        <span className="font-mono text-[9px] text-muted">{plan?.build ?? "2.4.0-rc.3"}</span>
      </div>
      {execution ? (
        <div className="mt-3 grid gap-2.5 sm:grid-cols-[1fr_164px]">
          <div className="rounded-xl border border-line bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] font-semibold text-brand">{execution.snapshot.caseCode} · v{execution.snapshot.caseVersion}</span>
              <PriorityBadge value={execution.snapshot.priority} />
            </div>
            <p className="mt-2 line-clamp-2 text-xs font-semibold leading-5">{execution.snapshot.title}</p>
            <div className="mt-3 space-y-2">
              {execution.snapshot.steps.slice(0, 2).map((step, index) => (
                <div key={index} className="flex gap-2 rounded-lg bg-canvas/70 px-2.5 py-2">
                  <span className={cn("mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-md text-[8px] font-bold", execution.status === "failed" && index === Math.min(1, execution.snapshot.steps.length - 1) ? "bg-danger text-white" : "bg-brand-soft text-brand")}>
                    {index + 1}
                  </span>
                  <p className="text-[10px] leading-4 text-muted">{step.action}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col rounded-xl bg-[#142720] p-3 text-white">
            <div className="flex items-center justify-between">
              <span className="text-[9px] text-white/45">执行结论</span>
              <span className="rounded-full bg-danger/20 px-2 py-0.5 text-[9px] font-semibold text-[#ff9c87]">失败</span>
            </div>
            <p className="mt-2 line-clamp-4 text-[10px] leading-[17px] text-white/68">
              {execution.actualResults.filter((item) => item.actual).at(-1)?.actual ?? "等待填写实际结果"}
            </p>
            <div className="mt-auto pt-3">
              <div className="flex items-center justify-between rounded-lg bg-white/[0.07] px-2 py-1.5">
                <span className="text-[9px] text-white/50">已自动带入缺陷</span>
                <span className="font-mono text-[9px] font-semibold text-[#8ee0ca]">{linkedDefect?.code ?? "BUG-NEW"}</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-3 h-36 animate-pulse rounded-xl bg-white" />
      )}
      <div className="mt-2.5 flex items-center justify-between px-1 text-[9px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#58b99b]" />
          原始值提交后实时更新进度与报告
        </span>
        <span className="flex items-center gap-1">
          {execution ? (
            <>
              <Avatar initials={members.get(execution.assigneeId)?.initials ?? "测"} color={members.get(execution.assigneeId)?.color} size="xs" />
              {members.get(execution.assigneeId)?.name ?? "测试人员"}
            </>
          ) : null}
        </span>
      </div>
    </div>
  );
}

function CapabilityCards() {
  const { snapshot, activeVersionId } = useWorkspace();
  const versionId = snapshot?.project.currentVersionId ?? activeVersionId;
  const metrics = snapshot && versionId ? computeVersionMetrics(snapshot, versionId) : null;
  const trend = snapshot && versionId ? getExecutionTrend(snapshot, versionId, 8) : [];
  const maxExecuted = Math.max(1, ...trend.map((item) => item.executed));
  const currentDefects = snapshot?.defects.filter((item) => item.versionId === versionId) ?? [];
  const boardStatuses = [
    { key: "new", label: "新建", color: "bg-coral" },
    { key: "in_progress", label: "处理中", color: "bg-info" },
    { key: "pending_retest", label: "待回归", color: "bg-[#775eae]" },
    { key: "closed", label: "已关闭", color: "bg-[#278262]" }
  ] as const;

  return (
    <div className="mt-10 grid gap-5 lg:grid-cols-12">
      <article className="surface-card overflow-hidden p-5 sm:p-6 lg:col-span-7 lg:row-span-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">FOCUS / 连续执行</p>
            <h3 className="mt-2 text-xl font-semibold tracking-[-0.025em]">让执行证据自然流动</h3>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
              一次失败不需要复制粘贴。执行时的步骤、环境、构建号、实际结果和关联需求会自动进入缺陷，并保留当时的用例版本快照。
            </p>
          </div>
          <Link href="/workspace/execution" className="hidden sm:block">
            <Button variant="secondary" size="sm">进入执行台 <ArrowUpRight className="h-3.5 w-3.5" /></Button>
          </Link>
        </div>
        <div className="mt-5">
          <WorkbenchPreview />
        </div>
      </article>

      <article className="surface-card overflow-hidden p-5 sm:p-6 lg:col-span-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="eyebrow">DEFECT LOOP</p>
            <h3 className="mt-2 text-lg font-semibold tracking-[-0.02em]">缺陷不是清单，是状态闭环</h3>
          </div>
          <Bug className="h-5 w-5 text-coral" />
        </div>
        <div className="mt-5 grid grid-cols-4 gap-2">
          {boardStatuses.map((status) => {
            const items = currentDefects.filter((defect) => defect.status === status.key);
            return (
              <div key={status.key} className="min-w-0 rounded-xl border border-line/80 bg-canvas/65 p-2">
                <div className="flex items-center gap-1.5 px-0.5">
                  <span className={cn("h-1.5 w-1.5 rounded-full", status.color)} />
                  <span className="truncate text-[9px] font-semibold text-muted">{status.label}</span>
                  <span className="ml-auto font-mono text-[9px] font-bold">{items.length}</span>
                </div>
                <div className="mt-2 space-y-1.5">
                  {items.slice(0, 2).map((defect) => (
                    <div key={defect.id} className="rounded-lg border border-line/70 bg-white p-1.5 shadow-sm">
                      <p className="font-mono text-[8px] font-bold text-coral">{defect.code}</p>
                      <p className="mt-0.5 line-clamp-2 text-[8px] leading-3 text-muted">{defect.title}</p>
                    </div>
                  ))}
                  {items.length === 0 ? <div className="grid h-12 place-items-center rounded-lg border border-dashed border-line text-[8px] text-muted/60">暂无</div> : null}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-line/75 pt-3 text-xs">
          <span className="text-muted">当前版本缺陷总览</span>
          <Link href="/workspace/defects" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
            查看完整看板 <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </article>

      <article className="surface-card p-5 sm:p-6 lg:col-span-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="eyebrow">TRACEABILITY</p>
            <h3 className="mt-2 text-lg font-semibold tracking-[-0.02em]">一条需求，一路可以追到底</h3>
          </div>
          <GitBranch className="h-5 w-5 text-brand" />
        </div>
        <div className="mt-5 grid grid-cols-[1fr_22px_1fr_22px_1fr] items-center">
          {[
            { icon: FileText, label: "需求", value: metrics?.requirementTotal ?? "—", tone: "bg-brand-soft text-brand" },
            { icon: ListChecks, label: "用例", value: metrics?.caseTotal ?? "—", tone: "bg-info-soft text-info" },
            { icon: Bug, label: "缺陷", value: metrics?.defectTotal ?? "—", tone: "bg-coral-soft text-coral" }
          ].map((item, index) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="contents">
                <div className="rounded-xl border border-line bg-canvas/70 p-3 text-center">
                  <span className={cn("mx-auto grid h-8 w-8 place-items-center rounded-lg", item.tone)}><Icon className="h-4 w-4" /></span>
                  <p className="mt-2 text-lg font-semibold">{item.value}</p>
                  <p className="text-[10px] text-muted">{item.label}</p>
                </div>
                {index < 2 ? (
                  <div className="relative h-px bg-brand/25">
                    <span className="absolute -right-0.5 -top-[3px] h-[7px] w-[7px] rotate-45 border-r border-t border-brand/50" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-xs leading-5 text-muted">
          矩阵会随着需求、用例、执行和缺陷关系实时计算。点进任意节点，都能看到上下游证据。
        </p>
        <Link href="/workspace/traceability" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
          打开追溯矩阵 <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </article>

      <article className="surface-card p-5 sm:p-6 lg:col-span-4">
        <p className="eyebrow">LIVE ANALYTICS</p>
        <h3 className="mt-2 text-lg font-semibold tracking-[-0.02em]">图表来自真实执行</h3>
        <div className="mt-5 flex h-32 items-end gap-2">
          {trend.length ? trend.map((item) => (
            <div key={item.isoDate} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
              <div className="relative flex w-full flex-1 items-end justify-center gap-0.5">
                <div className="w-2/5 rounded-t bg-brand/75 transition group-hover:bg-brand" style={{ height: `${(item.passed / maxExecuted) * 100}%` }} title={`通过 ${item.passed}`} />
                <div className="w-2/5 rounded-t bg-coral/75 transition group-hover:bg-coral" style={{ height: `${(item.failed / maxExecuted) * 100}%` }} title={`失败 ${item.failed}`} />
              </div>
              <span className="font-mono text-[8px] text-muted/70">{item.date.split("/")[1]}</span>
            </div>
          )) : Array.from({ length: 8 }).map((_, index) => <div key={index} className="h-1/2 flex-1 animate-pulse rounded-t bg-line/60" />)}
        </div>
        <div className="mt-3 flex items-center gap-4 text-[10px] text-muted">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-brand" />通过</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-coral" />失败</span>
          <Link href="/workspace/reports" className="ml-auto font-semibold text-brand hover:underline">完整报告</Link>
        </div>
      </article>

      <article className="surface-card overflow-hidden p-5 sm:p-6 lg:col-span-3">
        <p className="eyebrow">SAFE SANDBOX</p>
        <h3 className="mt-2 text-lg font-semibold tracking-[-0.02em]">随意操作，随时重来</h3>
        <p className="mt-2 text-xs leading-5 text-muted">每位访客拥有彼此隔离的数据副本，不需要账号，也不会影响别人的演示。</p>
        <div className="mt-5 flex items-center justify-between rounded-xl border border-line bg-canvas/70 p-3">
          <div>
            <p className="font-mono text-[9px] text-muted">DEMO WORKSPACE</p>
            <p className="mt-1 text-[11px] font-semibold">{snapshot ? `#${snapshot.workspace.id.slice(0, 8)}` : "正在初始化"}</p>
          </div>
          <RotateCcw className="h-4 w-4 text-brand" />
        </div>
        <Link href="/workspace/data" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
          备份与重置 <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </article>
    </div>
  );
}

export function LandingPage() {
  const [paused, setPaused] = useState(false);
  const { snapshot } = useWorkspace();
  const currentVersion = snapshot?.versions.find((version) => version.id === snapshot.project.currentVersionId);
  const metrics = snapshot && currentVersion ? computeVersionMetrics(snapshot, currentVersion.id) : null;

  return (
    <div className="min-h-screen overflow-hidden bg-paper text-ink">
      <PublicHeader transparent />

      <main>
        <section className="relative">
          <div className="pointer-events-none absolute left-1/2 top-0 h-[640px] w-[1100px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(13,107,96,.09),transparent_68%)]" />
          <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-5 pb-24 pt-14 sm:px-7 sm:pt-20 lg:grid-cols-[.92fr_1.08fr] lg:gap-14 lg:px-8 lg:pb-28 lg:pt-24">
            <div className="relative z-10 animate-fade-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand/15 bg-brand-soft/70 px-3 py-1.5 text-[11px] font-semibold text-brand-dark">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-brand" />
                  <span className="relative h-1.5 w-1.5 rounded-full bg-brand" />
                </span>
                个人作品 · 公开在线演示
              </div>
              <p className="mt-8 font-mono text-[11px] font-semibold uppercase tracking-[0.21em] text-muted/80">
                {PRODUCT.name} / quality workflow studio
              </p>
              <h1 className="mt-4 max-w-[620px] text-[46px] font-semibold leading-[1.08] tracking-[-0.065em] text-ink sm:text-[62px] lg:text-[68px]">
                让软件质量，
                <span className="relative inline-block whitespace-nowrap text-brand">
                  有迹可循。
                  <svg className="absolute -bottom-1 left-0 h-2.5 w-full text-coral" viewBox="0 0 260 12" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M3 8.5C58 2.5 142 2.5 257 7" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                  </svg>
                </span>
              </h1>
              <p className="mt-7 max-w-[560px] text-[16px] leading-8 text-muted sm:text-[17px]">
                {PRODUCT.subheadline}
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/workspace">
                  <Button size="lg" className="group min-w-48">
                    立即进入工作台
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Button>
                </Link>
                <Link href="#experience">
                  <Button variant="secondary" size="lg" className="group">
                    <Play className="h-4 w-4 text-brand" />
                    查看演示路线
                  </Button>
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
                {["无需登录注册", "操作实时保存", "每人独立演示空间"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <span className="grid h-4 w-4 place-items-center rounded-full bg-brand-soft text-brand"><Check className="h-2.5 w-2.5" /></span>
                    {item}
                  </span>
                ))}
              </div>

              <div className="mt-10 flex items-center gap-3 border-t border-line/90 pt-6">
                <span className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-muted">
                  <UserRound className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold">{PRODUCT.authorPlaceholder} · 软件测试作品集</p>
                  <p className="mt-0.5 text-[11px] text-muted">把测试思路、工程实现与质量证据放在同一个可体验的产品里</p>
                </div>
              </div>
            </div>

            <div className="relative z-10 lg:pl-2">
              <QualityFlowPanel paused={paused} onToggle={() => setPaused((value) => !value)} />
            </div>
          </div>
        </section>

        <section id="flow" className="scroll-mt-24 border-y border-line/80 bg-canvas/72">
          <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-7 lg:px-8 lg:py-24">
            <div className="grid gap-6 lg:grid-cols-[.72fr_1.28fr] lg:items-end">
              <div>
                <p className="eyebrow">THE QUALITY LOOP</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">
                  不是功能堆叠，
                  <br />
                  是一条走得通的质量链路。
                </h2>
              </div>
              <p className="max-w-2xl text-sm leading-7 text-muted lg:justify-self-end">
                需求、用例、计划、执行、缺陷、回归、发布和报告不再是八个孤立菜单。每一次状态变化都会留下证据，并推动上下游数据同步变化。
              </p>
            </div>

            <div className="no-scrollbar mt-12 overflow-x-auto pb-4">
              <div className="grid min-w-[960px] grid-cols-8 gap-0">
                {flowSteps.map((step, index) => {
                  const Icon = step.icon;
                  return (
                    <Link
                      key={step.key}
                      href={step.href}
                      className="group relative flex flex-col items-center px-2 text-center"
                    >
                      {index < flowSteps.length - 1 ? (
                        <div className="absolute left-[calc(50%+30px)] right-[calc(-50%+30px)] top-[25px] h-px bg-ink/12">
                          <div className="h-full w-0 bg-brand transition-all duration-500 group-hover:w-full" />
                        </div>
                      ) : null}
                      <span className="relative z-10 grid h-[52px] w-[52px] place-items-center rounded-2xl border border-line bg-surface text-ink shadow-sm transition-all group-hover:-translate-y-1 group-hover:border-brand/30 group-hover:bg-brand group-hover:text-white group-hover:shadow-lift">
                        <Icon className="h-[21px] w-[21px]" />
                      </span>
                      <span className="mt-4 font-mono text-[9px] font-bold tracking-[0.12em] text-muted/60">{step.index}</span>
                      <span className="mt-1 text-sm font-semibold">{step.label}</span>
                      <span className="mt-1 text-[11px] leading-4 text-muted">{step.title}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="capabilities" className="scroll-mt-20">
          <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-7 lg:px-8 lg:py-28">
            <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div>
                <p className="eyebrow">CAPABILITIES / 真实界面预览</p>
                <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">
                  每张图背后，都是工作台里真正能操作的数据。
                </h2>
              </div>
              <Link href="/workspace" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand hover:gap-2.5 hover:underline">
                现在进入体验 <ArrowRight className="h-4 w-4 transition-all" />
              </Link>
            </div>
            <CapabilityCards />
          </div>
        </section>

        <section id="experience" className="scroll-mt-20 border-y border-line/80 bg-[#132620] text-white">
          <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-7 lg:px-8 lg:py-24">
            <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8ee0ca]">90-SECOND ROUTE</p>
                <h2 className="mt-4 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">
                  90 秒，
                  <br />
                  亲手走完一次完整测试闭环。
                </h2>
                <p className="mt-5 max-w-md text-sm leading-7 text-white/58">
                  不用先看说明文档。跟着下面这条路线，切换四次体验视角，观察缺陷、执行进度和发布门槛如何同步变化。
                </p>
                <Link href="/workspace" className="mt-8 inline-flex">
                  <Button size="lg" className="bg-white text-ink hover:bg-[#f0eee7]">
                    从工作台开始 <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
              <div className="grid gap-3">
                {[
                  { n: "01", title: "以测试负责人视角进入", desc: "先看 v2.4 驾驶舱，找到正在进行的全量测试计划和三项待执行任务。", href: "/workspace", role: "lead" },
                  { n: "02", title: "切换测试人员，执行一条失败用例", desc: "填写实际结果，标记失败，一键生成带步骤和环境的缺陷。", href: "/workspace/execution", role: "tester" },
                  { n: "03", title: "切换开发人员，提交修复", desc: "在缺陷详情补充修复说明并提交，缺陷自动进入待回归。", href: "/workspace/defects", role: "developer" },
                  { n: "04", title: "回归通过，查看门槛与报告变化", desc: "回到测试视角关闭缺陷，再用产品视角完成发布确认，查看动态质量报告。", href: "/workspace/release", role: "product" }
                ].map((item) => (
                  <Link
                    key={item.n}
                    href={item.href}
                    className="group flex items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.045] p-5 transition hover:border-white/20 hover:bg-white/[0.075]"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.08] font-mono text-[11px] font-bold text-[#8ee0ca]">{item.n}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                        <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[9px] text-white/55">{ROLE_META[item.role as "lead"].label}</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-white/50">{item.desc}</p>
                    </div>
                    <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-white/30 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="relative">
          <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-7 lg:px-8 lg:py-28">
            <div className="grid gap-10 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
              <div>
                <p className="eyebrow">ABOUT THE MAKER / 作品背后</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">
                  不只展示“会什么”，
                  <br />
                  更展示“如何把质量做实”。
                </h2>
                <p className="mt-5 max-w-2xl text-sm leading-7 text-muted">
                  这个项目把需求分析、测试设计、风险优先、证据追踪、缺陷闭环和发布判断放进一个可操作的产品里。它同时是我对全栈工程、数据建模和测试架构的一次完整练习。
                </p>
                <div className="mt-7 flex flex-wrap gap-2">
                  {["风险驱动测试", "需求追溯", "用例设计", "缺陷生命周期", "回归策略", "发布门槛", "Next.js", "TypeScript", "SQLite / libSQL", "Playwright"].map((tag) => (
                    <Badge key={tag} tone="neutral" className="bg-surface px-3 py-1 text-[11px]">{tag}</Badge>
                  ))}
                </div>
                <div className="mt-8">
                  <Link href="/about"><Button variant="secondary">了解作品与设计思路</Button></Link>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { icon: Target, title: "怎么想", text: "先从需求、风险和用户影响出发，再决定测什么、测多深。" },
                  { icon: Layers3, title: "怎么做", text: "用清晰的数据关系和状态机，把每一步操作沉淀成可追溯证据。" },
                  { icon: ShieldCheck, title: "怎么判断", text: "发布不是感觉，而是覆盖率、通过率、缺陷与回归共同形成的门槛。" }
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="surface-card p-5">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><Icon className="h-5 w-5" /></span>
                      <h3 className="mt-4 text-sm font-semibold">{item.title}</h3>
                      <p className="mt-2 text-xs leading-5 text-muted">{item.text}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-20 overflow-hidden rounded-[2rem] border border-line bg-surface p-7 shadow-soft sm:p-10">
              <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
                <div>
                  <p className="eyebrow">READY TO TRACE?</p>
                  <h2 className="mt-3 text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">演示空间已经准备好，直接进去操作。</h2>
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
                    你会得到一个独立的匿名演示副本。所有修改只属于当前浏览器，可随时导出备份或恢复初始状态。
                  </p>
                </div>
                <Link href="/workspace">
                  <Button size="lg" className="group w-full sm:w-auto">
                    立即进入工作台 <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/80 bg-canvas/80">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-5 py-8 sm:px-7 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <p className="text-sm font-semibold">{PRODUCT.name} · 软件测试全流程管理平台</p>
              <p className="mt-0.5 text-[11px] text-muted">个人作品 · 公开在线演示 · 所有项目与成员均为演示数据</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-muted">
            <Link href="/workspace" className="hover:text-ink">工作台</Link>
            <Link href="/about" className="hover:text-ink">关于作品</Link>
            <Link href="/workspace/data" className="hover:text-ink">数据管理</Link>
            <span>© {new Date().getFullYear()} {PRODUCT.authorPlaceholder}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
