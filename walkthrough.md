# Security Summary

**Reviewed Files**: 95+ (backend routes, auth/RBAC, PostgreSQL query builder, storage, sharing/SSR metadata, PWA service worker, frontend router, modals, and state caches)
**Issues Resolved**: 16 (10 prior + 6 resolved in the December 2026 full-app & security review, plus 1 external infrastructure follow-up)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Raw `500` Internal Error & AI JSON Parse Leaks | `server/app.ts`, `server/ai.ts` | 165, 1065+, 25 | Over two dozen `status(500)` handlers returned `(err as Error).message` directly instead of `safeErrorMessage`, and `generateAiMemoryAssist` called `JSON.parse` without a guarded try/catch—allowing unexpected filesystem (`ENOENT`), SQL, or model syntax errors to leak internal details. | Medium | Fixed | Expanded `safeErrorMessage` to filter filesystem/parse errors (`enoent:`, `eacces:`, `eperm:`, `unexpected token`, `syntaxerror`), routed all `status(500)` handlers in `server/app.ts` through `safeErrorMessage`, and wrapped AI JSON parsing in `parseAiJsonResponse` with friendly fallback copy. |
| Share Metadata Fallback Host Header Validation | `server/shareMeta.ts` | 25 | When `APP_URL` was unset, `resolveBaseOriginFromRequest` used `x-forwarded-host`/`host` directly before building `og:url` and `og:image`. | Low | Fixed | Added `SAFE_HOST_RE` hostname syntax validation (falling back to `localhost:3000` on malformed hosts) while keeping `APP_URL` priority and HTML attribute escaping. |
| Experience Selector State Reset on Parent Re-render | `src/components/workspace/ExperienceSelectorModal.tsx` | 172 | `useEffect` depended on inline parent callbacks (`onClose`, `onStartCalendar`, `onStartMemoryWall`) passed from `src/App.tsx`, causing any background parent re-render to re-run initialization and overwrite user edits (date, capsule date, theme) mid-form. | High | Fixed | Replaced unstable callback dependencies with `useRef` mirrors and guarded initialization with `lastInitKeyRef` so form setup runs only on open or preset/type change. |
| Unhandled Runtime & Lazy-Chunk Blank Screen | `src/components/AppErrorBoundary.tsx`, `src/App.tsx` | 1, 2889 | Over 50 lazy-loaded views/modals had no React `ErrorBoundary`, so a transient network drop on a chunk import or an unexpected component error crashed the app to an unrecoverable white screen. | High | Fixed | Added `AppErrorBoundary` wrapping `<AppContent />` with chunk-load detection and themed "Reload Page" / "Go to Home" recovery actions. |
| Download Anchor Scheme Guard | `src/components/sharing/PublicSharePage.tsx`, `src/components/sharing/ShareExperienceModal.tsx` | 466, 711 | Public/guided media download links bound `item.photo_url` / `videoUrl` directly into `<a href=...>` without an explicit client-side protocol check. | Low | Fixed | Added `/^(\/|https?:\/\/)/i` validation before rendering download anchors for external/signed media URLs. |
| Password Reset Link Origin Validation | `server/app.ts` | 1352 | When `APP_URL` was unset, `/api/auth/forgot-password` fell back unconditionally to `${req.protocol}://${req.get('host')}`. | High | Fixed | Enforced `APP_URL` origin precedence; when omitted, requires strict hostname syntax, `Origin`-host equality when present, and local/platform-preview domain validation in production (`503` otherwise). |
| Private API Cache-Control Consistency | `server/app.ts` | 1503 | Private/admin/PDF handlers previously used inconsistent `no-store` headers. | Medium | Fixed | Standardized all private, authenticated, and PDF handlers to emit `Cache-Control: private, no-store, max-age=0` alongside `Vary: Cookie, Authorization`. |
| Local Upload Null-Byte Guard | `server/store.ts` | 921 | `resolveSafeUploadPath` checked `path.resolve` boundary containment against `UPLOADS_DIR` without rejecting `\0` null bytes upfront. | Low | Fixed | Added explicit empty-string and `\0` null-byte rejection prior to `path.resolve` confinement validation. |
| Service Worker Cache Audit Sync | `tests/privacy-consent-audit.mts`, `public/sw.js` | 48, 1 | Service worker cache version & exclusions upgraded to `storynora-static-v4` with strict exclusion of `/api/`, `/downloads/`, `.apk`, signed query params, and `CLEAR_PRIVATE_CACHES` on logout. | Low | Fixed | Aligned audit checks and verified `Cache-Control: private, no-store` enforcement across private and dynamic endpoints. |
| QR Card Origin Validation | `server/app.ts` | 4398 | The wedding QR card endpoint accepted arbitrary `http://` or `https://` `?origin=` overrides when building the guest share URL. | Medium | Fixed | Restricted `?origin=` overrides to hosts matching the incoming `Host` / `X-Forwarded-Host` header or configured `APP_URL` host. |
| Docker & CI Install / Coverage | `Dockerfile`, `.github/workflows/deploy.yml` | 6, 34 | Docker and GitHub Actions ran `npm ci` without `package-lock.json` and skipped newer audit suites. | Medium | Fixed | Added automatic fallback to `npm install --no-audit --no-fund` and expanded CI coverage. |
| Migration Runner & Storage Helpers | `scripts/migrate.ts`, `scripts/verify-migration.ts` | 53, 106 | Managed PostgreSQL lacked `storage.foldername(text)` helper functions and verification stopped early. | High | Fixed | Bootstrapped idempotent SQL storage helpers in `scripts/migrate.ts` and tracked migrations `016`–`023`. |
| PostgreSQL Date & Timestamp Normalization | `server/pgBackend.ts`, `server/store.ts`, `server/timezone.ts`, `src/lib/date.ts` | 12, 1985 | PostgreSQL `TIMESTAMPTZ` `Date` objects broke `.slice()` and HTML `<input type="date">` validation. | Medium | Fixed | Added `pgTypes` parsers (`1082`, `1114`, `1184`), `normalizePgRow`, and `toDateInputValue`. |
| Single-Instance Rate Limiting | `server/security.ts`, `server/pgBackend.ts`, `supabase/migrations/018_shared_rate_limits_and_security.sql` | 505, 718 | Per-process rate limit maps allowed multi-replica bypasses on auth and upload endpoints. | Medium | Fixed | Added `public.rate_limit_buckets` with RLS and atomic PostgreSQL upsert counters (`checkRateLimitShared`). |
| Environment-Blind Robots Meta & Header | `server/seoPolicy.ts`, `server/app.ts`, `server.ts`, `index.html` | 9, 658 | `index.html` unconditionally served `noindex, nofollow` across all environments and routes. | Low | Fixed | Added domain-aware `resolveRobotsPolicy` (`index, follow` for production public landing/demos, `noindex, nofollow, noarchive` for staging & private routes). |
| Remote Staging & Production Secrets | Railway / S3 / Resend | — | Live `DATABASE_URL`, `S3_*`, `SESSION_SECRET`, and `RESEND_API_KEY` remain environment-specific credentials configured at deploy time. | High | Needs Follow-Up | Configure Railway environment variables, `APP_URL`, `COOKIE_SAME_SITE=lax` (on custom domains), private PostgreSQL, S3 bucket, and Resend before deploying (`Production changes: NONE`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Secrets & Environment Boundaries | `server/env.ts`, `server/security.ts`, `.env.example`, `server/ai.ts` | Database passwords, S3 credentials, `SESSION_SECRET`, `RESEND_API_KEY`, and `GEMINI_API_KEY` stay strictly on the server and are never exposed to the browser or HTTP `500` error responses. |
| Authentication & Password Compatibility | `server/pgBackend.ts`, `server/store.ts` | Verifies `$2a$`/`$2b$`/`$2y$` bcrypt and scrypt hashes with a 512-character limit, dummy timing defense for unknown emails, and `family_member` least privilege on signup. |
| Session Cookies & Server Revocation | `server/app.ts`, `supabase/migrations/015_railway_pg_auth_and_recovery.sql` | Sets `HttpOnly` signed cookies honoring `COOKIE_SAME_SITE` (`none` + `Partitioned` on HTTPS iframes or `lax` on custom domains), embeds `jti` + `iatMs`, and immediately revokes sessions on logout/password reset. |
| Cross-Tenant & Client Cache Isolation | `server/store.ts`, `server/platformStore.ts`, `src/lib/queryCache.ts`, `public/sw.js` | Queries are tenant-scoped (`owner_user_id` + memberships); `publicResponseCache` caches only non-sensitive public data; `queryCache.ts` isolates queries by user ID and purges all caches + SW caches on account switch or logout. |
| Time Capsule Lock Enforcement | `server/platformStore.ts`, `supabase/migrations/014_rls_storage_and_infra_hardening.sql` | Blocks content edits, search leakage, previews, and PDF export (`403`) on locked time capsules until the unlock date passes and opening runs. |
| Private Media Uploads & Signed Delivery | `server/app.ts`, `server/images.ts`, `server/s3Storage.ts` | Validates binary magic bytes, strips unrevealed day media on public endpoints, verifies `media_asset_id` ownership, enforces 1 GiB storage quotas, and serves media via short-lived signed URLs (`private, no-store`) with path traversal / `\0` guards. |
| Cookie Consent & Privacy Inventory | `src/components/CookieConsentManager.tsx`, `src/lib/privacyConsent.ts`, `server/app.ts` | Necessary-only defaults, 4-language UI (`en`/`ro`/`es`/`fr`) with structured Cookie Inventory table, optional storage cleanup on rejection/withdrawal, and user-scoped `GET`/`POST /api/privacy/consent` with `withdrawn_at` auditing. |
| CSRF & Origin Protection | `server/app.ts` | Rejects cross-origin `POST`/`PUT`/`PATCH`/`DELETE` requests lacking `X-Requested-With: XMLHttpRequest` or exact `Origin` host equality (`403`). |
| Frontend Crash & Form Integrity | `src/components/AppErrorBoundary.tsx`, `src/components/workspace/ExperienceSelectorModal.tsx`, `src/App.tsx` | Wraps the lazy-loaded SPA in a themed `ErrorBoundary` with chunk-load recovery and prevents unstable parent callback props from resetting in-progress creation forms. |
| Dependencies & Static Build | `bun.lock`, `vite.config.ts`, `server/compression.ts` | `bun audit` verified 0 vulnerabilities across 399 packages; Vite splits vendor chunks cleanly and `server/compression.ts` serves `br`/`gzip` on text/JSON while skipping media. |

---

## PoC Verification

### 1. Unvalidated Host Header Fallback in Password Recovery Links
#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted Host Header in Email Link Construction |
| Impact | High |
| Affected File | `server/app.ts:1352-1398` |
| Test Scenario | `POST /api/auth/forgot-password` with forged `Host: attacker.example` or `X-Forwarded-Host: attacker.example` when `APP_URL` is unset |

#### How It Was Fixed
`/api/auth/forgot-password` resolves `appOrigin` from configured `APP_URL` first; if `APP_URL` is absent, it requires strict hostname syntax, matching `Origin` host when present, and an explicit local/platform-preview hostname allowlist in production, returning `503` rather than emitting an untrusted origin.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/auth/forgot-password` arrives with forged `Host: attacker.example` and `NODE_ENV=production` while `APP_URL` is unset | Enters origin resolution at `server/app.ts:1359` |
| 2 | `configuredAppUrl` is empty; `isTrustedPreviewOrLocalHost` evaluates `false` for `attacker.example` | Host rejected |
| 3 | Handler returns `HTTP 503` before creating or emailing a reset URL | **Handled Safely** |

---

### 2. Internal Error Detail Sanitization on HTTP 500 & AI JSON Parsing
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsanitized Server Error Forwarding (`500` routes & AI JSON parser) |
| Impact | Medium |
| Affected Files | `server/app.ts:165-189`, `server/ai.ts:28-35` |
| Test Scenario | Triggering an unexpected filesystem (`ENOENT: ... /app/...`), SQL/connection error, or malformed AI response payload |

#### How It Was Fixed
`safeErrorMessage` rejects connection strings, SQL diagnostics, filesystem error prefixes (`ENOENT:`, `EACCES:`, `EPERM:`), and raw parse errors (`SyntaxError`, `Unexpected token`), and every `status(500)` catch block in `server/app.ts` now filters exceptions through `safeErrorMessage`. `server/ai.ts` wraps all 5 `JSON.parse` calls in `parseAiJsonResponse`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unexpected `ENOENT: no such file or directory` or `postgresql://...` error occurs in a route handler | Caught by route `catch (err)` block |
| 2 | `safeErrorMessage(err, fallback)` matches sensitive diagnostic substring | Internal message discarded |
| 3 | Client receives generic friendly fallback string with HTTP `500` | **No Internal Path or Secret Disclosed** |

---

### Automated Verification Summary
- `bun audit`: 0 vulnerabilities across 399 packages.
- `npm run lint` (`tsc --noEmit`): Passed with exit code `0`.
- `npm run build` (`vite build`): Passed cleanly.
- `npm run test:all`: All 22 automated audit suites passed (`privacy-consent-audit`, `performance-privacy-audit`, `audit-multi-tenant`, `platform-v2-audit`, `privacy-landing-audit`, `legacy-migration`, `migration-runner`, `railway-security-audit`, `wedding-qr-audit`, `staging-readiness-audit`, `guest-calendar-invite`, `image-quality-audit`, `theme-collection-audit`, `pdf-template-library-audit`, `homepage-v2-audit`, `storage-quota-audit`, `social-sharing-audit`, `brand-identity-studio-audit`, `pwa-audit`, `mobile-experience-audit`, `global-theme-expansion-audit`, `authenticated-homepage-audit`).
- Not executed in this container: live headless browser rendering and Railway staging/production smoke tests (no headless browser binary in the workspace environment).
