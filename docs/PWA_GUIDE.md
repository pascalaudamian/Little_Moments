# STORYNORA Progressive Web App (PWA) Guide

## Architecture Overview

STORYNORA runs as an installable Progressive Web App layered cleanly over the existing React + Vite + Express + Railway PostgreSQL architecture without changing authentication, permissions, user workspaces, or private S3/R2 signed media storage.

### Core Files
- `public/manifest.webmanifest` — Web App Manifest (`STORYNORA`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `orientation: "any"`, `#7D243B` theme, `#FBF5EE` background, and `any` + `maskable` 192px/512px icons).
- `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-192x192.png`, `public/pwa-maskable-512x512.png`, `public/apple-touch-icon.png` — Crisp PNG icons generated from `public/icon.svg` with safe-zone padding for maskable Android launchers and an opaque 180×180 icon for iOS Home Screen.
- `public/offline.html` — Standalone branded offline fallback page in English (`en`), Romanian (`ro`), Spanish (`es`), and French (`fr`).
- `public/sw.js` (`storynora-static-v4`) — Security-first Service Worker caching only versioned hashed `/assets/*` bundles and public icons/manifest/offline shell.
- `src/components/PWAContext.tsx` — Centralized PWA provider handling `beforeinstallprompt`, standalone detection, platform detection (Android, iOS Safari vs. third-party iOS browsers, Desktop), controlled SW update prompts, and active-upload busy guards.
- `src/components/PWAInstallButton.tsx` & `src/components/PWAInstallGuideModal.tsx` (lazy-loaded) — Install actions across header nav, mobile drawer, hero CTA, workspace header, and dismissible workspace mobile card.
- `src/components/PWAUpdatePrompt.tsx` — Polite `"Update STORYNORA"` prompt when a waiting service worker is detected; never forces mid-upload reloads.
- `src/lib/pwaI18n.ts` — Full EN / RO / ES / FR translations for all PWA controls and error notices.
- `src/lib/pwaPush.ts` — Read-only browser capability inspector for future Web Push readiness.

---

## Installation Instructions by Platform

### Android (Google Chrome / Edge / Samsung Internet)
1. Visit STORYNORA in Chrome.
2. Tap **Install STORYNORA** in the hero, mobile drawer, or workspace banner, or accept the browser **Install app** prompt.
3. Confirm installation; STORYNORA launches full-screen (`standalone`) with an adaptive maskable icon.

### iPhone & iPad (iOS / iPadOS)
1. Open STORYNORA in **Apple Safari** (Apple requires web app Home Screen installs to originate from Safari; users in Chrome/Firefox on iOS are guided inside the modal to open Safari).
2. Tap **Install STORYNORA** (or Safari's **Share** icon).
3. Select **Add to Home Screen** and tap **Add**.

### Desktop (Chrome, Edge, macOS Safari)
1. Click **Install STORYNORA** in the top navigation bar or hero CTA.
2. If the browser supports native `beforeinstallprompt` (Chrome/Edge), accept the native prompt; otherwise STORYNORA opens clear browser-specific instructions (including Safari on Mac `File -> Add to Dock`).

---

## Security & Offline Privacy Rules

The Service Worker enforces strict data isolation:
1. **Never Cached**:
   - All `/api/*`, `/rest/*`, `/auth/*`, `/storage/*`, `/uploads/*`, `/invite/*`, `/share/*`, `/wedding-share/*`, `/workspace*`, `/admin*` responses.
   - Any request carrying `Authorization` or `X-Family-Token` headers.
   - Any signed/tokenized URL (`?sig=`, `?signature=`, `?token=`, `?recoveryToken=`, `?exp=`, `?X-Amz-Signature=`, etc.).
   - All cross-origin requests (R2 buckets, fonts/CDNs) and any response with `Cache-Control: private` or `no-store`.
2. **Logout Cleanup**: Signing out invokes `clearAllClientQueryCaches()` which posts `{ type: 'CLEAR_PRIVATE_CACHES' }` to the Service Worker and wipes scoped query caches.
3. **Offline Uploads**: `assertOnlineBeforeUpload()` in `src/lib/api.ts` and `PhotoUploader` warn clearly when offline without discarding selected files or faking upload success.
4. **Controlled Updates**: `public/sw.js` does NOT call `self.skipWaiting()` eagerly during `install`. Users click **Update STORYNORA** when idle (`hasActiveBusyOperation === false`) to activate a waiting update cleanly.

---

## Push Notifications (Future Readiness)

Notification permissions are **not** requested automatically on page load, and no dummy VAPID keys exist in client or server code. To enable Web Push in a future release:
1. Provision a VAPID key pair in Railway environment variables:
   - `WEB_PUSH_PUBLIC_KEY`
   - `WEB_PUSH_PRIVATE_KEY`
   - `WEB_PUSH_SUBJECT` (e.g. `mailto:support@storynora.com`)
2. Add authenticated PostgreSQL endpoints (`/api/notifications/push-subscribe`, `/api/notifications/push-unsubscribe`) scoped strictly to the authenticated user's session.
3. Add a `push` and `notificationclick` handler inside `public/sw.js` behind an explicit user toggle inside `AccountSettingsPanel` / `NotificationsCenterView`.

---

## Staging Verification Checklist
- Verify HTTP headers on staging (`GET /manifest.webmanifest`, `GET /sw.js` with `Service-Worker-Allowed: /` and `Cache-Control: no-cache, no-store, must-revalidate`, `GET /offline.html`).
- Confirm Lighthouse PWA installability passes in Chrome DevTools Application panel.
- Verify offline navigation shows `/offline.html` while `caches` contains **zero** `/api/*`, `/auth/*`, `/storage/*`, or signed URL responses.
- Verify signing out clears private client caches cleanly.
- Verify mobile & tablet viewports (`320px`, `390px`, `768px`, `1280px`) render zero horizontal overflow across landing, workspace, and photo modals.
