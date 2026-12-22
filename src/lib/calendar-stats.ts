export type DayCalorieStatus = "empty" | "on_target" | "under" | "over";

export interface CalendarDayCell {
  dateKey: string;
  dayNum: number;
  inCurrentMonth: boolean;
  kcal: number;
  mealCount: number;
  status: DayCalorieStatus;
  isToday: boolean;
}

export interface MonthCalendarSummary {
  yearMonth: string;
  targetKcal: number;
  days: CalendarDayCell[];
  onTargetDays: number;
  loggedDays: number;
  currentStreak: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatUtcDateKey(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function classifyDayCalorieStatus(
  kcal: number,
  targetKcal: number
): DayCalorieStatus {
  if (!Number.isFinite(kcal) || kcal <= 0) {
    return "empty";
  }
  const safeTarget = Math.max(1, targetKcal);
  const ratio = kcal / safeTarget;
  if (ratio >= 0.85 && ratio <= 1.1) {
    return "on_target";
  }
  return ratio < 0.85 ? "under" : "over";
}

export function formatCompactKcal(kcal: number): string {
  if (!Number.isFinite(kcal) || kcal <= 0) {
    return "";
  }
  if (kcal >= 1000) {
    return `${(kcal / 1000).toFixed(1)}k`;
  }
  return String(Math.round(kcal));
}

export function shiftBangkokDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatUtcDateKey(utc);
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}`;
}

export function getMonthDateBounds(yearMonth: string): {
  firstDayKey: string;
  lastDayKey: string;
} {
  const [y, m] = yearMonth.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const last = new Date(Date.UTC(y, m, 0));
  return {
    firstDayKey: formatUtcDateKey(first),
    lastDayKey: formatUtcDateKey(last),
  };
}

export function buildMonthCalendarGrid(
  yearMonth: string,
  dailyTotals: Record<string, { kcal: number; mealCount: number }>,
  targetKcal: number,
  todayKey: string
): MonthCalendarSummary {
  const [y, m] = yearMonth.split("-").map(Number);
  const firstOfMonth = new Date(Date.UTC(y, m - 1, 1));
  const lastOfMonth = new Date(Date.UTC(y, m, 0));
  const daysInMonth = lastOfMonth.getUTCDate();

  // Monday-first offset: Mon=0 .. Sun=6
  const startDow = firstOfMonth.getUTCDay();
  const leadingPad = startDow === 0 ? 6 : startDow - 1;
  const totalCells = Math.ceil((leadingPad + daysInMonth) / 7) * 7;

  const days: CalendarDayCell[] = [];
  let onTargetDays = 0;
  let loggedDays = 0;

  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(Date.UTC(y, m - 1, 1 - leadingPad + i));
    const dateKey = formatUtcDateKey(cellDate);
    const inCurrentMonth =
      cellDate.getUTCFullYear() === y && cellDate.getUTCMonth() === m - 1;
    const entry = dailyTotals[dateKey];
    const kcal = Math.round(entry?.kcal ?? 0);
    const mealCount = entry?.mealCount ?? 0;
    const status = classifyDayCalorieStatus(kcal, targetKcal);

    if (inCurrentMonth && kcal > 0) {
      loggedDays += 1;
      if (status === "on_target") {
        onTargetDays += 1;
      }
    }

    days.push({
      dateKey,
      dayNum: cellDate.getUTCDate(),
      inCurrentMonth,
      kcal,
      mealCount,
      status,
      isToday: dateKey === todayKey,
    });
  }

  // Compute current streak ending at todayKey (or yesterday if today has no logs yet)
  let currentStreak = 0;
  const todayHasLog = (dailyTotals[todayKey]?.kcal ?? 0) > 0;
  let cursor = todayHasLog ? todayKey : shiftBangkokDateKey(todayKey, -1);

  for (let step = 0; step < 366; step += 1) {
    if ((dailyTotals[cursor]?.kcal ?? 0) > 0) {
      currentStreak += 1;
      cursor = shiftBangkokDateKey(cursor, -1);
    } else {
      break;
    }
  }

  return {
    yearMonth,
    targetKcal: Math.max(1, Math.round(targetKcal)),
    days,
    onTargetDays,
    loggedDays,
    currentStreak,
  };
}
