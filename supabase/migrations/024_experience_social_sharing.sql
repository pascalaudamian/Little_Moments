-- =============================================================================
-- Migration 024: Social Sharing System for Saved Family Experiences
-- Additive, idempotent schema for token-hashed, privacy-filtered social share
-- links across Advent Calendars, Memory Walls, and Milestone/Capsule/Wedding
-- Experiences. Preserves all existing tables, invitations, and QR share rows.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.social_share_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.experience_social_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('calendar', 'memory_wall', 'experience')),
  resource_id UUID NOT NULL,
  experience_subtype TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  token_hash TEXT NOT NULL,
  token_encrypted TEXT,
  token_prefix TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'link' CHECK (visibility IN ('link', 'invite_only')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  password_hash TEXT,
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  custom_message TEXT NOT NULL DEFAULT '',
  show_creator_name BOOLEAN NOT NULL DEFAULT FALSE,
  show_cover_photo BOOLEAN NOT NULL DEFAULT TRUE,
  include_comments BOOLEAN NOT NULL DEFAULT FALSE,
  allow_media_download BOOLEAN NOT NULL DEFAULT FALSE,
  allowed_platforms JSONB NOT NULL DEFAULT '[]'::jsonb,
  view_count BIGINT NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  last_viewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_experience_social_shares_token_hash
  ON public.experience_social_shares(token_hash);

CREATE INDEX IF NOT EXISTS idx_experience_social_shares_resource_active
  ON public.experience_social_shares(resource_type, resource_id, is_active, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_experience_social_shares_expires_at
  ON public.experience_social_shares(expires_at)
  WHERE expires_at IS NOT NULL AND is_active = TRUE AND revoked_at IS NULL;

DROP TRIGGER IF EXISTS trg_experience_social_shares_updated_at ON public.experience_social_shares;
CREATE TRIGGER trg_experience_social_shares_updated_at
  BEFORE UPDATE ON public.experience_social_shares
  FOR EACH ROW
  EXECUTE FUNCTION public.social_share_set_updated_at();

ALTER TABLE public.experience_social_shares ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Editors manage experience social shares" ON public.experience_social_shares;
CREATE POLICY "Editors manage experience social shares"
  ON public.experience_social_shares FOR ALL TO authenticated
  USING (public.can_edit_resource(resource_type, resource_id))
  WITH CHECK (public.can_edit_resource(resource_type, resource_id));
