import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { AdminAuditAction, UserProfile } from "@/types/database";

export async function requireApiAdmin() {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) {
    return { errorResponse: auth.errorResponse };
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    return {
      errorResponse: NextResponse.json(
        { ok: false, code: "ADMIN_CLIENT_NOT_CONFIGURED" },
        { status: 503 }
      ),
    };
  }

  const { data: profile, error } = await adminClient
    .from("user_profiles")
    .select("role, email")
    .eq("user_id", auth.user.id)
    .maybeSingle<Pick<UserProfile, "role" | "email">>();

  if (error || profile?.role !== "admin") {
    return {
      errorResponse: NextResponse.json(
        { ok: false, code: "FORBIDDEN" },
        { status: 403 }
      ),
    };
  }

  return {
    supabase: auth.supabase,
    adminClient,
    user: auth.user,
    adminEmail: profile.email || auth.user.email || "",
  };
}

export async function getPageAdminContext() {
  if (!isSupabaseConfigured()) {
    redirect("/login?setup=missing-env");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    notFound();
  }

  const { data: profile } = await adminClient
    .from("user_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle<UserProfile>();

  if (profile?.role !== "admin") {
    notFound();
  }

  return { supabase, adminClient, user, profile };
}

export interface RecordAdminAuditInput {
  adminUserId: string;
  adminEmail: string;
  action: AdminAuditAction;
  targetUserId?: string | null;
  targetEmail?: string | null;
  details?: Record<string, unknown> | null;
}

/**
 * Inserts an immutable audit log row into `public.admin_audit_logs`.
 * Fails softly with a warning if Migration 006 has not been run yet.
 */
export async function recordAdminAuditLog(
  adminClient: SupabaseClient,
  entry: RecordAdminAuditInput
): Promise<void> {
  const { error } = await adminClient.from("admin_audit_logs").insert({
    admin_user_id: entry.adminUserId,
    admin_email: entry.adminEmail,
    action: entry.action,
    target_user_id: entry.targetUserId ?? null,
    target_email: entry.targetEmail ?? null,
    details: entry.details ?? null,
  });

  if (!error) return;

  if (error.code === "42P01" || error.code === "PGRST205") {
    console.warn(
      "[admin-audit] admin_audit_logs table missing; run migration 006 to persist audit history."
    );
    return;
  }

  console.error("[admin-audit] Failed to record audit log:", error);
}
