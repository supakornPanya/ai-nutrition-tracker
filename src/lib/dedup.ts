import { formatImageTimestampKey } from "@/lib/date-bkk";

export const DEDUP_WINDOW_MS = 2 * 60 * 1000;

export interface DedupCandidate {
  id: string;
  menu_name: string;
  eaten_at: string;
  image_hash: string | null;
}

export type DedupResult =
  | { status: "ok" }
  | { status: "hard_block"; matchedLog: DedupCandidate }
  | { status: "soft_warning"; matchedLog: DedupCandidate; diffSeconds: number };

/**
 * Two-tier food photo deduplication:
 * 1. Exact SHA-256 `image_hash` match -> `hard_block` (blocks AI & quota).
 * 2. Different photo within 2 minutes of an existing meal -> `soft_warning` (user can confirm).
 */
export function checkFoodDeduplication(
  input: { imageHash?: string | null; eatenAt: Date | string },
  existingLogs: DedupCandidate[]
): DedupResult {
  const normalizedHash = input.imageHash?.trim().toLowerCase() || null;

  if (normalizedHash) {
    const exactMatch = existingLogs.find(
      (log) => log.image_hash?.trim().toLowerCase() === normalizedHash
    );
    if (exactMatch) {
      return { status: "hard_block", matchedLog: exactMatch };
    }
  }

  const targetMs =
    typeof input.eatenAt === "string"
      ? new Date(input.eatenAt).getTime()
      : input.eatenAt.getTime();

  if (Number.isNaN(targetMs)) {
    return { status: "ok" };
  }

  let closestLog: DedupCandidate | null = null;
  let smallestDiffMs = Number.POSITIVE_INFINITY;

  for (const log of existingLogs) {
    const logMs = new Date(log.eaten_at).getTime();
    if (Number.isNaN(logMs)) continue;
    const diffMs = Math.abs(targetMs - logMs);
    if (diffMs <= DEDUP_WINDOW_MS && diffMs < smallestDiffMs) {
      smallestDiffMs = diffMs;
      closestLog = log;
    }
  }

  if (closestLog) {
    return {
      status: "soft_warning",
      matchedLog: closestLog,
      diffSeconds: Math.round(smallestDiffMs / 1000),
    };
  }

  return { status: "ok" };
}

/**
 * Builds a collision-safe Private Storage object path: `{userId}/{YYYYMMDD_HHMM}_{shortId}.{ext}`.
 */
export function buildStorageImagePath(
  userId: string,
  eatenAt: Date | string,
  ext: "webp" | "jpg",
  shortId?: string
): string {
  const tsKey = formatImageTimestampKey(eatenAt);
  const suffix =
    shortId?.trim() ||
    globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  return `${userId}/${tsKey}_${suffix}.${ext}`;
}

/**
 * Only delete a Storage object when no remaining `food_logs` rows (e.g. from Quick Add)
 * reference the same `image_path`.
 */
export function shouldDeleteStorageObject(
  remainingReferenceCount: number
): boolean {
  return remainingReferenceCount === 0;
}
