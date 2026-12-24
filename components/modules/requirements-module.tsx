"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Archive,
  CheckCircle2,
  ChevronRight,
  FileText,
  Filter,
  ListChecks,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Target,
  UserRound,
  X
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  Avatar,
  DefectStatusBadge,
  PageHeader,
  PriorityBadge,
  RequirementStatusBadge,
  RiskBadge,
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
  Progress,
  Select,
  Textarea
} from "@/components/ui/primitives";
import { getActorForView } from "@/lib/actor";
import { REQUIREMENT_STATUS_META } from "@/lib/config";
import { getRequirementCoverageDetail, isActiveDefect } from "@/lib/metrics";
import type { Priority, Requirement, RequirementStatus, RiskLevel } from "@/lib/types";
import { cn, formatDate, relativeTime } from "@/lib/utils";

const transitionLabels: Partial<Record<`${RequirementStatus}>${RequirementStatus}`, string>> = {
  "draft>reviewing": "提交评审",
  "reviewing>approved": "评审通过",
  "reviewing>draft": "退回修改",
  "approved>in_dev": "进入开发",
  "approved>ready_for_test": "进入待测",
  "in_dev>ready_for_test": "提测",
  "ready_for_test>verified": "标记已验证",
  "ready_for_test>in_dev": "退回开发",
  "verified>in_dev": "重新打开"
};

const requirementTransitions: Record<RequirementStatus, RequirementStatus[]> = {
  draft: ["reviewing"],
  reviewing: ["approved", "draft"],
  approved: ["in_dev", "ready_for_test"],
  in_dev: ["ready_for_test"],
  ready_for_test: ["verified", "in_dev"],
  verified: ["in_dev"]
};

interface RequirementFormState {
  title: string;
  module: string;
  versionId: string;
  description: string;
  acceptanceCriteria: string;
  priority: Priority;
  risk: RiskLevel;
  ownerId: string;
}

export function RequirementsModule() {
  const { snapshot, loading, activeVersion, activeVersionId, roleView, runAction, pendingAction } = useWorkspace();
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [riskFilter, setRiskFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RequirementFormState | null>(null);

  const versionRequirements = useMemo(
    () => snapshot?.requirements.filter((req) => req.versionId === activeVersionId && !req.archived) ?? [],
    [snapshot, activeVersionId]
  );
  const modules = useMemo(
    () => Array.from(new Set(versionRequirements.map((req) => req.module))),
    [versionRequirements]
  );
  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return versionRequirements.filter((req) => {
      const matchesKeyword = !keyword || `${req.code} ${req.title} ${req.description} ${req.module}`.toLowerCase().includes(keyword);
      return (
        matchesKeyword &&
        (moduleFilter === "all" || req.module === moduleFilter) &&
        (statusFilter === "all" || req.status === statusFilter) &&
        (riskFilter === "all" || req.risk === riskFilter)
      );
    });
  }, [versionRequirements, search, moduleFilter, statusFilter, riskFilter]);

  const selected = snapshot?.requirements.find((req) => req.id === selectedId) ?? null;
  const selectedDetail = selected && snapshot
    ? getRequirementCoverageDetail(snapshot, selected)
    : null;
  const memberMap = useMemo(
    () => new Map(snapshot?.members.map((member) => [member.id, member]) ?? []),
    [snapshot]
  );

  if (loading || !snapshot || !activeVersion) return <WorkspaceLoading />;

  const actor = getActorForView(snapshot, roleView);
  const productActor = snapshot.members.find((member) => member.role === "product") ?? snapshot.members[0];
  const coveredCount = versionRequirements.filter((req) => {
    const detail = getRequirementCoverageDetail(snapshot, req);
    return detail.cases.length > 0;
  }).length;
  const highRiskCount = versionRequirements.filter((req) => req.risk === "high").length;
  const reviewingCount = versionRequirements.filter((req) => req.status === "reviewing").length;

  const openCreate = () => {
    setEditingId(null);
    setForm({
      title: "",
      module: modules[0] ?? "结算",
      versionId: activeVersionId,
      description: "",
      acceptanceCriteria: "",
      priority: "P1",
      risk: "medium",
      ownerId: productActor?.id ?? actor.id
    });
    setFormOpen(true);
  };

  const openEdit = (req: Requirement) => {
    setEditingId(req.id);
    setForm({
      title: req.title,
      module: req.module,
      versionId: req.versionId,
      description: req.description,
      acceptanceCriteria: req.acceptanceCriteria.join("\n"),
      priority: req.priority,
      risk: req.risk,
      ownerId: req.ownerId
    });
    setFormOpen(true);
  };

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const action = editingId ? "requirement.update" : "requirement.create";
    const result = await runAction(action, editingId ? { id: editingId, ...form } : form);
    if (result.ok) {
      setFormOpen(false);
      setForm(null);
    }
  };

  const transition = async (req: Requirement, to: RequirementStatus) => {
    await runAction("requirement.transition", { id: req.id, to, actorId: actor.id });
  };

  const archive = async (req: Requirement) => {
    if (!window.confirm(`确定归档需求 ${req.code} 吗？历史用例、执行与缺陷关联仍会保留。`)) return;
    const result = await runAction("requirement.archive", { id: req.id, actorId: actor.id });
    if (result.ok) setSelectedId(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${activeVersion.code} / REQUIREMENTS`}
        title="需求管理"
        description="从验收标准出发识别测试范围与风险。每一条需求都可以向下追踪到用例、执行结果和缺陷。"
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />新建需求
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="当前版本需求" value={versionRequirements.length} sublabel={`${coveredCount} 项已关联测试用例`} icon={<FileText className="h-5 w-5" />} />
        <StatCard label="需求覆盖率" value={`${versionRequirements.length ? ((coveredCount / versionRequirements.length) * 100).toFixed(0) : 0}%`} sublabel="有至少一条有效用例关联" icon={<Target className="h-5 w-5" />} accent="brand" />
        <StatCard label="高风险需求" value={highRiskCount} sublabel="建议优先评审与设计" icon={<ShieldAlert className="h-5 w-5" />} accent="coral" />
        <StatCard label="等待评审" value={reviewingCount} sublabel="需要产品、测试与开发共同确认" icon={<CheckCircle2 className="h-5 w-5" />} accent="amber" />
      </div>

      <div className="surface-card p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="搜索编号、标题、模块或描述…"
              className="pl-9"
              aria-label="搜索需求"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 hidden items-center gap-1.5 text-[11px] font-medium text-muted sm:flex">
              <Filter className="h-3.5 w-3.5" />筛选
            </span>
            <Select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} className="w-32" aria-label="按模块筛选">
              <option value="all">全部模块</option>
              {modules.map((module) => <option key={module} value={module}>{module}</option>)}
            </Select>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-32" aria-label="按状态筛选">
              <option value="all">全部状态</option>
              {Object.entries(REQUIREMENT_STATUS_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
            </Select>
            <Select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="w-28" aria-label="按风险筛选">
              <option value="all">全部风险</option>
              <option value="high">高风险</option>
              <option value="medium">中风险</option>
              <option value="low">低风险</option>
            </Select>
            {(search || moduleFilter !== "all" || statusFilter !== "all" || riskFilter !== "all") ? (
              <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setModuleFilter("all"); setStatusFilter("all"); setRiskFilter("all"); }}>
                <X className="h-3.5 w-3.5" />清空
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {filtered.length ? (
        <div className="table-shell overflow-x-auto">
          <table className="table-base min-w-[980px]">
            <thead>
              <tr>
                <th className="w-[110px]">编号</th>
                <th>需求</th>
                <th className="w-[100px]">优先级</th>
                <th className="w-[90px]">风险</th>
                <th className="w-[110px]">状态</th>
                <th className="w-[145px]">测试覆盖</th>
                <th className="w-[130px]">负责人</th>
                <th className="w-[115px]">更新时间</th>
                <th className="w-[56px]" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((req) => {
                const detail = getRequirementCoverageDetail(snapshot, req);
                const owner = memberMap.get(req.ownerId);
                return (
                  <tr key={req.id} className="cursor-pointer" onClick={() => setSelectedId(req.id)}>
                    <td>
                      <span className="font-mono text-[11px] font-bold text-brand">{req.code}</span>
                    </td>
                    <td>
                      <p className="max-w-[390px] truncate font-semibold text-ink">{req.title}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <Badge tone="neutral">{req.module}</Badge>
                        {detail.defects.some(isActiveDefect) ? (
                          <span className="text-[10px] font-medium text-coral">{detail.defects.filter(isActiveDefect).length} 项活跃缺陷</span>
                        ) : null}
                      </div>
                    </td>
                    <td><PriorityBadge value={req.priority} /></td>
                    <td><RiskBadge value={req.risk} /></td>
                    <td><RequirementStatusBadge value={req.status} /></td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Progress value={detail.coverage} className="w-16" tone={detail.coverage === 100 ? "brand" : "amber"} />
                        <span className="font-mono text-[10px] font-semibold text-muted">{detail.cases.length} 用例</span>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Avatar initials={owner?.initials ?? "?"} name={owner?.name} color={owner?.color} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">{owner?.name ?? "未分配"}</p>
                          <p className="truncate text-[9px] text-muted">{owner?.title}</p>
                        </div>
                      </div>
                    </td>
                    <td className="text-xs text-muted">{relativeTime(req.updatedAt)}</td>
                    <td>
                      <span className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-brand-soft hover:text-brand">
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="surface-card">
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title={versionRequirements.length ? "没有符合条件的需求" : "这个版本还没有需求"}
            description={versionRequirements.length ? "尝试调整关键词或筛选条件。" : "创建第一条需求并填写验收标准，开始建立测试依据。"}
            action={<Button onClick={openCreate}><Plus className="h-4 w-4" />新建需求</Button>}
          />
        </div>
      )}

      <Modal
        open={Boolean(selected && selectedDetail)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected ? `${selected.code} · ${selected.title}` : "需求详情"}
        description={selected ? `${selected.module} · ${REQUIREMENT_STATUS_META[selected.status].label}` : undefined}
        width="max-w-5xl"
        footer={
          selected ? (
            <>
              <Button variant="danger-soft" size="sm" onClick={() => void archive(selected)} disabled={Boolean(pendingAction)}>
                <Archive className="h-3.5 w-3.5" />归档
              </Button>
              <Button variant="secondary" size="sm" onClick={() => openEdit(selected)}>
                <Pencil className="h-3.5 w-3.5" />编辑
              </Button>
              {(requirementTransitions[selected.status] ?? []).map((to) => {
                const key = `${selected.status}>${to}` as keyof typeof transitionLabels;
                const primary = ["reviewing>approved", "ready_for_test>verified", "in_dev>ready_for_test", "draft>reviewing"].includes(key);
                return (
                  <Button
                    key={to}
                    size="sm"
                    variant={primary ? "primary" : "outline"}
                    disabled={Boolean(pendingAction)}
                    onClick={() => void transition(selected, to)}
                  >
                    {transitionLabels[key] ?? `转为 ${REQUIREMENT_STATUS_META[to].label}`}
                  </Button>
                );
              })}
            </>
          ) : undefined
        }
      >
        {selected && selectedDetail ? (
          <div className="grid gap-5 lg:grid-cols-[1.28fr_.72fr]">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <PriorityBadge value={selected.priority} />
                <RiskBadge value={selected.risk} />
                <RequirementStatusBadge value={selected.status} />
                <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-muted">
                  <Avatar initials={memberMap.get(selected.ownerId)?.initials ?? "?"} name={memberMap.get(selected.ownerId)?.name} color={memberMap.get(selected.ownerId)?.color} size="xs" />
                  {memberMap.get(selected.ownerId)?.name ?? "未分配"} · {memberMap.get(selected.ownerId)?.title}
                </span>
              </div>
              <div>
                <p className="eyebrow">需求说明</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink/85">{selected.description}</p>
              </div>
              <div>
                <p className="eyebrow">验收标准</p>
                <div className="mt-2 space-y-2">
                  {selected.acceptanceCriteria.map((criteria, index) => (
                    <div key={index} className="flex items-start gap-2.5 rounded-xl border border-line/75 bg-canvas/55 px-3 py-2.5">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-brand-soft font-mono text-[9px] font-bold text-brand">{index + 1}</span>
                      <span className="text-sm leading-5 text-ink/85">{criteria}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <p className="eyebrow">关联测试用例</p>
                  <Link href="/workspace/cases" onClick={() => setSelectedId(null)} className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                    用例库 <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="mt-2 space-y-2">
                  {selectedDetail.cases.length ? selectedDetail.cases.map((item) => (
                    <Link key={item.id} href="/workspace/cases" onClick={() => setSelectedId(null)} className="flex items-center gap-3 rounded-xl border border-line/75 bg-white px-3 py-2.5 transition hover:border-brand/25">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><ListChecks className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{item.code} · {item.title}</p>
                        <p className="mt-0.5 text-[10px] text-muted">v{item.version} · {item.reviewStatus === "active" ? "已生效" : item.reviewStatus === "in_review" ? "待评审" : item.reviewStatus === "changes_requested" ? "需修改" : "草稿"}</p>
                      </div>
                      <PriorityBadge value={item.priority} />
                    </Link>
                  )) : (
                    <div className="rounded-xl border border-dashed border-line py-5 text-center text-xs text-muted">尚未关联用例，可用例库中建立关联。</div>
                  )}
                </div>
              </div>
            </div>
            <aside className="space-y-4">
              <div className="rounded-2xl bg-[#132620] p-4 text-white">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/45">TRACE SUMMARY</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {[
                    { label: "关联用例", value: selectedDetail.cases.length },
                    { label: "已通过", value: selectedDetail.passed },
                    { label: "存在失败", value: selectedDetail.failed },
                    { label: "关联缺陷", value: selectedDetail.defects.length }
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl bg-white/[0.06] p-3">
                      <p className="text-xl font-semibold">{item.value}</p>
                      <p className="mt-0.5 text-[10px] text-white/45">{item.label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-xl bg-white/[0.055] px-3 py-2.5">
                  <div className="flex items-center justify-between text-[10px] text-white/55">
                    <span>需求测试覆盖</span><span>{selectedDetail.coverage}%</span>
                  </div>
                  <Progress value={selectedDetail.coverage} className="mt-2 bg-white/10" />
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-canvas/65 p-4">
                <p className="eyebrow">关联缺陷</p>
                <div className="mt-3 space-y-2">
                  {selectedDetail.defects.length ? selectedDetail.defects.map((defect) => (
                    <Link key={defect.id} href={`/workspace/defects/${defect.id}`} onClick={() => setSelectedId(null)} className="block rounded-xl border border-line/75 bg-white p-3 transition hover:border-coral/30">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold text-coral">{defect.code}</span>
                        <SeverityBadge value={defect.severity} />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-5">{defect.title}</p>
                      <div className="mt-2"><DefectStatusBadge value={defect.status} /></div>
                    </Link>
                  )) : <p className="rounded-xl border border-dashed border-line py-5 text-center text-xs text-muted">暂无关联缺陷</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-line/80 bg-surface px-3 py-2.5 text-[10px] text-muted">
                <UserRound className="h-3.5 w-3.5" />
                创建于 {formatDate(selected.createdAt)} · 更新于 {relativeTime(selected.updatedAt)}
              </div>
            </aside>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editingId ? "编辑需求" : "新建需求"}
        description="需求是整条质量链路的起点。请至少填写一项可验证的验收标准。"
        width="max-w-3xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setFormOpen(false)}>取消</Button>
            <Button form="requirement-form" type="submit" disabled={Boolean(pendingAction)}>
              {Boolean(pendingAction) ? "正在保存…" : editingId ? "保存修改" : "创建需求"}
            </Button>
          </>
        }
      >
        {form ? (
          <form id="requirement-form" onSubmit={submitForm} className="grid gap-4 sm:grid-cols-2">
            <Field label="需求标题" required className="sm:col-span-2">
              <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="例如：支持跨店订单合并开票" />
            </Field>
            <Field label="所属模块" required>
              <Input list="module-options" required value={form.module} onChange={(e) => setForm({ ...form, module: e.target.value })} placeholder="输入或选择模块" />
              <datalist id="module-options">{modules.map((m) => <option key={m} value={m} />)}</datalist>
            </Field>
            <Field label="所属版本" required>
              <Select value={form.versionId} onChange={(e) => setForm({ ...form, versionId: e.target.value })}>
                {snapshot.versions.map((version) => <option key={version.id} value={version.id}>{version.code} · {version.name}</option>)}
              </Select>
            </Field>
            <Field label="优先级" required>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
                <option value="P0">P0 紧急</option><option value="P1">P1 高</option><option value="P2">P2 中</option><option value="P3">P3 低</option>
              </Select>
            </Field>
            <Field label="风险等级" required>
              <Select value={form.risk} onChange={(e) => setForm({ ...form, risk: e.target.value as RiskLevel })}>
                <option value="high">高风险</option><option value="medium">中风险</option><option value="low">低风险</option>
              </Select>
            </Field>
            <Field label="需求负责人" required className="sm:col-span-2">
              <Select value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
                {snapshot.members.filter((m) => m.role === "product").map((member) => <option key={member.id} value={member.id}>{member.name} · {member.title}</option>)}
              </Select>
            </Field>
            <Field label="需求说明" required className="sm:col-span-2">
              <Textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="描述业务背景、用户场景和期望行为…" />
            </Field>
            <Field label="验收标准" required hint="每行一条，保存后自动拆分为可逐项验证的标准。" className="sm:col-span-2">
              <Textarea required rows={4} value={form.acceptanceCriteria} onChange={(e) => setForm({ ...form, acceptanceCriteria: e.target.value })} placeholder={"支持按时间与状态组合筛选\n分页返回后保留查询条件\n无权限用户不可访问接口"} />
            </Field>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
