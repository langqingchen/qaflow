import { NextResponse } from "next/server";
import { handleActionRequest } from "@/lib/actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { action?: unknown; payload?: unknown };
    if (typeof body.action !== "string" || !body.action) {
      return NextResponse.json({ ok: false, error: "缺少 action" }, { status: 400 });
    }
    const result = await handleActionRequest(body.action, body.payload);
    return NextResponse.json(result, {
      status: result.ok ? 200 : 400,
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    console.error("[QAFlow actions route]", error);
    return NextResponse.json(
      { ok: false, error: "请求格式不正确，请刷新页面后重试" },
      { status: 400 }
    );
  }
}
