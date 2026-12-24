"use client";

import {
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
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
import {
  HistoryCalendarSkeleton,
  HistoryListSkeleton,
  MealListSkeleton,
} from "@/components/skeletons";
import {
  formatCompactKcal,
  shiftYearMonth,
  type DayCalorieStatus,
  type MonthCalendarSummary,
} from "@/lib/calendar-stats";
import { toBangkokDateKey } from "@/lib/date-bkk";
import { getDateSourceMeta } from "@/lib/date-source-ui";
import { formatBkkTime, formatThaiShortDate } from "@/lib/ui-format";
import type { FoodSource } from "@/types/database";

type HistoryTab = "calendar" | "list";

interface HistorySearchViewProps {
  initialTab?: HistoryTab;
  todayKey?: string;
  isAdmin?: boolean;
}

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

const THAI_MONTHS_FULL = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const DOW_LABELS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
const PAGE_SIZE = 20;

function formatYearMonthThai(yearMonth: string, short = false): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const label = short
    ? THAI_MONTHS_SHORT[(m - 1) % 12]
    : THAI_MONTHS_FULL[(m - 1) % 12];
  return `${label ?? ""} ${y}`;
}

function getStatusCellClass(status: DayCalorieStatus): string {
  switch (status) {
    case "on_target":
      return "border-teal/55 bg-teal-soft text-teal";
    case "under":
      return "border-amber/50 bg-amber-soft text-amber";
    case "over":
      return "border-rose/55 bg-rose-soft text-rose";
    default:
      return "border-border-subtle bg-surface-elevated/45 text-ink-muted";
  }
}

export function HistorySearchView({
  initialTab = "calendar",
  todayKey: todayKeyProp,
  isAdmin = false,
}: HistorySearchViewProps) {
  const todayKey = todayKeyProp ?? toBangkokDateKey(new Date());
  const currentMonthKey = todayKey.slice(0, 7);

  const [activeTab, setActiveTab] = useState<HistoryTab>(initialTab);
  const [queryText, setQueryText] = useState("");
  const [selectedSources, setSelectedSources] = useState<FoodSource[]>([]);
  const [buffetOnly, setBuffetOnly] = useState(false);
  const [favoriteOnly, setFavoriteOnly] = useState(false);

  // Calendar tab state
  const [activeMonth, setActiveMonth] = useState<string>(currentMonthKey);
  const [calendarData, setCalendarData] = useState<MonthCalendarSummary | null>(
    null
  );
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string | null>(
    null
  );

  // Day Preview state (modal on mobile/tablet, inline panel on desktop)
  const [desktopPreviewDateKey, setDesktopPreviewDateKey] =
    useState<string>(todayKey);
  const [previewDateKey, setPreviewDateKey] = useState<string | null>(null);
  const [previewLogs, setPreviewLogs] = useState<FoodLogWithSignedUrl[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  const activePreviewDateKey = previewDateKey ?? desktopPreviewDateKey;

  // Paginated list tab state
  const [logs, setLogs] = useState<FoodLogWithSignedUrl[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listLoadedOnce, setListLoadedOnce] = useState(false);

  // Shared overlays
  const [toast, setToast] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<FoodLogWithSignedUrl | null>(
    null
  );
  const [shareLog, setShareLog] = useState<FoodLogWithSignedUrl | null>(null);

  const activeFilterCount =
    selectedSources.length + (buffetOnly ? 1 : 0) + (favoriteOnly ? 1 : 0);

  function switchTab(next: HistoryTab) {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState(null, "", url.toString());
    }
  }

  useEffect(() => {
    if (!lightboxUrl && !previewDateKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightboxUrl) setLightboxUrl(null);
        else setPreviewDateKey(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxUrl, previewDateKey]);

  // Fetch calendar heatmap + weekly food summaries when activeMonth changes
  useEffect(() => {
    if (activeTab !== "calendar" && calendarData?.yearMonth === activeMonth) {
      return;
    }
    let cancelled = false;
    async function loadCalendar() {
      setCalendarLoading(true);
      try {
        const res = await fetch(
          `/api/food-logs/calendar?month=${encodeURIComponent(activeMonth)}`
        );
        const json = await res.json().catch(() => null);
        if (!cancelled && res.ok && json?.ok) {
          const summary = json as MonthCalendarSummary;
          setCalendarData(summary);
          // Auto-select week containing today (if present) or first week with logs
          const todayWeekIdx = summary.days.findIndex(
            (d) => d.dateKey === todayKey
          );
          if (todayWeekIdx >= 0) {
            const wi = Math.floor(todayWeekIdx / 7);
            setSelectedWeekStart(summary.weeks[wi]?.weekStart ?? null);
          } else {
            const firstLoggedWeek = summary.weeks.find(
              (w) => w.loggedDays > 0
            );
            setSelectedWeekStart(
              firstLoggedWeek?.weekStart ??
                summary.weeks[0]?.weekStart ??
                null
            );
          }
        }
      } finally {
        if (!cancelled) {
          setCalendarLoading(false);
        }
      }
    }
    void loadCalendar();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMonth, activeTab, todayKey]);

  // Fetch day preview for inline desktop panel & mobile modal
  useEffect(() => {
    if (activeTab !== "calendar" || !activePreviewDateKey) return;
    let cancelled = false;
    async function loadDayPreview() {
      setPreviewLoading(true);
      setPreviewLogs([]);
      try {
        const res = await fetch(
          `/api/food-logs?date=${encodeURIComponent(activePreviewDateKey)}`
        );
        const data = await res.json().catch(() => null);
        if (!cancelled && res.ok && data?.ok) {
          setPreviewLogs((data.logs ?? []) as FoodLogWithSignedUrl[]);
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      }
    }
    void loadDayPreview();
    return () => {
      cancelled = true;
    };
  }, [activeTab, activePreviewDateKey]);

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
      if (selectedSources.length > 0) {
        params.set("sources", selectedSources.join(","));
      }
      if (buffetOnly) {
        params.set("mealType", "Buffet");
      }
      if (favoriteOnly) {
        params.set("favoriteOnly", "1");
      }
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(offset));
      return params.toString();
    },
    [queryText, selectedSources, buffetOnly, favoriteOnly]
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
              : (data.logs as FoodLogWithSignedUrl[])
          );
          setTotalCount(data.totalCount ?? 0);
          setHasMore(Boolean(data.hasMore));
          setListLoadedOnce(true);
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [buildSearchParams]
  );

  // Run server-side paginated search when on List tab or when filters/query change
  useEffect(() => {
    if (activeTab !== "list") return;
    const timer = setTimeout(() => {
      void runSearch(false, 0);
    }, queryText ? 220 : 0);
    return () => clearTimeout(timer);
  }, [activeTab, queryText, runSearch]);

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
        setToast(`เพิ่ม “${item.menu_name}” ลงบันทึกวันนี้แล้ว`);
      } else {
        setToast("เพิ่มซ้ำไม่สำเร็จ กรุณาลองใหม่");
      }
    } catch {
      setToast("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
    }
  }

  const selectedWeek =
    calendarData?.weeks.find((w) => w.weekStart === selectedWeekStart) ??
    calendarData?.weeks[0] ??
    null;

  const previewTotalKcal = previewLogs.reduce(
    (sum, item) => sum + (Number(item.kcal) || 0),
    0
  );

  return (
    <AppShell isAdmin={isAdmin}>
      {/* Top Workspace Header: Title + Search + Segmented Tabs */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <header className="flex h-9 items-center justify-between gap-3 lg:justify-start">
          <h1 className="text-lg font-bold text-ink-primary lg:text-[22px]">
            ประวัติ
          </h1>
          <span className="tnum text-xs font-semibold text-ink-secondary">
            {activeTab === "calendar"
              ? formatYearMonthThai(activeMonth, true)
              : listLoadedOnce
                ? `${totalCount} รายการ`
                : "…"}
          </span>
        </header>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:gap-3">
          {/* Search Bar (typing auto-switches to List tab) */}
          <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2.5 focus-within:border-border-accent focus-within:ring-2 focus-within:ring-accent/35 sm:flex-1 lg:w-72 lg:flex-none lg:py-2">
            <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
            <input
              type="text"
              autoComplete="off"
              aria-label="ค้นหาประวัติอาหาร"
              value={queryText}
              onChange={(e) => {
                const val = e.target.value;
                setQueryText(val);
                if (val.trim().length > 0 && activeTab !== "list") {
                  switchTab("list");
                }
              }}
              placeholder="ค้นหาชื่อเมนู, หมายเหตุ, คำอธิบาย AI…"
              className="w-full bg-transparent text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText("")}
                aria-label="ล้างคำค้นหา"
                className="text-ink-muted hover:text-ink-primary"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Segmented Control: ปฏิทิน | รายการ */}
          <div
            role="tablist"
            aria-label="มุมมองประวัติ"
            className="grid grid-cols-2 gap-1 rounded-xl bg-surface-elevated p-1 sm:w-44 lg:w-44"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "calendar"}
              onClick={() => switchTab("calendar")}
              className={`rounded-[9px] py-2 text-xs transition-colors lg:py-1.5 ${
                activeTab === "calendar"
                  ? "bg-accent font-bold text-on-accent"
                  : "font-semibold text-ink-secondary hover:text-ink-primary"
              }`}
            >
              ปฏิทิน
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "list"}
              onClick={() => switchTab("list")}
              className={`rounded-[9px] py-2 text-xs transition-colors lg:py-1.5 ${
                activeTab === "list"
                  ? "bg-accent font-bold text-on-accent"
                  : "font-semibold text-ink-secondary hover:text-ink-primary"
              }`}
            >
              รายการ
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: CALENDAR HEATMAP & WEEKLY FOOD SUMMARY (+ Inline Desktop Preview) */}
      {activeTab === "calendar" && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_380px] lg:items-start lg:gap-8">
          <div className="min-w-0 space-y-3 lg:space-y-4">
            {calendarLoading || !calendarData ? (
              <HistoryCalendarSkeleton />
            ) : (
              <>
                {/* Month Navigation */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveMonth((m) => shiftYearMonth(m, -1))}
                    aria-label="เดือนก่อนหน้า"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-primary transition-colors hover:border-border-accent lg:h-9 lg:w-9"
                  >
                    <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-ink-primary lg:text-base">
                      {formatYearMonthThai(activeMonth)}
                    </span>
                    {activeMonth !== currentMonthKey && (
                      <button
                        type="button"
                        onClick={() => setActiveMonth(currentMonthKey)}
                        className="rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold text-ink-primary hover:opacity-85"
                      >
                        เดือนนี้
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveMonth((m) => shiftYearMonth(m, 1))}
                    aria-label="เดือนถัดไป"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-primary transition-colors hover:border-border-accent lg:h-9 lg:w-9"
                  >
                    <ChevronRight aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>

                {/* Weekday Headers */}
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-ink-muted lg:gap-1.5 lg:text-[11px]">
                  {DOW_LABELS.map((lbl) => (
                    <span key={lbl}>{lbl}</span>
                  ))}
                </div>

                {/* Heatmap Grid grouped by selectable week rows */}
                <div className="space-y-1 lg:space-y-1.5">
                  {calendarData.weeks.map((week, weekIdx) => {
                    const weekDays = calendarData.days.slice(
                      weekIdx * 7,
                      weekIdx * 7 + 7
                    );
                    const isWeekActive = week.weekStart === selectedWeek?.weekStart;
                    return (
                      <div
                        key={week.weekStart}
                        className={`grid grid-cols-7 gap-1 rounded-xl p-1 transition-colors lg:gap-1.5 lg:p-1.5 ${
                          isWeekActive
                            ? "border border-border-accent bg-accent-soft"
                            : "border border-transparent"
                        }`}
                      >
                        {weekDays.map((cell) => {
                          const compact = formatCompactKcal(cell.kcal);
                          const isSelectedDesktop =
                            cell.dateKey === activePreviewDateKey;
                          return (
                            <button
                              key={cell.dateKey}
                              type="button"
                              aria-label={`วันที่ ${cell.dayNum} ${compact ? `${compact} kcal` : "ยังไม่มีบันทึก"}`}
                              onClick={() => {
                                setSelectedWeekStart(week.weekStart);
                                setDesktopPreviewDateKey(cell.dateKey);
                                setPreviewDateKey(cell.dateKey);
                              }}
                              className={`flex h-11 flex-col items-center justify-center gap-0.5 rounded-[9px] border transition-colors lg:h-14 lg:rounded-[10px] ${getStatusCellClass(
                                cell.status
                              )} ${cell.inCurrentMonth ? "" : "opacity-35"} ${
                                isSelectedDesktop
                                  ? "ring-2 ring-accent ring-offset-1 ring-offset-canvas"
                                  : cell.isToday
                                    ? "ring-1 ring-accent/70 ring-offset-1 ring-offset-canvas"
                                    : ""
                              }`}
                            >
                              <span
                                className={`tnum text-[11px] leading-none lg:text-xs ${
                                  cell.isToday || isSelectedDesktop
                                    ? "font-bold text-ink-primary"
                                    : "font-semibold"
                                }`}
                              >
                                {cell.dayNum}
                              </span>
                              <span className="tnum text-[8px] font-semibold leading-none lg:text-[10px]">
                                {compact || "—"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* Selected Week Summary Card (food-only KPIs) */}
                {selectedWeek && (
                  <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4 lg:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs font-bold text-ink-primary lg:text-[13px]">
                        สรุปสัปดาห์ {formatThaiShortDate(selectedWeek.weekStart)} –{" "}
                        {formatThaiShortDate(selectedWeek.weekEnd)}
                      </h2>
                      <span className="tnum rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
                        7 วัน
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                      <div>
                        <p className="text-[10px] text-ink-secondary">
                          Avg Kcal / วันจริง
                        </p>
                        <p className="tnum text-xl font-bold text-ink-primary">
                          {selectedWeek.avgKcalPerLoggedDay !== null
                            ? selectedWeek.avgKcalPerLoggedDay.toLocaleString(
                                "en-US"
                              )
                            : "—"}
                        </p>
                        <p className="tnum text-[10px] text-ink-muted">
                          หาร {selectedWeek.loggedDays} วัน
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-ink-secondary">
                          Avg Protein / วัน
                        </p>
                        <p className="tnum text-xl font-bold text-teal">
                          {selectedWeek.avgProteinPerLoggedDay !== null
                            ? `${selectedWeek.avgProteinPerLoggedDay} g`
                            : "—"}
                        </p>
                        <p className="tnum text-[10px] text-ink-muted">
                          เป้า {calendarData.targetProtein} g
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-ink-secondary">บันทึกแล้ว</p>
                        <p className="tnum text-xl font-bold text-ink-primary">
                          {selectedWeek.loggedDays}/7 วัน
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-ink-secondary">มื้อ Buffet</p>
                        <p className="tnum text-xl font-bold text-amber">
                          {selectedWeek.buffetCount} มื้อ
                        </p>
                      </div>
                    </div>
                  </section>
                )}

                {/* Legend */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-[10px] text-ink-secondary lg:px-4 lg:py-2.5 lg:text-[11px]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-teal" />
                    <span>ตรงเป้า 85–110%</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber" />
                    <span>ต่ำกว่าเป้า</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose" />
                    <span>เกินเป้า</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-border-subtle" />
                    <span>ว่าง</span>
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Desktop Inline Day Preview Panel */}
          <aside className="hidden space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 lg:sticky lg:top-8 lg:block">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-ink-primary">
                  {formatThaiShortDate(activePreviewDateKey)}
                </h2>
                <p className="text-[11px] text-ink-muted">
                  พรีวิววันที่เลือก
                  {!previewLoading && ` · ${previewLogs.length} รายการ`}
                </p>
              </div>
              {!previewLoading && calendarData && (
                <span className="tnum shrink-0 rounded-full bg-teal-soft px-2.5 py-0.5 text-[11px] font-semibold text-teal">
                  {previewTotalKcal.toLocaleString("en-US")} /{" "}
                  {calendarData.targetKcal.toLocaleString("en-US")}
                </span>
              )}
            </div>

            <div className="border-t border-border-subtle pt-3">
              {previewLoading ? (
                <MealListSkeleton count={3} />
              ) : previewLogs.length === 0 ? (
                <p className="rounded-xl border border-border-subtle bg-canvas px-4 py-8 text-center text-xs text-ink-muted">
                  ยังไม่มีรายการอาหารในวันนี้
                </p>
              ) : (
                <div className="space-y-2">
                  {previewLogs.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedLog(item)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas px-3 py-2.5 text-left transition-colors hover:border-border-accent"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="tnum shrink-0 text-[11px] font-medium text-ink-muted">
                          {formatBkkTime(item.eaten_at)}
                        </span>
                        <span className="truncate text-xs font-semibold text-ink-primary">
                          {item.menu_name}
                        </span>
                      </div>
                      <span className="tnum shrink-0 text-xs font-bold text-ink-secondary">
                        {item.kcal} kcal
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link
              href={`/?date=${activePreviewDateKey}`}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-accent text-xs font-semibold text-on-accent transition-opacity hover:opacity-90"
            >
              <span>ไปแก้ไขในหน้าบันทึก</span>
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </aside>
        </section>
      )}

      {/* TAB 2: SERVER-PAGINATED LIST & MULTI-SELECT FILTER */}
      {activeTab === "list" && (
        <section className="space-y-3">
          {/* Multi-Select Filter Chips (NO date-range inputs) */}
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
                  {active && <Check aria-hidden="true" className="h-3 w-3" />}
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
              {buffetOnly && <Check aria-hidden="true" className="h-3 w-3" />}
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
                aria-hidden="true"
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

          {toast && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl border border-teal/40 bg-teal-soft/50 px-3 py-2 text-xs font-medium text-teal"
            >
              {toast}
            </p>
          )}

          {loading ? (
            <HistoryListSkeleton count={4} />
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
                        <ScanBarcode aria-hidden="true" className="h-4 w-4 text-ink-muted" />
                      ) : log.source === "label_ai" ? (
                        <FileText aria-hidden="true" className="h-4 w-4 text-ink-muted" />
                      ) : log.source === "text_ai" ? (
                        <Sparkles aria-hidden="true" className="h-4 w-4 text-ink-muted" />
                      ) : log.source === "photo_ai" ? (
                        <Camera aria-hidden="true" className="h-4 w-4 text-ink-muted" />
                      ) : (
                        <Utensils aria-hidden="true" className="h-4 w-4 text-ink-muted" />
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
                          <Star
                            aria-hidden="true"
                            className="h-3 w-3 shrink-0 fill-amber text-amber"
                          />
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

                    <div className="flex shrink-0 flex-col items-end gap-1.5 md:flex-row md:items-center md:gap-2">
                      <button
                        type="button"
                        onClick={() => handleRepeatToday(log)}
                        className="flex h-8 items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 text-[11px] font-semibold text-ink-primary hover:border-border-accent"
                      >
                        <Plus aria-hidden="true" className="h-3 w-3" />
                        <span>กินซ้ำ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareLog(log)}
                        aria-label="แชร์เมนูนี้"
                        className="p-1 text-ink-muted hover:text-ink-primary md:rounded-lg md:border md:border-border-subtle md:bg-surface md:p-2"
                      >
                        <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {loadingMore && <MealListSkeleton count={2} />}

          {hasMore && !loading && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void runSearch(true, logs.length)}
              className="tnum h-10 w-full rounded-xl border border-border-subtle bg-surface text-xs font-semibold text-ink-primary transition-colors hover:border-border-accent disabled:opacity-50"
            >
              {loadingMore
                ? "กำลังโหลด…"
                : `โหลดเพิ่มเติม (${logs.length} / ${totalCount})`}
            </button>
          )}
        </section>
      )}

      {/* Day Preview Modal (Mobile/Tablet only — Desktop uses Inline Preview Panel) */}
      {previewDateKey && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="พรีวิวรายการอาหาร"
          onClick={() => setPreviewDateKey(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] md:items-center md:p-6 lg:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85dvh] w-full max-w-md space-y-3 overflow-y-auto overscroll-contain rounded-t-[24px] border-t border-border-subtle bg-surface px-4 pb-8 pt-4 md:rounded-2xl md:border md:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-ink-primary">
                  {formatThaiShortDate(previewDateKey)}
                </h2>
                <p className="text-[11px] text-ink-muted">
                  พรีวิวจากปฏิทินประวัติ
                  {!previewLoading && ` · ${previewLogs.length} รายการ`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!previewLoading && calendarData && (
                  <span className="tnum rounded-full bg-teal-soft px-2.5 py-0.5 text-[11px] font-semibold text-teal">
                    {previewTotalKcal.toLocaleString("en-US")} /{" "}
                    {calendarData.targetKcal.toLocaleString("en-US")} kcal
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewDateKey(null)}
                  aria-label="ปิดพรีวิว"
                  className="rounded-lg p-1 text-ink-muted hover:text-ink-primary"
                >
                  <X aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
            </div>

            {previewLoading ? (
              <MealListSkeleton count={2} />
            ) : previewLogs.length === 0 ? (
              <p className="rounded-xl border border-border-subtle bg-canvas px-4 py-6 text-center text-xs text-ink-muted">
                ยังไม่มีรายการอาหารในวันนี้
              </p>
            ) : (
              <div className="space-y-2">
                {previewLogs.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="tnum shrink-0 text-[11px] font-medium text-ink-muted">
                        {formatBkkTime(item.eaten_at)}
                      </span>
                      <span className="truncate text-xs font-semibold text-ink-primary">
                        {item.menu_name}
                      </span>
                    </div>
                    <span className="tnum shrink-0 text-xs font-bold text-ink-secondary">
                      {item.kcal} kcal
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Link
              href={`/?date=${previewDateKey}`}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-accent text-xs font-semibold text-on-accent transition-opacity hover:opacity-90"
            >
              <span>ไปแก้ไขในหน้าบันทึก</span>
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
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
            <X aria-hidden="true" className="h-5 w-5" />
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
