import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import {
  buildMonthCalendarGrid,
  getMonthDateBounds,
  shiftBangkokDateKey,
  type CalendarDayTotalsInput,
} from "@/lib/calendar-stats";
import { getBangkokDayRangeUtc, toBangkokDateKey } from "@/lib/date-bkk";
import type { MealType, UserProfile } from "@/types/database";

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
  // Look back 31 days for cross-month streak & first week Mon-Sun row,
  // and forward 7 days so the final week row of the month is complete.
  const queryStartKey = shiftBangkokDateKey(firstDayKey, -31);
  const queryEndKey = shiftBangkokDateKey(lastDayKey, 7);
  const startIso = getBangkokDayRangeUtc(queryStartKey).startIso;
  const endIso = getBangkokDayRangeUtc(queryEndKey).endIso;

  const [profileRes, logsRes] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("target_kcal, target_protein_g")
      .eq("user_id", user.id)
      .maybeSingle<Pick<UserProfile, "target_kcal" | "target_protein_g">>(),
    supabase
      .from("food_logs")
      .select("eaten_at, kcal, protein_g, meal_type")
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

  const dailyTotals: Record<string, CalendarDayTotalsInput> = {};
  for (const row of (logsRes.data ?? []) as Array<{
    eaten_at: string;
    kcal: number;
    protein_g: number;
    meal_type: MealType;
  }>) {
    const key = toBangkokDateKey(row.eaten_at);
    const prev = dailyTotals[key] ?? {
      kcal: 0,
      mealCount: 0,
      protein: 0,
      buffetCount: 0,
    };
    dailyTotals[key] = {
      kcal: prev.kcal + (Number(row.kcal) || 0),
      mealCount: prev.mealCount + 1,
      protein: (prev.protein ?? 0) + (Number(row.protein_g) || 0),
      buffetCount: (prev.buffetCount ?? 0) + (row.meal_type === "Buffet" ? 1 : 0),
    };
  }

  const targetKcal = profileRes.data?.target_kcal ?? 2200;
  const targetProtein = profileRes.data?.target_protein_g ?? 140;
  const summary = buildMonthCalendarGrid(
    yearMonth,
    dailyTotals,
    targetKcal,
    todayKey,
    targetProtein
  );

  return NextResponse.json({
    ok: true,
    ...summary,
  });
}
