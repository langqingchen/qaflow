"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bug,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clock3,
  Edit3,
  FileText,
  History,
  ListChecks,
  MessageCircle,
  Monitor,
  Pencil,
  PlayCircle,
  RefreshCcw,
  RotateCcw,
  Send,
  Server,
  ShieldAlert,
  UserRound,
  XCircle
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  Avatar,
  DefectStatusBadge,
  ExecutionStatusBadge,
  PageHeader,
  PriorityBadge,
  SeverityBadge
} from "@/components/ui/data-display";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Textarea
} from "@/components/ui/primitives";
import { getActorForView } from "@/lib/actor";
import { DEFECT_STATUS_META, ROLE_META, SEVERITY_META } from "@/lib/config";
import { canDefectTransition } from "@/lib/domain";
import type { DefectStatus, Priority, RoleView, Severity } from "@/lib/types";
import { cn, formatDate, formatDateTime, relativeTime } from "@/lib/utils";

const mainTransitions: Partial<Record<DefectStatus, { label: string; to: DefectStatus; role: RoleView; tone?: "primary" | "secondary" | "danger" }[]>> = {
  new: [
    { label: "确认缺陷", to: "triaged", role: "lead", tone: "primary" },
    { label: "开始处理", to: "in_progress", role: "developer", tone: "secondary" },
    { label: "拒绝", to: "rejected", role: "lead", tone: "danger" },
    { label: "延期处理", to: "deferred", role: "lead", tone: "secondary" }
  ],
  triaged: [
    { label: "开始处理", to: "in_progress", role: "developer", tone: "primary" },
    { label: "拒绝", to: "rejected", role: "lead", tone: "danger" },
    { label: "延期处理", to: "deferred", role: "lead", tone: "secondary" }
  ],
  in_progress: [
    { label: "延期处理", to: "deferred", role: "lead", tone: "secondary" }
  ],
  reopened: [
    { label: "继续处理", to: "in_progress", role: "developer", tone: "secondary" }
  ],
  closed: [
    { label: "重新打开", to: "reopened", role: "tester", tone: "secondary" }
  ],
  rejected: [
    { label: "恢复为新建", to: "new", role: "lead", tone: "secondary" }
  ],
  deferred: [
    { label: "恢复确认", to: "triaged", role: "lead", tone: "secondary" },
    { label: "重新处理", to: "in_progress", role: "developer", tone: "primary" }
  ]
};

export function DefectDetailModule({ defectId }: { defectId: string }) {
  const router = useRouter();
  const { snapshot, loading, roleView, runAction, pendingAction, notify } = useWorkspace();
  const [comment, setComment] = useState("");
  const [retestNote, setRetestNote] = useState("");
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolution, setResolution] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<{
    title: string;
    description: string;
    severity: Severity;
    priority: Priority;
    module: string;
    assigneeId: string;
  } | null>(null);

  const defect = snapshot?.defects.find((item) => item.id === defectId) ?? null;
  const plan = defect?.executionId
    ? snapshot?.executions.find((execution) => execution.id === defect.executionId)
    : null;
  const execution = defect?.executionId
    ? snapshot?.executions.find((item) => item.id === defect.executionId) ?? null
    : null;
  const executionPlan = execution ? snapshot?.plans.find((item) => item.id === execution.planId) : null;
  const testCase = defect?.caseId ? snapshot?.cases.find((item) => item.id === defect.caseId) : null;
  const requirement = defect?.requirementId ? snapshot?.requirements.find((item) => item.id === defect.requirementId) : null;
  const comments = useMemo(
    () =>
      snapshot?.comments
        .filter((item) => item.defectId === defectId)
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)) ?? [],
    [snapshot, defectId]
  );
  const logs = useMemo(
    () =>
      snapshot?.auditLogs
        .filter((log) => log.entityId === defectId)
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)) ?? [],
    [snapshot, defectId]
  );
  const memberMap = useMemo(
    () => new Map(snapshot?.members.map((member) => [member.id, member]) ?? []),
    [snapshot]
  );

  if (loading || !snapshot) return <WorkspaceLoading />;
  if (!defect) {
    return (
      <div className="surface-card">
        <EmptyState icon={<Bug className="h-5 w-5" />} title="没有找到这条缺陷" description="它可能属于另一个演示版本，或链接不正确。" action={<Link href="/workspace/defects"><Button>返回缺陷列表</Button></Link>} />
      </div>
    );
  }

  const actor = getActorForView(snapshot, roleView);
  const roleMeta = ROLE_META[roleView];
  const version = snapshot.versions.find((item) => item.id === defect.versionId);
  const assignee = memberMap.get(defect.assigneeId);
  const reporter = memberMap.get(defect.reporterId);
  const productConfirmer = snapshot.releases.find((release) => release.versionId === defect.versionId && release.productConfirmedBy)?.productConfirmedBy ?? null;
  const transitions = mainTransitions[defect.status]?.filter((item) => canDefectTransition(defect.status, item.to)) ?? [];

  const transition = async (to: DefectStatus) => {
    await runAction("defect.transition", { id: defect.id, to, actorId: actor.id });
  };

  const openResolve = () => {
    setResolution(defect.resolution ?? "");
    setResolveOpen(true);
  };

  const submitResolve = async (event: FormEvent) => {
    event.preventDefault();
    const result = await runAction("defect.resolve", { id: defect.id, resolution, actorId: actor.id });
    if (result.ok) {
      setResolveOpen(false);
      setResolution("");
    }
  };

  const retest = async (passed: boolean) => {
    if (!passed && !retestNote.trim()) {
      notify("回归未通过时请填写复现说明。", "error");
      return;
    }
    const result = await runAction("defect.retest", { id: defect.id, passed, note: retestNote, actorId: actor.id });
    if (result.ok) setRetestNote("");
  };

  const submitComment = async (event: FormEvent) => {
    event.preventDefault();
    if (!comment.trim()) return;
    const result = await runAction("defect.comment", { defectId: defect.id, authorId: actor.id, content: comment });
    if (result.ok) setComment("");
  };

  const openEdit = () => {
    setEditForm({
      title: defect.title,
      description: defect.description,
      severity: defect.severity,
      priority: defect.priority,
      module: defect.module,
      assigneeId: defect.assigneeId
    });
    setEditOpen(true);
  };

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editForm) return;
    const result = await runAction("defect.update", { id: defect.id, ...editForm, actorId: actor.id });
    if (result.ok) setEditOpen(false);
  };

  const timeline = [
    {
      id: `created-${defect.id}`,
      kind: "event",
      title: `${reporter?.name ?? "演示成员"} 创建了缺陷`,
      detail: `${defect.code} · ${DEFECT_STATUS_META.new.label}`,
      createdAt: defect.createdAt
    },
    ...logs.map((log) => ({
      id: log.id,
      kind: "event",
      title: `${log.actorName} 更新了状态或信息`,
      detail: log.detail,
      createdAt: log.createdAt
    })),
    ...comments.map((item) => ({
      id: item.id,
      kind: "comment",
      title: `${memberMap.get(item.authorId)?.name ?? "演示访客"} 发表了评论`,
      detail: item.content,
      createdAt: item.createdAt
    }))
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-6">
      <button type="button" onClick={() => router.push("/workspace/defects")} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-brand">
        <ArrowLeft className="h-3.5 w-3.5" />返回缺陷管理
      </button>

      <PageHeader
        eyebrow={`${defect.code} / DEFECT DETAIL`}
        title={defect.title}
        description={`${version?.name ?? "演示版本"} · ${defect.module} · 由 ${reporter?.name ?? "演示成员"} 于 ${formatDateTime(defect.createdAt)} 创建`}
        actions={
          <>
            <Button variant="secondary" onClick={openEdit}><Pencil className="h-4 w-4" />编辑信息</Button>
            {defect.status === "in_progress" || defect.status === "reopened" ? (
              <Button onClick={openResolve} variant={roleView === "developer" ? "primary" : "secondary"}><Send className="h-4 w-4" />提交修复，进入待回归</Button>
            ) : null}
            {transitions.map((item) => (
              <Button
                key={item.to}
                variant={item.tone === "danger" ? "danger-soft" : item.role === roleView && item.tone === "primary" ? "primary" : "secondary"}
                onClick={() => void transition(item.to)}
                disabled={Boolean(pendingAction)}
              >
                {item.label}
              </Button>
            ))}
          </>
        }
      />

      <div className="flex flex-col gap-3 rounded-2xl border px-4 py-3.5 sm:flex-row sm:items-center" style={{ borderColor: `${roleMeta.accent}24`, backgroundColor: `${roleMeta.accent}0b` }}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: roleMeta.accent }}>
          <UserRound className="h-4 w-4" />
        </span>
        <p className="text-xs leading-5 text-muted">
          当前为 <strong className="font-semibold text-ink">{roleMeta.label}</strong> 体验视角：{roleView === "developer" ? "重点关注分配给开发的修复与待开始缺陷。" : roleView === "tester" ? "重点关注缺陷复现、待回归验证和关闭决定。" : roleView === "lead" ? "重点关注确认、分派、延期与阻塞风险。" : "重点关注严重缺陷对验收和发布决策的影响。"}
          <span className="ml-1 text-muted/75">视角不是权限，任何访客都可以切换。</span>
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.42fr_.68fr]">
        <div className="space-y-5">
          <section className="surface-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge value={defect.severity} />
              <PriorityBadge value={defect.priority} />
              <DefectStatusBadge value={defect.status} />
              <Badge tone="neutral">{defect.module}</Badge>
              <Badge tone="neutral">{defect.environment}</Badge>
              <Badge tone="neutral">构建 {defect.build}</Badge>
            </div>
            <div className="mt-5">
              <p className="eyebrow">问题描述</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink/85">{defect.description}</p>
            </div>

            {defect.resolution ? (
              <div className="mt-5 rounded-2xl border border-brand/15 bg-brand-pale/75 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-brand-dark"><CheckCircle2 className="h-4 w-4" />开发修复说明</div>
                <p className="mt-2 text-sm leading-6 text-brand-dark/90">{defect.resolution}</p>
              </div>
            ) : null}
          </section>

          {defect.status === "pending_retest" ? (
            <section className="surface-card overflow-hidden border-[#775eae]/20">
              <div className="flex items-start gap-3 border-b border-line/75 bg-[#f3effa] px-5 py-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#775eae] text-white"><RefreshCcw className="h-4 w-4" /></span>
                <div>
                  <h2 className="text-sm font-semibold text-[#4e3b78]">待回归验证</h2>
                  <p className="mt-1 text-xs leading-5 text-[#6f608d]">请根据原始复现步骤验证修复结果。通过后关闭缺陷，未通过则填写说明并重新打开。</p>
                </div>
              </div>
              <div className="p-5">
                <Field label="回归验证说明" hint="回归不通过时必填；通过时可记录验证环境或补充说明。">
                  <Textarea rows={3} value={retestNote} onChange={(e) => setRetestNote(e.target.value)} placeholder="例如：在 2.4.0-rc.4 预发布环境验证通过，原问题不再复现…" />
                </Field>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={() => void retest(true)} disabled={Boolean(pendingAction)} variant={roleView === "tester" ? "primary" : "secondary"}><Check className="h-4 w-4" />回归通过并关闭</Button>
                  <Button onClick={() => void retest(false)} disabled={Boolean(pendingAction)} variant="danger-soft"><RotateCcw className="h-4 w-4" />未通过，重新打开</Button>
                </div>
              </div>
            </section>
          ) : null}

          {execution ? (
            <section className="surface-card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line/75 px-5 py-4">
                <div>
                  <p className="eyebrow">EXECUTION EVIDENCE</p>
                  <h2 className="mt-1 text-base font-semibold">关联执行证据</h2>
                </div>
                <Link href={`/workspace/execution?task=${execution.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">打开执行记录 <ChevronRight className="h-3.5 w-3.5" /></Link>
              </div>
              <div className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">{execution.snapshot.caseCode} · 快照 v{execution.snapshot.caseVersion}</Badge>
                  <ExecutionStatusBadge value={execution.status} />
                  <Badge tone="neutral">{execution.build}</Badge>
                  <Badge tone="neutral">{execution.environment}</Badge>
                  {executionPlan ? <Badge tone="info">{executionPlan.code}</Badge> : null}
                </div>
                <h3 className="mt-3 text-sm font-semibold">{execution.snapshot.title}</h3>
                <div className="mt-4 space-y-2.5">
                  {execution.snapshot.steps.map((step, index) => {
                    const actual = execution.actualResults.find((item) => item.step === index + 1)?.actual;
                    return (
                      <div key={index} className="grid gap-3 rounded-xl border border-line/80 bg-canvas/50 p-3.5 sm:grid-cols-[28px_1fr_1fr]">
                        <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink font-mono text-[9px] font-bold text-white">{index + 1}</span>
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-wide text-muted">操作</p>
                          <p className="mt-1 text-xs leading-5">{step.action}</p>
                        </div>
                        <div className="rounded-lg bg-white p-2.5">
                          <p className="text-[9px] font-semibold uppercase tracking-wide text-coral">实际结果</p>
                          <p className="mt-1 text-xs leading-5">{actual || <span className="text-muted">未记录</span>}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {execution.memo ? <p className="mt-3 rounded-xl bg-amber-soft px-3 py-2.5 text-xs leading-5 text-[#7a5720]">执行备注：{execution.memo}</p> : null}
              </div>
            </section>
          ) : (
            <section className="surface-card p-5">
              <p className="eyebrow">EXECUTION EVIDENCE</p>
              <p className="mt-2 text-sm text-muted">这条缺陷来自探索性测试或手动登记，暂未直接关联某次执行记录。</p>
            </section>
          )}

          <section className="surface-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">DISCUSSION & HISTORY</p>
                <h2 className="mt-1.5 text-lg font-semibold">评论与操作时间线</h2>
              </div>
              <History className="h-5 w-5 text-muted" />
            </div>
            <form onSubmit={submitComment} className="mt-4 rounded-2xl border border-line bg-canvas/55 p-3">
              <div className="flex gap-3">
                <Avatar initials={memberMap.get(actor.id)?.initials ?? "我"} color={memberMap.get(actor.id)?.color} name={actor.name} size="sm" className="mt-1" />
                <div className="min-w-0 flex-1">
                  <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={`以 ${actor.name} 的身份补充复现信息、定位线索或处理建议…`} />
                  <div className="mt-2 flex justify-end">
                    <Button type="submit" size="sm" disabled={!comment.trim() || Boolean(pendingAction)}><MessageCircle className="h-3.5 w-3.5" />发布评论</Button>
                  </div>
                </div>
              </div>
            </form>
            <div className="mt-5 space-y-0">
              {timeline.slice(0, 18).map((item, index) => (
                <div key={item.id} className="relative flex gap-3 pb-5 last:pb-0">
                  {index < Math.min(timeline.length, 18) - 1 ? <span className="absolute left-[15px] top-8 h-[calc(100%-18px)] w-px bg-line" /> : null}
                  <span className={cn(
                    "relative z-10 mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl",
                    item.kind === "comment" ? "bg-info-soft text-info" : "bg-brand-soft text-brand"
                  )}>
                    {item.kind === "comment" ? <MessageCircle className="h-4 w-4" /> : <CircleDot className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1 rounded-xl border border-line/70 bg-canvas/35 px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold">{item.title}</p>
                      <span className="font-mono text-[9px] text-muted/75">{relativeTime(item.createdAt)} · {formatDateTime(item.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-muted">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="surface-card p-5">
            <p className="eyebrow">OWNERSHIP</p>
            <h2 className="mt-1.5 text-base font-semibold">处理信息</h2>
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3 rounded-xl border border-line/75 bg-canvas/55 p-3">
                <Avatar initials={assignee?.initials ?? "?"} color={assignee?.color} name={assignee?.name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] text-muted">当前处理人</p>
                  <p className="mt-0.5 text-xs font-semibold">{assignee?.name ?? "未分配"} · {assignee?.title}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-line/75 bg-canvas/55 p-3">
                <Avatar initials={reporter?.initials ?? "?"} color={reporter?.color} name={reporter?.name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] text-muted">报告人</p>
                  <p className="mt-0.5 text-xs font-semibold">{reporter?.name ?? "演示成员"} · {reporter?.title}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-line/75 bg-canvas/55 p-3">
                  <p className="text-[9px] text-muted">创建时间</p>
                  <p className="mt-1 text-[11px] font-semibold">{formatDate(defect.createdAt)}</p>
                </div>
                <div className="rounded-xl border border-line/75 bg-canvas/55 p-3">
                  <p className="text-[9px] text-muted">期望解决</p>
                  <p className="mt-1 text-[11px] font-semibold">{formatDate(defect.dueDate)}</p>
                </div>
              </div>
              {defect.closedAt ? (
                <div className="flex items-center gap-2 rounded-xl bg-[#e8f5ef] px-3 py-2.5 text-xs font-semibold text-[#17694b]"><CheckCircle2 className="h-4 w-4" />已于 {formatDateTime(defect.closedAt)} 关闭</div>
              ) : null}
            </div>
          </section>

          <section className="surface-card p-5">
            <p className="eyebrow">LINKED OBJECTS</p>
            <h2 className="mt-1.5 text-base font-semibold">关联的质量对象</h2>
            <div className="mt-4 space-y-2.5">
              {requirement ? (
                <Link href="/workspace/requirements" className="flex items-center gap-3 rounded-xl border border-line/75 bg-canvas/50 p-3 transition hover:border-brand/25 hover:bg-white">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><FileText className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9px] font-bold text-brand">{requirement.code}</p>
                    <p className="mt-0.5 truncate text-xs font-semibold">{requirement.title}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted" />
                </Link>
              ) : null}
              {testCase ? (
                <Link href="/workspace/cases" className="flex items-center gap-3 rounded-xl border border-line/75 bg-canvas/50 p-3 transition hover:border-brand/25 hover:bg-white">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-info-soft text-info"><ListChecks className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9px] font-bold text-info">{testCase.code} · v{testCase.version}</p>
                    <p className="mt-0.5 truncate text-xs font-semibold">{testCase.title}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted" />
                </Link>
              ) : null}
              {execution ? (
                <Link href={`/workspace/execution?task=${execution.id}`} className="flex items-center gap-3 rounded-xl border border-line/75 bg-canvas/50 p-3 transition hover:border-brand/25 hover:bg-white">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-coral-soft text-coral"><PlayCircle className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9px] font-bold text-coral">执行快照 v{execution.snapshot.caseVersion}</p>
                    <p className="mt-0.5 truncate text-xs font-semibold">{executionPlan?.code} · {execution.build}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted" />
                </Link>
              ) : null}
              {!requirement && !testCase && !execution ? <div className="rounded-xl border border-dashed border-line py-5 text-center text-xs text-muted">暂无关联对象</div> : null}
            </div>
          </section>

          <section className="rounded-2xl bg-[#132620] p-5 text-white">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.15em] text-white/40">IMPACT SIGNAL</p>
                <p className="mt-2 text-sm font-semibold">当前对发布的影响</p>
              </div>
              <ShieldAlert className="h-5 w-5 text-[#f5927a]" />
            </div>
            <p className="mt-3 text-xs leading-6 text-white/58">
              {["blocker", "critical"].includes(defect.severity) && !["closed", "rejected", "deferred"].includes(defect.status)
                ? "该缺陷属于致命或严重等级，在关闭或接受延期前会直接阻止质量门槛通过。"
                : ["closed", "rejected", "deferred"].includes(defect.status)
                  ? "该缺陷已不处于活跃状态，不会阻塞当前发布质量门槛。"
                  : "该缺陷不会单独阻塞发布，但会计入活跃缺陷和待回归统计。"}
            </p>
            <Link href="/workspace/release" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#8ee0ca] hover:underline">查看版本发布评审 <ArrowRight className="h-3.5 w-3.5" /></Link>
          </section>
        </aside>
      </div>

      <Modal
        open={resolveOpen}
        onOpenChange={setResolveOpen}
        title="提交修复，进入待回归"
        description="请说明根因、修复方式和影响范围，便于测试人员有针对性地验证。"
        width="max-w-xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setResolveOpen(false)}>取消</Button>
            <Button type="submit" form="resolve-form" disabled={Boolean(pendingAction)}>{Boolean(pendingAction) ? "正在提交…" : "提交修复"}</Button>
          </>
        }
      >
        <form id="resolve-form" onSubmit={submitResolve}>
          <Field label="修复说明" required hint="提交后缺陷自动进入“待回归”，同时写入评论与操作记录。">
            <Textarea rows={6} required value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="例如：问题由优惠分摊时两次取整造成，已统一在订单汇总阶段按分计算，并在 2.4.0-rc.4 构建中修复…" />
          </Field>
        </form>
      </Modal>

      <Modal
        open={editOpen}
        onOpenChange={setEditOpen}
        title={`编辑 ${defect.code}`}
        description="修改标题、描述、严重程度、优先级、模块或处理人。状态流转请使用详情页操作按钮。"
        width="max-w-2xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>取消</Button>
            <Button type="submit" form="edit-defect-form" disabled={Boolean(pendingAction)}>保存修改</Button>
          </>
        }
      >
        {editForm ? (
          <form id="edit-defect-form" onSubmit={submitEdit} className="grid gap-4 sm:grid-cols-2">
            <Field label="缺陷标题" required className="sm:col-span-2">
              <Input required value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
            </Field>
            <Field label="严重程度" required>
              <Select value={editForm.severity} onChange={(e) => setEditForm({ ...editForm, severity: e.target.value as Severity })}>
                {Object.entries(SEVERITY_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
              </Select>
            </Field>
            <Field label="优先级" required>
              <Select value={editForm.priority} onChange={(e) => setEditForm({ ...editForm, priority: e.target.value as Priority })}>
                <option value="P0">P0 紧急</option><option value="P1">P1 高</option><option value="P2">P2 中</option><option value="P3">P3 低</option>
              </Select>
            </Field>
            <Field label="所属模块" required>
              <Input required value={editForm.module} onChange={(e) => setEditForm({ ...editForm, module: e.target.value })} />
            </Field>
            <Field label="处理人" required>
              <Select value={editForm.assigneeId} onChange={(e) => setEditForm({ ...editForm, assigneeId: e.target.value })}>
                {snapshot.members.filter((member) => ["developer", "tester", "lead"].includes(member.role)).map((member) => <option key={member.id} value={member.id}>{member.name} · {member.title}</option>)}
              </Select>
            </Field>
            <Field label="问题描述" required className="sm:col-span-2">
              <Textarea rows={8} required value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
            </Field>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
