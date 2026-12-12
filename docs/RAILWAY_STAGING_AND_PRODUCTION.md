# STORYNORA — Railway Staging & Production Provisioning Guide

## 1. Required Railway Services (Per Environment: `staging` & `production`)

1. **Application Service (`storynora-staging` / `storynora-production`)**
   - Built automatically from repository `Dockerfile` and `railway.toml` (`preDeployCommand = "npm run db:migrate"`, `healthcheckPath = "/api/health"`).
2. **Railway Managed PostgreSQL (`Postgres`)**
   - Connect privately inside Railway via `DATABASE_URL=${{Postgres.DATABASE_URL}}` (private `*.railway.internal` URLs automatically select `sslmode=disable`).
3. **Persistent Object Storage (Choose One)**
   - **Recommended (Multi-Replica Ready)**: Private S3-compatible bucket (Railway Object Storage / Cloudflare R2 / AWS S3 / Backblaze B2). Configure:
     - `S3_BUCKET=advent-photos-staging` (or `advent-photos` in prod)
     - `S3_ENDPOINT=...`
     - `S3_REGION=auto`
     - `S3_ACCESS_KEY_ID=...`
     - `S3_SECRET_ACCESS_KEY=...`
     - `S3_FORCE_PATH_STYLE=true`
     - `S3_DIRECT_UPLOAD_ENABLED=true` *(optional; requires bucket CORS allowing `PUT` from `APP_URL`)*
   - **Single-Replica Alternative**: Attach a Railway Persistent Volume mounted at `/data` and set:
     - `RAILWAY_VOLUME_MOUNT_PATH=/data`

---

## 2. Environment Variables Checklist

Set these variables independently in Railway `staging` and `production` environments (never reuse secrets across environments):

- `NODE_ENV=production`
- `PORT=3000`
- `APP_URL=https://staging.yourdomain.com` (or `https://app.yourdomain.com`)
- `SEO_ALLOW_INDEXING=false` *(in Staging; omit or set `true` in Production on your custom domain so public landing/demo pages can be indexed while `/workspace/*`, `/admin/*`, `/invite/*`, `/wedding-share/*`, and `/api/*` remain `noindex, nofollow, noarchive`)*
- `AUTO_MIGRATE_ON_BOOT=false` (migrations run deterministically via `railway.toml` `preDeployCommand` and CI/CD)
- `DATABASE_URL=${{Postgres.DATABASE_URL}}`
- `SESSION_SECRET=<64 random hex chars>` (`openssl rand -hex 32`)
- `COOKIE_SAME_SITE=lax` *(recommended when hosting exclusively on your custom domain without iframe embedding; see `docs/PERFORMANCE_AND_PRIVACY.md`)*
- `PG_POOL_MAX=12` & `PG_STATEMENT_TIMEOUT_MS=15000` *(optional PG pool & query timeout tuning)*
- `RESEND_API_KEY=<optional email API key for forgot-password delivery>`
- `RESEND_FROM_EMAIL="STORYNORA <noreply@yourdomain.com>"`
- `GEMINI_API_KEY=<optional server-side key for Writing Studio>`
- `STORAGE_QUOTA_BYTES=1073741824` *(optional override; defaults to exact 1 GiB per user — see `docs/STORAGE_QUOTA_AND_R2.md`)*
- Plus **either** `S3_*` credentials **or** `RAILWAY_VOLUME_MOUNT_PATH=/data`.

---

## 3. Database Migration & Health Verification

```bash
# 1. Inspect pending migrations cleanly
npm run db:status

# 2. Bootstrap Railway PG auth/storage compatibility schemas + run all numbered SQL migrations (including 022 storage quota ledger) transactionally
npm run db:migrate

# 3. Verify critical tables, RLS policies, triggers, and S3/Volume storage
npm run db:verify

# 4. Probe private S3 bucket upload, 120s presigned GET, HTTP 206 Range streaming, and unsigned denial
npm run storage:verify

# 5. Dry-run storage reconciliation and verify quota consistency
npm run storage:reconcile -- --dry-run

# 6. Run live staging HTTP smoke verification
STAGING_APP_URL=https://staging.yourdomain.com bash scripts/verify-staging.sh
```

Expected `/api/health?probeStorage=true` response (`HTTP 200`):
```json
{
  "ok": true,
  "storage": "s3",
  "storageReachable": true,
  "dbBackend": "railway-postgres",
  "dbConfigured": true,
  "dbConnected": true,
  "schemaReady": true,
  "migrationsTracked": 22
}
```
(`"storage"` will be `"volume"` if using a Railway Persistent Volume without S3, or `"supabase"` during transition.)

---

## 4. Backup & Recovery Verification

```bash
# Create compressed, verified, optionally AES-256 encrypted backup (+ optional S3 backup upload)
BACKUP_ENCRYPTION_KEY="<strong-passphrase>" bash scripts/backup-postgres.sh

# Dry-validate archive checksum and pg_restore table of contents
bash scripts/restore-postgres.sh ./backups/little_moments_<timestamp>.dump.enc

# Full restore + db:migrate + db:verify (requires explicit confirmation)
CONFIRM_RESTORE=YES TARGET_DATABASE_URL="$TARGET_DATABASE_URL" \
  BACKUP_ENCRYPTION_KEY="<strong-passphrase>" \
  bash scripts/restore-postgres.sh ./backups/little_moments_<timestamp>.dump.enc
```

---

## 5. Automated CI/CD (`.github/workflows/deploy.yml`)

- **Pull Requests & Pushes**: Runs `npm run lint`, `npm run build`, and all 7 isolated audit suites (`audit-multi-tenant`, `platform-v2-audit`, `privacy-landing-audit`, `legacy-migration`, `migration-runner`, `railway-security-audit`, `wedding-qr-audit`).
- **Staging (`staging` branch)** & **Production (`main` branch)**:
  1. Executes `npm run db:migrate` & `npm run db:verify` against target PostgreSQL.
  2. Deploys container to Railway via `@railway/cli`.
  3. Polls `/api/health` asserting `ok:true`, `dbConnected:true`, `schemaReady:true`, and `storage` matching `s3|volume|supabase`.
- **GitHub Secrets / Variables Required**:
  - Secrets: `STAGING_DATABASE_URL`, `PROD_DATABASE_URL`, `RAILWAY_STAGING_TOKEN`, `RAILWAY_PRODUCTION_TOKEN`, optional `STAGING_POSTGRES_SSL_MODE` / `PROD_POSTGRES_SSL_MODE`.
  - Variables: `STAGING_APP_URL`, `PROD_APP_URL`, `RAILWAY_STAGING_SERVICE`, `RAILWAY_PROD_SERVICE`.
