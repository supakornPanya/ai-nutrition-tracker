import { redirect } from "next/navigation";
import { HistorySearchView } from "@/components/history-search-view";
import { toBangkokDateKey } from "@/lib/date-bkk";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

interface HistoryPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function HistoryPage({ searchParams }: HistoryPageProps) {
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

  const params = await searchParams;
  const initialTab = params.tab === "list" ? "list" : "calendar";

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string }>();

  return (
    <HistorySearchView
      initialTab={initialTab}
      todayKey={toBangkokDateKey(new Date())}
      isAdmin={profile?.role === "admin"}
    />
  );
}
