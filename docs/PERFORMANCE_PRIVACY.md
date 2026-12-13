# STORYNORA Performance & Privacy Notes

> Authoritative full documentation lives in [`docs/PERFORMANCE_AND_PRIVACY.md`](./PERFORMANCE_AND_PRIVACY.md).

## Summary of Active Safeguards

- **Caching Separation**: Public immutable `/assets/*` bundles receive `public, max-age=31536000, immutable`; unauthenticated `/api/global-appearance` (`60s`) and `/api/templates` (`120s`) use `public` TTL caching with `Vary: Cookie, Authorization, Accept-Encoding` where appropriate; all authenticated, private, invite, wedding share, PDF export, and signed media endpoints strictly enforce `private, no-store, max-age=0` + `Vary: Cookie, Authorization`.
- **Compression & Bundle Splitting**: `server/compression.ts` negotiates Brotli (`br`) and Gzip (`gzip`); `vite.config.ts` splits `vendor-react`, `vendor-motion`, `vendor-icons`, `vendor-supabase`, `vendor-pdf`, and `vendor-media`, trimming `index.js` from `1,420.20 kB` (`384.09 kB` gz) to `412.61 kB` (`111.00 kB` gz).
- **Database Pool & Indexes**: `server/pgBackend.ts` supports `PG_POOL_MAX` and `PG_STATEMENT_TIMEOUT_MS`, core listing queries scope by user memberships first, and `supabase/migrations/023_performance_and_privacy_indexes.sql` adds 12 non-destructive indexes.
- **Service Worker & Client Cache Isolation**: `public/sw.js` (`storynora-static-v3`) never caches `/api/`, `/uploads/`, `/invite/`, `/wedding-share/`, `?sig=`, or `private`/`no-store` responses; `src/lib/queryCache.ts` wipes user-scoped caches and signals SW cleanup on logout or account switch.
- **Cookie Consent & Privacy Inventory**: Defaults to strictly necessary cookies, supports `en`/`ro`/`es`/`fr`, renders a structured Cookie Inventory table in `CookieConsentManager.tsx`, exposes footer and Account Settings triggers, cleans optional client storage on reject/withdraw, and syncs per-consent/user state via `GET`/`POST /api/privacy/consent` (`withdrawn_at` tracked). `0` analytics or marketing trackers are installed or active.
