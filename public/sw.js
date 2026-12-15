const CACHE_NAME = 'storynora-static-v4';

const APP_SHELL_ASSETS = [
  '/offline.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/favicon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-192x192.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

const APP_SHELL_SET = new Set(APP_SHELL_ASSETS);

const SENSITIVE_PATH_PREFIXES = [
  '/api/',
  '/rest/',
  '/auth/',
  '/storage/',
  '/uploads/',
  '/invite/',
  '/share/',
  '/wedding-share/',
  '/workspace',
  '/admin',
];

const SENSITIVE_QUERY_KEYS = new Set([
  'sig',
  'signature',
  'token',
  'recoverytoken',
  'exp',
  'expires',
  'x-amz-signature',
  'x-amz-credential',
  'x-amz-security-token',
]);

function hasSensitiveHeaders(request) {
  if (!request || !request.headers) return false;
  return request.headers.has('authorization') || request.headers.has('x-family-token');
}

function hasSensitiveQueryParams(url) {
  for (const key of url.searchParams.keys()) {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
      return true;
    }
  }
  return false;
}

function isSensitiveOrDynamicRequest(request, url) {
  if (hasSensitiveHeaders(request)) {
    return true;
  }
  if (hasSensitiveQueryParams(url)) {
    return true;
  }
  if (url.pathname.startsWith('/api/')) {
    return true;
  }
  // Native app download and Android verification files: never cached by the service worker.
  if (
    url.pathname.startsWith('/downloads/') ||
    url.pathname.startsWith('/.well-known/') ||
    url.pathname.toLowerCase().endsWith('.apk')
  ) {
    return true;
  }
  const pathname = url.pathname.toLowerCase();
  return SENSITIVE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isSafeStaticBundleOrShell(url) {
  if (APP_SHELL_SET.has(url.pathname)) {
    return true;
  }
  if (url.pathname.startsWith('/assets/')) {
    return /\.(?:m?js|css|woff2?|png|svg|jpe?g|webp|avif|json)$/i.test(url.pathname);
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => undefined)
  );
  // Intentional: do NOT call self.skipWaiting() automatically on install.
  // Controlled updates wait until the user confirms via SKIP_WAITING.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const type = event && event.data && event.data.type;
  if (type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (type === 'CLEAR_PRIVATE_CACHES') {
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

  const isNavigation =
    request.mode === 'navigate' ||
    (request.headers && (request.headers.get('accept') || '').includes('text/html'));

  // Network-first for HTML page navigations; never cache HTML responses.
  // Offline fallback uses branded /offline.html without exposing private data.
  if (isNavigation) {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const offlinePage = await cache.match('/offline.html');
        if (offlinePage) {
          return offlinePage;
        }
        return new Response(
          '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>STORYNORA — Offline</title></head><body style="font-family:system-ui,sans-serif;background:#FBF5EE;color:#40312F;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;margin:0;text-align:center"><div><h1>You are offline</h1><p>Reconnect to the internet to open STORYNORA.</p></div></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      })
    );
    return;
  }

  // NEVER cache API requests, signed media streams, private uploads, invite tokens, or auth endpoints
  if (isSensitiveOrDynamicRequest(request, url)) {
    return;
  }

  // Cache ONLY versioned hashed /assets/* bundles and explicit public shell icons/manifest
  if (!isSafeStaticBundleOrShell(url)) {
    return;
  }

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
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, clone))
            .catch(() => undefined);
        }
        return response;
      });
    })
  );
});
