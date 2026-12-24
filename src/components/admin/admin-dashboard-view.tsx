"use client";

import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Database,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AdminUserDrawer } from "@/components/admin/admin-user-drawer";
import { AppShell } from "@/components/app-shell";
import type { AdminOverviewData, AdminUsersData } from "@/lib/admin-data";
import { formatBytes, type AdminUserSummary } from "@/lib/admin-stats";
import { formatBkkTime, formatThaiShortDate } from "@/lib/ui-format";
import type { AdminAuditAction, FoodSource, UserRole } from "@/types/database";

type AdminTab = "overview" | "users" | "system";

interface AdminDashboardViewProps {
  initialOverview: AdminOverviewData;
  initialUsers: AdminUsersData;
  currentUserId: string;
  primaryAdminEmail: string | null;
}

const SOURCE_LABEL: Record<FoodSource, string> = {
  photo_ai: "Photo AI",
  barcode: "บาร์โค้ด",
  label_ai: "ฉลาก AI",
  text_ai: "Text AI",
  manual: "Manual",
  quick_add: "Quick Add",
};

const SOURCE_BAR_CLASS: Record<FoodSource, string> = {
  photo_ai: "bg-teal",
  barcode: "bg-amber",
  label_ai: "bg-rose",
  text_ai: "bg-ink-primary",
  manual: "bg-ink-secondary",
  quick_add: "bg-ink-muted",
};

const AUDIT_ACTION_LABEL: Record<AdminAuditAction, string> = {
  role_change: "เปลี่ยน Role",
  quota_reset: "รีเซ็ตโควตา",
  cleanup_tokens: "ล้าง Token หมดอายุ",
};

export function AdminDashboardView({
  initialOverview,
  initialUsers,
  currentUserId,
  primaryAdminEmail,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [overview, setOverview] = useState<AdminOverviewData>(initialOverview);
  const [usersData, setUsersData] = useState<AdminUsersData>(initialUsers);

  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  // Users filter/pagination state
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "user">("all");
  const [page, setPage] = useState(1);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserSummary | null>(
    null
  );

  // Action states
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmRoleChange, setConfirmRoleChange] = useState<{
    user: AdminUserSummary;
    nextRole: UserRole;
  } | null>(null);
  const [cleaningTokens, setCleaningTokens] = useState(false);

  const normalizedPrimary = primaryAdminEmail?.trim().toLowerCase() ?? "";

  const showToast = useCallback((ok: boolean, text: string) => {
    setToast({ ok, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const fetchOverview = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok) {
      setOverview(data as AdminOverviewData);
    }
  }, []);

  const fetchUsers = useCallback(
    async (opts?: {
      q?: string;
      role?: "all" | "admin" | "user";
      page?: number;
    }) => {
      const qVal = opts?.q ?? query;
      const rVal = opts?.role ?? roleFilter;
      const pVal = opts?.page ?? page;

      setLoadingUsers(true);
      try {
        const params = new URLSearchParams({
          role: rVal,
          page: String(pVal),
          limit: "20",
        });
        if (qVal.trim()) params.set("q", qVal.trim());
        const res = await fetch(`/api/admin/users?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          setUsersData(data as AdminUsersData);
        } else {
          showToast(false, "ไม่สามารถโหลดรายชื่อผู้ใช้ได้");
        }
      } catch {
        showToast(false, "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
      } finally {
        setLoadingUsers(false);
      }
    },
    [page, query, roleFilter, showToast]
  );

  async function handleRefreshAll() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all([fetchOverview(), fetchUsers()]);
      showToast(true, "อัปเดตข้อมูลล่าสุดแล้ว");
    } catch {
      showToast(false, "รีเฟรชข้อมูลไม่สำเร็จ");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    await fetchUsers({ q: query, page: 1 });
  }

  async function handleRoleFilter(nextRole: "all" | "admin" | "user") {
    setRoleFilter(nextRole);
    setPage(1);
    await fetchUsers({ role: nextRole, page: 1 });
  }

  async function handlePageChange(nextPage: number) {
    setPage(nextPage);
    await fetchUsers({ page: nextPage });
  }

  async function handleResetQuota(user: AdminUserSummary) {
    if (busyUserId) return;
    setBusyUserId(user.user_id);
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(user.user_id)}/reset-quota`,
        { method: "POST" }
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        showToast(true, `รีเซ็ตโควตาให้ ${user.email} เรียบร้อย`);
        await Promise.all([fetchUsers(), fetchOverview()]);
      } else {
        showToast(false, "รีเซ็ตโควตาไม่สำเร็จ");
      }
    } catch {
      showToast(false, "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleConfirmRoleChange() {
    if (!confirmRoleChange || busyUserId) return;
    const { user, nextRole } = confirmRoleChange;
    setBusyUserId(user.user_id);
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(user.user_id)}/role`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: nextRole }),
        }
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        showToast(true, `เปลี่ยน Role ของ ${user.email} เป็น ${nextRole} แล้ว`);
        setConfirmRoleChange(null);
        await Promise.all([fetchUsers(), fetchOverview()]);
      } else if (data?.code === "SELF_DEMOTION") {
        showToast(false, "ไม่สามารถลดสิทธิ์บัญชีของตัวเองได้");
      } else if (data?.code === "PRIMARY_ADMIN_PROTECTED") {
        showToast(false, "ไม่สามารถลดสิทธิ์บัญชี ADMIN_EMAIL หลักได้");
      } else {
        showToast(false, "เปลี่ยน Role ไม่สำเร็จ");
      }
    } catch {
      showToast(false, "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleCleanupTokens() {
    if (cleaningTokens) return;
    setCleaningTokens(true);
    try {
      const res = await fetch("/api/admin/maintenance/cleanup-tokens", {
        method: "POST",
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        showToast(
          true,
          data.tableMissing
            ? "ยังไม่ได้สร้างตาราง consumed_fix_tokens (Migration 005)"
            : `ล้าง Token ที่หมดอายุแล้ว ${data.deletedCount} รายการ`
        );
        await fetchOverview();
      } else {
        showToast(false, "ล้าง Token ไม่สำเร็จ");
      }
    } catch {
      showToast(false, "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
    } finally {
      setCleaningTokens(false);
    }
  }

  const maxTrendCount = Math.max(
    1,
    ...overview.aiTrend.points.map((p) => p.count)
  );

  return (
    <AppShell isAdmin={true}>
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-surface">
            <ShieldCheck aria-hidden="true" className="h-5 w-5 text-teal" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight text-ink-primary lg:text-[22px]">
              Admin Dashboard
            </h1>
            <p className="text-[11px] text-ink-muted">
              วันที่ระบบ (BKK): <span className="tnum">{overview.todayBkkKey}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={refreshing}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-border-accent hover:text-ink-primary disabled:opacity-50"
        >
          <RefreshCw
            aria-hidden="true"
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          <span>รีเฟรช</span>
        </button>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            toast.ok
              ? "border-teal/35 bg-teal/10 text-teal"
              : "border-rose/35 bg-rose/10 text-rose"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label="หมวดหมู่ Admin Dashboard"
        className="grid grid-cols-3 gap-1 rounded-xl border border-border-subtle bg-surface p-1 lg:max-w-lg"
      >
        {(
          [
            { id: "overview", label: "ภาพรวม & AI" },
            { id: "users", label: "ผู้ใช้" },
            { id: "system", label: "ระบบ & Audit Log" },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`h-9 rounded-lg px-2 text-[11px] font-semibold transition-colors sm:text-xs ${
                active
                  ? "bg-accent text-on-accent"
                  : "text-ink-secondary hover:bg-surface-elevated hover:text-ink-primary"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & AI */}
      {activeTab === "overview" && (
        <div className="space-y-4 lg:space-y-6">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <div className="space-y-1.5 rounded-2xl border border-border-subtle bg-surface p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                <Users aria-hidden="true" className="h-3.5 w-3.5" />
                <span>ผู้ใช้ทั้งหมด</span>
              </div>
              <p className="tnum text-2xl font-bold text-ink-primary">
                {overview.kpis.totalUsers.toLocaleString("en-US")}
              </p>
            </div>

            <div className="space-y-1.5 rounded-2xl border border-border-subtle bg-surface p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                <Activity aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Active 7 วัน</span>
              </div>
              <p className="tnum text-2xl font-bold text-ink-primary">
                {overview.kpis.activeUsers7d.toLocaleString("en-US")}
              </p>
            </div>

            <div className="space-y-1.5 rounded-2xl border border-border-subtle bg-surface p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Server AI วันนี้</span>
              </div>
              <div className="flex items-baseline gap-1">
                <p className="tnum text-2xl font-bold text-ink-primary">
                  {overview.kpis.todayServerAiRequests}
                </p>
                <span className="tnum text-xs text-ink-muted">
                  / {overview.kpis.globalDailyCap}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                <div
                  className={`h-full rounded-full ${
                    overview.kpis.utilizationPct >= 90
                      ? "bg-rose"
                      : overview.kpis.utilizationPct >= 70
                        ? "bg-amber"
                        : "bg-teal"
                  }`}
                  style={{ width: `${overview.kpis.utilizationPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-2xl border border-border-subtle bg-surface p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                <Database aria-hidden="true" className="h-3.5 w-3.5" />
                <span>มื้ออาหารทั้งหมด</span>
              </div>
              <p className="tnum text-2xl font-bold text-ink-primary">
                {overview.kpis.totalLogs.toLocaleString("en-US")}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-6">
            {/* 14-day AI Usage Chart */}
            <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 lg:p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-ink-primary">
                    ยอดใช้ Server AI ย้อนหลัง 14 วัน
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    Global Daily Cap: {overview.aiTrend.globalCap} ครั้ง/วัน
                  </p>
                </div>
                <span className="tnum rounded-full bg-surface-elevated px-2.5 py-1 text-[11px] font-semibold text-ink-secondary">
                  วันนี้ {overview.aiTrend.utilizationPct}%
                </span>
              </div>

              <div className="grid h-44 grid-cols-14 items-end gap-1.5 pt-4">
                {overview.aiTrend.points.map((pt, idx) => {
                  const heightPct =
                    pt.count > 0
                      ? Math.max(8, Math.round((pt.count / maxTrendCount) * 100))
                      : 2;
                  const isToday = idx === overview.aiTrend.points.length - 1;
                  return (
                    <div
                      key={pt.dateKey}
                      className="flex h-full flex-col items-center justify-end gap-1.5"
                      title={`${pt.dateKey}: ${pt.count} ครั้ง`}
                    >
                      <span className="tnum text-[9px] text-ink-muted">
                        {pt.count > 0 ? pt.count : ""}
                      </span>
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          pt.count === 0
                            ? "bg-surface-elevated"
                            : isToday
                              ? "bg-teal"
                              : "bg-accent/70"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                      <span
                        className={`tnum text-[9px] ${
                          isToday
                            ? "font-bold text-ink-primary"
                            : "text-ink-muted"
                        }`}
                      >
                        {pt.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Food Source Breakdown + Storage */}
            <div className="space-y-4">
              <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4 lg:p-5">
                <h2 className="text-sm font-bold text-ink-primary">
                  สัดส่วนช่องทางบันทึกอาหาร
                </h2>
                <div className="space-y-2.5">
                  {overview.sourceBreakdown.map((item) => (
                    <div key={item.source} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink-secondary">
                          {SOURCE_LABEL[item.source]}
                        </span>
                        <span className="tnum font-semibold text-ink-primary">
                          {item.count.toLocaleString("en-US")} ({item.pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                        <div
                          className={`h-full rounded-full ${SOURCE_BAR_CLASS[item.source]}`}
                          style={{ width: `${Math.min(100, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 lg:p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-elevated text-ink-primary">
                    <HardDrive aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-ink-primary">
                      Storage: food-images
                    </p>
                    <p className="tnum text-[11px] text-ink-muted">
                      {overview.storageSummary.totalFiles.toLocaleString("en-US")}{" "}
                      ไฟล์
                    </p>
                  </div>
                </div>
                <p className="tnum text-base font-bold text-ink-primary">
                  {formatBytes(overview.storageSummary.totalBytes)}
                </p>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USERS */}
      {activeTab === "users" && (
        <div className="space-y-4">
          {/* Search + Filter */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-1 items-center gap-2 sm:max-w-sm"
            >
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ค้นหาอีเมลผู้ใช้..."
                  className="h-10 w-full rounded-xl border border-border-subtle bg-surface pl-9 pr-3 text-xs text-ink-primary placeholder:text-ink-muted focus:border-border-accent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-10 rounded-xl bg-surface-elevated px-3.5 text-xs font-semibold text-ink-primary hover:opacity-90"
              >
                ค้นหา
              </button>
            </form>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "all", label: "ทั้งหมด" },
                  { id: "admin", label: "Admin" },
                  { id: "user", label: "User" },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => void handleRoleFilter(chip.id)}
                  className={`h-8 rounded-full border px-3 text-[11px] font-semibold transition-colors ${
                    roleFilter === chip.id
                      ? "border-accent bg-accent text-on-accent"
                      : "border-border-subtle bg-surface text-ink-secondary hover:border-border-accent hover:text-ink-primary"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Users Table / Cards */}
          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-border-subtle bg-canvas/60 text-[11px] font-semibold text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">ผู้ใช้</th>
                    <th className="px-3 py-3">Role</th>
                    <th className="px-3 py-3">โควตาวันนี้</th>
                    <th className="px-3 py-3">BYOK</th>
                    <th className="px-3 py-3">มื้อ / รูป</th>
                    <th className="px-4 py-3 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y divide-border-subtle transition-opacity ${
                    loadingUsers ? "opacity-55" : "opacity-100"
                  }`}
                >
                  {usersData.users.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-xs text-ink-muted"
                      >
                        ไม่พบผู้ใช้ตามเงื่อนไขที่ค้นหา
                      </td>
                    </tr>
                  ) : (
                    usersData.users.map((u) => {
                      const isSelf = u.user_id === currentUserId;
                      const isPrimary =
                        Boolean(normalizedPrimary) &&
                        u.email.trim().toLowerCase() === normalizedPrimary;
                      const nextRole: UserRole =
                        u.role === "admin" ? "user" : "admin";
                      const roleLocked =
                        u.role === "admin" && (isSelf || isPrimary);
                      const isBusy = busyUserId === u.user_id;

                      return (
                        <tr
                          key={u.user_id}
                          className="transition-colors hover:bg-surface-elevated/40"
                        >
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setSelectedUser(u)}
                              className="text-left hover:underline"
                            >
                              <p className="font-semibold text-ink-primary">
                                {u.email}
                              </p>
                              <p className="tnum text-[10px] text-ink-muted">
                                {isSelf ? "บัญชีของคุณ · " : ""}
                                {isPrimary ? "Primary Admin · " : ""}
                                สมัคร {formatThaiShortDate(u.createdAt.slice(0, 10))}
                              </p>
                            </button>
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                u.role === "admin"
                                  ? "bg-teal/15 text-teal"
                                  : "bg-surface-elevated text-ink-secondary"
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="tnum px-3 py-3 font-semibold text-ink-primary">
                            {u.role === "admin"
                              ? "ไม่จำกัด"
                              : `${u.effectiveDailyScans}/${u.dailyLimit}`}
                          </td>
                          <td className="px-3 py-3">
                            {u.byokProviders.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {u.byokProviders.map((prov) => (
                                  <span
                                    key={prov}
                                    className="rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ink-secondary"
                                  >
                                    {prov}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                          <td className="tnum px-3 py-3 text-ink-secondary">
                            <p>{u.totalLogs.toLocaleString("en-US")} มื้อ</p>
                            <p className="text-[10px] text-ink-muted">
                              {u.imageCount} รูป ({formatBytes(u.storageBytes)})
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedUser(u)}
                                className="rounded-lg border border-border-subtle bg-canvas px-2.5 py-1.5 text-[11px] font-semibold text-ink-secondary hover:border-border-accent hover:text-ink-primary"
                              >
                                ดู
                              </button>
                              <button
                                type="button"
                                disabled={isBusy || u.role === "admin"}
                                onClick={() => void handleResetQuota(u)}
                                title={
                                  u.role === "admin"
                                    ? "Admin ไม่จำกัดโควตา"
                                    : "รีเซ็ตโควตาวันนี้เป็น 0"
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-canvas px-2.5 py-1.5 text-[11px] font-semibold text-ink-secondary hover:border-border-accent hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <RotateCcw
                                  aria-hidden="true"
                                  className="h-3 w-3"
                                />
                                <span>รีเซ็ต</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy || roleLocked}
                                onClick={() =>
                                  setConfirmRoleChange({ user: u, nextRole })
                                }
                                title={
                                  roleLocked
                                    ? isSelf
                                      ? "ไม่สามารถลดสิทธิ์ตัวเองได้"
                                      : "ไม่สามารถลดสิทธิ์ ADMIN_EMAIL หลักได้"
                                    : `เปลี่ยน Role เป็น ${nextRole}`
                                }
                                className="rounded-lg border border-border-subtle bg-canvas px-2.5 py-1.5 text-[11px] font-semibold text-ink-secondary hover:border-border-accent hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                {u.role === "admin" ? "ลดเป็น User" : "ตั้ง Admin"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex items-center justify-between border-t border-border-subtle px-4 py-3 text-[11px] text-ink-muted">
              <span className="tnum">
                ทั้งหมด {usersData.total.toLocaleString("en-US")} คน · หน้า{" "}
                {usersData.page}/{usersData.totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={usersData.page <= 1 || loadingUsers}
                  onClick={() => void handlePageChange(usersData.page - 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-canvas text-ink-primary disabled:opacity-40"
                  aria-label="หน้าก่อนหน้า"
                >
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={
                    usersData.page >= usersData.totalPages || loadingUsers
                  }
                  onClick={() => void handlePageChange(usersData.page + 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-canvas text-ink-primary disabled:opacity-40"
                  aria-label="หน้าถัดไป"
                >
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SYSTEM & AUDIT LOG */}
      {activeTab === "system" && (
        <div className="space-y-4 lg:space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Token Cleanup Card */}
            <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4 lg:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-ink-primary">
                    บำรุงรักษา consumed_fix_tokens
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    ลบ nonce ที่หมดอายุแล้วเพื่อลดขนาดฐานข้อมูล
                  </p>
                </div>
                <span className="tnum rounded-full bg-surface-elevated px-2.5 py-1 text-xs font-bold text-ink-primary">
                  {overview.maintenance.tokensTableReady
                    ? `${overview.maintenance.expiredTokensCount} หมดอายุ`
                    : "ยังไม่พร้อม"}
                </span>
              </div>

              {!overview.maintenance.tokensTableReady && (
                <p className="rounded-xl border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] text-amber">
                  ยังไม่พบตาราง consumed_fix_tokens กรุณารัน Migration 005
                </p>
              )}

              <button
                type="button"
                disabled={cleaningTokens || !overview.maintenance.tokensTableReady}
                onClick={() => void handleCleanupTokens()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-45"
              >
                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                <span>
                  {cleaningTokens ? "กำลังล้าง..." : "ล้าง Token หมดอายุ"}
                </span>
              </button>
            </section>

            {/* Server AI Keys Status */}
            <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4 lg:p-5">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-ink-primary">
                  สถานะ Server AI Providers
                </h2>
                <p className="text-[11px] text-ink-muted">
                  Global Daily Cap:{" "}
                  <span className="tnum font-semibold text-ink-primary">
                    {overview.kpis.globalDailyCap}
                  </span>{" "}
                  ครั้ง/วัน (แสดงเฉพาะสถานะ ไม่เปิดเผย API Key)
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(["gemini", "openai", "anthropic"] as const).map((prov) => {
                  const configured = overview.serverProviders[prov];
                  return (
                    <div
                      key={prov}
                      className="rounded-xl border border-border-subtle bg-canvas px-3 py-2.5 text-center"
                    >
                      <p className="text-[11px] font-bold uppercase text-ink-primary">
                        {prov}
                      </p>
                      <p
                        className={`mt-0.5 text-[10px] font-semibold ${
                          configured ? "text-teal" : "text-ink-muted"
                        }`}
                      >
                        {configured ? "Configured" : "Not Set"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Audit Log */}
          <section className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3.5 lg:px-5">
              <h2 className="text-sm font-bold text-ink-primary">
                Audit Log ล่าสุด (30 รายการ)
              </h2>
              {!overview.maintenance.auditTableReady && (
                <span className="rounded-full bg-amber/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber">
                  กรุณารัน Migration 006
                </span>
              )}
            </div>

            {overview.auditLogs.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-ink-muted">
                {overview.maintenance.auditTableReady
                  ? "ยังไม่มีประวัติการดำเนินการของแอดมิน"
                  : "ยังไม่พบตาราง admin_audit_logs กรุณารัน supabase/migrations/006_admin_audit_logs.sql"}
              </p>
            ) : (
              <div className="divide-y divide-border-subtle">
                {overview.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between lg:px-5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-surface-elevated px-2 py-0.5 text-[10px] font-bold text-ink-primary">
                          {AUDIT_ACTION_LABEL[log.action]}
                        </span>
                        <span className="truncate text-xs font-medium text-ink-secondary">
                          โดย {log.admin_email}
                        </span>
                        {log.target_email && (
                          <span className="truncate text-xs text-ink-muted">
                            → {log.target_email}
                          </span>
                        )}
                      </div>
                      {log.details && (
                        <p className="tnum text-[10px] text-ink-muted">
                          {JSON.stringify(log.details)}
                        </p>
                      )}
                    </div>
                    <span className="tnum shrink-0 text-[11px] text-ink-muted">
                      {formatThaiShortDate(log.created_at.slice(0, 10))} ·{" "}
                      {formatBkkTime(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Confirm Role Change Modal */}
      {confirmRoleChange && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ยืนยันการเปลี่ยน Role"
          onClick={() => setConfirmRoleChange(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-border-subtle bg-surface p-5"
          >
            <h2 className="text-base font-bold text-ink-primary">
              ยืนยันการเปลี่ยนสิทธิ์
            </h2>
            <p className="text-xs leading-relaxed text-ink-secondary">
              ต้องการเปลี่ยน Role ของ{" "}
              <span className="font-bold text-ink-primary">
                {confirmRoleChange.user.email}
              </span>{" "}
              จาก{" "}
              <span className="font-bold uppercase">
                {confirmRoleChange.user.role}
              </span>{" "}
              เป็น{" "}
              <span className="font-bold uppercase text-teal">
                {confirmRoleChange.nextRole}
              </span>{" "}
              ใช่หรือไม่? การกระทำนี้จะถูกบันทึกลง Audit Log
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRoleChange(null)}
                className="h-9 rounded-xl border border-border-subtle bg-canvas px-4 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={busyUserId === confirmRoleChange.user.user_id}
                onClick={() => void handleConfirmRoleChange()}
                className="h-9 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
              >
                ยืนยัน
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Drill-down Drawer */}
      {selectedUser && (
        <AdminUserDrawer
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
        />
      )}
    </AppShell>
  );
}
