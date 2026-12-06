#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# 24 Little Moments — Railway PostgreSQL Backup Script
# Creates a consistent custom-format PostgreSQL dump + SHA-256 checksum,
# optional AES-256 encryption (BACKUP_ENCRYPTION_KEY), and optional S3 archival.
# =============================================================================

DATABASE_URL="${DATABASE_URL:?Set DATABASE_URL (PostgreSQL connection URI)}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BASENAME="little_moments_${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

RAW_DUMP="${BACKUP_DIR}/${BASENAME}"
FINAL_FILE="${RAW_DUMP}"

echo "[1/4] Creating PostgreSQL backup -> ${RAW_DUMP}..."
pg_dump "${DATABASE_URL}" \
  -Fc \
  --no-owner \
  --no-acl \
  --schema=public \
  --schema=auth \
  --schema=storage \
  -f "${RAW_DUMP}"

echo "[2/4] Verifying archive integrity via pg_restore --list..."
pg_restore --list "${RAW_DUMP}" >/dev/null

if [[ -n "${BACKUP_ENCRYPTION_KEY:-}" ]]; then
  ENC_FILE="${RAW_DUMP}.enc"
  echo "[3/4] Encrypting backup archive (AES-256-CBC + PBKDF2)..."
  openssl enc -aes-256-cbc -pbkdf2 -salt \
    -in "${RAW_DUMP}" \
    -out "${ENC_FILE}" \
    -pass env:BACKUP_ENCRYPTION_KEY
  shred -u "${RAW_DUMP}" 2>/dev/null || rm -f "${RAW_DUMP}"
  FINAL_FILE="${ENC_FILE}"
else
  echo "[3/4] Encryption skipped (BACKUP_ENCRYPTION_KEY not set)."
fi

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "${FINAL_FILE}" > "${FINAL_FILE}.sha256"
else
  shasum -a 256 "${FINAL_FILE}" > "${FINAL_FILE}.sha256"
fi

echo "[4/4] Backup ready: ${FINAL_FILE} ($(du -h "${FINAL_FILE}" | cut -f1))"
cat "${FINAL_FILE}.sha256"

if [[ -n "${S3_BACKUP_BUCKET:-${S3_BUCKET:-}}" && -n "${S3_ACCESS_KEY_ID:-}" && -n "${S3_SECRET_ACCESS_KEY:-}" ]]; then
  echo "Uploading backup archive to object storage backups/ prefix..."
  BACKUP_UPLOAD_FILE="${FINAL_FILE}" npx tsx -e '
    import fs from "node:fs";
    import path from "node:path";
    import { createRailwayObjectStorageAdapter } from "./server/s3Storage.ts";
    const file = process.env.BACKUP_UPLOAD_FILE!;
    const bucket = process.env.S3_BACKUP_BUCKET || process.env.S3_BUCKET!;
    const adapter = createRailwayObjectStorageAdapter();
    await adapter.createBucket(bucket, { public: false }).catch(() => {});
    const key = `db-backups/${path.basename(file)}`;
    const buf = fs.readFileSync(file);
    const { error } = await adapter.from(bucket).upload(key, buf, { upsert: true, contentType: "application/octet-stream" });
    if (error) throw new Error(error.message);
    const shaBuf = fs.readFileSync(`${file}.sha256`);
    await adapter.from(bucket).upload(`${key}.sha256`, shaBuf, { upsert: true, contentType: "text/plain" });
    console.log(`Uploaded encrypted/verified DB backup to bucket="${bucket}" key="${key}".`);
  '
fi
