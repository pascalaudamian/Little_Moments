-- =============================================================================
-- Migration 025: STORYNORA Premium Brand Identity Studio
-- Additive, non-destructive schema for strictly independent Brand Banners and
-- Logo Collection settings & audit history. Preserves all existing
-- global_appearance_settings and calendar_settings rows without mutation.
-- =============================================================================

-- 1. Independent Brand Banner Settings (Singleton)
CREATE TABLE IF NOT EXISTS public.brand_banner_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key TEXT NOT NULL UNIQUE DEFAULT 'default' CHECK (singleton_key = 'default'),
  active_banner_id TEXT NOT NULL DEFAULT 'story-forever'
    CHECK (active_banner_id IN ('story-forever', 'living-storybook', 'connected-memories')),
  desktop_artwork_key TEXT NOT NULL DEFAULT 'preset',
  tablet_artwork_key TEXT NOT NULL DEFAULT 'preset',
  mobile_artwork_key TEXT NOT NULL DEFAULT 'preset',
  focal_point TEXT NOT NULL DEFAULT 'center'
    CHECK (focal_point IN ('center', 'top', 'bottom', 'left', 'right')),
  overlay_style TEXT NOT NULL DEFAULT 'soft'
    CHECK (overlay_style IN ('none', 'soft', 'editorial', 'warm-scrim')),
  show_headline BOOLEAN NOT NULL DEFAULT true,
  show_supporting_text BOOLEAN NOT NULL DEFAULT true,
  show_logo_badge BOOLEAN NOT NULL DEFAULT false,
  text_alignment TEXT NOT NULL DEFAULT 'left'
    CHECK (text_alignment IN ('left', 'center')),
  text_placement TEXT NOT NULL DEFAULT 'split-left'
    CHECK (text_placement IN ('split-left', 'overlay-bottom', 'overlay-center')),
  custom_headline TEXT NOT NULL DEFAULT '',
  custom_supporting_text TEXT NOT NULL DEFAULT '',
  show_golden_thread BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. Independent Brand Banner Audit History
CREATE TABLE IF NOT EXISTS public.brand_banner_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  previous_banner_id TEXT,
  new_banner_id TEXT NOT NULL
    CHECK (new_banner_id IN ('story-forever', 'living-storybook', 'connected-memories')),
  previous_snapshot JSONB NOT NULL,
  new_snapshot JSONB NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_email TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 3. Independent Logo Collection Settings (Singleton)
CREATE TABLE IF NOT EXISTS public.brand_logo_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key TEXT NOT NULL UNIQUE DEFAULT 'default' CHECK (singleton_key = 'default'),
  active_logo_id TEXT NOT NULL DEFAULT 'primary'
    CHECK (active_logo_id IN ('primary', 'stacked', 'eternal-heart', 'story-heart', 'sn-monogram')),
  logo_size TEXT NOT NULL DEFAULT 'md'
    CHECK (logo_size IN ('sm', 'md', 'lg', 'xl')),
  alignment TEXT NOT NULL DEFAULT 'left'
    CHECK (alignment IN ('left', 'center', 'right')),
  display_mode TEXT NOT NULL DEFAULT 'symbol-wordmark'
    CHECK (display_mode IN ('symbol-wordmark', 'symbol-only', 'wordmark-only')),
  tone_mode TEXT NOT NULL DEFAULT 'auto'
    CHECK (tone_mode IN ('auto', 'light', 'dark', 'burgundy')),
  header_size TEXT NOT NULL DEFAULT 'balanced'
    CHECK (header_size IN ('compact', 'balanced', 'prominent')),
  compact_mobile BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 4. Independent Logo Collection Audit History
CREATE TABLE IF NOT EXISTS public.brand_logo_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  previous_logo_id TEXT,
  new_logo_id TEXT NOT NULL
    CHECK (new_logo_id IN ('primary', 'stacked', 'eternal-heart', 'story-heart', 'sn-monogram')),
  previous_snapshot JSONB NOT NULL,
  new_snapshot JSONB NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_email TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 5. Keep updated_at current automatically if trigger helper exists
DROP TRIGGER IF EXISTS trg_brand_banner_settings_updated_at ON public.brand_banner_settings;
CREATE TRIGGER trg_brand_banner_settings_updated_at
  BEFORE UPDATE ON public.brand_banner_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_brand_logo_settings_updated_at ON public.brand_logo_settings;
CREATE TRIGGER trg_brand_logo_settings_updated_at
  BEFORE UPDATE ON public.brand_logo_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 6. Idempotent singleton seed rows preserving all existing platform theme rows
INSERT INTO public.brand_banner_settings (
  singleton_key,
  active_banner_id
)
VALUES (
  'default',
  'story-forever'
)
ON CONFLICT (singleton_key) DO NOTHING;

INSERT INTO public.brand_logo_settings (
  singleton_key,
  active_logo_id
)
VALUES (
  'default',
  'primary'
)
ON CONFLICT (singleton_key) DO NOTHING;

-- 7. Row-Level Security (Public read of non-sensitive active singleton config; admin-only writes)
ALTER TABLE public.brand_banner_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_banner_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_logo_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_logo_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read brand banner settings" ON public.brand_banner_settings;
CREATE POLICY "Public can read brand banner settings"
  ON public.brand_banner_settings
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Only admins can modify brand banner settings" ON public.brand_banner_settings;
CREATE POLICY "Only admins can modify brand banner settings"
  ON public.brand_banner_settings
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Only admins can read or write brand banner history" ON public.brand_banner_history;
CREATE POLICY "Only admins can read or write brand banner history"
  ON public.brand_banner_history
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Public can read brand logo settings" ON public.brand_logo_settings;
CREATE POLICY "Public can read brand logo settings"
  ON public.brand_logo_settings
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Only admins can modify brand logo settings" ON public.brand_logo_settings;
CREATE POLICY "Only admins can modify brand logo settings"
  ON public.brand_logo_settings
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Only admins can read or write brand logo history" ON public.brand_logo_history;
CREATE POLICY "Only admins can read or write brand logo history"
  ON public.brand_logo_history
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );
