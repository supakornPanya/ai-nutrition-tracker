import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAuditLog, requireApiAdmin } from "@/lib/admin-auth";
import { canModifyUserRole } from "@/lib/admin-policy";
import { getAdminEmail } from "@/lib/env";
import { checkRateLimit } from "@/lib/security";
import type { UserProfile } from "@/types/database";

const UuidSchema = z.string().uuid();
const UpdateRoleSchema = z.object({
  role: z.enum(["admin", "user"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const auth = await requireApiAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { adminClient, user, adminEmail } = auth;

  const rate = checkRateLimit(`admin:${user.id}:role-update`, 20, 60_000);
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = UpdateRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "VALIDATION_ERROR", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { data: target, error: readErr } = await adminClient
    .from("user_profiles")
    .select("user_id, email, role")
    .eq("user_id", userId)
    .maybeSingle<Pick<UserProfile, "user_id" | "email" | "role">>();

  if (readErr || !target) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  const check = canModifyUserRole({
    actorUserId: user.id,
    targetUserId: target.user_id,
    targetEmail: target.email,
    nextRole: parsed.data.role,
    primaryAdminEmail: getAdminEmail(),
  });

  if (!check.allowed) {
    return NextResponse.json(
      { ok: false, code: check.reason },
      { status: 400 }
    );
  }

  const { error: updateErr } = await adminClient
    .from("user_profiles")
    .update({ role: parsed.data.role })
    .eq("user_id", userId);

  if (updateErr) {
    console.error("[admin/users/role] PATCH failed:", updateErr);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  await recordAdminAuditLog(adminClient, {
    adminUserId: user.id,
    adminEmail,
    action: "role_change",
    targetUserId: target.user_id,
    targetEmail: target.email,
    details: { fromRole: target.role, toRole: parsed.data.role },
  });

  return NextResponse.json({
    ok: true,
    userId: target.user_id,
    role: parsed.data.role,
  });
}
