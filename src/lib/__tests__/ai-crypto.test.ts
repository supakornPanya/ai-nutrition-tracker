import { describe, expect, it } from "vitest";
import { decryptApiKey, encryptApiKey, maskApiKey } from "@/lib/ai-crypto";

describe("ai-crypto", () => {
  const secret = "super-secret-encryption-key-32-chars";

  it("encrypts and decrypts an API key round-trip", () => {
    const raw = "sk-proj-abc123xyz9876";
    const cipher = encryptApiKey(raw, secret);
    expect(cipher.startsWith("v1:")).toBe(true);
    expect(cipher).not.toContain(raw);
    expect(decryptApiKey(cipher, secret)).toBe(raw);
  });

  it("fails decryption with wrong secret or tampered payload", () => {
    const cipher = encryptApiKey("sk-ant-test-key", secret);
    expect(() =>
      decryptApiKey(cipher, "another-wrong-secret-key-32-chars")
    ).toThrow();

    const parts = cipher.split(":");
    parts[3] = "AAAA" + parts[3].slice(4);
    expect(() => decryptApiKey(parts.join(":"), secret)).toThrow();
  });

  it("masks API keys leaving only last 4 characters", () => {
    expect(maskApiKey("sk-proj-12345678abcd")).toBe("••••abcd");
    expect(maskApiKey("abc")).toBe("••••");
  });
});
