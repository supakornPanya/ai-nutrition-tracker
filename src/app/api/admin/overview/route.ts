import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/admin-auth";
import { getAdminOverviewData } from "@/lib/admin-data";
import { checkRateLimit } from "@/lib/security";

export async function GET() {
  const auth = await requireApiAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { adminClient, user } = auth;

  const limit = checkRateLimit(`admin:${user.id}:overview`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", retryAfterSec: limit.retryAfterSec },
      { status: 429 }
    );
  }

  try {
    const overview = await getAdminOverviewData(adminClient);
    return NextResponse.json({ ok: true, ...overview });
  } catch (err) {
    console.error("[admin/overview] GET failed:", err);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }
}
