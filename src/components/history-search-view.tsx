"use client";

import {
  Camera,
  ChevronLeft,
  Expand,
  FileText,
  Plus,
  ScanBarcode,
  Search,
  Sparkles,
  Star,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import { AppShell } from "@/components/app-shell";
import { toBangkokDateKey } from "@/lib/date-bkk";
import { getDateSourceMeta } from "@/lib/date-source-ui";
import {
  bkkDatetimeLocalToIso,
  formatBkkTime,
  formatThaiShortDate,
  toBkkDatetimeLocalValue,
} from "@/lib/ui-format";
import type { FoodLog, FoodSource } from "@/types/database";

const SOURCE_LABEL: Record<FoodSource, string> = {
  photo_ai: "Photo AI",
  text_ai: "Text AI",
  manual: "Manual",
  quick_add: "Quick Add",
  barcode: "บาร์โค้ด",
  label_ai: "ฉลาก AI",
};

type FilterChip =
  | { key: string; label: string; kind: "all" }
  | { key: string; label: string; kind: "source"; value: FoodSource }
  | { key: string; label: string; kind: "buffet" }
  | { key: string; label: string; kind: "favorite" };

const FILTER_CHIPS: FilterChip[] = [
  { key: "all", label: "ทั้งหมด", kind: "all" },
  { key: "photo_ai", label: "Photo AI", kind: "source", value: "photo_ai" },
  { key: "barcode", label: "บาร์โค้ด", kind: "source", value: "barcode" },
  { key: "label_ai", label: "ฉลาก AI", kind: "source", value: "label_ai" },
  { key: "text_ai", label: "พิมพ์ AI", kind: "source", value: "text_ai" },
  { key: "manual", label: "กรอกมือ", kind: "source", value: "manual" },
  { key: "buffet", label: "Buffet", kind: "buffet" },
  { key: "favorite", label: "ปักดาว ★", kind: "favorite" },
];

export function HistorySearchView() {
  const [queryText, setQueryText] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [activeChip, setActiveChip] = useState<string>("all");

  const [logs, setLogs] = useState<FoodLogWithSignedUrl[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [summary, setSummary] = useState({
    kcal: 0,
    protein_g: 0,
    carb_g: 0,
    fat_g: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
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
  const [mutating, setMutating] = useState(false);

  const buildSearchParams = useCallback(
    (offset: number) => {
      const params = new URLSearchParams();
      if (queryText.trim()) params.set("q", queryText.trim());
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const chip = FILTER_CHIPS.find((c) => c.key === activeChip);
      if (chip?.kind === "source") {
        params.set("source", chip.value);
      } else if (chip?.kind === "buffet") {
        params.set("mealType", "Buffet");
      } else if (chip?.kind === "favorite") {
        params.set("favoriteOnly", "1");
      }

      params.set("limit", "30");
      params.set("offset", String(offset));
      return params.toString();
    },
    [queryText, fromDate, toDate, activeChip]
  );

  const runSearch = useCallback(
    async (append = false, nextOffset = 0) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      try {
        const res = await fetch(
          `/api/food-logs/search?${buildSearchParams(nextOffset)}`
        );
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          setLogs((prev) =>
            append ? [...prev, ...(data.logs as FoodLogWithSignedUrl[])] : data.logs
          );
          setTotalCount(data.totalCount ?? 0);
          setHasMore(Boolean(data.hasMore));
          setSummary(
            data.summary ?? { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 }
          );
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [buildSearchParams]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void runSearch(false, 0);
    }, 220);
    return () => clearTimeout(timer);
  }, [runSearch]);

  async function handleRepeatToday(item: FoodLogWithSignedUrl) {
    setToast(null);
    try {
      const res = await fetch("/api/food-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "quick_add",
          menu_name: item.menu_name,
          meal_type: item.meal_type,
          kcal: item.kcal,
          protein_g: item.protein_g,
          carb_g: item.carb_g,
          fat_g: item.fat_g,
          breakdown: item.breakdown,
          image_path: item.image_path,
          ai_explanation: item.ai_explanation ?? null,
          note: item.note ?? null,
          eaten_at: new Date().toISOString(),
          eaten_at_source: "upload_now",
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setToast(`เพิ่ม "${item.menu_name}" ลงบันทึกวันนี้แล้ว`);
      } else {
        setToast("เพิ่มซ้ำไม่สำเร็จ กรุณาลองใหม่");
      }
    } catch {
      setToast("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
    }
  }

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

  async function handleUpdateSelected() {
    if (!selectedLog || !editDraft || mutating) return;
    setMutating(true);
    try {
      const timeChanged =
        editDraft.eaten_local !== editDraft.initial_eaten_local;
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
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data?.log) {
        const updated = data.log as FoodLog;
        setLogs((prev) =>
          prev.map((l) =>
            l.id === selectedLog.id
              ? { ...updated, signed_image_url: l.signed_image_url }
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
        setTotalCount((c) => Math.max(0, c - 1));
        setSelectedLog(null);
        setEditDraft(null);
      }
    } finally {
      setMutating(false);
    }
  }

  return (
    <AppShell>
      {/* Header */}
      <header className="flex h-9 items-center justify-between">
        <Link
          href="/"
          className="flex items-center gap-1 text-base font-bold text-ink-primary"
        >
          <ChevronLeft className="h-5 w-5" />
          <span>ค้นหาประวัติย้อนหลัง</span>
        </Link>
        <span className="tnum text-xs font-medium text-ink-muted">
          {loading ? "กำลังค้น..." : `${totalCount} รายการ`}
        </span>
      </header>

      {/* Search & Date Range */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2.5 focus-within:border-border-accent">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="ค้นหาชื่อเมนู, หมายเหตุ, หรือคำอธิบาย AI..."
            className="w-full bg-transparent text-xs text-ink-primary placeholder:text-ink-muted outline-none"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText("")}
              aria-label="ล้างคำค้นหา"
              className="text-ink-muted hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[10px] text-ink-muted">
              จากวันที่
            </span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="tnum h-9 w-full rounded-[10px] border border-border-subtle bg-surface px-2.5 text-xs text-ink-primary outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] text-ink-muted">
              ถึงวันที่
            </span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="tnum h-9 w-full rounded-[10px] border border-border-subtle bg-surface px-2.5 text-xs text-ink-primary outline-none"
            />
          </label>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          {FILTER_CHIPS.map((c) => {
            const active = activeChip === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setActiveChip(c.key)}
                className={`rounded-full px-2.5 py-1 text-[11px] transition-colors ${
                  active
                    ? "bg-accent font-bold text-on-accent"
                    : "border border-border-subtle bg-surface font-medium text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Summary Strip */}
      <section className="flex items-center justify-between rounded-[14px] border border-border-subtle bg-surface px-3.5 py-2.5">
        <span className="tnum text-xs font-bold text-ink-primary">
          รวม {summary.kcal.toLocaleString("en-US")} kcal
        </span>
        <span className="tnum text-[11px] text-ink-secondary">
          P {summary.protein_g}g · C {summary.carb_g}g · F {summary.fat_g}g
        </span>
      </section>

      {toast && (
        <p className="rounded-xl border border-teal/40 bg-teal-soft/50 px-3 py-2 text-xs font-medium text-teal">
          {toast}
        </p>
      )}

      {/* Results List */}
      <section>
        {loading ? (
          <p className="py-8 text-center text-xs text-ink-muted">
            กำลังค้นหาประวัติ...
          </p>
        ) : logs.length === 0 ? (
          <div className="rounded-2xl border border-border-subtle bg-surface px-4 py-8 text-center">
            <p className="text-xs font-medium text-ink-secondary">
              ไม่พบรายการที่ตรงกับเงื่อนไข
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border-subtle border-y border-border-subtle">
            {logs.map((log) => {
              const dateMeta = getDateSourceMeta(log.eaten_at_source);
              const dateKey = toBangkokDateKey(log.eaten_at);
              return (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2.5 py-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      log.signed_image_url
                        ? setLightboxUrl(log.signed_image_url)
                        : openLogDetail(log)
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
                    </div>
                    <p className="tnum mt-0.5 text-[11px] text-ink-secondary">
                      {formatThaiShortDate(dateKey)} ·{" "}
                      {formatBkkTime(log.eaten_at)} · {log.kcal} kcal
                    </p>
                    <p className="tnum truncate text-[10px] text-ink-muted">
                      P {log.protein_g} · C {log.carb_g} · F {log.fat_g} ·{" "}
                      {SOURCE_LABEL[log.source]} · {dateMeta.shortLabel}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRepeatToday(log)}
                    className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 text-[11px] font-semibold text-ink-primary hover:border-border-accent"
                  >
                    <Plus className="h-3 w-3" />
                    <span>กินซ้ำ</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {hasMore && (
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void runSearch(true, logs.length)}
            className="mt-3 h-10 w-full rounded-xl border border-border-subtle bg-surface text-xs font-semibold text-ink-primary hover:border-border-accent disabled:opacity-50"
          >
            {loadingMore ? "กำลังโหลด..." : "โหลดเพิ่มเติม"}
          </button>
        )}
      </section>

      {/* Detail / Edit / Delete Modal */}
      {selectedLog && editDraft && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[24px] border-t border-border-subtle bg-surface px-4 pb-8 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-ink-primary">
                รายละเอียดมื้ออาหาร
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedLog(null);
                  setEditDraft(null);
                }}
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

      {/* Lightbox */}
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
