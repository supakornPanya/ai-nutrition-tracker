"use client";

import {
  Camera,
  Check,
  ChevronLeft,
  FileText,
  Plus,
  ScanBarcode,
  Search,
  Share2,
  Sparkles,
  Star,
  Utensils,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import { AppShell } from "@/components/app-shell";
import { FoodLogDetailModal } from "@/components/food-log-detail-modal";
import { MacroBadges } from "@/components/macro-badges";
import { MealShareCardModal } from "@/components/meal-share-card-modal";
import { toBangkokDateKey } from "@/lib/date-bkk";
import { getDateSourceMeta } from "@/lib/date-source-ui";
import { formatBkkTime, formatThaiShortDate } from "@/lib/ui-format";
import type { FoodSource } from "@/types/database";

const SOURCE_LABEL: Record<FoodSource, string> = {
  photo_ai: "Photo AI",
  text_ai: "Text AI",
  manual: "Manual",
  quick_add: "Quick Add",
  barcode: "บาร์โค้ด",
  label_ai: "ฉลาก AI",
};

const SOURCE_OPTIONS: Array<{ value: FoodSource; label: string }> = [
  { value: "photo_ai", label: "Photo AI" },
  { value: "barcode", label: "บาร์โค้ด" },
  { value: "label_ai", label: "ฉลาก AI" },
  { value: "text_ai", label: "พิมพ์ AI" },
  { value: "manual", label: "กรอกมือ" },
  { value: "quick_add", label: "กินซ้ำ" },
];

export function HistorySearchView() {
  const [queryText, setQueryText] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedSources, setSelectedSources] = useState<FoodSource[]>([]);
  const [buffetOnly, setBuffetOnly] = useState(false);
  const [favoriteOnly, setFavoriteOnly] = useState(false);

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
  const [shareLog, setShareLog] = useState<FoodLogWithSignedUrl | null>(null);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxUrl(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxUrl]);

  const activeFilterCount =
    selectedSources.length + (buffetOnly ? 1 : 0) + (favoriteOnly ? 1 : 0);

  function toggleSource(src: FoodSource) {
    setSelectedSources((prev) =>
      prev.includes(src) ? prev.filter((item) => item !== src) : [...prev, src]
    );
  }

  function clearFilters() {
    setSelectedSources([]);
    setBuffetOnly(false);
    setFavoriteOnly(false);
  }

  const buildSearchParams = useCallback(
    (offset: number) => {
      const params = new URLSearchParams();
      if (queryText.trim()) params.set("q", queryText.trim());
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      if (selectedSources.length > 0) {
        params.set("sources", selectedSources.join(","));
      }
      if (buffetOnly) {
        params.set("mealType", "Buffet");
      }
      if (favoriteOnly) {
        params.set("favoriteOnly", "1");
      }
      params.set("limit", "30");
      params.set("offset", String(offset));
      return params.toString();
    },
    [queryText, fromDate, toDate, selectedSources, buffetOnly, favoriteOnly]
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
            append
              ? [...prev, ...(data.logs as FoodLogWithSignedUrl[])]
              : data.logs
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
          {loading ? "กำลังค้น…" : `${totalCount} รายการ`}
        </span>
      </header>

      {/* Search & Date Range */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2.5 focus-within:border-border-accent focus-within:ring-2 focus-within:ring-accent/35">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
          <input
            type="text"
            autoComplete="off"
            aria-label="ค้นหาประวัติอาหาร"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="ค้นหาชื่อเมนู, หมายเหตุ, หรือคำอธิบาย AI…"
            className="w-full bg-transparent text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none"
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
              className="tnum h-9 w-full rounded-[10px] border border-border-subtle bg-surface px-2.5 text-xs text-ink-primary focus-visible:border-border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35"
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
              className="tnum h-9 w-full rounded-[10px] border border-border-subtle bg-surface px-2.5 text-xs text-ink-primary focus-visible:border-border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35"
            />
          </label>
        </div>

        {/* Multi-Select Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={clearFilters}
            className={`rounded-full px-2.5 py-1 text-[11px] transition-colors ${
              activeFilterCount === 0
                ? "bg-accent font-bold text-on-accent"
                : "border border-border-subtle bg-surface font-medium text-ink-secondary hover:text-ink-primary"
            }`}
          >
            ทั้งหมด
          </button>

          {SOURCE_OPTIONS.map((opt) => {
            const active = selectedSources.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSource(opt.value)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition-colors ${
                  active
                    ? "bg-accent font-bold text-on-accent"
                    : "border border-border-subtle bg-surface font-medium text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {active && <Check className="h-3 w-3" />}
                <span>{opt.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={buffetOnly}
            onClick={() => setBuffetOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition-colors ${
              buffetOnly
                ? "border border-amber/60 bg-amber-soft font-bold text-amber"
                : "border border-border-subtle bg-surface font-medium text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {buffetOnly && <Check className="h-3 w-3" />}
            <span>Buffet</span>
          </button>

          <button
            type="button"
            aria-pressed={favoriteOnly}
            onClick={() => setFavoriteOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition-colors ${
              favoriteOnly
                ? "border border-amber/60 bg-amber-soft font-bold text-amber"
                : "border border-border-subtle bg-surface font-medium text-ink-secondary hover:text-ink-primary"
            }`}
          >
            <Star
              className={`h-3 w-3 ${favoriteOnly ? "fill-amber text-amber" : ""}`}
            />
            <span>ปักดาว</span>
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-full border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[11px] font-semibold text-ink-primary hover:border-border-accent"
            >
              ล้าง ({activeFilterCount})
            </button>
          )}
        </div>
      </section>

      {/* Summary Strip */}
      <section className="space-y-1.5 rounded-[14px] border border-border-subtle bg-surface px-3.5 py-2.5">
        <div className="flex items-center justify-between">
          <span className="tnum text-xs font-bold text-ink-primary">
            รวม {summary.kcal.toLocaleString("en-US")} kcal
          </span>
          <span className="text-[10px] text-ink-muted">
            {activeFilterCount > 0
              ? `กรองอยู่ ${activeFilterCount} เงื่อนไข`
              : "ทุกประเภท"}
          </span>
        </div>
        <MacroBadges
          protein={summary.protein_g}
          carb={summary.carb_g}
          fat={summary.fat_g}
          showBar
        />
      </section>

      {toast && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl border border-teal/40 bg-teal-soft/50 px-3 py-2 text-xs font-medium text-teal"
        >
          {toast}
        </p>
      )}

      {/* Results List */}
      <section>
        {loading ? (
          <p className="py-8 text-center text-xs text-ink-muted">
            กำลังค้นหาประวัติ…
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
                  className="flex items-start justify-between gap-2.5 py-3"
                >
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
                    className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-surface-elevated"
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
                    className="min-w-0 flex-1 space-y-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-ink-primary">
                        {log.menu_name}
                      </span>
                      {log.is_favorite && (
                        <Star className="h-3 w-3 shrink-0 fill-amber text-amber" />
                      )}
                    </div>
                    <p className="tnum text-[11px] font-medium text-ink-secondary">
                      {formatThaiShortDate(dateKey)} ·{" "}
                      {formatBkkTime(log.eaten_at)} ·{" "}
                      <span className="font-bold text-ink-primary">
                        {log.kcal} kcal
                      </span>
                    </p>
                    <MacroBadges
                      protein={log.protein_g}
                      carb={log.carb_g}
                      fat={log.fat_g}
                      showBar
                    />
                    <p className="truncate text-[10px] text-ink-muted">
                      {SOURCE_LABEL[log.source]} · {dateMeta.shortLabel}
                    </p>
                  </button>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRepeatToday(log)}
                      className="flex h-8 items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 text-[11px] font-semibold text-ink-primary hover:border-border-accent"
                    >
                      <Plus className="h-3 w-3" />
                      <span>กินซ้ำ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareLog(log)}
                      aria-label="แชร์เมนูนี้"
                      className="p-1 text-ink-muted hover:text-ink-primary"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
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
            {loadingMore ? "กำลังโหลด…" : "โหลดเพิ่มเติม"}
          </button>
        )}
      </section>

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
            setTotalCount((c) => Math.max(0, c - 1));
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

      {/* Lightbox */}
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
