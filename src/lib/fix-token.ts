import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getAiKeyEncryptionSecret, getSupabaseServiceRoleKey } from "@/lib/env";

const TOKEN_TTL_MS = 15 * 60 * 1000;
const consumedNonces = new Map<string, number>();

function getFixTokenSecret(override?: string): string {
  return (
    override?.trim() ||
    getAiKeyEncryptionSecret() ||
    getSupabaseServiceRoleKey() ||
    "macrolens-dev-fix-secret"
  );
}

function pruneExpiredNonces(nowMs: number) {
  if (consumedNonces.size < 200) return;
  for (const [nonce, exp] of consumedNonces.entries()) {
    if (exp <= nowMs) {
      consumedNonces.delete(nonce);
    }
  }
}

function signPayload(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function issueFreeFixToken(userId: string, secret?: string): string {
  const effectiveSecret = getFixTokenSecret(secret);
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = randomBytes(12).toString("hex");
  const payloadB64 = Buffer.from(
    JSON.stringify({ u: userId, exp, n: nonce }),
    "utf8"
  ).toString("base64url");
  const sig = signPayload(payloadB64, effectiveSecret);
  return `${payloadB64}.${sig}`;
}

export function consumeFreeFixToken(
  token: string,
  expectedUserId: string,
  secret?: string
): boolean {
  const parts = token.trim().split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return false;

  const effectiveSecret = getFixTokenSecret(secret);
  const expectedSig = signPayload(payloadB64, effectiveSecret);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return false;
  }

  let parsed: { u?: string; exp?: number; n?: string };
  try {
    parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { u?: string; exp?: number; n?: string };
  } catch {
    return false;
  }

  const nowMs = Date.now();
  if (
    parsed.u !== expectedUserId ||
    typeof parsed.exp !== "number" ||
    parsed.exp <= nowMs ||
    typeof parsed.n !== "string" ||
    parsed.n.length < 8
  ) {
    return false;
  }

  pruneExpiredNonces(nowMs);
  if (consumedNonces.has(parsed.n)) {
    return false;
  }
  consumedNonces.set(parsed.n, parsed.exp);
  return true;
}
