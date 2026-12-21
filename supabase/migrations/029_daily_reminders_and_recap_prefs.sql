-- =============================================================================
-- Migration 029: STORYNORA Daily Reminders & Family Weekly Recap Preferences
-- Additive, non-destructive columns on public.notification_preferences.
-- =============================================================================

ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS daily_reminder_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS daily_reminder_email BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS daily_reminder_hour INTEGER NOT NULL DEFAULT 19
    CHECK (daily_reminder_hour >= 0 AND daily_reminder_hour <= 23),
  ADD COLUMN IF NOT EXISTS reminder_timezone TEXT NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS weekly_recap_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS weekly_recap_email BOOLEAN NOT NULL DEFAULT false;
