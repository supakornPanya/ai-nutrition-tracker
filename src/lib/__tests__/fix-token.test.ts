import { afterEach, describe, expect, it, vi } from "vitest";
import { consumeFreeFixToken, issueFreeFixToken } from "@/lib/fix-token";

describe("fix-token", () => {
  const secret = "test-fix-token-secret-32-characters";

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows single-use consumption for the matching user and rejects replay", () => {
    const token = issueFreeFixToken("user-1", secret);
    expect(consumeFreeFixToken(token, "user-1", secret)).toBe(true);
    expect(consumeFreeFixToken(token, "user-1", secret)).toBe(false);
  });

  it("rejects wrong user or tampered token", () => {
    const token = issueFreeFixToken("user-1", secret);
    expect(consumeFreeFixToken(token, "user-2", secret)).toBe(false);
    expect(consumeFreeFixToken(`${token}x`, "user-1", secret)).toBe(false);
  });

  it("fails closed when no secret is configured", () => {
    vi.stubEnv("AI_KEY_ENCRYPTION_SECRET", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(() => issueFreeFixToken("user-1")).toThrow(
      "Fix token secret is not configured"
    );
  });
});
