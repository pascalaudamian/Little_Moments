-- =============================================================================
-- Migration 019: Accountless Calendar Guest Reactions & Family Notes
-- Enables invited calendar viewers (without a full user account) to persist
-- notes and reactions tied securely to their calendar_members row.
-- =============================================================================

ALTER TABLE public.resource_comments
  ADD COLUMN IF NOT EXISTS author_member_id UUID REFERENCES public.calendar_members(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_resource_comments_author_member
  ON public.resource_comments (author_member_id)
  WHERE author_member_id IS NOT NULL;

ALTER TABLE public.resource_reactions
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.resource_reactions
  ADD COLUMN IF NOT EXISTS member_id UUID REFERENCES public.calendar_members(id) ON DELETE CASCADE;

ALTER TABLE public.resource_reactions
  ADD COLUMN IF NOT EXISTS reactor_name TEXT NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_resource_reactions_actor'
      AND conrelid = 'public.resource_reactions'::regclass
  ) THEN
    ALTER TABLE public.resource_reactions
      ADD CONSTRAINT chk_resource_reactions_actor
      CHECK (user_id IS NOT NULL OR member_id IS NOT NULL);
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_resource_reactions_member_entry
  ON public.resource_reactions (resource_type, resource_id, COALESCE(entry_id, ''), member_id, reaction_type)
  WHERE member_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';
