import { redirect } from "next/navigation";
import { SettingsView } from "@/components/settings-view";
import { isSupabaseConfigured } from "@/lib/env";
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

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle<UserProfile>();

  return (
    <SettingsView
      email={user.email ?? ""}
      initialProfile={profile ?? null}
    />
  );
}
