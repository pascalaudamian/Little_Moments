-- =============================================================================
-- Migration 022: Per-User Storage Quota (1 GB / 1 GiB) & Object Accounting
-- Additive, idempotent schema for exact byte-level usage tracking, concurrency-safe
-- upload reservations, object ledger, and storage reconciliation audits.
-- =============================================================================

-- 1. Authoritative per-user storage usage counters
CREATE TABLE IF NOT EXISTS public.user_storage_usage (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  used_bytes BIGINT NOT NULL DEFAULT 0 CHECK (used_bytes >= 0),
  reserved_bytes BIGINT NOT NULL DEFAULT 0 CHECK (reserved_bytes >= 0),
  quota_bytes BIGINT NOT NULL DEFAULT 1073741824 CHECK (quota_bytes > 0),
  images_bytes BIGINT NOT NULL DEFAULT 0 CHECK (images_bytes >= 0),
  videos_bytes BIGINT NOT NULL DEFAULT 0 CHECK (videos_bytes >= 0),
  audio_bytes BIGINT NOT NULL DEFAULT 0 CHECK (audio_bytes >= 0),
  documents_bytes BIGINT NOT NULL DEFAULT 0 CHECK (documents_bytes >= 0),
  other_bytes BIGINT NOT NULL DEFAULT 0 CHECK (other_bytes >= 0),
  is_over_quota BOOLEAN NOT NULL DEFAULT FALSE,
  last_reconciled_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_storage_usage_used_bytes
  ON public.user_storage_usage (used_bytes DESC);

CREATE INDEX IF NOT EXISTS idx_user_storage_usage_over_quota
  ON public.user_storage_usage (is_over_quota, used_bytes DESC);

-- 2. Individual tracked stored media objects (originals + variants + backgrounds + audio/video)
CREATE TABLE IF NOT EXISTS public.media_storage_objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  uploaded_by_user_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  resource_type TEXT NOT NULL CHECK (
    resource_type IN (
      'calendar',
      'memory_wall',
      'experience',
      'wedding_guest_share',
      'pdf_export',
      'other'
    )
  ),
  resource_id TEXT NOT NULL,
  media_asset_id UUID NULL,
  bucket TEXT NOT NULL DEFAULT 'advent-photos',
  object_key TEXT NOT NULL,
  object_type TEXT NOT NULL CHECK (
    object_type IN ('image', 'video', 'audio', 'document', 'other')
  ),
  variant_role TEXT NOT NULL DEFAULT 'original',
  mime_type TEXT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  is_original BOOLEAN NOT NULL DEFAULT TRUE,
  is_derivative BOOLEAN NOT NULL DEFAULT FALSE,
  parent_object_id UUID NULL REFERENCES public.media_storage_objects(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleted', 'orphaned_review')),
  deleted_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_media_storage_objects_active_bucket_key
  ON public.media_storage_objects (bucket, object_key)
  WHERE deleted_at IS NULL AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_media_storage_objects_owner_status
  ON public.media_storage_objects (owner_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_media_storage_objects_resource
  ON public.media_storage_objects (resource_type, resource_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_media_storage_objects_media_asset
  ON public.media_storage_objects (media_asset_id)
  WHERE media_asset_id IS NOT NULL AND deleted_at IS NULL;

-- 3. Short-lived pre-upload byte reservations for atomic quota enforcement
CREATE TABLE IF NOT EXISTS public.storage_upload_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  uploaded_by_user_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  idempotency_key TEXT NULL,
  expected_bytes BIGINT NOT NULL CHECK (expected_bytes >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'committed', 'released', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_storage_upload_reservations_idempotency
  ON public.storage_upload_reservations (owner_user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_storage_upload_reservations_pending_expiry
  ON public.storage_upload_reservations (owner_user_id, status, expires_at);

-- 4. Storage reconciliation audit runs
CREATE TABLE IF NOT EXISTS public.storage_reconciliation_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mode TEXT NOT NULL DEFAULT 'dry_run' CHECK (mode IN ('dry_run', 'apply', 'backfill')),
  dry_run BOOLEAN NOT NULL DEFAULT TRUE,
  triggered_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  scanned_objects INTEGER NOT NULL DEFAULT 0,
  users_updated INTEGER NOT NULL DEFAULT 0,
  missing_objects_count INTEGER NOT NULL DEFAULT 0,
  untracked_objects_count INTEGER NOT NULL DEFAULT 0,
  size_mismatches_count INTEGER NOT NULL DEFAULT 0,
  unknown_owner_count INTEGER NOT NULL DEFAULT 0,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_storage_reconciliation_runs_created
  ON public.storage_reconciliation_runs (created_at DESC);

-- 5. Sync default free entitlement storage limit to exact 1 GiB (1073741824 bytes)
-- storage_limit_bytes is not created by any earlier migration, so add it first.
ALTER TABLE IF EXISTS public.user_entitlements
  ADD COLUMN IF NOT EXISTS storage_limit_bytes BIGINT NOT NULL DEFAULT 1073741824 CHECK (storage_limit_bytes > 0);
ALTER TABLE IF EXISTS public.user_entitlements
  ALTER COLUMN storage_limit_bytes SET DEFAULT 1073741824;

-- 6. Strict Row Level Security (users can read only their own usage & active objects)
ALTER TABLE public.user_storage_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_storage_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_upload_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_reconciliation_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_storage_usage FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.media_storage_objects FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.storage_upload_reservations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.storage_reconciliation_runs FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.user_storage_usage TO authenticated;
GRANT SELECT ON TABLE public.media_storage_objects TO authenticated;
GRANT ALL ON TABLE public.user_storage_usage TO service_role;
GRANT ALL ON TABLE public.media_storage_objects TO service_role;
GRANT ALL ON TABLE public.storage_upload_reservations TO service_role;
GRANT ALL ON TABLE public.storage_reconciliation_runs TO service_role;

DROP POLICY IF EXISTS "Users read own storage usage" ON public.user_storage_usage;
CREATE POLICY "Users read own storage usage"
  ON public.user_storage_usage FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users read own storage objects" ON public.media_storage_objects;
CREATE POLICY "Users read own storage objects"
  ON public.media_storage_objects FOR SELECT TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin());

NOTIFY pgrst, 'reload schema';
