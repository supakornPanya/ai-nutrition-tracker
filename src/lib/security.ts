const SAFE_STORAGE_PATH_RE = /^[0-9a-f-]+\/[A-Za-z0-9._-]+$/i;

/**
 * Validates that a Storage object path strictly belongs to `userId`
 * and cannot traverse folders or escape the user's namespace.
 */
export function isOwnedStoragePath(
  path: unknown,
  userId: string
): path is string {
  if (typeof path !== "string" || !userId) {
    return false;
  }
  if (path.includes("..") || path.includes("\\")) {
    return false;
  }
  if (!path.startsWith(`${userId}/`)) {
    return false;
  }
  return SAFE_STORAGE_PATH_RE.test(path);
}

/**
 * Ensures an OAuth `next` redirect target stays strictly same-origin.
 */
export function sanitizeRedirectPath(
  next: string | null | undefined,
  origin: string
): string {
  if (!next) return "/";
  const trimmed = next.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return "/";
  }

  try {
    const parsed = new URL(trimmed, origin);
    if (parsed.origin !== origin) {
      return "/";
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

/**
 * Strips PostgREST filter control characters before passing text into `.or(ilike...)`.
 */
export function sanitizePostgrestSearchTerm(raw: string): string {
  return raw
    .replace(/[%_,().:"'\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

const rateBuckets = new Map<string, number[]>();

function pruneRateBuckets(nowMs: number, windowMs: number) {
  if (rateBuckets.size < 500) return;
  for (const [k, timestamps] of rateBuckets.entries()) {
    const kept = timestamps.filter((t) => nowMs - t < windowMs);
    if (kept.length === 0) {
      rateBuckets.delete(k);
    } else {
      rateBuckets.set(k, kept);
    }
  }
}

/**
 * Lightweight sliding-window rate limiter keyed by user/endpoint.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const nowMs = Date.now();
  pruneRateBuckets(nowMs, windowMs);

  const existing = rateBuckets.get(key) ?? [];
  const active = existing.filter((t) => nowMs - t < windowMs);

  if (active.length >= maxRequests) {
    const oldest = active[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (nowMs - oldest)) / 1000));
    rateBuckets.set(key, active);
    return { allowed: false, retryAfterSec };
  }

  active.push(nowMs);
  rateBuckets.set(key, active);
  return { allowed: true, retryAfterSec: 0 };
}
