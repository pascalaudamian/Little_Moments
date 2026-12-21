-- =============================================================================
-- Migration 030: Optional Preferred Locale for Smart Social Share Previews
-- Additive, idempotent column on public.experience_social_shares so share link
-- owners can pin the metadata preview language (EN / RO / ES / FR) without
-- altering any existing user, share, invitation, or media records.
-- =============================================================================

ALTER TABLE public.experience_social_shares
  ADD COLUMN IF NOT EXISTS preferred_locale TEXT
    CHECK (preferred_locale IS NULL OR preferred_locale IN ('en', 'ro', 'es', 'fr'));
