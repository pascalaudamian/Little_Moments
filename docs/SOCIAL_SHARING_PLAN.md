# STORYNORA — Social Sharing System Architecture & Implementation Plan

## 1. Existing Architecture Summary

After inspecting the repository (`server/app.ts`, `server/store.ts`, `server/platformStore.ts`, `server/weddingGuestSharing.ts`, `server/security.ts`, `server/pgBackend.ts`, `server/seoPolicy.ts`, `public/sw.js`, `src/App.tsx`, `src/components/workspace/*`, `src/components/admin/*`, and `supabase/migrations/*`):

- **Persistence & Database**: Hybrid persistence layer supporting Supabase/PostgreSQL (`getSupabaseAdminClient()` + `server/pgBackend.ts` with `ALLOWED_TABLES` allowlist) and `LocalDatabase` (`readLocalDb()` / `writeLocalDb()`) for isolated/local test runs.
- **Authentication & Authorization**: `resolveAuthenticatedUser(req)` via JWT (`AUTH_COOKIE_NAME` HttpOnly cookie or Bearer token) and `resolveValidFamilySession(req, res, resourceId, resourceType)` for invite-based guest sessions.
  - Calendars: `repository.getCalendarResourceRole(id, user)` (`owner` | `editor` | `viewer` | `null`).
  - Memory Walls: `repository.getMemoryWallPermissions(id, user)`.
  - Experiences (Baby's First Year, Digital Time Capsules, Weddings, Pregnancy, Birthdays, Anniversaries): `platformStore.getExperiencePermissions(id, user)`.
- **Media Storage & Signed URLs**: All media resides in private buckets or local `DATA_DIR` storage (`public: false`) and is delivered exclusively via short-lived HMAC-signed `/api/media/...` proxy endpoints (`server/security.ts`). Original uploaded assets are preserved untouched.
- **Existing Sharing Mechanisms (Preserved)**:
  - `family_invitations` + `/invite/:token` for collaborator/viewer onboarding.
  - `wedding_guest_share_settings` + `/wedding-share/:token` for event-scoped wedding guest photo collection.
  - Client-side + server-side PDF Keepsake export (`/api/exports/pdf`) and Slideshow player.
- **Multilingual System**: `src/lib/i18n.ts` (`SupportedLanguage = 'en' | 'ro' | 'es' | 'fr'`) with `useI18n()`.

---

## 2. Social Sharing Architecture

### 2.1 Additive Database Schema (`supabase/migrations/024_experience_social_sharing.sql`)
- New table `public.experience_social_shares`:
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `resource_type TEXT NOT NULL CHECK (resource_type IN ('calendar', 'memory_wall', 'experience'))`
  - `resource_id UUID NOT NULL`
  - `experience_subtype TEXT NOT NULL DEFAULT ''` (`advent_calendar`, `memory_wall`, `baby_first_year`, `time_capsule`, `wedding`, `pregnancy`, `birthday`, `anniversary`, etc.)
  - `created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL`
  - `updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL`
  - `token_hash TEXT NOT NULL UNIQUE` (SHA-256 hex digest of raw token; raw plaintext is never stored in cleartext columns)
  - `token_encrypted TEXT` (AES-256-GCM authenticated encryption so authorized Owner/Editor can re-copy active links; cleared to `NULL` on revoke)
  - `token_prefix TEXT NOT NULL`
  - `visibility TEXT NOT NULL DEFAULT 'link' CHECK (visibility IN ('link', 'invite_only'))`
  - `is_active BOOLEAN NOT NULL DEFAULT TRUE`
  - `password_hash TEXT` (scrypt `salt:derived` when password gate is active)
  - `expires_at TIMESTAMPTZ`
  - `revoked_at TIMESTAMPTZ`
  - `custom_message TEXT NOT NULL DEFAULT ''`
  - `show_creator_name BOOLEAN NOT NULL DEFAULT FALSE`
  - `show_cover_photo BOOLEAN NOT NULL DEFAULT TRUE`
  - `include_comments BOOLEAN NOT NULL DEFAULT FALSE`
  - `allow_media_download BOOLEAN NOT NULL DEFAULT FALSE`
  - `allowed_platforms JSONB` (optional allowlist/note metadata)
  - `view_count BIGINT NOT NULL DEFAULT 0` (aggregate counter only; zero recipient PII/cookies/IPs stored)
  - `last_viewed_at TIMESTAMPTZ`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- RLS enabled on `public.experience_social_shares` restricting management to authenticated owners/editors and denying direct anonymous table access (all public share rendering goes through server-filtered routes).
- Register `experience_social_shares` in `server/pgBackend.ts` `ALLOWED_TABLES` and `LocalDatabase.socialShares` in `server/store.ts`.

### 2.2 Authorization & RBAC Policy
- **Owner (`resource_role === 'owner'` or platform admin)**: Can list, create, update settings/password/expiration, and immediately revoke any social share link.
- **Editor (`resource_role === 'editor'`)**: Can list, create, copy, update message/visual toggles, and revoke links for resources they have editor rights on (matching `wedding_guest_share_settings` policy), while password protection changes or invite-only elevation verify edit rights consistently.
- **Viewer (`resource_role === 'viewer'`) & Unauthorized Users**: Strictly `403 Forbidden` on management/creation/revocation endpoints; viewers cannot create or alter social share links.

### 2.3 Privacy, Safety & Content Filtering
1. **Cryptographic Tokens**: 32 random bytes (`base64url`). DB stores `sha256Hex(rawToken)` for lookup and AES-256-GCM encrypted copy for owner/editor UI reuse; zero internal DB UUIDs, owner user IDs, emails, or filesystem paths are encoded in tokens or public DTOs.
2. **Immediate Revocation & Expiration**:
   - Revoked shares (`revoked_at !== null || !is_active`) immediately return HTTP `403` (`status: 'revoked'`).
   - Expired shares (`expires_at <= now`) immediately return HTTP `410` (`status: 'expired'`).
3. **Password Protection & Invite-Only Enforcement**:
   - Password-protected links return minimal gate metadata (`status: 'password_required'`, safe card type label, `requires_password: true`) and never reveal title/cover/message/entries until verified via `POST /api/public/share/:token/verify-password`, which sets a short-lived HMAC-signed cookie/pass-token scoped strictly to that share's `token_hash`.
   - `visibility: 'invite_only'` requires an authenticated session with access to that resource OR an active verified family invite session for that specific `resourceType`/`resourceId` (`status: 'invite_required'` otherwise).
4. **Experience-Specific Privacy Guarantees**:
   - **Digital Time Capsules**: When `is_capsule_locked` (`sealed` or `scheduled` before `capsule_open_at`) or pre-open `available` state, ZERO entries, letters, voice notes, or media items are returned (`capsule_locked: true`, countdown + safe cover/title only).
   - **Advent Calendars**: Only `status === 'published'` AND server-verified unlocked days (`isDateUnlocked`) are included; future/draft/scheduled doors are excluded.
   - **Memory Walls & Experiences**: Only `approval_status === 'approved'` (default approved) items are included; `pending` and `rejected` entries are stripped.
   - **Wedding Guestbook Contributions**: Only `approval_status === 'approved' && is_hidden === false` contributions and their photos appear.
   - **Private Comments**: Excluded by default (`include_comments = false`); when explicitly enabled by creator, only sanitized `{ id, author_name, body, created_at }` entries are exposed (zero emails or user IDs).
   - **Media URLs**: Short-lived signed `/api/media/...` proxy URLs generated dynamically at request time (never raw storage paths or unproxied bucket URLs).

### 2.4 Server-Side Metadata Injection & Crawler OG Image (`/share/:token`)
- Add `/share` to `PRIVATE_ROUTE_PREFIXES` in `server/seoPolicy.ts` so every share page enforces `X-Robots-Tag: noindex, nofollow, noarchive` and `<meta name="robots" content="noindex, nofollow, noarchive" />` (never auto-indexed by search engines while still readable by social preview scrapers).
- Express middleware (`server/shareMeta.ts`) mounted in `server.ts` BEFORE Vite/static fallback intercepts `GET /share/:token` in both development and production:
  - For active, unlocked, `visibility === 'link'`, non-password shares: injects dynamic `<title>`, `meta[name="description"]`, `og:title`, `og:description`, `og:image` (`/api/public/share/:token/og-image`), `og:url`, `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image` (HTML-escaped).
  - For revoked, expired, password-protected, invite-only, or `show_cover_photo === false` shares: injects generic safe STORYNORA fallback metadata (`/og-image.png`) so scrapers never leak protected content or thumbnails.
- `GET /api/public/share/:token/og-image` renders a clean high-resolution `1200x630` PNG card via `sharp` (using the approved cover photo if public & unlocked, or an editorial STORYNORA gradient card otherwise) without exposing raw signed internal URLs or storage keys.
- Service Worker (`public/sw.js`) updated to bypass caching for `/share/` routes just like `/invite/` and `/wedding-share/`.

---

## 3. Supported Destinations & Honest Capabilities

| Destination | Mechanism | Capability & Honest Notes |
| --- | --- | --- |
| **Copy Link** | Clipboard API + fallback | Copies canonical `/share/:token` URL; visually confirms copied state. |
| **Native Share** | Web Share API (`navigator.share` / `navigator.canShare({ files })`) | Opens OS share sheet on mobile browsers, Safari/Edge, and installed PWAs; handles `AbortError` silently; falls back cleanly on unsupported desktop browsers. |
| **WhatsApp** | `https://wa.me/?text=...` | Opens WhatsApp / WhatsApp Web with customizable prefilled text + URL. Also supports 9:16 Story / 1:1 image download. |
| **Facebook** | `https://www.facebook.com/sharer/sharer.php?u=...&quote=...` | Opens Facebook Share Dialog reading server-rendered Open Graph tags on `/share/:token`. |
| **Messenger** | Mobile Web Share / `fb-messenger://share` on touch + Facebook Send/Copy fallback on desktop | Opens Messenger app on mobile where supported; copies message + opens link/guides user on desktop where Meta's legacy Send dialog is unavailable. |
| **Telegram** | `https://t.me/share/url?url=...&text=...` | Opens Telegram Share sheet with URL and message. |
| **Pinterest** | `https://www.pinterest.com/pin/create/button/?url=...&media=...&description=...` | Opens Pinterest Pin builder pointing to `/share/:token` and safe public `/og-image` (or downloadable `2:3` Pin PNG). |
| **X (Twitter)** | `https://twitter.com/intent/tweet?text=...&url=...` | Opens X post composer prefilled with text and share URL. |
| **LinkedIn** | `https://www.linkedin.com/sharing/share-offsite/?url=...` | Opens LinkedIn offsite share flow reading server-rendered OG metadata. |
| **Email** | `mailto:?subject=...&body=...` | Opens user's default mail client with formatted subject, message, and link. |
| **Instagram** | No public browser direct-publish web intent | **Guided Share Flow**: Generates/downloads a ready-to-post `9:16` Story (`1080x1920`) or `1:1` Square (`1080x1080`) PNG card (or triggers `navigator.share({ files })` on mobile/PWA) and copies the share caption + link to clipboard with clear instructions. |
| **TikTok** | No browser direct-publish API without OAuth integration | **Guided Share Flow**: Downloads existing approved video clip (if present) or `9:16` vertical keepsake asset + copies caption & link to clipboard with honest upload instructions. |

---

## 4. Visual Asset Export Pipeline (`src/lib/shareAssetExport.ts`)
- Pure client-side HTML5 Canvas high-resolution exporter preserving original uploaded media:
  - `story` (`1080x1920` PNG) — Instagram Story, WhatsApp Status, TikTok vertical backdrop.
  - `square` (`1080x1080` PNG) — Instagram Feed, Facebook, Messenger square card.
  - `landscape` (`1200x630` PNG) — LinkedIn, X, Facebook, WhatsApp preview card.
  - `pinterest` (`1000x1500` PNG) — Pinterest `2:3` vertical keepsake pin.
- Includes STORYNORA subtle editorial branding badge, cover photograph crop-safe rendering, experience title, and optional date/subtitle.
- **Video export honesty**: Exposes direct download for approved uploaded video attachments when present on an experience; clearly communicates when an experience has photos only and offers animated Slideshow preview + Story vertical card export instead of heavy multi-clip server video encoding.

---

## 5. Multilingual Coverage (`src/lib/shareI18n.ts`)
- Full dictionaries for English (`en`), Romanian (`ro`), Spanish (`es`), and French (`fr`) wired to `useI18n()`. Zero hardcoded English strings in `ShareExperienceModal`, `ShareManagementPanel`, and `PublicSharePage`.

---

## 6. Files to Create & Update
- **Created**:
  - `docs/SOCIAL_SHARING_PLAN.md`
  - `supabase/migrations/024_experience_social_sharing.sql`
  - `server/socialSharing.ts`
  - `server/shareMeta.ts`
  - `src/lib/shareI18n.ts`
  - `src/lib/socialDestinations.ts`
  - `src/lib/shareAssetExport.ts`
  - `src/components/sharing/SocialPlatformIcons.tsx`
  - `src/components/sharing/ShareExperienceModal.tsx`
  - `src/components/sharing/ShareManagementPanel.tsx`
  - `src/components/sharing/PublicSharePage.tsx`
  - `tests/social-sharing-audit.mts`
- **Updated**:
  - `server/security.ts`, `server/pgBackend.ts`, `server/seoPolicy.ts`, `server/store.ts`, `server/app.ts`, `server.ts`
  - `public/sw.js`
  - `src/types/calendar.ts`, `src/lib/api.ts`, `src/components/Header.tsx`, `src/App.tsx`
  - `src/components/admin/CalendarManager.tsx`, `src/components/workspace/MemoryWallStudio.tsx`, `src/components/workspace/ExperienceWorkspaceView.tsx`, `src/components/workspace/WorkspaceResourcesView.tsx`
  - `package.json` (`test:all` script)
