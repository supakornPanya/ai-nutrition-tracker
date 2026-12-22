import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidModelId } from "@/lib/ai-catalog";
import { encryptApiKey, maskApiKey } from "@/lib/ai-crypto";
import { getUserAiSettingsSummary } from "@/lib/ai-settings-server";
import { requireApiUser } from "@/lib/api-auth";
import { getAiKeyEncryptionSecret } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

const UpdateAiSettingsSchema = z.object({
  ai_provider: z.enum(["gemini", "openai", "anthropic"]),
  ai_model: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .refine(isValidModelId, "Invalid model identifier"),
  apiKey: z.string().trim().max(400).optional(),
  removeApiKey: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;
  const adminClient = createAdminClient();

  const summary = await getUserAiSettingsSummary(adminClient, supabase, user.id);
  return NextResponse.json({ ok: true, ...summary });
}

export async function PATCH(request: Request) {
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

  const parsed = UpdateAiSettingsSchema.safeParse(body);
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

  const { ai_provider, ai_model, apiKey, removeApiKey } = parsed.data;

  if (removeApiKey) {
    const { error: delError } = await adminClient
      .from("user_ai_keys")
      .delete()
      .eq("user_id", user.id)
      .eq("provider", ai_provider);

    if (delError) {
      console.error("[ai-settings] Delete key failed:", delError);
      return NextResponse.json(
        { ok: false, code: "DB_ERROR" },
        { status: 500 }
      );
    }
  } else if (apiKey && apiKey.length > 0) {
    const secret = getAiKeyEncryptionSecret();
    if (!secret) {
      return NextResponse.json(
        { ok: false, code: "ENCRYPTION_NOT_CONFIGURED" },
        { status: 503 }
      );
    }

    const encrypted = encryptApiKey(apiKey, secret);
    const hint = maskApiKey(apiKey);
    const { error: upsertError } = await adminClient
      .from("user_ai_keys")
      .upsert(
        {
          user_id: user.id,
          provider: ai_provider,
          encrypted_key: encrypted,
          key_hint: hint,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,provider" }
      );

    if (upsertError) {
      console.error("[ai-settings] Upsert key failed:", upsertError);
      return NextResponse.json(
        { ok: false, code: "DB_ERROR" },
        { status: 500 }
      );
    }
  }

  const { error: profileError } = await supabase
    .from("user_profiles")
    .update({ ai_provider, ai_model })
    .eq("user_id", user.id);

  if (profileError) {
    console.error("[ai-settings] Update profile failed:", profileError);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  const summary = await getUserAiSettingsSummary(adminClient, supabase, user.id);
  return NextResponse.json({ ok: true, ...summary });
}
