# Security Summary

## Authentication, Request Verification & Tenant Isolation
- **Exact Origin Check**: Mutating requests under `/api` validate exact origin hostname equality against the expected server host (or require the custom `X-Requested-With: XMLHttpRequest` header), blocking subdomain or host-prefix spoofing such as `host.evil.com`.
- **Clean Auth vs. Resource Error Separation**: Route guards return `401` strictly for missing or invalid authentication credentials, while missing or malformed resource IDs return `404` instead of leaking `500` database errors or misreporting them as session failures.
- **Strict Cross-Tenant Scoping & Privilege Separation**: Calendars, Experiences, Memory Walls, invitations, member lists, themes, and custom backgrounds are resolved strictly from authenticated user ownership or active resource membership. Collaborator editors cannot escalate privileges by modifying ownership fields, `access_mode`, `contribution_settings`, or themes without explicit `can_customize_theme` permission (`403`).
- **Time Capsule Seal & Open-Date Integrity**: Sealed, scheduled, and ready-to-open Time Capsules enforce server-side lock checks preventing chapter/entry creation/modification, open-date backdating, search indexing leaks, and pre-open PDF export until the scheduled timestamp arrives and the ceremonial open completes.
- **Safe Ownership Transfer & Event Scoping**: Ownership transfers separate UUID lookup from case-insensitive email lookup, cleanly remove stale collaborator records for the incoming owner, and enforce owner-only updates/deletes on shared Family Calendar events.
- **Per-Resource Family Session Binding**: Invitation and family passphrase sessions are strictly bound to their target resource ID, verified live against revocation/expiration/access-mode state on every request, and immediately invalidated when revoked or switched away from passphrase mode.

## Private Media Delivery, Direct Upload Hardening & Row-Level Security
- **Media Attachment Ownership Verification**: Attaching `media_asset_id` or `media_items` references to experience entries, memory wall entries, or calendar day content blocks verifies that every referenced asset or storage path belongs to the target resource (`403` on cross-resource references).
- **Direct Upload Confinement & Blob Verification**: Signed direct-to-storage upload completion enforces strict regex confinement to `assets/<resourceType>/<resourceId>/<timestamp>-<hex>.<ext>`, verifies non-empty stored object bytes, and aligns the storage bucket cap (50 MB) and allowed audio/video/image MIME types in SQL migration `014_rls_storage_and_infra_hardening.sql`.
- **Magic-Byte Inspection & Signed Range Delivery**: Uploaded images, audio, and video assets are validated by binary file signature, served through HMAC-signed URLs with HTTP `206 Partial Content` range streaming, and future-dated locked days strip all photo URLs and responsive variants (`null`) on public responses.
- **Private Media Delivery, Direct Upload Hardening & Row-Level Security** (existing checks maintained)
- **PostgreSQL RLS & Trigger Protection**: Migration `014` adds idempotent RLS policies for `media_assets`, `resource_comments`, `resource_reactions`, owner-scoped `family_events`, locked chapter/entry write guards, and a column/capsule protection trigger (`protect_experience_columns_and_capsule`).
- **PDF Unicode Integrity & QR Bounds**: PDF Memory Book exports embed DejaVu UTF-8 TrueType fonts via `@pdf-lib/fontkit` so full diacritics render cleanly, while `/api/qr-code` enforces strict length limits (`<= 1024`) and request rate limiting.

## Railway Native Authentication, PostgreSQL & Persistent Storage Hardening
- **Supabase-Compatible Password & Compatibility Schema Alignment**: `verifyPasswordCompat` verifies existing Supabase `$2a$`/`$2b$`/`$2y$` bcrypt hashes and scrypt hashes while enforcing a 512-character maximum length guard and dummy verification for unknown emails. `ensureRailwayCompatibilitySchemas` in `scripts/migrate.ts` now provisions and safely backfills `instance_id`, `aud`, `role`, and `raw_app_meta_data` on `auth.users` for vanilla Railway Managed PostgreSQL.
- **Persistent Session Secret & Server-Side Revocation**: Fallback session signing keys persist under `resolvePersistentDataDir()` (respecting `RAILWAY_VOLUME_MOUNT_PATH`). Every issued session embeds `jti` and monotonic `iatMs`, backed by `public.user_session_controls` and `public.revoked_tokens` (Migration `015`) so `POST /api/auth/logout`, `POST /api/auth/reset-password`, and `POST /api/auth/recover-password` immediately invalidate prior Bearer and cookie sessions while rotating active credentials cleanly.
- **Password Recovery Anti-Enumeration & Delivery Validation**: `POST /api/auth/forgot-password` validates email delivery configuration upfront (`503` when `RESEND_API_KEY` is missing on non-Supabase deployments instead of falsely claiming email delivery), maintains identical `200` responses for known vs. unknown emails when configured, verifies upstream email API status, and consumes single-use hashed recovery tokens atomically.
- **S3/Volume Storage Parity & Error Sanitization**: `resolveAuthorizedMediaAssetFile` routes `cal-bg-*` background audio through the configured storage adapter when active, `/api/media/*` range streaming enforces strict `bytes=\d*-\d*` bounds (`start >= 0`), idle PostgreSQL pool errors and graceful pool shutdown (`SIGTERM`/`SIGINT`) are handled safely, and database/network internals are scrubbed from HTTP responses.

---

## PoC Verification

1. **Automated Multi-Tenant, Migration & Railway Security Suites (Isolated Temporary Storage)**
   - Executed all six automated suites (`npm run test:all`) against isolated Express instances in `/tmp` (cleaned up on completion):
     - `npx tsx tests/audit-multi-tenant.mts`: Verified CSRF origin spoofing (`403`), zero-resource isolation, malformed UUID `404` checks, RBAC (`viewer`/`editor`/theme toggle/re-accept downgrade/revocation/ownership transfer), concurrent `max_uses` invitations, and media magic-byte + locked-day enforcement.
     - `npx tsx tests/platform-v2-audit.mts`: Verified Baby First Year chapters/reorder, viewer approval queue, editor privilege-escalation rejection (`403`), outsider isolation (`403`), WAV/MP4 uploads + HTTP `206` Range streaming, cross-tenant `media_asset_id` rejection (`403`), direct upload path traversal rejection, sealed/available Time Capsule tampering/search/export blocks (`403`), ceremonial open + UTF-8 PDF export (`%PDF-` with embedded DejaVu TrueType font streams), calendar duplication, QR length validation (`400`), family events RBAC, and referral/entitlement counters.
     - `npx tsx tests/privacy-landing-audit.mts`: Verified zero private data leakage on public landing and unauthenticated endpoints.
     - `npx tsx tests/legacy-migration.mts`: Verified backward compatibility and preservation of existing legacy calendar records.
     - `npx tsx tests/migration-runner.mts`: Verified deterministic numerical SQL migration ordering (001–015), checksum validation, Railway PG/S3/Volume env & SSL resolution, signed `/api/media/volume-object` HTTP `206` range streaming, path traversal rejection, and password recovery delivery configuration (`503` vs `200`) + single-use token checks.
     - `npx tsx tests/railway-security-audit.mts`: Verified migrated Supabase `$2a$`/`$2b$` bcrypt and scrypt verification, password length limits, `auth.users` compatibility columns & RLS session tables, invalid/expired/logged-out/post-reset session revocation, password recovery anti-enumeration & session invalidation, cross-tenant denial, Viewer/Editor privilege boundaries, and storage path traversal + signed media protections.

2. **Dependency Audit, Shell Check, Build, TypeScript & Live Local Preview**
   - `bun audit`: 0 vulnerabilities across 386 audited packages.
   - `bash -n scripts/*.sh`: All migration, backup, restore, and staging verification scripts pass syntax validation.
   - `npm run build` (`vite build`) and `npm run lint` (`tsc --noEmit`) succeeded with zero errors.
   - Live preview server (`http://127.0.0.1:3000/api/health`) verified healthy (`HTTP 200`, local fallback mode in preview without live Railway PG/S3 credentials attached).

