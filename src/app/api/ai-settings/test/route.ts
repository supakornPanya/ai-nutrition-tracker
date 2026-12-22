import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidModelId } from "@/lib/ai-catalog";
import { testAiProviderConnection } from "@/lib/ai-providers";
import { resolveUserAiRuntime } from "@/lib/ai-settings-server";
import { classifyAiError } from "@/lib/analyze-food-service";
import { requireApiUser } from "@/lib/api-auth";
import { checkRateLimit } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database";

const TestConnectionSchema = z.object({
  provider: z.enum(["gemini", "openai", "anthropic"]),
  model: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .refine(isValidModelId, "Invalid model identifier"),
  apiKey: z.string().trim().max(400).optional(),
});

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;

  const rate = checkRateLimit(`ai-test:${user.id}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", retryAfterSec: rate.retryAfterSec },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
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

  const parsed = TestConnectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "VALIDATION_ERROR" },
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
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle<{ role?: UserRole }>();

  const role: UserRole = profile?.role === "admin" ? "admin" : "user";
  const runtime = await resolveUserAiRuntime(adminClient, {
    userId: user.id,
    role,
    provider: parsed.data.provider,
    model: parsed.data.model,
    overridePlainApiKey: parsed.data.apiKey,
  });

  if (runtime.accessError === "BYOK_REQUIRED") {
    return NextResponse.json(
      { ok: false, code: "BYOK_REQUIRED" },
      { status: 403 }
    );
  }

  if (runtime.accessError === "PROVIDER_NOT_CONFIGURED" || !runtime.apiKey) {
    return NextResponse.json(
      { ok: false, code: "PROVIDER_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const startedAt = Date.now();
  try {
    await testAiProviderConnection({
      provider: runtime.provider,
      model: runtime.model,
      apiKey: runtime.apiKey,
    });
    return NextResponse.json({
      ok: true,
      latencyMs: Date.now() - startedAt,
      keySource: parsed.data.apiKey?.trim()
        ? "input"
        : runtime.usingByok
          ? "byok"
          : "server",
    });
  } catch (err) {
    console.error("[ai-settings/test] Connection test failed:", err);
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
