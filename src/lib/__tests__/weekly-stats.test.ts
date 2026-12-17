import { describe, expect, it } from "vitest";
import { computeWeeklySummaries } from "@/lib/weekly-stats";

describe("weekly-stats", () => {
  it("divides weekly kcal and protein by actual logged days (not 7)", () => {
    const summaries = computeWeeklySummaries(
      [
        // Week 2026-12-14: 2 logged days (Mon + Fri), 1 Buffet
        {
          eaten_at: "2026-12-14T05:00:00.000Z", // Mon
          kcal: 1800,
          protein_g: 130,
          meal_type: "Normal",
        },
        {
          eaten_at: "2026-12-14T12:00:00.000Z", // Mon 2nd meal
          kcal: 400,
          protein_g: 30,
          meal_type: "Normal",
        },
        {
          eaten_at: "2026-12-18T12:00:00.000Z", // Fri
          kcal: 2000,
          protein_g: 90,
          meal_type: "Buffet",
        },
      ],
      [
        // Prior week 2026-12-07 weight
        {
          recorded_date: "2026-12-08",
          weight_kg: 72.0,
          body_fat_pct: null,
          muscle_mass_kg: null,
          lean_mass_kg: null,
        },
        // Current week 2026-12-14 weights (1 with fat, 1 weight-only)
        {
          recorded_date: "2026-12-14",
          weight_kg: 71.8,
          body_fat_pct: 18.0,
          muscle_mass_kg: 33.1,
          lean_mass_kg: 58.88,
        },
        {
          recorded_date: "2026-12-17",
          weight_kg: 71.4,
          body_fat_pct: null,
          muscle_mass_kg: null,
          lean_mass_kg: null,
        },
      ]
    );

    expect(summaries).toHaveLength(2);
    const current = summaries[0];
    expect(current.weekStart).toBe("2026-12-14");
    expect(current.loggedDays).toBe(2);
    // (1800 + 400 + 2000) / 2 = 2100
    expect(current.avgKcalPerLoggedDay).toBe(2100);
    // (130 + 30 + 90) / 2 = 125
    expect(current.avgProteinPerLoggedDay).toBe(125);
    expect(current.buffetCount).toBe(1);
    expect(current.avgWeightKg).toBe(71.6);
    expect(current.weightChangeKg).toBe(-0.4);
    expect(current.avgBodyFatPct).toBe(18);
    expect(current.avgLeanMassKg).toBe(58.88);

    const prior = summaries[1];
    expect(prior.loggedDays).toBe(0);
    expect(prior.avgKcalPerLoggedDay).toBeNull();
    expect(prior.weightChangeKg).toBeNull();
  });
});
