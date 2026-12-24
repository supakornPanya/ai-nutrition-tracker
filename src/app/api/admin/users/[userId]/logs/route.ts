import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/admin-auth";
import { toBangkokDateKey } from "@/lib/date-bkk";
import { checkRateLimit } from "@/lib/security";
import type { FoodLog, UserProfile } from "@/types/database";

const UuidSchema = z.string().uuid();

export async function GET(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const auth = await requireApiAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { adminClient, user } = auth;

  const rate = checkRateLimit(`admin:${user.id}:user-logs`, 60, 60_000);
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

  const { searchParams } = new URL(request.url);
  const rawLimit = Number.parseInt(searchParams.get("limit") ?? "30", 10);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(100, rawLimit))
    : 30;

  const [profileRes, logsRes] = await Promise.all([
    adminClient
      .from("user_profiles")
      .select(
        "user_id, email, role, daily_scan_count, last_scan_date, ai_provider, ai_model, created_at"
      )
      .eq("user_id", userId)
      .maybeSingle<
        Pick<
          UserProfile,
          | "user_id"
          | "email"
          | "role"
          | "daily_scan_count"
          | "last_scan_date"
          | "ai_provider"
          | "ai_model"
          | "created_at"
        >
      >(),
    adminClient
      .from("food_logs")
      .select(
        "id, menu_name, kcal, protein_g, carb_g, fat_g, source, meal_type, eaten_at, created_at, image_path"
      )
      .eq("user_id", userId)
      .order("eaten_at", { ascending: false })
      .limit(limit),
  ]);

  if (profileRes.error || !profileRes.data) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  const todayBkkKey = toBangkokDateKey(new Date());
  const logs = ((logsRes.data ?? []) as Array<
    Pick<
      FoodLog,
      | "id"
      | "menu_name"
      | "kcal"
      | "protein_g"
      | "carb_g"
      | "fat_g"
      | "source"
      | "meal_type"
      | "eaten_at"
      | "created_at"
      | "image_path"
    >
  >).map(({ image_path, ...rest }) => ({
    ...rest,
    has_image: Boolean(image_path),
  }));

  return NextResponse.json({
    ok: true,
    user: {
      user_id: profileRes.data.user_id,
      email: profileRes.data.email,
      role: profileRes.data.role,
      effective_daily_scans:
        profileRes.data.last_scan_date === todayBkkKey
          ? profileRes.data.daily_scan_count
          : 0,
      last_scan_date: profileRes.data.last_scan_date,
      ai_provider: profileRes.data.ai_provider ?? "gemini",
      ai_model: profileRes.data.ai_model ?? null,
      created_at: profileRes.data.created_at,
    },
    logs,
  });
}
