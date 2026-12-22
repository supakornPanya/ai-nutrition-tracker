-- =============================================================================
-- MacroLens — Migration 005: Persistent Single-Use Fix-with-AI Nonce Table
-- Prevents freeFixToken replay across serverless instances (Vercel).
-- Accessed exclusively by service_role in API routes.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.consumed_fix_tokens (
  nonce text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_consumed_fix_tokens_expires_at
  ON public.consumed_fix_tokens (expires_at);

ALTER TABLE public.consumed_fix_tokens ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.consumed_fix_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.consumed_fix_tokens TO service_role;

NOTIFY pgrst, 'reload schema';
