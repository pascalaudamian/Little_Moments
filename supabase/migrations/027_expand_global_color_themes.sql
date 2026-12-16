-- =============================================================================
-- STORYNORA
-- Migration 027: Expand Built-In Global Color Themes (15 Global Themes)
-- Idempotent & backward-compatible: preserves existing rows & constraints.
-- =============================================================================

DO $$
DECLARE
  r RECORD;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'global_appearance_settings'
  ) THEN
    FOR r IN
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'public.global_appearance_settings'::regclass
        AND contype = 'c'
        AND pg_get_constraintdef(oid) ILIKE '%active_theme_id%'
    LOOP
      EXECUTE format(
        'ALTER TABLE public.global_appearance_settings DROP CONSTRAINT IF EXISTS %I',
        r.conname
      );
    END LOOP;

    ALTER TABLE public.global_appearance_settings
      ADD CONSTRAINT chk_global_appearance_settings_theme_id
      CHECK (
        active_theme_id IN (
          'ruby-christmas',
          'nordic-festive',
          'candy-christmas',
          'soft-champagne',
          'blush-serenity',
          'sage-linen',
          'coastal-calm',
          'lavender-mist',
          'morning-light',
          'olive-heritage',
          'dusty-rose',
          'forest-cream',
          'blue-horizon',
          'terracotta-earth',
          'midnight-plum'
        )
      );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'global_appearance_history'
  ) THEN
    FOR r IN
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'public.global_appearance_history'::regclass
        AND contype = 'c'
        AND pg_get_constraintdef(oid) ILIKE '%new_theme_id%'
    LOOP
      EXECUTE format(
        'ALTER TABLE public.global_appearance_history DROP CONSTRAINT IF EXISTS %I',
        r.conname
      );
    END LOOP;

    ALTER TABLE public.global_appearance_history
      ADD CONSTRAINT chk_global_appearance_history_new_theme_id
      CHECK (
        new_theme_id IN (
          'ruby-christmas',
          'nordic-festive',
          'candy-christmas',
          'soft-champagne',
          'blush-serenity',
          'sage-linen',
          'coastal-calm',
          'lavender-mist',
          'morning-light',
          'olive-heritage',
          'dusty-rose',
          'forest-cream',
          'blue-horizon',
          'terracotta-earth',
          'midnight-plum'
        )
      );
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
