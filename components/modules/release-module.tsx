"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Bug,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  ClipboardCheck,
  FileCheck2,
  FileText,
  LockKeyhole,
  MessageSquareText,
  Pencil,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
  X
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  Avatar,
  DefectStatusBadge,
  PageHeader,
  ReleaseStatusBadge,
  SeverityBadge,
  StatCard
} from "@/components/ui/data-display";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  Progress,
  Textarea
} from "@/components/ui/primitives";
import { getActorForView } from "@/lib/actor";
import { RELEASE_STATUS_META } from "@/lib/config";
import { computeVersionMetrics, isActiveDefect } from "@/lib/metrics";
import { cn, formatDate, formatDateTime, relativeTime } from "@/lib/utils";

export function ReleaseModule() {
  const {
    snapshot,
    loading,
    activeVersion,
    activeVersionId,
    setActiveVersionId,
    roleView,
    runAction,
    pendingAction
  } = useWorkspace();
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [createNotes, setCreateNotes] = useState("");
  const [confirmNotes, setConfirmNotes] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const data = useMemo(() => {
    if (!snapshot || !activeVersion) return null;
    const metrics = computeVersionMetrics(snapshot, activeVersion.id);
    const release = snapshot.releases.find((item) => item.versionId === activeVersion.id) ?? null;
    const activeDefects = snapshot.defects.filter(
      (defect) => defect.versionId === activeVersion.id && isActiveDefect(defect)
    );
    const plans = snapshot.plans.filter(
      (plan) => plan.versionId === activeVersion.id && !plan.archived
    );
    return { metrics, release, activeDefects, plans };
  }, [snapshot, activeVersion]);

  useEffect(() => {
    if (!activeVersion || !data?.release) return;
    setEditTitle(data.release.title);
    setEditNotes(data.release.notes);
    setTitle(data.release.title);
    setConfirmNotes(data.release.notes);
  }, [activeVersion?.id, data?.release?.updatedAt]);

  if (loading || !snapshot || !activeVersion || !data) return <WorkspaceLoading />;

  const { metrics, release, activeDefects, plans } = data;
  const actor = getActorForView(snapshot, roleView);
  const product = snapshot.members.find((member) => member.role === "product");
  const lead = snapshot.members.find((member) => member.role === "lead");
  const memberMap = new Map(snapshot.members.map((member) => [member.id, member]));
  const productConfirmer = release?.productConfirmedBy
    ? memberMap.get(release.productConfirmedBy)
    : null;
  const confirmed = release?.status === "approved";
  const blockedByGates = !metrics.releaseReady;
  const isRecommendedRole = roleView === "product";

  const openCreate = () => {
    setTitle(`${activeVersion.code} ${activeVersion.name.replace(/^v[\d.]+\s*/, "")}发布评审`);
    setCreateNotes(
      metrics.releaseReady
        ? "当前质量门槛全部通过，请产品负责人确认发布范围与用户体验。"
        : `当前仍有 ${metrics.gatesTotal - metrics.gatesPassed} 项质量门槛未通过，请关注活跃缺陷与回归状态。`
    );
    setCreateOpen(true);
  };

  const submitCreate = async (event: FormEvent) => {
    event.preventDefault();
    const result = await runAction("release.create", {
      versionId: activeVersion.id,
      title,
      notes: createNotes,
      createdBy: lead?.id ?? actor.id
    });
    if (result.ok) setCreateOpen(false);
  };

  const openConfirm = () => {
    setConfirmNotes(release?.notes || "");
    setConfirmOpen(true);
  };

  const submitConfirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!release || !product) return;
    const result = await runAction("release.confirm", {
      id: release.id,
      confirmedBy: product.id,
      notes: confirmNotes
    });
    if (result.ok) setConfirmOpen(false);
  };

  const openEdit = () => {
    if (!release) return;
    setEditTitle(release.title);
    setEditNotes(release.notes);
    setEditOpen(true);
  };

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!release) return;
    const result = await runAction("release.update", { id: release.id, title: editTitle, notes: editNotes, actorId: actor.id });
    if (result.ok) setEditOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="RELEASE READINESS / QUALITY GATE"
        title="发布评审"
        description="发布不是主观判断。平台根据需求覆盖、执行结果、严重缺陷和回归状态实时计算质量门槛，并记录产品负责人的最终确认。"
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}><Printer className="h-4 w-4" />打印当前报告</Button>
            {release ? (
              <Button variant="secondary" onClick={openEdit}><Pencil className="h-4 w-4" />编辑评审意见</Button>
            ) : (
              <Button onClick={openCreate}><ClipboardCheck className="h-4 w-4" />发起发布评审</Button>
            )}
            {release ? (
              <Button onClick={openConfirm} variant={isRecommendedRole ? "primary" : "secondary"}>
                <UserCheck className="h-4 w-4" />{confirmed ? "更新产品确认" : "产品发布确认"}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="surface-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink text-white"><BadgeCheck className="h-5 w-5" /></span>
          <div>
            <p className="text-[10px] text-muted">当前评审版本</p>
            <p className="mt-0.5 text-sm font-semibold">{activeVersion.name} · {activeVersion.objective}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeVersionId}
            onChange={(e) => setActiveVersionId(e.target.value)}
            className="h-10 rounded-xl border border-line bg-surface px-3 text-xs font-semibold outline-none focus:border-brand"
            aria-label="选择发布评审版本"
          >
            {snapshot.versions.map((version) => <option key={version.id} value={version.id}>{version.code} · {version.name.replace(/^v[\d.]+\s*/, "")}</option>)}
          </select>
          <Badge tone="neutral" className="h-8 px-3"><CalendarClock className="h-3.5 w-3.5" />计划 {formatDate(activeVersion.releaseDate)} 发布</Badge>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="质量门槛" value={`${metrics.gatesPassed} / ${metrics.gatesTotal}`} sublabel={metrics.releaseReady ? "全部门槛已通过" : `${metrics.gatesTotal - metrics.gatesPassed} 项需要处理`} icon={<ShieldCheck className="h-5 w-5" />} accent={metrics.releaseReady ? "brand" : "amber"} />
        <StatCard label="需求覆盖率" value={`${metrics.requirementCoverage.toFixed(0)}%`} sublabel={`${metrics.requirementCovered} / ${metrics.requirementTotal} 项需求已关联用例`} icon={<Target className="h-5 w-5" />} />
        <StatCard label="用例通过率" value={`${metrics.passRate.toFixed(1)}%`} sublabel={`${metrics.executionDone} / ${metrics.executionTotal} 项已执行`} icon={<FileCheck2 className="h-5 w-5" />} accent="info" />
        <StatCard label="活跃缺陷" value={metrics.activeDefects} sublabel={`${metrics.criticalOpen} 项严重及以上 · ${metrics.regressionPending} 项待回归`} icon={<Bug className="h-5 w-5" />} accent="coral" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.05fr_.95fr]">
        <section className="surface-card overflow-hidden">
          <div className="flex flex-col gap-4 border-b border-line/75 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
            <div>
              <p className="eyebrow">QUALITY GATES</p>
              <h2 className="mt-1.5 text-xl font-semibold tracking-[-0.025em]">发布质量门槛</h2>
              <p className="mt-1.5 text-xs leading-5 text-muted">每一项都直接根据当前真实数据计算，完成对应操作后立即更新。</p>
            </div>
            <div className={cn(
              "flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold",
              metrics.releaseReady ? "border-[#278262]/20 bg-[#e8f5ef] text-[#17694b]" : "border-amber/20 bg-amber-soft text-[#8d601d]"
            )}>
              {metrics.releaseReady ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              {metrics.releaseReady ? "达到发布条件" : "暂不满足发布条件"}
            </div>
          </div>
          <div>
            {metrics.gates.map((gate, index) => (
              <div key={gate.id} className={cn("grid gap-4 px-5 py-5 sm:grid-cols-[44px_1fr_auto] sm:items-center sm:px-6", index > 0 && "border-t border-line/70")}>
                <span className={cn(
                  "grid h-10 w-10 place-items-center rounded-2xl",
                  gate.passed ? "bg-[#e8f5ef] text-[#17694b]" : "bg-amber-soft text-amber"
                )}>
                  {gate.passed ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{index + 1}. {gate.label}</h3>
                    <span className={cn("rounded-full px-2 py-0.5 text-[9px] font-semibold", gate.passed ? "bg-[#e8f5ef] text-[#17694b]" : "bg-amber-soft text-[#8d601d]")}>
                      {gate.passed ? "已通过" : "未通过"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted">{gate.description}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className={cn("font-mono text-sm font-bold", gate.passed ? "text-[#17694b]" : "text-amber")}>{gate.value}</p>
                  <p className="mt-1 text-[9px] text-muted">目标 {gate.target}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-line/75 bg-canvas/45 px-5 py-4 sm:px-6">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted">质量门槛总体完成度</span>
              <span className="font-mono font-bold">{metrics.gatesPassed}/{metrics.gatesTotal}</span>
            </div>
            <Progress value={(metrics.gatesPassed / metrics.gatesTotal) * 100} tone={metrics.releaseReady ? "brand" : "amber"} className="mt-2 h-2" />
          </div>
        </section>

        <div className="space-y-5">
          <section className="surface-card overflow-hidden">
            <div className={cn(
              "relative overflow-hidden p-5 text-white sm:p-6",
              confirmed
                ? release?.decision === "pass"
                  ? "bg-[#0c5e53]"
                  : "bg-[#735721]"
                : "bg-[#142720]"
            )}>
              <div className="dot-grid absolute inset-0 opacity-[0.12]" />
              <div className="relative">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-white/45">RELEASE DECISION</p>
                    <h2 className="mt-2 text-lg font-semibold">{release?.title ?? `${activeVersion.code} 发布评审`}</h2>
                  </div>
                  {release ? <ReleaseStatusBadge value={release.status} /> : <Badge tone="neutral">尚未发起</Badge>}
                </div>
                {release ? (
                  <>
                    <p className="mt-4 whitespace-pre-wrap text-xs leading-6 text-white/72">{release.notes || "暂无评审意见"}</p>
                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-white/10 bg-white/[0.06] p-3">
                        <p className="text-[9px] text-white/42">评审编号</p>
                        <p className="mt-1 font-mono text-[11px] font-bold text-[#8ee0ca]">{release.code}</p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/[0.06] p-3">
                        <p className="text-[9px] text-white/42">测试负责人</p>
                        <p className="mt-1 text-[11px] font-semibold">{memberMap.get(release.createdBy)?.name ?? "演示成员"}</p>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-4 text-xs leading-6 text-white/60">当前版本还没有发布评审记录。发起评审后，可以记录测试意见并邀请产品负责人确认。</p>
                    <Button className="mt-5 bg-white text-ink hover:bg-[#f0eee7]" onClick={openCreate}><ClipboardCheck className="h-4 w-4" />发起 {activeVersion.code} 发布评审</Button>
                  </>
                )}
              </div>
            </div>
            {release ? (
              <div className="p-5 sm:p-6">
                <p className="eyebrow">PRODUCT CONFIRMATION</p>
                {confirmed && productConfirmer ? (
                  <div className={cn(
                    "mt-4 rounded-2xl border p-4",
                    release.decision === "pass"
                      ? "border-[#278262]/20 bg-[#eef8f4]"
                      : "border-amber/20 bg-amber-soft/70"
                  )}>
                    <div className="flex items-center gap-3">
                      <Avatar initials={productConfirmer.initials} name={productConfirmer.name} color={productConfirmer.color} size="lg" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{productConfirmer.name} 已确认发布</p>
                        <p className="mt-0.5 text-[10px] text-muted">{productConfirmer.title} · {formatDateTime(release.productConfirmedAt)}</p>
                      </div>
                      <Badge tone={release.decision === "pass" ? "success" : "amber"}>
                        {release.decision === "pass" ? "门槛全部通过" : "带风险确认"}
                      </Badge>
                    </div>
                    {release.decision === "pass_with_risk" ? (
                      <p className="mt-3 text-[11px] leading-5 text-[#7a5720]">确认时仍存在未通过的质量门槛，系统已如实记录为“带风险确认”，不会把未达标数据伪装成通过。</p>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-dashed border-line bg-canvas/50 p-4">
                    <div className="flex items-start gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-soft text-amber"><UserCheck className="h-4 w-4" /></span>
                      <div>
                        <p className="text-xs font-semibold">等待产品负责人确认</p>
                        <p className="mt-1 text-[11px] leading-5 text-muted">
                          {blockedByGates
                            ? `当前仍有 ${metrics.gatesTotal - metrics.gatesPassed} 项门槛未通过。产品负责人可以带风险确认，系统会保留未通过项。`
                            : "当前所有质量门槛均已通过，可以正常确认发布。"}
                        </p>
                      </div>
                    </div>
                    <Button className="mt-4 w-full" variant={isRecommendedRole ? "primary" : "secondary"} onClick={openConfirm}>
                      <UserCheck className="h-4 w-4" />{isRecommendedRole ? "以产品视角确认发布" : "打开产品确认"}
                    </Button>
                  </div>
                )}
              </div>
            ) : null}
          </section>

          <section className="surface-card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">OPEN ITEMS</p>
                <h2 className="mt-1.5 text-base font-semibold">发布前需要关注</h2>
              </div>
              <Badge tone={activeDefects.length ? "coral" : "success"}>{activeDefects.length} 项活跃缺陷</Badge>
            </div>
            <div className="mt-4 space-y-2.5">
              {activeDefects
                .slice()
                .sort((a, b) => ["blocker", "critical", "major", "minor", "trivial"].indexOf(a.severity) - ["blocker", "critical", "major", "minor", "trivial"].indexOf(b.severity))
                .slice(0, 5)
                .map((defect) => (
                  <Link key={defect.id} href={`/workspace/defects/${defect.id}`} className="group flex items-start gap-3 rounded-xl border border-line/75 bg-canvas/45 p-3 transition hover:border-coral/25 hover:bg-white">
                    <SeverityBadge value={defect.severity} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold leading-5">{defect.code} · {defect.title}</p>
                      <div className="mt-1.5 flex items-center gap-2"><DefectStatusBadge value={defect.status} /><span className="text-[9px] text-muted">{defect.module}</span></div>
                    </div>
                    <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted/50 group-hover:text-brand" />
                  </Link>
                ))}
              {activeDefects.length === 0 ? (
                <div className="rounded-xl bg-[#eef8f4] px-4 py-5 text-center text-xs font-medium text-[#17694b]">
                  <CheckCircle2 className="mx-auto mb-2 h-5 w-5" />当前版本没有活跃缺陷
                </div>
              ) : null}
            </div>
            {activeDefects.length > 5 ? <Link href="/workspace/defects" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">查看全部 {activeDefects.length} 项 <ArrowRight className="h-3.5 w-3.5" /></Link> : null}
          </section>
        </div>
      </div>

      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="eyebrow">QUALITY SUMMARY</p>
            <h2 className="mt-1.5 text-lg font-semibold">版本质量摘要</h2>
          </div>
          <Link href="/workspace/reports" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">打开完整质量报告 <ChevronRight className="h-3.5 w-3.5" /></Link>
        </div>
        <div className="mt-5 grid gap-5 lg:grid-cols-[.72fr_1.28fr]">
          <div className="rounded-2xl bg-[#f3f1eb] p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted">测试执行完成度</span>
              <span className="font-mono font-bold">{metrics.executionDone}/{metrics.executionTotal}</span>
            </div>
            <div className="mt-4 flex items-end gap-1.5">
              <span className="text-4xl font-semibold tracking-[-0.055em]">{metrics.executionProgress.toFixed(0)}%</span>
              <span className="mb-1 text-xs text-muted">{metrics.todo} 项待执行</span>
            </div>
            <Progress value={metrics.executionProgress} className="mt-3 h-2" />
            <div className="mt-5 grid grid-cols-4 gap-2 text-center">
              {[
                ["通过", metrics.passed, "text-[#17694b]"],
                ["失败", metrics.failed, "text-danger"],
                ["阻塞", metrics.blocked, "text-amber"],
                ["跳过", metrics.skipped, "text-info"]
              ].map(([label, value, color]) => (
                <div key={String(label)} className="rounded-xl bg-white/75 px-2 py-2.5">
                  <p className={cn("text-lg font-semibold", String(color))}>{value}</p>
                  <p className="mt-0.5 text-[9px] text-muted">{label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: FileText, title: "需求测试范围", text: `${metrics.requirementTotal} 项需求，${metrics.caseTotal} 条关联用例，核心需求覆盖 ${metrics.highPriorityCoverage.toFixed(0)}%。`, href: "/workspace/traceability", action: "查看追溯矩阵" },
              { icon: Bug, title: "缺陷关闭情况", text: `共记录 ${metrics.defectTotal} 项缺陷，已关闭 ${metrics.closedDefects} 项，当前活跃 ${metrics.activeDefects} 项。`, href: "/workspace/defects", action: "查看缺陷详情" },
              { icon: ClipboardCheck, title: "测试计划执行", text: `${plans.length} 个关联计划，${plans.filter((p) => p.status === "active").length} 个进行中，${plans.filter((p) => p.type === "regression").length} 个回归计划。`, href: "/workspace/plans", action: "查看测试计划" },
              { icon: MessageSquareText, title: "评审意见", text: release ? `${release.code} 当前为“${RELEASE_STATUS_META[release.status].label}”，更新于 ${relativeTime(release.updatedAt)}。` : "尚未发起发布评审，建议先整理当前质量门槛与遗留风险。", href: "/workspace/reports", action: "查看质量报告" }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl border border-line/80 bg-canvas/45 p-4">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-surface text-brand shadow-sm"><Icon className="h-4 w-4" /></span>
                  <h3 className="mt-3 text-xs font-semibold">{item.title}</h3>
                  <p className="mt-1.5 text-[11px] leading-5 text-muted">{item.text}</p>
                  <Link href={item.href} className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline">{item.action} <ArrowRight className="h-3 w-3" /></Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Modal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={`发起 ${activeVersion.code} 发布评审`}
        description="评审记录会引用实时质量门槛，后续数据变化会同步反映在报告中。"
        width="max-w-xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>取消</Button>
            <Button type="submit" form="release-create-form" disabled={Boolean(pendingAction)}>发起评审</Button>
          </>
        }
      >
        <form id="release-create-form" onSubmit={submitCreate} className="space-y-4">
          <Field label="评审标题" required>
            <input className="input-base" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="测试负责人意见" required>
            <Textarea rows={5} required value={createNotes} onChange={(e) => setCreateNotes(e.target.value)} />
          </Field>
        </form>
      </Modal>

      <Modal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="产品负责人发布确认"
        description="确认后将记录确认人、时间和当时的质量状态。任何访客都可以体验这个演示视角。"
        width="max-w-xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>取消</Button>
            <Button type="submit" form="release-confirm-form" disabled={Boolean(pendingAction)}>
              {Boolean(pendingAction) ? "正在确认…" : metrics.releaseReady ? "确认发布通过" : "带风险确认发布"}
            </Button>
          </>
        }
      >
        <form id="release-confirm-form" onSubmit={submitConfirm} className="space-y-4">
          <div className={cn(
            "flex items-start gap-3 rounded-2xl border p-4",
            metrics.releaseReady ? "border-[#278262]/20 bg-[#eef8f4]" : "border-amber/25 bg-amber-soft/75"
          )}>
            {metrics.releaseReady ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#17694b]" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber" />}
            <div>
              <p className="text-xs font-semibold">{metrics.releaseReady ? "当前全部质量门槛已通过" : `仍有 ${metrics.gatesTotal - metrics.gatesPassed} 项质量门槛未通过`}</p>
              <p className="mt-1 text-[11px] leading-5 text-muted">
                {metrics.releaseReady
                  ? "系统会将本次确认记录为正常通过。"
                  : `未通过项：${metrics.gates.filter((g) => !g.passed).map((g) => g.label).join("、")}。确认后会如实记录为“带风险确认”。`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas/60 p-3">
            {product ? <Avatar initials={product.initials} color={product.color} name={product.name} size="md" /> : null}
            <div><p className="text-xs font-semibold">{product?.name ?? "产品负责人"} · {product?.title}</p><p className="mt-0.5 text-[10px] text-muted">将以该演示成员身份写入发布确认记录</p></div>
          </div>
          <Field label="发布确认意见" required>
            <Textarea rows={5} required minLength={4} value={confirmNotes} onChange={(e) => setConfirmNotes(e.target.value)} placeholder="填写对当前质量状态、遗留风险与发布范围的确认意见…" />
          </Field>
        </form>
      </Modal>

      <Modal
        open={editOpen}
        onOpenChange={setEditOpen}
        title="编辑发布评审意见"
        description="更新评审标题和测试负责人意见。已经写入的发布确认记录不会被覆盖。"
        width="max-w-xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>取消</Button>
            <Button type="submit" form="release-edit-form" disabled={Boolean(pendingAction)}>保存修改</Button>
          </>
        }
      >
        <form id="release-edit-form" onSubmit={submitEdit} className="space-y-4">
          <Field label="评审标题" required>
            <input className="input-base" required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          </Field>
          <Field label="评审意见" required>
            <Textarea rows={6} required value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
