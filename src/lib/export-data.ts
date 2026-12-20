import { toBangkokDateKey } from "@/lib/date-bkk";
import { formatBkkTime } from "@/lib/ui-format";
import type { BodyMetric, FoodLog } from "@/types/database";

const UTF8_BOM = "\uFEFF";

export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  let str = String(value);
  if (/^[=+@]/.test(str) || /^-[^\d.]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildFoodLogsCsv(logs: FoodLog[]): string {
  const header = [
    "date_bkk",
    "time_bkk",
    "menu_name",
    "meal_type",
    "source",
    "eaten_at_source",
    "kcal",
    "protein_g",
    "carb_g",
    "fat_g",
    "is_favorite",
    "note",
    "ai_explanation",
    "eaten_at_iso",
  ];

  const rows = logs.map((log) => {
    const dateBkk = toBangkokDateKey(log.eaten_at);
    const timeBkk = formatBkkTime(log.eaten_at);
    return [
      dateBkk,
      timeBkk,
      log.menu_name,
      log.meal_type,
      log.source,
      log.eaten_at_source ?? "upload_now",
      log.kcal,
      log.protein_g,
      log.carb_g,
      log.fat_g,
      log.is_favorite ? "true" : "false",
      log.note ?? "",
      log.ai_explanation ?? "",
      log.eaten_at,
    ]
      .map(csvEscape)
      .join(",");
  });

  return `${UTF8_BOM}${[header.join(","), ...rows].join("\r\n")}`;
}

export function buildBodyMetricsCsv(metrics: BodyMetric[]): string {
  const header = [
    "recorded_date",
    "weight_kg",
    "body_fat_pct",
    "muscle_mass_kg",
    "lean_mass_kg",
    "note",
  ];

  const rows = metrics.map((m) =>
    [
      m.recorded_date,
      m.weight_kg,
      m.body_fat_pct ?? "",
      m.muscle_mass_kg ?? "",
      m.lean_mass_kg ?? "",
      m.note ?? "",
    ]
      .map(csvEscape)
      .join(",")
  );

  return `${UTF8_BOM}${[header.join(","), ...rows].join("\r\n")}`;
}

export function buildBackupJson(data: {
  exportedAt: string;
  scope: "all" | "food" | "body";
  foodLogs?: FoodLog[];
  bodyMetrics?: BodyMetric[];
}): string {
  return JSON.stringify(data, null, 2);
}
