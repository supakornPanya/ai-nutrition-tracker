import { NextResponse } from "next/server";
import { analyzeFoodWithProvider } from "@/lib/ai-providers";
import {
  resolveProviderAndModel,
  resolveUserAiRuntime,
} from "@/lib/ai-settings-server";
import { runAnalyzeFoodService } from "@/lib/analyze-food-service";
import type { DedupCandidate } from "@/lib/dedup";
import { getServerAiGlobalDailyCap, isSupabaseConfigured } from "@/lib/env";
import { issueFreeFixToken } from "@/lib/fix-token";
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
      "role, ai_provider, ai_model, buffet_default_kcal, buffet_default_protein, buffet_default_carb, buffet_default_fat"
    )
    .eq("user_id", user.id)
    .maybeSingle<
      Pick<
        UserProfile,
        | "role"
        | "ai_provider"
        | "ai_model"
        | "buffet_default_kcal"
        | "buffet_default_protein"
        | "buffet_default_carb"
        | "buffet_default_fat"
      >
    >();

  const safeProfile = profile ?? {
    role: "user" as const,
    buffet_default_kcal: 2000,
    buffet_default_protein: 90,
    buffet_default_carb: 220,
    buffet_default_fat: 85,
  };

  const { provider, model } = resolveProviderAndModel(
    profile?.ai_provider,
    profile?.ai_model
  );
  const runtime = await resolveUserAiRuntime(adminClient, {
    userId: user.id,
    role: safeProfile.role === "admin" ? "admin" : "user",
    provider,
    model,
  });

  const globalDailyCap = getServerAiGlobalDailyCap();

  const result = await runAnalyzeFoodService(
    {
      profile: safeProfile,
      provider: runtime.provider,
      usingByok: runtime.usingByok,
      providerAccessError: runtime.accessError,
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
            p_global_limit: globalDailyCap,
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
      analyzeWithAi: async (aiInput) => {
        if (!runtime.apiKey) {
          throw new Error("AI API key unavailable");
        }
        return analyzeFoodWithProvider(
          {
            provider: runtime.provider,
            model: runtime.model,
            apiKey: runtime.apiKey,
          },
          aiInput
        );
      },
    },
    parsed.data
  );

  if (result.ok && !result.skippedAi) {
    let freeFixToken: string | undefined;
    try {
      freeFixToken = issueFreeFixToken(user.id);
    } catch (err) {
      console.error("[analyze-food] Unable to issue freeFixToken:", err);
    }
    return NextResponse.json(
      {
        ...result,
        ...(freeFixToken ? { freeFixToken } : {}),
      },
      { status: result.status }
    );
  }

  return NextResponse.json(result, { status: result.status });
}
