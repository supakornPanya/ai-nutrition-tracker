import { describe, expect, it } from "vitest";
import {
  formatImageTimestampKey,
  getBangkokDayRangeUtc,
  getMondayWeekStartBkk,
  getWeekDateKeys,
  toBangkokDateKey,
} from "@/lib/date-bkk";

describe("date-bkk", () => {
  it("converts UTC timestamps around Bangkok midnight accurately", () => {
    // 2026-12-17 16:59:59 UTC == 2026-12-17 23:59:59 BKK
    expect(toBangkokDateKey("2026-12-17T16:59:59.000Z")).toBe("2026-12-17");
    // 2026-12-17 17:00:00 UTC == 2026-12-18 00:00:00 BKK
    expect(toBangkokDateKey("2026-12-17T17:00:00.000Z")).toBe("2026-12-18");
  });

  it("formats image timestamp key YYYYMMDD_HHMM in Asia/Bangkok", () => {
    expect(formatImageTimestampKey("2026-12-17T05:14:00.000Z")).toBe(
      "20261217_1214"
    );
  });

  it("maps Monday through Sunday to the same Monday week start", () => {
    // 2026-12-14 is Monday, 2026-12-20 is Sunday
    expect(getMondayWeekStartBkk("2026-12-14")).toBe("2026-12-14");
    expect(getMondayWeekStartBkk("2026-12-17")).toBe("2026-12-14");
    expect(getMondayWeekStartBkk("2026-12-20")).toBe("2026-12-14");
    expect(getMondayWeekStartBkk("2026-12-21")).toBe("2026-12-21");
  });

  it("generates 7 consecutive day keys from Monday", () => {
    expect(getWeekDateKeys("2026-12-14")).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
  });

  it("computes exact UTC ISO bounds for a Bangkok calendar day", () => {
    const range = getBangkokDayRangeUtc("2026-12-17");
    expect(range.startIso).toBe("2026-12-16T17:00:00.000Z");
    expect(range.endIso).toBe("2026-12-17T16:59:59.999Z");
  });
});
