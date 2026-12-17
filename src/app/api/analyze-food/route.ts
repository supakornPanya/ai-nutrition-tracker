import { NextResponse } from "next/server";
import { runAnalyzeFoodService } from "@/lib/analyze-food-service";
import type { DedupCandidate } from "@/lib/dedup";
import { isSupabaseConfigured } from "@/lib/env";
import { analyzeFoodWithGemini } from "@/lib/gemini";
import { AnalyzeFoodRequestSchema } from "@/lib/gemini-schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { QuotaReservationResult, UserProfile } from "@/types/database";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, code: "SERVER_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { ok: false, code: "UNAUTHORIZED" },
      { status: 401 }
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

  const parsed = AnalyzeFoodRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      { ok: false, code: "ADMIN_CLIENT_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select(
      "buffet_default_kcal, buffet_default_protein, buffet_default_carb, buffet_default_fat"
    )
    .eq("user_id", user.id)
    .maybeSingle<
      Pick<
        UserProfile,
        | "buffet_default_kcal"
        | "buffet_default_protein"
        | "buffet_default_carb"
        | "buffet_default_fat"
      >
    >();

  const safeProfile = profile ?? {
    buffet_default_kcal: 2000,
    buffet_default_protein: 90,
    buffet_default_carb: 220,
    buffet_default_fat: 85,
  };

  const result = await runAnalyzeFoodService(
    {
      profile: safeProfile,
      findRecentLogs: async () => {
        const { data } = await supabase
          .from("food_logs")
          .select("id, menu_name, eaten_at, image_hash")
          .eq("user_id", user.id)
          .order("eaten_at", { ascending: false })
          .limit(200);
        return (data ?? []) as DedupCandidate[];
      },
      reserveQuota: async () => {
        const { data, error } = await adminClient
          .rpc("reserve_ai_quota", {
            p_user_id: user.id,
            p_daily_limit: 3,
          })
          .single<QuotaReservationResult>();

        if (error || !data) {
          throw new Error(error?.message ?? "Failed to reserve AI quota");
        }
        return data;
      },
      refundQuota: async () => {
        await adminClient.rpc("refund_ai_quota", { p_user_id: user.id });
      },
      analyzeWithAi: analyzeFoodWithGemini,
    },
    parsed.data
  );

  return NextResponse.json(result, { status: result.status });
}
