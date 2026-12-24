"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Bug,
  CalendarClock,
  Check,
  ChevronRight,
  CircleDot,
  ListChecks,
  PlayCircle,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  Avatar,
  PageHeader,
  PlanStatusBadge,
  PriorityBadge,
  SeverityBadge,
  StatCard
} from "@/components/ui/data-display";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Progress,
  Select,
  Textarea
} from "@/components/ui/primitives";
import { getActorForView } from "@/lib/actor";
import { isActiveDefect } from "@/lib/metrics";
import type { WorkspaceSnapshot } from "@/lib/types";
import { candidateCaseIds } from "@/lib/workflow-helpers";
import { cn, daysFromNow, formatDate } from "@/lib/utils";

function getCandidateReasons(
  snapshot: WorkspaceSnapshot,
  versionId: string,
  caseId: string
): { label: string; tone: "danger" | "amber" | "coral" | "info" | "violet" }[] {
  const reasons: { label: string; tone: "danger" | "amber" | "coral" | "info" | "violet" }[] = [];
  const planIds = new Set(
    snapshot.plans
      .filter((plan) => plan.versionId === versionId && !plan.archived)
      .map((plan) => plan.id)
  );
  const failedExecs = snapshot.executions.filter(
    (execution) =>
      execution.caseId === caseId &&
      planIds.has(execution.planId) &&
      (execution.status === "failed" || execution.status === "blocked")
  );
  if (failedExecs.some((item) => item.status === "failed")) {
    reasons.push({ label: "存在失败执行", tone: "danger" });
  }
  if (failedExecs.some((item) => item.status === "blocked")) {
    reasons.push({ label: "存在阻塞执行", tone: "amber" });
  }
  const applicableReqIds = new Set(
    snapshot.requirementCases
      .filter((link) => link.caseId === caseId)
      .map((link) => link.requirementId)
  );
  const activeDefects = snapshot.defects.filter(
    (defect) => defect.versionId === versionId && isActiveDefect(defect)
  );
  if (activeDefects.some((defect) => defect.caseId === caseId)) {
    reasons.push({ label: "直接关联活跃缺陷", tone: "coral" });
  } else if (
    activeDefects.some(
      (defect) => defect.requirementId && applicableReqIds.has(defect.requirementId)
    )
  ) {
    reasons.push({ label: "同需求受影响", tone: "violet" });
  }
  return reasons;
}

export function RegressionModule() {
  const { snapshot, loading, activeVersionId, activeVersion, roleView, runAction, pendingAction } = useWorkspace();
  const [versionId, setVersionId] = useState(activeVersionId || "");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [build, setBuild] = useState("");
  const [environment, setEnvironment] = useState("预发布环境");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState(daysFromNow(3));
  const [note, setNote] = useState("");

  useEffect(() => {
    if (activeVersionId) setVersionId(activeVersionId);
  }, [activeVersionId]);

  const candidates = useMemo(
    () => (snapshot && versionId ? candidateCaseIds(snapshot, versionId) : []),
    [snapshot, versionId]
  );
  const candidateKey = candidates.join("|");

  useEffect(() => {
    setSelectedIds(candidates);
    if (!snapshot) return;
    const version = snapshot.versions.find((item) => item.id === versionId);
    const activePlan = snapshot.plans.find(
      (plan) => plan.versionId === versionId && plan.status === "active"
    );
    setTitle(`${version?.code ?? ""} 发布前回归验证`);
    setBuild(activePlan?.build ?? `${version?.code.replace(/^v/, "") ?? "2.5"}.0-rc.4`);
    setEnvironment(activePlan?.environment ?? "预发布环境");
    const tester = snapshot.members.find((member) => member.role === "tester");
    setAssigneeId(tester?.id ?? "");
  }, [candidateKey, versionId, snapshot]);

  if (loading || !snapshot) return <WorkspaceLoading />;

  const actor = getActorForView(snapshot, roleView);
  const lead = snapshot.members.find((member) => member.role === "lead");
  const testers = snapshot.members.filter((member) => member.role === "tester");
  const version = snapshot.versions.find((item) => item.id === versionId);
  const allVersionPlans = snapshot.plans.filter(
    (plan) => plan.versionId === versionId && !plan.archived
  );
  const regressionPlans = allVersionPlans.filter((plan) => plan.type === "regression");
  const versionPlanIds = new Set(allVersionPlans.map((plan) => plan.id));
  const versionExecs = snapshot.executions.filter((execution) =>
    versionPlanIds.has(execution.planId)
  );
  const failureCount = versionExecs.filter((item) => item.status === "failed").length;
  const blockedCount = versionExecs.filter((item) => item.status === "blocked").length;
  const activeVersionDefects = snapshot.defects.filter(
    (defect) => defect.versionId === versionId && isActiveDefect(defect)
  );
  const pendingRetest = activeVersionDefects.filter(
    (defect) => defect.status === "pending_retest"
  );
  const caseMap = new Map(snapshot.cases.map((item) => [item.id, item]));
  const selectedSet = new Set(selectedIds);
  const selectedCases = selectedIds
    .map((id) => caseMap.get(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const toggleCase = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedIds.length) return;
    const result = await runAction("regression.create", {
      versionId,
      title,
      build,
      environment,
      ownerId: lead?.id ?? actor.id,
      assigneeId,
      dueDate,
      note,
      caseIds: selectedIds
    });
    if (result.ok) setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="IMPACT-BASED REGRESSION"
        title="回归测试"
        description="根据当前版本的失败执行、阻塞执行和活跃缺陷，自动圈出需要重新验证的范围，减少凭感觉选择的遗漏。"
        actions={
          <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-56" aria-label="选择回归版本">
            {snapshot.versions.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name.replace(/^v[\d.]+\s*/, "")}</option>)}
          </Select>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="失败执行" value={failureCount} sublabel={`${blockedCount} 项阻塞执行同样需要关注`} icon={<AlertTriangle className="h-5 w-5" />} accent="coral" />
        <StatCard label="活跃缺陷" value={activeVersionDefects.length} sublabel={`${pendingRetest.length} 项处于待回归状态`} icon={<Bug className="h-5 w-5" />} accent="amber" />
        <StatCard label="建议回归用例" value={candidates.length} sublabel="由失败、阻塞和缺陷关联自动推导" icon={<Target className="h-5 w-5" />} accent="brand" />
        <StatCard label="已有回归计划" value={regressionPlans.length} sublabel={`${version?.code ?? ""} 历史回归记录`} icon={<RefreshCcw className="h-5 w-5" />} accent="info" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
        <section className="surface-card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line/75 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="eyebrow">RECOMMENDED SCOPE</p>
              <h2 className="mt-1 text-base font-semibold">建议回归范围</h2>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={selectedIds.length ? "brand" : "neutral"}>{selectedIds.length} / {candidates.length} 已选择</Badge>
              <Button variant="secondary" size="xs" onClick={() => setSelectedIds(candidates)}>全选</Button>
              <Button variant="ghost" size="xs" onClick={() => setSelectedIds([])}>清空</Button>
            </div>
          </div>
          {candidates.length ? (
            <div className="divide-y divide-line/65">
              <div className="flex items-center gap-3 bg-brand-pale/45 px-5 py-3 text-xs">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand text-white"><Sparkles className="h-4 w-4" /></span>
                <p className="leading-5 text-brand-dark">
                  系统发现 <strong>{candidates.length}</strong> 条用例与当前失败或未关闭缺陷存在直接或同需求关联。取消选择可人工收窄范围。
                </p>
              </div>
              {candidates.map((caseId) => {
                const item = caseMap.get(caseId);
                if (!item) return null;
                const checked = selectedSet.has(caseId);
                const reasons = getCandidateReasons(snapshot, versionId, caseId);
                return (
                  <button
                    key={caseId}
                    type="button"
                    onClick={() => toggleCase(caseId)}
                    className={cn("flex w-full items-start gap-3 px-5 py-4 text-left transition hover:bg-brand-pale/25", !checked && "opacity-55")}
                  >
                    <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border", checked ? "border-brand bg-brand text-white" : "border-ink/20 bg-white")}>
                      {checked ? <Check className="h-3.5 w-3.5" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-brand">{item.code}</span>
                        <PriorityBadge value={item.priority} />
                        <span className="text-[10px] text-muted">{item.module} · v{item.version}</span>
                      </span>
                      <span className="mt-1.5 block text-sm font-semibold">{item.title}</span>
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        {reasons.map((reason) => <Badge key={reason.label} tone={reason.tone}>{reason.label}</Badge>)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5" />}
              title="当前版本没有需要自动回归的用例"
              description="版本下不存在失败/阻塞执行或活跃缺陷。这是已完成发布验收的版本，可以保持现状。"
              action={<Link href="/workspace/execution"><Button variant="secondary" size="sm">查看执行记录</Button></Link>}
            />
          )}
        </section>

        <aside className="space-y-5">
          <form onSubmit={submit} className="surface-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">CREATE REGRESSION</p>
                <h2 className="mt-1.5 text-base font-semibold">生成回归计划</h2>
              </div>
              <RotateCcw className="h-5 w-5 text-brand" />
            </div>
            <div className="mt-4 space-y-3.5">
              <Field label="回归计划标题" required>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="构建版本" required>
                  <Input required value={build} onChange={(e) => setBuild(e.target.value)} />
                </Field>
                <Field label="执行环境" required>
                  <Select value={environment} onChange={(e) => setEnvironment(e.target.value)}>
                    <option>预发布环境</option><option>测试环境</option><option>集成环境</option><option>灰度环境</option>
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="执行人" required>
                  <Select required value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                    {testers.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.title}</option>)}
                  </Select>
                </Field>
                <Field label="完成期限" required>
                  <Input type="date" required value={dueDate} min={daysFromNow(0)} onChange={(e) => setDueDate(e.target.value)} />
                </Field>
              </div>
              <Field label="补充说明" hint="可选：说明本次回归的重点风险和暂停条件。">
                <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如：重点验证优惠金额、重复回调与库存释放…" />
              </Field>
            </div>
            <div className="mt-4 rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-[11px] text-muted">
              将创建 <strong className="font-mono text-ink">{selectedIds.length}</strong> 项回归任务，并逐项保存当前用例快照。
            </div>
            <Button type="submit" className="mt-4 w-full" disabled={!selectedIds.length || Boolean(pendingAction)}>
              <RefreshCcw className="h-4 w-4" />{Boolean(pendingAction) ? "正在生成…" : "生成回归计划"}
            </Button>
          </form>

          <section className="surface-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">REGRESSION HISTORY</p>
                <h2 className="mt-1.5 text-base font-semibold">已有回归计划</h2>
              </div>
              <Link href="/workspace/plans" className="text-xs font-semibold text-brand hover:underline">全部计划</Link>
            </div>
            <div className="mt-4 space-y-2.5">
              {regressionPlans.length ? regressionPlans.map((plan) => {
                const execs = snapshot.executions.filter((item) => item.planId === plan.id);
                const done = execs.filter((item) => item.status !== "todo").length;
                return (
                  <Link key={plan.id} href={`/workspace/plans/${plan.id}`} className="group block rounded-xl border border-line/75 bg-canvas/50 p-3 transition hover:border-brand/25 hover:bg-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] font-bold text-[#6b519c]">{plan.code}</span>
                      <PlanStatusBadge value={plan.status} />
                    </div>
                    <p className="mt-1.5 text-xs font-semibold">{plan.title}</p>
                    <div className="mt-2.5 flex items-center justify-between text-[10px] text-muted">
                      <span>{done}/{execs.length} 已执行</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-brand group-hover:underline">查看 <ChevronRight className="h-3 w-3" /></span>
                    </div>
                  </Link>
                );
              }) : <div className="rounded-xl border border-dashed border-line py-7 text-center text-xs text-muted">这个版本还没有回归计划</div>}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
