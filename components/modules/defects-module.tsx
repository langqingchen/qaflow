"use client";

import Link from "next/link";
import {
  AlertCircle,
  Bug,
  ChevronRight,
  Columns3,
  Filter,
  List,
  Plus,
  RotateCcw,
  Search,
  TimerReset,
  UserRound,
  X
} from "lucide-react";
import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  Avatar,
  DefectStatusBadge,
  PageHeader,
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
  Modal,
  Select,
  Textarea
} from "@/components/ui/primitives";
import { getActorForView } from "@/lib/actor";
import { DEFECT_BOARD_COLUMNS, DEFECT_STATUS_META, SEVERITY_META } from "@/lib/config";
import { allowedDefectTargets } from "@/lib/domain";
import { isActiveDefect } from "@/lib/metrics";
import type { Defect, DefectStatus, Priority, Severity } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";

interface DefectFormState {
  title: string;
  description: string;
  severity: Severity;
  priority: Priority;
  versionId: string;
  module: string;
  environment: string;
  build: string;
  requirementId: string;
  caseId: string;
  assigneeId: string;
  reporterId: string;
}

export function DefectsModule() {
  const { snapshot, loading, activeVersionId, roleView, runAction, pendingAction, notify } = useWorkspace();
  const [view, setView] = useState<"list" | "board">("list");
  const [versionFilter, setVersionFilter] = useState(activeVersionId || "all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<DefectFormState | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<DefectStatus | null>(null);

  useEffect(() => {
    if (activeVersionId) setVersionFilter(activeVersionId);
  }, [activeVersionId]);

  const allDefects = useMemo(
    () => snapshot?.defects ?? [],
    [snapshot]
  );
  const versionDefects = useMemo(
    () => (versionFilter === "all" ? allDefects : allDefects.filter((defect) => defect.versionId === versionFilter)),
    [allDefects, versionFilter]
  );
  const modules = useMemo(
    () => Array.from(new Set(versionDefects.map((defect) => defect.module))),
    [versionDefects]
  );
  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return versionDefects.filter((defect) => {
      const matchesKeyword = !keyword || `${defect.code} ${defect.title} ${defect.description} ${defect.module}`.toLowerCase().includes(keyword);
      return (
        matchesKeyword &&
        (statusFilter === "all" || defect.status === statusFilter) &&
        (severityFilter === "all" || defect.severity === severityFilter) &&
        (assigneeFilter === "all" || defect.assigneeId === assigneeFilter) &&
        (moduleFilter === "all" || defect.module === moduleFilter)
      );
    });
  }, [versionDefects, search, statusFilter, severityFilter, assigneeFilter, moduleFilter]);

  if (loading || !snapshot) return <WorkspaceLoading />;

  const actor = getActorForView(snapshot, roleView);
  const memberMap = new Map(snapshot.members.map((member) => [member.id, member]));
  const developers = snapshot.members.filter((member) => member.role === "developer");
  const testers = snapshot.members.filter((member) => member.role === "tester");
  const activeDefects = versionDefects.filter(isActiveDefect);
  const severeActive = activeDefects.filter((defect) => defect.severity === "blocker" || defect.severity === "critical");
  const pendingRetest = versionDefects.filter((defect) => defect.status === "pending_retest");
  const newDefects = versionDefects.filter((defect) => defect.status === "new");

  const openCreate = () => {
    const versionId = versionFilter !== "all" ? versionFilter : activeVersionId;
    const selectedVersion = snapshot.versions.find((version) => version.id === versionId) ?? snapshot.versions[0];
    setForm({
      title: "",
      description: "",
      severity: "major",
      priority: "P2",
      versionId,
      module: "结算",
      environment: "预发布环境",
      build: selectedVersion ? `${selectedVersion.code.replace(/^v/, "")}.0-rc.1` : "2.5.0-rc.1",
      requirementId: "",
      caseId: "",
      assigneeId: developers[0]?.id ?? actor.id,
      reporterId: actor.id
    });
    setFormOpen(true);
  };

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const result = await runAction("defect.create", {
      ...form,
      requirementId: form.requirementId || null,
      caseId: form.caseId || null
    });
    if (result.ok) {
      setFormOpen(false);
      setForm(null);
    }
  };

  const dragStart = (event: DragEvent, defect: Defect) => {
    setDraggedId(defect.id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", defect.id);
  };

  const dropToColumn = async (event: DragEvent, targetStatus: DefectStatus) => {
    event.preventDefault();
    setDragOverStatus(null);
    const id = draggedId ?? event.dataTransfer.getData("text/plain");
    setDraggedId(null);
    const defect = snapshot.defects.find((item) => item.id === id);
    if (!defect || defect.status === targetStatus) return;
    if (!allowedDefectTargets(defect.status).includes(targetStatus)) {
      notify(`不能把 ${defect.code} 从“${DEFECT_STATUS_META[defect.status].label}”直接移到“${DEFECT_STATUS_META[targetStatus].label}”`, "error");
      return;
    }
    if (["resolved", "pending_retest", "closed"].includes(targetStatus)) {
      notify("该流转需要补充修复说明或回归结论，请进入缺陷详情完成。", "info");
      return;
    }
    await runAction("defect.transition", { id: defect.id, to: targetStatus, actorId: actor.id });
  };

  const hasFilters = search || statusFilter !== "all" || severityFilter !== "all" || assigneeFilter !== "all" || moduleFilter !== "all";
  const formRequirements = snapshot.requirements.filter(
    (req) => !req.archived && (!form || req.versionId === form.versionId)
  );
  const formCases = snapshot.cases.filter((item) => !item.archived);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="DEFECT MANAGEMENT"
        title="缺陷管理"
        description="从发现、确认、处理到回归关闭，每一次状态变化都有迹可循。看板支持对允许的流转直接拖拽。"
        actions={
          <>
            <div className="flex rounded-xl border border-line bg-surface p-1 shadow-sm">
              <button type="button" onClick={() => setView("list")} className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition", view === "list" ? "bg-ink text-white" : "text-muted hover:text-ink")}>
                <List className="h-3.5 w-3.5" />列表
              </button>
              <button type="button" onClick={() => setView("board")} className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition", view === "board" ? "bg-ink text-white" : "text-muted hover:text-ink")}>
                <Columns3 className="h-3.5 w-3.5" />看板
              </button>
            </div>
            <Button onClick={openCreate}><Plus className="h-4 w-4" />新建缺陷</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="当前筛选缺陷" value={versionDefects.length} sublabel={`${versionDefects.filter((d) => d.status === "closed").length} 项已关闭`} icon={<Bug className="h-5 w-5" />} />
        <StatCard label="活跃缺陷" value={activeDefects.length} sublabel="未关闭、未拒绝且未延期" icon={<AlertCircle className="h-5 w-5" />} accent="coral" />
        <StatCard label="严重及以上" value={severeActive.length} sublabel="致命或严重级，发布前必须清零" icon={<TimerReset className="h-5 w-5" />} accent="amber" />
        <StatCard label="待回归验证" value={pendingRetest.length} sublabel={`${newDefects.length} 项新建缺陷等待确认`} icon={<RotateCcw className="h-5 w-5" />} accent="info" />
      </div>

      <div className="surface-card p-4">
        <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索缺陷编号、标题、描述或模块…" className="pl-9" aria-label="搜索缺陷" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden items-center gap-1.5 text-[11px] text-muted 2xl:flex"><Filter className="h-3.5 w-3.5" /></span>
            <Select value={versionFilter} onChange={(e) => setVersionFilter(e.target.value)} className="w-32" aria-label="按版本筛选">
              <option value="all">全部版本</option>
              {snapshot.versions.map((version) => <option key={version.id} value={version.id}>{version.code}</option>)}
            </Select>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-32" aria-label="按状态筛选">
              <option value="all">全部状态</option>
              {Object.entries(DEFECT_STATUS_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
            </Select>
            <Select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="w-28" aria-label="按严重程度筛选">
              <option value="all">全部严重度</option>
              {Object.entries(SEVERITY_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
            </Select>
            <Select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} className="w-28" aria-label="按模块筛选">
              <option value="all">全部模块</option>
              {modules.map((module) => <option key={module} value={module}>{module}</option>)}
            </Select>
            <Select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} className="w-32" aria-label="按处理人筛选">
              <option value="all">全部处理人</option>
              {snapshot.members.filter((m) => m.role === "developer" || m.role === "tester" || m.role === "lead").map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
            </Select>
            {hasFilters ? <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setStatusFilter("all"); setSeverityFilter("all"); setAssigneeFilter("all"); setModuleFilter("all"); }}><X className="h-3.5 w-3.5" />清空</Button> : null}
          </div>
        </div>
      </div>

      {view === "list" ? (
        filtered.length ? (
          <div className="table-shell overflow-x-auto">
            <table className="table-base min-w-[1080px]">
              <thead>
                <tr>
                  <th className="w-[88px]">编号</th>
                  <th>缺陷标题</th>
                  <th className="w-[84px]">严重度</th>
                  <th className="w-[76px]">优先级</th>
                  <th className="w-[112px]">状态</th>
                  <th className="w-[135px]">处理人</th>
                  <th className="w-[110px]">版本 / 构建</th>
                  <th className="w-[105px]">更新时间</th>
                  <th className="w-[48px]" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((defect) => {
                  const assignee = memberMap.get(defect.assigneeId);
                  const version = snapshot.versions.find((v) => v.id === defect.versionId);
                  return (
                    <tr key={defect.id} className="cursor-pointer" onClick={() => window.location.assign(`/workspace/defects/${defect.id}`)}>
                      <td><span className="font-mono text-[10px] font-bold text-coral">{defect.code}</span></td>
                      <td>
                        <p className="max-w-[420px] truncate font-semibold">{defect.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <Badge tone="neutral">{defect.module}</Badge>
                          <span className="text-[10px] text-muted">{defect.build}</span>
                          {snapshot.comments.some((comment) => comment.defectId === defect.id) ? <span className="text-[10px] text-info">有讨论</span> : null}
                        </div>
                      </td>
                      <td><SeverityBadge value={defect.severity} /></td>
                      <td><PriorityBadge value={defect.priority} /></td>
                      <td><DefectStatusBadge value={defect.status} /></td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Avatar initials={assignee?.initials ?? "?"} name={assignee?.name} color={assignee?.color} size="sm" />
                          <div><p className="text-xs font-medium">{assignee?.name ?? "未分配"}</p><p className="text-[9px] text-muted">{assignee?.title}</p></div>
                        </div>
                      </td>
                      <td><p className="text-xs font-medium">{version?.code ?? "—"}</p><p className="mt-0.5 text-[9px] text-muted">{defect.environment}</p></td>
                      <td className="text-[11px] text-muted">{relativeTime(defect.updatedAt)}</td>
                      <td><ChevronRight className="h-4 w-4 text-muted" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="surface-card">
            <EmptyState icon={<Bug className="h-5 w-5" />} title="没有符合条件的缺陷" description="调整筛选条件，或手动登记一个新发现的问题。" action={<Button onClick={openCreate}><Plus className="h-4 w-4" />新建缺陷</Button>} />
          </div>
        )
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
            <span>拖动缺陷卡片可以改变“新建 / 已确认 / 处理中 / 待回归 / 已关闭”等核心状态。</span>
            <span>需要填写说明的“提交修复 / 回归验证”请在详情中完成。</span>
          </div>
          <div className="grid min-w-[1040px] grid-cols-5 gap-3 overflow-x-auto pb-3">
            {DEFECT_BOARD_COLUMNS.map((status) => {
              const items = filtered.filter((defect) => defect.status === status);
              const meta = DEFECT_STATUS_META[status];
              return (
                <div
                  key={status}
                  onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; setDragOverStatus(status); }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragOverStatus(null);
                  }}
                  onDrop={(event) => void dropToColumn(event, status)}
                  className={cn(
                    "min-h-[540px] rounded-2xl border border-line/85 bg-canvas/55 p-2.5 transition",
                    dragOverStatus === status && "border-brand/45 bg-brand-pale/65 ring-2 ring-brand/10"
                  )}
                >
                  <div className="flex items-center justify-between px-1.5 py-2">
                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "h-2 w-2 rounded-full",
                        status === "new" && "bg-coral",
                        status === "triaged" && "bg-amber",
                        status === "in_progress" && "bg-info",
                        status === "pending_retest" && "bg-[#775eae]",
                        status === "closed" && "bg-[#278262]"
                      )} />
                      <p className="text-xs font-semibold">{meta.label}</p>
                    </div>
                    <span className="rounded-full bg-ink/[0.055] px-2 py-0.5 font-mono text-[9px] font-bold text-muted">{items.length}</span>
                  </div>
                  <div className="space-y-2">
                    {items.map((defect) => {
                      const assignee = memberMap.get(defect.assigneeId);
                      return (
                        <div
                          key={defect.id}
                          draggable
                          onDragStart={(event) => dragStart(event, defect)}
                          onDragEnd={() => { setDraggedId(null); setDragOverStatus(null); }}
                          className={cn(
                            "group cursor-grab rounded-xl border border-line/85 bg-surface p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/25 hover:shadow-soft active:cursor-grabbing",
                            draggedId === defect.id && "opacity-45"
                          )}
                        >
                          <Link href={`/workspace/defects/${defect.id}`} className="block">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[9px] font-bold text-coral">{defect.code}</span>
                              <SeverityBadge value={defect.severity} />
                            </div>
                            <p className="mt-2 line-clamp-2 text-xs font-semibold leading-5 text-ink group-hover:text-brand-dark">{defect.title}</p>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <Badge tone="neutral">{defect.module}</Badge>
                              <PriorityBadge value={defect.priority} />
                            </div>
                            <div className="mt-3 flex items-center justify-between border-t border-line/70 pt-2.5">
                              <div className="flex items-center gap-1.5">
                                <Avatar initials={assignee?.initials ?? "?"} color={assignee?.color} name={assignee?.name} size="xs" />
                                <span className="text-[9px] text-muted">{assignee?.name ?? "未分配"}</span>
                              </div>
                              <span className="text-[9px] text-muted/70">{relativeTime(defect.updatedAt)}</span>
                            </div>
                          </Link>
                        </div>
                      );
                    })}
                    {items.length === 0 ? (
                      <div className="grid h-24 place-items-center rounded-xl border border-dashed border-line text-[10px] text-muted/60">
                        拖动卡片到这里
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal
        open={formOpen}
        onOpenChange={setFormOpen}
        title="手动新建缺陷"
        description="用于记录探索性测试或线上反馈发现的问题。若从执行失败创建，会自动继承更多证据。"
        width="max-w-3xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setFormOpen(false)}>取消</Button>
            <Button type="submit" form="manual-defect-form" disabled={Boolean(pendingAction)}>{Boolean(pendingAction) ? "正在创建…" : "创建缺陷"}</Button>
          </>
        }
      >
        {form ? (
          <form id="manual-defect-form" onSubmit={submitForm} className="grid gap-4 sm:grid-cols-2">
            <Field label="缺陷标题" required className="sm:col-span-2">
              <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="用“条件 + 问题现象”描述问题" />
            </Field>
            <Field label="所属版本" required>
              <Select value={form.versionId} onChange={(e) => setForm({ ...form, versionId: e.target.value, requirementId: "", caseId: "" })}>
                {snapshot.versions.map((version) => <option key={version.id} value={version.id}>{version.code} · {version.name}</option>)}
              </Select>
            </Field>
            <Field label="所属模块" required>
              <Input list="defect-module-options" required value={form.module} onChange={(e) => setForm({ ...form, module: e.target.value })} />
              <datalist id="defect-module-options">{modules.map((module) => <option key={module} value={module} />)}</datalist>
            </Field>
            <Field label="严重程度" required>
              <Select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value as Severity })}>
                {Object.entries(SEVERITY_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
              </Select>
            </Field>
            <Field label="优先级" required>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
                <option value="P0">P0 紧急</option><option value="P1">P1 高</option><option value="P2">P2 中</option><option value="P3">P3 低</option>
              </Select>
            </Field>
            <Field label="环境" required>
              <Input required value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })} />
            </Field>
            <Field label="构建版本" required>
              <Input required value={form.build} onChange={(e) => setForm({ ...form, build: e.target.value })} />
            </Field>
            <Field label="指派给" required>
              <Select value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
                {developers.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.title}</option>)}
              </Select>
            </Field>
            <Field label="报告人" required>
              <Select value={form.reporterId} onChange={(e) => setForm({ ...form, reporterId: e.target.value })}>
                {[...testers, ...snapshot.members.filter((m) => m.role === "lead")].map((member) => <option key={member.id} value={member.id}>{member.name} · {member.title}</option>)}
              </Select>
            </Field>
            <Field label="关联需求">
              <Select value={form.requirementId} onChange={(e) => setForm({ ...form, requirementId: e.target.value })}>
                <option value="">暂不关联</option>
                {formRequirements.map((req) => <option key={req.id} value={req.id}>{req.code} · {req.title}</option>)}
              </Select>
            </Field>
            <Field label="关联用例">
              <Select value={form.caseId} onChange={(e) => setForm({ ...form, caseId: e.target.value })}>
                <option value="">暂不关联</option>
                {formCases.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.title}</option>)}
              </Select>
            </Field>
            <Field label="问题描述与复现步骤" required className="sm:col-span-2">
              <Textarea required rows={6} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="描述前置条件、复现步骤、预期结果与实际结果…" />
            </Field>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
