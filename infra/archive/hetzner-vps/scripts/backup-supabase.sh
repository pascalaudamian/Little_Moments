#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# 24 Little Moments — Automated PostgreSQL & Supabase Storage Backup Script
# Usage: bash backup-supabase.sh
# Optional cron (daily 02:30 UTC):
#   30 2 * * * STACK_DIR=/opt/little-moments-supabase BACKUP_ROOT=/var/backups/little-moments /opt/little-moments-supabase/scripts/backup-supabase.sh >> /var/log/lm-backup.log 2>&1
# Supports optional AES-256-CBC encryption when BACKUP_ENCRYPTION_KEY_FILE is set
# and off-site replication via OFFSITE_RCLONE_REMOTE.
# =============================================================================

STACK_DIR="${STACK_DIR:-/opt/little-moments-supabase}"
BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/little-moments}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_DIR="${BACKUP_ROOT}/${TIMESTAMP}"
CONTAINER_PREFIX="${CONTAINER_PREFIX:-lm-supabase}"
DB_CONTAINER="${DB_CONTAINER:-${CONTAINER_PREFIX}-db}"
STORAGE_CONTAINER="${STORAGE_CONTAINER:-${CONTAINER_PREFIX}-storage}"
BACKUP_ENCRYPTION_KEY_FILE="${BACKUP_ENCRYPTION_KEY_FILE:-}"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_ROOT}" "${BACKUP_DIR}"

echo "[$(date -u +%FT%TZ)] Starting backup to ${BACKUP_DIR}..."

# 1. Custom-format PostgreSQL dump (includes auth, storage, public schemas & rows)
PG_DUMP_FILE="${BACKUP_DIR}/postgres_full.dump"
docker exec "${DB_CONTAINER}" pg_dump -U postgres -d postgres -Fc --no-owner --no-acl > "${PG_DUMP_FILE}"
chmod 600 "${PG_DUMP_FILE}"

# Verify dump catalog integrity BEFORE finalizing or pruning older backups
docker exec -i "${DB_CONTAINER}" pg_restore --list < "${PG_DUMP_FILE}" > "${BACKUP_DIR}/postgres_manifest.txt"
DUMP_LINES="$(wc -l < "${BACKUP_DIR}/postgres_manifest.txt")"
if [[ "${DUMP_LINES}" -lt 20 ]]; then
  echo "ERROR: Verified pg_dump manifest looks unexpectedly small (${DUMP_LINES} lines). Aborting pruning." >&2
  exit 1
fi

# 2. Storage volume tarball (if storage container is running)
STORAGE_TAR_FILE="${BACKUP_DIR}/storage_objects.tar.gz"
if docker inspect "${STORAGE_CONTAINER}" >/dev/null 2>&1; then
  docker run --rm \
    --volumes-from "${STORAGE_CONTAINER}" \
    -v "${BACKUP_DIR}:/backup" \
    alpine:3.20 \
    sh -c "tar -czf /backup/storage_objects.tar.gz -C /var/lib/storage ."
  chmod 600 "${STORAGE_TAR_FILE}"
fi

# 3. Optional symmetric encryption for off-site transfer (AES-256-CBC + PBKDF2)
if [[ -n "${BACKUP_ENCRYPTION_KEY_FILE}" ]]; then
  if [[ ! -r "${BACKUP_ENCRYPTION_KEY_FILE}" ]]; then
    echo "ERROR: BACKUP_ENCRYPTION_KEY_FILE not readable: ${BACKUP_ENCRYPTION_KEY_FILE}" >&2
    exit 1
  fi
  echo "[$(date -u +%FT%TZ)] Encrypting backup artifacts with OpenSSL AES-256-CBC..."
  openssl enc -aes-256-cbc -salt -pbkdf2 -iter 100000 \
    -pass "file:${BACKUP_ENCRYPTION_KEY_FILE}" \
    -in "${PG_DUMP_FILE}" \
    -out "${PG_DUMP_FILE}.enc"
  rm -f "${PG_DUMP_FILE}"
  chmod 600 "${PG_DUMP_FILE}.enc"

  if [[ -f "${STORAGE_TAR_FILE}" ]]; then
    openssl enc -aes-256-cbc -salt -pbkdf2 -iter 100000 \
      -pass "file:${BACKUP_ENCRYPTION_KEY_FILE}" \
      -in "${STORAGE_TAR_FILE}" \
      -out "${STORAGE_TAR_FILE}.enc"
    rm -f "${STORAGE_TAR_FILE}"
    chmod 600 "${STORAGE_TAR_FILE}.enc"
  fi
fi

# 4. Generate SHA-256 checksums for integrity audits
(
  cd "${BACKUP_DIR}"
  rm -f SHA256SUMS
  for artifact in postgres_full.dump postgres_full.dump.enc postgres_manifest.txt storage_objects.tar.gz storage_objects.tar.gz.enc; do
    if [[ -f "${artifact}" ]]; then
      sha256sum "${artifact}" >> SHA256SUMS
    fi
  done
  chmod 600 SHA256SUMS
)

# 5. Off-site replication (e.g. Hetzner Storage Box via rclone)
if [[ -n "${OFFSITE_RCLONE_REMOTE:-}" ]] && command -v rclone >/dev/null 2>&1; then
  echo "[$(date -u +%FT%TZ)] Syncing ${BACKUP_DIR} to ${OFFSITE_RCLONE_REMOTE}/${TIMESTAMP}..."
  rclone copy "${BACKUP_DIR}" "${OFFSITE_RCLONE_REMOTE}/${TIMESTAMP}" --transfers 4 --checkers 8
fi

# 6. Rotate verified local backups older than RETENTION_DAYS
find "${BACKUP_ROOT}" -mindepth 1 -maxdepth 1 -type d -mtime +"${RETENTION_DAYS}" -exec rm -rf {} +

echo "[$(date -u +%FT%TZ)] Backup completed successfully: ${BACKUP_DIR} ($(du -sh "${BACKUP_DIR}" | cut -f1))."
