import type { FoodAnalysisOutput } from "@/lib/gemini-schema";
import type { FoodBreakdownItem } from "@/types/database";

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Sums kcal and 3 macros from a breakdown ingredient list (for Auto-Sum in Preview).
 */
export function sumBreakdownNutrition(breakdown: FoodBreakdownItem[]): {
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
} {
  let kcal = 0;
  let protein = 0;
  let carb = 0;
  let fat = 0;
  for (const item of breakdown) {
    kcal += Math.max(0, Number(item.kcal) || 0);
    protein += Math.max(0, Number(item.protein_g) || 0);
    carb += Math.max(0, Number(item.carb_g) || 0);
    fat += Math.max(0, Number(item.fat_g) || 0);
  }
  return {
    kcal: Math.round(kcal),
    protein_g: round1(protein),
    carb_g: round1(carb),
    fat_g: round1(fat),
  };
}

/**
 * Scales an AI analysis result (and every item in its breakdown) by a portion multiplier
 * such as `0.5`, `1`, or `1.5`.
 */
export function scaleNutritionPreview(
  analysis: FoodAnalysisOutput,
  multiplier: number
): FoodAnalysisOutput {
  if (!Number.isFinite(multiplier) || multiplier <= 0) {
    throw new Error("Multiplier must be a positive number");
  }

  return {
    ...analysis,
    kcal: Math.round(analysis.kcal * multiplier),
    protein_g: round1(analysis.protein_g * multiplier),
    carb_g: round1(analysis.carb_g * multiplier),
    fat_g: round1(analysis.fat_g * multiplier),
    breakdown: analysis.breakdown.map((b) => ({
      ...b,
      kcal: Math.round(b.kcal * multiplier),
      protein_g: round1(b.protein_g * multiplier),
      carb_g: round1(b.carb_g * multiplier),
      fat_g: round1(b.fat_g * multiplier),
    })),
  };
}

export interface BuffetPresetConfig {
  buffet_default_kcal: number;
  buffet_default_protein: number;
  buffet_default_carb: number;
  buffet_default_fat: number;
}

/**
 * Builds a complete 4-macro FoodAnalysisOutput using the user's configured Buffet preset,
 * allowing users who pre-tick Buffet to skip Gemini and save quota.
 */
export function buildBuffetPresetOutput(
  profile: BuffetPresetConfig,
  customMenuName?: string
): FoodAnalysisOutput {
  const name = customMenuName?.trim() || "มื้อบุฟเฟ่ต์ (Buffet)";
  return {
    is_food: true,
    menu_name: name,
    meal_type: "Buffet",
    kcal: Math.round(profile.buffet_default_kcal),
    protein_g: round1(profile.buffet_default_protein),
    carb_g: round1(profile.buffet_default_carb),
    fat_g: round1(profile.buffet_default_fat),
    breakdown: [],
    ai_explanation: "",
    note: "ใช้ค่ามาตรฐานมื้อบุฟเฟ่ต์จากการตั้งค่าของคุณ",
  };
}

/**
 * Computes Lean Body Mass (`weight_kg * (1 - body_fat_pct / 100)`), matching the
 * PostgreSQL generated column when `body_fat_pct` is provided, or `null` otherwise.
 */
export function calculateLeanMassKg(
  weightKg: number,
  bodyFatPct: number | null | undefined
): number | null {
  if (bodyFatPct === null || bodyFatPct === undefined) {
    return null;
  }
  return Math.round(weightKg * (1 - bodyFatPct / 100) * 100) / 100;
}

export type NutritionGoal = "cut" | "maintain" | "bulk";

/**
 * Helper for Settings: calculates starter 4-macro targets from body weight and goal.
 */
export function calculateInitialMacroTargets(input: {
  weightKg: number;
  goal: NutritionGoal;
}): {
  target_kcal: number;
  target_protein_g: number;
  target_carb_g: number;
  target_fat_g: number;
} {
  const { weightKg, goal } = input;
  const kcalPerKg = goal === "cut" ? 27 : goal === "bulk" ? 36 : 31;
  const proteinPerKg = goal === "cut" ? 2.0 : 1.8;

  const target_kcal = Math.round((weightKg * kcalPerKg) / 10) * 10;
  const target_protein_g = Math.round(weightKg * proteinPerKg);
  const target_fat_g = Math.round((target_kcal * 0.25) / 9);
  const remainingKcal = Math.max(
    0,
    target_kcal - target_protein_g * 4 - target_fat_g * 9
  );
  const target_carb_g = Math.round(remainingKcal / 4);

  return {
    target_kcal,
    target_protein_g,
    target_carb_g,
    target_fat_g,
  };
}
