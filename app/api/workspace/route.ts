import { NextResponse } from "next/server";
import { getOrCreateWorkspaceSnapshot } from "@/lib/workspace-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { snapshot } = await getOrCreateWorkspaceSnapshot();
    return NextResponse.json(
      { ok: true, snapshot },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  } catch (error) {
    console.error("[QAFlow workspace bootstrap]", error);
    return NextResponse.json(
      { ok: false, error: "演示空间初始化失败，请刷新页面重试" },
      { status: 500 }
    );
  }
}
