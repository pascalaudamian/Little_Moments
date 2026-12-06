-- =============================================================================
-- 24 Little Moments – Digital Family Memories Platform
-- Migration 015: Railway-Native Auth Recovery & PDF Export Audit Tables
-- Idempotent & non-destructive: compatible with both Railway PG & Supabase PG.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Password Reset Tokens (Used when running without external GoTrue mail)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_hash
  ON public.password_reset_tokens(token_hash);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_expires
  ON public.password_reset_tokens(user_id, expires_at DESC);

ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins inspect password reset metadata" ON public.password_reset_tokens;
CREATE POLICY "Admins inspect password reset metadata"
  ON public.password_reset_tokens FOR SELECT TO authenticated
  USING (public.is_admin());

-- Only backend service-role / server connections insert, update, or consume tokens.
REVOKE ALL ON public.password_reset_tokens FROM anon;

-- -----------------------------------------------------------------------------
-- 2. PDF Export Audit Log (Tracks book & memory exports safely)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pdf_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('calendar', 'memory_wall', 'experience')),
  resource_id UUID NOT NULL,
  exported_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL DEFAULT '',
  size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pdf_exports_resource
  ON public.pdf_exports(resource_type, resource_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pdf_exports_user
  ON public.pdf_exports(exported_by_user_id, created_at DESC);

ALTER TABLE public.pdf_exports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own or authorized pdf exports" ON public.pdf_exports;
CREATE POLICY "Users read own or authorized pdf exports"
  ON public.pdf_exports FOR SELECT TO authenticated
  USING (
    exported_by_user_id = auth.uid()
    OR public.has_resource_access(resource_type, resource_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Users log own pdf exports" ON public.pdf_exports;
CREATE POLICY "Users log own pdf exports"
  ON public.pdf_exports FOR INSERT TO authenticated
  WITH CHECK (
    (exported_by_user_id = auth.uid() OR exported_by_user_id IS NULL)
    AND public.has_resource_access(resource_type, resource_id)
  );

-- -----------------------------------------------------------------------------
-- 3. Session Revocation Controls (Logout JTI blacklist & password-change cutoff)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_session_controls (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  min_token_iat_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_session_controls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own session controls" ON public.user_session_controls;
CREATE POLICY "Users view own session controls"
  ON public.user_session_controls FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

REVOKE ALL ON public.user_session_controls FROM anon;

CREATE TABLE IF NOT EXISTS public.revoked_tokens (
  jti TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires
  ON public.revoked_tokens(expires_at);

ALTER TABLE public.revoked_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins inspect revoked tokens" ON public.revoked_tokens;
CREATE POLICY "Admins inspect revoked tokens"
  ON public.revoked_tokens FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.revoked_tokens FROM anon;


-- -----------------------------------------------------------------------------
-- 3. Session Revocation Controls (Logout JTI blacklist & password-change cutoff)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_session_controls (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  min_token_iat_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_session_controls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own session controls" ON public.user_session_controls;
CREATE POLICY "Users view own session controls"
  ON public.user_session_controls FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

REVOKE ALL ON public.user_session_controls FROM anon;

CREATE TABLE IF NOT EXISTS public.revoked_tokens (
  jti TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires
  ON public.revoked_tokens(expires_at);

ALTER TABLE public.revoked_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins inspect revoked tokens" ON public.revoked_tokens;
CREATE POLICY "Admins inspect revoked tokens"
  ON public.revoked_tokens FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.revoked_tokens FROM anon;

