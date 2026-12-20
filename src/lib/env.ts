import type { AiProvider } from "@/types/database";

export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    return null;
  }

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicEnv() !== null;
}

export function getSupabaseServiceRoleKey(): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return key ? key : null;
}

export function getAdminEmail(): string | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return email ? email : null;
}

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? key : null;
}

export function getGeminiModel(): string {
  const model = process.env.GEMINI_MODEL?.trim();
  return model ? model : "gemini-3.5-flash-lite";
}

export function getOpenAiApiKey(): string | null {
  const key = process.env.OPENAI_API_KEY?.trim();
  return key ? key : null;
}

export function getAnthropicApiKey(): string | null {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  return key ? key : null;
}

export function getAiKeyEncryptionSecret(): string | null {
  const secret = process.env.AI_KEY_ENCRYPTION_SECRET?.trim();
  return secret && secret.length >= 16 ? secret : null;
}

export function getServerAiGlobalDailyCap(): number {
  const raw = process.env.SERVER_AI_GLOBAL_DAILY_CAP?.trim();
  if (!raw) return 100;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 100;
}

export function getServerApiKeyForProvider(provider: AiProvider): string | null {
  switch (provider) {
    case "gemini":
      return getGeminiApiKey();
    case "openai":
      return getOpenAiApiKey();
    case "anthropic":
      return getAnthropicApiKey();
  }
}

export function getServerProviderAvailability(): Record<AiProvider, boolean> {
  return {
    gemini: getGeminiApiKey() !== null,
    openai: getOpenAiApiKey() !== null,
    anthropic: getAnthropicApiKey() !== null,
  };
}
