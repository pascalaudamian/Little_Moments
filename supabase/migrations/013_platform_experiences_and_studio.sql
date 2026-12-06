-- =============================================================================
-- 24 Little Moments – Complete Digital Family Memories Platform
-- Migration 013: Advent Calendar 2.0, Memory Wall 2.0 (Scrapbook),
--   Unified Experiences (Baby's First Year, Milestones, Digital Time Capsules),
--   Voice & Video Media Assets, Collaboration (Comments/Reactions/Favorites),
--   Family Moments Calendar, Notifications, Templates, Entitlements & Referrals.
-- Idempotent & strictly backward-compatible with all existing data & RLS.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Advent Calendar 2.0 Extensions
-- -----------------------------------------------------------------------------
ALTER TABLE public.calendars
  ADD COLUMN IF NOT EXISTS is_draft BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS sound_effects_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS confetti_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS contribution_settings JSONB NOT NULL DEFAULT '{"publishPolicy":"editors","requireViewerApproval":true,"commentsEnabled":true,"reactionsEnabled":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS background_audio_path TEXT;

ALTER TABLE public.calendar_days
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS content_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS media_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS activity_prompt TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS quiz_question TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS quiz_options JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS quiz_answer TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS surprise_note TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS external_link TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS audio_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS video_storage_path TEXT;

UPDATE public.calendar_days
SET sort_order = day_number
WHERE sort_order = 0;

-- -----------------------------------------------------------------------------
-- 2. Memory Wall 2.0 Extensions (Scrapbook Mode, Tags, Location, Multi-media)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  SELECT conname INTO v_constraint
  FROM pg_constraint
  WHERE conrelid = 'public.memory_walls'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%layout_style%';

  IF v_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.memory_walls DROP CONSTRAINT %I', v_constraint);
  END IF;
END;
$$;

ALTER TABLE public.memory_walls
  ADD CONSTRAINT memory_walls_layout_style_check
  CHECK (layout_style IN ('grid', 'masonry', 'timeline', 'scrapbook'));

ALTER TABLE public.memory_walls
  ADD COLUMN IF NOT EXISTS scrapbook_settings JSONB NOT NULL DEFAULT '{"paperStyle":"warm-ivory","showStickers":true,"showDatesOnPolaroid":true,"columns":3,"handwritingFont":"caveat"}'::jsonb,
  ADD COLUMN IF NOT EXISTS contribution_settings JSONB NOT NULL DEFAULT '{"publishPolicy":"editors","requireViewerApproval":true,"commentsEnabled":true,"reactionsEnabled":true}'::jsonb;

ALTER TABLE public.memory_wall_entries
  ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS people_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS media_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS audio_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS video_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved';

DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  SELECT conname INTO v_constraint
  FROM pg_constraint
  WHERE conrelid = 'public.memory_wall_entries'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%approval_status%';
  IF v_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.memory_wall_entries DROP CONSTRAINT %I', v_constraint);
  END IF;
END;
$$;

ALTER TABLE public.memory_wall_entries
  ADD CONSTRAINT memory_wall_entries_approval_status_check
  CHECK (approval_status IN ('pending', 'approved', 'rejected'));

-- -----------------------------------------------------------------------------
-- 3. Unified Experiences (Baby's First Year, Milestones, Digital Time Capsules)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.experiences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  experience_type TEXT NOT NULL
    CHECK (experience_type IN (
      'baby_first_year',
      'birthday',
      'anniversary',
      'pregnancy',
      'wedding',
      'school_day',
      'celebration',
      'time_capsule',
      'custom'
    )),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  event_date DATE,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  theme_id TEXT NOT NULL DEFAULT 'elegant-christmas',
  design_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  cover_storage_path TEXT,
  access_mode TEXT NOT NULL DEFAULT 'invite'
    CHECK (access_mode IN ('public', 'password', 'invite')),
  contribution_settings JSONB NOT NULL DEFAULT '{"publishPolicy":"editors","requireViewerApproval":true,"commentsEnabled":true,"reactionsEnabled":true}'::jsonb,
  capsule_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (capsule_status IN ('draft', 'sealed', 'scheduled', 'available', 'opened')),
  capsule_open_at TIMESTAMPTZ,
  capsule_opened_at TIMESTAMPTZ,
  capsule_opened_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_experiences_owner ON public.experiences(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_experiences_type ON public.experiences(experience_type);

DROP TRIGGER IF EXISTS trg_experiences_updated_at ON public.experiences;
CREATE TRIGGER trg_experiences_updated_at
  BEFORE UPDATE ON public.experiences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.experience_chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id UUID NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
  chapter_index INTEGER NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  milestone_date DATE,
  measurements JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_experience_chapters_exp ON public.experience_chapters(experience_id, chapter_index);

DROP TRIGGER IF EXISTS trg_experience_chapters_updated_at ON public.experience_chapters;
CREATE TRIGGER trg_experience_chapters_updated_at
  BEFORE UPDATE ON public.experience_chapters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.experience_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id UUID NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
  chapter_id UUID REFERENCES public.experience_chapters(id) ON DELETE SET NULL,
  author_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL DEFAULT 'photo'
    CHECK (entry_type IN ('photo', 'video', 'audio', 'letter', 'milestone', 'story')),
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  location TEXT NOT NULL DEFAULT '',
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  people_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  media_asset_id UUID,
  storage_path TEXT,
  thumbnail_path TEXT,
  audio_storage_path TEXT,
  video_storage_path TEXT,
  media_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  approval_status TEXT NOT NULL DEFAULT 'approved'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_experience_entries_exp ON public.experience_entries(experience_id, entry_date DESC, sort_order ASC);

DROP TRIGGER IF EXISTS trg_experience_entries_updated_at ON public.experience_entries;
CREATE TRIGGER trg_experience_entries_updated_at
  BEFORE UPDATE ON public.experience_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.experience_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id UUID NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  invitation_id UUID REFERENCES public.family_invitations(id) ON DELETE SET NULL,
  member_name TEXT NOT NULL DEFAULT '',
  member_email TEXT NOT NULL DEFAULT '',
  resource_role TEXT NOT NULL DEFAULT 'viewer'
    CHECK (resource_role IN ('owner', 'editor', 'viewer')),
  can_edit_content BOOLEAN NOT NULL DEFAULT FALSE,
  can_customize_theme BOOLEAN NOT NULL DEFAULT FALSE,
  access_status TEXT NOT NULL DEFAULT 'active'
    CHECK (access_status IN ('pending', 'active', 'revoked', 'expired')),
  last_access_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_experience_members_exp ON public.experience_members(experience_id, access_status);
CREATE INDEX IF NOT EXISTS idx_experience_members_user ON public.experience_members(user_id) WHERE user_id IS NOT NULL;

-- Extend family_invitations & activity_logs for experiences
ALTER TABLE public.family_invitations
  ADD COLUMN IF NOT EXISTS experience_id UUID REFERENCES public.experiences(id) ON DELETE CASCADE;

DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  FOR v_constraint IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.family_invitations'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) LIKE '%resource_type%'
        OR pg_get_constraintdef(oid) LIKE '%resource_target%'
        OR pg_get_constraintdef(oid) LIKE '%memory_wall_id%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.family_invitations DROP CONSTRAINT %I', v_constraint);
  END LOOP;
END;
$$;

ALTER TABLE public.family_invitations
  ADD CONSTRAINT family_invitations_resource_type_check
  CHECK (resource_type IN ('calendar', 'memory_wall', 'experience'));

ALTER TABLE public.family_invitations
  ADD CONSTRAINT family_invitations_resource_target_check
  CHECK (calendar_id IS NOT NULL OR memory_wall_id IS NOT NULL OR experience_id IS NOT NULL);

ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS experience_id UUID REFERENCES public.experiences(id) ON DELETE CASCADE;

-- -----------------------------------------------------------------------------
-- 4. Media Assets (Voice Memories, Video Memories, Multi-Media Attachments)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('calendar', 'memory_wall', 'experience')),
  resource_id UUID NOT NULL,
  entry_id TEXT,
  media_kind TEXT NOT NULL CHECK (media_kind IN ('image', 'audio', 'video')),
  storage_path TEXT NOT NULL,
  thumbnail_path TEXT,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  duration_seconds INTEGER,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_media_assets_resource ON public.media_assets(resource_type, resource_id);

-- -----------------------------------------------------------------------------
-- 5. Favorites, Comments, Reactions, Family Events, Notifications, Templates, Entitlements
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('calendar', 'memory_wall', 'experience')),
  resource_id UUID NOT NULL,
  entry_id TEXT,
  title_snapshot TEXT NOT NULL DEFAULT '',
  subtitle_snapshot TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, resource_type, resource_id, entry_id)
);

CREATE INDEX IF NOT EXISTS idx_favorites_user ON public.favorites(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.resource_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('calendar', 'memory_wall', 'experience')),
  resource_id UUID NOT NULL,
  entry_id TEXT,
  author_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'Family Member',
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_resource_comments_target ON public.resource_comments(resource_type, resource_id, entry_id);

CREATE TABLE IF NOT EXISTS public.resource_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('calendar', 'memory_wall', 'experience')),
  resource_id UUID NOT NULL,
  entry_id TEXT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reaction_type TEXT NOT NULL DEFAULT 'heart',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (resource_type, resource_id, entry_id, user_id, reaction_type)
);

CREATE TABLE IF NOT EXISTS public.family_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'family_event'
    CHECK (event_type IN ('birthday', 'anniversary', 'milestone', 'family_event', 'time_capsule', 'holiday')),
  event_date DATE NOT NULL,
  recurring_yearly BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT NOT NULL DEFAULT '',
  shared_with_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_resource_type TEXT CHECK (linked_resource_type IN ('calendar', 'memory_wall', 'experience')),
  linked_resource_id UUID,
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_family_events_owner ON public.family_events(owner_user_id, event_date);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  resource_type TEXT,
  resource_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  invites BOOLEAN NOT NULL DEFAULT TRUE,
  comments BOOLEAN NOT NULL DEFAULT TRUE,
  contributions BOOLEAN NOT NULL DEFAULT TRUE,
  unlocks BOOLEAN NOT NULL DEFAULT TRUE,
  milestones BOOLEAN NOT NULL DEFAULT TRUE,
  capsules BOOLEAN NOT NULL DEFAULT TRUE,
  email_digest BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  supported_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  theme_id TEXT NOT NULL DEFAULT 'elegant-christmas',
  design_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_entitlements (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'premium', 'family')),
  storage_used_bytes BIGINT NOT NULL DEFAULT 0,
  exports_this_month INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT UNIQUE NOT NULL,
  uses_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 6. Experience Authorization Helpers & Strict RLS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_experience_owner(p_exp_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = p_exp_id AND e.owner_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.experience_members em
      WHERE em.experience_id = p_exp_id
        AND em.user_id = auth.uid()
        AND em.access_status = 'active'
        AND em.revoked_at IS NULL
        AND em.resource_role = 'owner'
    );
$$;

CREATE OR REPLACE FUNCTION public.is_experience_editor(p_exp_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_experience_owner(p_exp_id)
    OR EXISTS (
      SELECT 1 FROM public.experience_members em
      WHERE em.experience_id = p_exp_id
        AND em.user_id = auth.uid()
        AND em.access_status = 'active'
        AND em.revoked_at IS NULL
        AND (em.resource_role IN ('owner', 'editor') OR em.can_edit_content = TRUE)
    );
$$;

CREATE OR REPLACE FUNCTION public.has_experience_access(p_exp_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_experience_owner(p_exp_id)
    OR EXISTS (
      SELECT 1 FROM public.experience_members em
      WHERE em.experience_id = p_exp_id
        AND em.user_id = auth.uid()
        AND em.access_status = 'active'
        AND em.revoked_at IS NULL
    );
$$;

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
        OR e.capsule_status IN ('draft', 'available', 'opened')
        OR (e.capsule_open_at IS NOT NULL AND e.capsule_open_at <= now())
      )
  );
$$;

ALTER TABLE public.experiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experience_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experience_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experience_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can create personal experiences" ON public.experiences;
CREATE POLICY "Users can create personal experiences"
  ON public.experiences FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Authorized users view experiences" ON public.experiences;
CREATE POLICY "Authorized users view experiences"
  ON public.experiences FOR SELECT TO authenticated
  USING (public.has_experience_access(id));

DROP POLICY IF EXISTS "Editors update experiences" ON public.experiences;
CREATE POLICY "Editors update experiences"
  ON public.experiences FOR UPDATE TO authenticated
  USING (public.is_experience_editor(id))
  WITH CHECK (public.is_experience_editor(id));

DROP POLICY IF EXISTS "Owners delete experiences" ON public.experiences;
CREATE POLICY "Owners delete experiences"
  ON public.experiences FOR DELETE TO authenticated
  USING (public.is_experience_owner(id));

DROP POLICY IF EXISTS "Authorized members view experience chapters" ON public.experience_chapters;
CREATE POLICY "Authorized members view experience chapters"
  ON public.experience_chapters FOR SELECT TO authenticated
  USING (public.has_experience_access(experience_id) AND public.is_experience_content_unlocked(experience_id));

DROP POLICY IF EXISTS "Editors manage experience chapters" ON public.experience_chapters;
CREATE POLICY "Editors manage experience chapters"
  ON public.experience_chapters FOR ALL TO authenticated
  USING (public.is_experience_editor(experience_id))
  WITH CHECK (public.is_experience_editor(experience_id));

DROP POLICY IF EXISTS "Authorized members view unlocked experience entries" ON public.experience_entries;
CREATE POLICY "Authorized members view unlocked experience entries"
  ON public.experience_entries FOR SELECT TO authenticated
  USING (public.has_experience_access(experience_id) AND public.is_experience_content_unlocked(experience_id));

DROP POLICY IF EXISTS "Editors manage experience entries" ON public.experience_entries;
CREATE POLICY "Editors manage experience entries"
  ON public.experience_entries FOR ALL TO authenticated
  USING (public.is_experience_editor(experience_id))
  WITH CHECK (public.is_experience_editor(experience_id));

DROP POLICY IF EXISTS "Owners manage experience members" ON public.experience_members;
CREATE POLICY "Owners manage experience members"
  ON public.experience_members FOR ALL TO authenticated
  USING (public.is_experience_owner(experience_id))
  WITH CHECK (public.is_experience_owner(experience_id));

DROP POLICY IF EXISTS "Members view own experience membership" ON public.experience_members;
CREATE POLICY "Members view own experience membership"
  ON public.experience_members FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own favorites" ON public.favorites;
CREATE POLICY "Users manage own favorites"
  ON public.favorites FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own family events" ON public.family_events;
CREATE POLICY "Users manage own family events"
  ON public.family_events FOR ALL TO authenticated
  USING (
    owner_user_id = auth.uid()
    OR shared_with_user_ids ? auth.uid()::text
  )
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications"
  ON public.notifications FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users manage own notification preferences"
  ON public.notification_preferences FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users view system and own templates" ON public.templates;
CREATE POLICY "Users view system and own templates"
  ON public.templates FOR SELECT TO authenticated
  USING (is_system = TRUE OR owner_user_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own templates" ON public.templates;
CREATE POLICY "Users manage own templates"
  ON public.templates FOR ALL TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "Users view own entitlements" ON public.user_entitlements;
CREATE POLICY "Users view own entitlements"
  ON public.user_entitlements FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own referrals" ON public.referral_codes;
CREATE POLICY "Users manage own referrals"
  ON public.referral_codes FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Update family_invitations RLS to include experience_id
DROP POLICY IF EXISTS "Resource owners manage invitations" ON public.family_invitations;
CREATE POLICY "Resource owners manage invitations"
  ON public.family_invitations FOR ALL TO authenticated
  USING (
    (calendar_id IS NOT NULL AND public.is_calendar_owner(calendar_id))
    OR (memory_wall_id IS NOT NULL AND public.is_memory_wall_owner(memory_wall_id))
    OR (experience_id IS NOT NULL AND public.is_experience_owner(experience_id))
    OR public.is_admin()
  )
  WITH CHECK (
    (calendar_id IS NOT NULL AND public.is_calendar_owner(calendar_id))
    OR (memory_wall_id IS NOT NULL AND public.is_memory_wall_owner(memory_wall_id))
    OR (experience_id IS NOT NULL AND public.is_experience_owner(experience_id))
    OR public.is_admin()
  );

-- Update accept_family_invitation_atomic RPC to also support 'experience'
CREATE OR REPLACE FUNCTION public.accept_family_invitation_atomic(
  p_token_hash TEXT,
  p_user_id UUID DEFAULT NULL,
  p_preferred_name TEXT DEFAULT NULL,
  p_profile_name TEXT DEFAULT NULL,
  p_user_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.family_invitations%ROWTYPE;
  v_now TIMESTAMPTZ := now();
  v_clean_preferred TEXT;
  v_clean_profile TEXT;
  v_clean_email TEXT;
  v_existing_id UUID;
  v_existing_name TEXT;
  v_member_id UUID;
  v_member_name TEXT;
  v_member_email TEXT;
  v_target_role TEXT;
BEGIN
  SELECT * INTO v_inv
  FROM public.family_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVITE_INVALID');
  END IF;

  IF v_inv.revoked_at IS NOT NULL OR v_inv.status = 'revoked' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVITE_REVOKED');
  END IF;

  IF v_inv.expires_at IS NOT NULL AND v_inv.expires_at <= v_now THEN
    UPDATE public.family_invitations SET status = 'expired' WHERE id = v_inv.id;
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVITE_EXPIRED');
  END IF;

  IF v_inv.max_uses IS NOT NULL AND COALESCE(v_inv.use_count, 0) >= v_inv.max_uses THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVITE_EXHAUSTED');
  END IF;

  UPDATE public.family_invitations
  SET status = 'accepted',
      accepted_at = COALESCE(accepted_at, v_now),
      last_used_at = v_now,
      use_count = COALESCE(use_count, 0) + 1
  WHERE id = v_inv.id;

  v_clean_preferred := NULLIF(btrim(COALESCE(p_preferred_name, '')), '');
  v_clean_profile := NULLIF(btrim(COALESCE(p_profile_name, '')), '');
  v_clean_email := COALESCE(NULLIF(btrim(COALESCE(p_user_email, '')), ''), v_inv.invited_email, '');
  v_target_role := CASE WHEN v_inv.invited_role = 'editor' THEN 'editor' ELSE 'viewer' END;

  -- Experience invitation path
  IF v_inv.resource_type = 'experience' AND v_inv.experience_id IS NOT NULL THEN
    IF p_user_id IS NOT NULL THEN
      SELECT id, member_name INTO v_existing_id, v_existing_name
      FROM public.experience_members
      WHERE experience_id = v_inv.experience_id AND user_id = p_user_id AND revoked_at IS NULL
      ORDER BY created_at DESC LIMIT 1;
    END IF;

    IF v_existing_id IS NOT NULL THEN
      v_member_id := v_existing_id;
      v_member_name := COALESCE(v_clean_preferred, v_clean_profile, NULLIF(btrim(COALESCE(v_existing_name, '')), ''), 'Family Member');
      v_member_email := v_clean_email;
      UPDATE public.experience_members
      SET invitation_id = v_inv.id,
          last_access_at = v_now,
          member_name = v_member_name,
          member_email = CASE WHEN v_member_email <> '' THEN v_member_email ELSE member_email END,
          access_status = 'active',
          resource_role = CASE WHEN resource_role = 'owner' THEN 'owner' ELSE v_target_role END,
          can_edit_content = CASE WHEN resource_role = 'owner' THEN TRUE ELSE (v_target_role = 'editor') END
      WHERE id = v_existing_id;
    ELSE
      v_member_name := COALESCE(v_clean_preferred, v_clean_profile, 'Family Member');
      v_member_email := v_clean_email;
      INSERT INTO public.experience_members (
        experience_id, user_id, invitation_id, member_name, member_email,
        resource_role, can_edit_content, can_customize_theme, access_status, last_access_at
      ) VALUES (
        v_inv.experience_id, p_user_id, v_inv.id, v_member_name, v_member_email,
        v_target_role, v_target_role = 'editor', FALSE, 'active', v_now
      ) RETURNING id INTO v_member_id;
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'resource_type', 'experience',
      'experience_id', v_inv.experience_id,
      'calendar_id', '',
      'memory_wall_id', '',
      'invitation_id', v_inv.id,
      'member_id', v_member_id,
      'invited_name', v_member_name,
      'invited_role', v_target_role
    );
  END IF;

  -- Memory Wall invitation path
  IF v_inv.resource_type = 'memory_wall' AND v_inv.memory_wall_id IS NOT NULL THEN
    IF p_user_id IS NOT NULL THEN
      SELECT id, member_name INTO v_existing_id, v_existing_name
      FROM public.memory_wall_members
      WHERE memory_wall_id = v_inv.memory_wall_id AND user_id = p_user_id AND revoked_at IS NULL
      ORDER BY created_at DESC LIMIT 1;
    END IF;

    IF v_existing_id IS NOT NULL THEN
      v_member_id := v_existing_id;
      v_member_name := COALESCE(v_clean_preferred, v_clean_profile, NULLIF(btrim(COALESCE(v_existing_name, '')), ''), 'Family Member');
      v_member_email := v_clean_email;
      UPDATE public.memory_wall_members
      SET invitation_id = v_inv.id,
          last_access_at = v_now,
          member_name = v_member_name,
          member_email = CASE WHEN v_member_email <> '' THEN v_member_email ELSE member_email END,
          access_status = 'active',
          resource_role = CASE WHEN resource_role = 'owner' THEN 'owner' ELSE v_target_role END,
          can_upload_photos = CASE WHEN resource_role = 'owner' THEN TRUE ELSE (v_target_role = 'editor') END
      WHERE id = v_existing_id;
    ELSE
      v_member_name := COALESCE(v_clean_preferred, v_clean_profile, 'Family Member');
      v_member_email := v_clean_email;
      INSERT INTO public.memory_wall_members (
        memory_wall_id, user_id, invitation_id, member_name, member_email,
        resource_role, can_upload_photos, can_customize_theme, access_status, last_access_at
      ) VALUES (
        v_inv.memory_wall_id, p_user_id, v_inv.id, v_member_name, v_member_email,
        v_target_role, v_target_role = 'editor', FALSE, 'active', v_now
      ) RETURNING id INTO v_member_id;
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'resource_type', 'memory_wall',
      'memory_wall_id', v_inv.memory_wall_id,
      'calendar_id', '',
      'invitation_id', v_inv.id,
      'member_id', v_member_id,
      'invited_name', v_member_name,
      'invited_role', v_target_role
    );
  END IF;

  -- Calendar invitation path
  IF p_user_id IS NOT NULL THEN
    SELECT id, member_name INTO v_existing_id, v_existing_name
    FROM public.calendar_members
    WHERE calendar_id = v_inv.calendar_id AND user_id = p_user_id AND revoked_at IS NULL
    ORDER BY created_at DESC LIMIT 1;
  END IF;

  IF v_existing_id IS NOT NULL THEN
    v_member_id := v_existing_id;
    v_member_name := COALESCE(v_clean_preferred, v_clean_profile, NULLIF(btrim(COALESCE(v_existing_name, '')), ''), 'Family Member');
    v_member_email := v_clean_email;
    UPDATE public.calendar_members
    SET invitation_id = v_inv.id,
        last_access_at = v_now,
        member_name = v_member_name,
        member_email = CASE WHEN v_member_email <> '' THEN v_member_email ELSE member_email END,
        access_status = 'active',
        resource_role = CASE WHEN resource_role = 'owner' THEN 'owner' ELSE v_target_role END,
        role = CASE WHEN resource_role = 'owner' THEN role WHEN v_target_role = 'editor' THEN 'editor' ELSE 'family_member' END,
        can_edit_content = CASE WHEN resource_role = 'owner' THEN TRUE ELSE (v_target_role = 'editor') END
    WHERE id = v_existing_id;
  ELSE
    v_member_name := COALESCE(v_clean_preferred, v_clean_profile, 'Family Member');
    v_member_email := v_clean_email;
    INSERT INTO public.calendar_members (
      calendar_id, user_id, invitation_id, member_name, member_email,
      role, resource_role, can_edit_content, access_status, last_access_at
    ) VALUES (
      v_inv.calendar_id, p_user_id, v_inv.id, v_member_name, v_member_email,
      CASE WHEN v_target_role = 'editor' THEN 'editor' ELSE 'family_member' END,
      v_target_role, v_target_role = 'editor', 'active', v_now
    ) RETURNING id INTO v_member_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'resource_type', 'calendar',
    'calendar_id', v_inv.calendar_id,
    'memory_wall_id', '',
    'invitation_id', v_inv.id,
    'member_id', v_member_id,
    'invited_name', v_member_name,
    'invited_role', v_target_role
  );
END;
$$;

REVOKE ALL ON FUNCTION public.accept_family_invitation_atomic(TEXT, UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_family_invitation_atomic(TEXT, UUID, TEXT, TEXT, TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';
