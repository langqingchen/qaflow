"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bug,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  FileText,
  GitBranch,
  ListChecks,
  Network,
  PlayCircle,
  Search,
  ShieldAlert,
  Target,
  XCircle
} from "lucide-react";
import { useMemo, useState } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  DefectStatusBadge,
  ExecutionStatusBadge,
  PageHeader,
  PriorityBadge,
  RiskBadge,
  SeverityBadge,
  StatCard
} from "@/components/ui/data-display";
import { Badge, Button, EmptyState, Input, Modal, Progress } from "@/components/ui/primitives";
import { getRequirementCoverageDetail, isActiveDefect } from "@/lib/metrics";
import type { Requirement, WorkspaceSnapshot } from "@/lib/types";
import { cn, shortText } from "@/lib/utils";

function getTraceRows(snapshot: WorkspaceSnapshot, versionId: string) {
  return snapshot.requirements
    .filter((req) => req.versionId === versionId && !req.archived)
    .map((req) => {
      const detail = getRequirementCoverageDetail(snapshot, req);
      const latest = detail.latestExecutions;
      const passed = latest.filter((item) => item.status === "passed").length;
      const failed = latest.filter((item) => item.status === "failed").length;
      const blocked = latest.filter((item) => item.status === "blocked").length;
      const activeDefects = detail.defects.filter(isActiveDefect);
      const gaps: string[] = [];
      if (detail.cases.length === 0) gaps.push("无用例");
      if (latest.length === 0) gaps.push("未执行");
      if (latest.some((item) => item.status === "todo")) gaps.push("有待执行");
      if (failed > 0) gaps.push("有失败");
      if (blocked > 0) gaps.push("有阻塞");
      if (activeDefects.length > 0) gaps.push("有活跃缺陷");
      return {
        requirement: req,
        ...detail,
        passed,
        failed,
        blocked,
        activeDefects,
        gaps
      };
    });
}

export function TraceabilityModule() {
  const { snapshot, loading, activeVersion, roleView } = useWorkspace();
  const [search, setSearch] = useState("");
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rows = useMemo(
    () => (snapshot && activeVersion ? getTraceRows(snapshot, activeVersion.id) : []),
    [snapshot, activeVersion]
  );
  const filtered = rows.filter((row) => {
    const keyword = search.trim().toLowerCase();
    const matches = !keyword || `${row.requirement.code} ${row.requirement.title} ${row.requirement.module}`.toLowerCase().includes(keyword);
    return matches && (!onlyGaps || row.gaps.length > 0);
  });

  if (loading || !snapshot || !activeVersion) return <WorkspaceLoading />;

  const selectedRow = rows.find((row) => row.requirement.id === selectedId) ?? null;
  const memberMap = new Map(snapshot.members.map((member) => [member.id, member]));
  const reqMap = new Map(snapshot.requirements.map((req) => [req.id, req]));
  const covered = rows.filter((row) => row.cases.length > 0).length;
  const executed = rows.filter((row) => row.latestExecutions.length > 0).length;
  const withFailures = rows.filter((row) => row.failed > 0).length;
  const withActiveDefects = rows.filter((row) => row.activeDefects.length > 0).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${activeVersion.code} / TRACEABILITY MATRIX`}
        title="需求追溯矩阵"
        description="从需求出发，沿用例、最新执行结果、关联缺陷一路追踪到版本发布评审。红色或缺少环节的位置会暴露覆盖缺口。"
        actions={
          <Link href="/workspace/release"><Button variant="secondary"><CheckCircle2 className="h-4 w-4" />查看发布评审</Button></Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="需求已覆盖" value={`${covered} / ${rows.length}`} sublabel={`${rows.length ? ((covered / rows.length) * 100).toFixed(0) : 0}% 的需求至少关联一条用例`} icon={<Target className="h-5 w-5" />} accent="brand" />
        <StatCard label="已有执行证据" value={`${executed} / ${rows.length}`} sublabel="关联用例至少有一条执行记录" icon={<PlayCircle className="h-5 w-5" />} accent="info" />
        <StatCard label="存在失败或阻塞" value={withFailures} sublabel="需要继续定位或回归的需求" icon={<ShieldAlert className="h-5 w-5" />} accent="coral" />
        <StatCard label="关联活跃缺陷" value={withActiveDefects} sublabel={`${rows.reduce((sum, row) => sum + row.activeDefects.length, 0)} 项未关闭缺陷`} icon={<Bug className="h-5 w-5" />} accent="amber" />
      </div>

      <div className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索需求编号、标题或模块…" className="pl-9" aria-label="搜索追溯矩阵" />
        </div>
        <div className="flex items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-canvas/55 px-3 py-2 text-xs font-medium">
            <input type="checkbox" className="h-3.5 w-3.5 accent-[#0d6b60]" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} />
            只看存在缺口的需求
          </label>
          <Badge tone="neutral">{filtered.length} 项</Badge>
        </div>
      </div>

      <div className="table-shell overflow-x-auto">
        <table className="table-base min-w-[1120px]">
          <thead>
            <tr>
              <th className="w-[110px]">需求</th>
              <th>需求与验收范围</th>
              <th className="w-[130px]">需求 → 用例</th>
              <th className="w-[170px]">用例 → 最新执行</th>
              <th className="w-[160px]">执行 → 缺陷</th>
              <th className="w-[150px]">追溯状态</th>
              <th className="w-[48px]" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => {
              const latest = row.latestExecutions;
              const hasGap = row.gaps.length > 0;
              return (
                <tr key={row.requirement.id} className="cursor-pointer" onClick={() => setSelectedId(row.requirement.id)}>
                  <td><span className="font-mono text-[10px] font-bold text-brand">{row.requirement.code}</span></td>
                  <td>
                    <p className="max-w-[300px] truncate text-xs font-semibold">{row.requirement.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="neutral">{row.requirement.module}</Badge>
                      <PriorityBadge value={row.requirement.priority} />
                      <RiskBadge value={row.requirement.risk} />
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="grid h-5 w-5 place-items-center rounded-md bg-brand-soft text-[9px] font-bold text-brand">1</span>
                      <ArrowRight className="h-3 w-3 text-muted/50" />
                      <span className={cn("rounded-lg px-2 py-1 font-mono text-[10px] font-bold", row.cases.length ? "bg-info-soft text-info" : "bg-danger-soft text-danger")}>{row.cases.length} 条用例</span>
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      {latest.length ? (
                        <>
                          {row.passed > 0 ? <Badge tone="success"><Check className="h-2.5 w-2.5" />{row.passed}</Badge> : null}
                          {row.failed > 0 ? <Badge tone="danger"><XCircle className="h-2.5 w-2.5" />{row.failed}</Badge> : null}
                          {row.blocked > 0 ? <Badge tone="amber">{row.blocked} 阻塞</Badge> : null}
                          {latest.some((item) => item.status === "todo") ? <Badge tone="neutral">待执行</Badge> : null}
                        </>
                      ) : <span className="text-[10px] text-muted">暂无执行</span>}
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      {row.defects.length ? <Badge tone={row.activeDefects.length ? "coral" : "success"}>{row.activeDefects.length} 活跃 / {row.defects.length} 总数</Badge> : <span className="text-[10px] text-muted">无关联缺陷</span>}
                    </div>
                  </td>
                  <td>
                    {hasGap ? (
                      <div className="flex max-w-[140px] flex-wrap gap-1">
                        {row.gaps.slice(0, 3).map((gap) => <Badge key={gap} tone={gap === "有活跃缺陷" || gap === "有失败" ? "coral" : "amber"}>{gap}</Badge>)}
                      </div>
                    ) : (
                      <Badge tone="success"><CheckCircle2 className="h-3 w-3" />链路完整</Badge>
                    )}
                  </td>
                  <td><ChevronRight className="h-4 w-4 text-muted" /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 ? <EmptyState icon={<Network className="h-5 w-5" />} title="没有符合条件的需求" description="调整搜索关键词或取消“只看缺口”筛选。" /> : null}
      </div>

      <Modal
        open={Boolean(selectedRow)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selectedRow ? `${selectedRow.requirement.code} · ${selectedRow.requirement.title}` : "追溯详情"}
        description={selectedRow ? `${selectedRow.requirement.module} · 需求负责人 ${memberMap.get(selectedRow.requirement.ownerId)?.name ?? "演示成员"}` : undefined}
        width="max-w-5xl"
      >
        {selectedRow ? (
          <div className="space-y-5">
            <div className="grid gap-2 lg:grid-cols-[1fr_28px_1fr_28px_1fr_28px_1fr_28px_1fr] lg:items-center">
              {[
                { label: "需求", value: selectedRow.requirement.code, meta: selectedRow.requirement.status, icon: FileText, tone: "bg-brand-soft text-brand", href: "/workspace/requirements" },
                { label: "用例", value: `${selectedRow.cases.length} 条`, meta: selectedRow.cases.length ? "已建立关联" : "覆盖缺口", icon: ListChecks, tone: "bg-info-soft text-info", href: "/workspace/cases" },
                { label: "执行", value: `${selectedRow.latestExecutions.length} 条`, meta: `${selectedRow.passed} 通过 · ${selectedRow.failed} 失败`, icon: PlayCircle, tone: "bg-amber-soft text-amber", href: "/workspace/execution" },
                { label: "缺陷", value: `${selectedRow.defects.length} 项`, meta: `${selectedRow.activeDefects.length} 项活跃`, icon: Bug, tone: "bg-coral-soft text-coral", href: "/workspace/defects" },
                { label: "发布", value: selectedRow.requirement.versionId ? activeVersion.code : "—", meta: "关联当前版本评审", icon: CheckCircle2, tone: "bg-[#e8f5ef] text-[#17694b]", href: "/workspace/release" }
              ].map((node, index) => {
                const Icon = node.icon;
                return (
                  <div key={node.label} className="contents">
                    <Link href={node.href} onClick={() => setSelectedId(null)} className="group rounded-2xl border border-line/80 bg-canvas/55 p-3 text-center transition hover:border-brand/30 hover:bg-white">
                      <span className={cn("mx-auto grid h-9 w-9 place-items-center rounded-xl", node.tone)}><Icon className="h-4 w-4" /></span>
                      <p className="mt-2 text-xs font-semibold group-hover:text-brand-dark">{node.label}</p>
                      <p className="mt-1 font-mono text-[10px] font-bold text-ink">{node.value}</p>
                      <p className="mt-1 truncate text-[9px] text-muted">{node.meta}</p>
                    </Link>
                    {index < 4 ? (
                      <div className="hidden items-center justify-center lg:flex">
                        <span className="h-1.5 w-1.5 rounded-full bg-brand/60" />
                        <span className="h-px flex-1 bg-brand/20" />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
              <div className="space-y-5">
                <div>
                  <p className="eyebrow">LINKED CASES / 关联用例</p>
                  <div className="mt-3 space-y-2">
                    {selectedRow.cases.length ? selectedRow.cases.map((item) => {
                      const latest = selectedRow.latestExecutions.find((execution) => execution.caseId === item.id);
                      return (
                        <Link key={item.id} href="/workspace/cases" onClick={() => setSelectedId(null)} className="flex items-start gap-3 rounded-xl border border-line/75 bg-white p-3 transition hover:border-brand/25">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-info-soft text-info"><ListChecks className="h-4 w-4" /></span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[9px] font-bold text-info">{item.code} · v{item.version}</span>
                              <PriorityBadge value={item.priority} />
                            </div>
                            <p className="mt-1 text-xs font-semibold leading-5">{item.title}</p>
                          </div>
                          {latest ? <ExecutionStatusBadge value={latest.status} /> : <Badge tone="neutral">未执行</Badge>}
                        </Link>
                      );
                    }) : <div className="rounded-xl border border-dashed border-danger/30 bg-danger-soft/40 py-5 text-center text-xs text-danger">覆盖缺口：该需求尚未关联任何用例</div>}
                  </div>
                </div>
                <div>
                  <p className="eyebrow">ACCEPTANCE CRITERIA / 验收标准</p>
                  <div className="mt-3 space-y-2">
                    {selectedRow.requirement.acceptanceCriteria.map((criteria, index) => (
                      <div key={index} className="flex items-start gap-2.5 rounded-xl bg-canvas/60 px-3 py-2.5 text-xs leading-5">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-brand-soft font-mono text-[9px] font-bold text-brand">{index + 1}</span>
                        {criteria}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="space-y-5">
                <div>
                  <div className="flex items-center justify-between">
                    <p className="eyebrow">LATEST EXECUTIONS / 最新执行</p>
                    <Link href="/workspace/execution" onClick={() => setSelectedId(null)} className="text-[10px] font-semibold text-brand hover:underline">进入执行台</Link>
                  </div>
                  <div className="mt-3 space-y-2">
                    {selectedRow.latestExecutions.length ? selectedRow.latestExecutions.slice(0, 4).map((execution) => (
                      <Link key={execution.id} href={`/workspace/execution?task=${execution.id}`} onClick={() => setSelectedId(null)} className="flex items-center gap-3 rounded-xl border border-line/75 bg-white p-3 transition hover:border-brand/25">
                        <span className="font-mono text-[9px] font-bold text-brand">{execution.snapshot.caseCode}</span>
                        <span className="min-w-0 flex-1 truncate text-[11px] font-medium">{execution.build}</span>
                        <ExecutionStatusBadge value={execution.status} />
                      </Link>
                    )) : <div className="rounded-xl border border-dashed border-line py-5 text-center text-xs text-muted">尚无用例执行记录</div>}
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <p className="eyebrow">RELATED DEFECTS / 关联缺陷</p>
                    <Link href="/workspace/defects" onClick={() => setSelectedId(null)} className="text-[10px] font-semibold text-brand hover:underline">查看全部</Link>
                  </div>
                  <div className="mt-3 space-y-2">
                    {selectedRow.defects.length ? selectedRow.defects.map((defect) => (
                      <Link key={defect.id} href={`/workspace/defects/${defect.id}`} onClick={() => setSelectedId(null)} className="block rounded-xl border border-line/75 bg-white p-3 transition hover:border-coral/30">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[9px] font-bold text-coral">{defect.code}</span>
                          <div className="flex gap-1.5"><SeverityBadge value={defect.severity} /><DefectStatusBadge value={defect.status} /></div>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[11px] font-semibold leading-5">{defect.title}</p>
                      </Link>
                    )) : <div className="rounded-xl border border-dashed border-line py-5 text-center text-xs text-muted">没有与该需求关联的缺陷</div>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
