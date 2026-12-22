"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  buildMonthCalendarGrid,
  shiftYearMonth,
  type CalendarDayCell,
} from "@/lib/calendar-stats";

interface CompactDatePickerModalProps {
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

export function CompactDatePickerModal({
  selectedDateKey,
  todayKey,
  onSelectDate,
  onClose,
}: CompactDatePickerModalProps) {
  const [activeMonth, setActiveMonth] = useState<string>(() =>
    selectedDateKey.slice(0, 7)
  );
  const [days, setDays] = useState<CalendarDayCell[]>(() =>
    buildMonthCalendarGrid(selectedDateKey.slice(0, 7), {}, 2200, todayKey).days
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function changeMonth(nextMonth: string) {
    setActiveMonth(nextMonth);
    setDays(buildMonthCalendarGrid(nextMonth, {}, 2200, todayKey).days);
  }

  useEffect(() => {
    let cancelled = false;

    async function loadDots() {
      try {
        const res = await fetch(
          `/api/food-logs/calendar?month=${encodeURIComponent(activeMonth)}`
        );
        const json = await res.json().catch(() => null);
        if (!cancelled && res.ok && json?.ok && Array.isArray(json.days)) {
          setDays(json.days as CalendarDayCell[]);
        }
      } catch {
        // Keep clean empty dots if network fails
      }
    }

    void loadDots();
    return () => {
      cancelled = true;
    };
  }, [activeMonth]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="เลือกวันที่ (บันทึก/แก้ไข)"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] md:items-center md:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md space-y-3.5 overflow-y-auto overscroll-contain rounded-t-[24px] border-t border-border-subtle bg-surface px-4 pb-8 pt-4 md:max-w-sm md:rounded-2xl md:border md:p-5"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink-primary">
            เลือกวันที่ (บันทึก/แก้ไข)
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectDate(todayKey);
                onClose();
              }}
              className="rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[11px] font-semibold text-ink-primary transition-colors hover:border-border-accent"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดตัวเลือกวันที่"
              className="rounded-lg p-1 text-ink-muted hover:text-ink-primary"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Month Navigation */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => changeMonth(shiftYearMonth(activeMonth, -1))}
            aria-label="เดือนก่อนหน้า"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated text-ink-primary transition-colors hover:border-border-accent"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          </button>
          <span className="text-sm font-bold text-ink-primary">
            {formatYearMonthThai(activeMonth)}
          </span>
          <button
            type="button"
            onClick={() => changeMonth(shiftYearMonth(activeMonth, 1))}
            aria-label="เดือนถัดไป"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated text-ink-primary transition-colors hover:border-border-accent"
          >
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-ink-muted">
          {DOW_LABELS.map((lbl) => (
            <span key={lbl}>{lbl}</span>
          ))}
        </div>

        {/* Minimal Day Grid (no heatmap colors, subtle dots only) */}
        <div className="grid grid-cols-7 gap-1">
          {days.map((cell) => {
            const isSelected = cell.dateKey === selectedDateKey;
            const hasLogs = cell.kcal > 0;
            return (
              <button
                key={cell.dateKey}
                type="button"
                aria-label={`วันที่ ${cell.dayNum}${cell.isToday ? " (วันนี้)" : ""}${hasLogs ? " มีบันทึก" : ""}`}
                onClick={() => {
                  onSelectDate(cell.dateKey);
                  onClose();
                }}
                className={`flex h-10 flex-col items-center justify-center gap-0.5 rounded-[10px] transition-colors ${
                  isSelected
                    ? "bg-accent font-bold text-on-accent"
                    : cell.isToday
                      ? "border border-border-accent font-bold text-ink-primary hover:bg-surface-elevated"
                      : "text-ink-primary hover:bg-surface-elevated"
                } ${cell.inCurrentMonth ? "" : "opacity-35"}`}
              >
                <span className="tnum text-xs leading-none">{cell.dayNum}</span>
                <span
                  aria-hidden="true"
                  className={`h-1 w-1 rounded-full ${
                    hasLogs
                      ? isSelected
                        ? "bg-on-accent"
                        : "bg-ink-muted"
                      : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
