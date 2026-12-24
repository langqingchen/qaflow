"use client";

import {
  Archive,
  Check,
  CheckCheck,
  ChevronRight,
  Clock3,
  Copy,
  FileCheck2,
  Filter,
  FolderTree,
  History,
  Layers3,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  X
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  Avatar,
  CaseTypeBadge,
  ExecutionStatusBadge,
  PageHeader,
  PriorityBadge,
  ReviewStatusBadge,
  StatCard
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
import { CASE_TYPE_LABEL, REVIEW_STATUS_META } from "@/lib/config";
import type { CasePriority, CaseType, ReviewStatus, TestCase, TestCaseStep } from "@/lib/types";
import { cn, formatDateTime, relativeTime } from "@/lib/utils";

interface CaseFormState {
  title: string;
  module: string;
  precondition: string;
  steps: TestCaseStep[];
  priority: CasePriority;
  type: CaseType;
  requirementIds: string[];
}

export function CasesModule() {
  const { snapshot, loading, roleView, runAction, pendingAction } = useWorkspace();
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [reviewFilter, setReviewFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CaseFormState | null>(null);

  const allCases = useMemo(
    () => snapshot?.cases.filter((item) => !item.archived) ?? [],
    [snapshot]
  );
  const modules = useMemo(
    () => Array.from(new Set(allCases.map((item) => item.module))),
    [allCases]
  );
  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return allCases.filter((item) => {
      const matchKeyword = !keyword || `${item.code} ${item.title} ${item.module} ${item.tags.join(" ")}`.toLowerCase().includes(keyword);
      return (
        matchKeyword &&
        (moduleFilter === "all" || item.module === moduleFilter) &&
        (priorityFilter === "all" || item.priority === priorityFilter) &&
        (typeFilter === "all" || item.type === typeFilter) &&
        (reviewFilter === "all" || item.reviewStatus === reviewFilter)
      );
    });
  }, [allCases, search, moduleFilter, priorityFilter, typeFilter, reviewFilter]);

  const selected = allCases.find((item) => item.id === detailId) ?? null;
  const memberMap = useMemo(
    () => new Map(snapshot?.members.map((member) => [member.id, member]) ?? []),
    [snapshot]
  );
  const reqMap = useMemo(
    () => new Map(snapshot?.requirements.map((req) => [req.id, req]) ?? []),
    [snapshot]
  );
  const selectedLinks = snapshot?.requirementCases.filter((link) => link.caseId === detailId) ?? [];
  const historyExecutions = snapshot?.executions
    .filter((execution) => execution.caseId === detailId)
    .slice()
    .sort((a, b) => (b.executedAt ?? b.createdAt).localeCompare(a.executedAt ?? a.createdAt)) ?? [];

  if (loading || !snapshot) return <WorkspaceLoading />;

  const actor = getActorForView(snapshot, roleView);
  const activeCases = allCases.filter((item) => item.reviewStatus === "active").length;
  const reviewPending = allCases.filter((item) => item.reviewStatus === "in_review").length;
  const highPriority = allCases.filter((item) => item.priority === "P0" || item.priority === "P1").length;
  const linkedCount = allCases.filter((item) =>
    snapshot.requirementCases.some((link) => link.caseId === item.id)
  ).length;

  const toggleSelect = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({
      title: "",
      module: modules[0] ?? "结算",
      precondition: "",
      steps: [{ action: "", expected: "" }],
      priority: "P1",
      type: "functional",
      requirementIds: []
    });
    setFormOpen(true);
  };

  const openEdit = (item: TestCase) => {
    setEditingId(item.id);
    const linked = snapshot.requirementCases
      .filter((link) => link.caseId === item.id)
      .map((link) => link.requirementId);
    setForm({
      title: item.title,
      module: item.module,
      precondition: item.precondition,
      steps: item.steps.length ? item.steps.map((step) => ({ ...step })) : [{ action: "", expected: "" }],
      priority: item.priority,
      type: item.type,
      requirementIds: linked
    });
    setFormOpen(true);
  };

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const payload = {
      ...form,
      createdBy: actor.id,
      ...(editingId ? { id: editingId } : {})
    };
    const result = await runAction(editingId ? "case.update" : "case.create", payload);
    if (result.ok) {
      setFormOpen(false);
      setForm(null);
    }
  };

  const updateStep = (index: number, field: keyof TestCaseStep, value: string) => {
    if (!form) return;
    const next = form.steps.map((step, i) => (i === index ? { ...step, [field]: value } : step));
    setForm({ ...form, steps: next });
  };

  const bulkReview = async () => {
    const candidates = allCases.filter(
      (item) => selectedIds.includes(item.id) && ["draft", "changes_requested"].includes(item.reviewStatus)
    );
    if (!candidates.length) {
      window.alert("所选用例中没有可提交评审的草稿或需修改用例。");
      return;
    }
    for (const item of candidates) {
      await runAction("case.review", { id: item.id, reviewStatus: "in_review", actorId: actor.id }, { silent: true });
    }
    await runAction("case.review", { id: candidates[candidates.length - 1].id, reviewStatus: "in_review", actorId: actor.id });
    setSelectedIds([]);
  };

  const reviewCase = async (item: TestCase, next: ReviewStatus) => {
    await runAction("case.review", { id: item.id, reviewStatus: next, actorId: actor.id });
  };

  const cloneCase = async (item: TestCase) => {
    const result = await runAction("case.clone", { id: item.id, actorId: actor.id });
    if (result.ok) setDetailId(null);
  };

  const archiveCase = async (item: TestCase) => {
    if (!window.confirm(`确定归档用例 ${item.code} 吗？历史执行快照和缺陷关联不会被删除。`)) return;
    const result = await runAction("case.archive", { id: item.id, actorId: actor.id });
    if (result.ok) setDetailId(null);
  };

  const hasFilters = search || moduleFilter !== "all" || priorityFilter !== "all" || typeFilter !== "all" || reviewFilter !== "all";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="TEST ASSETS / CASES"
        title="用例库"
        description="按模块沉淀可复用的测试资产。用例修改会递增版本，历史执行仍保留当时的步骤与预期结果快照。"
        actions={
          <>
            {selectedIds.length ? (
              <>
                <Button variant="secondary" onClick={() => void bulkReview()} disabled={Boolean(pendingAction)}>
                  <Send className="h-4 w-4" />批量提交评审（{selectedIds.length}）
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>取消选择</Button>
              </>
            ) : null}
            <Button onClick={openCreate}><Plus className="h-4 w-4" />新建用例</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="有效用例" value={allCases.length} sublabel={`${activeCases} 条已通过评审并生效`} icon={<ListChecks className="h-5 w-5" />} />
        <StatCard label="待评审" value={reviewPending} sublabel="完成评审后才进入可执行基线" icon={<FileCheck2 className="h-5 w-5" />} accent="amber" />
        <StatCard label="高优先级用例" value={highPriority} sublabel="P0 / P1，应优先执行与回归" icon={<Layers3 className="h-5 w-5" />} accent="coral" />
        <StatCard label="已关联需求" value={`${linkedCount} / ${allCases.length}`} sublabel="建立需求到测试证据的追溯关系" icon={<FolderTree className="h-5 w-5" />} accent="brand" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[220px_1fr]">
        <aside className="surface-card h-fit p-3">
          <p className="px-2 pb-2 pt-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">按模块浏览</p>
          <button
            type="button"
            onClick={() => setModuleFilter("all")}
            className={cn(
              "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium transition",
              moduleFilter === "all" ? "bg-brand-soft text-brand-dark" : "text-muted hover:bg-canvas hover:text-ink"
            )}
          >
            <span className="flex items-center gap-2"><FolderTree className="h-3.5 w-3.5" />全部模块</span>
            <span className="font-mono text-[9px]">{allCases.length}</span>
          </button>
          {modules.map((module) => {
            const count = allCases.filter((item) => item.module === module).length;
            return (
              <button
                key={module}
                type="button"
                onClick={() => setModuleFilter(module)}
                className={cn(
                  "mt-0.5 flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium transition",
                  moduleFilter === module ? "bg-brand-soft text-brand-dark" : "text-muted hover:bg-canvas hover:text-ink"
                )}
              >
                <span className="truncate">{module}</span>
                <span className="font-mono text-[9px]">{count}</span>
              </button>
            );
          })}
          <div className="mt-3 border-t border-line/75 px-2 pt-3 text-[10px] leading-4 text-muted">
            当前执行中的用例引用的是创建计划时的快照，不会因后续修改而改变。
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="surface-card p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索编号、标题、模块或标签…" className="pl-9" aria-label="搜索用例" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="hidden items-center gap-1.5 text-[11px] text-muted sm:flex"><Filter className="h-3.5 w-3.5" /></span>
                <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="w-28" aria-label="按优先级筛选">
                  <option value="all">全部优先级</option><option value="P0">P0 紧急</option><option value="P1">P1 高</option><option value="P2">P2 中</option><option value="P3">P3 低</option>
                </Select>
                <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-28" aria-label="按测试类型筛选">
                  <option value="all">全部类型</option>
                  {(Object.entries(CASE_TYPE_LABEL) as Array<[CaseType, string]>).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
                <Select value={reviewFilter} onChange={(e) => setReviewFilter(e.target.value)} className="w-28" aria-label="按评审状态筛选">
                  <option value="all">全部评审态</option>
                  {Object.entries(REVIEW_STATUS_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
                </Select>
                {hasFilters ? <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setModuleFilter("all"); setPriorityFilter("all"); setTypeFilter("all"); setReviewFilter("all"); }}><X className="h-3.5 w-3.5" />清空</Button> : null}
              </div>
            </div>
          </div>

          {filtered.length ? (
            <div className="table-shell overflow-x-auto">
              <table className="table-base min-w-[920px]">
                <thead>
                  <tr>
                    <th className="w-11">
                      <input
                        type="checkbox"
                        aria-label="选择当前全部用例"
                        className="h-3.5 w-3.5 accent-[#0d6b60]"
                        checked={filtered.length > 0 && filtered.every((item) => selectedIds.includes(item.id))}
                        onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((item) => item.id) : [])}
                      />
                    </th>
                    <th className="w-[90px]">编号</th>
                    <th>用例</th>
                    <th className="w-[80px]">优先级</th>
                    <th className="w-[105px]">测试类型</th>
                    <th className="w-[100px]">评审状态</th>
                    <th className="w-[75px]">版本</th>
                    <th className="w-[105px]">创建人</th>
                    <th className="w-[90px]">更新</th>
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => {
                    const linked = snapshot.requirementCases.filter((link) => link.caseId === item.id);
                    const creator = memberMap.get(item.createdBy);
                    return (
                      <tr key={item.id} className="cursor-pointer" onClick={() => setDetailId(item.id)}>
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`选择用例 ${item.code}`}
                            className="h-3.5 w-3.5 accent-[#0d6b60]"
                            checked={selectedIds.includes(item.id)}
                            onChange={() => toggleSelect(item.id)}
                          />
                        </td>
                        <td><span className="font-mono text-[10px] font-bold text-brand">{item.code}</span></td>
                        <td>
                          <p className="max-w-[390px] truncate font-semibold">{item.title}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <Badge tone="neutral">{item.module}</Badge>
                            {item.steps.length} 步 · {linked.length} 个关联需求
                          </div>
                        </td>
                        <td><PriorityBadge value={item.priority} /></td>
                        <td><CaseTypeBadge value={item.type} /></td>
                        <td><ReviewStatusBadge value={item.reviewStatus} /></td>
                        <td><span className="font-mono text-[10px] font-semibold text-muted">v{item.version}</span></td>
                        <td>
                          <div className="flex items-center gap-2">
                            <Avatar initials={creator?.initials ?? "?"} name={creator?.name} color={creator?.color} size="xs" />
                            <span className="text-xs">{creator?.name ?? "演示访客"}</span>
                          </div>
                        </td>
                        <td className="text-[11px] text-muted">{relativeTime(item.updatedAt)}</td>
                        <td><ChevronRight className="h-4 w-4 text-muted" /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="surface-card">
              <EmptyState icon={<ListChecks className="h-5 w-5" />} title="没有符合条件的用例" description="调整模块、关键词或筛选条件，或者创建一条新的测试用例。" action={<Button onClick={openCreate}><Plus className="h-4 w-4" />新建用例</Button>} />
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setDetailId(null)}
        title={selected ? `${selected.code} · ${selected.title}` : "用例详情"}
        description={selected ? `${selected.module} · ${CASE_TYPE_LABEL[selected.type]} · v${selected.version}` : undefined}
        width="max-w-5xl"
        footer={
          selected ? (
            <>
              <Button variant="danger-soft" size="sm" onClick={() => void archiveCase(selected)} disabled={Boolean(pendingAction)}><Archive className="h-3.5 w-3.5" />归档</Button>
              <Button variant="secondary" size="sm" onClick={() => void cloneCase(selected)} disabled={Boolean(pendingAction)}><Copy className="h-3.5 w-3.5" />复制</Button>
              <Button variant="secondary" size="sm" onClick={() => openEdit(selected)}><Pencil className="h-3.5 w-3.5" />编辑用例</Button>
              {["draft", "changes_requested"].includes(selected.reviewStatus) ? (
                <Button size="sm" onClick={() => void reviewCase(selected, "in_review")} disabled={Boolean(pendingAction)}><Send className="h-3.5 w-3.5" />提交评审</Button>
              ) : null}
              {selected.reviewStatus === "in_review" ? (
                <>
                  <Button size="sm" variant="danger-soft" onClick={() => void reviewCase(selected, "changes_requested")} disabled={Boolean(pendingAction)}>退回修改</Button>
                  <Button size="sm" onClick={() => void reviewCase(selected, "active")} disabled={Boolean(pendingAction)}><Check className="h-3.5 w-3.5" />通过评审</Button>
                </>
              ) : null}
            </>
          ) : undefined
        }
      >
        {selected ? (
          <div className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <PriorityBadge value={selected.priority} />
                <CaseTypeBadge value={selected.type} />
                <ReviewStatusBadge value={selected.reviewStatus} />
                <Badge tone="neutral">当前版本 v{selected.version}</Badge>
              </div>
              {selected.precondition ? (
                <div className="rounded-2xl border border-line bg-canvas/65 p-4">
                  <p className="eyebrow">前置条件</p>
                  <p className="mt-2 text-sm leading-6">{selected.precondition}</p>
                </div>
              ) : null}
              <div>
                <div className="flex items-center justify-between">
                  <p className="eyebrow">操作步骤与预期结果</p>
                  <span className="text-[10px] text-muted">共 {selected.steps.length} 步</span>
                </div>
                <div className="mt-3 space-y-3">
                  {selected.steps.map((step, index) => (
                    <div key={index} className="grid gap-3 rounded-2xl border border-line/80 bg-white p-4 sm:grid-cols-[32px_1fr_1fr]">
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-ink font-mono text-[10px] font-bold text-white">{index + 1}</span>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">操作</p>
                        <p className="mt-1 text-sm leading-6">{step.action}</p>
                      </div>
                      <div className="rounded-xl bg-brand-pale/65 px-3 py-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-brand">预期结果</p>
                        <p className="mt-1 text-sm leading-6 text-brand-dark">{step.expected}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <aside className="space-y-4">
              <div className="rounded-2xl border border-line bg-canvas/65 p-4">
                <p className="eyebrow">关联需求</p>
                <div className="mt-3 space-y-2">
                  {selectedLinks.length ? selectedLinks.map((link) => {
                    const req = reqMap.get(link.requirementId);
                    return req ? (
                      <Link key={req.id} href="/workspace/requirements" onClick={() => setDetailId(null)} className="block rounded-xl border border-line bg-white p-3 transition hover:border-brand/25">
                        <p className="font-mono text-[9px] font-bold text-brand">{req.code}</p>
                        <p className="mt-1 text-xs font-semibold leading-5">{req.title}</p>
                      </Link>
                    ) : null;
                  }) : <div className="rounded-xl border border-dashed border-line py-5 text-center text-xs text-muted">暂未关联需求</div>}
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-canvas/65 p-4">
                <div className="flex items-center justify-between">
                  <p className="eyebrow">执行快照历史</p>
                  <History className="h-3.5 w-3.5 text-muted" />
                </div>
                <div className="mt-3 space-y-2">
                  {historyExecutions.slice(0, 4).map((execution) => (
                    <div key={execution.id} className="rounded-xl border border-line bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 font-mono text-[9px] font-semibold text-muted"><Clock3 className="h-3 w-3" />{formatDateTime(execution.executedAt ?? execution.createdAt)}</span>
                        <ExecutionStatusBadge value={execution.status} />
                      </div>
                      <p className="mt-2 text-[10px] text-muted">快照版本 <span className="font-mono font-bold text-ink">v{execution.snapshot.caseVersion}</span> · {execution.build}</p>
                    </div>
                  ))}
                  {historyExecutions.length === 0 ? <div className="rounded-xl border border-dashed border-line py-5 text-center text-xs text-muted">尚未被执行计划引用</div> : null}
                </div>
                {historyExecutions.some((execution) => execution.snapshot.caseVersion !== selected.version) ? (
                  <div className="mt-3 rounded-xl bg-info-soft px-3 py-2.5 text-[10px] leading-4 text-info">
                    当前用例已升至 v{selected.version}，旧执行仍保留 v{historyExecutions.find((e) => e.snapshot.caseVersion !== selected.version)?.snapshot.caseVersion} 的步骤快照。
                  </div>
                ) : null}
              </div>
              <div className="flex items-center gap-2 text-[10px] text-muted">
                <Avatar initials={memberMap.get(selected.createdBy)?.initials ?? "?"} color={memberMap.get(selected.createdBy)?.color} size="xs" />
                由 {memberMap.get(selected.createdBy)?.name ?? "演示访客"} 创建 · 更新于 {relativeTime(selected.updatedAt)}
              </div>
            </aside>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editingId ? "编辑测试用例" : "新建测试用例"}
        description={editingId ? "保存后用例版本递增；已有执行记录不会改变。" : "步骤与预期结果一一对应，让任何测试人员都能稳定复现。"}
        width="max-w-4xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setFormOpen(false)}>取消</Button>
            <Button type="submit" form="case-form" disabled={Boolean(pendingAction)}>
              {Boolean(pendingAction) ? "正在保存…" : editingId ? "保存并升级版本" : "创建用例"}
            </Button>
          </>
        }
      >
        {form ? (
          <form id="case-form" onSubmit={submitForm} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="用例标题" required className="sm:col-span-2">
                <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="用动作与结果描述测试目标" />
              </Field>
              <Field label="所属模块" required>
                <Input list="case-module-options" required value={form.module} onChange={(e) => setForm({ ...form, module: e.target.value })} />
                <datalist id="case-module-options">{modules.map((m) => <option key={m} value={m} />)}</datalist>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="优先级" required>
                  <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as CasePriority })}>
                    <option value="P0">P0 紧急</option><option value="P1">P1 高</option><option value="P2">P2 中</option><option value="P3">P3 低</option>
                  </Select>
                </Field>
                <Field label="测试类型" required>
                  <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as CaseType })}>
                    {(Object.entries(CASE_TYPE_LABEL) as Array<[CaseType, string]>).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="前置条件" className="sm:col-span-2">
                <Textarea rows={2} value={form.precondition} onChange={(e) => setForm({ ...form, precondition: e.target.value })} placeholder="账号、数据、环境或状态准备…" />
              </Field>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold">测试步骤</p>
                  <p className="mt-0.5 text-[10px] text-muted">每一步都需要明确的预期结果。</p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setForm({ ...form, steps: [...form.steps, { action: "", expected: "" }] })}>
                  <Plus className="h-3.5 w-3.5" />添加步骤
                </Button>
              </div>
              <div className="space-y-2.5">
                {form.steps.map((step, index) => (
                  <div key={index} className="grid gap-2 rounded-2xl border border-line bg-canvas/55 p-3 sm:grid-cols-[28px_1fr_1fr_32px]">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink font-mono text-[9px] font-bold text-white">{index + 1}</span>
                    <Textarea rows={2} required className="min-h-[64px]" value={step.action} onChange={(e) => updateStep(index, "action", e.target.value)} placeholder="操作步骤" aria-label={`第 ${index + 1} 步操作`} />
                    <Textarea rows={2} required className="min-h-[64px] border-brand/20 bg-brand-pale/40" value={step.expected} onChange={(e) => updateStep(index, "expected", e.target.value)} placeholder="预期结果" aria-label={`第 ${index + 1} 步预期结果`} />
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`删除第 ${index + 1} 步`}
                      disabled={form.steps.length === 1}
                      onClick={() => setForm({ ...form, steps: form.steps.filter((_, i) => i !== index) })}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <Field label="关联需求" hint="可多选；关联后会进入需求覆盖率和追溯矩阵。">
              <div className="grid max-h-44 gap-2 overflow-y-auto rounded-2xl border border-line bg-canvas/50 p-3 sm:grid-cols-2">
                {snapshot.requirements.filter((req) => !req.archived).map((req) => (
                  <label key={req.id} className="flex cursor-pointer items-start gap-2 rounded-xl border border-transparent px-2 py-1.5 transition hover:bg-white">
                    <input
                      type="checkbox"
                      className="mt-1 h-3.5 w-3.5 accent-[#0d6b60]"
                      checked={form.requirementIds.includes(req.id)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          requirementIds: e.target.checked
                            ? [...form.requirementIds, req.id]
                            : form.requirementIds.filter((id) => id !== req.id)
                        })
                      }
                    />
                    <span className="min-w-0">
                      <span className="font-mono text-[9px] font-bold text-brand">{req.code}</span>
                      <span className="block truncate text-[11px] font-medium">{req.title}</span>
                    </span>
                  </label>
                ))}
              </div>
            </Field>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
