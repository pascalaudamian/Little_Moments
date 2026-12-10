-- =============================================================================
-- STORYNORA
-- Migration 020: Immutable Original Photo Preservation & Variant Metadata
-- Idempotent & backward-compatible: preserves all existing user media & rows.
-- =============================================================================

ALTER TABLE public.memory_wall_entries
  ADD COLUMN IF NOT EXISTS original_path TEXT,
  ADD COLUMN IF NOT EXISTS original_mime TEXT,
  ADD COLUMN IF NOT EXISTS image_width INTEGER,
  ADD COLUMN IF NOT EXISTS image_height INTEGER,
  ADD COLUMN IF NOT EXISTS is_animated BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS image_variants JSONB DEFAULT NULL;

ALTER TABLE public.media_assets
  ADD COLUMN IF NOT EXISTS original_path TEXT,
  ADD COLUMN IF NOT EXISTS original_mime TEXT,
  ADD COLUMN IF NOT EXISTS image_width INTEGER,
  ADD COLUMN IF NOT EXISTS image_height INTEGER,
  ADD COLUMN IF NOT EXISTS is_animated BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS image_variants JSONB DEFAULT NULL;

NOTIFY pgrst, 'reload schema';
