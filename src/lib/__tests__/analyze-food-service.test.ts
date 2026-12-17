import { describe, expect, it, vi } from "vitest";
import {
  runAnalyzeFoodService,
  type AnalyzeFoodDeps,
} from "@/lib/analyze-food-service";

function makeDeps(overrides?: Partial<AnalyzeFoodDeps>): AnalyzeFoodDeps {
  return {
    profile: {
      buffet_default_kcal: 2000,
      buffet_default_protein: 90,
      buffet_default_carb: 220,
      buffet_default_fat: 85,
    },
    findRecentLogs: vi.fn().mockResolvedValue([]),
    reserveQuota: vi.fn().mockResolvedValue({
      allowed: true,
      role: "user",
      daily_scan_count: 1,
      remaining: 2,
    }),
    refundQuota: vi.fn().mockResolvedValue(undefined),
    analyzeWithAi: vi.fn().mockResolvedValue({
      is_food: true,
      menu_name: "ข้าวกะเพราอกไก่",
      meal_type: "Normal",
      kcal: 550,
      protein_g: 40,
      carb_g: 55,
      fat_g: 15,
      breakdown: [],
      note: "",
    }),
    ...overrides,
  };
}

describe("analyze-food-service", () => {
  it("skips Dedup, Quota, and Gemini when isBuffetPrechecked is true", async () => {
    const deps = makeDeps();
    const res = await runAnalyzeFoodService(deps, {
      mode: "photo",
      isBuffetPrechecked: true,
      bypassSoftWarning: false,
      textPrompt: "ชาบูหมาล่า",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.skippedAi).toBe(true);
      expect(res.analysis.meal_type).toBe("Buffet");
      expect(res.analysis.kcal).toBe(2000);
    }
    expect(deps.reserveQuota).not.toHaveBeenCalled();
    expect(deps.analyzeWithAi).not.toHaveBeenCalled();
  });

  it("hard blocks exact duplicate image_hash without consuming quota", async () => {
    const deps = makeDeps({
      findRecentLogs: vi.fn().mockResolvedValue([
        {
          id: "1",
          menu_name: "ข้าวผัด",
          eaten_at: "2026-12-17T05:00:00.000Z",
          image_hash: "samehash",
        },
      ]),
    });

    const res = await runAnalyzeFoodService(deps, {
      mode: "photo",
      imageBase64: "abc",
      mimeType: "image/webp",
      imageHash: "samehash",
      eatenAt: "2026-12-17T08:00:00.000Z",
      isBuffetPrechecked: false,
      bypassSoftWarning: false,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("DUPLICATE_IMAGE");
      expect(res.status).toBe(409);
    }
    expect(deps.reserveQuota).not.toHaveBeenCalled();
  });

  it("returns soft warning within 2 minutes and proceeds when bypassSoftWarning is true", async () => {
    const deps = makeDeps({
      findRecentLogs: vi.fn().mockResolvedValue([
        {
          id: "1",
          menu_name: "ข้าวผัด",
          eaten_at: "2026-12-17T05:00:00.000Z",
          image_hash: "hash-a",
        },
      ]),
    });

    const warnRes = await runAnalyzeFoodService(deps, {
      mode: "photo",
      imageBase64: "abc",
      mimeType: "image/webp",
      imageHash: "hash-b",
      eatenAt: "2026-12-17T05:01:00.000Z",
      isBuffetPrechecked: false,
      bypassSoftWarning: false,
    });
    expect(warnRes.ok).toBe(false);
    if (!warnRes.ok) expect(warnRes.code).toBe("SOFT_WARNING_TIME");
    expect(deps.reserveQuota).not.toHaveBeenCalled();

    const okRes = await runAnalyzeFoodService(deps, {
      mode: "photo",
      imageBase64: "abc",
      mimeType: "image/webp",
      imageHash: "hash-b",
      eatenAt: "2026-12-17T05:01:00.000Z",
      isBuffetPrechecked: false,
      bypassSoftWarning: true,
    });
    expect(okRes.ok).toBe(true);
    expect(deps.reserveQuota).toHaveBeenCalledTimes(1);
  });

  it("returns 429 QUOTA_EXCEEDED when daily quota is exhausted", async () => {
    const deps = makeDeps({
      reserveQuota: vi.fn().mockResolvedValue({
        allowed: false,
        role: "user",
        daily_scan_count: 3,
        remaining: 0,
      }),
    });

    const res = await runAnalyzeFoodService(deps, {
      mode: "text",
      textPrompt: "อกไก่เซเว่น 1 ชิ้น",
      isBuffetPrechecked: false,
      bypassSoftWarning: false,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("QUOTA_EXCEEDED");
      expect(res.status).toBe(429);
    }
    expect(deps.analyzeWithAi).not.toHaveBeenCalled();
  });

  it("refunds quota when Gemini reports is_food = false or throws an error", async () => {
    const nonFoodDeps = makeDeps({
      analyzeWithAi: vi.fn().mockResolvedValue({
        is_food: false,
        menu_name: "ไม่ใช่รูปอาหาร",
        meal_type: "Normal",
        kcal: 0,
        protein_g: 0,
        carb_g: 0,
        fat_g: 0,
        breakdown: [],
        note: "",
      }),
    });
    const nonFoodRes = await runAnalyzeFoodService(nonFoodDeps, {
      mode: "photo",
      imageBase64: "abc",
      mimeType: "image/webp",
      isBuffetPrechecked: false,
      bypassSoftWarning: false,
    });
    expect(nonFoodRes.ok).toBe(false);
    if (!nonFoodRes.ok) expect(nonFoodRes.code).toBe("NOT_FOOD");
    expect(nonFoodDeps.refundQuota).toHaveBeenCalledTimes(1);

    const errDeps = makeDeps({
      analyzeWithAi: vi.fn().mockRejectedValue(new Error("429 Gemini error")),
    });
    const errRes = await runAnalyzeFoodService(errDeps, {
      mode: "text",
      textPrompt: "กาแฟเย็น",
      isBuffetPrechecked: false,
      bypassSoftWarning: false,
    });
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) expect(errRes.code).toBe("AI_ERROR");
    expect(errDeps.refundQuota).toHaveBeenCalledTimes(1);
  });
});
