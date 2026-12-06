#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# 24 Little Moments — Hetzner VPS Bootstrap & Firewall Hardening (Ubuntu 24.04)
# Usage: sudo bash infra/supabase-vps/scripts/vps-setup.sh
# Non-destructive: preserves existing .env, firewall SSH rule, and volumes.
# =============================================================================

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Please run as root (sudo bash $0)." >&2
  exit 1
fi

STACK_DIR="${STACK_DIR:-/opt/little-moments-supabase}"
BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/little-moments}"

echo "[1/6] Updating system packages & installing prerequisite tools..."
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg ufw fail2ban jq openssl postgresql-client

echo "[2/6] Installing Docker Engine & Compose Plugin (if missing)..."
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  # shellcheck disable=SC1091
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

systemctl enable --now docker
systemctl enable --now fail2ban
docker compose version

echo "[3/6] Configuring UFW firewall (SSH 22, HTTP 80, HTTPS 443 ONLY)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH'
ufw allow 80/tcp comment 'HTTP ACME/TLS redirect'
ufw allow 443/tcp comment 'HTTPS Caddy Gateway'
# NOTE: Port 5432 is NOT opened publicly; Docker binds PostgreSQL to 127.0.0.1:5432.
# For Railway or CI access to PostgreSQL, use an encrypted WireGuard interface (wg0) or SSH tunnel:
#   ufw allow in on wg0 to any port 5432 proto tcp
ufw --force enable
ufw status verbose

echo "[4/6] Applying Docker daemon log rotation defaults..."
mkdir -p /etc/docker
if [[ ! -f /etc/docker/daemon.json ]]; then
  cat > /etc/docker/daemon.json <<'EOF'
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "25m",
    "max-file": "5"
  }
}
EOF
  systemctl reload docker || true
fi

echo "[5/6] Preparing restricted stack and backup directories..."
mkdir -p "${STACK_DIR}" "${BACKUP_ROOT}" /etc/little-moments
chmod 700 "${BACKUP_ROOT}" /etc/little-moments
if [[ ! -f /etc/little-moments/backup.key ]]; then
  openssl rand -base64 48 > /etc/little-moments/backup.key
  chmod 600 /etc/little-moments/backup.key
  echo "Generated local backup encryption key at /etc/little-moments/backup.key (back up off-site in password vault)."
fi

echo "[6/6] Next steps on this VPS:"
echo "  1. Copy infra/supabase-vps/* into ${STACK_DIR}/"
echo "  2. For STAGING: cp ${STACK_DIR}/.env.vps.staging.example ${STACK_DIR}/.env && chmod 600 ${STACK_DIR}/.env"
echo "     For PROD:    cp ${STACK_DIR}/.env.vps.example ${STACK_DIR}/.env && chmod 600 ${STACK_DIR}/.env"
echo "  3. Generate strong cryptographic secrets cleanly:"
echo "     bash ${STACK_DIR}/scripts/generate-secrets.sh"
echo "  4. Start stack: cd ${STACK_DIR} && docker compose up -d"
echo "  5. Verify PG + Auth + Storage health, then run tracked migrations: npm run db:migrate && npm run db:verify"
