"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Bug,
  CalendarRange,
  ChartNoAxesCombined,
  ChevronDown,
  CircleUserRound,
  Database,
  FileText,
  Info,
  LayoutDashboard,
  ListChecks,
  Menu,
  Network,
  PlayCircle,
  RefreshCcw,
  Sparkles,
  X
} from "lucide-react";
import { BrandLogo, BrandMark } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/data-display";
import { Button } from "@/components/ui/primitives";
import { WorkspaceLoading, useWorkspace } from "@/components/providers/workspace-provider";
import { NAV_ITEMS, PRODUCT, ROLE_META } from "@/lib/config";
import { isActiveDefect } from "@/lib/metrics";
import type { RoleView } from "@/lib/types";
import { cn } from "@/lib/utils";

const iconMap: Record<string, typeof LayoutDashboard> = {
  LayoutDashboard,
  FileText,
  ListChecks,
  CalendarRange,
  PlayCircle,
  Bug,
  RefreshCcw,
  BadgeCheck,
  Network,
  ChartNoAxesCombined,
  Database
};

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { snapshot, activeVersion } = useWorkspace();
  const openDefects = snapshot?.defects.filter(
    (defect) => defect.versionId === activeVersion?.id && isActiveDefect(defect)
  ).length;
  const todoCount = snapshot?.executions.filter(
    (execution) =>
      execution.status === "todo" &&
      snapshot.plans.some((plan) => plan.id === execution.planId && plan.versionId === activeVersion?.id)
  ).length;
  const mainNav = NAV_ITEMS.slice(0, 9);
  const insightNav = NAV_ITEMS.slice(9);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center border-b border-white/10 px-5">
        <BrandLogo href="/" inverse />
      </div>
      <div className="mx-4 mt-4 rounded-2xl border border-white/10 bg-white/[0.055] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-white/45">当前演示项目</span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#63c8ab] shadow-[0_0_0_4px_rgba(99,200,171,.12)]" />
        </div>
        <p className="mt-1.5 text-sm font-semibold text-white">{snapshot?.project.name}</p>
        <p className="mt-1 truncate text-[11px] text-white/48">{activeVersion?.name ?? "加载中"}</p>
      </div>

      <nav className="no-scrollbar flex-1 overflow-y-auto px-3 py-4" aria-label="工作台导航">
        <p className="px-3 pb-2 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-white/35">测试主流程</p>
        <div className="space-y-0.5">
          {mainNav.map((item) => {
            const Icon = iconMap[item.icon] ?? LayoutDashboard;
            const active =
              item.href === "/workspace"
                ? pathname === "/workspace"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const badge =
              item.href === "/workspace/execution"
                ? todoCount
                : item.href === "/workspace/defects"
                  ? openDefects
                  : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "group flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-all",
                  active
                    ? "bg-white text-ink shadow-[0_5px_18px_rgba(0,0,0,.14)]"
                    : "text-white/65 hover:bg-white/[0.07] hover:text-white"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active ? "text-brand" : "text-white/45 group-hover:text-white/80")} />
                <span className="flex-1">{item.label}</span>
                {badge ? (
                  <span
                    className={cn(
                      "min-w-5 rounded-full px-1.5 text-center font-mono text-[9px] font-bold leading-5",
                      active ? "bg-brand-soft text-brand" : "bg-white/10 text-white/70"
                    )}
                  >
                    {badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
        <p className="mt-5 px-3 pb-2 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-white/35">洞察与空间</p>
        <div className="space-y-0.5">
          {insightNav.map((item) => {
            const Icon = iconMap[item.icon] ?? Database;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "group flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-all",
                  active
                    ? "bg-white text-ink shadow-[0_5px_18px_rgba(0,0,0,.14)]"
                    : "text-white/65 hover:bg-white/[0.07] hover:text-white"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active ? "text-brand" : "text-white/45 group-hover:text-white/80")} />
                <span className="flex-1">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="border-t border-white/10 p-4">
        <Link
          href="/about"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl px-2 py-2 text-xs text-white/55 transition hover:bg-white/[0.06] hover:text-white"
        >
          <Info className="h-4 w-4" />
          <span className="flex-1">关于这个作品</span>
        </Link>
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-white/[0.055] px-2.5 py-2">
          <BrandMark inverse className="h-7 w-7 rounded-lg" />
          <p className="text-[10px] leading-4 text-white/45">
            {PRODUCT.name} · 个人作品
            <br />
            公开在线演示
          </p>
        </div>
      </div>
    </div>
  );
}

function RoleDropdown() {
  const { roleView, setRoleView } = useWorkspace();
  const meta = ROLE_META[roleView];
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-left shadow-sm transition hover:border-ink/20"
          aria-label="切换体验视角"
        >
          <span className="grid h-6 w-6 place-items-center rounded-lg text-white" style={{ backgroundColor: meta.accent }}>
            <CircleUserRound className="h-3.5 w-3.5" />
          </span>
          <span className="hidden sm:block">
            <span className="block text-[9px] leading-none text-muted">体验视角</span>
            <span className="mt-0.5 block text-xs font-semibold leading-none text-ink">{meta.label}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[300px] rounded-2xl border border-line bg-surface p-2 shadow-lift"
        >
          <div className="px-2.5 pb-2 pt-1">
            <p className="text-xs font-semibold text-ink">切换体验视角</p>
            <p className="mt-1 text-[10px] leading-4 text-muted">仅改变推荐入口和待办重点，不代表真实权限控制。</p>
          </div>
          <DropdownMenu.RadioGroup
            value={roleView}
            onValueChange={(value) => setRoleView(value as RoleView)}
          >
            {(Object.keys(ROLE_META) as RoleView[]).map((role) => {
              const roleMeta = ROLE_META[role];
              return (
                <DropdownMenu.RadioItem
                  key={role}
                  value={role}
                  className="flex cursor-pointer items-start gap-3 rounded-xl px-2.5 py-2.5 outline-none transition data-[highlighted]:bg-canvas"
                >
                  <Avatar initials={roleMeta.short.slice(0, 1)} name={roleMeta.label} color={roleMeta.accent} size="sm" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink">{roleMeta.label}</p>
                    <p className="mt-0.5 text-[10px] leading-4 text-muted">{roleMeta.description}</p>
                  </div>
                  <DropdownMenu.ItemIndicator className="mt-1 h-2 w-2 rounded-full bg-brand" />
                </DropdownMenu.RadioItem>
              );
            })}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    snapshot,
    loading,
    bootError,
    activeVersionId,
    setActiveVersionId,
    refresh
  } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center">
            <BrandLogo />
          </div>
          <WorkspaceLoading />
        </div>
      </div>
    );
  }

  if (!snapshot || bootError) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas px-5">
        <div className="surface-card w-full max-w-md p-8 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-danger-soft text-danger">
            <Bug className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-semibold">演示空间暂时无法打开</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{bootError ?? "本地数据库尚未准备完成"}</p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="secondary" onClick={() => void refresh()}>重新加载</Button>
            <Link href="/"><Button>返回首页</Button></Link>
          </div>
        </div>
      </div>
    );
  }

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.href === "/workspace"
        ? pathname === "/workspace"
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    )?.label ?? "工作台";

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[246px] bg-[#132620] lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/45 backdrop-blur-sm"
            aria-label="关闭导航"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[278px] animate-fade-up bg-[#132620] shadow-2xl">
            <button
              type="button"
              aria-label="关闭导航"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-10 grid h-9 w-9 place-items-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-[246px]">
        <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-3 border-b border-line/80 bg-canvas/88 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink lg:hidden"
              aria-label="打开导航菜单"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 text-xs text-muted sm:flex">
              <span>{snapshot.project.name}</span>
              <span className="text-line">/</span>
              <span className="font-semibold text-ink">{currentNav}</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/15 bg-brand-soft/70 px-2.5 py-1 text-[10px] font-semibold text-brand-dark sm:hidden">
              <Sparkles className="h-3 w-3" /> 公开演示
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <label className="hidden items-center gap-2 xl:flex">
              <span className="text-[10px] font-medium text-muted">当前版本</span>
              <select
                value={activeVersionId}
                onChange={(event) => setActiveVersionId(event.target.value)}
                className="h-9 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink outline-none focus:border-brand"
                aria-label="切换当前版本"
              >
                {snapshot.versions.map((version) => (
                  <option key={version.id} value={version.id}>{version.code} · {version.name.replace(/^v[\d.]+\s*/, "")}</option>
                ))}
              </select>
            </label>
            <RoleDropdown />
            <Link href="/" className="hidden sm:block">
              <Button variant="ghost" size="icon" aria-label="返回首页" title="返回首页">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1580px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
