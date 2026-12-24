"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { AlertCircle, CheckCircle2, Info, LoaderCircle, X } from "lucide-react";
import type { RoleView, Version, WorkspaceSnapshot } from "@/lib/types";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ActionOutcome {
  ok: boolean;
  message: string;
}

interface WorkspaceContextValue {
  snapshot: WorkspaceSnapshot | null;
  loading: boolean;
  bootError: string | null;
  pendingAction: string | null;
  roleView: RoleView;
  setRoleView: (role: RoleView) => void;
  activeVersionId: string;
  setActiveVersionId: (id: string) => void;
  activeVersion: Version | null;
  refresh: () => Promise<void>;
  runAction: (action: string, payload?: unknown, options?: { silent?: boolean }) => Promise<ActionOutcome>;
  importBackup: (file: File) => Promise<ActionOutcome>;
  notify: (message: string, tone?: ToastTone) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const ROLE_STORAGE_KEY = "qaflow:role-view";
const VERSION_STORAGE_KEY = "qaflow:active-version";

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [roleView, setRoleViewState] = useState<RoleView>("lead");
  const [activeVersionId, setActiveVersionIdState] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);

  const notify = useCallback((message: string, tone: ToastTone = "info") => {
    const id = ++toastCounter.current;
    setToasts((current) => [...current.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setBootError(null);
      const response = await fetch("/api/workspace", { cache: "no-store" });
      const data = (await response.json()) as
        | { ok: true; snapshot: WorkspaceSnapshot }
        | { ok: false; error: string };
      if (!response.ok || !data.ok) {
        throw new Error("error" in data ? data.error : "演示空间加载失败");
      }
      setSnapshot(data.snapshot);
      setActiveVersionIdState((current) => {
        const valid = data.snapshot.versions.some((version) => version.id === current);
        if (valid) return current;
        const stored = window.localStorage.getItem(VERSION_STORAGE_KEY);
        return (
          data.snapshot.versions.find((version) => version.id === stored)?.id ??
          data.snapshot.project.currentVersionId
        );
      });
    } catch (error) {
      setBootError(error instanceof Error ? error.message : "演示空间加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const storedRole = window.localStorage.getItem(ROLE_STORAGE_KEY) as RoleView | null;
    if (storedRole && ["lead", "tester", "developer", "product"].includes(storedRole)) {
      setRoleViewState(storedRole);
    }
    void refresh();
  }, [refresh]);

  const setRoleView = useCallback((role: RoleView) => {
    setRoleViewState(role);
    window.localStorage.setItem(ROLE_STORAGE_KEY, role);
  }, []);

  const setActiveVersionId = useCallback((id: string) => {
    setActiveVersionIdState(id);
    window.localStorage.setItem(VERSION_STORAGE_KEY, id);
  }, []);

  const runAction = useCallback(
    async (action: string, payload: unknown = {}, options?: { silent?: boolean }): Promise<ActionOutcome> => {
      setPendingAction(action);
      try {
        const response = await fetch("/api/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, payload })
        });
        const data = (await response.json()) as
          | { ok: true; message: string; snapshot: WorkspaceSnapshot }
          | { ok: false; error: string };
        if (!response.ok || !data.ok) {
          const message = "error" in data ? data.error : "操作失败";
          notify(message, "error");
          return { ok: false, message };
        }
        setSnapshot(data.snapshot);
        if (!options?.silent) notify(data.message, "success");
        return { ok: true, message: data.message };
      } catch {
        const message = "网络连接异常，操作未完成";
        notify(message, "error");
        return { ok: false, message };
      } finally {
        setPendingAction(null);
      }
    },
    [notify]
  );

  const importBackup = useCallback(
    async (file: File): Promise<ActionOutcome> => {
      setPendingAction("workspace.import");
      try {
        const text = await file.text();
        const response = await fetch("/api/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: text
        });
        const data = (await response.json()) as
          | { ok: true; message: string; snapshot: WorkspaceSnapshot }
          | { ok: false; error: string };
        if (!response.ok || !data.ok) {
          const message = "error" in data ? data.error : "导入失败";
          notify(message, "error");
          return { ok: false, message };
        }
        setSnapshot(data.snapshot);
        notify(data.message, "success");
        return { ok: true, message: data.message };
      } catch {
        const message = "无法读取或上传该备份文件";
        notify(message, "error");
        return { ok: false, message };
      } finally {
        setPendingAction(null);
      }
    },
    [notify]
  );

  const activeVersion = useMemo(
    () =>
      snapshot?.versions.find((version) => version.id === activeVersionId) ??
      snapshot?.versions.find((version) => version.id === snapshot.project.currentVersionId) ??
      null,
    [activeVersionId, snapshot]
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      snapshot,
      loading,
      bootError,
      pendingAction,
      roleView,
      setRoleView,
      activeVersionId,
      setActiveVersionId,
      activeVersion,
      refresh,
      runAction,
      importBackup,
      notify
    }),
    [
      snapshot,
      loading,
      bootError,
      pendingAction,
      roleView,
      setRoleView,
      activeVersionId,
      setActiveVersionId,
      activeVersion,
      refresh,
      runAction,
      importBackup,
      notify
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "pointer-events-auto flex animate-fade-up items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lift backdrop-blur-xl",
              toast.tone === "success" && "border-brand/25 bg-[#f1faf7]/95 text-brand-dark",
              toast.tone === "error" && "border-danger/25 bg-[#fff6f5]/95 text-[#8d3232]",
              toast.tone === "info" && "border-line bg-surface/95 text-ink"
            )}
          >
            {toast.tone === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : toast.tone === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span className="min-w-0 flex-1 leading-5">{toast.message}</span>
            <button
              type="button"
              aria-label="关闭提示"
              className="rounded-md p-0.5 opacity-60 transition hover:bg-black/5 hover:opacity-100"
              onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace 必须在 WorkspaceProvider 内使用");
  }
  return context;
}

export function WorkspaceLoading({ label = "正在准备演示空间…" }: { label?: string }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-sm text-muted">
      <div className="relative grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand">
        <LoaderCircle className="h-6 w-6 animate-spin" />
      </div>
      <p>{label}</p>
    </div>
  );
}
