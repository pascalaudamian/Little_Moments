-- =============================================================================
-- Migration 026: STORYNORA One Memory a Day (daily_memory_checkins)
-- Additive, non-destructive per-user daily prompt completion & dismissal state.
-- Uniquely keyed by (user_id, local_date) so retries cannot create duplicates.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.daily_memory_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  local_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed'
    CHECK (status IN ('completed', 'dismissed')),
  resource_type TEXT
    CHECK (resource_type IS NULL OR resource_type IN ('calendar', 'memory_wall', 'experience')),
  resource_id UUID,
  entry_id TEXT,
  completed_at TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, local_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_memory_checkins_user_date
  ON public.daily_memory_checkins (user_id, local_date DESC);

DROP TRIGGER IF EXISTS trg_daily_memory_checkins_updated_at ON public.daily_memory_checkins;
CREATE TRIGGER trg_daily_memory_checkins_updated_at
  BEFORE UPDATE ON public.daily_memory_checkins
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.daily_memory_checkins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own daily memory checkins" ON public.daily_memory_checkins;
CREATE POLICY "Users can manage own daily memory checkins"
  ON public.daily_memory_checkins
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
