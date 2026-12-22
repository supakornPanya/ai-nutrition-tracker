"use client";

import { ChevronLeft, ChevronRight, Flame, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  formatCompactKcal,
  shiftYearMonth,
  type DayCalorieStatus,
  type MonthCalendarSummary,
} from "@/lib/calendar-stats";

interface MonthlyCalendarDrawerProps {
  selectedDateKey: string;
  todayKey: string;
  onSelectDate: (dateKey: string) => void;
  onClose: () => void;
}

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

const DOW_LABELS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

function formatYearMonthThai(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  return `${THAI_MONTHS_FULL[(m - 1) % 12] ?? ""} ${y}`;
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

export function MonthlyCalendarDrawer({
  selectedDateKey,
  todayKey,
  onSelectDate,
  onClose,
}: MonthlyCalendarDrawerProps) {
  const [activeMonth, setActiveMonth] = useState<string>(() =>
    selectedDateKey.slice(0, 7)
  );
  const [data, setData] = useState<MonthCalendarSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;

    async function fetchCalendar() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/food-logs/calendar?month=${encodeURIComponent(activeMonth)}`
        );
        const json = await res.json().catch(() => null);
        if (!cancelled && res.ok && json?.ok) {
          setData(json as MonthCalendarSummary);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchCalendar();
    return () => {
      cancelled = true;
    };
  }, [activeMonth]);

  const currentMonthKey = todayKey.slice(0, 7);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ปฏิทินสถิติรายเดือน"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto overscroll-contain rounded-t-[24px] border-t border-border-subtle bg-surface px-4 pb-8 pt-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-ink-primary">
              ปฏิทินสถิติรายเดือน
            </h2>
            <p className="tnum text-[11px] text-ink-muted">
              เป้า {data ? data.targetKcal.toLocaleString("en-US") : "—"} kcal/วัน
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeMonth !== currentMonthKey && (
              <button
                type="button"
                onClick={() => setActiveMonth(currentMonthKey)}
                className="rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[11px] font-semibold text-ink-primary"
              >
                เดือนนี้
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดปฏิทิน"
              className="rounded-lg p-1 text-ink-muted hover:text-ink-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Month Navigation */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveMonth((m) => shiftYearMonth(m, -1))}
            aria-label="เดือนก่อนหน้า"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated text-ink-primary hover:border-border-accent"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-bold text-ink-primary">
            {formatYearMonthThai(activeMonth)}
          </span>
          <button
            type="button"
            onClick={() => setActiveMonth((m) => shiftYearMonth(m, 1))}
            aria-label="เดือนถัดไป"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated text-ink-primary hover:border-border-accent"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Athletic KPI Telemetry Tiles */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-teal/50 bg-teal-soft px-2 py-2.5 text-center">
            <p className="tnum text-base font-bold text-teal">
              {data ? `${data.onTargetDays}` : "—"} วัน
            </p>
            <p className="text-[10px] font-medium text-ink-secondary">ตรงเป้า</p>
          </div>
          <div className="rounded-xl border border-border-subtle bg-surface-elevated/60 px-2 py-2.5 text-center">
            <p className="tnum text-base font-bold text-ink-primary">
              {data ? `${data.loggedDays}` : "—"} วัน
            </p>
            <p className="text-[10px] font-medium text-ink-secondary">
              บันทึกแล้ว
            </p>
          </div>
          <div className="rounded-xl border border-amber/50 bg-amber-soft px-2 py-2.5 text-center">
            <p className="tnum flex items-center justify-center gap-1 text-base font-bold text-amber">
              <Flame className="h-3.5 w-3.5" />
              <span>{data ? `${data.currentStreak}` : "—"} วัน</span>
            </p>
            <p className="text-[10px] font-medium text-ink-secondary">
              Streak
            </p>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold text-ink-muted">
          {DOW_LABELS.map((lbl) => (
            <span key={lbl}>{lbl}</span>
          ))}
        </div>

        {/* Calendar Grid */}
        {loading && !data ? (
          <div className="py-10 text-center text-xs text-ink-muted">
            กำลังโหลดสถิติรายเดือน…
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1.5">
            {(data?.days ?? []).map((cell) => {
              const isSelected = cell.dateKey === selectedDateKey;
              const compact = formatCompactKcal(cell.kcal);
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  aria-label={`วันที่ ${cell.dayNum} ${compact ? `${compact} kcal` : "ยังไม่มีบันทึก"}`}
                  onClick={() => {
                    onSelectDate(cell.dateKey);
                    onClose();
                  }}
                  className={`flex h-13 flex-col items-center justify-center gap-0.5 rounded-[11px] border transition-colors ${getStatusCellClass(
                    cell.status
                  )} ${cell.inCurrentMonth ? "" : "opacity-30"} ${
                    isSelected
                      ? "ring-2 ring-accent ring-offset-1 ring-offset-surface"
                      : ""
                  }`}
                >
                  <span
                    className={`tnum text-[11px] leading-none ${
                      cell.isToday || isSelected
                        ? "font-bold text-ink-primary"
                        : "font-semibold"
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  <span className="tnum text-[9px] font-semibold leading-none">
                    {compact || "—"}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas px-3 py-2.5 text-[10px] text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-teal" />
            <span>ตรงเป้า 85–110%</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber" />
            <span>ต่ำกว่าเป้า</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose" />
            <span>เกินเป้า</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-border-subtle" />
            <span>ว่าง</span>
          </span>
        </div>
      </div>
    </div>
  );
}
