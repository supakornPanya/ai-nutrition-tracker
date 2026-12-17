import { describe, expect, it } from "vitest";
import {
  buildStorageImagePath,
  checkFoodDeduplication,
  shouldDeleteStorageObject,
} from "@/lib/dedup";

describe("dedup", () => {
  const existing = [
    {
      id: "log-1",
      menu_name: "ข้าวกะเพราอกไก่",
      eaten_at: "2026-12-17T05:14:00.000Z", // 12:14 BKK
      image_hash: "abc123",
    },
  ];

  it("returns hard_block when SHA-256 image_hash matches", () => {
    const res = checkFoodDeduplication(
      { imageHash: "ABC123", eatenAt: "2026-12-17T09:00:00.000Z" },
      existing
    );
    expect(res.status).toBe("hard_block");
  });

  it("returns soft_warning within 2 minutes (0s, 119s, 120s) for a different photo", () => {
    const at0s = checkFoodDeduplication(
      { imageHash: "def456", eatenAt: "2026-12-17T05:14:00.000Z" },
      existing
    );
    expect(at0s.status).toBe("soft_warning");

    const at119s = checkFoodDeduplication(
      { imageHash: "def456", eatenAt: "2026-12-17T05:15:59.000Z" },
      existing
    );
    expect(at119s.status).toBe("soft_warning");

    const at120s = checkFoodDeduplication(
      { imageHash: "def456", eatenAt: "2026-12-17T05:16:00.000Z" },
      existing
    );
    expect(at120s.status).toBe("soft_warning");
  });

  it("returns ok past 2 minutes (121s)", () => {
    const at121s = checkFoodDeduplication(
      { imageHash: "def456", eatenAt: "2026-12-17T05:16:01.000Z" },
      existing
    );
    expect(at121s.status).toBe("ok");
  });

  it("builds collision-safe Storage paths with shortId", () => {
    const p = buildStorageImagePath(
      "user-1",
      "2026-12-17T05:14:00.000Z",
      "webp",
      "9f8e7d6c"
    );
    expect(p).toBe("user-1/20261217_1214_9f8e7d6c.webp");
  });

  it("checks reference count before deleting Storage files", () => {
    expect(shouldDeleteStorageObject(0)).toBe(true);
    expect(shouldDeleteStorageObject(1)).toBe(false);
  });
});
