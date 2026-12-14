# STORYNORA — Premium Brand Identity Studio Architecture

## 1. Inspected Existing Architecture

Prior to designing the Brand Identity Studio, the existing codebase was audited across persistence, server APIs, contexts, UI studios, PDF exports, and PWA metadata:

- **Global Appearance Studio (`supabase/migrations/007_global_appearance_studio.sql`, `server/store.ts`, `src/lib/globalThemes.ts`)**:
  - Singleton configuration stored in `public.global_appearance_settings` (`singleton_key = 'default'`) and audited in `public.global_appearance_history`.
  - Manages **Global App Themes** (`ruby-christmas`, `nordic-festive`, `candy-christmas`), `custom_color_tokens`, `typography_settings` (`Cormorant Garamond`, `Plus Jakarta Sans`, etc.), and `interface_settings` (radii, borders, elevation, button style, density).
  - Public bootstrap cached under `public:global-appearance` (`60s` TTL) via `GET /api/global-appearance`; mutations guarded exclusively by `requirePlatformAdmin` on `/api/admin/global-appearance*`.
  - Strictly isolated from per-experience and per-calendar themes (`calendar_settings`, `memory_walls`, `experiences`).
- **Brand Identity & Vector Symbol (`src/lib/brand.ts`, `src/components/BrandMark.tsx`, `public/icon.svg`, `public/manifest.webmanifest`)**:
  - `BrandMark` renders an inline SVG double-arc keepsake/heart symbol + `"storynora"` serif wordmark across `Header`, `LoginPage`, `SignUpPage`, `AdminSidebar`, `InvitationLandingPage`, `FaqAndFinalSections`, and `WeddingGuestSharePage`.
- **Hero Stage (`src/components/landing/LandingHeroSection.tsx`) & Keepsake PDF Covers (`server/pdfExport.ts`)**:
  - Editorial landing hero pairs warm ivory canvas copy and authentication-aware CTAs with curated WebP photography and interactive product preview cards.
  - Keepsake PDF export (`generateMemoryBookPdf`) renders illustrated motif covers using `pdf-lib` vector primitives (`server/pdfArtwork.ts`) without external browser dependencies.

---

## 2. Three Strictly Independent Branding Subsystems

To make cross-subsystem mutations structurally impossible, STORYNORA separates Brand Identity management into three independent domains with distinct database tables, API contracts, history snapshots, client caches, and React state handlers:

1. **`brand_banner_config` (`brand_banner_settings` + `brand_banner_history`)**
   - Controls active banner concept (`story-forever` | `living-storybook` | `connected-memories`), optional custom or preset desktop/tablet/mobile artwork sources, focal point (`center` | `top` | `bottom` | `left` | `right`), contrast overlay (`none` | `soft` | `editorial` | `warm-scrim`), headline & supporting copy, logo-in-banner visibility, text alignment (`left` | `center`), and text placement (`split-left` | `overlay-bottom` | `overlay-center`).
   - API endpoints: `GET /api/admin/brand/banner`, `PUT /api/admin/brand/banner`, `POST /api/admin/brand/banner/publish`, `POST /api/admin/brand/banner/restore-previous`, `POST /api/admin/brand/banner/reset`.
   - Client local cache key: `sn_brand_banner_cache_v1`.

2. **`brand_logo_config` (`brand_logo_settings` + `brand_logo_history`)**
   - Controls active original vector SVG logo (`primary` | `stacked` | `eternal-heart` | `story-heart` | `sn-monogram`), size (`sm` | `md` | `lg` | `xl`), alignment (`left` | `center` | `right`), display mode (`symbol-wordmark` | `symbol-only` | `wordmark-only`), surface tone preference (`auto` | `light` | `dark` | `burgundy`), header sizing (`compact` | `balanced` | `prominent`), and mobile compact fallback toggle.
   - API endpoints: `GET /api/admin/brand/logo`, `PUT /api/admin/brand/logo`, `POST /api/admin/brand/logo/publish`, `POST /api/admin/brand/logo/restore-previous`, `POST /api/admin/brand/logo/reset`.
   - Client local cache key: `sn_brand_logo_cache_v1`.

3. **`global_theme_config` (`global_appearance_settings` + `global_appearance_history` — Preserved)**
   - Preserves all existing Global Color Themes (`ruby-christmas`, `nordic-festive`, `candy-christmas`), custom HEX color tokens, WCAG 2.1 readability warnings, typography pairings, interface geometry, and restore/reset actions without migrating or resetting existing configurations.
   - API endpoints: `/api/global-appearance` and `/api/admin/global-appearance*` untouched.
   - Client local cache keys: `lm_global_appearance_cache_v1`, `lm_global_appearance_config_v1`.

### Structural Separation Invariants
- Publishing, customizing, resetting, or restoring **Brand Banners** reads and writes ONLY `brand_banner_settings` / `brand_banner_history`.
- Publishing, customizing, resetting, or restoring **Logo Collection** reads and writes ONLY `brand_logo_settings` / `brand_logo_history`.
- Applying, customizing, resetting, or restoring **Global App Theme** reads and writes ONLY `global_appearance_settings` / `global_appearance_history`.
- Previewing in the **Live Brand Identity Preview Studio** operates purely in React draft state; nothing persists or becomes visible to visitors until an administrator explicitly confirms and clicks **Publish / Apply**.

---

## 3. Visual Signature & Asset Architecture

- **The Golden Memory Thread (`src/components/brand/GoldenMemoryThread.tsx`)**: Continuous champagne gold (`#B99162`) and burgundy (`#7D243B`) vector curve uniting heart, open book pages, and a flowing timeline motif. Rendered gently in banners, editorial dividers, empty states, public share headers, PDF covers, and preview frames with `prefers-reduced-motion` support.
- **3 Brand Banner Concepts (`src/components/brand/BrandBannerStage.tsx`)**:
  - **01 · A Story That Lives Forever (`story-forever`)**
  - **02 · The Living Storybook (`living-storybook`)**
  - **03 · Connected By Memories (`connected-memories`)**
  - Responsive viewport rendering for Desktop (`16:9` / split-editorial), Tablet (`4:3` / balanced grid), and Mobile (`4:3` / streamlined vertical card), plus safe focal-point positioning and WCAG contrast scrims.
- **5 Original Vector SVG Logos (`src/components/brand/BrandLogoArtwork.tsx`)**:
  - **A. Primary Logo (`primary`)**: horizontal wordmark + interlocking heart-book symbol.
  - **B. Stacked Logo (`stacked`)**: heart symbol centered above `storynora` wordmark.
  - **C. Eternal Heart (`eternal-heart`)**: continuous interlocking gold & burgundy heart loops (icons/favicons).
  - **D. Story Heart (`story-heart`)**: open keepsake book merged seamlessly with a heart silhouette (PDF covers/hero).
  - **E. SN Monogram (`sn-monogram`)**: intertwined `S` & `N` serif letterforms framing a negative-space heart loop (compact/watermarks).
- **Security**:
  - Server-side `requirePlatformAdmin` gates all admin brand endpoints (`401` unauthenticated, `403` standard users).
  - Artwork fields only allow verified preset tokens or safe relative `/assets/...` / `/src/assets/...` image paths; `javascript:`, `data:`, `http://`, `vbscript:`, and malformed inputs are rejected (`400`).
