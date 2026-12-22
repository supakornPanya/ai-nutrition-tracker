import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAiKeyEncryptionSecret, getSupabaseServiceRoleKey } from "@/lib/env";

const TOKEN_TTL_MS = 15 * 60 * 1000;
const consumedNonces = new Map<string, number>();

function getFixTokenSecret(override?: string): string {
  const secret =
    override?.trim() ||
    getAiKeyEncryptionSecret() ||
    getSupabaseServiceRoleKey();
  if (!secret) {
    throw new Error("Fix token secret is not configured");
  }
  return secret;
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

export function verifyFreeFixTokenPayload(
  token: string,
  expectedUserId: string,
  secret?: string
): { nonce: string; exp: number } | null {
  const parts = token.trim().split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  let effectiveSecret: string;
  try {
    effectiveSecret = getFixTokenSecret(secret);
  } catch {
    return null;
  }

  const expectedSig = signPayload(payloadB64, effectiveSecret);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  let parsed: { u?: string; exp?: number; n?: string };
  try {
    parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { u?: string; exp?: number; n?: string };
  } catch {
    return null;
  }

  const nowMs = Date.now();
  if (
    parsed.u !== expectedUserId ||
    typeof parsed.exp !== "number" ||
    parsed.exp <= nowMs ||
    typeof parsed.n !== "string" ||
    parsed.n.length < 8
  ) {
    return null;
  }

  return { nonce: parsed.n, exp: parsed.exp };
}

export function consumeFreeFixToken(
  token: string,
  expectedUserId: string,
  secret?: string
): boolean {
  const verified = verifyFreeFixTokenPayload(token, expectedUserId, secret);
  if (!verified) return false;

  pruneExpiredNonces(Date.now());
  if (consumedNonces.has(verified.nonce)) {
    return false;
  }
  consumedNonces.set(verified.nonce, verified.exp);
  return true;
}

/**
 * Serverless-safe single-use consumption backed by `public.consumed_fix_tokens`
 * with automatic fallback to in-memory nonce tracking if migration 005 is not yet applied.
 */
export async function consumeFreeFixTokenPersistent(
  adminClient: SupabaseClient | null,
  token: string,
  expectedUserId: string,
  secret?: string
): Promise<boolean> {
  const verified = verifyFreeFixTokenPayload(token, expectedUserId, secret);
  if (!verified) return false;

  const nowMs = Date.now();
  pruneExpiredNonces(nowMs);
  if (consumedNonces.has(verified.nonce)) {
    return false;
  }

  if (adminClient) {
    const { error } = await adminClient.from("consumed_fix_tokens").insert({
      nonce: verified.nonce,
      user_id: expectedUserId,
      expires_at: new Date(verified.exp).toISOString(),
    });

    if (!error) {
      consumedNonces.set(verified.nonce, verified.exp);
      return true;
    }

    // Unique violation -> token was already consumed on another instance
    if (error.code === "23505") {
      consumedNonces.set(verified.nonce, verified.exp);
      return false;
    }

    // Table not yet created (migration 005 pending) -> fallback to in-memory
    if (error.code === "42P01" || error.code === "PGRST205") {
      console.warn(
        "[fix-token] consumed_fix_tokens table missing; run migration 005 for cross-instance replay protection."
      );
      consumedNonces.set(verified.nonce, verified.exp);
      return true;
    }

    console.error("[fix-token] Failed to persist nonce:", error);
    return false;
  }

  consumedNonces.set(verified.nonce, verified.exp);
  return true;
}
