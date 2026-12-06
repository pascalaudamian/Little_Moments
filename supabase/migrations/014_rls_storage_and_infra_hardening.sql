-- =============================================================================
-- 24 Little Moments – Digital Family Memories Platform
-- Migration 014: RLS Hardening, Template Table Alignment, Storage & Infra Readiness
-- Idempotent & strictly non-destructive: preserves all existing rows and buckets.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Align public.platform_templates with PlatformStore queries
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  supported_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  theme_id TEXT NOT NULL DEFAULT 'elegant-christmas',
  preview_image TEXT NOT NULL DEFAULT '',
  design_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_platform_templates_owner
  ON public.platform_templates(owner_user_id, created_at DESC);

DO $$
BEGIN
  IF to_regclass('public.templates') IS NOT NULL THEN
    INSERT INTO public.platform_templates (
      id,
      slug,
      name,
      category,
      description,
      supported_types,
      theme_id,
      design_config,
      is_premium,
      is_system,
      owner_user_id,
      created_at
    )
    SELECT
      id,
      slug,
      name,
      category,
      description,
      supported_types,
      theme_id,
      design_config,
      is_premium,
      is_system,
      owner_user_id,
      created_at
    FROM public.templates
    ON CONFLICT (slug) DO NOTHING;
  END IF;
END;
$$;

ALTER TABLE public.platform_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view system and own platform templates" ON public.platform_templates;
CREATE POLICY "Users view system and own platform templates"
  ON public.platform_templates FOR SELECT TO authenticated
  USING (is_system = TRUE OR owner_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users manage own platform templates" ON public.platform_templates;
CREATE POLICY "Users manage own platform templates"
  ON public.platform_templates FOR ALL TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_admin());

-- -----------------------------------------------------------------------------
-- 2. Unified Resource Authorization Helpers for Shared Tables
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_resource_access(p_resource_type TEXT, p_resource_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_admin() THEN
    RETURN TRUE;
  END IF;

  IF p_resource_type = 'calendar' THEN
    RETURN public.has_calendar_access(p_resource_id);
  ELSIF p_resource_type = 'memory_wall' THEN
    RETURN public.has_memory_wall_access(p_resource_id);
  ELSIF p_resource_type = 'experience' THEN
    RETURN public.has_experience_access(p_resource_id);
  END IF;

  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_edit_resource(p_resource_type TEXT, p_resource_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_admin() THEN
    RETURN TRUE;
  END IF;

  IF p_resource_type = 'calendar' THEN
    RETURN public.is_calendar_editor(p_resource_id);
  ELSIF p_resource_type = 'memory_wall' THEN
    RETURN public.is_memory_wall_editor(p_resource_id);
  ELSIF p_resource_type = 'experience' THEN
    RETURN public.is_experience_editor(p_resource_id);
  END IF;

  RETURN FALSE;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. RLS Policies for media_assets, resource_comments, resource_reactions
-- -----------------------------------------------------------------------------
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authorized users view media assets" ON public.media_assets;
CREATE POLICY "Authorized users view media assets"
  ON public.media_assets FOR SELECT TO authenticated
  USING (
    owner_user_id = auth.uid()
    OR (
      public.has_resource_access(resource_type, resource_id)
      AND (
        resource_type <> 'experience'
        OR public.is_experience_content_unlocked(resource_id)
      )
    )
  );

DROP POLICY IF EXISTS "Editors manage resource media assets" ON public.media_assets;
CREATE POLICY "Editors manage resource media assets"
  ON public.media_assets FOR ALL TO authenticated
  USING (
    owner_user_id = auth.uid()
    OR public.can_edit_resource(resource_type, resource_id)
  )
  WITH CHECK (
    (owner_user_id = auth.uid() OR owner_user_id IS NULL)
    AND public.can_edit_resource(resource_type, resource_id)
  );

DROP POLICY IF EXISTS "Authorized users read resource comments" ON public.resource_comments;
CREATE POLICY "Authorized users read resource comments"
  ON public.resource_comments FOR SELECT TO authenticated
  USING (
    public.has_resource_access(resource_type, resource_id)
    AND (
      resource_type <> 'experience'
      OR public.is_experience_content_unlocked(resource_id)
    )
  );

DROP POLICY IF EXISTS "Authorized users insert resource comments" ON public.resource_comments;
CREATE POLICY "Authorized users insert resource comments"
  ON public.resource_comments FOR INSERT TO authenticated
  WITH CHECK (
    (author_user_id = auth.uid() OR author_user_id IS NULL)
    AND public.has_resource_access(resource_type, resource_id)
    AND (
      resource_type <> 'experience'
      OR public.is_experience_content_unlocked(resource_id)
    )
  );

DROP POLICY IF EXISTS "Authors or editors delete resource comments" ON public.resource_comments;
CREATE POLICY "Authors or editors delete resource comments"
  ON public.resource_comments FOR DELETE TO authenticated
  USING (
    author_user_id = auth.uid()
    OR public.can_edit_resource(resource_type, resource_id)
  );

DROP POLICY IF EXISTS "Authorized users read resource reactions" ON public.resource_reactions;
CREATE POLICY "Authorized users read resource reactions"
  ON public.resource_reactions FOR SELECT TO authenticated
  USING (
    public.has_resource_access(resource_type, resource_id)
    AND (
      resource_type <> 'experience'
      OR public.is_experience_content_unlocked(resource_id)
    )
  );

DROP POLICY IF EXISTS "Authorized users toggle own resource reactions" ON public.resource_reactions;
CREATE POLICY "Authorized users toggle own resource reactions"
  ON public.resource_reactions FOR ALL TO authenticated
  USING (
    user_id = auth.uid()
    AND public.has_resource_access(resource_type, resource_id)
  )
  WITH CHECK (
    user_id = auth.uid()
    AND public.has_resource_access(resource_type, resource_id)
    AND (
      resource_type <> 'experience'
      OR public.is_experience_content_unlocked(resource_id)
    )
  );

-- -----------------------------------------------------------------------------
-- 4. Split family_events RLS so shared viewers cannot overwrite or delete events
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users manage own family events" ON public.family_events;

DROP POLICY IF EXISTS "Users view own or shared family events" ON public.family_events;
CREATE POLICY "Users view own or shared family events"
  ON public.family_events FOR SELECT TO authenticated
  USING (
    owner_user_id = auth.uid()
    OR shared_with_user_ids ? auth.uid()::text
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Owners insert family events" ON public.family_events;
CREATE POLICY "Owners insert family events"
  ON public.family_events FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Owners update family events" ON public.family_events;
CREATE POLICY "Owners update family events"
  ON public.family_events FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Owners delete family events" ON public.family_events;
CREATE POLICY "Owners delete family events"
  ON public.family_events FOR DELETE TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin());

-- -----------------------------------------------------------------------------
-- 5. Harden Time Capsule & Owner-Only Column Protection on Experiences
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_experience_content_unlocked(p_exp_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.experiences e
    WHERE e.id = p_exp_id
      AND (
        e.experience_type <> 'time_capsule'
        OR e.capsule_status IN ('draft', 'opened')
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.protect_experience_columns_and_capsule()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Service-role backend operations have auth.uid() IS NULL
  IF auth.uid() IS NOT NULL AND NOT public.is_experience_owner(OLD.id) THEN
    IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
       OR NEW.access_mode IS DISTINCT FROM OLD.access_mode
       OR NEW.contribution_settings IS DISTINCT FROM OLD.contribution_settings
       OR NEW.capsule_status IS DISTINCT FROM OLD.capsule_status
       OR NEW.capsule_open_at IS DISTINCT FROM OLD.capsule_open_at
       OR NEW.is_archived IS DISTINCT FROM OLD.is_archived
    THEN
      RAISE EXCEPTION 'Only the experience owner may modify ownership, privacy, contribution, schedule, or archive settings.';
    END IF;
  END IF;

  IF OLD.experience_type = 'time_capsule'
     AND OLD.capsule_status IN ('sealed', 'scheduled', 'available')
  THEN
    IF NEW.capsule_status = 'opened'
       AND (OLD.capsule_open_at IS NULL OR OLD.capsule_open_at <= now())
    THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Sealed Time Capsules are immutable until ceremonially opened after the release timestamp.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_experience_columns_and_capsule ON public.experiences;
CREATE TRIGGER trg_protect_experience_columns_and_capsule
  BEFORE UPDATE ON public.experiences
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_experience_columns_and_capsule();

DROP POLICY IF EXISTS "Editors manage experience chapters" ON public.experience_chapters;
CREATE POLICY "Editors manage unlocked experience chapters"
  ON public.experience_chapters FOR ALL TO authenticated
  USING (
    public.is_experience_editor(experience_id)
    AND public.is_experience_content_unlocked(experience_id)
  )
  WITH CHECK (
    public.is_experience_editor(experience_id)
    AND public.is_experience_content_unlocked(experience_id)
  );

DROP POLICY IF EXISTS "Editors manage experience entries" ON public.experience_entries;
CREATE POLICY "Editors manage unlocked experience entries"
  ON public.experience_entries FOR ALL TO authenticated
  USING (
    public.is_experience_editor(experience_id)
    AND public.is_experience_content_unlocked(experience_id)
  )
  WITH CHECK (
    public.is_experience_editor(experience_id)
    AND public.is_experience_content_unlocked(experience_id)
  );

-- -----------------------------------------------------------------------------
-- 6. Storage Bucket Limits & Multimedia MIME Support (50 MB + Images/Audio/Video)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'advent-photos',
  'advent-photos',
  FALSE,
  52428800, -- 50 MB max per object
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
    'image/bmp',
    'image/tiff',
    'image/heic',
    'image/heif',
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/webm',
    'audio/ogg',
    'audio/mp4',
    'audio/x-m4a',
    'video/mp4',
    'video/quicktime',
    'video/webm'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
    'image/bmp',
    'image/tiff',
    'image/heic',
    'image/heif',
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/webm',
    'audio/ogg',
    'audio/mp4',
    'audio/x-m4a',
    'video/mp4',
    'video/quicktime',
    'video/webm'
  ];

NOTIFY pgrst, 'reload schema';
