"use client";

import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Plus,
  ScanBarcode,
  Share2,
  Sparkles,
  Star,
  Utensils,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import { AddFoodSheet } from "@/components/add-food-sheet";
import { AppShell } from "@/components/app-shell";
import { CompactDatePickerModal } from "@/components/compact-date-picker-modal";
import { FoodLogDetailModal } from "@/components/food-log-detail-modal";
import { MacroBadges } from "@/components/macro-badges";
import { MealShareCardModal } from "@/components/meal-share-card-modal";
import { MealListSkeleton } from "@/components/skeletons";
import { shiftBangkokDateKey } from "@/lib/calendar-stats";
import { getMondayWeekStartBkk, getWeekDateKeys } from "@/lib/date-bkk";
import { getDateSourceMeta } from "@/lib/date-source-ui";
import {
  formatBkkTime,
  formatThaiShortDate,
  getQuotaDisplay,
  getThaiWeekdayAndDay,
} from "@/lib/ui-format";
import { useDesktopShortcuts } from "@/lib/use-desktop-shortcuts";
import type { FoodLog, UserProfile } from "@/types/database";

interface DailyFoodLogProps {
  initialDateKey: string;
  todayKey: string;
  initialProfile: UserProfile | null;
  initialLogs: FoodLogWithSignedUrl[];
  initialLoggedDateKeys: string[];
  initialFavorites: FoodLog[];
  initialRecent: FoodLog[];
  openAddInitially?: boolean;
}

const SOURCE_LABEL: Record<FoodLog["source"], string> = {
  photo_ai: "Photo AI",
  text_ai: "Text AI",
  manual: "Manual",
  quick_add: "Quick Add",
  barcode: "บาร์โค้ด",
  label_ai: "ฉลาก AI",
};

export function DailyFoodLog({
  initialDateKey,
  todayKey,
  initialProfile,
  initialLogs,
  initialLoggedDateKeys,
  initialFavorites,
  initialRecent,
  openAddInitially = false,
}: DailyFoodLogProps) {
  const [dateKey, setDateKey] = useState(initialDateKey);
  const [profile, setProfile] = useState<UserProfile | null>(initialProfile);
  const [logs, setLogs] = useState<FoodLogWithSignedUrl[]>(initialLogs);
  const [loggedDateKeys, setLoggedDateKeys] = useState<string[]>(
    initialLoggedDateKeys
  );
  const [favorites, setFavorites] = useState<FoodLog[]>(initialFavorites);
  const [recent, setRecent] = useState<FoodLog[]>(initialRecent);
  const [loadingDay, setLoadingDay] = useState(false);

  const [showAddSheet, setShowAddSheet] = useState(openAddInitially);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedLog, setSelectedLog] = useState<FoodLogWithSignedUrl | null>(
    null
  );
  const [shareLog, setShareLog] = useState<FoodLogWithSignedUrl | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxUrl(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxUrl]);

  async function loadDate(nextDateKey: string) {
    setDateKey(nextDateKey);
    setLoadingDay(true);
    try {
      const res = await fetch(`/api/food-logs?date=${nextDateKey}`);
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        setLogs(data.logs);
        setLoggedDateKeys(data.loggedDateKeys);
        setFavorites(data.favorites);
        setRecent(data.recent);
      }
    } finally {
      setLoadingDay(false);
    }
  }

  async function handleToggleFavorite(log: FoodLogWithSignedUrl) {
    const nextFav = !log.is_favorite;
    setLogs((prev) =>
      prev.map((item) =>
        item.id === log.id ? { ...item, is_favorite: nextFav } : item
      )
    );
    await fetch(`/api/food-logs/${log.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_favorite: nextFav }),
    });
  }

  const quota = getQuotaDisplay(profile);
  const weekKeys = getWeekDateKeys(getMondayWeekStartBkk(dateKey));
  const loggedSet = new Set(loggedDateKeys);

  const totals = logs.reduce(
    (acc, item) => ({
      kcal: acc.kcal + item.kcal,
      protein: acc.protein + Number(item.protein_g),
      carb: acc.carb + Number(item.carb_g),
      fat: acc.fat + Number(item.fat_g),
    }),
    { kcal: 0, protein: 0, carb: 0, fat: 0 }
  );

  const targetKcal = profile?.target_kcal ?? 2200;
  const targetP = profile?.target_protein_g ?? 140;
  const targetC = profile?.target_carb_g ?? 220;
  const targetF = profile?.target_fat_g ?? 70;
  const kcalDiff = targetKcal - totals.kcal;
  const kcalPct = Math.min(
    100,
    Math.round((totals.kcal / Math.max(1, targetKcal)) * 100)
  );

  const macroCol = (
    label: string,
    cur: number,
    tgt: number,
    barColor: string
  ) => {
    const pct = Math.min(100, Math.round((cur / Math.max(1, tgt)) * 100));
    return (
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-ink-secondary">{label}</p>
        <p className="tnum flex items-baseline gap-0.5">
          <span className="text-base font-bold text-ink-primary">
            {Math.round(cur)}
          </span>
          <span className="text-[11px] text-ink-muted">/{tgt}g</span>
        </p>
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface-elevated">
          <div
            className={`h-full rounded-full ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  };

  useDesktopShortcuts({
    onPrevDay: () => void loadDate(shiftBangkokDateKey(dateKey, -1)),
    onNextDay: () => void loadDate(shiftBangkokDateKey(dateKey, 1)),
  });

  return (
    <AppShell
      onAddClick={() => setShowAddSheet(true)}
      quotaBadge={{ label: quota.label, exhausted: quota.exhausted }}
      isAdmin={initialProfile?.role === "admin"}
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start lg:gap-9">
        {/* Left Sticky Telemetry Column */}
        <div className="space-y-4 lg:sticky lg:top-8">
          {/* 1. Header — Tap date to open Compact Date Picker */}
          <header className="flex h-9 items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCalendar(true)}
                aria-label="เลือกวันที่เพื่อบันทึกหรือแก้ไข"
                className="flex items-center gap-1 text-lg font-bold text-ink-primary transition-opacity hover:opacity-80 lg:text-[22px]"
              >
                <span>{formatThaiShortDate(dateKey)}</span>
                <ChevronDown aria-hidden="true" className="h-4 w-4 text-ink-secondary" />
              </button>
              {dateKey !== todayKey && (
                <button
                  type="button"
                  onClick={() => void loadDate(todayKey)}
                  className="rounded-full bg-surface-elevated px-2.5 py-0.5 text-[10px] font-semibold text-ink-primary hover:border-border-accent"
                >
                  วันนี้
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  quota.exhausted ? "bg-rose" : "bg-teal"
                }`}
              />
              <span className="tnum">{quota.label}</span>
            </div>
          </header>

          {/* 2. 7-Day Weekly Strip with < > Week Navigation */}
          <section className="flex items-center gap-1 py-0.5 lg:rounded-2xl lg:border lg:border-border-subtle lg:bg-surface lg:p-1.5">
            <button
              type="button"
              onClick={() => void loadDate(shiftBangkokDateKey(dateKey, -7))}
              aria-label="สัปดาห์ก่อนหน้า"
              className="flex h-9 w-6 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-elevated hover:text-ink-primary"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="grid flex-1 grid-cols-7 gap-0.5">
              {weekKeys.map((k) => {
                const { weekday, dayNum } = getThaiWeekdayAndDay(k);
                const active = k === dateKey;
                const hasLogs = loggedSet.has(k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => void loadDate(k)}
                    className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition-colors ${
                      active
                        ? "bg-accent text-on-accent"
                        : hasLogs
                          ? "text-ink-secondary hover:bg-surface-elevated"
                          : "text-ink-muted opacity-55 hover:opacity-85"
                    }`}
                  >
                    <span
                      className={`text-[10px] ${
                        active ? "font-bold text-on-accent" : "font-medium"
                      }`}
                    >
                      {weekday}
                    </span>
                    <span
                      className={`tnum text-sm ${
                        active
                          ? "font-bold text-on-accent"
                          : "font-semibold text-ink-primary"
                      }`}
                    >
                      {dayNum}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`h-1 w-1 rounded-full ${
                        hasLogs
                          ? active
                            ? "bg-on-accent"
                            : "bg-ink-muted"
                          : "bg-transparent"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void loadDate(shiftBangkokDateKey(dateKey, 7))}
              aria-label="สัปดาห์ถัดไป"
              className="flex h-9 w-6 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-elevated hover:text-ink-primary"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </section>

          {/* 3. Hero Calorie & 3-Macro Card */}
          <section
            className={`space-y-3.5 rounded-[18px] border border-border-subtle bg-surface p-[18px] transition-opacity lg:p-5 ${
              loadingDay ? "opacity-60" : "opacity-100"
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="tnum flex items-baseline gap-1.5">
                <span className="text-[34px] font-bold leading-none tracking-tight text-ink-primary">
                  {totals.kcal.toLocaleString("en-US")}
                </span>
                <span className="text-[13px] font-medium text-ink-secondary">
                  / {targetKcal.toLocaleString("en-US")} kcal
                </span>
              </div>
              <span
                className={`tnum text-[13px] font-semibold ${
                  kcalDiff >= 0 ? "text-teal" : "text-rose"
                }`}
              >
                {kcalDiff >= 0
                  ? `เหลือ ${kcalDiff.toLocaleString("en-US")}`
                  : `เกิน ${Math.abs(kcalDiff).toLocaleString("en-US")}`}
              </span>
            </div>

            <div className="h-[7px] w-full overflow-hidden rounded-full bg-surface-elevated">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  kcalDiff < 0 ? "bg-rose" : "bg-accent"
                }`}
                style={{ width: `${kcalPct}%` }}
              />
            </div>

            <div className="border-t border-border-subtle pt-3.5">
              <div className="grid grid-cols-3 gap-3.5">
                {macroCol("โปรตีน", totals.protein, targetP, "bg-teal")}
                {macroCol("คาร์บ", totals.carb, targetC, "bg-amber")}
                {macroCol("ไขมัน", totals.fat, targetF, "bg-rose")}
              </div>
            </div>
          </section>

          {/* Desktop keyboard hint */}
          <p className="hidden rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-[11px] text-ink-muted lg:block">
            <span className="font-semibold text-ink-secondary">คีย์ลัด:</span>{" "}
            <kbd className="tnum rounded border border-border-subtle bg-surface-elevated px-1 py-0.5 text-[10px] font-semibold text-ink-primary">
              ←
            </kbd>{" "}
            /{" "}
            <kbd className="tnum rounded border border-border-subtle bg-surface-elevated px-1 py-0.5 text-[10px] font-semibold text-ink-primary">
              →
            </kbd>{" "}
            เปลี่ยนวัน ·{" "}
            <kbd className="tnum rounded border border-border-subtle bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-ink-primary">
              N
            </kbd>{" "}
            เพิ่มมื้ออาหาร
          </p>
        </div>

        {/* 4. Right Fluid Column — Hairline Meal Timeline */}
        <section className="min-w-0 pt-2 lg:pt-0">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-sm font-bold text-ink-primary lg:text-lg">
                มื้ออาหารวันนี้
              </h2>
              <span className="tnum text-xs font-medium text-ink-muted">
                {loadingDay ? "…" : `${logs.length} รายการ`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddSheet(true)}
              className="hidden items-center gap-1.5 rounded-[10px] border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:border-border-accent lg:inline-flex"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              <span>เพิ่มมื้อ</span>
            </button>
          </div>

          {loadingDay ? (
            <MealListSkeleton count={3} />
          ) : logs.length === 0 ? (
            <div className="mt-2 rounded-2xl border border-border-subtle bg-surface px-4 py-8 text-center lg:py-14">
              <p className="text-xs font-medium text-ink-secondary lg:text-sm">
                ยังไม่มีรายการอาหารในวันนี้
              </p>
              <button
                type="button"
                onClick={() => setShowAddSheet(true)}
                className="mt-3 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-accent"
              >
                + เพิ่มมื้อแรก
              </button>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle border-t border-border-subtle">
              {logs.map((log) => {
                const dateMeta = getDateSourceMeta(log.eaten_at_source);
                return (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-2.5 py-3 lg:items-center lg:gap-4 lg:py-3.5"
                  >
                    <span className="tnum w-10 shrink-0 pt-3 text-xs font-medium text-ink-muted lg:w-11 lg:pt-0">
                      {formatBkkTime(log.eaten_at)}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        log.signed_image_url
                          ? setLightboxUrl(log.signed_image_url)
                          : setSelectedLog(log)
                      }
                      aria-label={
                        log.signed_image_url ? "ดูรูปอาหาร" : log.menu_name
                      }
                      className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-surface-elevated lg:mt-0 lg:h-14 lg:w-14"
                    >
                      {log.signed_image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={log.signed_image_url}
                          alt={log.menu_name}
                          className="h-full w-full object-cover"
                        />
                      ) : log.source === "barcode" ? (
                        <ScanBarcode className="h-4 w-4 text-ink-muted" />
                      ) : log.source === "label_ai" ? (
                        <FileText className="h-4 w-4 text-ink-muted" />
                      ) : log.source === "text_ai" ? (
                        <Sparkles className="h-4 w-4 text-ink-muted" />
                      ) : log.source === "photo_ai" ? (
                        <Camera className="h-4 w-4 text-ink-muted" />
                      ) : (
                        <Utensils className="h-4 w-4 text-ink-muted" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedLog(log)}
                      className="min-w-0 flex-1 space-y-1 text-left lg:space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-ink-primary">
                          {log.menu_name}
                        </span>
                        {log.is_favorite && (
                          <Star className="h-3 w-3 shrink-0 fill-amber text-amber" />
                        )}
                        {log.meal_type === "Buffet" && (
                          <span className="shrink-0 rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-semibold text-amber">
                            Buffet
                          </span>
                        )}
                      </div>

                      <div className="max-w-sm">
                        <MacroBadges
                          protein={log.protein_g}
                          carb={log.carb_g}
                          fat={log.fat_g}
                          showBar
                        />
                      </div>

                      <p className="truncate text-[10px] text-ink-muted lg:text-[11px]">
                        {SOURCE_LABEL[log.source]} · {dateMeta.shortLabel}
                      </p>
                    </button>

                    <div className="flex shrink-0 flex-col items-end gap-1 lg:flex-row lg:items-center lg:gap-4">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="tnum text-right"
                      >
                        <span className="block text-[15px] font-bold leading-tight text-ink-primary lg:text-[17px]">
                          {log.kcal}
                        </span>
                        <span className="block text-[10px] text-ink-muted">
                          kcal
                        </span>
                      </button>
                      <div className="flex items-center gap-0.5 lg:gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShareLog(log)}
                          aria-label="แชร์เมนูนี้"
                          className="p-1 text-ink-muted hover:text-ink-primary lg:rounded-lg lg:border lg:border-border-subtle lg:bg-surface lg:p-2"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(log)}
                          aria-label="ปักดาว"
                          className="p-1 text-ink-muted hover:text-amber lg:rounded-lg lg:border lg:border-border-subtle lg:bg-surface lg:p-2"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              log.is_favorite ? "fill-amber text-amber" : ""
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Compact Date Picker Modal (for Log/Edit tab) */}
      {showCalendar && (
        <CompactDatePickerModal
          selectedDateKey={dateKey}
          todayKey={todayKey}
          onSelectDate={(nextKey) => void loadDate(nextKey)}
          onClose={() => setShowCalendar(false)}
        />
      )}

      {/* Add Food Sheet */}
      {showAddSheet && (
        <AddFoodSheet
          quotaLabel={quota.label}
          quotaExhausted={quota.exhausted}
          defaultDateKey={dateKey}
          todayKey={todayKey}
          favorites={favorites}
          recent={recent}
          onClose={() => setShowAddSheet(false)}
          onSaved={(_savedLog, usedAiQuota) => {
            setShowAddSheet(false);
            if (usedAiQuota && profile && profile.role !== "admin") {
              setProfile({
                ...profile,
                daily_scan_count: quota.used + 1,
                last_scan_date: todayKey,
              });
            }
            void loadDate(dateKey);
          }}
        />
      )}

      {/* Shared Detail / Ingredient Editor / Delete Modal */}
      {selectedLog && (
        <FoodLogDetailModal
          log={selectedLog}
          onClose={() => setSelectedLog(null)}
          onUpdated={(updated) => {
            setLogs((prev) =>
              prev.map((l) => (l.id === updated.id ? updated : l))
            );
            setSelectedLog(null);
          }}
          onDeleted={(id) => {
            setLogs((prev) => prev.filter((l) => l.id !== id));
            setSelectedLog(null);
          }}
          onShare={(logToShare) => setShareLog(logToShare)}
          onZoomImage={(url) => setLightboxUrl(url)}
        />
      )}

      {/* Strava-style Share Card Modal */}
      {shareLog && (
        <MealShareCardModal
          log={shareLog}
          onClose={() => setShareLog(null)}
        />
      )}

      {/* Full-screen Image Lightbox */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ดูรูปอาหาร"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center overscroll-contain bg-black/90 p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="ปิดรูปภาพ"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxUrl}
            alt="ภาพอาหาร"
            className="max-h-[85dvh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </AppShell>
  );
}
