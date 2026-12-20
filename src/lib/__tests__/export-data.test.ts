import { describe, expect, it } from "vitest";
import {
  buildBackupJson,
  buildBodyMetricsCsv,
  buildFoodLogsCsv,
  csvEscape,
} from "@/lib/export-data";

describe("export-data", () => {
  it("escapes CSV fields and mitigates formula injection", () => {
    expect(csvEscape('ข้าว, "พิเศษ"')).toBe('"ข้าว, ""พิเศษ"""');
    expect(csvEscape("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(csvEscape(-12.5)).toBe("-12.5");
  });

  it("builds UTF-8 BOM CSV for food logs and body metrics", () => {
    const csv = buildFoodLogsCsv([
      {
        id: "1",
        user_id: "u1",
        eaten_at: "2026-12-20T05:14:00.000Z",
        source: "photo_ai",
        image_hash: null,
        image_path: null,
        meal_type: "Normal",
        menu_name: "ข้าวกะเพราอกไก่",
        kcal: 550,
        protein_g: 40,
        carb_g: 55,
        fat_g: 15,
        breakdown: null,
        is_favorite: true,
        eaten_at_source: "image_exif",
        ai_explanation: "เห็นข้าวสวยและอกไก่ผัดกะเพรา",
        note: null,
        created_at: "2026-12-20T05:14:00.000Z",
      },
    ]);
    expect(csv.startsWith("\uFEFFdate_bkk,time_bkk,menu_name")).toBe(true);
    expect(csv).toContain("2026-12-20,12:14,ข้าวกะเพราอกไก่");

    const bodyCsv = buildBodyMetricsCsv([
      {
        id: "b1",
        user_id: "u1",
        recorded_date: "2026-12-20",
        weight_kg: 71.4,
        body_fat_pct: 17.8,
        muscle_mass_kg: 33.2,
        lean_mass_kg: 58.7,
        note: null,
        created_at: "2026-12-20T05:00:00.000Z",
      },
    ]);
    expect(bodyCsv.startsWith("\uFEFFrecorded_date,weight_kg")).toBe(true);
    expect(bodyCsv).toContain("2026-12-20,71.4,17.8,33.2,58.7,");

    const json = buildBackupJson({
      exportedAt: "2026-12-20T05:14:00.000Z",
      scope: "all",
      foodLogs: [],
      bodyMetrics: [],
    });
    expect(JSON.parse(json).scope).toBe("all");
  });
});
