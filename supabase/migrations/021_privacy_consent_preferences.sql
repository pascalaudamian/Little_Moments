CREATE TABLE IF NOT EXISTS public.privacy_consent_preferences (
  consent_id UUID PRIMARY KEY,
  user_id UUID NULL,
  necessary BOOLEAN NOT NULL DEFAULT TRUE CHECK (necessary = TRUE),
  preferences BOOLEAN NOT NULL DEFAULT FALSE,
  analytics BOOLEAN NOT NULL DEFAULT FALSE,
  marketing BOOLEAN NOT NULL DEFAULT FALSE,
  policy_version TEXT NOT NULL CHECK (char_length(policy_version) BETWEEN 1 AND 32),
  source TEXT NOT NULL CHECK (source IN ('banner', 'settings')),
  consent_timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  withdrawn_at TIMESTAMPTZ NULL
);

ALTER TABLE public.privacy_consent_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.privacy_consent_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.privacy_consent_preferences TO service_role;

NOTIFY pgrst, 'reload schema';
