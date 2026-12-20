import type { SupabaseClient } from "@supabase/supabase-js";
import { getDefaultModelForProvider, isAiProvider } from "@/lib/ai-catalog";
import { decryptApiKey } from "@/lib/ai-crypto";
import {
  getAiKeyEncryptionSecret,
  getGeminiModel,
  getServerAiGlobalDailyCap,
  getServerApiKeyForProvider,
  getServerProviderAvailability,
} from "@/lib/env";
import type { AiProvider, UserRole } from "@/types/database";

export interface AiSettingsSummary {
  role: UserRole;
  ai_provider: AiProvider;
  ai_model: string;
  byokHints: Record<AiProvider, string | null>;
  serverProviders: Record<AiProvider, boolean>;
  encryptionReady: boolean;
  globalDailyCap: number;
}

export interface ResolvedAiRuntime {
  provider: AiProvider;
  model: string;
  apiKey: string | null;
  usingByok: boolean;
  accessError?: "BYOK_REQUIRED" | "PROVIDER_NOT_CONFIGURED";
}

export function resolveProviderAndModel(
  rawProvider: unknown,
  rawModel: unknown
): { provider: AiProvider; model: string } {
  const provider: AiProvider = isAiProvider(rawProvider) ? rawProvider : "gemini";
  const trimmedModel = typeof rawModel === "string" ? rawModel.trim() : "";
  const fallbackModel =
    provider === "gemini"
      ? getGeminiModel()
      : getDefaultModelForProvider(provider);
  return {
    provider,
    model: trimmedModel || fallbackModel,
  };
}

export async function getUserAiSettingsSummary(
  adminClient: SupabaseClient | null,
  supabase: SupabaseClient,
  userId: string
): Promise<AiSettingsSummary> {
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("role, ai_provider, ai_model")
    .eq("user_id", userId)
    .maybeSingle<{
      role?: UserRole;
      ai_provider?: string;
      ai_model?: string;
    }>();

  const role: UserRole = profile?.role === "admin" ? "admin" : "user";
  const { provider, model } = resolveProviderAndModel(
    profile?.ai_provider,
    profile?.ai_model
  );

  const byokHints: Record<AiProvider, string | null> = {
    gemini: null,
    openai: null,
    anthropic: null,
  };

  if (adminClient) {
    const { data: keys } = await adminClient
      .from("user_ai_keys")
      .select("provider, key_hint")
      .eq("user_id", userId);

    for (const row of (keys ?? []) as Array<{
      provider: string;
      key_hint: string;
    }>) {
      if (isAiProvider(row.provider)) {
        byokHints[row.provider] = row.key_hint;
      }
    }
  }

  return {
    role,
    ai_provider: provider,
    ai_model: model,
    byokHints,
    serverProviders: getServerProviderAvailability(),
    encryptionReady: getAiKeyEncryptionSecret() !== null,
    globalDailyCap: getServerAiGlobalDailyCap(),
  };
}

export async function resolveUserAiRuntime(
  adminClient: SupabaseClient,
  opts: {
    userId: string;
    role: UserRole;
    provider: AiProvider;
    model: string;
    overridePlainApiKey?: string;
  }
): Promise<ResolvedAiRuntime> {
  const overrideKey = opts.overridePlainApiKey?.trim();
  if (overrideKey) {
    return {
      provider: opts.provider,
      model: opts.model,
      apiKey: overrideKey,
      usingByok: true,
    };
  }

  const secret = getAiKeyEncryptionSecret();
  if (secret) {
    const { data: byokRow } = await adminClient
      .from("user_ai_keys")
      .select("encrypted_key")
      .eq("user_id", opts.userId)
      .eq("provider", opts.provider)
      .maybeSingle<{ encrypted_key: string }>();

    if (byokRow?.encrypted_key) {
      try {
        const plain = decryptApiKey(byokRow.encrypted_key, secret);
        if (plain) {
          return {
            provider: opts.provider,
            model: opts.model,
            apiKey: plain,
            usingByok: true,
          };
        }
      } catch (err) {
        console.error("[ai-settings] Failed to decrypt BYOK key:", err);
      }
    }
  }

  if (opts.role !== "admin" && opts.provider !== "gemini") {
    return {
      provider: opts.provider,
      model: opts.model,
      apiKey: null,
      usingByok: false,
      accessError: "BYOK_REQUIRED",
    };
  }

  const serverKey = getServerApiKeyForProvider(opts.provider);
  if (!serverKey) {
    return {
      provider: opts.provider,
      model: opts.model,
      apiKey: null,
      usingByok: false,
      accessError: "PROVIDER_NOT_CONFIGURED",
    };
  }

  return {
    provider: opts.provider,
    model: opts.model,
    apiKey: serverKey,
    usingByok: false,
  };
}
