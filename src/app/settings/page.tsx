import { redirect } from "next/navigation";
import { SettingsView } from "@/components/settings-view";
import { getUserAiSettingsSummary } from "@/lib/ai-settings-server";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserProfile } from "@/types/database";

export default async function SettingsPage() {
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
  const [{ data: profile }, initialAiSettings] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle<UserProfile>(),
    getUserAiSettingsSummary(adminClient, supabase, user.id),
  ]);

  return (
    <SettingsView
      email={user.email ?? ""}
      initialProfile={profile ?? null}
      initialAiSettings={initialAiSettings}
    />
  );
}
