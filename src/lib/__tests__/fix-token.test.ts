import { describe, expect, it } from "vitest";
import { consumeFreeFixToken, issueFreeFixToken } from "@/lib/fix-token";

describe("fix-token", () => {
  const secret = "test-fix-token-secret-32-characters";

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
});
