import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAuditLog, requireApiAdmin } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/security";
import type { UserProfile } from "@/types/database";

const UuidSchema = z.string().uuid();

export async function POST(
  _request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const auth = await requireApiAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { adminClient, user, adminEmail } = auth;

  const rate = checkRateLimit(`admin:${user.id}:reset-quota`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", retryAfterSec: rate.retryAfterSec },
      { status: 429 }
    );
  }

  const { userId } = await context.params;
  if (!UuidSchema.safeParse(userId).success) {
    return NextResponse.json(
      { ok: false, code: "INVALID_USER_ID" },
      { status: 400 }
    );
  }

  const { data: target, error: readErr } = await adminClient
    .from("user_profiles")
    .select("user_id, email, daily_scan_count, last_scan_date")
    .eq("user_id", userId)
    .maybeSingle<
      Pick<
        UserProfile,
        "user_id" | "email" | "daily_scan_count" | "last_scan_date"
      >
    >();

  if (readErr || !target) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  const { error: updateErr } = await adminClient
    .from("user_profiles")
    .update({ daily_scan_count: 0 })
    .eq("user_id", userId);

  if (updateErr) {
    console.error("[admin/users/reset-quota] POST failed:", updateErr);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  await recordAdminAuditLog(adminClient, {
    adminUserId: user.id,
    adminEmail,
    action: "quota_reset",
    targetUserId: target.user_id,
    targetEmail: target.email,
    details: {
      previousCount: target.daily_scan_count,
      lastScanDate: target.last_scan_date,
    },
  });

  return NextResponse.json({
    ok: true,
    userId: target.user_id,
    daily_scan_count: 0,
  });
}
