"use client";

import Link from "next/link";
import {
  ArchiveRestore,
  CheckCircle2,
  Clock3,
  Database,
  Download,
  FileJson,
  HardDrive,
  Info,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  Upload,
  UserRound,
  FolderKanban
} from "lucide-react";
import { useRef, useState } from "react";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import { PageHeader, StatCard } from "@/components/ui/data-display";
import { Badge, Button, Modal } from "@/components/ui/primitives";
import { cn, formatDateTime, relativeTime } from "@/lib/utils";

export function DataManagementModule() {
  const { snapshot, loading, runAction, pendingAction, importBackup } = useWorkspace();
  const [resetOpen, setResetOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (loading || !snapshot) return <WorkspaceLoading />;

  const expiresIn = Math.max(
    0,
    Math.ceil((new Date(snapshot.workspace.expiresAt).getTime() - Date.now()) / 86_400_000)
  );
  const tables = [
    { label: "需求", value: snapshot.requirements.length, detail: `${snapshot.requirements.filter((r) => !r.archived).length} 条有效` },
    { label: "测试用例", value: snapshot.cases.length, detail: `${snapshot.cases.filter((c) => c.reviewStatus === "active").length} 条已生效` },
    { label: "测试计划", value: snapshot.plans.length, detail: `${snapshot.plans.filter((p) => p.status === "active").length} 个进行中` },
    { label: "执行记录", value: snapshot.executions.length, detail: `${snapshot.executions.filter((e) => e.status !== "todo").length} 条已有结论` },
    { label: "缺陷记录", value: snapshot.defects.length, detail: `${snapshot.defects.filter((d) => d.status === "closed").length} 项已关闭` },
    { label: "讨论与时间线", value: snapshot.comments.length + snapshot.auditLogs.length, detail: `${snapshot.comments.length} 条评论 · ${snapshot.auditLogs.length} 条操作记录` }
  ];

  const chooseImportFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".json") && file.type !== "application/json") {
      window.alert("请选择 QAFlow 导出的 JSON 备份文件。");
      return;
    }
    setImportFile(file);
    setImportOpen(true);
  };

  const confirmImport = async () => {
    if (!importFile) return;
    const result = await importBackup(importFile);
    if (result.ok) {
      setImportOpen(false);
      setImportFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const confirmReset = async () => {
    const result = await runAction("workspace.reset", {});
    if (result.ok) setResetOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="SANDBOX OPERATIONS"
        title="数据管理"
        description="每位访客拥有一个相互隔离的匿名演示空间。你可以随时导出备份、导入恢复，或把全部数据重置到初始演示状态。"
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => chooseImportFile(e.target.files?.[0])}
            />
            <Button variant="secondary" onClick={() => fileInputRef.current?.click()}><Upload className="h-4 w-4" />导入 JSON 备份</Button>
            <Link href="/api/export" target="_blank"><Button><Download className="h-4 w-4" />导出当前空间</Button></Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="当前演示空间" value={`#${snapshot.workspace.id.slice(0, 8)}`} sublabel="随机匿名标识，不关联个人身份" icon={<FolderKanban className="h-5 w-5" />} accent="ink" />
        <StatCard label="空间有效期" value={`${expiresIn} 天`} sublabel={`到期时间 ${formatDateTime(snapshot.workspace.expiresAt)}`} icon={<Clock3 className="h-5 w-5" />} accent="info" />
        <StatCard label="数据库记录" value={tables.reduce((sum, table) => sum + table.value, 0)} sublabel="需求、用例、执行、缺陷、讨论与日志" icon={<Database className="h-5 w-5" />} accent="brand" />
        <StatCard label="最近修改" value={relativeTime(snapshot.workspace.updatedAt)} sublabel="刷新页面后修改仍会保留" icon={<CheckCircle2 className="h-5 w-5" />} accent="amber" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
        <section className="surface-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">WORKSPACE CONTENTS</p>
              <h2 className="mt-1.5 text-lg font-semibold">当前空间数据概览</h2>
            </div>
            <HardDrive className="h-5 w-5 text-brand" />
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {tables.map((table) => (
              <div key={table.label} className="rounded-2xl border border-line/80 bg-canvas/50 p-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-muted">{table.label}</p>
                    <p className="mt-1 text-2xl font-semibold tracking-[-0.04em]">{table.value}</p>
                  </div>
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-surface text-brand shadow-sm"><Database className="h-4 w-4" /></span>
                </div>
                <p className="mt-2 text-[10px] text-muted">{table.detail}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-info/15 bg-info-soft/65 p-4">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
            <p className="text-[11px] leading-5 text-[#365f8e]">
              数据保存在服务端项目目录中的 SQLite 文件内，并通过 HttpOnly 匿名 Cookie 区分访客。它不会写入浏览器 localStorage 作为业务数据库；只有界面偏好（当前版本与体验视角）保存在浏览器。
            </p>
          </div>
        </section>

        <div className="space-y-5">
          <section className="surface-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">BACKUP & RESTORE</p>
                <h2 className="mt-1.5 text-lg font-semibold">备份与恢复</h2>
              </div>
              <FileJson className="h-5 w-5 text-info" />
            </div>
            <p className="mt-3 text-xs leading-6 text-muted">
              导出的 JSON 包含当前空间内的项目、版本、需求、用例、计划、执行快照、缺陷、评论和发布评审。导入时会先校验格式，并为所有对象重新生成内部标识，避免影响其他访客。
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Link href="/api/export" target="_blank">
                <Button className="w-full"><Download className="h-4 w-4" />下载 JSON 备份</Button>
              </Link>
              <Button variant="secondary" className="w-full" onClick={() => fileInputRef.current?.click()}><Upload className="h-4 w-4" />选择备份文件</Button>
            </div>
            <div className="mt-4 rounded-xl bg-canvas/65 px-3 py-2.5 text-[10px] leading-4 text-muted">
              导出接口：<code className="font-mono text-ink">/api/export</code> · 备份格式：<code className="font-mono text-ink">qaflow-backup-v1</code> · 最大导入大小 5MB
            </div>
          </section>

          <section className="surface-card border-danger/20 overflow-hidden">
            <div className="bg-danger-soft/55 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-danger text-white"><RotateCcw className="h-5 w-5" /></span>
                <div>
                  <p className="eyebrow !text-danger">RESET SANDBOX</p>
                  <h2 className="mt-1 text-lg font-semibold text-[#6e3131]">恢复初始演示数据</h2>
                  <p className="mt-1.5 text-xs leading-5 text-[#8d5050]">这会清除你当前空间内所有新增与修改，并重新载入“云栈商城”初始演示项目。其他访客不受影响。</p>
                </div>
              </div>
              <Button variant="danger" className="mt-5" onClick={() => setResetOpen(true)}><ArchiveRestore className="h-4 w-4" />重置当前演示空间</Button>
            </div>
          </section>

          <section className="surface-card p-5">
            <p className="eyebrow">PRIVACY & SAFETY</p>
            <div className="mt-4 space-y-3 text-[11px] leading-5 text-muted">
              <div className="flex items-start gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />无需登录，不保存姓名、邮箱、手机号等真实身份信息。</div>
              <div className="flex items-start gap-2.5"><UserRound className="mt-0.5 h-4 w-4 shrink-0 text-brand" />体验视角只影响推荐入口，不是账号权限或安全隔离。</div>
              <div className="flex items-start gap-2.5"><RefreshCcw className="mt-0.5 h-4 w-4 shrink-0 text-brand" />匿名空间超过有效期后会在后续健康检查或访问时被清理。</div>
            </div>
          </section>
        </div>
      </div>

      <Modal
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="确认重置当前演示空间？"
        description="当前空间的需求、用例、计划、执行记录、缺陷和评审都会恢复初始演示数据，操作不可撤销。"
        width="max-w-lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>取消</Button>
            <Button variant="danger" onClick={() => void confirmReset()} disabled={Boolean(pendingAction)}>
              <RotateCcw className="h-4 w-4" />{Boolean(pendingAction) ? "正在重置…" : "确认重置"}
            </Button>
          </>
        }
      >
        <div className="rounded-2xl border border-danger/15 bg-danger-soft/45 p-4 text-sm leading-6 text-[#7d4141]">
          只有当前匿名演示空间会被重置。你在其他页面中的真实代码、文档和其他访客的数据不会受到影响。
        </div>
      </Modal>

      <Modal
        open={importOpen}
        onOpenChange={setImportOpen}
        title="导入 JSON 备份？"
        description="导入会用备份内容替换当前演示空间中的业务数据，操作不可撤销。"
        width="max-w-lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setImportOpen(false)}>取消</Button>
            <Button onClick={() => void confirmImport()} disabled={Boolean(pendingAction)}>
              <Upload className="h-4 w-4" />{Boolean(pendingAction) ? "正在导入…" : "确认导入"}
            </Button>
          </>
        }
      >
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-canvas/60 p-4">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-info-soft text-info"><FileJson className="h-5 w-5" /></span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{importFile?.name ?? "未选择文件"}</p>
            <p className="mt-0.5 text-[11px] text-muted">{importFile ? `${(importFile.size / 1024).toFixed(1)} KB · 等待校验与导入` : ""}</p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
