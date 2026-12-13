# STORYNORA — Performance, Caching & Privacy Architecture

## 1. Architecture Overview
STORYNORA runs on an Express + TypeScript backend (`server.ts`, `server/app.ts`), Vite + React 19 SPA (`src/`), managed PostgreSQL (`server/pgBackend.ts`), and private S3-compatible / volume storage (`server/s3Storage.ts`). Performance and privacy controls are strictly separated so public assets and non-sensitive catalogs are fast while private family data and signed media are never exposed to shared caches.

---

## 2. Caching Matrix (Public vs Private Separation)

| Route / Asset Pattern | `Cache-Control` Header | `Vary` Header | Server Cache | Client / SW Cache |
|---|---|---|---|---|
| Hashed `/assets/*.{js,css,webp,avif,png,svg,woff2}` | `public, max-age=31536000, immutable` | `Accept-Encoding` | Static `dist/` | Service Worker cache-first (`storynora-static-v3`) |
| Unhashed static media (`.webp`, `.png`, `.svg`, `.woff2`) | `public, max-age=300, stale-while-revalidate=60` | `Accept-Encoding` | Static `dist/` | Service Worker cache-first if not `private`/`no-store` |
| `index.html` / SPA HTML routes | `private, no-store, max-age=0` | — | Cached template read in prod | Network-first (offline fallback page only) |
| `GET /api/config/public` | `public, max-age=60, s-maxage=60` | — | Direct env read | Browser HTTP cache |
| `GET /api/global-appearance` | `public, max-age=60, stale-while-revalidate=30` | `Accept-Encoding` | `publicResponseCache` (`60s` TTL, invalidated on admin mutation) | `queryCache` (`public` scope, `60s` TTL) |
| `GET /api/templates` (unauthenticated) | `public, max-age=120, stale-while-revalidate=60` | `Cookie, Authorization, Accept-Encoding` | `SYSTEM_TEMPLATES` in memory | `queryCache` (`anon` scope) |
| `GET /api/templates` (authenticated) | `private, no-store, max-age=0` | `Cookie, Authorization` | Direct scoped DB query | `queryCache` (user-ID scoped, purged on switch/logout) |
| Private/Account/Workspace/Admin/Invite/Share `/api/*` | `private, no-store, max-age=0` | `Cookie, Authorization` | Never shared-cached | User-scoped deduplication only (`src/lib/queryCache.ts`) — wiped on logout/switch; **never** cached in Service Worker |
| Signed private media (`/api/media/*`, `/api/storage/*`, `/api/public/wedding-share/*`) | `private, no-store, max-age=0` | `Cookie, Authorization` | Never cached | Browser/SW excluded (`/api/`, `?sig=`, `private`, `no-store`) |
| `GET /api/privacy/consent` | `private, no-store, max-age=0` | `Cookie, Authorization` | Direct PG query scoped to `storynora_consent_id` / `authUser.id` | Never cached in SW |

### CDN & Reverse-Proxy Cache Hazards Avoided
- Every authenticated, invite, wedding guest share, and signed media route sets `Cache-Control: private, no-store, max-age=0` plus `Vary: Cookie, Authorization` so Cloudflare/Railway proxies never cache private responses across users.
- Unauthenticated vs authenticated `GET /api/templates` always emits `Vary: Cookie, Authorization, Accept-Encoding`.
- `publicResponseCache` (`server/cache.ts`, `BoundedTtlCache` capped at 64 entries with LRU eviction) only caches non-sensitive global theme appearance config (`public:global-appearance`) and invalidates synchronously upon admin update or local DB write. User data, auth tokens, signed media URLs, and 1 GiB storage quota truth are never placed in shared memory cache.

---

## 3. Backend, Compression & Database Optimization
- **Built-in Compression (`server/compression.ts`)**: Negotiates `br` (Brotli quality 4) or `gzip` (level 6) on responses `>= 1024` bytes with `Vary: Accept-Encoding`, skipping already-compressed images/audio/video/PDFs, `204`/`206`/`304`, and `no-transform`.
- **PostgreSQL Pool Tuning (`server/pgBackend.ts`)**: Configurable `PG_POOL_MAX` (2–50, default `12`), `PG_STATEMENT_TIMEOUT_MS` (2000–60000, default `15000`), `keepAlive: true`, `statement_timeout`, and `query_timeout`.
- **Tenant-Scoped Workspace Queries (`server/store.ts`, `server/platformStore.ts`)**: `listUserCalendars()`, `listUserMemoryWalls()`, `listUserExperiences()`, and `listTemplates()` look up the user's memberships first and filter owned/member IDs and cover-signing calls in parallel via `Promise.all()`, eliminating full-table scans for non-admin accounts.
- **Additive Indexes (`supabase/migrations/023_performance_and_privacy_indexes.sql`)**: 12 non-destructive `CREATE INDEX IF NOT EXISTS` indexes covering `calendars`, `calendar_members`, `calendar_days`, `memory_walls`, `memory_wall_members`, `memory_wall_entries`, `experiences`, `experience_members`, `experience_entries`, `media_assets`, `notifications`, and `privacy_consent_preferences(user_id, updated_at DESC)`.

---

## 4. Frontend Bundle, Rendering & Service Worker Optimization
- **Manual Chunk Splitting (`vite.config.ts`)**: Splits `vendor-react`, `vendor-motion`, `vendor-icons`, `vendor-supabase`, `vendor-pdf`, and `vendor-media`.
- **Route & Section Code Splitting (`src/App.tsx`, `src/components/PlatformLandingPage.tsx`)**: Lazy-loads secondary workspace/admin/demo/auth views and below-the-fold homepage sections (`ThemeGallerySection`, `MiniStoryCreatorSection`, `StorySequenceSection`, `FamilyTimelineSection`, `KeepsakeBooksSection`, `CollaborationPrivacyWhySections`, `FaqAndFinalSections`, `InteractiveExplorerModal`).
- **Fonts, Images & Offscreen Paint**: Google Fonts in `index.html` load non-blocking (`media="print" onload="this.media='all'"`); `ResponsivePicture.tsx` deduplicates resize listeners via `useSyncExternalStore`; below-the-fold images use `loading="lazy"` + `decoding="async"`, and lower homepage sections use `.cv-auto` (`content-visibility: auto`).
- **User-Scoped Client Query Cache (`src/lib/queryCache.ts`)**: Deduplicates concurrent identical reads, rejects caching if the active user scope changes mid-flight, auto-invalidates prefixes on mutations/uploads, and clears all memory + Service Worker caches on logout or account switch.
- **Service Worker (`public/sw.js`, `storynora-static-v3`)**: Caches only `/assets/`, static images/fonts, and `/manifest.webmanifest` when responses are `200`, `basic`, and free of `private` / `no-store`. Strictly bypasses `/api/`, `/rest/`, `/auth/`, `/storage/`, `/uploads/`, `/invite/`, `/wedding-share/`, `?sig=`, `?token=`, `?recoveryToken=`, `?exp=`, and `Authorization` requests. Handles `CLEAR_PRIVATE_CACHES` messages.

---

## 5. Cookie Consent, Privacy Center & Session Security
- **Cookie Consent UI (`src/components/CookieConsentManager.tsx`, `src/lib/privacyConsent.ts`)**:
  - Defaults to strictly necessary cookies only (`preferences: false`, `analytics: false`, `marketing: false`).
  - Localized across `en`, `ro`, `es`, and `fr`, with Policy Version `2026-01`, `Accept all`, `Reject optional`, `Customize`, `Close settings` (`Escape` supported), and a structured **Cookie & Storage Inventory** table listing every cookie (`lm_admin_session`, `lm_family_session`, `storynora_consent_id`, `storynora_consent`) and confirming `0` active analytics/marketing trackers.
  - Re-openable from the public landing footer (`FaqAndFinalSections.tsx`), workspace Account Settings (`AccountSettingsPanel.tsx` Privacy & Cookie Preferences card), and the non-pill floating `Cookie settings` button.
  - Rejecting or withdrawing optional categories invokes `clearOptionalConsentStorage()` client-side and records `withdrawn_at` server-side via `POST /api/privacy/consent` (`GET /api/privacy/consent` hydrates cross-session state scoped strictly to the caller's `storynora_consent_id` cookie and/or authenticated `user_id`).
- **Session & Reset Security (`server/app.ts`)**:
  - Signed `HttpOnly` cookies honor `COOKIE_SAME_SITE` (`lax` recommended on custom same-site production domains; defaults to `none` + `Partitioned` on HTTPS iframes).
  - `/api/auth/forgot-password` resolves reset link origins from `APP_URL` (or verified local/preview host syntax with `Origin` equality), blocking Host header poisoning.

---

## 6. Measured Benchmarks (Local Production Build & Headless Chromium)

### Production Bundle (`npm run build` — Vite)
| Metric | Before Upgrade | After Upgrade | Change |
|---|---|---|---|
| Primary App Entry (`index.js`) | `1,420.20 kB` raw (`384.09 kB` gz) | `412.61 kB` raw (`111.00 kB` gz) | **-70.9% raw / -71.1% gzip** |
| Vendor Splits | Monolithic | `vendor-react` (`404.37 kB` / `123.01 kB` gz), `vendor-pdf` (`443.05 kB` / `133.27 kB` gz lazy), `vendor-supabase` (`218.89 kB`), `vendor-motion` (`142.01 kB`) | On-demand route/PDF loading |
| CSS | `93.77 kB` raw (`15.98 kB` gz) | `94.38 kB` raw (`16.29 kB` gz) | Minimal CSS delta |

### Live HTTP & Headless Chromium (`1440x900` Desktop & `390x844` Mobile)
| Metric / Route | Before | After |
|---|---|---|
| `/` Latency / Encoding | `16.48 ms` (uncompressed) | `5.67 ms` (`br`, `5260 B` -> `1607 B` wire) |
| `/api/global-appearance` | `4.16 ms` (`no-store`) | `1.65 ms` (`public, max-age=60, stale-while-revalidate=30`) |
| `/api/templates` (anon) | `3.01 ms` (`8133 B`, `no-store`) | `2.53 ms` (`br` `2124 B`, `public, max-age=120`) |
| `/api/public/calendar` | `5.95 ms` | `2.61 ms` (`br` `836 B`, `private, no-store, max-age=0`) |
| Desktop TTFB / FCP / LCP / CLS | `22 ms` / `836 ms` / `1040 ms` / `0.0072` (`2.56 MB`) | `17 ms` / `780 ms` / `880 ms` / `0.0072` (`1.37 MB`, 0 console errors) |
| Mobile (`390x844`) TTFB / FCP / LCP / CLS | — | `9 ms` / `484 ms` / `484 ms` / `0.000` (`1.37 MB`, 0 overflow) |

---

## 7. Automated Tests & Verification
Run `npm run test:all` (16 suites), `npm run lint` (`tsc --noEmit`), and `bun audit`:
- `tests/privacy-consent-audit.mts`: Consent table schema/RLS, 4 languages, SW `storynora-static-v3`, immutable static asset headers.
- `tests/performance-privacy-audit.mts`: Live Brotli/Gzip compression, public vs private `Cache-Control`, multi-user tenant isolation, client `queryCache.ts` scope purge on account switch/logout, CSRF & session revocation, `BoundedTtlCache` LRU eviction, DB index migration `023`, SW exclusion guards, and Cookie Inventory presence.

---

## 8. Production Deployment Notes (External Configuration Required)
1. Apply database migrations (`npm run db:migrate`, including `021`, `022`, and `023`) in staging/production via Railway pre-deploy or CI.
2. Configure `APP_URL`, `SESSION_SECRET`, `COOKIE_SAME_SITE=lax` (if not embedded in external iframes), `PG_POOL_MAX=12`, and `PG_STATEMENT_TIMEOUT_MS=15000`.
3. For optional CDN caching of public media or R2 public-bucket assets, never route `/api/*`, `/invite/*`, or `/wedding-share/*` through cache-everything page rules; respect `Cache-Control` and `Vary: Cookie, Authorization` at the edge.
4. Redis and third-party analytics/marketing SDKs are intentionally **not** installed (`0` external trackers active; local response latencies are `< 6 ms`).
