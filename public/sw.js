const CACHE_NAME = 'storynora-static-v3';
const APP_SHELL_ASSETS = [
  '/manifest.webmanifest',
  '/icon.svg',
  '/favicon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

function isSensitiveOrDynamicRequest(request, url) {
  if (request.headers && request.headers.has('authorization')) {
    return true;
  }
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/rest/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/storage/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname.startsWith('/invite/') ||
    url.pathname.startsWith('/share/') ||
    url.pathname.startsWith('/wedding-share/')
  ) {
    return true;
  }
  if (
    url.searchParams.has('sig') ||
    url.searchParams.has('token') ||
    url.searchParams.has('recoveryToken') ||
    url.searchParams.has('exp')
  ) {
    return true;
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_ASSETS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event?.data?.type === 'CLEAR_PRIVATE_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // NEVER cache API requests, signed media streams, private uploads, invite tokens, or auth endpoints
  if (isSensitiveOrDynamicRequest(request, url)) {
    return;
  }

  // Network-first for HTML/navigation requests so auth gates and bundles stay fresh
  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — STORYNORA</title><style>body{font-family:system-ui,sans-serif;background:#FBF5EE;color:#40312F;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;margin:0;text-align:center}.card{max-width:420px;background:#fff;border:1px solid #E5D4C6;border-radius:18px;padding:28px}</style></head><body><div class="card"><h1>You are offline</h1><p>Reconnect to the internet to load your private STORYNORA family memories.</p><button onclick="location.reload()">Try Again</button></div></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          )
      )
    );
    return;
  }

  // Cache hashed static JS/CSS bundles and non-sensitive static assets safely
  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.avif') ||
    url.pathname.endsWith('.woff2') ||
    url.pathname === '/manifest.webmanifest';

  if (!isStaticAsset) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        const cacheControl = (response.headers.get('Cache-Control') || '').toLowerCase();
        const isPrivateOrNoStore =
          cacheControl.includes('private') || cacheControl.includes('no-store');
        if (
          response &&
          response.status === 200 &&
          response.type === 'basic' &&
          !isPrivateOrNoStore
        ) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => undefined);
        }
        return response;
      });
    })
  );
});
