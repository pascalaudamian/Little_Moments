# Deployment, Automated CI/CD & Rollback Guide (Railway-Only)

> For full architecture comparison and Cloud Supabase migration details, see `docs/RAILWAY_ARCHITECTURE_MIGRATION.md` and `docs/RAILWAY_STAGING_AND_PRODUCTION.md`.  
> Legacy Hetzner/VPS configurations have been archived to `infra/archive/hetzner-vps/`.

## 1. Required Railway Environment Variables
Configure independently in Railway **Staging** and **Production** environments:
- `NODE_ENV=production`
- `PORT=3000`
- `APP_URL=https://app.yourdomain.com`
- `AUTO_MIGRATE_ON_BOOT=false`
- `DATABASE_URL=${{Postgres.DATABASE_URL}}`
- `POSTGRES_SSL_MODE=disable` (automatic for `*.railway.internal`) OR `require` (external TLS endpoint)
- `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE=true` **OR** `RAILWAY_VOLUME_MOUNT_PATH=/data`
- `SESSION_SECRET=<64 hex chars>`
- `RESEND_API_KEY=<optional email recovery key>`
- `GEMINI_API_KEY=<optional server-only key>`

## 2. Required GitHub Actions Repository Configuration
- **Secrets**:
  - `STAGING_DATABASE_URL`, `STAGING_POSTGRES_SSL_MODE`
  - `PROD_DATABASE_URL`, `PROD_POSTGRES_SSL_MODE`
  - `RAILWAY_STAGING_TOKEN`, `RAILWAY_PRODUCTION_TOKEN`
- **Variables**:
  - `STAGING_APP_URL`, `PROD_APP_URL`
  - `RAILWAY_STAGING_SERVICE`, `RAILWAY_PROD_SERVICE`

## 3. Controlled Database Migration Policy
- Migrations MUST NEVER auto-mutate production schemas silently on web server boot (`AUTO_MIGRATE_ON_BOOT=false`).
- Check status safely before release: `npm run db:status`
- Execute transactional advisory-locked migration: `npm run db:migrate`
- Verify schema, RLS policies, and storage connectivity: `npm run db:verify`
- Previously applied `.sql` files must NEVER be edited in place; append a new numbered migration (`016_*.sql`).

## 4. Rollback Procedures

### A. Application Rollback (Zero DB Schema Impact)
1. Open Railway Dashboard -> Deployments -> select last healthy deployment -> **Redeploy / Rollback**.
2. Alternatively run `railway rollback` or revert commit on `main` and push.
3. Verify `GET /api/health` returns HTTP `200` with `"ok": true`, `"dbConnected": true`, and `"schemaReady": true`.

### B. Failed Pre-Deploy Migration
- `scripts/migrate.ts` wraps every `.sql` file in `BEGIN` / `COMMIT` and holds `pg_advisory_lock(24024024)`.
- If a migration fails, it rolls back automatically and exits with status `1`, preventing Railway / GitHub Actions from deploying incompatible app code.

### C. Full Data & Schema Rollback
- Before production changes, take a verified encrypted snapshot using `bash scripts/backup-postgres.sh`.
- Restore cleanly during emergency recovery using `CONFIRM_RESTORE=YES bash scripts/restore-postgres.sh <backup-file>`.
