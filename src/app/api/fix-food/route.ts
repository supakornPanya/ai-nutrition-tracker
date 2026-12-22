import { NextResponse } from "next/server";
import { z } from "zod";
import { refineFoodWithProvider } from "@/lib/ai-providers";
import {
  resolveProviderAndModel,
  resolveUserAiRuntime,
} from "@/lib/ai-settings-server";
import { classifyAiError } from "@/lib/analyze-food-service";
import { requireApiUser } from "@/lib/api-auth";
import { getServerAiGlobalDailyCap } from "@/lib/env";
import { consumeFreeFixTokenPersistent } from "@/lib/fix-token";
import { FoodAnalysisOutputSchema } from "@/lib/gemini-schema";
import { createAdminClient } from "@/lib/supabase/admin";
import type { QuotaReservationResult, UserProfile } from "@/types/database";

const FixFoodRequestSchema = z.object({
  currentAnalysis: FoodAnalysisOutputSchema,
  instruction: z.string().trim().min(1).max(400),
  freeFixToken: z.string().optional(),
});

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = FixFoodRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "VALIDATION_ERROR", issues: parsed.error.issues },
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
    .select("role, ai_provider, ai_model")
    .eq("user_id", user.id)
    .maybeSingle<Pick<UserProfile, "role" | "ai_provider" | "ai_model">>();

  const role = profile?.role === "admin" ? "admin" : "user";
  const { provider, model } = resolveProviderAndModel(
    profile?.ai_provider,
    profile?.ai_model
  );
  const runtime = await resolveUserAiRuntime(adminClient, {
    userId: user.id,
    role,
    provider,
    model,
  });

  if (runtime.accessError === "BYOK_REQUIRED") {
    return NextResponse.json(
      { ok: false, code: "BYOK_REQUIRED", provider: runtime.provider },
      { status: 403 }
    );
  }

  if (runtime.accessError === "PROVIDER_NOT_CONFIGURED" || !runtime.apiKey) {
    return NextResponse.json(
      { ok: false, code: "PROVIDER_NOT_CONFIGURED", provider: runtime.provider },
      { status: 503 }
    );
  }

  const token = parsed.data.freeFixToken?.trim();
  const usedFreeFix = token
    ? await consumeFreeFixTokenPersistent(adminClient, token, user.id)
    : false;
  const shouldChargeQuota = !usedFreeFix && !runtime.usingByok;

  if (shouldChargeQuota) {
    const { data: quota, error: quotaErr } = await adminClient
      .rpc("reserve_ai_quota", {
        p_user_id: user.id,
        p_daily_limit: 3,
        p_global_limit: getServerAiGlobalDailyCap(),
      })
      .single<QuotaReservationResult>();

    if (quotaErr || !quota) {
      return NextResponse.json(
        { ok: false, code: "DB_ERROR" },
        { status: 500 }
      );
    }
    if (quota.global_exceeded) {
      return NextResponse.json(
        { ok: false, code: "GLOBAL_QUOTA_EXCEEDED" },
        { status: 429 }
      );
    }
    if (!quota.allowed) {
      return NextResponse.json(
        { ok: false, code: "QUOTA_EXCEEDED", quota },
        { status: 429 }
      );
    }
  }

  try {
    const analysis = await refineFoodWithProvider(
      {
        provider: runtime.provider,
        model: runtime.model,
        apiKey: runtime.apiKey,
      },
      {
        currentAnalysis: parsed.data.currentAnalysis,
        instruction: parsed.data.instruction,
      }
    );

    return NextResponse.json({
      ok: true,
      analysis,
      usedFreeFix,
      usedQuota: shouldChargeQuota,
    });
  } catch (err) {
    console.error("[fix-food] AI error:", err);
    if (shouldChargeQuota) {
      await adminClient.rpc("refund_ai_quota", { p_user_id: user.id });
    }
    return NextResponse.json(
      {
        ok: false,
        code: "AI_ERROR",
        reason: classifyAiError(err),
      },
      { status: 502 }
    );
  }
}
