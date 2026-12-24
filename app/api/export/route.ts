import { NextResponse } from "next/server";
import { buildBackupEnvelope } from "@/lib/transfer";
import { getOrCreateWorkspaceSnapshot } from "@/lib/workspace-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { snapshot } = await getOrCreateWorkspaceSnapshot();
    const envelope = buildBackupEnvelope(snapshot);
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(envelope, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="qaflow-backup-${date}.json"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    console.error("[QAFlow export]", error);
    return NextResponse.json({ ok: false, error: "导出失败" }, { status: 500 });
  }
}
