import { redirect } from "next/navigation";
import { BodyMetricsView } from "@/components/body-metrics-view";
import { toBangkokDateKey } from "@/lib/date-bkk";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { BodyMetric } from "@/types/database";

export default async function BodyPage() {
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

  const { data } = await supabase
    .from("body_metrics")
    .select("*")
    .eq("user_id", user.id)
    .order("recorded_date", { ascending: false })
    .limit(60);

  return (
    <BodyMetricsView
      todayKey={toBangkokDateKey(new Date())}
      initialMetrics={(data ?? []) as BodyMetric[]}
    />
  );
}
