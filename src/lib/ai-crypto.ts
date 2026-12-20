import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const VERSION_PREFIX = "v1";

function deriveKey(secret: string): Buffer {
  const trimmed = secret.trim();
  if (trimmed.length < 16) {
    throw new Error("AI_KEY_ENCRYPTION_SECRET must be at least 16 characters");
  }
  return createHash("sha256").update(trimmed, "utf8").digest();
}

export function encryptApiKey(plaintext: string, secret: string): string {
  const clean = plaintext.trim();
  if (!clean) {
    throw new Error("API key cannot be empty");
  }
  const key = deriveKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(clean, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    VERSION_PREFIX,
    iv.toString("base64"),
    tag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}

export function decryptApiKey(payload: string, secret: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new Error("Unsupported encrypted API key format");
  }
  const [, ivB64, tagB64, ctB64] = parts;
  const key = deriveKey(secret);
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(ctB64, "base64");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function maskApiKey(rawKey: string): string {
  const clean = rawKey.trim();
  if (clean.length < 4) {
    return "••••";
  }
  return `••••${clean.slice(-4)}`;
}
