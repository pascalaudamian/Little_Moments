# 24 Little Moments — Staging Provisioning, Deployment & Backup Runbook

> **Production Safety Rule**: Staging MUST run on an isolated database, isolated Supabase credentials/JWT secret, isolated Storage bucket (`advent-photos-staging` or dedicated staging Supabase VPS), and separate staging subdomains. Never point staging at production databases, buckets, or Vercel/production DNS records.

---

## 1. Hetzner VPS Provisioning (Self-Hosted Staging Supabase)

### 1.1 Recommended Server Specifications & OS
- **Server Tier**: Hetzner Cloud `CPX21` (3 vCPU, 4 GB RAM, 80 GB NVMe) minimum, or `CPX31` (4 vCPU, 8 GB RAM, 160 GB NVMe) recommended for concurrent media transformations (`imgproxy`) and PostgreSQL headroom.
- **Location**: `fsn1` (Falkenstein) or `nbg1` (Nuremberg) or `hel1` (Helsinki) — matching Railway EU region (`europe-west4` / `eu-west`).
- **Operating System**: Ubuntu `24.04 LTS` (64-bit x86_64 or arm64).

### 1.2 DNS Records (Staging Subdomains Only)
Create `A` (and optional `AAAA`) records pointing **strictly** to the Staging Hetzner VPS IPv4 address (do **not** touch production domains):
- `api-staging.yourdomain.com` -> `<STAGING_VPS_IPv4>` (Proxy: DNS-only / grey cloud if using Cloudflare so Caddy manages Let's Encrypt TLS directly)
- `studio-staging.yourdomain.com` -> `<STAGING_VPS_IPv4>`

And reserve on Railway Staging custom domain:
- `staging.yourdomain.com` -> `<RAILWAY_STAGING_CNAME_TARGET>`

### 1.3 Ports & Firewall Configuration (UFW)
- Publicly open ports:
  - `22/tcp` — SSH (key-based auth recommended)
  - `80/tcp` — HTTP (ACME Let's Encrypt challenge + automatic HTTPS redirect)
  - `443/tcp` — HTTPS (Caddy TLS reverse proxy to Kong & Basic-Auth-protected Studio)
- **PostgreSQL `5432` and Kong `8000` bind strictly to `127.0.0.1`**. Never expose port `5432` to `0.0.0.0/0`.
- Connect Railway Staging and CI migrations to PostgreSQL over a private WireGuard interface (`wg0`: `ufw allow in on wg0 to any port 5432 proto tcp`) or SSH tunnel.

### 1.4 Docker, Compose & VPS Hardening Setup
SSH into the Staging VPS as root (or `sudo` user) and copy the repository's `infra/supabase-vps/` directory:
```bash
sudo bash infra/supabase-vps/scripts/vps-setup.sh
sudo mkdir -p /opt/little-moments-supabase
sudo cp -r infra/supabase-vps/* /opt/little-moments-supabase/
sudo cp infra/supabase-vps/.env.vps.staging.example /opt/little-moments-supabase/.env
sudo chmod 600 /opt/little-moments-supabase/.env
```
`vps-setup.sh` installs Docker Engine, `docker compose` plugin, `ufw`, `fail2ban`, `jq`, `openssl`, `postgresql-client`, configures log rotation, and creates `/etc/little-moments/backup.key` (`chmod 600`).

### 1.5 Generate Staging Secrets & Configure `.env`
Run on the Staging VPS (never commit the output to Git):
```bash
bash /opt/little-moments-supabase/scripts/generate-secrets.sh
docker run --rm caddy:2.9-alpine caddy hash-password --plaintext 'REPLACE_WITH_STRONG_STUDIO_PASS'
```
Populate `/opt/little-moments-supabase/.env` with the generated values (`POSTGRES_PASSWORD`, `JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `REALTIME_ENC_KEY`, `REALTIME_SECRET_KEY_BASE`, `STUDIO_BASIC_AUTH_HASH`, `SUPABASE_API_DOMAIN`, `SUPABASE_STUDIO_DOMAIN`, `SITE_URL`, `LETSENCRYPT_EMAIL`).

### 1.6 Start Staging Supabase & Verify Services
```bash
cd /opt/little-moments-supabase
docker compose up -d
docker compose ps
```
Verify each subsystem cleanly:
1. **PostgreSQL health**:
   ```bash
   docker exec lm-staging-supabase-db pg_isready -U postgres -h 127.0.0.1
   ```
2. **GoTrue Auth health** (through Caddy + Kong HTTPS):
   ```bash
   curl -fsS https://api-staging.yourdomain.com/auth/v1/health
   ```
3. **Storage API health**:
   ```bash
   docker exec lm-staging-supabase-storage wget -qO- http://127.0.0.1:5000/status
   ```
4. **Caddy TLS & Studio Basic Auth**:
   ```bash
   curl -I https://studio-staging.yourdomain.com # Expect HTTP 401 Basic Auth challenge
   ```

---

## 2. Database Migration Validation (`001`..`014`)

From a machine with tunnel/WireGuard connectivity to staging PostgreSQL (do **not** import production data):
```bash
export DATABASE_URL="postgresql://postgres:<STAGING_POSTGRES_PASSWORD>@127.0.0.1:5432/postgres?sslmode=disable"
export SUPABASE_URL="https://api-staging.yourdomain.com"
export SUPABASE_SERVICE_ROLE_KEY="<STAGING_SERVICE_ROLE_KEY>"
export SUPABASE_STORAGE_BUCKET="advent-photos-staging"

npm run db:status
npm run db:migrate
npm run db:verify
```
Confirm:
- `public.schema_migrations` tracks all migrations (`001` through `014`) with verified SHA-256 checksums.
- Trigger `trg_protect_experience_columns_and_capsule`, RLS across all protected tables, `pgcrypto`/`uuid-ossp`, indexes, foreign keys, and private Storage bucket reachability pass cleanly.

---

## 3. Railway Staging Deployment Configuration

1. **Repository & Branches**:
   - Connect the GitHub repository to a dedicated Railway Project.
   - Configure two isolated Railway environments: `staging` (auto-deploy or CI deploy from `staging` branch) and `production` (deploys from `main` branch).
   - Ensure `railway.toml` settings apply:
     - Build: `DOCKERFILE` (`Dockerfile`)
     - Pre-Deploy: `npm run db:migrate`
     - Start: `npm run start` (`NODE_ENV=production tsx server.ts`)
     - Healthcheck: `/api/health` (timeout `60`s)
2. **Railway Staging Variables** (see `.env.staging.example`):
   - `NODE_ENV=production`, `PORT=3000`, `AUTO_MIGRATE_ON_BOOT=false`
   - `APP_URL=https://staging.yourdomain.com`
   - `SUPABASE_URL=https://api-staging.yourdomain.com`
   - `SUPABASE_ANON_KEY=<STAGING_ANON_JWT>`
   - `SUPABASE_SERVICE_ROLE_KEY=<STAGING_SERVICE_ROLE_JWT>` (server-only)
   - `SUPABASE_JWT_SECRET=<STAGING_JWT_SECRET>` (server-only)
   - `SUPABASE_STORAGE_BUCKET=advent-photos-staging`
   - `DATABASE_URL=<STAGING_POSTGRES_CONN_STRING>`, `POSTGRES_SSL_MODE=disable` (WireGuard) or `require` (TLS)
   - `SESSION_SECRET=<64_HEX_STAGING_SECRET>`
3. **GitHub Actions Environment Secrets & Variables** (`.github/workflows/deploy.yml`):
   - Secrets (`staging` environment): `STAGING_DATABASE_URL`, `STAGING_POSTGRES_SSL_MODE`, `RAILWAY_STAGING_TOKEN`
   - Variables (`staging` environment): `STAGING_APP_URL=https://staging.yourdomain.com`, `RAILWAY_STAGING_SERVICE=little-moments-staging`
4. **Proxy, Cookies & CORS Verification**:
   - `server/app.ts` enables `app.set('trust proxy', 1)` for Railway HTTPS reverse-proxy forwarding.
   - Session cookies automatically enforce `HttpOnly; Secure; SameSite=None; Partitioned` over HTTPS (`APP_URL=https://...`).
   - Browser SPA -> `/api/*` calls are same-origin; direct browser Supabase Auth & signed Storage upload calls hit `api-staging.yourdomain.com` through Kong's CORS plugin.

---

## 4. Live Staging Verification Checklist

Once Railway Staging is deployed, execute the automated remote smoke suite:
```bash
STAGING_APP_URL=https://staging.yourdomain.com bash scripts/verify-staging.sh
```
Then verify interactively in a browser (checking DevTools Console = 0 errors & Railway logs):
- PWA install prompt / manifest / offline banner.
- Account registration, login, and password reset.
- Creating an Advent Calendar, Memory Wall, and Time Capsule.
- Photo + video upload, HTTP `206` playback, and signed media access.
- Multi-user RBAC (`Owner`, `Editor`, `Viewer`, `Outsider`) + invitation link lifecycle.
- Sealed Time Capsule access lock & PDF Memory Book export (`%PDF-` with diacritics).

---

## 5. Staging Backup, Encryption & Isolated Restore Verification

### 5.1 Encrypted Automated Backups & Off-Site Sync
Configure `rclone` on the VPS to point `hetzner-box:` to a Hetzner Storage Box (or S3-compatible off-site target), then run:
```bash
sudo BACKUP_ENCRYPTION_KEY_FILE=/etc/little-moments/backup.key \
  OFFSITE_RCLONE_REMOTE=hetzner-box:little-moments-staging \
  CONTAINER_PREFIX=lm-staging-supabase \
  bash /opt/little-moments-supabase/scripts/backup-supabase.sh
```
This produces `postgres_full.dump.enc`, `storage_objects.tar.gz.enc`, `postgres_manifest.txt`, and `SHA256SUMS` (`chmod 700` dir, `chmod 600` files) and syncs off-site.

### 5.2 Mandatory Isolated Restore Drill
1. Download or locate a verified timestamped backup directory on an isolated test VPS/container stack.
2. Dry-verify SHA-256 checksums and decrypted `pg_restore --list`:
   ```bash
   sudo BACKUP_ENCRYPTION_KEY_FILE=/etc/little-moments/backup.key \
     CONTAINER_PREFIX=lm-staging-supabase \
     bash /opt/little-moments-supabase/scripts/restore-supabase.sh /var/backups/little-moments/<TIMESTAMP>
   ```
3. Execute full restore against the **isolated** test stack:
   ```bash
   sudo CONFIRM_RESTORE=YES \
     BACKUP_ENCRYPTION_KEY_FILE=/etc/little-moments/backup.key \
     CONTAINER_PREFIX=lm-staging-supabase \
     bash /opt/little-moments-supabase/scripts/restore-supabase.sh /var/backups/little-moments/<TIMESTAMP>
   ```
4. Re-run `npm run db:verify` and `scripts/verify-staging.sh` to confirm row counts, RLS policies, and uploaded media objects recovered cleanly.
