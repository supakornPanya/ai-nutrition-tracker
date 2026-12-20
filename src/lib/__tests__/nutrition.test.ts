import { describe, expect, it } from "vitest";
import {
  buildBuffetPresetOutput,
  calculateInitialMacroTargets,
  calculateLeanMassKg,
  scaleNutritionPreview,
  sumBreakdownNutrition,
} from "@/lib/nutrition";

describe("nutrition", () => {
  it("scales total macros and breakdown items accurately (0.5x, 1.5x)", () => {
    const base = {
      is_food: true,
      menu_name: "ข้าวกะเพราอกไก่ไข่ดาว",
      meal_type: "Normal" as const,
      kcal: 585,
      protein_g: 42,
      carb_g: 58,
      fat_g: 18,
      breakdown: [
        {
          item: "ข้าวสวย",
          portion: "150 กรัม",
          kcal: 195,
          protein_g: 4,
          carb_g: 42,
          fat_g: 0.5,
        },
      ],
      ai_explanation: "",
      note: "",
    };

    const half = scaleNutritionPreview(base, 0.5);
    expect(half.kcal).toBe(293);
    expect(half.protein_g).toBe(21);
    expect(half.breakdown[0].kcal).toBe(98);
    expect(half.breakdown[0].fat_g).toBe(0.3);

    const onePointFive = scaleNutritionPreview(base, 1.5);
    expect(onePointFive.kcal).toBe(878);
    expect(onePointFive.carb_g).toBe(87);

    const summed = sumBreakdownNutrition([
      ...base.breakdown,
      {
        item: "ไข่ต้ม",
        portion: "1 ฟอง",
        kcal: 75,
        protein_g: 6.3,
        carb_g: 0.6,
        fat_g: 5.3,
      },
    ]);
    expect(summed).toEqual({
      kcal: 270,
      protein_g: 10.3,
      carb_g: 42.6,
      fat_g: 5.8,
    });
  });

  it("builds a complete 4-macro Buffet preset output", () => {
    const buffet = buildBuffetPresetOutput(
      {
        buffet_default_kcal: 2000,
        buffet_default_protein: 90,
        buffet_default_carb: 220,
        buffet_default_fat: 85,
      },
      "ชาบูหมาล่า"
    );
    expect(buffet.meal_type).toBe("Buffet");
    expect(buffet.kcal).toBe(2000);
    expect(buffet.protein_g).toBe(90);
    expect(buffet.carb_g).toBe(220);
    expect(buffet.fat_g).toBe(85);
    expect(buffet.menu_name).toBe("ชาบูหมาล่า");
  });

  it("computes lean mass only when body_fat_pct is present", () => {
    expect(calculateLeanMassKg(71.4, 17.8)).toBe(58.69);
    expect(calculateLeanMassKg(71.4, null)).toBeNull();
  });

  it("computes starter 4-macro targets for Settings helper", () => {
    const cut = calculateInitialMacroTargets({ weightKg: 70, goal: "cut" });
    expect(cut.target_kcal).toBe(1890);
    expect(cut.target_protein_g).toBe(140);
    expect(cut.target_fat_g).toBeGreaterThan(0);
    expect(cut.target_carb_g).toBeGreaterThan(0);
  });
});
