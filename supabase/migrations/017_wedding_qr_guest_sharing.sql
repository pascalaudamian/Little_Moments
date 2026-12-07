-- =============================================================================
-- Migration 017: Wedding QR Guest Photo Sharing & Family Wishes Guestbook
-- Additive, idempotent schema for event-scoped guest QR tokens,
-- contributions, and multi-photo keepsakes with strict RLS.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.wedding_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. Wedding Guest Photo Sharing Settings (1:1 per Wedding Experience)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wedding_guest_share_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id UUID NOT NULL UNIQUE REFERENCES public.experiences(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  token_hash TEXT,
  token_encrypted TEXT,
  token_prefix TEXT,
  token_created_at TIMESTAMPTZ,
  token_revoked_at TIMESTAMPTZ,
  closes_at TIMESTAMPTZ,
  max_file_size_mb INTEGER NOT NULL DEFAULT 15 CHECK (max_file_size_mb >= 1 AND max_file_size_mb <= 20),
  allowed_formats JSONB NOT NULL DEFAULT '["jpeg","png","webp","heic","avif"]'::jsonb,
  allow_messages BOOLEAN NOT NULL DEFAULT TRUE,
  allow_anonymous BOOLEAN NOT NULL DEFAULT TRUE,
  require_approval BOOLEAN NOT NULL DEFAULT TRUE,
  show_couple_names BOOLEAN NOT NULL DEFAULT TRUE,
  show_wedding_date BOOLEAN NOT NULL DEFAULT TRUE,
  show_cover_photo BOOLEAN NOT NULL DEFAULT TRUE,
  couple_names_display TEXT NOT NULL DEFAULT '',
  welcome_message TEXT NOT NULL DEFAULT 'Your photos and wishes help us remember every beautiful moment of this special day.',
  cover_storage_path TEXT,
  qr_template TEXT NOT NULL DEFAULT 'minimal-elegant' CHECK (qr_template IN ('minimal-elegant', 'romantic', 'modern-celebration')),
  qr_paper_format TEXT NOT NULL DEFAULT 'a4' CHECK (qr_paper_format IN ('a4', 'table-card')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_wedding_share_token_hash_unique
  ON public.wedding_guest_share_settings(token_hash)
  WHERE token_hash IS NOT NULL;

DROP TRIGGER IF EXISTS trg_wedding_guest_share_settings_updated_at ON public.wedding_guest_share_settings;
CREATE TRIGGER trg_wedding_guest_share_settings_updated_at
  BEFORE UPDATE ON public.wedding_guest_share_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.wedding_set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Wedding Guest Contributions (Integrated with Family Wishes & Guestbook)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wedding_guest_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id UUID NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
  share_token_id TEXT NOT NULL DEFAULT '',
  guest_name TEXT NOT NULL DEFAULT '',
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  message TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'qr_guest_upload',
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_note TEXT NOT NULL DEFAULT '',
  moderated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  moderated_at TIMESTAMPTZ,
  submitted_ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wedding_guest_contributions_exp_status
  ON public.wedding_guest_contributions(experience_id, approval_status, created_at DESC);

DROP TRIGGER IF EXISTS trg_wedding_guest_contributions_updated_at ON public.wedding_guest_contributions;
CREATE TRIGGER trg_wedding_guest_contributions_updated_at
  BEFORE UPDATE ON public.wedding_guest_contributions
  FOR EACH ROW
  EXECUTE FUNCTION public.wedding_set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Wedding Guest Photos (Individual Photos Attached to Each Contribution)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wedding_guest_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contribution_id UUID NOT NULL REFERENCES public.wedding_guest_contributions(id) ON DELETE CASCADE,
  experience_id UUID NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
  media_asset_id UUID,
  storage_path TEXT NOT NULL,
  original_path TEXT,
  thumbnail_path TEXT,
  image_variants JSONB NOT NULL DEFAULT '{}'::jsonb,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  caption TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wedding_guest_photos_contrib
  ON public.wedding_guest_photos(contribution_id, sort_order ASC);

CREATE INDEX IF NOT EXISTS idx_wedding_guest_photos_experience
  ON public.wedding_guest_photos(experience_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 4. Row Level Security Policies (Tenant-Isolated & Role-Scoped)
-- -----------------------------------------------------------------------------
ALTER TABLE public.wedding_guest_share_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_guest_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_guest_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Editors manage wedding share settings" ON public.wedding_guest_share_settings;
CREATE POLICY "Editors manage wedding share settings"
  ON public.wedding_guest_share_settings FOR ALL TO authenticated
  USING (public.is_experience_editor(experience_id))
  WITH CHECK (public.is_experience_editor(experience_id));

DROP POLICY IF EXISTS "Accessible members read approved wedding guest contributions" ON public.wedding_guest_contributions;
CREATE POLICY "Accessible members read approved wedding guest contributions"
  ON public.wedding_guest_contributions FOR SELECT TO authenticated
  USING (
    public.is_experience_editor(experience_id)
    OR (
      public.has_experience_access(experience_id)
      AND approval_status = 'approved'
      AND is_hidden = FALSE
    )
  );

DROP POLICY IF EXISTS "Editors manage wedding guest contributions" ON public.wedding_guest_contributions;
CREATE POLICY "Editors manage wedding guest contributions"
  ON public.wedding_guest_contributions FOR ALL TO authenticated
  USING (public.is_experience_editor(experience_id))
  WITH CHECK (public.is_experience_editor(experience_id));

DROP POLICY IF EXISTS "Accessible members read approved wedding guest photos" ON public.wedding_guest_photos;
CREATE POLICY "Accessible members read approved wedding guest photos"
  ON public.wedding_guest_photos FOR SELECT TO authenticated
  USING (
    public.is_experience_editor(experience_id)
    OR (
      public.has_experience_access(experience_id)
      AND EXISTS (
        SELECT 1 FROM public.wedding_guest_contributions c
        WHERE c.id = contribution_id
          AND c.approval_status = 'approved'
          AND c.is_hidden = FALSE
      )
    )
  );

DROP POLICY IF EXISTS "Editors manage wedding guest photos" ON public.wedding_guest_photos;
CREATE POLICY "Editors manage wedding guest photos"
  ON public.wedding_guest_photos FOR ALL TO authenticated
  USING (public.is_experience_editor(experience_id))
  WITH CHECK (public.is_experience_editor(experience_id));
