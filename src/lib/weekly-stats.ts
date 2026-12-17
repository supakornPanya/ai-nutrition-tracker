import { getMondayWeekStartBkk, toBangkokDateKey } from "@/lib/date-bkk";
import type { MealType } from "@/types/database";

export interface WeeklyFoodLogInput {
  eaten_at: string;
  kcal: number;
  protein_g: number;
  meal_type: MealType;
}

export interface WeeklyBodyMetricInput {
  recorded_date: string;
  weight_kg: number;
  body_fat_pct: number | null;
  muscle_mass_kg: number | null;
  lean_mass_kg: number | null;
}

export interface WeeklySummary {
  weekStart: string; // Monday YYYY-MM-DD (Asia/Bangkok)
  loggedDays: number; // 0..7 actual days with food logs
  avgKcalPerLoggedDay: number | null;
  avgProteinPerLoggedDay: number | null;
  buffetCount: number;
  avgWeightKg: number | null;
  weightChangeKg: number | null;
  avgBodyFatPct: number | null;
  avgMuscleMassKg: number | null;
  avgLeanMassKg: number | null;
}

function avgNullable(values: Array<number | null | undefined>, decimals = 1): number | null {
  const valid = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, v) => acc + v, 0);
  const factor = 10 ** decimals;
  return Math.round((sum / valid.length) * factor) / factor;
}

/**
 * Aggregates food logs and body metrics into Monday-to-Sunday weekly summaries.
 * Calorie & protein averages divide by **actual logged days** (`loggedDays`), not 7.
 */
export function computeWeeklySummaries(
  foodLogs: WeeklyFoodLogInput[],
  bodyMetrics: WeeklyBodyMetricInput[]
): WeeklySummary[] {
  const weekBuckets = new Map<
    string,
    {
      dayKeys: Set<string>;
      totalKcal: number;
      totalProtein: number;
      buffetCount: number;
      weights: number[];
      bodyFats: Array<number | null>;
      muscles: Array<number | null>;
      leans: Array<number | null>;
    }
  >();

  const ensureBucket = (weekStart: string) => {
    let bucket = weekBuckets.get(weekStart);
    if (!bucket) {
      bucket = {
        dayKeys: new Set<string>(),
        totalKcal: 0,
        totalProtein: 0,
        buffetCount: 0,
        weights: [],
        bodyFats: [],
        muscles: [],
        leans: [],
      };
      weekBuckets.set(weekStart, bucket);
    }
    return bucket;
  };

  for (const log of foodLogs) {
    const dayKey = toBangkokDateKey(log.eaten_at);
    const weekStart = getMondayWeekStartBkk(dayKey);
    const bucket = ensureBucket(weekStart);
    bucket.dayKeys.add(dayKey);
    bucket.totalKcal += log.kcal;
    bucket.totalProtein += log.protein_g;
    if (log.meal_type === "Buffet") {
      bucket.buffetCount += 1;
    }
  }

  for (const metric of bodyMetrics) {
    const weekStart = getMondayWeekStartBkk(metric.recorded_date);
    const bucket = ensureBucket(weekStart);
    bucket.weights.push(metric.weight_kg);
    bucket.bodyFats.push(metric.body_fat_pct);
    bucket.muscles.push(metric.muscle_mass_kg);
    bucket.leans.push(metric.lean_mass_kg);
  }

  const chronologicalWeeks = Array.from(weekBuckets.keys()).sort();
  const summaries: WeeklySummary[] = [];
  let prevAvgWeight: number | null = null;

  for (const weekStart of chronologicalWeeks) {
    const b = weekBuckets.get(weekStart)!;
    const loggedDays = b.dayKeys.size;
    const avgWeightKg = avgNullable(b.weights, 2);
    const weightChangeKg =
      avgWeightKg !== null && prevAvgWeight !== null
        ? Math.round((avgWeightKg - prevAvgWeight) * 100) / 100
        : null;

    if (avgWeightKg !== null) {
      prevAvgWeight = avgWeightKg;
    }

    summaries.push({
      weekStart,
      loggedDays,
      avgKcalPerLoggedDay:
        loggedDays > 0 ? Math.round(b.totalKcal / loggedDays) : null,
      avgProteinPerLoggedDay:
        loggedDays > 0 ? Math.round((b.totalProtein / loggedDays) * 10) / 10 : null,
      buffetCount: b.buffetCount,
      avgWeightKg,
      weightChangeKg,
      avgBodyFatPct: avgNullable(b.bodyFats, 1),
      avgMuscleMassKg: avgNullable(b.muscles, 2),
      avgLeanMassKg: avgNullable(b.leans, 2),
    });
  }

  return summaries.reverse();
}
