"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bug,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleOff,
  Clock3,
  FileText,
  Link2,
  ListChecks,
  MessageSquarePlus,
  PlayCircle,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  SkipForward,
  Sparkles,
  UserRound,
  XCircle
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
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
  Progress,
  Select,
  Textarea
} from "@/components/ui/primitives";
import { getActorForView } from "@/lib/actor";
import { EXECUTION_STATUS_META, SEVERITY_META } from "@/lib/config";
import type {
  ActualResult,
  Execution,
  ExecutionStatus,
  Priority,
  Severity
} from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

const statusButtons: Array<{
  status: ExecutionStatus;
  label: string;
  icon: typeof CheckCircle2;
  className: string;
}> = [
  { status: "passed", label: "通过", icon: CheckCircle2, className: "data-[active=true]:border-[#278262] data-[active=true]:bg-[#e8f5ef] data-[active=true]:text-[#17694b]" },
  { status: "failed", label: "失败", icon: XCircle, className: "data-[active=true]:border-danger data-[active=true]:bg-danger-soft data-[active=true]:text-danger" },
  { status: "blocked", label: "阻塞", icon: ShieldAlert, className: "data-[active=true]:border-amber data-[active=true]:bg-amber-soft data-[active=true]:text-amber" },
  { status: "skipped", label: "跳过", icon: SkipForward, className: "data-[active=true]:border-info data-[active=true]:bg-info-soft data-[active=true]:text-info" }
];

export function ExecutionModule({ initialTaskId }: { initialTaskId?: string }) {
  const { snapshot, loading, activeVersionId, roleView, runAction, pendingAction, notify } = useWorkspace();
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [selectedTaskId, setSelectedTaskId] = useState<string>(initialTaskId ?? "");
  const [statusFilter, setStatusFilter] = useState<"pending" | "failed" | "all" | "done">("pending");
  const [resultStatus, setResultStatus] = useState<ExecutionStatus>("passed");
  const [actualResults, setActualResults] = useState<ActualResult[]>([]);
  const [memo, setMemo] = useState("");
  const [continuousMode, setContinuousMode] = useState(true);
  const [defectOpen, setDefectOpen] = useState(false);
  const [defectForm, setDefectForm] = useState<{
    title: string;
    description: string;
    severity: Severity;
    priority: Priority;
    assigneeId: string;
  } | null>(null);
  const initializedTask = useRef<string | null>(null);

  const versionPlans = useMemo(
    () =>
      snapshot?.plans
        .filter((plan) => plan.versionId === activeVersionId && !plan.archived)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)) ?? [],
    [snapshot, activeVersionId]
  );

  useEffect(() => {
    if (!snapshot || versionPlans.length === 0) return;
    if (initialTaskId) {
      const task = snapshot.executions.find((item) => item.id === initialTaskId);
      const taskPlan = task ? snapshot.plans.find((plan) => plan.id === task.planId) : null;
      if (task && taskPlan && taskPlan.versionId === activeVersionId) {
        setSelectedPlanId(taskPlan.id);
        setSelectedTaskId(task.id);
        return;
      }
    }
    setSelectedPlanId((current) => {
      if (current && versionPlans.some((plan) => plan.id === current)) return current;
      return (versionPlans.find((plan) => plan.status === "active") ?? versionPlans[0]).id;
    });
  }, [snapshot, versionPlans, activeVersionId, initialTaskId]);

  const selectedPlan = versionPlans.find((plan) => plan.id === selectedPlanId) ?? versionPlans[0] ?? null;
  const planExecutions = useMemo(
    () =>
      snapshot?.executions
        .filter((execution) => execution.planId === selectedPlan?.id)
        .slice()
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)) ?? [],
    [snapshot, selectedPlan?.id]
  );

  useEffect(() => {
    if (planExecutions.length === 0) {
      setSelectedTaskId("");
      return;
    }
    if (!planExecutions.some((item) => item.id === selectedTaskId)) {
      const firstPending =
        planExecutions.find((item) => item.status === "todo") ??
        planExecutions.find((item) => item.status === "failed") ??
        planExecutions[0];
      setSelectedTaskId(firstPending.id);
    }
  }, [planExecutions, selectedTaskId]);

  const selectedExecution = planExecutions.find((item) => item.id === selectedTaskId) ?? null;
  const linkedDefect = snapshot?.defects.find((defect) => defect.executionId === selectedExecution?.id) ?? null;
  const memberMap = useMemo(
    () => new Map(snapshot?.members.map((member) => [member.id, member]) ?? []),
    [snapshot]
  );
  const developers = snapshot?.members.filter((member) => member.role === "developer") ?? [];
  const readOnly = !selectedPlan || selectedPlan.status === "archived" || selectedPlan.status === "completed";

  useEffect(() => {
    if (!selectedExecution) {
      initializedTask.current = null;
      return;
    }
    if (initializedTask.current === selectedExecution.id) return;
    initializedTask.current = selectedExecution.id;
    setActualResults(
      selectedExecution.snapshot.steps.map((_, index) => {
        const existing = selectedExecution.actualResults.find((item) => item.step === index + 1);
        return { step: index + 1, actual: existing?.actual ?? "" };
      })
    );
    setMemo(selectedExecution.memo);
    setResultStatus(
      selectedExecution.status === "todo" ? "passed" : selectedExecution.status
    );
  }, [selectedExecution]);

  // 当同一条任务被重新保存后，允许下一次状态更新重新同步表单。
  useEffect(() => {
    if (!selectedExecution) return;
    setActualResults((current) => {
      if (initializedTask.current !== selectedExecution.id) return current;
      return selectedExecution.snapshot.steps.map((_, index) => {
        const existing = selectedExecution.actualResults.find((item) => item.step === index + 1);
        return { step: index + 1, actual: existing?.actual ?? current[index]?.actual ?? "" };
      });
    });
  }, [selectedExecution?.updatedAt]);

  if (loading || !snapshot) return <WorkspaceLoading />;

  const actor = getActorForView(snapshot, roleView);
  const filteredTasks = planExecutions.filter((execution) => {
    if (statusFilter === "pending") return execution.status === "todo" || execution.status === "blocked";
    if (statusFilter === "failed") return execution.status === "failed";
    if (statusFilter === "done") return execution.status === "passed" || execution.status === "skipped";
    return true;
  });
  const planDone = planExecutions.filter((item) => item.status !== "todo").length;
  const planProgress = planExecutions.length ? (planDone / planExecutions.length) * 100 : 0;
  const currentIndex = selectedExecution
    ? planExecutions.findIndex((item) => item.id === selectedExecution.id)
    : -1;

  const chooseTask = (id: string) => {
    setSelectedTaskId(id);
  };

  const updateActual = (step: number, value: string) => {
    setActualResults((current) =>
      current.map((item) => (item.step === step ? { ...item, actual: value } : item))
    );
  };

  const fillExpected = () => {
    if (!selectedExecution) return;
    setActualResults(
      selectedExecution.snapshot.steps.map((step, index) => ({
        step: index + 1,
        actual: `与预期一致：${step.expected}`
      }))
    );
  };

  const findNextTask = (currentId: string): Execution | null => {
    const currentIndexNow = planExecutions.findIndex((item) => item.id === currentId);
    return (
      planExecutions.slice(currentIndexNow + 1).find((item) => item.status === "todo") ??
      planExecutions.find((item) => item.id !== currentId && item.status === "todo") ??
      null
    );
  };

  const submitResult = async (overrideStatus?: ExecutionStatus) => {
    if (!selectedExecution) return;
    const finalStatus = overrideStatus ?? resultStatus;
    if (!["passed", "failed", "blocked", "skipped"].includes(finalStatus)) return;
    if (finalStatus === "failed" && !actualResults.some((item) => item.actual.trim())) {
      notify("标记失败前，请至少填写一条实际结果。", "error");
      return;
    }
    const result = await runAction("execution.save", {
      id: selectedExecution.id,
      status: finalStatus,
      actualResults,
      memo,
      actorId: selectedExecution.assigneeId || actor.id
    });
    if (!result.ok) return;
    if (continuousMode && finalStatus !== "failed" && finalStatus !== "blocked") {
      const next = findNextTask(selectedExecution.id);
      if (next) {
        window.setTimeout(() => chooseTask(next.id), 250);
      }
    }
  };

  const openCreateDefect = () => {
    if (!selectedExecution) return;
    const failedActual = actualResults
      .filter((item) => item.actual.trim())
      .map((item) => `步骤 ${item.step}：${item.actual}`)
      .join("\n");
    setDefectForm({
      title: `【${selectedExecution.snapshot.module}】${selectedExecution.snapshot.title}执行结果异常`,
      description: `复现环境：${selectedExecution.environment} / ${selectedExecution.build}\n用例：${selectedExecution.snapshot.caseCode} · ${selectedExecution.snapshot.title}\n\n实际结果：\n${failedActual || "执行结果与预期不一致。"}\n\n期望结果：\n${selectedExecution.snapshot.steps.map((step, index) => `${index + 1}. ${step.expected}`).join("\n")}`,
      severity: selectedExecution.snapshot.priority === "P0" ? "critical" : "major",
      priority: selectedExecution.snapshot.priority,
      assigneeId: developers[0]?.id ?? snapshot.members[0]?.id ?? actor.id
    });
    setDefectOpen(true);
  };

  const submitDefect = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedExecution || !defectForm) return;
    const result = await runAction("defect.createFromExecution", {
      executionId: selectedExecution.id,
      ...defectForm,
      reporterId: selectedExecution.assigneeId || actor.id
    });
    if (result.ok) {
      setDefectOpen(false);
      setDefectForm(null);
      if (continuousMode) {
        const next = findNextTask(selectedExecution.id);
        if (next) window.setTimeout(() => chooseTask(next.id), 300);
      }
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CONTINUOUS EXECUTION"
        title="测试执行工作台"
        description="顺着任务队列连续执行用例，填写实际结果并提交。失败时无需重复描述上下文，缺陷会自动继承所有执行证据。"
        actions={
          selectedPlan ? (
            <>
              <Link href={`/workspace/plans/${selectedPlan.id}`}><Button variant="secondary"><FileText className="h-4 w-4" />查看计划详情</Button></Link>
              {selectedPlan.status === "active" ? <Badge tone="info" className="h-9 px-3">计划进行中</Badge> : <Badge tone="neutral" className="h-9 px-3">只读历史</Badge>}
            </>
          ) : undefined
        }
      />

      {versionPlans.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={<PlayCircle className="h-5 w-5" />}
            title="当前版本还没有可执行的测试计划"
            description="先创建测试计划并选择用例范围，系统会自动生成连续执行队列。"
            action={<Link href="/workspace/plans"><Button>去创建测试计划</Button></Link>}
          />
        </div>
      ) : (
        <>
          <div className="surface-card flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><ListChecks className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={selectedPlan?.id ?? ""}
                    onChange={(e) => { setSelectedPlanId(e.target.value); setSelectedTaskId(""); }}
                    className="h-9 max-w-full border-transparent bg-transparent px-0 pr-8 text-sm font-semibold shadow-none hover:border-line"
                    aria-label="选择测试计划"
                  >
                    {versionPlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.code} · {plan.title}</option>)}
                  </Select>
                </div>
                <p className="mt-0.5 text-[11px] text-muted">{selectedPlan?.build} · {selectedPlan?.environment} · 截止 {selectedPlan?.dueDate}</p>
              </div>
            </div>
            <div className="min-w-[240px]">
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="text-muted">计划完成度</span>
                <span className="font-mono font-bold">{planDone} / {planExecutions.length} · {planProgress.toFixed(0)}%</span>
              </div>
              <Progress value={planProgress} className="h-2" />
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-canvas/60 px-3 py-2 text-xs">
              <input type="checkbox" className="h-3.5 w-3.5 accent-[#0d6b60]" checked={continuousMode} onChange={(e) => setContinuousMode(e.target.checked)} />
              连续执行模式
            </label>
          </div>

          <div className="grid min-h-[680px] overflow-hidden rounded-3xl border border-line/80 bg-surface shadow-soft xl:grid-cols-[310px_1fr]">
            <aside className="border-b border-line/80 bg-canvas/55 xl:border-b-0 xl:border-r">
              <div className="border-b border-line/75 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">任务队列</p>
                  <span className="font-mono text-[10px] text-muted">{filteredTasks.length} / {planExecutions.length}</span>
                </div>
                <div className="no-scrollbar mt-3 flex gap-1 overflow-x-auto rounded-xl bg-ink/[0.045] p-1">
                  {([
                    ["pending", "待处理"],
                    ["failed", "失败"],
                    ["done", "完成"],
                    ["all", "全部"]
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setStatusFilter(value)}
                      className={cn(
                        "flex-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[10px] font-semibold transition",
                        statusFilter === value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="max-h-[530px] space-y-1 overflow-y-auto p-2.5 xl:max-h-[calc(100vh-320px)]">
                {filteredTasks.length ? filteredTasks.map((execution, index) => {
                  const active = execution.id === selectedExecution?.id;
                  const linked = snapshot.defects.find((defect) => defect.executionId === execution.id);
                  const globalIndex = planExecutions.findIndex((item) => item.id === execution.id);
                  return (
                    <button
                      key={execution.id}
                      type="button"
                      onClick={() => chooseTask(execution.id)}
                      className={cn(
                        "group flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition",
                        active ? "border-brand/25 bg-surface shadow-sm" : "border-transparent hover:border-line/80 hover:bg-surface/65"
                      )}
                    >
                      <span className={cn(
                        "grid h-7 w-7 shrink-0 place-items-center rounded-lg font-mono text-[9px] font-bold",
                        execution.status === "passed" && "bg-[#e8f5ef] text-[#17694b]",
                        execution.status === "failed" && "bg-danger-soft text-danger",
                        execution.status === "blocked" && "bg-amber-soft text-amber",
                        execution.status === "skipped" && "bg-info-soft text-info",
                        execution.status === "todo" && "bg-ink/[0.06] text-muted"
                      )}>
                        {execution.status === "passed" ? <Check className="h-3.5 w-3.5" /> : execution.status === "failed" ? <XCircle className="h-3.5 w-3.5" /> : execution.status === "blocked" ? <ShieldAlert className="h-3.5 w-3.5" /> : String(globalIndex + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[9px] font-bold text-brand">{execution.snapshot.caseCode}</span>
                          <span className="font-mono text-[8px] text-muted/65">v{execution.snapshot.caseVersion}</span>
                        </span>
                        <span className="mt-1 block line-clamp-2 text-[11px] font-semibold leading-4 text-ink">{execution.snapshot.title}</span>
                        <span className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="text-[9px] text-muted">{execution.snapshot.module}</span>
                          {linked ? <span className="font-mono text-[8px] font-bold text-coral">{linked.code}</span> : null}
                        </span>
                      </span>
                    </button>
                  );
                }) : (
                  <div className="grid min-h-48 place-items-center px-5 text-center">
                    <div>
                      <CheckCircle2 className="mx-auto h-6 w-6 text-brand" />
                      <p className="mt-2 text-xs font-semibold">这个筛选下没有任务</p>
                      <button type="button" className="mt-1 text-[10px] font-semibold text-brand hover:underline" onClick={() => setStatusFilter("all")}>查看全部任务</button>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            <section className="min-w-0 bg-surface">
              {selectedExecution ? (
                <div className="flex h-full flex-col">
                  <div className="border-b border-line/75 px-5 py-4 sm:px-7 sm:py-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-brand">{selectedExecution.snapshot.caseCode}</span>
                          <PriorityBadge value={selectedExecution.snapshot.priority} />
                          <Badge tone="neutral">快照 v{selectedExecution.snapshot.caseVersion}</Badge>
                          <ExecutionStatusBadge value={selectedExecution.status} />
                        </div>
                        <h2 className="mt-2.5 text-xl font-semibold tracking-[-0.03em] sm:text-2xl">{selectedExecution.snapshot.title}</h2>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
                          <span>{selectedExecution.snapshot.module}</span>
                          <span>{selectedExecution.build}</span>
                          <span>{selectedExecution.environment}</span>
                          <span className="inline-flex items-center gap-1.5">
                            <Avatar initials={memberMap.get(selectedExecution.assigneeId)?.initials ?? "测"} color={memberMap.get(selectedExecution.assigneeId)?.color} size="xs" />
                            {memberMap.get(selectedExecution.assigneeId)?.name ?? "演示成员"}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="icon-sm"
                          aria-label="上一条用例"
                          disabled={currentIndex <= 0}
                          onClick={() => chooseTask(planExecutions[currentIndex - 1].id)}
                        ><ChevronLeft className="h-4 w-4" /></Button>
                        <span className="min-w-16 text-center font-mono text-[10px] text-muted">{currentIndex + 1} / {planExecutions.length}</span>
                        <Button
                          variant="secondary"
                          size="icon-sm"
                          aria-label="下一条用例"
                          disabled={currentIndex >= planExecutions.length - 1}
                          onClick={() => chooseTask(planExecutions[currentIndex + 1].id)}
                        ><ChevronRight className="h-4 w-4" /></Button>
                      </div>
                    </div>
                    {selectedExecution.snapshot.requirementTitles.length ? (
                      <div className="mt-4 flex flex-wrap items-center gap-2 text-[10px] text-muted">
                        <span className="inline-flex items-center gap-1 font-semibold"><Link2 className="h-3.5 w-3.5" />关联需求</span>
                        {selectedExecution.snapshot.requirementCodes.map((code, index) => (
                          <span key={code} className="rounded-lg bg-brand-pale px-2 py-1 font-mono text-[9px] font-bold text-brand">{code} · {selectedExecution.snapshot.requirementTitles[index]}</span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex-1 px-5 py-5 sm:px-7 sm:py-6">
                    {linkedDefect ? (
                      <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-coral/20 bg-coral-soft/65 p-4 sm:flex-row sm:items-center">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-coral text-white"><Bug className="h-5 w-5" /></span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-coral">{linkedDefect.code}</span>
                            <SeverityBadge value={linkedDefect.severity} />
                            <DefectStatusBadge value={linkedDefect.status} />
                          </div>
                          <p className="mt-1.5 text-xs font-semibold text-[#753f33]">{linkedDefect.title}</p>
                        </div>
                        <Link href={`/workspace/defects/${linkedDefect.id}`}><Button variant="secondary" size="sm">查看缺陷 <ArrowRight className="h-3.5 w-3.5" /></Button></Link>
                      </div>
                    ) : null}

                    {selectedExecution.snapshot.precondition ? (
                      <div className="mb-6 rounded-2xl border border-line bg-canvas/55 px-4 py-3.5">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-ink/[0.06] text-ink"><FileText className="h-3.5 w-3.5" /></span>
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">前置条件</p>
                            <p className="mt-1 text-sm leading-6">{selectedExecution.snapshot.precondition}</p>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="eyebrow">STEP BY STEP</p>
                        <h3 className="mt-1 text-base font-semibold">步骤与结果记录</h3>
                      </div>
                      {!readOnly && resultStatus === "passed" ? (
                        <Button variant="secondary" size="sm" onClick={fillExpected}><Sparkles className="h-3.5 w-3.5" />填入与预期一致</Button>
                      ) : null}
                    </div>

                    <div className="mt-4 space-y-3">
                      {selectedExecution.snapshot.steps.map((step, index) => {
                        const value = actualResults.find((item) => item.step === index + 1)?.actual ?? "";
                        return (
                          <div key={index} className="overflow-hidden rounded-2xl border border-line/85 bg-white">
                            <div className="flex items-start gap-3 px-4 py-3">
                              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-ink font-mono text-[10px] font-bold text-white">{index + 1}</span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">操作步骤</p>
                                <p className="mt-1 text-sm leading-6">{step.action}</p>
                              </div>
                            </div>
                            <div className="border-t border-line/70 bg-brand-pale/55 px-4 py-3 pl-[62px]">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-brand">预期结果</p>
                              <p className="mt-1 text-sm leading-6 text-brand-dark">{step.expected}</p>
                            </div>
                            <div className="border-t border-line/70 px-4 py-3">
                              <label className="block">
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">实际结果</span>
                                <Textarea
                                  rows={2}
                                  className="mt-1.5 min-h-[66px]"
                                  value={value}
                                  disabled={readOnly}
                                  onChange={(e) => updateActual(index + 1, e.target.value)}
                                  placeholder={readOnly ? "只读历史记录" : "记录你实际观察到的现象…"}
                                />
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5">
                      <Field label="执行备注" hint="可以记录环境异常、复现次数、补充观察等，不强制填写。">
                        <Textarea rows={2} value={memo} disabled={readOnly} onChange={(e) => setMemo(e.target.value)} placeholder="补充本次执行的上下文…" />
                      </Field>
                    </div>
                  </div>

                  <div className="sticky bottom-0 z-10 border-t border-line/80 bg-surface/95 px-5 py-4 backdrop-blur sm:px-7">
                    {readOnly ? (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-muted">该计划已结束，执行快照与结果作为历史证据只读保留。</p>
                        <Link href={`/workspace/plans/${selectedPlan?.id}`}><Button variant="secondary" size="sm">查看所属计划</Button></Link>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mr-1 text-xs font-semibold">本次结论</span>
                          {statusButtons.map((button) => {
                            const Icon = button.icon;
                            const active = resultStatus === button.status;
                            return (
                              <button
                                key={button.status}
                                type="button"
                                data-active={active}
                                onClick={() => setResultStatus(button.status)}
                                className={cn(
                                  "inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-muted transition hover:border-ink/20 hover:text-ink",
                                  button.className
                                )}
                              >
                                <Icon className="h-3.5 w-3.5" />{button.label}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedExecution.status === "failed" || selectedExecution.status === "blocked" ? (
                            linkedDefect ? null : (
                              <Button variant="coral" onClick={openCreateDefect} disabled={Boolean(pendingAction)}>
                                <MessageSquarePlus className="h-4 w-4" />从本次结果创建缺陷
                              </Button>
                            )
                          ) : null}
                          <Button onClick={() => void submitResult()} disabled={Boolean(pendingAction)}>
                            {Boolean(pendingAction) ? "正在保存…" : selectedExecution.status === "todo" ? "保存本次结论" : "更新执行记录"}
                            <Save className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <EmptyState icon={<ListChecks className="h-5 w-5" />} title="从左侧选择一条任务开始执行" description="每条任务都会携带创建计划时的完整用例快照。" />
              )}
            </section>
          </div>
        </>
      )}

      <Modal
        open={defectOpen}
        onOpenChange={setDefectOpen}
        title="从执行记录创建缺陷"
        description="关联用例、快照版本、实际结果、运行环境和构建号会自动带入，无需重复填写。"
        width="max-w-3xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDefectOpen(false)}>取消</Button>
            <Button type="submit" form="defect-from-execution-form" variant="coral" disabled={Boolean(pendingAction)}>
              {Boolean(pendingAction) ? "正在创建…" : "创建缺陷并关联证据"}
            </Button>
          </>
        }
      >
        {defectForm && selectedExecution ? (
          <form id="defect-from-execution-form" onSubmit={submitDefect} className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-canvas/65 p-3.5 sm:col-span-2">
              <p className="eyebrow">自动继承的证据</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone="brand">{selectedExecution.snapshot.caseCode} · 快照 v{selectedExecution.snapshot.caseVersion}</Badge>
                <Badge tone="neutral">{selectedExecution.environment}</Badge>
                <Badge tone="neutral">{selectedExecution.build}</Badge>
                {selectedExecution.snapshot.requirementCodes.map((code) => <Badge key={code} tone="info">{code}</Badge>)}
              </div>
            </div>
            <Field label="缺陷标题" required className="sm:col-span-2">
              <Input required value={defectForm.title} onChange={(e) => setDefectForm({ ...defectForm, title: e.target.value })} />
            </Field>
            <Field label="严重程度" required>
              <Select value={defectForm.severity} onChange={(e) => setDefectForm({ ...defectForm, severity: e.target.value as Severity })}>
                {(Object.entries(SEVERITY_META) as Array<[Severity, (typeof SEVERITY_META)[Severity]]>).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
              </Select>
            </Field>
            <Field label="优先级" required>
              <Select value={defectForm.priority} onChange={(e) => setDefectForm({ ...defectForm, priority: e.target.value as Priority })}>
                <option value="P0">P0 紧急</option><option value="P1">P1 高</option><option value="P2">P2 中</option><option value="P3">P3 低</option>
              </Select>
            </Field>
            <Field label="指派给" required className="sm:col-span-2">
              <Select value={defectForm.assigneeId} onChange={(e) => setDefectForm({ ...defectForm, assigneeId: e.target.value })}>
                {developers.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.title}</option>)}
              </Select>
            </Field>
            <Field label="问题描述与复现信息" required className="sm:col-span-2">
              <Textarea required rows={9} value={defectForm.description} onChange={(e) => setDefectForm({ ...defectForm, description: e.target.value })} />
            </Field>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
