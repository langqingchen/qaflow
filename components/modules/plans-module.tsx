"use client";

import Link from "next/link";
import {
  Archive,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clock3,
  Layers3,
  Plus,
  RefreshCcw,
  Search,
  Server,
  Target,
  Users
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  Avatar,
  PageHeader,
  PlanStatusBadge,
  PriorityBadge,
  StatCard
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
import type { PlanType, TestCase } from "@/lib/types";
import { cn, daysFromNow, formatDate } from "@/lib/utils";

interface PlanFormState {
  title: string;
  type: PlanType;
  versionId: string;
  build: string;
  environment: string;
  ownerId: string;
  assigneeId: string;
  startDate: string;
  dueDate: string;
  description: string;
  caseIds: string[];
}

export function PlansModule() {
  const { snapshot, loading, activeVersionId, roleView, runAction, pendingAction } = useWorkspace();
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<PlanFormState | null>(null);
  const [caseSearch, setCaseSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [versionFilter, setVersionFilter] = useState(activeVersionId || "all");

  useEffect(() => {
    if (activeVersionId) setVersionFilter(activeVersionId);
  }, [activeVersionId]);

  const plans = useMemo(
    () => snapshot?.plans.filter((plan) => !plan.archived) ?? [],
    [snapshot]
  );
  const filteredPlans = useMemo(
    () =>
      plans.filter(
        (plan) =>
          (versionFilter === "all" || plan.versionId === versionFilter) &&
          (statusFilter === "all" || plan.status === statusFilter)
      ),
    [plans, versionFilter, statusFilter]
  );

  if (loading || !snapshot) return <WorkspaceLoading />;

  const actor = getActorForView(snapshot, roleView);
  const versionMap = new Map(snapshot.versions.map((version) => [version.id, version]));
  const memberMap = new Map(snapshot.members.map((member) => [member.id, member]));
  const activePlans = plans.filter((plan) => plan.status === "active");
  const completedPlans = plans.filter((plan) => plan.status === "completed");
  const allExecs = snapshot.executions.filter((execution) =>
    plans.some((plan) => plan.id === execution.planId)
  );
  const totalTasks = allExecs.length;
  const todoTasks = allExecs.filter((item) => item.status === "todo").length;
  const activeCases = snapshot.cases.filter((item) => !item.archived && item.status === "active");

  const openCreate = () => {
    const versionId = activeVersionId || snapshot.project.currentVersionId;
    const reqIds = new Set(
      snapshot.requirements
        .filter((req) => req.versionId === versionId && !req.archived)
        .map((req) => req.id)
    );
    const preselected = snapshot.requirementCases
      .filter((link) => reqIds.has(link.requirementId))
      .map((link) => link.caseId);
    const uniquePreselected = Array.from(new Set(preselected)).filter((caseId) =>
      activeCases.some((item) => item.id === caseId)
    );
    const owner = snapshot.members.find((member) => member.role === "lead") ?? snapshot.members[0];
    const tester = snapshot.members.find((member) => member.role === "tester") ?? snapshot.members[0];
    setForm({
      title: `${versionMap.get(versionId)?.code ?? ""} 版本功能与回归测试`,
      type: "standard",
      versionId,
      build: "2.5.0-rc.1",
      environment: "预发布环境",
      ownerId: owner?.id ?? actor.id,
      assigneeId: tester?.id ?? actor.id,
      startDate: daysFromNow(0),
      dueDate: daysFromNow(5),
      description: "",
      caseIds: uniquePreselected.length ? uniquePreselected : activeCases.slice(0, 8).map((item) => item.id)
    });
    setCaseSearch("");
    setFormOpen(true);
  };

  const toggleCase = (id: string) => {
    if (!form) return;
    setForm({
      ...form,
      caseIds: form.caseIds.includes(id)
        ? form.caseIds.filter((item) => item !== id)
        : [...form.caseIds, id]
    });
  };

  const changeVersion = (versionId: string) => {
    if (!form) return;
    const reqIds = new Set(
      snapshot.requirements
        .filter((req) => req.versionId === versionId && !req.archived)
        .map((req) => req.id)
    );
    const linked = Array.from(
      new Set(
        snapshot.requirementCases
          .filter((link) => reqIds.has(link.requirementId))
          .map((link) => link.caseId)
      )
    ).filter((caseId) => activeCases.some((item) => item.id === caseId));
    setForm({
      ...form,
      versionId,
      title: `${versionMap.get(versionId)?.code ?? ""} 版本功能与回归测试`,
      caseIds: linked
    });
  };

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    if (form.caseIds.length === 0) {
      window.alert("请至少选择一条用例。");
      return;
    }
    const result = await runAction("plan.create", form);
    if (result.ok) {
      setFormOpen(false);
      setForm(null);
    }
  };

  const visibleFormCases = activeCases.filter((item) => {
    const keyword = caseSearch.trim().toLowerCase();
    return !keyword || `${item.code} ${item.title} ${item.module}`.toLowerCase().includes(keyword);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="TEST PLANNING"
        title="测试计划"
        description="把用例变成有时间、有范围、有责任人的执行任务。创建计划时会固化每条用例的快照。"
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />创建测试计划
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="全部计划" value={plans.length} sublabel={`${activePlans.length} 个正在进行`} icon={<CalendarRange className="h-5 w-5" />} />
        <StatCard label="执行任务" value={totalTasks} sublabel={`${todoTasks} 项仍待执行`} icon={<Target className="h-5 w-5" />} accent="info" />
        <StatCard label="已完成计划" value={completedPlans.length} sublabel="保留完整执行记录与快照" icon={<CheckCircle2 className="h-5 w-5" />} accent="brand" />
        <StatCard label="回归计划" value={plans.filter((p) => p.type === "regression").length} sublabel="可随时在回归模块生成新范围" icon={<RefreshCcw className="h-5 w-5" />} accent="coral" />
      </div>

      <div className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Select value={versionFilter} onChange={(e) => setVersionFilter(e.target.value)} className="w-48" aria-label="按版本筛选计划">
            <option value="all">全部版本</option>
            {snapshot.versions.map((version) => <option key={version.id} value={version.id}>{version.code} · {version.name.replace(/^v[\d.]+\s*/, "")}</option>)}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36" aria-label="按状态筛选计划">
            <option value="all">全部状态</option><option value="draft">草稿</option><option value="active">进行中</option><option value="completed">已完成</option>
          </Select>
        </div>
        <p className="text-[11px] text-muted">当前显示 {filteredPlans.length} 个计划</p>
      </div>

      {filteredPlans.length ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {filteredPlans.map((plan) => {
            const version = versionMap.get(plan.versionId);
            const execs = snapshot.executions.filter((execution) => execution.planId === plan.id);
            const done = execs.filter((item) => item.status !== "todo").length;
            const progress = execs.length ? (done / execs.length) * 100 : 0;
            const failed = execs.filter((item) => item.status === "failed").length;
            const passed = execs.filter((item) => item.status === "passed").length;
            const owner = memberMap.get(plan.ownerId);
            const assignees = Array.from(new Set(execs.map((item) => item.assigneeId)));
            return (
              <article key={plan.id} className="surface-card group p-5 transition hover:border-brand/20 hover:shadow-lift sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-brand">{plan.code}</span>
                      <Badge tone={plan.type === "regression" ? "violet" : "info"}>{plan.type === "regression" ? "回归测试" : "标准测试"}</Badge>
                      <PlanStatusBadge value={plan.status} />
                    </div>
                    <h2 className="mt-3 text-lg font-semibold tracking-[-0.02em] group-hover:text-brand-dark">{plan.title}</h2>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted">{plan.description || "暂无计划说明"}</p>
                  </div>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
                    {plan.type === "regression" ? <RefreshCcw className="h-5 w-5" /> : <CalendarRange className="h-5 w-5" />}
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1.5"><Layers3 className="h-3.5 w-3.5" />{version?.code} · {version?.name.replace(/^v[\d.]+\s*/, "")}</span>
                  <span className="inline-flex items-center gap-1.5"><Server className="h-3.5 w-3.5" />{plan.environment} / {plan.build}</span>
                  <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" />{formatDate(plan.startDate)} – {formatDate(plan.dueDate)}</span>
                </div>
                <div className="mt-5 rounded-2xl border border-line/80 bg-canvas/60 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted">执行进度</span>
                    <span className="font-mono font-bold">{done} / {execs.length} · {progress.toFixed(0)}%</span>
                  </div>
                  <Progress value={progress} className="mt-2.5 h-2" tone={plan.status === "completed" ? "brand" : failed ? "amber" : "brand"} />
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-[10px] text-muted">
                    <span><strong className="text-[#17694b]">{passed}</strong> 通过</span>
                    <span><strong className="text-danger">{failed}</strong> 失败</span>
                    <span><strong className="text-ink">{execs.length - done}</strong> 待执行</span>
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-2">
                      {assignees.slice(0, 3).map((id) => {
                        const member = memberMap.get(id);
                        return <Avatar key={id} initials={member?.initials ?? "测"} name={member?.name} color={member?.color} size="sm" />;
                      })}
                    </div>
                    <div>
                      <p className="text-[10px] font-medium">{owner?.name ?? "未指定"} 负责</p>
                      <p className="text-[9px] text-muted">{assignees.length} 人参与执行</p>
                    </div>
                  </div>
                  <Link href={`/workspace/plans/${plan.id}`}>
                    <Button variant="secondary" size="sm">查看计划 <ChevronRight className="h-3.5 w-3.5" /></Button>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="surface-card">
          <EmptyState icon={<CalendarRange className="h-5 w-5" />} title="当前筛选下没有计划" description="切换版本或状态筛选，或新建一个测试计划。" action={<Button onClick={openCreate}><Plus className="h-4 w-4" />创建测试计划</Button>} />
        </div>
      )}

      <Modal
        open={formOpen}
        onOpenChange={setFormOpen}
        title="创建测试计划"
        description="选择版本、构建与用例范围。计划创建后，每条用例会生成一项独立的执行任务和版本快照。"
        width="max-w-5xl"
        footer={
          <>
            <span className="mr-auto text-xs text-muted">已选择 <strong className="font-mono text-ink">{form?.caseIds.length ?? 0}</strong> 条用例</span>
            <Button variant="ghost" onClick={() => setFormOpen(false)}>取消</Button>
            <Button type="submit" form="plan-form" disabled={Boolean(pendingAction)}>
              {Boolean(pendingAction) ? "正在创建…" : "创建并分配任务"}
            </Button>
          </>
        }
      >
        {form ? (
          <form id="plan-form" onSubmit={submitForm} className="grid gap-5 lg:grid-cols-[.86fr_1.14fr]">
            <div className="space-y-4">
              <Field label="计划标题" required>
                <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="所属版本" required>
                  <Select value={form.versionId} onChange={(e) => changeVersion(e.target.value)}>
                    {snapshot.versions.map((version) => <option key={version.id} value={version.id}>{version.code} · {version.name.replace(/^v[\d.]+\s*/, "")}</option>)}
                  </Select>
                </Field>
                <Field label="计划类型" required>
                  <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as PlanType })}>
                    <option value="standard">标准测试</option><option value="regression">回归测试</option>
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="构建版本" required>
                  <Input required value={form.build} onChange={(e) => setForm({ ...form, build: e.target.value })} placeholder="2.5.0-rc.1" />
                </Field>
                <Field label="测试环境" required>
                  <Select value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })}>
                    <option>预发布环境</option><option>测试环境</option><option>集成环境</option><option>灰度环境</option>
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="开始日期" required>
                  <Input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                </Field>
                <Field label="计划完成" required>
                  <Input type="date" required value={form.dueDate} min={form.startDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="计划负责人" required>
                  <Select value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
                    {snapshot.members.filter((m) => m.role === "lead").map((member) => <option key={member.id} value={member.id}>{member.name} · {member.title}</option>)}
                  </Select>
                </Field>
                <Field label="默认执行人" required>
                  <Select value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
                    {snapshot.members.filter((m) => m.role === "tester").map((member) => <option key={member.id} value={member.id}>{member.name} · {member.title}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="测试范围说明">
                <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="说明本次计划的目标、重点风险与不包含范围…" />
              </Field>
            </div>
            <div className="flex min-h-0 flex-col rounded-2xl border border-line bg-canvas/55 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold">选择测试用例</p>
                  <p className="mt-0.5 text-[10px] text-muted">优先显示当前版本需求关联用例，可按标题继续调整。</p>
                </div>
                <div className="flex gap-1.5">
                  <Button variant="secondary" size="xs" onClick={() => setForm({ ...form, caseIds: activeCases.map((item) => item.id) })}>全选</Button>
                  <Button variant="ghost" size="xs" onClick={() => setForm({ ...form, caseIds: [] })}>清空</Button>
                </div>
              </div>
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <Input value={caseSearch} onChange={(e) => setCaseSearch(e.target.value)} placeholder="搜索用例编号、标题或模块…" className="h-9 pl-8 text-xs" />
              </div>
              <div className="mt-2.5 max-h-[360px] flex-1 space-y-1.5 overflow-y-auto pr-1">
                {visibleFormCases.map((item: TestCase) => {
                  const checked = form.caseIds.includes(item.id);
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => toggleCase(item.id)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                        checked ? "border-brand/25 bg-brand-pale" : "border-transparent bg-white/60 hover:border-line hover:bg-white"
                      )}
                    >
                      <span className={cn("mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-md border", checked ? "border-brand bg-brand text-white" : "border-ink/20 bg-white")}>
                        {checked ? <CheckCircle2 className="h-3 w-3" /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="font-mono text-[9px] font-bold text-brand">{item.code}</span>
                          <PriorityBadge value={item.priority} />
                          {item.reviewStatus !== "active" ? <Badge tone="amber">未生效</Badge> : null}
                        </span>
                        <span className="mt-1 block text-xs font-medium leading-5">{item.title}</span>
                        <span className="mt-0.5 block text-[9px] text-muted">{item.module} · {item.steps.length} 步 · v{item.version}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
