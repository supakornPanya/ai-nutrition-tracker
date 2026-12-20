-- =============================================================================
-- MacroLens — Migration 002: Multi-AI Provider/Model, BYOK Keys, Global Cap,
-- Date Source Clarity, and AI Visual Explanation
-- =============================================================================

-- 1. Extend user_profiles with preferred AI provider and model
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS ai_provider text NOT NULL DEFAULT 'gemini'
    CHECK (ai_provider IN ('gemini', 'openai', 'anthropic')),
  ADD COLUMN IF NOT EXISTS ai_model text NOT NULL DEFAULT 'gemini-3.5-flash-lite';

-- 2. Encrypted BYOK API Keys (server/service_role only — never readable by clients)
CREATE TABLE IF NOT EXISTS public.user_ai_keys (
  user_id uuid NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('gemini', 'openai', 'anthropic')),
  encrypted_key text NOT NULL,
  key_hint text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, provider)
);

ALTER TABLE public.user_ai_keys ENABLE ROW LEVEL SECURITY;

-- Explicitly no anon/authenticated policies on user_ai_keys; accessed only via service_role.

-- 3. Global Daily Cap counter for server-side .env AI keys
CREATE TABLE IF NOT EXISTS public.system_ai_daily_usage (
  usage_date date PRIMARY KEY,
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.system_ai_daily_usage ENABLE ROW LEVEL SECURITY;

-- 4. Atomic Quota RPCs with Global Daily Cap (Asia/Bangkok midnight reset, service_role only)
DROP FUNCTION IF EXISTS public.reserve_ai_quota(uuid, integer);

CREATE OR REPLACE FUNCTION public.reserve_ai_quota(
  p_user_id uuid,
  p_daily_limit integer DEFAULT 3,
  p_global_limit integer DEFAULT 100
)
RETURNS TABLE (
  allowed boolean,
  role text,
  daily_scan_count integer,
  remaining integer,
  global_exceeded boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Bangkok')::date;
  v_role text;
  v_count integer;
  v_last_date date;
  v_global_count integer;
BEGIN
  SELECT up.role, up.daily_scan_count, up.last_scan_date
  INTO v_role, v_count, v_last_date
  FROM public.user_profiles up
  WHERE up.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'user'::text, 0, 0, false;
    RETURN;
  END IF;

  IF v_last_date IS DISTINCT FROM v_today THEN
    v_count := 0;
  END IF;

  IF v_role = 'admin' THEN
    RETURN QUERY SELECT true, v_role, v_count, -1, false;
    RETURN;
  END IF;

  INSERT INTO public.system_ai_daily_usage (usage_date, request_count)
  VALUES (v_today, 0)
  ON CONFLICT (usage_date) DO NOTHING;

  SELECT s.request_count
  INTO v_global_count
  FROM public.system_ai_daily_usage s
  WHERE s.usage_date = v_today
  FOR UPDATE;

  IF COALESCE(v_global_count, 0) >= p_global_limit THEN
    RETURN QUERY SELECT false, v_role, v_count, GREATEST(p_daily_limit - v_count, 0), true;
    RETURN;
  END IF;

  IF v_count >= p_daily_limit THEN
    UPDATE public.user_profiles
    SET daily_scan_count = v_count,
        last_scan_date = v_today
    WHERE user_id = p_user_id;

    RETURN QUERY SELECT false, v_role, v_count, 0, false;
    RETURN;
  END IF;

  v_count := v_count + 1;

  UPDATE public.user_profiles
  SET daily_scan_count = v_count,
      last_scan_date = v_today
  WHERE user_id = p_user_id;

  UPDATE public.system_ai_daily_usage
  SET request_count = request_count + 1,
      updated_at = now()
  WHERE usage_date = v_today;

  RETURN QUERY SELECT true, v_role, v_count, GREATEST(p_daily_limit - v_count, 0), false;
END;
$$;

CREATE OR REPLACE FUNCTION public.refund_ai_quota(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Bangkok')::date;
  v_updated integer := 0;
BEGIN
  UPDATE public.user_profiles
  SET daily_scan_count = GREATEST(daily_scan_count - 1, 0)
  WHERE user_id = p_user_id
    AND role <> 'admin'
    AND last_scan_date = v_today
    AND daily_scan_count > 0;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated > 0 THEN
    UPDATE public.system_ai_daily_usage
    SET request_count = GREATEST(request_count - 1, 0),
        updated_at = now()
    WHERE usage_date = v_today;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_ai_quota(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_quota(uuid, integer, integer) TO service_role;

REVOKE ALL ON FUNCTION public.refund_ai_quota(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_ai_quota(uuid) TO service_role;

-- 5. Extend food_logs with date source clarity & AI visual explanation
ALTER TABLE public.food_logs
  ADD COLUMN IF NOT EXISTS eaten_at_source text NOT NULL DEFAULT 'upload_now'
    CHECK (eaten_at_source IN ('image_exif', 'upload_now', 'manual')),
  ADD COLUMN IF NOT EXISTS ai_explanation text;
