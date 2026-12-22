import { describe, expect, it } from "vitest";
import {
  buildMonthCalendarGrid,
  classifyDayCalorieStatus,
  formatCompactKcal,
  shiftBangkokDateKey,
  shiftYearMonth,
} from "@/lib/calendar-stats";

describe("calendar-stats", () => {
  it("classifies calorie statuses across all 4 thresholds", () => {
    expect(classifyDayCalorieStatus(0, 2000)).toBe("empty");
    expect(classifyDayCalorieStatus(1700, 2000)).toBe("on_target"); // 0.85
    expect(classifyDayCalorieStatus(2200, 2000)).toBe("on_target"); // 1.10
    expect(classifyDayCalorieStatus(1699, 2000)).toBe("under");
    expect(classifyDayCalorieStatus(2201, 2000)).toBe("over");
  });

  it("formats compact kcal and shifts dates/months accurately", () => {
    expect(formatCompactKcal(0)).toBe("");
    expect(formatCompactKcal(850)).toBe("850");
    expect(formatCompactKcal(2140)).toBe("2.1k");
    expect(shiftBangkokDateKey("2026-12-22", -7)).toBe("2026-12-15");
    expect(shiftBangkokDateKey("2026-12-28", 7)).toBe("2027-01-04");
    expect(shiftYearMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftYearMonth("2026-01", -1)).toBe("2025-12");
  });

  it("builds a Monday-first month grid with accurate KPI counts and streak", () => {
    const grid = buildMonthCalendarGrid(
      "2026-12",
      {
        "2026-11-30": { kcal: 2000, mealCount: 3 },
        "2026-12-01": { kcal: 2050, mealCount: 3 },
        "2026-12-02": { kcal: 1500, mealCount: 2 },
        "2026-12-03": { kcal: 2400, mealCount: 4 },
      },
      2000,
      "2026-12-03"
    );

    expect(grid.days.length % 7).toBe(0);
    // Dec 1, 2026 is Tuesday, so first cell is Nov 30 (Monday)
    expect(grid.days[0].dateKey).toBe("2026-11-30");
    expect(grid.days[0].inCurrentMonth).toBe(false);
    expect(grid.days[1].dateKey).toBe("2026-12-01");
    expect(grid.days[1].inCurrentMonth).toBe(true);
    expect(grid.loggedDays).toBe(3);
    expect(grid.onTargetDays).toBe(1);
    expect(grid.currentStreak).toBe(4);
  });

  it("computes food-only weekly summaries for each week row in the month grid", () => {
    const grid = buildMonthCalendarGrid(
      "2026-12",
      {
        "2026-11-30": { kcal: 2000, mealCount: 3, protein: 120, buffetCount: 0 },
        "2026-12-01": { kcal: 2200, mealCount: 3, protein: 140, buffetCount: 1 },
        "2026-12-02": { kcal: 1800, mealCount: 2, protein: 100, buffetCount: 0 },
      },
      2000,
      "2026-12-02",
      150
    );

    expect(grid.targetProtein).toBe(150);
    expect(grid.weeks.length).toBeGreaterThanOrEqual(4);
    expect(grid.weeks[0]).toEqual({
      weekStart: "2026-11-30",
      weekEnd: "2026-12-06",
      loggedDays: 3,
      avgKcalPerLoggedDay: 2000,
      avgProteinPerLoggedDay: 120,
      buffetCount: 1,
    });
    expect(grid.weeks[1]).toEqual({
      weekStart: "2026-12-07",
      weekEnd: "2026-12-13",
      loggedDays: 0,
      avgKcalPerLoggedDay: null,
      avgProteinPerLoggedDay: null,
      buffetCount: 0,
    });
  });
});
