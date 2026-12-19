"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { getWeekDateKeys } from "@/lib/date-bkk";
import { formatThaiShortDate, getThaiWeekdayAndDay } from "@/lib/ui-format";
import type { WeeklySummary } from "@/lib/weekly-stats";

export interface DailyChartPoint {
  dateKey: string;
  kcal: number;
  hasBuffet: boolean;
}

interface WeeklyDashboardViewProps {
  summaries: WeeklySummary[];
  dailyPointsByWeek: Record<string, DailyChartPoint[]>;
  targetKcal: number;
  targetProtein: number;
}

export function WeeklyDashboardView({
  summaries,
  dailyPointsByWeek,
  targetKcal,
  targetProtein,
}: WeeklyDashboardViewProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const current = summaries[selectedIndex] ?? null;
  const weekKeys = current ? getWeekDateKeys(current.weekStart) : [];
  const weekPoints = current
    ? dailyPointsByWeek[current.weekStart] ?? []
    : [];
  const pointMap = new Map(weekPoints.map((p) => [p.dateKey, p]));

  const maxKcal = Math.max(
    targetKcal,
    ...weekPoints.map((p) => p.kcal),
    1
  );

  // 4-week weight trend SVG points (oldest -> newest)
  const weightTrend = summaries
    .slice(0, 4)
    .reverse()
    .filter((s) => s.avgWeightKg !== null);

  let polylinePoints = "";
  if (weightTrend.length >= 2) {
    const minW = Math.min(...weightTrend.map((s) => s.avgWeightKg!));
    const maxW = Math.max(...weightTrend.map((s) => s.avgWeightKg!));
    const span = Math.max(0.2, maxW - minW);
    polylinePoints = weightTrend
      .map((s, idx) => {
        const x = (idx / (weightTrend.length - 1)) * 310 + 6;
        const y = 32 - ((s.avgWeightKg! - minW) / span) * 24;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }

  return (
    <AppShell>
      {/* Header */}
      <header className="flex h-9 items-center justify-between">
        <h1 className="text-lg font-bold text-ink-primary">สรุปรายสัปดาห์</h1>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
          <span className="h-1.5 w-1.5 rounded-full bg-teal" />
          <span className="tnum">
            บันทึก {current?.loggedDays ?? 0}/7 วัน
          </span>
        </div>
      </header>

      {!current ? (
        <div className="rounded-2xl border border-border-subtle bg-surface px-4 py-10 text-center">
          <p className="text-sm font-semibold text-ink-primary">
            ยังไม่มีข้อมูลรายสัปดาห์
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            เริ่มบันทึกอาหารหรือน้ำหนักเพื่อดูแนวโน้มรายสัปดาห์
          </p>
        </div>
      ) : (
        <>
          {/* Borderless Week Selector */}
          <div className="flex h-8 items-center justify-between">
            <button
              type="button"
              disabled={selectedIndex >= summaries.length - 1}
              onClick={() =>
                setSelectedIndex((i) => Math.min(summaries.length - 1, i + 1))
              }
              aria-label="สัปดาห์ก่อนหน้า"
              className="p-1 text-ink-secondary disabled:opacity-30"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="tnum text-[13px] font-semibold text-ink-primary">
              {formatThaiShortDate(weekKeys[0])} –{" "}
              {formatThaiShortDate(weekKeys[6])}
            </span>
            <button
              type="button"
              disabled={selectedIndex <= 0}
              onClick={() => setSelectedIndex((i) => Math.max(0, i - 1))}
              aria-label="สัปดาห์ถัดไป"
              className="p-1 text-ink-secondary disabled:opacity-30"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* 1 Matrix KPI Card (2x2 separated by Hairline) */}
          <section className="space-y-3 rounded-[18px] border border-border-subtle bg-surface p-4">
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <p className="text-[11px] text-ink-secondary">
                  Avg Kcal / วันจริง
                </p>
                <p className="tnum text-[22px] font-bold text-ink-primary">
                  {current.avgKcalPerLoggedDay !== null
                    ? current.avgKcalPerLoggedDay.toLocaleString("en-US")
                    : "—"}
                </p>
                <p className="tnum text-[10px] text-ink-muted">
                  หาร {current.loggedDays} วันที่บันทึก
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-secondary">
                  Avg Protein / วัน
                </p>
                <p className="tnum text-[22px] font-bold text-teal">
                  {current.avgProteinPerLoggedDay !== null
                    ? `${current.avgProteinPerLoggedDay} g`
                    : "—"}
                </p>
                <p className="tnum text-[10px] text-ink-muted">
                  เป้าหมาย {targetProtein} g/วัน
                </p>
              </div>
            </div>

            <div className="border-t border-border-subtle pt-3">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <p className="text-[11px] text-ink-secondary">Avg Weight</p>
                  <p className="tnum text-[22px] font-bold text-ink-primary">
                    {current.avgWeightKg !== null
                      ? `${current.avgWeightKg} kg`
                      : "—"}
                  </p>
                  <p
                    className={`tnum text-[10px] font-semibold ${
                      current.weightChangeKg !== null &&
                      current.weightChangeKg <= 0
                        ? "text-teal"
                        : "text-ink-muted"
                    }`}
                  >
                    {current.weightChangeKg !== null
                      ? `${current.weightChangeKg > 0 ? `+${current.weightChangeKg}` : current.weightChangeKg} kg สัปดาห์ก่อน`
                      : "รอข้อมูลเทียบสัปดาห์ก่อน"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-secondary">
                    มื้อ Buffet สัปดาห์นี้
                  </p>
                  <p className="tnum text-[22px] font-bold text-amber">
                    {current.buffetCount} มื้อ
                  </p>
                  <p className="tnum text-[10px] text-ink-muted">
                    Fat{" "}
                    {current.avgBodyFatPct !== null
                      ? `${current.avgBodyFatPct}%`
                      : "—"}{" "}
                    · Lean{" "}
                    {current.avgLeanMassKg !== null
                      ? `${current.avgLeanMassKg}`
                      : "—"}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Daily Kcal Bar Chart (Mon - Sun) */}
          <section className="space-y-3 rounded-[18px] border border-border-subtle bg-surface p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-bold text-ink-primary">
                แคลอรี่รายวัน
              </h2>
              <span className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                <span className="h-1.5 w-1.5 rounded-full bg-amber" />
                <span>วันที่มี Buffet</span>
              </span>
            </div>

            <div className="flex h-28 items-end justify-between gap-2 px-1 pt-2">
              {weekKeys.map((k) => {
                const { weekday } = getThaiWeekdayAndDay(k);
                const pt = pointMap.get(k);
                const kcal = pt?.kcal ?? 0;
                const heightPct =
                  kcal > 0
                    ? Math.max(12, Math.round((kcal / maxKcal) * 100))
                    : 10;
                const barColor =
                  kcal === 0
                    ? "bg-surface-elevated"
                    : pt?.hasBuffet
                      ? "bg-amber"
                      : kcal <= targetKcal
                        ? "bg-teal"
                        : "bg-accent";

                return (
                  <div
                    key={k}
                    className="flex flex-1 flex-col items-center gap-1.5"
                  >
                    <div className="flex h-24 w-full items-end justify-center">
                      <div
                        title={`${formatThaiShortDate(k)}: ${kcal} kcal`}
                        className={`w-6 rounded-t-md rounded-b-[2px] transition-all ${barColor}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-ink-secondary">
                      {weekday}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Flat Weight Trend Section on Canvas */}
          <section className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-bold text-ink-primary">
                แนวโน้มน้ำหนัก 4 สัปดาห์
              </h2>
              <span className="tnum text-xs font-semibold text-teal">
                {weightTrend.length >= 2
                  ? `${weightTrend[0].avgWeightKg} → ${weightTrend[weightTrend.length - 1].avgWeightKg} kg`
                  : weightTrend[0]?.avgWeightKg
                    ? `${weightTrend[0].avgWeightKg} kg`
                    : "—"}
              </span>
            </div>

            {polylinePoints ? (
              <svg
                viewBox="0 0 322 40"
                className="h-10 w-full overflow-visible"
                aria-label="กราฟแนวโน้มน้ำหนัก"
              >
                <polyline
                  fill="none"
                  stroke="var(--accent-teal)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylinePoints}
                />
              </svg>
            ) : (
              <p className="text-xs text-ink-muted">
                บันทึกน้ำหนักอย่างน้อย 2 สัปดาห์เพื่อแสดงกราฟแนวโน้ม
              </p>
            )}
          </section>
        </>
      )}
    </AppShell>
  );
}
