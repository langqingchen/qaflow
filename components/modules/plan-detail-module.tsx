"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Archive,
  Bug,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock3,
  PlayCircle,
  Server,
  UserRound,
  Users
} from "lucide-react";
import { useMemo } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import {
  Avatar,
  ExecutionStatusBadge,
  PageHeader,
  PlanStatusBadge,
  PriorityBadge,
  StatCard
} from "@/components/ui/data-display";
import { Badge, Button, EmptyState, Progress, Select } from "@/components/ui/primitives";
import type { ExecutionStatus } from "@/lib/types";
import { cn, formatDate, formatDateTime } from "@/lib/utils";

export function PlanDetailModule({ planId }: { planId: string }) {
  const { snapshot, loading, runAction, pendingAction } = useWorkspace();

  const plan = snapshot?.plans.find((item) => item.id === planId) ?? null;
  const executions = useMemo(
    () =>
      snapshot?.executions
        .filter((execution) => execution.planId === planId)
        .slice()
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)) ?? [],
    [snapshot, planId]
  );
  const memberMap = useMemo(
    () => new Map(snapshot?.members.map((member) => [member.id, member]) ?? []),
    [snapshot]
  );
  const caseMap = useMemo(
    () => new Map(snapshot?.cases.map((item) => [item.id, item]) ?? []),
    [snapshot]
  );

  if (loading || !snapshot) return <WorkspaceLoading />;
  if (!plan) {
    return (
      <div className="surface-card">
        <EmptyState icon={<AlertTriangle className="h-5 w-5" />} title="没有找到这个测试计划" description="它可能已被归档，或链接中的编号不正确。" action={<Link href="/workspace/plans"><Button>返回计划列表</Button></Link>} />
      </div>
    );
  }

  const version = snapshot.versions.find((item) => item.id === plan.versionId);
  const owner = memberMap.get(plan.ownerId);
  const testerOptions = snapshot.members.filter((member) => member.role === "tester");
  const passed = executions.filter((item) => item.status === "passed").length;
  const failed = executions.filter((item) => item.status === "failed").length;
  const blocked = executions.filter((item) => item.status === "blocked").length;
  const skipped = executions.filter((item) => item.status === "skipped").length;
  const todo = executions.filter((item) => item.status === "todo").length;
  const done = executions.length - todo;
  const progress = executions.length ? (done / executions.length) * 100 : 0;
  const passDenominator = passed + failed + blocked;
  const passRate = passDenominator ? (passed / passDenominator) * 100 : 0;
  const assignees = Array.from(new Set(executions.map((item) => item.assigneeId)));

  const reassign = async (executionId: string, assigneeId: string) => {
    await runAction("execution.reassign", { id: executionId, assigneeId });
  };

  const archivePlan = async () => {
    if (!window.confirm(`确定归档计划 ${plan.code} 吗？执行记录仍会作为历史证据保留。`)) return;
    await runAction("plan.archive", { id: plan.id });
  };

  return (
    <div className="space-y-6">
      <Link href="/workspace/plans" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-brand">
        <ArrowLeft className="h-3.5 w-3.5" />返回测试计划
      </Link>

      <PageHeader
        eyebrow={`${plan.code} / PLAN DETAIL`}
        title={plan.title}
        description={plan.description || "该计划暂未填写范围说明。"}
        actions={
          <>
            {plan.status === "active" ? (
              <Button variant="secondary" onClick={() => void runAction("plan.status", { id: plan.id, status: "completed" })} disabled={Boolean(pendingAction)}>
                <CheckCircle2 className="h-4 w-4" />标记计划完成
              </Button>
            ) : null}
            <Link href="/workspace/execution"><Button><PlayCircle className="h-4 w-4" />进入执行工作台</Button></Link>
            <Button variant="ghost" size="icon" aria-label="归档计划" title="归档计划" onClick={() => void archivePlan()}><Archive className="h-4 w-4" /></Button>
          </>
        }
      />

      <div className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <PlanStatusBadge value={plan.status} />
          <Badge tone={plan.type === "regression" ? "violet" : "info"}>{plan.type === "regression" ? "回归测试" : "标准测试"}</Badge>
          <Badge tone="neutral">{version?.code} · {version?.name.replace(/^v[\d.]+\s*/, "")}</Badge>
          <Badge tone="neutral">{plan.environment}</Badge>
          <Badge tone="neutral">构建 {plan.build}</Badge>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-3 rounded-xl border border-line/80 bg-canvas/55 p-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand"><UserRound className="h-4 w-4" /></span>
            <div><p className="text-[10px] text-muted">计划负责人</p><p className="mt-0.5 text-xs font-semibold">{owner?.name ?? "—"}</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-line/80 bg-canvas/55 p-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-info-soft text-info"><CalendarClock className="h-4 w-4" /></span>
            <div><p className="text-[10px] text-muted">计划周期</p><p className="mt-0.5 text-xs font-semibold">{formatDate(plan.startDate)} – {formatDate(plan.dueDate)}</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-line/80 bg-canvas/55 p-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-coral-soft text-coral"><Users className="h-4 w-4" /></span>
            <div><p className="text-[10px] text-muted">执行成员</p><p className="mt-0.5 text-xs font-semibold">{assignees.length} 人 · {executions.length} 项任务</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-line/80 bg-canvas/55 p-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-soft text-amber"><Server className="h-4 w-4" /></span>
            <div><p className="text-[10px] text-muted">执行环境</p><p className="mt-0.5 text-xs font-semibold">{plan.build} / {plan.environment}</p></div>
          </div>
        </div>
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-muted">整体完成度</span>
            <span className="font-mono font-bold">{done} / {executions.length} · {progress.toFixed(1)}%</span>
          </div>
          <Progress value={progress} className="h-2.5" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="通过" value={passed} sublabel="已得到可复现的通过证据" icon={<CheckCircle2 className="h-5 w-5" />} accent="brand" />
        <StatCard label="失败 / 阻塞" value={failed + blocked} sublabel={`${failed} 失败 · ${blocked} 阻塞`} icon={<AlertTriangle className="h-5 w-5" />} accent="coral" />
        <StatCard label="待执行" value={todo} sublabel="进入工作台后可以继续执行" icon={<Clock3 className="h-5 w-5" />} accent="info" />
        <StatCard label="执行通过率" value={`${passRate.toFixed(1)}%`} sublabel={`${skipped} 项跳过，不计入通过率分母`} icon={<PlayCircle className="h-5 w-5" />} accent="amber" />
      </div>

      <div className="table-shell overflow-x-auto">
        <table className="table-base min-w-[1050px]">
          <thead>
            <tr>
              <th className="w-[92px]">用例</th>
              <th>快照标题</th>
              <th className="w-[86px]">优先级</th>
              <th className="w-[108px]">执行状态</th>
              <th className="w-[110px]">快照版本</th>
              <th className="w-[165px]">执行人</th>
              <th className="w-[145px]">执行时间</th>
              <th className="w-[130px]">关联缺陷</th>
              <th className="w-[110px]" />
            </tr>
          </thead>
          <tbody>
            {executions.map((execution) => {
              const member = memberMap.get(execution.assigneeId);
              const currentCase = caseMap.get(execution.caseId);
              const linkedDefect = snapshot.defects.find((defect) => defect.executionId === execution.id);
              return (
                <tr key={execution.id}>
                  <td><span className="font-mono text-[10px] font-bold text-brand">{execution.snapshot.caseCode}</span></td>
                  <td>
                    <p className="max-w-[360px] truncate text-xs font-semibold">{execution.snapshot.title}</p>
                    <p className="mt-1 text-[10px] text-muted">{execution.snapshot.module} · {execution.snapshot.steps.length} 步</p>
                  </td>
                  <td><PriorityBadge value={execution.snapshot.priority} /></td>
                  <td><ExecutionStatusBadge value={execution.status} /></td>
                  <td>
                    <span className="rounded-lg bg-canvas px-2 py-1 font-mono text-[9px] font-semibold text-muted">快照 v{execution.snapshot.caseVersion}</span>
                    {currentCase && currentCase.version !== execution.snapshot.caseVersion ? (
                      <span className="mt-1 block text-[9px] text-amber">当前用例已升 v{currentCase.version}</span>
                    ) : null}
                  </td>
                  <td>
                    {plan.status === "active" && execution.status === "todo" ? (
                      <Select value={execution.assigneeId} onChange={(e) => void reassign(execution.id, e.target.value)} className="h-8 text-xs" aria-label="重新分配执行人">
                        {testerOptions.map((memberOption) => <option key={memberOption.id} value={memberOption.id}>{memberOption.name}</option>)}
                      </Select>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Avatar initials={member?.initials ?? "测"} name={member?.name} color={member?.color} size="sm" />
                        <span className="text-xs">{member?.name ?? "演示成员"}</span>
                      </div>
                    )}
                  </td>
                  <td className="text-[11px] text-muted">{execution.executedAt ? formatDateTime(execution.executedAt) : "尚未执行"}</td>
                  <td>
                    {linkedDefect ? (
                      <Link href={`/workspace/defects/${linkedDefect.id}`} className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-coral hover:underline"><Bug className="h-3 w-3" />{linkedDefect.code}</Link>
                    ) : <span className="text-[10px] text-muted/60">—</span>}
                  </td>
                  <td>
                    {execution.status === "todo" && plan.status === "active" ? (
                      <Link href={`/workspace/execution?task=${execution.id}`}><Button size="xs">去执行<ChevronRight className="h-3 w-3" /></Button></Link>
                    ) : execution.status === "failed" && linkedDefect ? (
                      <Link href={`/workspace/defects/${linkedDefect.id}`}><Button variant="secondary" size="xs">查看缺陷</Button></Link>
                    ) : (
                      <Link href={`/workspace/execution?task=${execution.id}`}><Button variant="ghost" size="xs">查看记录</Button></Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
