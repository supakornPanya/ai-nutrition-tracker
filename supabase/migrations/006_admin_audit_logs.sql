-- =============================================================================
-- MacroLens — Migration 006: Admin Audit Logs
-- Tracks privileged admin operations (role changes, quota resets, token cleanup).
-- Accessed exclusively by service_role in /api/admin/* routes.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  admin_email text NOT NULL,
  action text NOT NULL CHECK (action IN ('role_change', 'quota_reset', 'cleanup_tokens')),
  target_user_id uuid REFERENCES public.user_profiles(user_id) ON DELETE SET NULL,
  target_email text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_admin_created
  ON public.admin_audit_logs (admin_user_id, created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admin_audit_logs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_audit_logs TO service_role;

NOTIFY pgrst, 'reload schema';
