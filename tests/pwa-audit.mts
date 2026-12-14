import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import sharp from 'sharp';
import { getPwaStrings, PWA_TRANSLATIONS } from '../src/lib/pwaI18n.ts';
import { getWebPushCapability } from '../src/lib/pwaPush.ts';

const ROOT = process.cwd();

async function verifyManifestAndIcons(): Promise<void> {
  const manifestPath = path.join(ROOT, 'public', 'manifest.webmanifest');
  assert.ok(fs.existsSync(manifestPath), 'manifest.webmanifest must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.name, 'STORYNORA');
  assert.equal(manifest.short_name, 'STORYNORA');
  assert.ok(
    String(manifest.description || '').includes('Your Family. Your Stories. Forever.'),
    'Manifest description must include STORYNORA tagline'
  );
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'any');
  assert.equal(manifest.theme_color, '#7D243B');
  assert.equal(manifest.background_color, '#FBF5EE');

  const expectedIcons = [
    { src: '/pwa-192x192.png', sizes: '192x192', purpose: 'any', width: 192, height: 192 },
    { src: '/pwa-512x512.png', sizes: '512x512', purpose: 'any', width: 512, height: 512 },
    { src: '/pwa-maskable-192x192.png', sizes: '192x192', purpose: 'maskable', width: 192, height: 192 },
    { src: '/pwa-maskable-512x512.png', sizes: '512x512', purpose: 'maskable', width: 512, height: 512 },
  ];

  for (const spec of expectedIcons) {
    const found = (manifest.icons || []).find(
      (i: { src: string; sizes: string; purpose?: string }) =>
        i.src === spec.src && i.sizes === spec.sizes && i.purpose === spec.purpose
    );
    assert.ok(found, `Manifest must declare icon ${spec.src} (${spec.sizes}, ${spec.purpose})`);

    const filePath = path.join(ROOT, 'public', spec.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Icon binary ${spec.src} must exist`);
    const meta = await sharp(filePath).metadata();
    assert.equal(meta.format, 'png', `${spec.src} must be PNG`);
    assert.equal(meta.width, spec.width, `${spec.src} width must be ${spec.width}`);
    assert.equal(meta.height, spec.height, `${spec.src} height must be ${spec.height}`);
  }

  const appleTouchPath = path.join(ROOT, 'public', 'apple-touch-icon.png');
  assert.ok(fs.existsSync(appleTouchPath), 'apple-touch-icon.png must exist');
  const appleMeta = await sharp(appleTouchPath).metadata();
  assert.equal(appleMeta.format, 'png');
  assert.equal(appleMeta.width, 180);
  assert.equal(appleMeta.height, 180);
  assert.equal(appleMeta.hasAlpha, false, 'apple-touch-icon.png must be opaque for iOS');

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('viewport-fit=cover'), 'index.html viewport must include viewport-fit=cover');
  assert.ok(indexHtml.includes('<link rel="manifest" href="/manifest.webmanifest" />'));
  assert.ok(indexHtml.includes('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />'));
  assert.ok(indexHtml.includes('content="STORYNORA"'), 'apple-mobile-web-app-title must be STORYNORA');
  assert.ok(indexHtml.includes('name="theme-color" content="#7D243B"'));
}

function verifyOfflinePageAndServerHeaders(): void {
  const offlinePath = path.join(ROOT, 'public', 'offline.html');
  assert.ok(fs.existsSync(offlinePath), 'public/offline.html must exist');
  const offlineHtml = fs.readFileSync(offlinePath, 'utf8');
  assert.ok(offlineHtml.includes('STORYNORA'));
  assert.ok(offlineHtml.includes('lm_ui_language_v1'), 'offline.html must honor selected language');
  assert.ok(offlineHtml.includes('ro:') && offlineHtml.includes('es:') && offlineHtml.includes('fr:'));
  assert.ok(offlineHtml.includes('<svg'), 'offline.html must include inline SVG brand emblem');

  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes("'/manifest.webmanifest'"));
  assert.ok(serverSrc.includes('application/manifest+json'));
  assert.ok(serverSrc.includes("'/sw.js'"));
  assert.ok(serverSrc.includes("'Service-Worker-Allowed', '/'"));
  assert.ok(serverSrc.includes("'/offline.html'"));
}

async function verifyServiceWorkerSecurityAndLifecycle(): Promise<void> {
  const swPath = path.join(ROOT, 'public', 'sw.js');
  const swSource = fs.readFileSync(swPath, 'utf8');

  assert.ok(!swSource.includes('pushManager') && !swSource.includes('VAPID'), 'No incomplete push VAPID secrets in sw.js');

  const listeners: Record<string, Array<(evt: any) => void>> = {};
  const cacheStore = new Map<string, Map<string, any>>();
  const ensureCache = (name: string) => {
    if (!cacheStore.has(name)) cacheStore.set(name, new Map());
    const map = cacheStore.get(name)!;
    return {
      async addAll(urls: string[]) {
        for (const u of urls) {
          map.set(u, { url: u, status: 200, body: `cached:${u}` });
        }
      },
      async put(req: any, res: any) {
        const key = typeof req === 'string' ? req : req.url;
        map.set(key, res);
      },
      async match(req: any) {
        const key = typeof req === 'string' ? req : req.url;
        return map.get(key) || map.get(new URL(key, 'https://storynora.test').pathname) || undefined;
      },
    };
  };

  let skipWaitingCalls = 0;
  let claimsCalls = 0;
  const networkRequests: string[] = [];
  let offlineNetwork = false;

  const sandbox: any = {
    URL,
    Headers,
    Response: class MockResponse {
      status: number;
      type: string;
      headers: Headers;
      body: string;
      constructor(body = '', init: { status?: number; type?: string; headers?: Record<string, string> } = {}) {
        this.body = body;
        this.status = init.status ?? 200;
        this.type = init.type ?? 'basic';
        this.headers = new Headers(init.headers || {});
      }
      clone() {
        return new sandbox.Response(this.body, {
          status: this.status,
          type: this.type,
          headers: Object.fromEntries(this.headers.entries()),
        });
      }
    },
    caches: {
      async open(name: string) {
        return ensureCache(name);
      },
      async keys() {
        return Array.from(cacheStore.keys());
      },
      async delete(name: string) {
        return cacheStore.delete(name);
      },
      async match(req: any) {
        for (const key of cacheStore.keys()) {
          const hit = await ensureCache(key).match(req);
          if (hit) return hit;
        }
        return undefined;
      },
    },
    fetch: async (req: any) => {
      const url = typeof req === 'string' ? req : req.url;
      networkRequests.push(url);
      if (offlineNetwork) {
        throw new Error('Offline');
      }
      if (url.includes('/private-response')) {
        return new sandbox.Response('secret', {
          status: 200,
          headers: { 'Cache-Control': 'private, no-store' },
        });
      }
      return new sandbox.Response(`net:${url}`, {
        status: 200,
        headers: { 'Cache-Control': 'public, max-age=31536000' },
      });
    },
    self: null as any,
  };
  sandbox.self = {
    location: { origin: 'https://storynora.test' },
    addEventListener(type: string, cb: (evt: any) => void) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(cb);
    },
    skipWaiting() {
      skipWaitingCalls++;
    },
    clients: {
      claim() {
        claimsCalls++;
        return Promise.resolve();
      },
    },
  };

  vm.runInNewContext(swSource, sandbox);

  // 1. Install precaches app shell WITHOUT eager skipWaiting
  const installPromises: Promise<unknown>[] = [];
  for (const cb of listeners.install || []) {
    cb({ waitUntil: (p: Promise<unknown>) => installPromises.push(p) });
  }
  await Promise.all(installPromises);
  assert.equal(skipWaitingCalls, 0, 'sw.js must NOT call skipWaiting() automatically during install');

  // 2. Explicit SKIP_WAITING triggers skipWaiting()
  for (const cb of listeners.message || []) {
    cb({ data: { type: 'SKIP_WAITING' }, waitUntil: () => {} });
  }
  assert.equal(skipWaitingCalls, 1, 'SKIP_WAITING message must trigger self.skipWaiting()');

  // 3. Activate clears stale cache versions and keeps current cache
  cacheStore.set('storynora-static-v1', new Map([['old', 'x']]));
  const activatePromises: Promise<unknown>[] = [];
  for (const cb of listeners.activate || []) {
    cb({ waitUntil: (p: Promise<unknown>) => activatePromises.push(p) });
  }
  await Promise.all(activatePromises);
  assert.equal(cacheStore.has('storynora-static-v1'), false);
  assert.ok(claimsCalls >= 1);

  const runFetch = async (
    url: string,
    opts: { method?: string; mode?: string; headers?: Record<string, string> } = {}
  ): Promise<any> => {
    let respondedWith: Promise<any> | null = null;
    const req = {
      url,
      method: opts.method || 'GET',
      mode: opts.mode || 'cors',
      headers: new Headers(opts.headers || {}),
    };
    for (const cb of listeners.fetch || []) {
      cb({
        request: req,
        respondWith(p: Promise<any>) {
          respondedWith = p;
        },
      });
    }
    return respondedWith !== null ? await respondedWith : null;
  };

  // 4. Sensitive & dynamic endpoints MUST bypass cache completely (respondWith === null)
  const bypassedUrls = [
    'https://storynora.test/api/workspace/overview',
    'https://storynora.test/auth/session',
    'https://storynora.test/storage/private-photo.jpg',
    'https://storynora.test/uploads/memory-1.webp',
    'https://storynora.test/invite/abc123',
    'https://storynora.test/share/token123',
    'https://storynora.test/wedding-share/token123',
    'https://storynora.test/workspace/calendars',
    'https://storynora.test/admin/users',
    'https://storynora.test/assets/photo.webp?sig=abc',
    'https://storynora.test/assets/photo.webp?token=xyz',
    'https://storynora.test/assets/photo.webp?X-Amz-Signature=123',
    'https://r2-external.example.com/bucket/photo.webp',
  ];
  for (const url of bypassedUrls) {
    const res = await runFetch(url);
    assert.equal(res, null, `Expected SW to never intercept/cache sensitive request: ${url}`);
  }

  // Authorization or X-Family-Token header must bypass SW cache
  const authRes = await runFetch('https://storynora.test/assets/index-Abc12345.js', {
    headers: { Authorization: 'Bearer secret-token' },
  });
  assert.equal(authRes, null, 'Requests with Authorization header must bypass SW cache');

  // 5. Private Cache-Control response on /assets/ must NOT be cached
  await runFetch('https://storynora.test/assets/private-response.js');
  const activeCacheMap = cacheStore.get('storynora-static-v4')!;
  assert.equal(
    activeCacheMap.has('https://storynora.test/assets/private-response.js'),
    false,
    'Responses with Cache-Control: private, no-store must never enter SW cache'
  );

  // 6. Safe hashed /assets/* bundle IS cached
  await runFetch('https://storynora.test/assets/index-A1b2C3d4.js');
  assert.ok(
    activeCacheMap.has('https://storynora.test/assets/index-A1b2C3d4.js'),
    'Safe public hashed /assets/* bundle must be cached'
  );

  // 7. Navigation while offline serves /offline.html and never caches private route HTML
  offlineNetwork = true;
  const offlineNavRes = await runFetch('https://storynora.test/workspace', { mode: 'navigate' });
  assert.ok(offlineNavRes, 'Offline navigation must return offline fallback response');
  assert.equal(offlineNavRes.url, '/offline.html');
  assert.equal(
    activeCacheMap.has('https://storynora.test/workspace'),
    false,
    'Navigation HTML for /workspace must never be cached'
  );

  // 8. CLEAR_PRIVATE_CACHES cleans any auxiliary caches
  cacheStore.set('custom-temp-cache', new Map([['k', 'v']]));
  const clearPromises: Promise<unknown>[] = [];
  for (const cb of listeners.message || []) {
    cb({
      data: { type: 'CLEAR_PRIVATE_CACHES' },
      waitUntil: (p: Promise<unknown>) => clearPromises.push(p),
    });
  }
  await Promise.all(clearPromises);
  assert.equal(cacheStore.has('custom-temp-cache'), false);
}

function verifyMultilingualAndUploadSafety(): void {
  const langs = ['en', 'ro', 'es', 'fr'] as const;
  for (const lang of langs) {
    const strings = getPwaStrings(lang);
    assert.ok(strings.navButton.trim().length > 0);
    assert.ok(strings.heroButton.trim().length > 0);
    assert.ok(strings.workspaceBannerTitle.trim().length > 0);
    assert.ok(strings.workspaceBannerSubtitle.trim().length > 0);
    assert.ok(strings.workspaceBannerAction.trim().length > 0);
    assert.ok(strings.iosSteps.length === 4, `${lang} iOS guide must have 4 steps`);
    assert.ok(strings.iosChromeNote.trim().length > 0);
    assert.ok(strings.desktopChromeEdge.trim().length > 0);
    assert.ok(strings.updateAction.trim().length > 0);
    assert.ok(strings.offlineBanner.trim().length > 0);
    assert.ok(strings.offlineUploadError.trim().length > 0);
  }
  assert.deepEqual(Object.keys(PWA_TRANSLATIONS).sort(), ['en', 'es', 'fr', 'ro']);

  // Verify push readiness helper is read-only & unconfigured without server VAPID
  const pushCap = getWebPushCapability();
  assert.equal(pushCap.configuredServerEndpoint, false);

  // Verify offline upload guard is wired across api.ts & PhotoUploader.tsx
  const apiSrc = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'api.ts'), 'utf8');
  assert.ok(apiSrc.includes('assertOnlineBeforeUpload'), 'api.ts must define assertOnlineBeforeUpload');
  const uploadCalls = (apiSrc.match(/assertOnlineBeforeUpload\(\)/g) || []).length;
  assert.ok(uploadCalls >= 8, `Expected >= 8 upload pre-checks in api.ts, found ${uploadCalls}`);

  // Verify platform detection logic from PWAContext.tsx
  const contextSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'PWAContext.tsx'), 'utf8');
  assert.ok(contextSrc.includes('detectPlatformInfo'));
  assert.ok(contextSrc.includes('CriOS|FxiOS|EdgiOS|OPiOS'));
  assert.ok(contextSrc.includes('beforeinstallprompt'));
  assert.ok(contextSrc.includes('appinstalled'));
  assert.ok(contextSrc.includes('sn_pwa_ws_banner_dismissed_v1'));

  // Verify UI mount points & safe CSS rules
  const headerSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'Header.tsx'), 'utf8');
  assert.ok(headerSrc.includes('<PWAInstallButton variant="nav"'));
  assert.ok(headerSrc.includes('variant="drawer"'));
  const heroSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'landing', 'LandingHeroSection.tsx'),
    'utf8'
  );
  assert.ok(heroSrc.includes('<PWAInstallButton variant="hero"'));
  const wsSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'workspace', 'WorkspaceOverview.tsx'),
    'utf8'
  );
  assert.ok(wsSrc.includes('<PWAInstallButton variant="workspace-header"'));
  assert.ok(wsSrc.includes('<PWAInstallButton variant="workspace-banner"'));
  const cssSrc = fs.readFileSync(path.join(ROOT, 'src', 'index.css'), 'utf8');
  assert.ok(cssSrc.includes('env(safe-area-inset-top)'));
  assert.ok(cssSrc.includes('env(safe-area-inset-bottom)'));
  assert.ok(cssSrc.includes('100dvh'));
}

function verifyMobileWorkspaceHeaderAndCompactLanguage(): void {
  const langSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'LanguageDropdown.tsx'), 'utf8');
  assert.ok(
    langSrc.includes('compactOnMobile'),
    'LanguageDropdown must support compactOnMobile prop'
  );
  assert.ok(
    langSrc.includes('currentOption.code.toUpperCase()') && langSrc.includes('sm:hidden'),
    'LanguageDropdown compactOnMobile must display compact uppercase code (EN/RO/ES/FR) below sm'
  );
  assert.ok(
    langSrc.includes('opt.nativeLabel') && langSrc.includes('sm:static') && langSrc.includes('sm:opacity-100'),
    'LanguageDropdown must preserve full native language names on sm+ and accessible <option> labels'
  );
  assert.ok(
    langSrc.includes("aria-label={t('a11y.languageLabel')}"),
    'LanguageDropdown must preserve accessible aria-label'
  );

  const appSrc = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8');
  const headerMarker = '{/* Mobile Workspace Header */}';
  const mainMarker = '<main id="main-content"';
  const startIdx = appSrc.indexOf(headerMarker);
  const endIdx = appSrc.indexOf(mainMarker, startIdx);
  assert.ok(startIdx !== -1 && endIdx > startIdx, 'Mobile Workspace Header block must exist in App.tsx');

  const mobileHeaderBlock = appSrc.slice(startIdx, endIdx);
  assert.ok(
    !mobileHeaderBlock.includes('overflow-x-hidden'),
    'Mobile workspace header must not hide layout overflow via overflow-x-hidden'
  );
  assert.ok(
    !mobileHeaderBlock.includes('compactOnMobile\n') &&
      !/<PWAInstallButton[^>]*compactOnMobile/.test(mobileHeaderBlock),
    'Redundant icon-only PWAInstallButton compactOnMobile must be removed from mobile workspace bar'
  );
  assert.ok(
    mobileHeaderBlock.includes('hidden sm:flex') && mobileHeaderBlock.includes('<PWAInstallButton variant="workspace-header"'),
    'PWAInstallButton in mobile/tablet header bar must stay hidden below sm'
  );
  assert.ok(
    mobileHeaderBlock.includes('flex-wrap') && mobileHeaderBlock.includes('min-[360px]:'),
    'Mobile workspace header must use responsive flex wrapping / 360px breakpoint rules'
  );
  assert.ok(
    mobileHeaderBlock.includes('workspace-mobile-toolbar-toggle') &&
      mobileHeaderBlock.includes('workspace-mobile-toolbar-drawer') &&
      mobileHeaderBlock.includes('aria-expanded={mobileToolbarOpen}'),
    'Mobile workspace header must provide an accessible collapsible toolbar drawer below 360px'
  );
  assert.ok(
    mobileHeaderBlock.includes('flex-1') && mobileHeaderBlock.includes('truncate'),
    'Mobile workspace header title must use flex-1 truncate so it remains readable'
  );
  assert.ok(
    mobileHeaderBlock.includes('aria-label="Open workspace navigation"') &&
      mobileHeaderBlock.includes('<LanguageDropdown id="workspace-mobile-language-select" compactOnMobile />') &&
      mobileHeaderBlock.includes('<AccessibilityTrigger compact />') &&
      mobileHeaderBlock.includes('Share') &&
      mobileHeaderBlock.includes('Workspace'),
    'Mobile workspace header must preserve menu, language selector, accessibility controls, and Share/Workspace action'
  );
}

async function main(): Promise<void> {
  await verifyManifestAndIcons();
  verifyOfflinePageAndServerHeaders();
  await verifyServiceWorkerSecurityAndLifecycle();
  verifyMultilingualAndUploadSafety();
  verifyMobileWorkspaceHeaderAndCompactLanguage();
  console.log('PWA audit checks passed (manifest, 5 PNG icons, SW security/lifecycle, offline page, EN/RO/ES/FR copy, upload safety, mount points, mobile workspace header).');
}

main().catch((err) => {
  console.error('PWA audit failed:', err);
  process.exit(1);
});
