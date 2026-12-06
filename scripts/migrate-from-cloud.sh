#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# 24 Little Moments — Source-to-Target Cloud -> Self-Hosted Migration Pipeline
# Non-destructive: exports from SOURCE_* (read-only) and restores into TARGET_*
# only after verification & explicit CONFIRM_TARGET_RESTORE=YES.
# =============================================================================

SOURCE_DATABASE_URL="${SOURCE_DATABASE_URL:?Set SOURCE_DATABASE_URL}"
TARGET_DATABASE_URL="${TARGET_DATABASE_URL:?Set TARGET_DATABASE_URL}"
SOURCE_SUPABASE_URL="${SOURCE_SUPABASE_URL:-}"
SOURCE_SUPABASE_SERVICE_ROLE_KEY="${SOURCE_SUPABASE_SERVICE_ROLE_KEY:-}"
TARGET_SUPABASE_URL="${TARGET_SUPABASE_URL:-}"
TARGET_SUPABASE_SERVICE_ROLE_KEY="${TARGET_SUPABASE_SERVICE_ROLE_KEY:-}"
STORAGE_BUCKET="${SUPABASE_STORAGE_BUCKET:-advent-photos}"

WORK_DIR="${MIGRATION_WORK_DIR:-$(mktemp -d /tmp/lm-cloud-migrate-XXXXXX)}"
DUMP_FILE="${WORK_DIR}/source_snapshot.dump"

echo "[1/5] Working snapshot directory: ${WORK_DIR}"
echo "[2/5] Creating pre-migration custom-format PostgreSQL dump from SOURCE..."
pg_dump "${SOURCE_DATABASE_URL}" \
  -Fc \
  --no-owner \
  --no-acl \
  --schema=public \
  --schema=auth \
  --schema=storage \
  -f "${DUMP_FILE}"

pg_restore --list "${DUMP_FILE}" >/dev/null
echo "Verified source snapshot archive ($(du -h "${DUMP_FILE}" | cut -f1))."

if [[ "${CONFIRM_TARGET_RESTORE:-}" != "YES" ]]; then
  echo "[DRY CHECK] Snapshot exported & verified at ${DUMP_FILE}."
  echo "Re-run with CONFIRM_TARGET_RESTORE=YES to restore into TARGET_DATABASE_URL."
  exit 0
fi

echo "[3/5] Restoring snapshot safely into TARGET PostgreSQL..."
pg_restore \
  --dbname="${TARGET_DATABASE_URL}" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  --exit-on-error \
  "${DUMP_FILE}"

echo "[4/5] Applying tracked schema migrations on TARGET (npm run db:migrate)..."
DATABASE_URL="${TARGET_DATABASE_URL}" npm run db:migrate

if [[ -n "${SOURCE_SUPABASE_URL}" && -n "${SOURCE_SUPABASE_SERVICE_ROLE_KEY}" && ( ( -n "${TARGET_SUPABASE_URL}" && -n "${TARGET_SUPABASE_SERVICE_ROLE_KEY}" ) || -n "${S3_BUCKET:-${RAILWAY_BUCKET_NAME:-}}" || -n "${RAILWAY_VOLUME_MOUNT_PATH:-}" ) ]]; then
  echo "[5/5] Migrating Storage objects from ${SOURCE_SUPABASE_URL} -> Railway target storage..."
  npx tsx -e '
    import { createClient } from "@supabase/supabase-js";
    import { createRailwayObjectStorageAdapter } from "./server/s3Storage.ts";
    import { resolveRuntimeStorageMode } from "./server/env.ts";
    const src = createClient(process.env.SOURCE_SUPABASE_URL!, process.env.SOURCE_SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    const useTargetSupabase = Boolean(process.env.TARGET_SUPABASE_URL && process.env.TARGET_SUPABASE_SERVICE_ROLE_KEY);
    const dst = useTargetSupabase
      ? createClient(process.env.TARGET_SUPABASE_URL!, process.env.TARGET_SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
      : createRailwayObjectStorageAdapter();
    const bucket = process.env.STORAGE_BUCKET || "advent-photos";
    await dst.storage.createBucket(bucket, { public: false }).catch(() => {});
    async function walk(prefix: string): Promise<string[]> {
      const { data, error } = await src.storage.from(bucket).list(prefix, { limit: 1000 });
      if (error || !data) return [];
      const paths: string[] = [];
      for (const item of data) {
        const p = prefix ? `${prefix}/${item.name}` : item.name;
        if (item.id === null) paths.push(...(await walk(p)));
        else paths.push(p);
      }
      return paths;
    }
    const keys = await walk("");
    let migrated = 0;
    for (const key of keys) {
      const { data: blob, error } = await src.storage.from(bucket).download(key);
      if (error || !blob) throw new Error(`Failed downloading ${key}: ${error?.message}`);
      const buf = Buffer.from(await blob.arrayBuffer());
      const { error: upErr } = await dst.storage.from(bucket).upload(key, buf, { upsert: true, contentType: blob.type || "application/octet-stream" });
      if (upErr) throw new Error(`Failed uploading ${key}: ${upErr.message}`);
      migrated++;
    }
    console.log(`Storage migration complete (${useTargetSupabase ? "supabase" : resolveRuntimeStorageMode()}): ${migrated} object(s) synced.`);
  '
else
  echo "[5/5] Skipping Storage object sync (SOURCE Supabase credentials or target S3/Volume/Supabase storage not configured)."
fi

echo "Running source vs target integrity verification..."
npx tsx scripts/verify-migration.ts
