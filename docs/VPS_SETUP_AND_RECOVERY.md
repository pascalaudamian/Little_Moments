# Hetzner VPS Setup, Security Hardening & Disaster Recovery

## 1. Initial VPS Setup
Run on a fresh Ubuntu 24.04 Hetzner VPS (`root` or `sudo` user):

```bash
sudo bash infra/supabase-vps/scripts/vps-setup.sh
sudo mkdir -p /opt/little-moments-supabase
sudo cp -r infra/supabase-vps/* /opt/little-moments-supabase/
cd /opt/little-moments-supabase
sudo cp .env.vps.example .env
sudo chmod 600 .env
```

Generate secrets cleanly using OpenSSL / Caddy:
- `POSTGRES_PASSWORD`: `openssl rand -hex 24`
- `JWT_SECRET`: `openssl rand -hex 32`
- `REALTIME_ENC_KEY`: `openssl rand -hex 8` (16 characters)
- `REALTIME_SECRET_KEY_BASE`: `openssl rand -hex 32` (64 characters)
- `STUDIO_BASIC_AUTH_HASH`: `docker run --rm caddy:2.9-alpine caddy hash-password --plaintext 'YOUR_STRONG_PASS'`
- `ANON_KEY` & `SERVICE_ROLE_KEY`: HS256 JWTs signed with `JWT_SECRET` containing `{"role":"anon","iss":"supabase","iat":...,"exp":...}` and `{"role":"service_role","iss":"supabase","iat":...,"exp":...}`.

Start services:
```bash
cd /opt/little-moments-supabase
docker compose up -d
docker compose ps
```

## 2. Network & Firewall Rules
- Publicly exposed ports: `22/tcp` (SSH), `80/tcp` (ACME challenge & redirect), `443/tcp` (Caddy TLS proxy).
- **PostgreSQL port `5432` and Kong port `8000` bind strictly to `127.0.0.1`** and are unreachable from the public internet.
- Connect Railway or CI migrations securely over WireGuard VPN (`wg0`) or SSH port forwarding, or TLS-terminated private gateway.
- Supabase Studio (`https://studio.yourdomain.com`) requires Caddy HTTP Basic Auth before hitting the Studio backend.

## 3. Automated Backups
Install daily cron job (`crontab -e`):
```cron
30 2 * * * STACK_DIR=/opt/little-moments-supabase BACKUP_ROOT=/var/backups/little-moments OFFSITE_RCLONE_REMOTE=hetzner-box:little-moments /opt/little-moments-supabase/scripts/backup-supabase.sh >> /var/log/lm-backup.log 2>&1
```
Each backup produces:
- `postgres_full.dump` (verified immediately with `pg_restore --list`)
- `storage_objects.tar.gz` (full `/var/lib/storage` binary media archive)
- `SHA256SUMS` (integrity verification manifest)

## 4. Full VPS Disaster Recovery Procedure
1. Provision replacement Hetzner Ubuntu VPS and run `vps-setup.sh`.
2. Restore `/opt/little-moments-supabase/.env`, `docker-compose.yml`, `kong.yml.template`, `Caddyfile`.
3. Boot containers (`docker compose up -d`) and wait for `lm-supabase-db` healthy status.
4. Dry-verify latest off-site backup archive:
   `bash infra/supabase-vps/scripts/restore-supabase.sh /var/backups/little-moments/<TIMESTAMP>`
5. Execute verified restore:
   `CONFIRM_RESTORE=YES bash infra/supabase-vps/scripts/restore-supabase.sh /var/backups/little-moments/<TIMESTAMP>`
6. Verify integrity: `npm run db:verify` and hit `https://<APP_URL>/api/health` (`dbConnected: true`).
