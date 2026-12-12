-- 023_performance_and_privacy_indexes.sql
-- Additive, non-destructive performance and privacy lookup indexes.

CREATE INDEX IF NOT EXISTS idx_calendars_owner_active_created
  ON public.calendars (owner_user_id, created_at DESC)
  WHERE is_active IS TRUE OR is_active IS NULL;

CREATE INDEX IF NOT EXISTS idx_calendar_members_user_active
  ON public.calendar_members (user_id, calendar_id)
  WHERE access_status = 'active' AND revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_calendar_days_calendar_day
  ON public.calendar_days (calendar_id, day_number);

CREATE INDEX IF NOT EXISTS idx_memory_walls_owner_updated
  ON public.memory_walls (owner_user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_memory_wall_members_user_active
  ON public.memory_wall_members (user_id, memory_wall_id)
  WHERE access_status = 'active' AND revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_memory_wall_entries_wall_created
  ON public.memory_wall_entries (memory_wall_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_experiences_owner_updated
  ON public.experiences (owner_user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_experience_members_user_active
  ON public.experience_members (user_id, experience_id)
  WHERE access_status = 'active' AND revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_experience_entries_exp_created
  ON public.experience_entries (experience_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_media_assets_resource_created
  ON public.media_assets (resource_type, resource_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread_created
  ON public.notifications (user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_privacy_consent_user_updated
  ON public.privacy_consent_preferences (user_id, updated_at DESC)
  WHERE user_id IS NOT NULL;
