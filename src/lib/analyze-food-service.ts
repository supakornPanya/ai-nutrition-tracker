import {
  checkFoodDeduplication,
  type DedupCandidate,
} from "@/lib/dedup";
import type {
  AnalyzeFoodRequest,
  FoodAnalysisOutput,
} from "@/lib/gemini-schema";
import {
  buildBuffetPresetOutput,
  type BuffetPresetConfig,
} from "@/lib/nutrition";
import type { QuotaReservationResult } from "@/types/database";

export interface AnalyzeFoodDeps {
  profile: BuffetPresetConfig;
  findRecentLogs: () => Promise<DedupCandidate[]>;
  reserveQuota: () => Promise<QuotaReservationResult>;
  refundQuota: () => Promise<void>;
  analyzeWithAi: (input: {
    mode: "photo" | "text";
    imageBase64?: string;
    mimeType?: "image/webp" | "image/jpeg";
    textPrompt?: string;
    note?: string;
  }) => Promise<FoodAnalysisOutput>;
}

export type AnalyzeFoodServiceResult =
  | {
      ok: true;
      status: 200;
      skippedAi: boolean;
      analysis: FoodAnalysisOutput;
      buffetPreset: FoodAnalysisOutput;
      quota?: QuotaReservationResult;
    }
  | {
      ok: false;
      status: 200;
      code: "SOFT_WARNING_TIME";
      matchedLog: DedupCandidate;
      diffSeconds: number;
    }
  | {
      ok: false;
      status: 409;
      code: "DUPLICATE_IMAGE";
      matchedLog: DedupCandidate;
    }
  | {
      ok: false;
      status: 429;
      code: "QUOTA_EXCEEDED";
      quota: QuotaReservationResult;
    }
  | {
      ok: false;
      status: 422;
      code: "NOT_FOOD";
    }
  | {
      ok: false;
      status: 502;
      code: "AI_ERROR";
    };

/**
 * Orchestrates `/api/analyze-food` with strict quota protection:
 * - Pre-checked Buffet mode skips Dedup, Quota, and Gemini completely.
 * - Photo mode runs 2-tier Dedup before reserving quota.
 * - Quota is reserved atomically and automatically refunded on `NOT_FOOD` or AI error.
 */
export async function runAnalyzeFoodService(
  deps: AnalyzeFoodDeps,
  input: AnalyzeFoodRequest
): Promise<AnalyzeFoodServiceResult> {
  const buffetPreset = buildBuffetPresetOutput(deps.profile, input.textPrompt);

  if (input.isBuffetPrechecked) {
    return {
      ok: true,
      status: 200,
      skippedAi: true,
      analysis: buffetPreset,
      buffetPreset,
    };
  }

  if (input.mode === "photo") {
    const recentLogs = await deps.findRecentLogs();
    const eatenAt = input.eatenAt ?? new Date().toISOString();
    const dedup = checkFoodDeduplication(
      { imageHash: input.imageHash, eatenAt },
      recentLogs
    );

    if (dedup.status === "hard_block") {
      return {
        ok: false,
        status: 409,
        code: "DUPLICATE_IMAGE",
        matchedLog: dedup.matchedLog,
      };
    }

    if (dedup.status === "soft_warning" && !input.bypassSoftWarning) {
      return {
        ok: false,
        status: 200,
        code: "SOFT_WARNING_TIME",
        matchedLog: dedup.matchedLog,
        diffSeconds: dedup.diffSeconds,
      };
    }
  }

  const quota = await deps.reserveQuota();
  if (!quota.allowed) {
    return {
      ok: false,
      status: 429,
      code: "QUOTA_EXCEEDED",
      quota,
    };
  }

  let analysis: FoodAnalysisOutput;
  try {
    analysis = await deps.analyzeWithAi({
      mode: input.mode,
      imageBase64: input.imageBase64,
      mimeType: input.mimeType,
      textPrompt: input.textPrompt,
      note: input.note,
    });
  } catch {
    await deps.refundQuota();
    return {
      ok: false,
      status: 502,
      code: "AI_ERROR",
    };
  }

  if (!analysis.is_food) {
    await deps.refundQuota();
    return {
      ok: false,
      status: 422,
      code: "NOT_FOOD",
    };
  }

  return {
    ok: true,
    status: 200,
    skippedAi: false,
    analysis,
    buffetPreset,
    quota,
  };
}
