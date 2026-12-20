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
import type { AiProvider, QuotaReservationResult } from "@/types/database";

export interface AnalyzeFoodDeps {
  profile: BuffetPresetConfig;
  provider?: AiProvider;
  usingByok?: boolean;
  providerAccessError?: "BYOK_REQUIRED" | "PROVIDER_NOT_CONFIGURED";
  findRecentLogs: () => Promise<DedupCandidate[]>;
  reserveQuota: () => Promise<QuotaReservationResult>;
  refundQuota: () => Promise<void>;
  analyzeWithAi: (input: {
    mode: "photo" | "text" | "label";
    imageBase64?: string;
    mimeType?: "image/webp" | "image/jpeg";
    textPrompt?: string;
    note?: string;
  }) => Promise<FoodAnalysisOutput>;
}

export type AiErrorReason =
  | "RATE_LIMITED"
  | "UNAVAILABLE"
  | "MODEL_UNAVAILABLE"
  | "AUTH_ERROR"
  | "UNKNOWN";

export function classifyAiError(err: unknown): AiErrorReason {
  const msg = err instanceof Error ? err.message : String(err);
  if (/429|RESOURCE_EXHAUSTED|RATE_LIMIT/i.test(msg)) {
    return "RATE_LIMITED";
  }
  if (/404|NOT_FOUND|no longer available/i.test(msg)) {
    return "MODEL_UNAVAILABLE";
  }
  if (/401|403|API[_\s-]?KEY|UNAUTHENTICATED|PERMISSION_DENIED/i.test(msg)) {
    return "AUTH_ERROR";
  }
  if (
    /503|UNAVAILABLE|overloaded|timeout|ETIMEDOUT|fetch failed|ECONNRESET/i.test(
      msg
    )
  ) {
    return "UNAVAILABLE";
  }
  return "UNKNOWN";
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
      status: 429;
      code: "GLOBAL_QUOTA_EXCEEDED";
    }
  | {
      ok: false;
      status: 403;
      code: "BYOK_REQUIRED";
      provider: AiProvider;
    }
  | {
      ok: false;
      status: 503;
      code: "PROVIDER_NOT_CONFIGURED";
      provider: AiProvider;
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
      reason: AiErrorReason;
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

  if (input.mode === "photo" || input.mode === "label") {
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

  if (deps.providerAccessError === "BYOK_REQUIRED") {
    return {
      ok: false,
      status: 403,
      code: "BYOK_REQUIRED",
      provider: deps.provider ?? "openai",
    };
  }

  if (deps.providerAccessError === "PROVIDER_NOT_CONFIGURED") {
    return {
      ok: false,
      status: 503,
      code: "PROVIDER_NOT_CONFIGURED",
      provider: deps.provider ?? "gemini",
    };
  }

  const usingByok = Boolean(deps.usingByok);
  let quota: QuotaReservationResult | undefined;

  if (!usingByok) {
    quota = await deps.reserveQuota();
    if (quota.global_exceeded) {
      return {
        ok: false,
        status: 429,
        code: "GLOBAL_QUOTA_EXCEEDED",
      };
    }
    if (!quota.allowed) {
      return {
        ok: false,
        status: 429,
        code: "QUOTA_EXCEEDED",
        quota,
      };
    }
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
  } catch (err) {
    console.error("[analyze-food] AI error:", err);
    if (!usingByok) {
      await deps.refundQuota();
    }
    return {
      ok: false,
      status: 502,
      code: "AI_ERROR",
      reason: classifyAiError(err),
    };
  }

  if (!analysis.is_food) {
    if (!usingByok) {
      await deps.refundQuota();
    }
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
