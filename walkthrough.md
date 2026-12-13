# Security Summary

**Reviewed Files**: 72
**Issues Resolved**: 10 (plus 1 external infrastructure follow-up)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Password Reset Link Origin Validation | `server/app.ts` | 1352 | When `APP_URL` was unset, `/api/auth/forgot-password` fell back unconditionally to `${req.protocol}://${req.get('host')}`, which could allow forged `Host` or `X-Forwarded-Host` headers to poison recovery links when `RESEND_API_KEY` is enabled. | High | Fixed | Enforced `APP_URL` origin precedence; when omitted, requires strict hostname syntax, `Origin`-host equality when present, and local/platform-preview domain validation in production (`503` otherwise). |
| Private API Cache-Control Consistency | `server/app.ts` | 1503 | Seven private/admin/PDF handlers (`/api/invite/:token`, `/api/workspace`, `/api/calendars`, `/api/memory-walls`, `/api/memory-walls/:id`, `/api/admin/global-appearance`, `/api/exports/pdf`) overwrote the `/api` middleware's `private, no-store, max-age=0` header with shorter `no-store` strings. | Medium | Fixed | Standardized all private, authenticated, and PDF handlers to explicitly emit `Cache-Control: private, no-store, max-age=0` alongside `Vary: Cookie, Authorization`. |
| Local Upload Null-Byte Guard | `server/store.ts` | 921 | `resolveSafeUploadPath` checked `path.resolve` boundary containment against `UPLOADS_DIR` without rejecting `\0` null bytes upfront. | Low | Fixed | Added explicit empty-string and `\0` null-byte rejection prior to `path.resolve` confinement validation. |
| Service Worker Cache Audit Sync | `tests/privacy-consent-audit.mts` | 48 | Audit suite still checked for `storynora-static-v2` after `public/sw.js` was upgraded to `storynora-static-v3` with `CLEAR_PRIVATE_CACHES` and strict private/signed-media exclusions. | Low | Fixed | Aligned `privacy-consent-audit.mts` with `storynora-static-v3` and added `tests/performance-privacy-audit.mts` covering live compression, cache isolation, and session security. |
| QR Card Origin Validation | `server/app.ts` | 4228 | The wedding QR card endpoint accepted any `http://` or `https://` `?origin=` query parameter when building the guest share URL. | Medium | Fixed | Restricted `?origin=` overrides to hosts matching the incoming `Host` / `X-Forwarded-Host` header or configured `APP_URL` host. |
| Docker & CI Install / Coverage | `Dockerfile`, `.github/workflows/deploy.yml` | 6, 34 | Docker and GitHub Actions ran `npm ci` and `npm` caching without `package-lock.json`, and CI skipped `wedding-qr-audit`. | Medium | Fixed | Added automatic fallback to `npm install --no-audit --no-fund` and added `wedding-qr-audit` and `staging-readiness-audit` to CI. |
| Migration Runner & Storage Helpers | `scripts/migrate.ts`, `scripts/verify-migration.ts` | 53, 106 | Managed PostgreSQL lacked `storage.foldername(text)` helper functions and verification stopped at `015`. | High | Fixed | Bootstrapped idempotent SQL storage helpers in `scripts/migrate.ts` and tracked migrations `016`–`023`. |
| PostgreSQL Date & Timestamp Normalization | `server/pgBackend.ts`, `server/store.ts`, `server/timezone.ts`, `src/lib/date.ts` | 12, 1985 | PostgreSQL `TIMESTAMPTZ` `Date` objects broke `.slice()` and HTML `<input type="date">` validation. | Medium | Fixed | Added `pgTypes` parsers (`1082`, `1114`, `1184`), `normalizePgRow`, and `toDateInputValue`. |
| Single-Instance Rate Limiting | `server/security.ts`, `server/pgBackend.ts`, `supabase/migrations/018_shared_rate_limits_and_security.sql` | 505, 718 | Per-process rate limit maps allowed multi-replica bypasses on auth and upload endpoints. | Medium | Fixed | Added `public.rate_limit_buckets` with RLS and atomic PostgreSQL upsert counters (`checkRateLimitShared`). |
| Environment-Blind Robots Meta & Header | `server/seoPolicy.ts`, `server/app.ts`, `server.ts`, `index.html` | 9, 658 | `index.html` unconditionally served `noindex, nofollow` across all environments and routes. | Low | Fixed | Added domain-aware `resolveRobotsPolicy` (`index, follow` for production public landing/demos, `noindex, nofollow, noarchive` for staging & private routes). |
| Remote Staging & Production Secrets | Railway / S3 / Resend | — | Live `DATABASE_URL`, `S3_*`, `SESSION_SECRET`, and `RESEND_API_KEY` + verified domain remain environment-specific credentials configured at deploy time. | High | Needs Follow-Up | Configure Railway environment variables, `APP_URL`, `COOKIE_SAME_SITE=lax` (on custom domains), private PostgreSQL, S3 bucket, and Resend before deploying (`Production changes: NONE`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Secrets & Environment Boundaries | `server/env.ts`, `server/security.ts`, `.env.example` | Database passwords, S3 credentials, `SESSION_SECRET`, `RESEND_API_KEY`, and `GEMINI_API_KEY` stay strictly on the server and are never exposed to the browser or HTTP error responses. |
| Authentication & Password Compatibility | `server/pgBackend.ts`, `server/store.ts` | Verifies `$2a$`/`$2b$`/`$2y$` bcrypt and scrypt hashes with a 512-character limit, dummy timing defense for unknown emails, and `family_member` least privilege on signup. |
| Session Cookies & Server Revocation | `server/app.ts`, `supabase/migrations/015_railway_pg_auth_and_recovery.sql` | Sets `HttpOnly` signed cookies honoring `COOKIE_SAME_SITE` (`none` + `Partitioned` on HTTPS iframes or `lax` on custom domains), embeds `jti` + `iatMs`, and immediately revokes sessions on logout/password reset. |
| Cross-Tenant & Client Cache Isolation | `server/store.ts`, `server/platformStore.ts`, `src/lib/queryCache.ts`, `public/sw.js` | Queries are tenant-scoped (`owner_user_id` + memberships); `publicResponseCache` caches only non-sensitive public data; `queryCache.ts` isolates queries by user ID and purges all caches + SW caches on account switch or logout. |
| Time Capsule Lock Enforcement | `server/platformStore.ts`, `supabase/migrations/014_rls_storage_and_infra_hardening.sql` | Blocks content edits, search leakage, previews, and PDF export (`403`) on locked time capsules until the unlock date passes and opening runs. |
| Private Media Uploads & Signed Delivery | `server/app.ts`, `server/images.ts`, `server/s3Storage.ts` | Validates binary magic bytes, strips unrevealed day media on public endpoints, verifies `media_asset_id` ownership, enforces 1 GiB storage quotas, and serves media via short-lived signed URLs (`private, no-store`). |
| Cookie Consent & Privacy Inventory | `src/components/CookieConsentManager.tsx`, `src/lib/privacyConsent.ts`, `server/app.ts`, `supabase/migrations/021_privacy_consent_preferences.sql`, `supabase/migrations/023_performance_and_privacy_indexes.sql` | Necessary-only defaults, 4-language UI (`en`/`ro`/`es`/`fr`) with structured Cookie Inventory table, optional storage cleanup on rejection/withdrawal, and user-scoped `GET`/`POST /api/privacy/consent` with `withdrawn_at` auditing. |
| CSRF & Origin Protection | `server/app.ts` | Rejects cross-origin `POST`/`PUT`/`PATCH`/`DELETE` requests lacking `X-Requested-With: XMLHttpRequest` or exact `Origin` host equality (`403`). |
| Dependencies & Static Build | `bun.lock`, `vite.config.ts`, `server/compression.ts` | `bun audit` verified 0 vulnerabilities across 399 packages; Vite splits vendor chunks and `server/compression.ts` serves `br`/`gzip` on text/JSON while skipping media. |

---

## PoC Verification

### Unvalidated Host Header Fallback in Password Recovery Links
#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted Host Header in Email Link Construction |
| Impact | High |
| Affected File | `server/app.ts:1352-1398` |
| Test Scenario | `POST /api/auth/forgot-password` with forged `Host: attacker.example` or `X-Forwarded-Host: attacker.example` when `APP_URL` is unset |

#### How It Was Fixed
`/api/auth/forgot-password` now resolves `appOrigin` from configured `APP_URL` first; if `APP_URL` is absent, it requires strict hostname syntax, matching `Origin` host when present, and an explicit local/platform-preview hostname allowlist in production, returning `503` rather than emitting an untrusted origin.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/auth/forgot-password` arrives with forged `Host: attacker.example` and `NODE_ENV=production` while `APP_URL` is unset | Enters origin resolution at `server/app.ts:1352` |
| 2 | `configuredAppUrl` is empty; `isTrustedPreviewOrLocalHost` evaluates `false` for `attacker.example` (`server/app.ts:1380-1388`) | Host rejected |
| 3 | Handler returns `HTTP 503` before creating or emailing a reset URL (`server/app.ts:1391-1396`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Password recovery emails can no longer include attacker-controlled hostnames in reset links.

---

### Automated Verification Summary
- `npm run lint` (`tsc --noEmit`): Passed with exit code `0`.
- `npm run test:all`: Passed all 16 audit suites (`privacy-consent-audit`, `performance-privacy-audit`, `audit-multi-tenant`, `platform-v2-audit`, `privacy-landing-audit`, `legacy-migration`, `migration-runner`, `railway-security-audit`, `wedding-qr-audit`, `staging-readiness-audit`, `guest-calendar-invite`, `image-quality-audit`, `theme-collection-audit`, `pdf-template-library-audit`, `homepage-v2-audit`, `storage-quota-audit`).
- `npm run build` (`vite build`): Succeeded (`1.33s`), splitting `index.js` down to `412.61 kB` raw (`111.00 kB` gzip) and deferring PDF (`443.05 kB`) and worker assets.
- `bun audit`: 0 vulnerabilities across 399 packages.
- Live production server & headless Chromium check (`1440x900` desktop & `390x844` mobile): Verified zero console errors, zero failed network requests, zero horizontal overflow, Brotli (`br`) compression, exact `private, no-store, max-age=0` + `Vary: Cookie, Authorization` separation, and Cookie Consent + Inventory table rendering.
