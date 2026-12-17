import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "@/lib/env";

export function createClient() {
  const env = getSupabasePublicEnv();
  if (!env) {
    throw new Error(
      "Supabase environment variables are not configured. Check .env.local against .env.example."
    );
  }

  return createBrowserClient(env.url, env.anonKey);
}
