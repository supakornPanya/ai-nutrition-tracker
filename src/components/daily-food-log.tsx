"use client";

import {
  Camera,
  ChevronDown,
  Expand,
  FileText,
  ScanBarcode,
  Search,
  Sparkles,
  Star,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import { AddFoodSheet } from "@/components/add-food-sheet";
import { AppShell } from "@/components/app-shell";
import { getMondayWeekStartBkk, getWeekDateKeys } from "@/lib/date-bkk";
import { getDateSourceMeta } from "@/lib/date-source-ui";
import {
  bkkDatetimeLocalToIso,
  formatBkkTime,
  formatThaiShortDate,
  getQuotaDisplay,
  getThaiWeekdayAndDay,
  toBkkDatetimeLocalValue,
} from "@/lib/ui-format";
import type { FoodLog, UserProfile } from "@/types/database";

interface DailyFoodLogProps {
  initialDateKey: string;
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
  const [selectedLog, setSelectedLog] = useState<FoodLogWithSignedUrl | null>(
    null
  );
  const [editDraft, setEditDraft] = useState<{
    menu_name: string;
    kcal: number;
    protein_g: number;
    carb_g: number;
    fat_g: number;
    eaten_local: string;
    initial_eaten_local: string;
  } | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);

  function openLogDetail(log: FoodLogWithSignedUrl) {
    const localVal = toBkkDatetimeLocalValue(log.eaten_at);
    setSelectedLog(log);
    setEditDraft({
      menu_name: log.menu_name,
      kcal: log.kcal,
      protein_g: log.protein_g,
      carb_g: log.carb_g,
      fat_g: log.fat_g,
      eaten_local: localVal,
      initial_eaten_local: localVal,
    });
  }

  function closeLogDetail() {
    setSelectedLog(null);
    setEditDraft(null);
  }

  async function loadDate(nextDateKey: string) {
    setDateKey(nextDateKey);
    setLoadingDay(true);
    try {
      const res = await fetch(`/api/food-logs?date=${nextDateKey}`);
      const data = await res.json();
      if (data.ok) {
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

  async function handleUpdateSelected() {
    if (!selectedLog || !editDraft || mutating) return;
    setMutating(true);
    try {
      const timeChanged = editDraft.eaten_local !== editDraft.initial_eaten_local;
      const res = await fetch(`/api/food-logs/${selectedLog.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menu_name: editDraft.menu_name.trim() || selectedLog.menu_name,
          kcal: Math.max(0, Math.round(editDraft.kcal)),
          protein_g: Math.max(0, editDraft.protein_g),
          carb_g: Math.max(0, editDraft.carb_g),
          fat_g: Math.max(0, editDraft.fat_g),
          ...(timeChanged
            ? {
                eaten_at: bkkDatetimeLocalToIso(editDraft.eaten_local),
                eaten_at_source: "manual" as const,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (data.ok && data.log) {
        setLogs((prev) =>
          prev.map((l) =>
            l.id === selectedLog.id
              ? { ...data.log, signed_image_url: l.signed_image_url }
              : l
          )
        );
        setSelectedLog(null);
        setEditDraft(null);
      }
    } finally {
      setMutating(false);
    }
  }

  async function handleDeleteSelected() {
    if (!selectedLog || mutating) return;
    setMutating(true);
    try {
      const res = await fetch(`/api/food-logs/${selectedLog.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setLogs((prev) => prev.filter((l) => l.id !== selectedLog.id));
        setSelectedLog(null);
        setEditDraft(null);
      }
    } finally {
      setMutating(false);
    }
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
  const kcalPct = Math.min(100, Math.round((totals.kcal / Math.max(1, targetKcal)) * 100));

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

  return (
    <AppShell onAddClick={() => setShowAddSheet(true)}>
      {/* 1. Borderless Header */}
      <header className="flex h-9 items-center justify-between">
        <label className="relative flex cursor-pointer items-center gap-1 text-lg font-bold text-ink-primary">
          <span>{formatThaiShortDate(dateKey)}</span>
          <ChevronDown className="h-4 w-4 text-ink-secondary" />
          <input
            type="date"
            value={dateKey}
            onChange={(e) => {
              if (e.target.value) loadDate(e.target.value);
            }}
            aria-label="เลือกวันที่"
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                quota.exhausted ? "bg-rose" : "bg-teal"
              }`}
            />
            <span className="tnum">{quota.label}</span>
          </div>
          <Link
            href="/history"
            aria-label="ค้นหาประวัติย้อนหลัง"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-primary transition-colors hover:border-border-accent"
          >
            <Search className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* 2. Borderless 7-Day Weekly Strip */}
      <section className="grid grid-cols-7 gap-1 py-0.5">
        {weekKeys.map((k) => {
          const { weekday, dayNum } = getThaiWeekdayAndDay(k);
          const active = k === dateKey;
          const hasLogs = loggedSet.has(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => loadDate(k)}
              className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition-colors ${
                active
                  ? "bg-accent text-on-accent"
                  : hasLogs
                    ? "text-ink-secondary hover:bg-surface"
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
      </section>

      {/* 3. Single Calm Hero Calorie & 3-Macro Card */}
      <section className="space-y-3.5 rounded-[18px] border border-border-subtle bg-surface p-[18px]">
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
            className={`h-full rounded-full transition-all ${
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

      {/* 4. Hairline Meal Timeline */}
      <section className="pt-2">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink-primary">มื้ออาหารวันนี้</h2>
          <span className="tnum text-xs font-medium text-ink-muted">
            {loadingDay ? "กำลังโหลด..." : `${logs.length} รายการ`}
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="mt-2 rounded-2xl border border-border-subtle bg-surface px-4 py-8 text-center">
            <p className="text-xs font-medium text-ink-secondary">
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
                  className="flex items-center justify-between gap-2.5 py-3"
                >
                  <span className="tnum w-10 shrink-0 text-xs font-medium text-ink-muted">
                    {formatBkkTime(log.eaten_at)}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      log.signed_image_url
                        ? setLightboxUrl(log.signed_image_url)
                        : openLogDetail(log)
                    }
                    aria-label={
                      log.signed_image_url ? "ดูรูปอาหาร" : log.menu_name
                    }
                    className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-surface-elevated"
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
                    onClick={() => openLogDetail(log)}
                    className="min-w-0 flex-1 text-left"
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
                    <p className="tnum mt-0.5 truncate text-[11px] text-ink-muted">
                      P {log.protein_g} · C {log.carb_g} · F {log.fat_g} ·{" "}
                      {SOURCE_LABEL[log.source]} · {dateMeta.shortLabel}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(log)}
                      aria-label="ปักดาว"
                      className="p-1 text-ink-muted hover:text-amber"
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          log.is_favorite ? "fill-amber text-amber" : ""
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => openLogDetail(log)}
                      className="tnum text-right"
                    >
                      <span className="block text-[15px] font-bold leading-tight text-ink-primary">
                        {log.kcal}
                      </span>
                      <span className="block text-[10px] text-ink-muted">
                        kcal
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add Food Sheet */}
      {showAddSheet && (
        <AddFoodSheet
          quotaLabel={quota.label}
          quotaExhausted={quota.exhausted}
          defaultDateKey={dateKey}
          favorites={favorites}
          recent={recent}
          onClose={() => setShowAddSheet(false)}
          onSaved={(savedLog, usedAiQuota) => {
            setShowAddSheet(false);
            if (usedAiQuota && profile && profile.role !== "admin") {
              setProfile({
                ...profile,
                daily_scan_count: quota.used + 1,
                last_scan_date: dateKey,
              });
            }
            loadDate(dateKey);
            void savedLog;
          }}
        />
      )}

      {/* Meal Detail / Edit / Delete Modal */}
      {selectedLog && editDraft && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[24px] border-t border-border-subtle bg-surface px-4 pb-8 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-ink-primary">
                รายละเอียดมื้ออาหาร
              </h3>
              <button
                type="button"
                onClick={closeLogDetail}
                className="rounded-lg p-1 text-ink-muted hover:text-ink-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedLog.signed_image_url && (
              <button
                type="button"
                onClick={() =>
                  setLightboxUrl(selectedLog.signed_image_url ?? null)
                }
                className="relative mb-3 block w-full overflow-hidden rounded-xl border border-border-subtle"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedLog.signed_image_url}
                  alt={selectedLog.menu_name}
                  className="h-44 w-full object-cover"
                />
                <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                  <Expand className="h-3 w-3" />
                  <span>ขยาย</span>
                </span>
              </button>
            )}

            {selectedLog.ai_explanation && (
              <div className="mb-3 space-y-1 rounded-xl border border-border-subtle bg-surface-elevated p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-ink-primary">
                  <Sparkles className="h-3.5 w-3.5 text-teal" />
                  <span>AI อธิบายสิ่งที่เห็น</span>
                </p>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {selectedLog.ai_explanation}
                </p>
              </div>
            )}

            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-muted">
                  ชื่อเมนู
                </span>
                <input
                  type="text"
                  value={editDraft.menu_name}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, menu_name: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm font-semibold text-ink-primary outline-none"
                />
              </label>

              <div className="grid grid-cols-4 gap-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-ink-muted">
                    Kcal
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={editDraft.kcal}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        kcal: Number(e.target.value) || 0,
                      })
                    }
                    className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2 text-xs font-bold text-ink-primary outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-ink-muted">
                    โปรตีน
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={editDraft.protein_g}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        protein_g: Number(e.target.value) || 0,
                      })
                    }
                    className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2 text-xs font-bold text-ink-primary outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-ink-muted">
                    คาร์บ
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={editDraft.carb_g}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        carb_g: Number(e.target.value) || 0,
                      })
                    }
                    className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2 text-xs font-bold text-ink-primary outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-ink-muted">
                    ไขมัน
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={editDraft.fat_g}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        fat_g: Number(e.target.value) || 0,
                      })
                    }
                    className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2 text-xs font-bold text-ink-primary outline-none"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-ink-muted">
                    วัน-เวลาที่กิน
                  </span>
                  {(() => {
                    const effectiveSource =
                      editDraft.eaten_local !== editDraft.initial_eaten_local
                        ? "manual"
                        : selectedLog.eaten_at_source;
                    const ds = getDateSourceMeta(effectiveSource);
                    return (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${ds.badgeClass}`}
                      >
                        {ds.label}
                      </span>
                    );
                  })()}
                </div>
                <input
                  type="datetime-local"
                  value={editDraft.eaten_local}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, eaten_local: e.target.value })
                  }
                  className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2.5 text-xs font-semibold text-ink-primary outline-none"
                />
              </div>

              {selectedLog.breakdown && selectedLog.breakdown.length > 0 && (
                <div className="pt-1">
                  <p className="mb-1 text-xs font-semibold text-ink-secondary">
                    Breakdown จาก AI
                  </p>
                  <div className="divide-y divide-border-subtle border-y border-border-subtle">
                    {selectedLog.breakdown.map((b, idx) => (
                      <div
                        key={`${b.item}-${idx}`}
                        className="flex justify-between py-2 text-xs"
                      >
                        <span className="text-ink-primary">
                          {b.item} ({b.portion})
                        </span>
                        <span className="tnum font-semibold text-ink-secondary">
                          {b.kcal} kcal
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={mutating}
                  onClick={handleDeleteSelected}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-rose/40 bg-rose-soft px-4 text-xs font-semibold text-rose disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>ลบ</span>
                </button>
                <button
                  type="button"
                  disabled={mutating}
                  onClick={handleUpdateSelected}
                  className="h-11 flex-1 rounded-xl bg-accent text-xs font-semibold text-on-accent disabled:opacity-50"
                >
                  {mutating ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-screen Image Lightbox */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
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
