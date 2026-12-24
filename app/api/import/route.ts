import { NextResponse } from "next/server";
import { importBackupIntoWorkspace } from "@/lib/transfer";
import { ensureVisitorWorkspace, getOrCreateVisitorId, loadWorkspaceSnapshot } from "@/lib/workspace-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: "备份文件不能超过 5MB" }, { status: 413 });
    }
    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: "备份文件不能超过 5MB" }, { status: 413 });
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return NextResponse.json({ ok: false, error: "不是有效的 JSON 文件" }, { status: 400 });
    }
    const { visitorId } = await getOrCreateVisitorId();
    await ensureVisitorWorkspace(visitorId);
    await importBackupIntoWorkspace(visitorId, parsed);
    const snapshot = await loadWorkspaceSnapshot(visitorId);
    return NextResponse.json({ ok: true, message: "备份已导入当前演示空间", snapshot });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "导入失败" },
      { status: 400 }
    );
  }
}
