import type { AiProvider, FoodSource, UserRole } from "@/types/database";

export interface DailyAiUsageRow {
  usage_date: string;
  request_count: number;
}

export interface DailyAiTrendPoint {
  dateKey: string;
  label: string;
  count: number;
}

export interface DailyAiTrendSummary {
  todayCount: number;
  globalCap: number;
  utilizationPct: number;
  points: DailyAiTrendPoint[];
}

export interface SourceBreakdownItem {
  source: FoodSource;
  count: number;
  pct: number;
}

export interface AdminUserProfileRow {
  user_id: string;
  email: string;
  role: UserRole;
  daily_scan_count: number;
  last_scan_date: string | null;
  ai_provider?: AiProvider;
  ai_model?: string;
  created_at: string;
}

export interface AdminFoodSummaryRow {
  user_id: string;
  source: FoodSource;
  eaten_at?: string;
  created_at?: string;
  image_path?: string | null;
}

export interface AdminByokKeyRow {
  user_id: string;
  provider: AiProvider;
}

export interface StorageUserStats {
  imageCount: number;
  storageBytes: number;
}

export interface AdminUserSummary {
  user_id: string;
  email: string;
  role: UserRole;
  effectiveDailyScans: number;
  dailyLimit: number;
  lastScanDate: string | null;
  aiProvider: AiProvider;
  byokProviders: AiProvider[];
  totalLogs: number;
  lastLogAt: string | null;
  imageCount: number;
  storageBytes: number;
  createdAt: string;
}

const ALL_FOOD_SOURCES: FoodSource[] = [
  "photo_ai",
  "barcode",
  "label_ai",
  "text_ai",
  "manual",
  "quick_add",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

function formatShortDayLabel(dateKey: string): string {
  const [, m, d] = dateKey.split("-").map(Number);
  return `${d}/${m}`;
}

/**
 * Builds a contiguous daily Server AI usage trend ending on `todayBkkKey`.
 * Missing days are filled with `0`.
 */
export function buildDailyAiTrend(
  usageRows: DailyAiUsageRow[],
  todayBkkKey: string,
  globalCap: number,
  days = 14
): DailyAiTrendSummary {
  const safeDays = Math.max(1, Math.min(90, Math.round(days)));
  const safeCap = Math.max(1, Math.round(globalCap));
  const byDate = new Map<string, number>();

  for (const row of usageRows) {
    if (!row.usage_date) continue;
    byDate.set(row.usage_date, Math.max(0, Math.round(row.request_count || 0)));
  }

  const points: DailyAiTrendPoint[] = [];
  for (let offset = -(safeDays - 1); offset <= 0; offset += 1) {
    const dateKey = shiftDateKey(todayBkkKey, offset);
    points.push({
      dateKey,
      label: formatShortDayLabel(dateKey),
      count: byDate.get(dateKey) ?? 0,
    });
  }

  const todayCount = byDate.get(todayBkkKey) ?? 0;
  const utilizationPct = Math.min(
    100,
    Math.round((todayCount / safeCap) * 100)
  );

  return {
    todayCount,
    globalCap: safeCap,
    utilizationPct,
    points,
  };
}

/**
 * Computes counts and percentage share across all 6 `FoodSource` values.
 */
export function aggregateSourceBreakdown(
  foodRows: Array<{ source: FoodSource }>
): SourceBreakdownItem[] {
  const counts = new Map<FoodSource, number>();
  for (const source of ALL_FOOD_SOURCES) {
    counts.set(source, 0);
  }
  for (const row of foodRows) {
    counts.set(row.source, (counts.get(row.source) ?? 0) + 1);
  }
  const total = foodRows.length;

  return ALL_FOOD_SOURCES.map((source) => {
    const count = counts.get(source) ?? 0;
    const pct = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
    return { source, count, pct };
  });
}

/**
 * Joins user profiles with aggregated food log counts, BYOK providers (never keys),
 * and per-user Storage stats.
 */
export function aggregateUserSummaries(
  profiles: AdminUserProfileRow[],
  foodRows: AdminFoodSummaryRow[],
  byokRows: AdminByokKeyRow[],
  storageByUser: Map<string, StorageUserStats>,
  todayBkkKey: string,
  dailyLimit = 3
): AdminUserSummary[] {
  const logsByUser = new Map<string, { count: number; lastLogAt: string | null }>();
  for (const row of foodRows) {
    const current = logsByUser.get(row.user_id) ?? {
      count: 0,
      lastLogAt: null,
    };
    current.count += 1;
    const ts = row.created_at ?? row.eaten_at ?? null;
    if (ts && (!current.lastLogAt || ts > current.lastLogAt)) {
      current.lastLogAt = ts;
    }
    logsByUser.set(row.user_id, current);
  }

  const byokByUser = new Map<string, Set<AiProvider>>();
  for (const row of byokRows) {
    let set = byokByUser.get(row.user_id);
    if (!set) {
      set = new Set<AiProvider>();
      byokByUser.set(row.user_id, set);
    }
    set.add(row.provider);
  }

  return profiles.map((p) => {
    const logStats = logsByUser.get(p.user_id) ?? { count: 0, lastLogAt: null };
    const storageStats = storageByUser.get(p.user_id) ?? {
      imageCount: 0,
      storageBytes: 0,
    };
    const effectiveDailyScans =
      p.last_scan_date === todayBkkKey ? Math.max(0, p.daily_scan_count) : 0;
    const byokProviders = Array.from(byokByUser.get(p.user_id) ?? []).sort();

    return {
      user_id: p.user_id,
      email: p.email,
      role: p.role === "admin" ? "admin" : "user",
      effectiveDailyScans,
      dailyLimit,
      lastScanDate: p.last_scan_date,
      aiProvider: p.ai_provider ?? "gemini",
      byokProviders,
      totalLogs: logStats.count,
      lastLogAt: logStats.lastLogAt,
      imageCount: storageStats.imageCount,
      storageBytes: storageStats.storageBytes,
      createdAt: p.created_at,
    };
  });
}

/**
 * Formats byte count into human-readable `B`, `KB`, or `MB`.
 */
export function formatBytes(bytes: number): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safe < 1024) {
    return `${Math.round(safe)} B`;
  }
  if (safe < 1024 * 1024) {
    return `${(safe / 1024).toFixed(1)} KB`;
  }
  return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
}
