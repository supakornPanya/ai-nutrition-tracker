import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  aggregateSourceBreakdown,
  aggregateUserSummaries,
  buildDailyAiTrend,
  type AdminByokKeyRow,
  type AdminFoodSummaryRow,
  type AdminUserProfileRow,
  type AdminUserSummary,
  type DailyAiTrendSummary,
  type DailyAiUsageRow,
  type SourceBreakdownItem,
  type StorageUserStats,
} from "@/lib/admin-stats";
import { toBangkokDateKey } from "@/lib/date-bkk";
import {
  getServerAiGlobalDailyCap,
  getServerProviderAvailability,
} from "@/lib/env";
import { sanitizePostgrestSearchTerm } from "@/lib/security";
import type { AdminAuditLog, AiProvider } from "@/types/database";

export interface AdminOverviewData {
  todayBkkKey: string;
  kpis: {
    totalUsers: number;
    activeUsers7d: number;
    totalLogs: number;
    todayServerAiRequests: number;
    globalDailyCap: number;
    utilizationPct: number;
  };
  aiTrend: DailyAiTrendSummary;
  sourceBreakdown: SourceBreakdownItem[];
  storageSummary: {
    totalFiles: number;
    totalBytes: number;
  };
  maintenance: {
    expiredTokensCount: number;
    tokensTableReady: boolean;
    auditTableReady: boolean;
  };
  serverProviders: Record<AiProvider, boolean>;
  auditLogs: AdminAuditLog[];
}

export interface AdminUsersData {
  todayBkkKey: string;
  users: AdminUserSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function getFileSize(entry: { metadata?: Record<string, unknown> | null }): number {
  const raw = entry.metadata?.size;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : 0;
}

/**
 * Lists files under each user's folder inside the private `food-images` bucket.
 */
export async function fetchStorageStatsByUser(
  adminClient: SupabaseClient,
  userIds: string[]
): Promise<Map<string, StorageUserStats>> {
  const result = new Map<string, StorageUserStats>();
  if (userIds.length === 0) return result;

  const BATCH_SIZE = 8;
  for (let i = 0; i < userIds.length; i += BATCH_SIZE) {
    const batch = userIds.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (uid) => {
        try {
          const { data, error } = await adminClient.storage
            .from("food-images")
            .list(uid, { limit: 1000 });
          if (error || !data) {
            result.set(uid, { imageCount: 0, storageBytes: 0 });
            return;
          }
          let imageCount = 0;
          let storageBytes = 0;
          for (const item of data) {
            // Skip nested placeholder folders if any
            if (!item.id) continue;
            imageCount += 1;
            storageBytes += getFileSize(item);
          }
          result.set(uid, { imageCount, storageBytes });
        } catch {
          result.set(uid, { imageCount: 0, storageBytes: 0 });
        }
      })
    );
  }

  return result;
}

export async function getAdminOverviewData(
  adminClient: SupabaseClient
): Promise<AdminOverviewData> {
  const todayBkkKey = toBangkokDateKey(new Date());
  const globalCap = getServerAiGlobalDailyCap();
  const sevenDaysAgoIso = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000
  ).toISOString();
  const fourteenDaysAgoDate = toBangkokDateKey(
    new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
  );
  const nowIso = new Date().toISOString();

  const [profilesRes, foodsRes, usageRes, expiredRes, auditRes] =
    await Promise.all([
      adminClient
        .from("user_profiles")
        .select("user_id")
        .limit(5000),
      adminClient
        .from("food_logs")
        .select("user_id, source, eaten_at, created_at")
        .limit(20000),
      adminClient
        .from("system_ai_daily_usage")
        .select("usage_date, request_count")
        .gte("usage_date", fourteenDaysAgoDate)
        .order("usage_date", { ascending: true }),
      adminClient
        .from("consumed_fix_tokens")
        .select("nonce", { count: "exact", head: true })
        .lt("expires_at", nowIso),
      adminClient
        .from("admin_audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

  const userIds = (profilesRes.data ?? []).map(
    (p: { user_id: string }) => p.user_id
  );
  const foods = (foodsRes.data ?? []) as AdminFoodSummaryRow[];
  const usageRows = (usageRes.data ?? []) as DailyAiUsageRow[];

  const activeUsersSet = new Set<string>();
  for (const row of foods) {
    const ts = row.created_at ?? row.eaten_at;
    if (ts && ts >= sevenDaysAgoIso) {
      activeUsersSet.add(row.user_id);
    }
  }

  const aiTrend = buildDailyAiTrend(usageRows, todayBkkKey, globalCap, 14);
  const sourceBreakdown = aggregateSourceBreakdown(foods);

  const storageByUser = await fetchStorageStatsByUser(
    adminClient,
    userIds.slice(0, 200)
  );
  let totalFiles = 0;
  let totalBytes = 0;
  for (const stats of storageByUser.values()) {
    totalFiles += stats.imageCount;
    totalBytes += stats.storageBytes;
  }

  const tokensMissing =
    expiredRes.error?.code === "42P01" ||
    expiredRes.error?.code === "PGRST205";
  const auditMissing =
    auditRes.error?.code === "42P01" ||
    auditRes.error?.code === "PGRST205";

  return {
    todayBkkKey,
    kpis: {
      totalUsers: userIds.length,
      activeUsers7d: activeUsersSet.size,
      totalLogs: foods.length,
      todayServerAiRequests: aiTrend.todayCount,
      globalDailyCap: aiTrend.globalCap,
      utilizationPct: aiTrend.utilizationPct,
    },
    aiTrend,
    sourceBreakdown,
    storageSummary: {
      totalFiles,
      totalBytes,
    },
    maintenance: {
      expiredTokensCount: tokensMissing ? 0 : expiredRes.count ?? 0,
      tokensTableReady: !tokensMissing,
      auditTableReady: !auditMissing,
    },
    serverProviders: getServerProviderAvailability(),
    auditLogs: auditMissing ? [] : ((auditRes.data ?? []) as AdminAuditLog[]),
  };
}

export interface GetAdminUsersOptions {
  q?: string;
  role?: "all" | "admin" | "user";
  page?: number;
  limit?: number;
}

export async function getAdminUsersData(
  adminClient: SupabaseClient,
  options: GetAdminUsersOptions = {}
): Promise<AdminUsersData> {
  const todayBkkKey = toBangkokDateKey(new Date());
  const page = Math.max(1, Math.round(options.page ?? 1));
  const limit = Math.max(1, Math.min(50, Math.round(options.limit ?? 20)));
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  const roleFilter = options.role ?? "all";
  const sanitizedQ = options.q ? sanitizePostgrestSearchTerm(options.q) : "";

  let query = adminClient
    .from("user_profiles")
    .select(
      "user_id, email, role, daily_scan_count, last_scan_date, ai_provider, ai_model, created_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (roleFilter === "admin" || roleFilter === "user") {
    query = query.eq("role", roleFilter);
  }
  if (sanitizedQ) {
    query = query.ilike("email", `%${sanitizedQ}%`);
  }

  const { data: profilesRaw, count, error } = await query.range(from, to);
  if (error) {
    throw new Error(`Failed to fetch admin users: ${error.message}`);
  }

  const profiles = (profilesRaw ?? []) as AdminUserProfileRow[];
  const userIds = profiles.map((p) => p.user_id);

  let foodRows: AdminFoodSummaryRow[] = [];
  let byokRows: AdminByokKeyRow[] = [];
  let storageByUser = new Map<string, StorageUserStats>();

  if (userIds.length > 0) {
    const [foodsRes, byokRes, storageMap] = await Promise.all([
      adminClient
        .from("food_logs")
        .select("user_id, source, eaten_at, created_at")
        .in("user_id", userIds)
        .limit(20000),
      adminClient
        .from("user_ai_keys")
        .select("user_id, provider")
        .in("user_id", userIds),
      fetchStorageStatsByUser(adminClient, userIds),
    ]);

    foodRows = (foodsRes.data ?? []) as AdminFoodSummaryRow[];
    byokRows = (byokRes.data ?? []) as AdminByokKeyRow[];
    storageByUser = storageMap;
  }

  const total = count ?? profiles.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    todayBkkKey,
    users: aggregateUserSummaries(
      profiles,
      foodRows,
      byokRows,
      storageByUser,
      todayBkkKey,
      3
    ),
    total,
    page,
    limit,
    totalPages,
  };
}
