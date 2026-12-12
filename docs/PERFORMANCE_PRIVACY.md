# STORYNORA performance and privacy notes

## Implemented safeguards

- Feature and demo modules are loaded on demand; public landing and authentication entry points remain eager. Route loading uses an accessible Suspense status message.
- Production static files are revalidated by default. Hashed files below `/assets/` receive `public, max-age=31536000, immutable`; HTML remains `private, no-store`. The service-worker cache version is bumped and API, auth, storage, and signed-media requests remain network-only.
- The shared API middleware applies `private, no-store` and `Vary: Cookie, Authorization`; private signed media handlers continue to set private no-store explicitly. Public runtime configuration contains only the public Supabase URL and public anon key and may be cached for 60 seconds.
- Responsive images now emit intrinsic width/height metadata when known and accept explicit fetch priority. Existing upload originals and derivative generation are unchanged.
- Account switches clear workspace, calendar, gallery, notification, editor, and modal state before data for the next account is loaded. Logout retains the existing native session revocation and clears client state.
- Baseline security headers include nosniff, strict-origin referrer behavior, a least-privilege Permissions-Policy that retains same-origin microphone access, and production HTTPS HSTS.
- Cookie preferences default to necessary-only. Necessary cookies cannot be disabled; Accept All, Reject Optional, custom preferences, withdrawal, and reopening settings are available in English, Romanian, Spanish, and French. Choices use a first-party preference cookie and are also written to PostgreSQL by additive migration `021_privacy_consent_preferences.sql` when a database is configured. No analytics or marketing SDK is installed or activated.

## Data and rollout boundaries

Migration 021 is additive and creates a consent-preference table with optional categories off by default, RLS enabled, and no public/anonymous SQL grants. The API validates the consent UUID, binds it to the separate first-party ID cookie, policy version, source, and all booleans; writes use parameterized SQL and are rate limited with a one-way hashed client key rather than storing the raw IP in the consent table. The withdrawal timestamp is recorded only when an existing optional grant transitions to all-off, not when a visitor initially rejects optional categories. Do not apply migrations to production as part of this change. Apply and verify them in staging through the existing Railway migration workflow, then test consent save/withdrawal and signed media access before any separately approved deployment.

If PostgreSQL is absent in a local preview, the interface stores the user's choice in a first-party cookie and displays a clear local-only status because no server-side receipt can be confirmed. Optional integrations remain inactive regardless of the saved choice until explicitly configured and consented.

## Measurement and known limits

The pre-change local production build measured an initial JS bundle of 2.326 MB raw / 590.75 KB gzip and CSS of 92 KB / 15.95 KB gzip. After route splitting, the initial JS is 1.107 MB raw / 307.77 KB gzip (about 52% less raw and 48% less gzip); PDF export remains a separate 475 KB lazy chunk. Eight public artwork JPEG originals remain in the repository; WebP derivatives are used by the app and only those derivatives are copied to the production asset tree, reducing combined image bytes from 6.44 MB to 850 KB (86.8% less). Prior localhost landing measurements were TTFB 10.1 ms, FCP 284 ms, LCP 396 ms, and CLS 0.0018; the final dev preview measured TTFB 2.4 ms, FCP 312 ms, LCP 312 ms, and CLS 0.000. INP was unavailable because the vitals run did not record an interaction. The dev measurements are not directly comparable to the previous production measurements and none represent Railway field data. No database credentials or authenticated test session are configured in this workspace, so live PostgreSQL query plans/p95, database-backed consent writes, authenticated private media, invitations, and Railway behavior remain staging-only verification items. No production database, storage, infrastructure, environment variables, or deployments were changed.

## Deliberately deferred

No SQL indexes, pool sizing changes, distributed cache, Redis, media reprocessing, or session cookie SameSite changes were made: the workspace lacks query plans, staging authentication coverage, and evidence to justify those changes safely.
