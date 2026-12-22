import { describe, expect, it } from "vitest";
import {
  checkRateLimit,
  isOwnedStoragePath,
  sanitizePostgrestSearchTerm,
  sanitizeRedirectPath,
} from "@/lib/security";

describe("security helpers", () => {
  it("enforces strict per-user ownership and rejects traversal in storage paths", () => {
    const uid = "11111111-2222-3333-4444-555555555555";
    expect(isOwnedStoragePath(`${uid}/20261222_1200_abcd1234.webp`, uid)).toBe(
      true
    );
    expect(
      isOwnedStoragePath("99999999-2222-3333-4444-555555555555/file.webp", uid)
    ).toBe(false);
    expect(isOwnedStoragePath(`${uid}/../other/file.webp`, uid)).toBe(false);
    expect(isOwnedStoragePath(`${uid}\\file.webp`, uid)).toBe(false);
    expect(isOwnedStoragePath(`${uid}/sub/file.webp`, uid)).toBe(false);
  });

  it("blocks open redirects and allows same-origin relative paths", () => {
    const origin = "https://macrolens.vercel.app";
    expect(sanitizeRedirectPath("/history?tab=list", origin)).toBe(
      "/history?tab=list"
    );
    expect(sanitizeRedirectPath("//evil.com/phish", origin)).toBe("/");
    expect(sanitizeRedirectPath("/\\evil.com", origin)).toBe("/");
    expect(sanitizeRedirectPath("https://evil.com", origin)).toBe("/");
    expect(sanitizeRedirectPath(null, origin)).toBe("/");
  });

  it("strips PostgREST filter characters while preserving Thai/English text", () => {
    expect(
      sanitizePostgrestSearchTerm('กะเพรา%,().:"\'\\ chicken')
    ).toBe("กะเพรา chicken");
  });

  it("rate limits requests beyond the configured window threshold", () => {
    const key = `test-limit-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
  });
});
