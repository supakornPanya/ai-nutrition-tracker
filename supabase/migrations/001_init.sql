-- =============================================================================
-- MacroLens (AI Food & Body Composition Tracker) — Initial Schema & Security
-- =============================================================================

-- 1. User Profiles
CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  daily_scan_count integer NOT NULL DEFAULT 0 CHECK (daily_scan_count >= 0),
  last_scan_date date,
  target_kcal integer NOT NULL DEFAULT 2200 CHECK (target_kcal > 0),
  target_protein_g integer NOT NULL DEFAULT 140 CHECK (target_protein_g >= 0),
  target_carb_g integer NOT NULL DEFAULT 220 CHECK (target_carb_g >= 0),
  target_fat_g integer NOT NULL DEFAULT 70 CHECK (target_fat_g >= 0),
  buffet_default_kcal integer NOT NULL DEFAULT 2000 CHECK (buffet_default_kcal >= 0),
  buffet_default_protein integer NOT NULL DEFAULT 90 CHECK (buffet_default_protein >= 0),
  buffet_default_carb integer NOT NULL DEFAULT 220 CHECK (buffet_default_carb >= 0),
  buffet_default_fat integer NOT NULL DEFAULT 85 CHECK (buffet_default_fat >= 0),
  theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Food Logs
CREATE TABLE IF NOT EXISTS public.food_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  eaten_at timestamptz NOT NULL,
  source text NOT NULL CHECK (source IN ('photo_ai', 'text_ai', 'manual', 'quick_add')),
  image_hash text,
  image_path text,
  meal_type text NOT NULL DEFAULT 'Normal' CHECK (meal_type IN ('Normal', 'Buffet')),
  menu_name text NOT NULL,
  kcal integer NOT NULL CHECK (kcal >= 0),
  protein_g numeric(6,1) NOT NULL CHECK (protein_g >= 0),
  carb_g numeric(6,1) NOT NULL CHECK (carb_g >= 0),
  fat_g numeric(6,1) NOT NULL CHECK (fat_g >= 0),
  breakdown jsonb,
  is_favorite boolean NOT NULL DEFAULT false,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_food_logs_user_eaten_at
  ON public.food_logs (user_id, eaten_at DESC);

CREATE INDEX IF NOT EXISTS idx_food_logs_user_image_hash
  ON public.food_logs (user_id, image_hash)
  WHERE image_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_food_logs_user_favorites
  ON public.food_logs (user_id, created_at DESC)
  WHERE is_favorite = true;

CREATE INDEX IF NOT EXISTS idx_food_logs_user_image_path
  ON public.food_logs (user_id, image_path)
  WHERE image_path IS NOT NULL;

-- 3. Body Metrics (lean_mass_kg computed automatically when body_fat_pct is present)
CREATE TABLE IF NOT EXISTS public.body_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  recorded_date date NOT NULL,
  weight_kg numeric(5,2) NOT NULL CHECK (weight_kg > 0),
  body_fat_pct numeric(4,1) CHECK (body_fat_pct >= 0 AND body_fat_pct <= 100),
  muscle_mass_kg numeric(5,2) CHECK (muscle_mass_kg >= 0),
  lean_mass_kg numeric(5,2) GENERATED ALWAYS AS (
    CASE
      WHEN body_fat_pct IS NOT NULL
        THEN ROUND(weight_kg * (1 - body_fat_pct / 100.0), 2)
      ELSE NULL
    END
  ) STORED,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, recorded_date)
);

CREATE INDEX IF NOT EXISTS idx_body_metrics_user_date
  ON public.body_metrics (user_id, recorded_date DESC);

-- 4. Row Level Security (RLS)
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.body_metrics ENABLE ROW LEVEL SECURITY;

-- user_profiles policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.user_profiles;
CREATE POLICY "Users can view own profile"
  ON public.user_profiles FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own profile settings" ON public.user_profiles;
CREATE POLICY "Users can update own profile settings"
  ON public.user_profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- food_logs policies
DROP POLICY IF EXISTS "Users can manage own food logs" ON public.food_logs;
CREATE POLICY "Users can manage own food logs"
  ON public.food_logs FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- body_metrics policies
DROP POLICY IF EXISTS "Users can manage own body metrics" ON public.body_metrics;
CREATE POLICY "Users can manage own body metrics"
  ON public.body_metrics FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 5. Security Triggers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_profiles (user_id, email, role)
  VALUES (NEW.id, COALESCE(NEW.email, ''), 'user')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Lock privileged columns (role, daily_scan_count, last_scan_date) against client-side edits
CREATE OR REPLACE FUNCTION public.protect_user_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.daily_scan_count IS DISTINCT FROM OLD.daily_scan_count
       OR NEW.last_scan_date IS DISTINCT FROM OLD.last_scan_date THEN
      RAISE EXCEPTION 'Modifying privileged profile fields is not allowed';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_user_profile_columns ON public.user_profiles;
CREATE TRIGGER protect_user_profile_columns
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_user_profile_privileged_columns();

-- 6. Atomic Quota RPCs (Asia/Bangkok midnight reset, service_role only)
CREATE OR REPLACE FUNCTION public.reserve_ai_quota(
  p_user_id uuid,
  p_daily_limit integer DEFAULT 3
)
RETURNS TABLE (
  allowed boolean,
  role text,
  daily_scan_count integer,
  remaining integer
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
BEGIN
  SELECT up.role, up.daily_scan_count, up.last_scan_date
  INTO v_role, v_count, v_last_date
  FROM public.user_profiles up
  WHERE up.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'user'::text, 0, 0;
    RETURN;
  END IF;

  IF v_last_date IS DISTINCT FROM v_today THEN
    v_count := 0;
  END IF;

  IF v_role = 'admin' THEN
    RETURN QUERY SELECT true, v_role, v_count, -1;
    RETURN;
  END IF;

  IF v_count >= p_daily_limit THEN
    UPDATE public.user_profiles
    SET daily_scan_count = v_count,
        last_scan_date = v_today
    WHERE user_id = p_user_id;

    RETURN QUERY SELECT false, v_role, v_count, 0;
    RETURN;
  END IF;

  v_count := v_count + 1;

  UPDATE public.user_profiles
  SET daily_scan_count = v_count,
      last_scan_date = v_today
  WHERE user_id = p_user_id;

  RETURN QUERY SELECT true, v_role, v_count, GREATEST(p_daily_limit - v_count, 0);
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
BEGIN
  UPDATE public.user_profiles
  SET daily_scan_count = GREATEST(daily_scan_count - 1, 0)
  WHERE user_id = p_user_id
    AND role <> 'admin'
    AND last_scan_date = v_today;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_ai_quota(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_quota(uuid, integer) TO service_role;

REVOKE ALL ON FUNCTION public.refund_ai_quota(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_ai_quota(uuid) TO service_role;

-- 7. Private Storage Bucket & RLS (food-images)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('food-images', 'food-images', false, 524288, ARRAY['image/webp', 'image/jpeg'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users can view own food images" ON storage.objects;
CREATE POLICY "Users can view own food images"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'food-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users can upload own food images" ON storage.objects;
CREATE POLICY "Users can upload own food images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'food-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users can delete own food images" ON storage.objects;
CREATE POLICY "Users can delete own food images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'food-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
