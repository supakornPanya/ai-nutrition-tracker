import { NextResponse } from "next/server";
import { recordAdminAuditLog, requireApiAdmin } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/security";

export async function POST() {
  const auth = await requireApiAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { adminClient, user, adminEmail } = auth;

  const rate = checkRateLimit(`admin:${user.id}:cleanup-tokens`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", retryAfterSec: rate.retryAfterSec },
      { status: 429 }
    );
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await adminClient
    .from("consumed_fix_tokens")
    .delete()
    .lt("expires_at", nowIso)
    .select("nonce");

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return NextResponse.json({
        ok: true,
        deletedCount: 0,
        tableMissing: true,
      });
    }
    console.error("[admin/maintenance/cleanup-tokens] POST failed:", error);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  const deletedCount = data?.length ?? 0;

  await recordAdminAuditLog(adminClient, {
    adminUserId: user.id,
    adminEmail,
    action: "cleanup_tokens",
    details: { deletedCount },
  });

  return NextResponse.json({ ok: true, deletedCount });
}
