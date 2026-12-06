# 24 Little Moments — Railway-Only Infrastructure Architecture

## 1. Architecture Decision (Option A vs Option B)

| Criterion | Option A: Railway App + Managed PostgreSQL + S3/Volume (Selected) | Option B: Full Self-Hosted 10-Container Supabase Stack on Railway |
| :--- | :--- | :--- |
| **External VPS / Hetzner** | **None (0 external servers)** | None, but heavy internal mesh |
| **PostgreSQL** | Railway Managed PostgreSQL (`DATABASE_URL`, automated snapshots) | Self-managed Postgres service inside Railway |
| **Authentication** | Native PG Auth (`server/pgBackend.ts`: bcrypt + scrypt compatibility over `auth.users`, HMAC/HS256 sessions, `password_reset_tokens` + Resend email) | GoTrue container |
| **Private Media Storage** | S3-compatible private bucket (`server/s3Storage.ts` via `@aws-sdk/client-s3` + presigned URLs) OR Railway Persistent Volume (`/data` + HMAC range streaming `/api/media/volume-object`) | `supabase-storage-api` + `imgproxy` (requires shared R/W volume across services, unsupported cleanly on Railway) |
| **Schema & RLS** | Identical SQL migrations `001..015` preserved; Railway compatibility schema bootstrapper (`scripts/migrate.ts`) creates `auth` / `storage` metadata cleanly | Native `auth` / `storage` schemas |
| **Operational Complexity & Cost** | 2 core Railway services (App + Managed PG) + private S3 bucket (scales across replicas cleanly) | 8–10 containers (~2–4 GB idle RAM, fragile inter-service boot ordering) |

**Result**: Option A is selected. All Express routes (`server/app.ts`), repositories (`server/store.ts`, `server/platformStore.ts`), SQL migrations (`001..015`), Time Capsule seals, RBAC permissions, Sharp/FFmpeg processing, UTF-8 PDF exports, and PWA assets operate seamlessly without Vercel, Hetzner Cloud, or external VPS servers.

---

## 2. Target Topology

```text
Users (Browser / PWA)
  └── HTTPS ──> Railway Application Service (Node 22 + Express + Vite dist/)
                  ├── Static SPA + Static-only PWA Service Worker (/sw.js)
                  ├── Express REST API, RBAC, Rate Limiting, CSRF Protection
                  ├── Compatibility DB / Auth Layer (server/pgBackend.ts)
                  │     ├── Parameterized pg.Pool over Railway Private Network
                  │     ├── Verifies both Supabase bcrypt ($2a$/$2b$/$2y$) & Node scrypt hashes
                  │     └── Native Password Recovery (/api/auth/forgot-password & /recover-password)
                  ├── Private Object Storage Layer (server/s3Storage.ts)
                  │     ├── S3-Compatible (Railway Bucket / R2 / AWS S3 / B2) via SigV4 Signed URLs
                  │     └── OR Railway Persistent Volume (/data) via HMAC Signed Range Endpoint
                  └── Background Workers / In-Process Media, Capsule Unlock & PDF Studio
                        ├── Sharp Image Pipeline (variants + blurhash/thumbnails)
                        └── pdf-lib + fontkit UTF-8 Book Studio

  Railway Managed PostgreSQL (postgres.railway.internal:5432)
    └── Schemas: public.*, auth.*, storage.* (RLS triggers & migrations 001..015)
```

---

## 3. Existing Production Preservation (Cloud Supabase + Vercel)

- Production Vercel deployment and Cloud Supabase remain **completely untouched** during staging setup and validation.
- Existing Hetzner / VPS configs have been non-destructively archived in `infra/archive/hetzner-vps/` for historical reference only.
- Existing `auth.users` UUIDs, bcrypt password hashes, calendars, memory walls, invitations, time capsules, and storage paths migrate 1:1 via `scripts/migrate-from-cloud.sh` with zero schema or ownership mutation.

---

## 4. Cutover & Rollback Plan

### Pre-Cutover Checklist (Cloud Supabase -> Railway PostgreSQL + S3)
1. Provision Railway Staging environment (`App Service` + `Railway Managed PostgreSQL` + private `S3_BUCKET` or `RAILWAY_VOLUME_MOUNT_PATH`).
2. Run dry snapshot export from Cloud Supabase (`SOURCE_DATABASE_URL`) using `bash scripts/migrate-from-cloud.sh` (without `CONFIRM_TARGET_RESTORE=YES`).
3. Execute Staging restore (`CONFIRM_TARGET_RESTORE=YES bash scripts/migrate-from-cloud.sh`), apply migration `015` (`npm run db:migrate`), and verify 100% row count + media parity (`npm run db:verify`).
4. Run `STAGING_APP_URL=https://staging... bash scripts/verify-staging.sh` and manually verify login with migrated Cloud Supabase user passwords (confirming `$2a$/$2b$` bcrypt compatibility), private media rendering, Time Capsule seals, and PDF exports.
5. Repeat during approved production maintenance window targeting Production Railway PostgreSQL + Production S3 bucket before switching DNS from Vercel to Railway.

### Instant Rollback Procedure
- **App Rollback**: Redeploy the previous healthy Railway deployment in one click (`railway rollback`); migrations `001..015` are strictly additive.
- **Database Rollback**: Before any production migration, take a verified dump via `bash scripts/backup-postgres.sh` and restore via `CONFIRM_RESTORE=YES bash scripts/restore-postgres.sh <dump>`.
- **Cutover DNS Fallback**: Because Cloud Supabase & Vercel are kept warm during the initial 48-hour post-cutover window, DNS can be reverted cleanly without data loss if pre-cutover read-only freeze was observed.
