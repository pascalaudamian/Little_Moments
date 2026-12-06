#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# 24 Little Moments — Verified PostgreSQL & Storage Restore Script
# Usage:
#   Dry validation: bash restore-supabase.sh /var/backups/little-moments/20261206T023000Z
#   Actual restore: CONFIRM_RESTORE=YES bash restore-supabase.sh /var/backups/little-moments/20261206T023000Z
# If artifacts are encrypted (.enc), pass BACKUP_ENCRYPTION_KEY_FILE=/path/to/key.
# =============================================================================

BACKUP_DIR="${1:-}"
CONTAINER_PREFIX="${CONTAINER_PREFIX:-lm-supabase}"
DB_CONTAINER="${DB_CONTAINER:-${CONTAINER_PREFIX}-db}"
STORAGE_CONTAINER="${STORAGE_CONTAINER:-${CONTAINER_PREFIX}-storage}"
BACKUP_ENCRYPTION_KEY_FILE="${BACKUP_ENCRYPTION_KEY_FILE:-}"

if [[ -z "${BACKUP_DIR}" || ! -d "${BACKUP_DIR}" ]]; then
  echo "Usage: CONFIRM_RESTORE=YES $0 <backup_directory>" >&2
  exit 1
fi

echo "[1/4] Verifying backup SHA-256 checksums..."
if [[ -f "${BACKUP_DIR}/SHA256SUMS" ]]; then
  (cd "${BACKUP_DIR}" && sha256sum -c SHA256SUMS)
fi

TMP_WORK_DIR="$(mktemp -d /tmp/lm-restore-XXXXXX)"
chmod 700 "${TMP_WORK_DIR}"
cleanup() {
  rm -rf "${TMP_WORK_DIR}"
}
trap cleanup EXIT

PG_DUMP_FILE="${BACKUP_DIR}/postgres_full.dump"
if [[ ! -f "${PG_DUMP_FILE}" && -f "${BACKUP_DIR}/postgres_full.dump.enc" ]]; then
  if [[ -z "${BACKUP_ENCRYPTION_KEY_FILE}" || ! -r "${BACKUP_ENCRYPTION_KEY_FILE}" ]]; then
    echo "ERROR: Encrypted dump found (${BACKUP_DIR}/postgres_full.dump.enc). Set BACKUP_ENCRYPTION_KEY_FILE." >&2
    exit 1
  fi
  PG_DUMP_FILE="${TMP_WORK_DIR}/postgres_full.dump"
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 \
    -pass "file:${BACKUP_ENCRYPTION_KEY_FILE}" \
    -in "${BACKUP_DIR}/postgres_full.dump.enc" \
    -out "${PG_DUMP_FILE}"
fi

if [[ ! -f "${PG_DUMP_FILE}" ]]; then
  echo "ERROR: Missing postgres_full.dump(.enc) in ${BACKUP_DIR}" >&2
  exit 1
fi

STORAGE_TAR_FILE=""
if [[ -f "${BACKUP_DIR}/storage_objects.tar.gz" ]]; then
  STORAGE_TAR_FILE="${BACKUP_DIR}/storage_objects.tar.gz"
elif [[ -f "${BACKUP_DIR}/storage_objects.tar.gz.enc" ]]; then
  if [[ -z "${BACKUP_ENCRYPTION_KEY_FILE}" || ! -r "${BACKUP_ENCRYPTION_KEY_FILE}" ]]; then
    echo "ERROR: Encrypted storage archive found. Set BACKUP_ENCRYPTION_KEY_FILE." >&2
    exit 1
  fi
  STORAGE_TAR_FILE="${TMP_WORK_DIR}/storage_objects.tar.gz"
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 \
    -pass "file:${BACKUP_ENCRYPTION_KEY_FILE}" \
    -in "${BACKUP_DIR}/storage_objects.tar.gz.enc" \
    -out "${STORAGE_TAR_FILE}"
fi

echo "Verifying pg_restore archive catalog inside ${DB_CONTAINER}..."
docker exec -i "${DB_CONTAINER}" pg_restore --list < "${PG_DUMP_FILE}" >/dev/null

if [[ "${CONFIRM_RESTORE:-}" != "YES" ]]; then
  echo "Dry validation passed cleanly."
  echo "To restore into ${DB_CONTAINER}, re-run with CONFIRM_RESTORE=YES."
  exit 0
fi

echo "[2/4] Restoring PostgreSQL schemas and rows into ${DB_CONTAINER}..."
docker exec -i "${DB_CONTAINER}" pg_restore \
  -U postgres \
  -d postgres \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  --exit-on-error < "${PG_DUMP_FILE}"

if [[ -n "${STORAGE_TAR_FILE}" && -f "${STORAGE_TAR_FILE}" ]]; then
  echo "[3/4] Restoring Storage media objects into ${STORAGE_CONTAINER}..."
  TAR_DIR="$(dirname "${STORAGE_TAR_FILE}")"
  TAR_BASE="$(basename "${STORAGE_TAR_FILE}")"
  docker run --rm \
    --volumes-from "${STORAGE_CONTAINER}" \
    -v "${TAR_DIR}:/backup:ro" \
    alpine:3.20 \
    sh -c "tar -xzf /backup/${TAR_BASE} -C /var/lib/storage"
fi

echo "[4/4] Reloading PostgREST schema cache..."
docker exec "${DB_CONTAINER}" psql -U postgres -d postgres -c "NOTIFY pgrst, 'reload schema';"

echo "Restore completed and verified cleanly from ${BACKUP_DIR}."
