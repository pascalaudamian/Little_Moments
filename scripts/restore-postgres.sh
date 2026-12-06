#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# 24 Little Moments — Railway PostgreSQL Safe Restore Script
# Usage:
#   CONFIRM_RESTORE=YES TARGET_DATABASE_URL="postgresql://..." bash scripts/restore-postgres.sh ./backups/little_moments_....dump
# =============================================================================

ARCHIVE_PATH="${1:?Pass path to .dump or .dump.enc backup file as argument 1}"
TARGET_DATABASE_URL="${TARGET_DATABASE_URL:-${DATABASE_URL:-}}"

if [[ -z "${TARGET_DATABASE_URL}" ]]; then
  echo "ERROR: Set TARGET_DATABASE_URL (or DATABASE_URL)." >&2
  exit 1
fi

if [[ ! -f "${ARCHIVE_PATH}" ]]; then
  echo "ERROR: Backup archive not found: ${ARCHIVE_PATH}" >&2
  exit 1
fi

if [[ -f "${ARCHIVE_PATH}.sha256" ]]; then
  echo "[1/4] Verifying SHA-256 checksum..."
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c "${ARCHIVE_PATH}.sha256"
  else
    shasum -a 256 -c "${ARCHIVE_PATH}.sha256"
  fi
fi

WORK_DUMP="${ARCHIVE_PATH}"
CLEANUP_DUMP=""
cleanup() {
  if [[ -n "${CLEANUP_DUMP}" && -f "${CLEANUP_DUMP}" ]]; then
    rm -f "${CLEANUP_DUMP}"
  fi
}
trap cleanup EXIT

if [[ "${ARCHIVE_PATH}" == *.enc ]]; then
  : "${BACKUP_ENCRYPTION_KEY:?Set BACKUP_ENCRYPTION_KEY to decrypt .enc backup}"
  CLEANUP_DUMP="$(mktemp /tmp/lm-restore-XXXXXX.dump)"
  echo "[2/4] Decrypting backup archive..."
  openssl enc -d -aes-256-cbc -pbkdf2 \
    -in "${ARCHIVE_PATH}" \
    -out "${CLEANUP_DUMP}" \
    -pass env:BACKUP_ENCRYPTION_KEY
  WORK_DUMP="${CLEANUP_DUMP}"
else
  echo "[2/4] Plain custom-format archive detected."
fi

echo "[3/4] Validating archive contents via pg_restore --list..."
pg_restore --list "${WORK_DUMP}" >/dev/null

if [[ "${CONFIRM_RESTORE:-}" != "YES" ]]; then
  echo "Dry validation passed cleanly. Re-run with CONFIRM_RESTORE=YES to apply pg_restore to TARGET_DATABASE_URL."
  exit 0
fi

echo "[4/4] Restoring backup into TARGET_DATABASE_URL..."
pg_restore \
  --dbname="${TARGET_DATABASE_URL}" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  --exit-on-error \
  "${WORK_DUMP}"

echo "Running pending tracked schema migrations & verification..."
DATABASE_URL="${TARGET_DATABASE_URL}" npm run db:migrate
DATABASE_URL="${TARGET_DATABASE_URL}" npm run db:verify

echo "PostgreSQL restore and verification completed cleanly."
