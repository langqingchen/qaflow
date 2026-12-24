import { NextResponse } from "next/server";
import { ensureDatabase } from "@/db/client";
import { cleanupExpiredWorkspaces } from "@/lib/workspace-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabase();
    const cleaned = await cleanupExpiredWorkspaces();
    return NextResponse.json({
      ok: true,
      service: "QAFlow",
      storage: process.env.DATABASE_URL ? "remote-libsql" : "local-sqlite",
      cleanedExpiredWorkspaces: cleaned,
      time: new Date().toISOString()
    });
  } catch (error) {
    console.error("[QAFlow health]", error);
    return NextResponse.json({ ok: false, error: "服务不可用" }, { status: 500 });
  }
}
