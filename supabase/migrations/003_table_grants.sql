-- =============================================================================
-- MacroLens — Migration 003: Explicit Table Privileges (GRANT)
-- Fixes PostgreSQL 42501 "permission denied for table ..." on newer Supabase
-- projects where default privileges are not auto-granted to authenticated/service_role.
-- RLS policies from 001_init.sql still enforce per-user row isolation.
-- =============================================================================

GRANT USAGE ON SCHEMA public TO authenticated, service_role;

-- Authenticated users (protected by Row Level Security policies)
GRANT SELECT, UPDATE ON public.user_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.food_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.body_metrics TO authenticated;

-- Service role (server-side API routes & auth callback)
GRANT ALL ON public.user_profiles, public.food_logs, public.body_metrics, public.user_ai_keys, public.system_ai_daily_usage TO service_role;

-- Ensure sensitive tables remain unreachable by anon/authenticated
REVOKE ALL ON public.user_ai_keys, public.system_ai_daily_usage FROM PUBLIC, anon, authenticated;

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
