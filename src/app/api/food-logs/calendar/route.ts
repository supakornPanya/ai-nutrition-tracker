import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import {
  buildMonthCalendarGrid,
  getMonthDateBounds,
  shiftBangkokDateKey,
} from "@/lib/calendar-stats";
import { getBangkokDayRangeUtc, toBangkokDateKey } from "@/lib/date-bkk";
import type { UserProfile } from "@/types/database";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;

  const { searchParams } = new URL(request.url);
  const monthParam = searchParams.get("month");
  const todayKey = toBangkokDateKey(new Date());
  const yearMonth =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam)
      ? monthParam
      : todayKey.slice(0, 7);

  const { firstDayKey, lastDayKey } = getMonthDateBounds(yearMonth);
  // Look back up to 31 days before month start so streak across month boundaries stays accurate
  const queryStartKey = shiftBangkokDateKey(firstDayKey, -31);
  const startIso = getBangkokDayRangeUtc(queryStartKey).startIso;
  const endIso = getBangkokDayRangeUtc(lastDayKey).endIso;

  const [profileRes, logsRes] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("target_kcal")
      .eq("user_id", user.id)
      .maybeSingle<Pick<UserProfile, "target_kcal">>(),
    supabase
      .from("food_logs")
      .select("eaten_at, kcal")
      .eq("user_id", user.id)
      .gte("eaten_at", startIso)
      .lte("eaten_at", endIso),
  ]);

  if (logsRes.error) {
    console.error("[food-logs/calendar] Query failed:", logsRes.error);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  const dailyTotals: Record<string, { kcal: number; mealCount: number }> = {};
  for (const row of (logsRes.data ?? []) as Array<{
    eaten_at: string;
    kcal: number;
  }>) {
    const key = toBangkokDateKey(row.eaten_at);
    const prev = dailyTotals[key] ?? { kcal: 0, mealCount: 0 };
    dailyTotals[key] = {
      kcal: prev.kcal + (Number(row.kcal) || 0),
      mealCount: prev.mealCount + 1,
    };
  }

  const targetKcal = profileRes.data?.target_kcal ?? 2200;
  const summary = buildMonthCalendarGrid(
    yearMonth,
    dailyTotals,
    targetKcal,
    todayKey
  );

  return NextResponse.json({
    ok: true,
    ...summary,
  });
}
