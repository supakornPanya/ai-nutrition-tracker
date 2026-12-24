import { describe, expect, it } from "vitest";
import {
  aggregateSourceBreakdown,
  aggregateUserSummaries,
  buildDailyAiTrend,
  formatBytes,
} from "@/lib/admin-stats";

describe("admin-stats", () => {
  it("fills missing days in 14-day AI usage trend and computes utilization", () => {
    const trend = buildDailyAiTrend(
      [
        { usage_date: "2026-12-24", request_count: 25 },
        { usage_date: "2026-12-20", request_count: 10 },
      ],
      "2026-12-24",
      100,
      14
    );

    expect(trend.points).toHaveLength(14);
    expect(trend.points[0].dateKey).toBe("2026-12-11");
    expect(trend.points[13].dateKey).toBe("2026-12-24");
    expect(trend.points[13].count).toBe(25);
    expect(trend.points[9].dateKey).toBe("2026-12-20");
    expect(trend.points[9].count).toBe(10);
    expect(trend.points[0].count).toBe(0);
    expect(trend.todayCount).toBe(25);
    expect(trend.utilizationPct).toBe(25);
  });

  it("aggregates counts and percentages across all 6 food sources", () => {
    const breakdown = aggregateSourceBreakdown([
      { source: "photo_ai" },
      { source: "photo_ai" },
      { source: "barcode" },
      { source: "manual" },
    ]);

    expect(breakdown).toHaveLength(6);
    expect(breakdown.find((x) => x.source === "photo_ai")).toEqual({
      source: "photo_ai",
      count: 2,
      pct: 50,
    });
    expect(breakdown.find((x) => x.source === "barcode")).toEqual({
      source: "barcode",
      count: 1,
      pct: 25,
    });
    expect(breakdown.find((x) => x.source === "label_ai")).toEqual({
      source: "label_ai",
      count: 0,
      pct: 0,
    });
  });

  it("aggregates user summaries with stale quota reset and BYOK providers only", () => {
    const storageMap = new Map([
      ["u-1", { imageCount: 4, storageBytes: 204800 }],
    ]);

    const summaries = aggregateUserSummaries(
      [
        {
          user_id: "u-1",
          email: "active@example.com",
          role: "user",
          daily_scan_count: 2,
          last_scan_date: "2026-12-24",
          ai_provider: "openai",
          created_at: "2026-12-01T00:00:00.000Z",
        },
        {
          user_id: "u-2",
          email: "stale@example.com",
          role: "user",
          daily_scan_count: 3,
          last_scan_date: "2026-12-23",
          ai_provider: "gemini",
          created_at: "2026-12-02T00:00:00.000Z",
        },
      ],
      [
        {
          user_id: "u-1",
          source: "photo_ai",
          created_at: "2026-12-24T05:00:00.000Z",
        },
        {
          user_id: "u-1",
          source: "manual",
          created_at: "2026-12-24T08:00:00.000Z",
        },
      ],
      [
        { user_id: "u-1", provider: "openai" },
        { user_id: "u-1", provider: "anthropic" },
      ],
      storageMap,
      "2026-12-24",
      3
    );

    expect(summaries[0].effectiveDailyScans).toBe(2);
    expect(summaries[0].byokProviders).toEqual(["anthropic", "openai"]);
    expect(summaries[0].totalLogs).toBe(2);
    expect(summaries[0].imageCount).toBe(4);
    expect(summaries[0].storageBytes).toBe(204800);
    expect(summaries[0].lastLogAt).toBe("2026-12-24T08:00:00.000Z");

    // Stale last_scan_date resets effective daily scans to 0
    expect(summaries[1].effectiveDailyScans).toBe(0);
    expect(summaries[1].byokProviders).toEqual([]);
    expect(summaries[1].totalLogs).toBe(0);
    expect(summaries[1].imageCount).toBe(0);
  });

  it("formats bytes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(2 * 1024 * 1024)).toBe("2.00 MB");
  });
});
