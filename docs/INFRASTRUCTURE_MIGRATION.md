# 24 Little Moments — Infrastructure Migration Guide (Railway-Only)

> **Updated Architecture**: Hetzner Cloud / external VPS dependencies have been removed from active infrastructure and archived under `infra/archive/hetzner-vps/`. See `docs/RAILWAY_ARCHITECTURE_MIGRATION.md` and `docs/RAILWAY_STAGING_AND_PRODUCTION.md` for complete operational details.

## 1. Repository & Architecture Summary
- **Frontend**: React 19 SPA (`src/main.tsx`, `src/App.tsx`), Vite 8, Tailwind CSS v4, and offline-safe static PWA Service Worker (`public/sw.js`). Auth supports native Railway PostgreSQL sessions (including Forgot Password / Reset Password flows) as well as optional legacy Supabase transition tokens.
- **Backend**: Node.js 22 + Express (`server.ts`, `server/app.ts`, `server/store.ts`, `server/platformStore.ts`). Handles CSRF protection, rate limiting, Sharp image processing, FFmpeg/magic-byte media checks, `pdf-lib` + `@pdf-lib/fontkit` UTF-8 PDF exports (`server/fonts/DejaVu*.ttf`), Time Capsule lock enforcement, and optional Gemini AI proxying (`server/ai.ts`).
- **Database Compatibility (`server/pgBackend.ts`)**: Parameterized `pg.Pool` backend running on **Railway Managed PostgreSQL**, supporting flat PostgREST query semantics, atomic invitation RPCs, `auth.users` password verification (Supabase bcrypt `$2a$`/`$2b$`/`$2y$` and Node `scrypt`), and HS256/HMAC session verification.
- **Private Media Storage (`server/s3Storage.ts`)**: Private S3-compatible bucket via `@aws-sdk/client-s3` + SigV4 presigned URLs **OR** Railway Persistent Volume (`/data`) via HMAC-signed HTTP `206` range delivery (`/api/media/volume-object`).
- **SQL Migrations (`supabase/migrations/001..015`)**: Tracked deterministically via `scripts/migrate.ts` using `public.schema_migrations` SHA-256 checksums, advisory locks (`pg_advisory_lock`), and idempotent `auth`/`storage` compatibility bootstrapping for vanilla Railway PostgreSQL.

## 2. Cloud Supabase / Vercel Cutover Checklist
1. **Provision Railway Environment**: Create `staging` environment with App Service + Managed PostgreSQL + private S3 bucket (or Persistent Volume).
2. **Pre-Migration Verification**: Export & verify a non-destructive snapshot via `bash scripts/migrate-from-cloud.sh` (without `CONFIRM_TARGET_RESTORE=YES`).
3. **Sync Data & Storage**:
   - Export & restore `public`, `auth`, `storage` schemas + bucket objects with `CONFIRM_TARGET_RESTORE=YES bash scripts/migrate-from-cloud.sh`.
   - Apply pending migrations (`npm run db:migrate`, including `015_railway_pg_auth_and_recovery.sql`) and verify parity (`npm run db:verify`).
4. **Remote Smoke Verification**: Run `STAGING_APP_URL=https://staging... bash scripts/verify-staging.sh` and confirm `/api/health` reports `dbConnected: true`, `schemaReady: true`, and `storage: "s3"` (or `"volume"`).
5. **Production DNS Cutover**: Perform approved cutover sync, verify production health & migrated logins, keep Cloud Supabase/Vercel warm for 48 hours as fallback, then decommission legacy hosting cleanly.
