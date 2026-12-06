#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# 24 Little Moments — Cryptographic Secret Generator (Run ONLY on Target Host)
# Generates fresh POSTGRES_PASSWORD, JWT_SECRET, signed HS256 ANON_KEY &
# SERVICE_ROLE_KEY, REALTIME keys, SESSION_SECRET, and optional Caddy hash.
# Output goes to stdout only unless --write <file> is provided; never commit output.
# =============================================================================

for bin in openssl python3; do
  if ! command -v "${bin}" >/dev/null 2>&1; then
    echo "ERROR: Required tool '${bin}' is not installed." >&2
    exit 1
  fi
done

POSTGRES_PASSWORD="$(openssl rand -hex 24)"
JWT_SECRET="$(openssl rand -hex 32)"
REALTIME_ENC_KEY="$(openssl rand -hex 8)"
REALTIME_SECRET_KEY_BASE="$(openssl rand -hex 32)"
SESSION_SECRET="$(openssl rand -hex 32)"

# Sign HS256 Supabase JWTs deterministically from the freshly generated JWT_SECRET
read -r ANON_KEY SERVICE_ROLE_KEY < <(
  JWT_SECRET="${JWT_SECRET}" python3 - <<'PY'
import base64, hashlib, hmac, json, os, time

secret = os.environ["JWT_SECRET"].encode("utf-8")
now = int(time.time())
exp = now + (10 * 365 * 24 * 3600)

def sign(role: str) -> str:
    header = base64.urlsafe_b64encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode()).rstrip(b"=")
    payload = base64.urlsafe_b64encode(json.dumps({"role": role, "iss": "supabase", "iat": now, "exp": exp}, separators=(",", ":")).encode()).rstrip(b"=")
    msg = header + b"." + payload
    sig = base64.urlsafe_b64encode(hmac.new(secret, msg, hashlib.sha256).digest()).rstrip(b"=")
    return (msg + b"." + sig).decode("utf-8")

print(sign("anon"), sign("service_role"))
PY
)

echo "# Generated freshly at $(date -u +%FT%TZ) — Store safely in .env (chmod 600) and Railway Secrets only"
echo "POSTGRES_PASSWORD=${POSTGRES_PASSWORD}"
echo "JWT_SECRET=${JWT_SECRET}"
echo "ANON_KEY=${ANON_KEY}"
echo "SERVICE_ROLE_KEY=${SERVICE_ROLE_KEY}"
echo "REALTIME_ENC_KEY=${REALTIME_ENC_KEY}"
echo "REALTIME_SECRET_KEY_BASE=${REALTIME_SECRET_KEY_BASE}"
echo "SESSION_SECRET=${SESSION_SECRET}"
echo ""
echo "# Generate Studio Basic Auth hash via Caddy:"
echo "# docker run --rm caddy:2.9-alpine caddy hash-password --plaintext 'YOUR_STRONG_STUDIO_PASSWORD'"
