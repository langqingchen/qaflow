"use client";

import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bug,
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  Lightbulb,
  ListChecks,
  Printer,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp
} from "lucide-react";
import { useMemo, useState } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  DailyResultChart,
  ExecutionTrendChart,
  ModuleRiskChart,
  SeverityBarChart,
  VersionReadinessChart
} from "@/components/charts/quality-charts";
import {
  DefectStatusBadge,
  PageHeader,
  SeverityBadge,
  StatCard
} from "@/components/ui/data-display";
import { Badge, Button, EmptyState, Progress as Bar } from "@/components/ui/primitives";
import {
  computeVersionMetrics,
  getDefectStatusDistribution,
  getExecutionTrend,
  getModuleQuality,
  getOverallMetrics,
  getSeverityDistribution,
  isActiveDefect
} from "@/lib/metrics";
import { cn, formatDateTime, percent } from "@/lib/utils";

export function ReportsModule() {
  const { snapshot, loading, activeVersion, activeVersionId, setActiveVersionId } = useWorkspace();
  const [scope, setScope] = useState<"version" | "all">("version");

  const report = useMemo(() => {
    if (!snapshot || !activeVersion) return null;
    const overall = getOverallMetrics(snapshot);
    const metrics = computeVersionMetrics(snapshot, activeVersion.id);
    const trend = getExecutionTrend(snapshot, scope === "version" ? activeVersion.id : undefined, 14);
    const severity = getSeverityDistribution(snapshot, scope === "version" ? activeVersion.id : undefined);
    const statuses = getDefectStatusDistribution(snapshot, scope === "version" ? activeVersion.id : undefined);
    const modules = getModuleQuality(snapshot, activeVersion.id);
    const versionComparison = snapshot.versions.map((version) => {
      const vm = computeVersionMetrics(snapshot, version.id);
      return {
        version: version.code,
        coverage: vm.requirementCoverage,
        passRate: vm.passRate,
        gateRate: (vm.gatesPassed / vm.gatesTotal) * 100
      };
    }).filter((item) => item.coverage > 0 || item.passRate > 0);
    const activeDefects = snapshot.defects.filter(
      (defect) => (scope === "all" || defect.versionId === activeVersion.id) && isActiveDefect(defect)
    );
    const allReqs = snapshot.requirements.filter((req) => !req.archived);
    const allReqIds = new Set(allReqs.map((req) => req.id));
    const allCoveredReqIds = new Set(
      snapshot.requirementCases
        .filter((link) => allReqIds.has(link.requirementId))
        .map((link) => link.requirementId)
    );
    const allExecs = snapshot.executions;
    const allPassed = allExecs.filter((item) => item.status === "passed").length;
    const allFailed = allExecs.filter((item) => item.status === "failed").length;
    const allBlocked = allExecs.filter((item) => item.status === "blocked").length;
    const allPassDenominator = allPassed + allFailed + allBlocked;
    const allScope = {
      requirementTotal: allReqs.length,
      requirementCovered: allCoveredReqIds.size,
      requirementCoverage: allReqs.length ? (allCoveredReqIds.size / allReqs.length) * 100 : 0,
      passed: allPassed,
      failed: allFailed,
      blocked: allBlocked,
      passRate: allPassDenominator ? (allPassed / allPassDenominator) * 100 : 0
    };
    const uncoveredReqs = snapshot.requirements
      .filter((req) => req.versionId === activeVersion.id && !req.archived)
      .filter((req) => !snapshot.requirementCases.some((link) => link.requirementId === req.id));
    const topRiskModule = modules.slice().sort((a, b) => b.riskScore - a.riskScore)[0];
    return {
      overall,
      allScope,
      metrics,
      trend,
      severity,
      statuses,
      modules,
      versionComparison,
      activeDefects,
      uncoveredReqs,
      topRiskModule
    };
  }, [snapshot, activeVersion, scope]);

  if (loading || !snapshot || !activeVersion || !report) return <WorkspaceLoading />;
  const { overall, metrics, trend, severity, statuses, modules, versionComparison, activeDefects, uncoveredReqs, topRiskModule } = report;
  const scopeMetrics = scope === "all" ? report.allScope : metrics;
  const failedGates = metrics.gates.filter((gate) => !gate.passed);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="QUALITY ANALYTICS"
        title="质量报告"
        description="所有图表都由当前演示空间的真实需求、执行与缺陷数据计算得出。执行一次用例或关闭一个缺陷，统计结果会即时变化。"
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}><Printer className="h-4 w-4" />打印报告</Button>
            <Link href="/api/export" target="_blank"><Button><FileText className="h-4 w-4" />导出原始数据</Button></Link>
          </>
        }
      />

      <div className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted">报告范围</span>
          <div className="flex rounded-xl bg-ink/[0.05] p-1">
            <button type="button" onClick={() => setScope("version")} className={cn("rounded-lg px-3 py-1.5 text-[11px] font-semibold transition", scope === "version" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}>当前版本</button>
            <button type="button" onClick={() => setScope("all")} className={cn("rounded-lg px-3 py-1.5 text-[11px] font-semibold transition", scope === "all" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}>全部版本</button>
          </div>
          {scope === "version" ? (
            <select value={activeVersionId} onChange={(e) => setActiveVersionId(e.target.value)} className="h-9 rounded-xl border border-line bg-white px-3 text-xs font-semibold outline-none focus:border-brand" aria-label="选择报告版本">
              {snapshot.versions.map((version) => <option key={version.id} value={version.id}>{version.code} · {version.name.replace(/^v[\d.]+\s*/, "")}</option>)}
            </select>
          ) : <Badge tone="neutral">{snapshot.versions.length} 个版本</Badge>}
        </div>
        <div className="flex items-center gap-2 text-[10px] text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-[#54b99a]" />
          生成时间 {formatDateTime(new Date().toISOString())} · 演示数据实时计算
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="执行通过率"
          value={`${scopeMetrics.passRate.toFixed(1)}%`}
          sublabel={`${scopeMetrics.passed} 通过 / ${scopeMetrics.passed + scopeMetrics.failed + scopeMetrics.blocked} 已判定`}
          icon={scopeMetrics.passRate >= 90 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
          accent={scopeMetrics.passRate >= 90 ? "brand" : "coral"}
        />
        <StatCard
          label="需求覆盖率"
          value={`${scopeMetrics.requirementCoverage.toFixed(0)}%`}
          sublabel={`${scopeMetrics.requirementCovered} / ${scopeMetrics.requirementTotal} 项已关联用例`}
          icon={<Target className="h-5 w-5" />}
          accent="info"
        />
        <StatCard
          label={scope === "version" ? "活跃缺陷" : "全局活跃缺陷"}
          value={activeDefects.length}
          sublabel={`${activeDefects.filter((d) => d.severity === "blocker" || d.severity === "critical").length} 项严重及以上`}
          icon={<Bug className="h-5 w-5" />}
          accent="coral"
        />
        <StatCard
          label="质量门槛"
          value={`${metrics.gatesPassed} / ${metrics.gatesTotal}`}
          sublabel={metrics.releaseReady ? `${activeVersion.code} 已达到发布条件` : `${failedGates.length} 项尚未通过`}
          icon={<ShieldCheck className="h-5 w-5" />}
          accent={metrics.releaseReady ? "brand" : "amber"}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
        <section className="surface-card p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="eyebrow">EXECUTION TREND</p>
              <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em]">{scope === "version" ? `${activeVersion.code} 近 14 天累计执行趋势` : "全部版本近 14 天累计执行趋势"}</h2>
              <p className="mt-1 text-xs text-muted">按实际执行时间聚合，不包含尚未执行的计划任务。</p>
            </div>
            <div className="flex items-center gap-4 text-[10px] text-muted">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" />累计通过</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-coral" />累计失败</span>
            </div>
          </div>
          <div className="mt-5">
            <ExecutionTrendChart data={trend} height={292} />
          </div>
        </section>

        <section className="surface-card p-5 sm:p-6">
          <p className="eyebrow">INSIGHTS</p>
          <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em]">数据给出的结论</h2>
          <div className="mt-5 space-y-3">
            <div className={cn(
              "rounded-2xl border p-4",
              metrics.releaseReady ? "border-[#278262]/20 bg-[#eef8f4]" : "border-amber/20 bg-amber-soft/60"
            )}>
              <div className="flex items-start gap-3">
                <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-xl", metrics.releaseReady ? "bg-[#dff1e9] text-[#17694b]" : "bg-white/70 text-amber")}>
                  {metrics.releaseReady ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                </span>
                <div>
                  <p className="text-xs font-semibold">{metrics.releaseReady ? "当前版本已达到发布门槛" : `${activeVersion.code} 暂不建议直接发布`}</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted">
                    {metrics.releaseReady
                      ? "需求覆盖、执行完成、通过率、严重缺陷和回归均已达标。"
                      : `未通过：${failedGates.map((gate) => gate.label).join("、")}。`}
                  </p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-line/80 bg-canvas/55 p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Lightbulb className="h-4 w-4" /></span>
                <div>
                  <p className="text-xs font-semibold">风险聚焦</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted">
                    {topRiskModule && topRiskModule.riskScore > 0
                      ? `“${topRiskModule.module}”当前风险权重最高，有 ${topRiskModule.openDefects} 项活跃缺陷，建议优先确认修复与回归进度。`
                      : "当前版本没有活跃缺陷形成的模块风险，保持对失败与阻塞执行的关注即可。"}
                  </p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-line/80 bg-canvas/55 p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-info-soft text-info"><FileText className="h-4 w-4" /></span>
                <div>
                  <p className="text-xs font-semibold">追溯覆盖</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted">
                    {uncoveredReqs.length
                      ? `还有 ${uncoveredReqs.length} 项需求没有关联用例：${uncoveredReqs.map((req) => req.code).join("、")}。`
                      : "当前版本所有需求都已关联至少一条测试用例，没有悬空需求。"}
                  </p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-[#142720] p-4 text-white">
              <p className="font-mono text-[9px] uppercase tracking-[0.15em] text-white/40">GATE PROGRESS</p>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-3xl font-semibold tracking-[-0.05em]">{metrics.gatesPassed}<span className="text-base font-normal text-white/40"> / {metrics.gatesTotal}</span></span>
                <span className="text-xs text-[#8ee0ca]">{percent((metrics.gatesPassed / metrics.gatesTotal) * 100)}</span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#63c8ab]" style={{ width: `${(metrics.gatesPassed / metrics.gatesTotal) * 100}%` }} />
              </div>
              <Link href="/workspace/release" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#8ee0ca] hover:underline">打开正式发布评审 <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="surface-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">DAILY EXECUTION</p>
              <h2 className="mt-1.5 text-base font-semibold">每日执行结果构成</h2>
            </div>
            <BarChart3 className="h-5 w-5 text-muted" />
          </div>
          <div className="mt-4">
            <DailyResultChart data={trend} height={270} />
          </div>
        </section>
        <section className="surface-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">SEVERITY DISTRIBUTION</p>
              <h2 className="mt-1.5 text-base font-semibold">缺陷严重程度分布</h2>
            </div>
            <Bug className="h-5 w-5 text-coral" />
          </div>
          <div className="mt-4">
            {severity.some((item) => item.value > 0) ? <SeverityBarChart data={severity} height={270} /> : <EmptyState title="暂无缺陷数据" description="当前范围还没有记录任何缺陷。" />}
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
        <section className="surface-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">MODULE QUALITY</p>
              <h2 className="mt-1.5 text-base font-semibold">{activeVersion.code} 模块缺陷与风险</h2>
            </div>
            <Badge tone="neutral">{modules.length} 个模块</Badge>
          </div>
          <div className="mt-4">
            {modules.length ? <ModuleRiskChart data={modules} height={315} /> : <EmptyState title="当前版本暂无需求模块" />}
          </div>
        </section>
        <section className="surface-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">VERSION COMPARISON</p>
              <h2 className="mt-1.5 text-base font-semibold">跨版本质量对比</h2>
            </div>
            <Activity className="h-5 w-5 text-brand" />
          </div>
          <div className="mt-4">
            {versionComparison.length ? <VersionReadinessChart data={versionComparison} height={270} /> : <EmptyState title="暂无可比较版本" />}
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {versionComparison.map((item) => (
              <div key={item.version} className="rounded-xl border border-line/75 bg-canvas/50 p-3 text-center">
                <p className="font-mono text-[10px] font-bold text-ink">{item.version}</p>
                <p className="mt-1 text-[10px] text-muted">覆盖 {item.coverage.toFixed(0)}% · 通过 {item.passRate.toFixed(0)}%</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[.72fr_1.28fr]">
        <section className="surface-card p-5 sm:p-6">
          <p className="eyebrow">DEFECT STATUS</p>
          <h2 className="mt-1.5 text-lg font-semibold">缺陷状态构成</h2>
          <div className="mt-4 space-y-3">
            {statuses.length ? statuses.map((item) => {
              const total = statuses.reduce((sum, status) => sum + status.value, 0);
              return (
                <div key={item.status}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <DefectStatusBadge value={item.status} />
                    <span className="font-mono text-[10px] font-semibold text-muted">{item.value} 项 · {((item.value / total) * 100).toFixed(0)}%</span>
                  </div>
                  <Bar value={(item.value / total) * 100} tone={item.status === "closed" ? "brand" : item.status === "in_progress" ? "info" : "amber"} />
                </div>
              );
            }) : <EmptyState title="暂无缺陷" />}
          </div>
        </section>
        <section className="surface-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow">ACTIVE DEFECT DETAILS</p>
              <h2 className="mt-1.5 text-lg font-semibold">当前活跃缺陷明细</h2>
            </div>
            <Link href="/workspace/defects" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">进入缺陷管理 <ChevronRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="mt-4 table-shell max-h-[330px] overflow-auto shadow-none">
            <table className="table-base min-w-[620px]">
              <thead><tr><th>缺陷</th><th>严重度</th><th>状态</th><th>模块</th></tr></thead>
              <tbody>
                {activeDefects.slice(0, 8).map((defect) => (
                  <tr key={defect.id}>
                    <td><Link href={`/workspace/defects/${defect.id}`} className="font-mono text-[10px] font-bold text-coral hover:underline">{defect.code}</Link><p className="mt-0.5 max-w-[300px] truncate text-[11px] font-medium">{defect.title}</p></td>
                    <td><SeverityBadge value={defect.severity} /></td>
                    <td><DefectStatusBadge value={defect.status} /></td>
                    <td className="text-xs text-muted">{defect.module}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {activeDefects.length === 0 ? <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="没有活跃缺陷" description="当前报告范围内所有缺陷均已闭环。" /> : null}
          </div>
        </section>
      </div>
    </div>
  );
}
