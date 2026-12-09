# Security Summary

**Reviewed Files**: 64
**Issues Resolved**: 8 (plus 1 external infrastructure follow-up)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| QR Card Origin Validation | `server/app.ts` | 3800 | The wedding QR card endpoint accepted any `http://` or `https://` `?origin=` query parameter when building the guest share URL. | Medium | Fixed | Restricted `?origin=` overrides to hosts matching the incoming `Host` / `X-Forwarded-Host` header or configured `APP_URL` host. |
| Docker & CI Install / Coverage | `Dockerfile`, `.github/workflows/deploy.yml` | 6, 34 | Docker and GitHub Actions ran `npm ci` and `npm` caching without a `package-lock.json` file (workspace uses `bun.lock`), and CI skipped `tests/wedding-qr-audit.mts`. | Medium | Fixed | Added automatic fallback to `npm install --no-audit --no-fund` when `package-lock.json` is absent, removed the broken cache key, and added `wedding-qr-audit` and `staging-readiness-audit` to CI. |
| Migration Runner & Storage Helpers | `scripts/migrate.ts`, `scripts/verify-migration.ts` | 53, 106 | Managed PostgreSQL lacked Supabase's `storage.foldername(text)` helper function (causing migration `006` rollback), baseline adoption skipped `017`, and verification stopped at `015`. | High | Fixed | Bootstrapped idempotent `storage.foldername`, `storage.filename`, and `storage.extension` SQL helpers in `scripts/migrate.ts` and added `016`–`018` tracking and verification. |
| PostgreSQL Date & Timestamp Normalization | `server/pgBackend.ts`, `server/store.ts`, `server/timezone.ts`, `src/lib/date.ts` | 12, 1985 | PostgreSQL `TIMESTAMPTZ` `Date` objects broke `.slice()` on timestamps (`cal.updated_at.slice is not a function`), and full ISO strings caused HTML `<input type="date">` validation errors. | Medium | Fixed | Restored `pgTypes` parsers for OID `1082` (`yyyy-MM-dd`), `1114`, and `1184` + `normalizePgRow`, normalized server calendar/day dates, and added `toDateInputValue` across date inputs and UI timestamp slices. |
| Single-Instance Rate Limiting | `server/security.ts`, `server/pgBackend.ts`, `server/app.ts`, `supabase/migrations/018_shared_rate_limits_and_security.sql` | 505, 718 | `checkRateLimit` stored counters only in a local per-process `Map`, allowing multi-replica deployments to bypass per-IP and per-token brute-force or upload limits. | Medium | Fixed | Added `public.rate_limit_buckets` with RLS and atomic `INSERT ... ON CONFLICT DO UPDATE` enforcement via `checkRateLimitShared`, with fail-closed behavior on sensitive endpoints when PostgreSQL errors. |
| Environment-Blind Robots Meta & Header | `server/seoPolicy.ts`, `server/app.ts`, `server.ts`, `index.html` | 9, 658 | `index.html` and Express middleware unconditionally served `noindex, nofollow` across all environments and routes, blocking production public landing/demo indexing while lacking domain-aware staging guards. | Low | Fixed | Added `resolveRobotsPolicy` and `injectRobotsMetaIntoHtml` so Staging (including `*.up.railway.app` unless opted in) always serves `noindex, nofollow, noarchive`, Production public pages (`/` and `/demo/*`) allow `index, follow`, and private/API routes always stay `noindex, nofollow, noarchive`. |
| Post-Rebrand Smoke & Config Warnings | `scripts/verify-staging.sh`, `server/app.ts`, `.env.example`, `.env.staging.example` | 35, 630 | Staging smoke checks searched `/manifest.webmanifest` for `"Little Moments"`, and production startup lacked warnings when `DATABASE_URL` or `RESEND_FROM_EMAIL` was missing. | Low | Fixed | Updated manifest smoke assertion, Staging `X-Robots-Tag` verification, and staging templates to `STORYNORA`, and added production startup warnings for missing DB or sender domain config. |
| Remote Staging Provisioning | Railway Staging, S3, Resend | — | Live `DATABASE_URL`, `S3_*`, `SESSION_SECRET`, `RESEND_API_KEY` + verified domain, and `railway` CLI are not yet provisioned in this environment. | High | Needs Follow-Up | Configure Railway Staging environment variables, private PostgreSQL, private S3 bucket, and verified Resend domain before releasing Staging or Production (`Production changes: NONE`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Secrets & Environment Boundaries | `server/env.ts`, `server/security.ts`, `.env.example` | Database passwords, S3 credentials, `SESSION_SECRET`, `RESEND_API_KEY`, and `GEMINI_API_KEY` stay strictly on the server and are never leaked to the browser or HTTP error responses. |
| Authentication & Password Compatibility | `server/pgBackend.ts`, `server/store.ts` | Verifies legacy `$2a$`/`$2b$`/`$2y$` bcrypt hashes and scrypt hashes with a 512-character input limit, dummy timing defense for unknown emails, and `family_member` least privilege on public signup. |
| Session Cookies & Server Revocation | `server/app.ts`, `supabase/migrations/015_railway_pg_auth_and_recovery.sql` | Sets `HttpOnly; Secure; SameSite=None; Partitioned` behind `trust proxy`, embeds `jti` + monotonic `iatMs`, and immediately revokes sessions on logout, password change, or recovery via `revoked_tokens` and `user_session_controls`. |
| Cross-Tenant Isolation & Collaboration | `server/app.ts`, `server/platformStore.ts`, `server/store.ts` | Enforces per-resource ownership and collaborator roles (`owner`/`editor`/`viewer`), blocking unauthorized theme toggles, privilege escalation, and outsider resource access (`403`). |
| Time Capsule Lock Enforcement | `server/platformStore.ts`, `supabase/migrations/014_rls_storage_and_infra_hardening.sql` | Prevents content edits, search leakage, viewer previews, and PDF export (`403`) on `sealed`/`scheduled`/`available` capsules until the scheduled date passes and ceremonial opening runs. |
| Private Media Uploads & Signed Delivery | `server/app.ts`, `server/images.ts`, `server/s3Storage.ts` | Validates binary magic bytes, strips unrevealed day media on public endpoints, verifies `media_asset_id` ownership, enforces direct-upload path prefixes, and serves media via short-lived signed URLs with `206` range bounds. |
| Wedding QR Sharing & Moderation | `server/weddingGuestSharing.ts`, `server/weddingQrCards.ts`, `supabase/migrations/017_wedding_qr_guest_sharing.sql` | Hashes share tokens with SHA-256 + AES-256-GCM storage, enforces per-IP/per-token upload rate limits, hides pending/rejected/hidden items from public signed media routes, and removes stored objects on deletion. |
| Password Recovery Anti-Enumeration | `server/app.ts` | Returns `503` when email delivery is unconfigured, returns uniform `200` responses when configured, validates upstream Resend status, and hashes single-use recovery tokens. |
| CSRF & Origin Protection | `server/app.ts` | Rejects cross-origin `POST`/`PUT`/`PATCH`/`DELETE` requests lacking `X-Requested-With: XMLHttpRequest` or exact `Origin` host equality (`403`). |
| Dependencies & Shell Scripts | `bun.lock`, `scripts/*.sh` | `bun audit` found 0 vulnerabilities across 386 packages; `bash -n scripts/*.sh` confirmed clean shell syntax across backup, restore, migration, and staging verification scripts. |

---

## PoC Verification

### Unvalidated Origin Override on Wedding QR Card Endpoint
#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted URL Origin Override |
| Impact | Medium |
| Affected File | `server/app.ts:3800-3824` |
| Test Scenario | `GET /api/experiences/<id>/wedding-share/qr-card?output=qr-png&origin=https://phish.example` |

#### How It Was Fixed
The QR card handler now resolves the default origin from `APP_URL` (or the incoming request host) and ignores `?origin=` unless the parsed URL host matches either the current request host (`Host` / `X-Forwarded-Host`) or `APP_URL`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated owner/editor calls `/api/experiences/:id/wedding-share/qr-card?origin=https://phish.example` | Request enters handler at `server/app.ts:3794` |
| 2 | `parsedOrigin.host.toLowerCase()` (`phish.example`) is compared against `reqHost` and `appUrlHost` at `server/app.ts:3816` | Host mismatch; override rejected |
| 3 | `shareUrl` uses trusted `baseOrigin` + `/wedding-share/<token>` at `server/app.ts:3824` | **Handled Safely** |

#### Conclusion
**Fix Verified** - External origins passed via `?origin=` can no longer be embedded into generated wedding guest QR codes.

---

### Automated Security, Multi-Tenant, Migration, Rate-Limit, SEO, Privacy & QR Suites
Executed locally against isolated Express servers and temporary storage directories (`Production changes: NONE`):
- `npm run test:all`: Passed all 8 suites (`tests/audit-multi-tenant.mts`, `tests/platform-v2-audit.mts`, `tests/privacy-landing-audit.mts`, `tests/legacy-migration.mts`, `tests/migration-runner.mts`, `tests/railway-security-audit.mts`, `tests/wedding-qr-audit.mts`, `tests/staging-readiness-audit.mts`).
- `npm run lint` (`tsc --noEmit`) & `npm run build` (`vite build`): Passed with zero errors.
- `bun audit` & `bash -n scripts/*.sh`: 0 dependency vulnerabilities across 386 packages and valid syntax on all operational scripts.
- Live local server (`http://127.0.0.1:3000`): Verified landing page, all 6 demo routes, PWA manifest & service worker, `/api/health?probeStorage=true`, staging `X-Robots-Tag: noindex, nofollow, noarchive` headers, private unauthenticated endpoint locks, and invalid wedding QR token rejection (`404`).
