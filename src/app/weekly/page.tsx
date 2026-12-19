import { redirect } from "next/navigation";
import {
  WeeklyDashboardView,
  type DailyChartPoint,
} from "@/components/weekly-dashboard-view";
import { getMondayWeekStartBkk, toBangkokDateKey } from "@/lib/date-bkk";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { computeWeeklySummaries } from "@/lib/weekly-stats";
import type { BodyMetric, MealType, UserProfile } from "@/types/database";

function getEightWeeksAgoIso(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 56);
  return d.toISOString();
}

export default async function WeeklyPage() {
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

  const eightWeeksAgo = getEightWeeksAgoIso();

  const [profileRes, foodRes, bodyRes] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("target_kcal, target_protein_g")
      .eq("user_id", user.id)
      .maybeSingle<Pick<UserProfile, "target_kcal" | "target_protein_g">>(),
    supabase
      .from("food_logs")
      .select("eaten_at, kcal, protein_g, meal_type")
      .eq("user_id", user.id)
      .gte("eaten_at", eightWeeksAgo)
      .order("eaten_at", { ascending: true }),
    supabase
      .from("body_metrics")
      .select("recorded_date, weight_kg, body_fat_pct, muscle_mass_kg, lean_mass_kg")
      .eq("user_id", user.id)
      .order("recorded_date", { ascending: true })
      .limit(60),
  ]);

  const foodLogs = (foodRes.data ?? []) as Array<{
    eaten_at: string;
    kcal: number;
    protein_g: number;
    meal_type: MealType;
  }>;
  const bodyMetrics = (bodyRes.data ?? []) as Array<
    Pick<
      BodyMetric,
      | "recorded_date"
      | "weight_kg"
      | "body_fat_pct"
      | "muscle_mass_kg"
      | "lean_mass_kg"
    >
  >;

  const summaries = computeWeeklySummaries(foodLogs, bodyMetrics);

  // Build daily kcal points grouped by weekStart for the bar chart
  const dayAgg = new Map<string, { kcal: number; hasBuffet: boolean }>();
  for (const log of foodLogs) {
    const dk = toBangkokDateKey(log.eaten_at);
    const prev = dayAgg.get(dk) ?? { kcal: 0, hasBuffet: false };
    dayAgg.set(dk, {
      kcal: prev.kcal + log.kcal,
      hasBuffet: prev.hasBuffet || log.meal_type === "Buffet",
    });
  }

  const dailyPointsByWeek: Record<string, DailyChartPoint[]> = {};
  for (const [dateKey, val] of dayAgg.entries()) {
    const ws = getMondayWeekStartBkk(dateKey);
    if (!dailyPointsByWeek[ws]) dailyPointsByWeek[ws] = [];
    dailyPointsByWeek[ws].push({
      dateKey,
      kcal: val.kcal,
      hasBuffet: val.hasBuffet,
    });
  }

  return (
    <WeeklyDashboardView
      summaries={summaries}
      dailyPointsByWeek={dailyPointsByWeek}
      targetKcal={profileRes.data?.target_kcal ?? 2200}
      targetProtein={profileRes.data?.target_protein_g ?? 140}
    />
  );
}
