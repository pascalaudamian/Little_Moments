#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# STORYNORA — Remote Staging Verification Smoke Suite
# Usage:
#   STAGING_APP_URL=https://staging.yourdomain.com bash scripts/verify-staging.sh
# Runs non-destructive end-to-end checks using isolated temporary test accounts.
# =============================================================================

BASE_URL="${STAGING_APP_URL:?Set STAGING_APP_URL (e.g. https://staging.yourdomain.com)}"
BASE_URL="${BASE_URL%/}"
RUN_TAG="$(date -u +%s)-$$"
TMP_COOKIE_A="$(mktemp /tmp/lm-stg-a-XXXXXX)"
TMP_COOKIE_B="$(mktemp /tmp/lm-stg-b-XXXXXX)"
cleanup() {
  rm -f "${TMP_COOKIE_A}" "${TMP_COOKIE_B}" /tmp/lm-stg-health.json /tmp/lm-stg-book.pdf
}
trap cleanup EXIT

echo "[1/8] Checking /api/health?probeStorage=true and /api/config/public on ${BASE_URL}..."
HEALTH_STATUS="$(curl -sS -o /tmp/lm-stg-health.json -w "%{http_code}" "${BASE_URL}/api/health?probeStorage=true")"
cat /tmp/lm-stg-health.json && echo ""
if [[ "${HEALTH_STATUS}" != "200" ]] \
  || ! grep -q '"dbConnected":true' /tmp/lm-stg-health.json \
  || ! grep -q '"schemaReady":true' /tmp/lm-stg-health.json \
  || ! grep -q '"storageReachable":true' /tmp/lm-stg-health.json \
  || ! grep -Eq '"storage":"(s3|volume|supabase)"' /tmp/lm-stg-health.json; then
  echo "ERROR: /api/health did not confirm healthy PostgreSQL + persistent Storage connectivity!" >&2
  exit 1
fi
curl -fsS "${BASE_URL}/api/config/public" | grep -q '"supabaseUrl"'

echo "[2/8] Checking PWA manifest, Service Worker, icon headers & Staging X-Robots-Tag..."
curl -fsS "${BASE_URL}/manifest.webmanifest" | grep -qi '"Storynora"'
curl -fsS "${BASE_URL}/sw.js" | grep -q 'CACHE_NAME'
ICON_STATUS="$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/pwa-192x192.png")"
test "${ICON_STATUS}" = "200"
ROBOTS_HDR="$(curl -sSI "${BASE_URL}/" | tr -d '\r' | grep -i '^x-robots-tag:' || true)"
echo "Staging X-Robots-Tag on /: ${ROBOTS_HDR}"
echo "${ROBOTS_HDR}" | grep -qi 'noindex'

echo "[3/8] Registering, logging in, logging out & revoking tokens for isolated test users..."
OWNER_EMAIL="staging-owner-${RUN_TAG}@example.com"
OUTSIDER_EMAIL="staging-outsider-${RUN_TAG}@example.com"
PASS="StagingAudit!2026#${RUN_TAG}"

SIGNUP_A="$(curl -fsS -c "${TMP_COOKIE_A}" -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -d "{\"fullName\":\"Staging Owner\",\"email\":\"${OWNER_EMAIL}\",\"password\":\"${PASS}\",\"acceptedTerms\":true}" \
  "${BASE_URL}/api/auth/signup")"
TOKEN_A_INIT="$(printf '%s' "${SIGNUP_A}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(d.token||'')")"
test -n "${TOKEN_A_INIT}"

curl -fsS -X POST -H "Authorization: Bearer ${TOKEN_A_INIT}" -H "X-Requested-With: XMLHttpRequest" \
  "${BASE_URL}/api/auth/logout" >/dev/null
REVOKED_CODE="$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer ${TOKEN_A_INIT}" "${BASE_URL}/api/account")"
test "${REVOKED_CODE}" = "401"

LOGIN_A="$(curl -fsS -c "${TMP_COOKIE_A}" -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -d "{\"email\":\"${OWNER_EMAIL}\",\"password\":\"${PASS}\"}" \
  "${BASE_URL}/api/auth/login")"
TOKEN_A="$(printf '%s' "${LOGIN_A}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(d.token||'')")"
test -n "${TOKEN_A}"

SIGNUP_B="$(curl -fsS -c "${TMP_COOKIE_B}" -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -d "{\"fullName\":\"Staging Outsider\",\"email\":\"${OUTSIDER_EMAIL}\",\"password\":\"${PASS}\",\"acceptedTerms\":true}" \
  "${BASE_URL}/api/auth/signup")"
TOKEN_B="$(printf '%s' "${SIGNUP_B}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(d.token||'')")"
test -n "${TOKEN_B}"

echo "[4/8] Creating Advent Calendar, Memory Wall, and Time Capsule..."
CAL_RES="$(curl -fsS -H "Authorization: Bearer ${TOKEN_A}" -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -d '{"calendar_title":"Staging Keepsake Calendar","start_date":"2026-12-01","total_days":5,"timezone":"UTC"}' \
  "${BASE_URL}/api/calendars")"
CAL_ID="$(printf '%s' "${CAL_RES}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(d.calendar?.id||'')")"
test -n "${CAL_ID}"

WALL_RES="$(curl -fsS -H "Authorization: Bearer ${TOKEN_A}" -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -d '{"title":"Staging Family Wall","description":"Staging isolation test","theme_id":"warm-family"}' \
  "${BASE_URL}/api/memory-walls")"
WALL_ID="$(printf '%s' "${WALL_RES}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(d.wall?.id||'')")"
test -n "${WALL_ID}"

CAP_RES="$(curl -fsS -H "Authorization: Bearer ${TOKEN_A}" -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -d '{"experience_type":"time_capsule","title":"Staging Sealed Capsule","capsule_open_at":"2099-12-31T00:00:00.000Z"}' \
  "${BASE_URL}/api/experiences")"
CAP_ID="$(printf '%s' "${CAP_RES}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(d.experience?.id||'')")"
test -n "${CAP_ID}"

echo "[5/8] Verifying Outsider cross-tenant denial (HTTP 403)..."
DENY_CODE="$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer ${TOKEN_B}" "${BASE_URL}/api/experiences/${CAP_ID}")"
test "${DENY_CODE}" = "403"

echo "[6/8] Testing photo upload, signed media retrieval & HTTP 206 Range on Staging Storage..."
TMP_PNG="$(mktemp /tmp/lm-stg-img-XXXXXX.png)"
node -e "const fs=require('fs');const b=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2Z0AAAAASUVORK5CYII=','base64');fs.writeFileSync('${TMP_PNG}',b);"
UP_RES="$(curl -fsS -H "Authorization: Bearer ${TOKEN_A}" -H "X-Requested-With: XMLHttpRequest" \
  -F "file=@${TMP_PNG};type=image/png" -F "resourceType=experience" -F "resourceId=${CAP_ID}" -F "expectedKind=image" \
  "${BASE_URL}/api/media/upload")"
rm -f "${TMP_PNG}"
SIGNED_URL="$(printf '%s' "${UP_RES}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(d.asset?.signed_url||'')")"
test -n "${SIGNED_URL}"
MEDIA_CODE="$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}${SIGNED_URL}")"
test "${MEDIA_CODE}" = "200"
RANGE_CODE="$(curl -s -o /dev/null -w "%{http_code}" -H "Range: bytes=0-15" "${BASE_URL}${SIGNED_URL}")"
test "${RANGE_CODE}" = "206"

echo "[7/8] Verifying Time Capsule lock & pre-open PDF export block (HTTP 403)..."
curl -fsS -X POST -H "Authorization: Bearer ${TOKEN_A}" -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -d '{"capsule_open_at":"2099-12-31T00:00:00.000Z"}' \
  "${BASE_URL}/api/experiences/${CAP_ID}/capsule/seal" >/dev/null
LOCKED_PDF="$(curl -s -o /dev/null -w "%{http_code}" -X POST -H "Authorization: Bearer ${TOKEN_A}" -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -d "{\"resourceType\":\"experience\",\"resourceId\":\"${CAP_ID}\"}" \
  "${BASE_URL}/api/exports/pdf")"
test "${LOCKED_PDF}" = "403"

echo "[8/8] Verifying Memory Wall PDF export (%PDF- binary)..."
curl -fsS -X POST -H "Authorization: Bearer ${TOKEN_A}" -H "Content-Type: application/json" -H "X-Requested-With: XMLHttpRequest" \
  -d "{\"resourceType\":\"memory_wall\",\"resourceId\":\"${WALL_ID}\",\"coverTitle\":\"Staging Memories — ĂÎȘȚ\"}" \
  -o /tmp/lm-stg-book.pdf "${BASE_URL}/api/exports/pdf"
head -c 5 /tmp/lm-stg-book.pdf | grep -q '%PDF-'

echo "ALL REMOTE STAGING VERIFICATION CHECKS PASSED SUCCESSFULLY."
