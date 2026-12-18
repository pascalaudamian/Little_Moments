import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-responsive-audit-'));

// Force isolated local persistence in /tmp so tests never touch production DBs
process.env.LITTLE_MOMENTS_DATA_DIR = tmpDir;
process.env.ADVENT_SUPABASE_PROJECT_REF = '';
process.env.NEXT_PUBLIC_ADVENT_SUPABASE_URL = '';
process.env.ADVENT_SUPABASE_URL = '';
process.env.SUPABASE_URL = '';
process.env.VITE_SUPABASE_URL = '';
process.env.ADVENT_SUPABASE_SERVICE_ROLE_KEY = '';
process.env.ADVENT_SUPABASE_SECRET_KEY = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.DATABASE_URL = '';
process.env.PGHOST = '';
process.env.POSTGRES_HOST = '';
process.env.ADVENT_POSTGRES_URL = '';
process.env.S3_BUCKET = '';
process.env.RAILWAY_BUCKET_NAME = '';
process.env.RAILWAY_VOLUME_MOUNT_PATH = '';

interface ViewportSpec {
  name: string;
  width: number;
  height: number;
}

const ALL_VIEWPORTS: ViewportSpec[] = [
  { name: '320x844', width: 320, height: 844 },
  { name: '360x800', width: 360, height: 800 },
  { name: '375x812', width: 375, height: 812 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '844x390-landscape', width: 844, height: 390 },
];

const CORE_AUTH_VIEWPORTS: ViewportSpec[] = [
  { name: '320x844', width: 320, height: 844 },
  { name: '375x812', width: 375, height: 812 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '844x390-landscape', width: 844, height: 390 },
];

const LANGUAGES = ['en', 'ro', 'es', 'fr'] as const;

interface AuditMetrics {
  label: string;
  vw: number;
  vh: number;
  docScrollW: number;
  docOverflowX: boolean;
  viewportOverflowEls: Array<{ el: string; left: number; right: number; vw: number }>;
  clippedTextEls: Array<{ el: string; sw: number; cw: number }>;
  overlappingInteractive: Array<{ a: string; b: string; overlapX: number; overlapY: number }>;
  smallTouchTargets: Array<{ el: string; w: number; h: number }>;
  bottomNavObstructions: Array<{ banner: string; overlapY: number }>;
}

async function resolvePlaywrightChromium(): Promise<{ launch: (opts: { headless: boolean }) => Promise<any> }> {
  const globalPwPath = '/usr/local/share/bun-global/node_modules/playwright/index.mjs';
  if (fs.existsSync(globalPwPath)) {
    const mod = (await import(/* @vite-ignore */ globalPwPath)) as {
      chromium?: { launch: (opts: { headless: boolean }) => Promise<any> };
    };
    if (mod?.chromium) return mod.chromium;
  }
  const fallbackModule = ['play', 'wright'].join('');
  const mod = (await import(/* @vite-ignore */ fallbackModule)) as {
    chromium: { launch: (opts: { headless: boolean }) => Promise<any> };
  };
  return mod.chromium;
}

async function waitForPageSettled(page: any, delayMs = 200): Promise<void> {
  await page.locator('[data-testid="home-auth-loading"]').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(delayMs);
}

async function measureResponsiveDOM(page: any, label: string): Promise<AuditMetrics> {
  return page.evaluate((auditLabel: string) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const docScrollW = document.documentElement.scrollWidth;

    const viewportOverflowEls: Array<{ el: string; left: number; right: number; vw: number }> = [];
    const clippedTextEls: Array<{ el: string; sw: number; cw: number }> = [];
    const overlappingInteractive: Array<{ a: string; b: string; overlapX: number; overlapY: number }> = [];
    const smallTouchTargets: Array<{ el: string; w: number; h: number }> = [];
    const bottomNavObstructions: Array<{ banner: string; overlapY: number }> = [];

    const rawInteractive = Array.from(
      document.querySelectorAll('button, a, input, select, textarea, [role="button"]')
    ) as HTMLElement[];

    const visibleInteractive: Array<{ el: HTMLElement; r: DOMRect; st: CSSStyleDeclaration; desc: string }> = [];

    for (const el of rawInteractive) {
      if (el.closest('.sr-only') || el.closest('[aria-hidden="true"]') || el.classList.contains('skip-link')) {
        continue;
      }
      let offscreenCvAuto = false;
      let cvAncestor = el.parentElement;
      while (cvAncestor && cvAncestor !== document.body) {
        const cvSt = getComputedStyle(cvAncestor);
        if (cvSt.contentVisibility === 'auto') {
          const cvR = cvAncestor.getBoundingClientRect();
          if (cvR.top > vh + 250 || cvR.bottom < -250) {
            offscreenCvAuto = true;
          }
          break;
        }
        cvAncestor = cvAncestor.parentElement;
      }
      if (offscreenCvAuto) continue;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity || '1') === 0) {
        continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;

      const tid = el.getAttribute('data-testid');
      const aria = el.getAttribute('aria-label');
      const txt = (el.innerText || (el as HTMLInputElement).placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      const desc = `${el.tagName.toLowerCase()}${tid ? `[${tid}]` : ''}${aria ? `(${aria.slice(0, 24)})` : ''}${txt ? ` "${txt}"` : ''}`;

      visibleInteractive.push({ el, r, st, desc });

      if (r.right > vw + 1.5 || r.left < -1.5) {
        let insideHScrollStrip = false;
        let p = el.parentElement;
        while (p && p !== document.body && p !== document.documentElement) {
          const pst = getComputedStyle(p);
          if ((pst.overflowX === 'auto' || pst.overflowX === 'scroll') && p.scrollWidth > p.clientWidth + 2) {
            insideHScrollStrip = true;
            break;
          }
          p = p.parentElement;
        }
        if (!insideHScrollStrip) {
          viewportOverflowEls.push({
            el: desc,
            left: Math.round(r.left),
            right: Math.round(r.right),
            vw,
          });
        }
      }

      // Flag buttons/links whose label text overflows horizontally with hidden overflow and no ellipsis
      if (
        (el.tagName === 'BUTTON' || el.tagName === 'A') &&
        st.overflowX === 'hidden' &&
        !st.textOverflow.includes('ellipsis') &&
        el.clientWidth > 0 &&
        el.scrollWidth > el.clientWidth + 3
      ) {
        clippedTextEls.push({
          el: desc,
          sw: el.scrollWidth,
          cw: el.clientWidth,
        });
      }

      // Mobile touch target verification (< 768px)
      if (vw < 768) {
        const isInlineProseLink =
          el.tagName === 'A' &&
          st.display === 'inline' &&
          Boolean(el.closest('p, li, td, figcaption, span'));
        const isInputAdornmentBtn = Boolean(
          el.tagName === 'BUTTON' &&
            el.closest('.relative') &&
            el.parentElement?.querySelector('input') &&
            st.position === 'absolute'
        );
        const isCheckboxOrRadio =
          el.tagName === 'INPUT' && ((el as HTMLInputElement).type === 'checkbox' || (el as HTMLInputElement).type === 'radio');
        const isDemoBadgeOrMiniPill = Boolean(el.closest('[data-testid="countdown-status-badge"]'));
        if (!isInlineProseLink && !isInputAdornmentBtn && !isCheckboxOrRadio && !isDemoBadgeOrMiniPill) {
          if (r.height < 42 || r.width < 36) {
            smallTouchTargets.push({
              el: desc,
              w: Math.round(r.width),
              h: Math.round(r.height),
            });
          }
        }
      }
    }

    // Sibling / same-plane interactive overlap check
    for (let i = 0; i < visibleInteractive.length; i++) {
      for (let j = i + 1; j < visibleInteractive.length; j++) {
        const a = visibleInteractive[i];
        const b = visibleInteractive[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;

        const aFixed = a.st.position === 'fixed' || Boolean(a.el.closest('.fixed'));
        const bFixed = b.st.position === 'fixed' || Boolean(b.el.closest('.fixed'));
        if (aFixed !== bFixed) continue;

        const aDialog = a.el.closest('[role="dialog"]');
        const bDialog = b.el.closest('[role="dialog"]');
        if (Boolean(aDialog) !== Boolean(bDialog)) continue;

        const isInputAdornmentPair =
          (a.el.tagName === 'INPUT' && b.el.tagName === 'BUTTON' && b.st.position === 'absolute' && a.el.parentElement === b.el.parentElement) ||
          (b.el.tagName === 'INPUT' && a.el.tagName === 'BUTTON' && a.st.position === 'absolute' && a.el.parentElement === b.el.parentElement);
        if (isInputAdornmentPair) continue;

        const overlapX = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const overlapY = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (overlapX > 3 && overlapY > 3) {
          overlappingInteractive.push({
            a: a.desc,
            b: b.desc,
            overlapX: Math.round(overlapX),
            overlapY: Math.round(overlapY),
          });
        }
      }
    }

    // Check that MobileBottomNav is never overlapped by cookie banner, PWA prompt, or toast stack
    const navEl = document.querySelector('[data-testid="mobile-bottom-nav"]') as HTMLElement | null;
    if (navEl && getComputedStyle(navEl).display !== 'none') {
      const navRect = navEl.getBoundingClientRect();
      if (navRect.width > 0 && navRect.height > 0) {
        const floatingSelectors = [
          '[aria-labelledby="cookie-consent-title"]',
          '[data-testid="pwa-install-banner"]',
          '[role="status"]',
          '[aria-live="polite"]',
        ];
        for (const sel of floatingSelectors) {
          const candidates = Array.from(document.querySelectorAll(sel)) as HTMLElement[];
          for (const banner of candidates) {
            if (banner.contains(navEl) || navEl.contains(banner)) continue;
            const bst = getComputedStyle(banner);
            if (bst.display === 'none' || bst.visibility === 'hidden' || parseFloat(bst.opacity || '1') === 0) continue;
            const br = banner.getBoundingClientRect();
            if (br.width < 1 || br.height < 1) continue;
            const ox = Math.min(navRect.right, br.right) - Math.max(navRect.left, br.left);
            const oy = Math.min(navRect.bottom, br.bottom) - Math.max(navRect.top, br.top);
            if (ox > 4 && oy > 2) {
              const btid = banner.getAttribute('data-testid');
              bottomNavObstructions.push({
                banner: `${banner.tagName.toLowerCase()}${btid ? `[${btid}]` : ''}`,
                overlapY: Math.round(oy),
              });
            }
          }
        }
      }
    }

    return {
      label: auditLabel,
      vw,
      vh,
      docScrollW,
      docOverflowX: docScrollW > vw + 1,
      viewportOverflowEls,
      clippedTextEls,
      overlappingInteractive,
      smallTouchTargets,
      bottomNavObstructions,
    };
  }, label);
}

function assertCleanMetrics(m: AuditMetrics, opts: { allowSmallTouchTargets?: string[] } = {}): void {
  assert.equal(
    m.docOverflowX,
    false,
    `[${m.label}] Horizontal document overflow detected: scrollWidth=${m.docScrollW} > innerWidth=${m.vw}`
  );
  assert.deepEqual(
    m.viewportOverflowEls,
    [],
    `[${m.label}] Elements extend outside viewport: ${JSON.stringify(m.viewportOverflowEls.slice(0, 5))}`
  );
  assert.deepEqual(
    m.clippedTextEls,
    [],
    `[${m.label}] Button/link text clipped: ${JSON.stringify(m.clippedTextEls.slice(0, 5))}`
  );
  assert.deepEqual(
    m.overlappingInteractive,
    [],
    `[${m.label}] Overlapping interactive controls: ${JSON.stringify(m.overlappingInteractive.slice(0, 5))}`
  );
  assert.deepEqual(
    m.bottomNavObstructions,
    [],
    `[${m.label}] Floating banner/toast overlaps MobileBottomNav: ${JSON.stringify(m.bottomNavObstructions)}`
  );
  const filteredSmall = m.smallTouchTargets.filter(
    (item) => !(opts.allowSmallTouchTargets || []).some((allowed) => item.el.includes(allowed))
  );
  assert.deepEqual(
    filteredSmall,
    [],
    `[${m.label}] Mobile touch targets smaller than 42px: ${JSON.stringify(filteredSmall.slice(0, 5))}`
  );
}

async function main(): Promise<void> {
  const { createApiApp } = await import('../server/app.ts');
  const rootApp = express();
  const apiApp = await createApiApp();
  rootApp.use(apiApp);

  const vite = await createViteServer({
    root: process.cwd(),
    cacheDir: path.join(tmpDir, 'vite-cache'),
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'spa',
  });
  rootApp.use(vite.middlewares);

  const server = http.createServer(rootApp);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind ephemeral responsive audit server');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  async function api(pathname: string, opts: { method?: string; token?: string; body?: unknown } = {}) {
    const method = opts.method || 'GET';
    const headers: Record<string, string> = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers['X-Requested-With'] = 'XMLHttpRequest';
    }
    if (opts.token) {
      headers.Authorization = `Bearer ${opts.token}`;
    }
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${baseUrl}${pathname}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    return { status: res.status, data: (await res.json().catch(() => ({}))) as Record<string, any> };
  }

  // Seed user, calendar, memory wall (+ entry), and baby experience
  const setup = await api('/api/auth/setup', {
    method: 'POST',
    body: { fullName: 'Elena Popescu', email: 'elena@family.test', password: 'Password123!' },
  });
  assert.equal(setup.status, 201);
  const token = setup.data.token as string;

  const calRes = await api('/api/calendars', {
    method: 'POST',
    token,
    body: {
      calendar_title: 'Lukas First Christmas Countdown',
      baby_name: 'Lukas',
      access_mode: 'invite',
    },
  });
  assert.equal(calRes.status, 201);

  const wallRes = await api('/api/memory-walls', {
    method: 'POST',
    token,
    body: {
      title: 'Summer Family Memories & Portraits',
      subtitle: 'Warm afternoons together',
      layout: 'masonry',
    },
  });
  assert.equal(wallRes.status, 201);
  const wallId = wallRes.data.memoryWall?.id as string;
  assert.ok(wallId);

  const entryRes = await api(`/api/memory-walls/${wallId}/entries`, {
    method: 'POST',
    token,
    body: {
      title: 'Sunday Golden Light Portrait',
      caption: 'Evening garden portrait with family',
      description: 'Captured right before dinner.',
      entry_date: '2026-08-14',
    },
  });
  assert.equal(entryRes.status, 201);

  const expRes = await api('/api/experiences', {
    method: 'POST',
    token,
    body: {
      experience_type: 'baby_first_year',
      title: 'Baby Lukas Year One Keepsake Album',
      subtitle: 'Every smile and first step',
    },
  });
  assert.equal(expRes.status, 201);
  const expId = expRes.data.experience?.id as string;
  assert.ok(expId);

  const chromium = await resolvePlaywrightChromium();
  const browser = await chromium.launch({ headless: true });

  const consoleErrors: string[] = [];

  try {
    // 1. Public Routes × All 9 Viewports (with cookie consent banner verified above fold without overlap first)
    const publicCtx = await browser.newContext({ viewport: { width: 320, height: 844 } });
    const publicPage = await publicCtx.newPage();
    publicPage.on('pageerror', (err: Error) => {
      if (!/WebSocket/i.test(err.message)) {
        consoleErrors.push(`public pageerror: ${err.message}`);
      }
    });

    await publicPage.goto(`${baseUrl}/`, { waitUntil: 'load' });
    await waitForPageSettled(publicPage, 250);
    assertCleanMetrics(await measureResponsiveDOM(publicPage, 'public-home-cookie-320x844'));

    const acceptBtn = publicPage.locator('[aria-labelledby="cookie-consent-title"] button').first();
    if (await acceptBtn.isVisible().catch(() => false)) {
      await acceptBtn.click();
      await publicPage.waitForTimeout(150);
    }

    const publicRoutes = [
      { id: 'home', path: '/' },
      { id: 'demo-advent', path: '/demo/advent-calendar' },
      { id: 'demo-wall', path: '/demo/memory-wall' },
      { id: 'login', path: '/login' },
    ];

    for (const vp of ALL_VIEWPORTS) {
      await publicPage.setViewportSize({ width: vp.width, height: vp.height });
      for (const r of publicRoutes) {
        await publicPage.goto(`${baseUrl}${r.path}`, { waitUntil: 'load' });
        await waitForPageSettled(publicPage, 150);
        assertCleanMetrics(await measureResponsiveDOM(publicPage, `public-${r.id}-${vp.name}`));
      }
    }

    // 2. Multilingual overflow & clipping checks on small mobile (320x844) in EN, RO, ES, FR
    await publicPage.setViewportSize({ width: 320, height: 844 });
    for (const lang of LANGUAGES) {
      await publicPage.evaluate((l: string) => {
        window.localStorage.setItem('lm_ui_language_v1', l);
      }, lang);
      for (const r of [
        { id: `home-${lang}`, path: '/' },
        { id: `demo-advent-${lang}`, path: '/demo/advent-calendar' },
      ]) {
        await publicPage.goto(`${baseUrl}${r.path}`, { waitUntil: 'load' });
        await waitForPageSettled(publicPage, 150);
        assertCleanMetrics(await measureResponsiveDOM(publicPage, `i18n-${r.id}-320x844`));
      }
    }
    await publicCtx.close();

    // 3. Authenticated Workspace, MobileBottomNav real-pointer clicks (NO force:true), Modals & Settings
    const authCtx = await browser.newContext({ viewport: { width: 320, height: 844 } });
    const authPage = await authCtx.newPage();
    authPage.on('pageerror', (err: Error) => {
      if (!/WebSocket/i.test(err.message)) {
        consoleErrors.push(`auth pageerror: ${err.message}`);
      }
    });

    await authPage.addInitScript(() => {
      window.localStorage.setItem('lm_ui_language_v1', 'en');
    });

    await authPage.goto(`${baseUrl}/login`, { waitUntil: 'load' });
    await waitForPageSettled(authPage, 200);

    // Log in while cookie banner may be open; dismiss banner cleanly if blocking
    const authCookieAccept = authPage.locator('[aria-labelledby="cookie-consent-title"] button').first();
    if (await authCookieAccept.isVisible().catch(() => false)) {
      await authCookieAccept.click();
      await authPage.waitForTimeout(150);
    }

    await authPage.fill('input[type="email"]', 'elena@family.test');
    await authPage.fill('input[type="password"]', 'Password123!');
    await authPage.click('button[type="submit"]');
    await authPage.waitForSelector('[data-testid="mobile-bottom-nav"]', { timeout: 15000 });
    await waitForPageSettled(authPage, 250);

    // Verify cookie banner + MobileBottomNav NEVER overlap when both are mounted simultaneously on mobile
    await authPage.evaluate(() => {
      window.localStorage.removeItem('little_moments_privacy_consent_v1');
    });
    await authPage.reload({ waitUntil: 'load' });
    await authPage.waitForSelector('[data-testid="mobile-bottom-nav"]', { timeout: 15000 });
    await waitForPageSettled(authPage, 250);
    assertCleanMetrics(await measureResponsiveDOM(authPage, 'auth-home-with-cookie-banner-320x844'));

    // Dismiss cookie banner before real navigation taps
    const bannerBtn2 = authPage.locator('[aria-labelledby="cookie-consent-title"] button').first();
    if (await bannerBtn2.isVisible().catch(() => false)) {
      await bannerBtn2.click();
      await authPage.waitForTimeout(150);
    }

    // Core mobile & tablet & desktop viewports for authenticated studio
    for (const vp of CORE_AUTH_VIEWPORTS) {
      await authPage.setViewportSize({ width: vp.width, height: vp.height });
      await authPage.goto(`${baseUrl}/`, { waitUntil: 'load' });
      await waitForPageSettled(authPage, 200);
      assertCleanMetrics(await measureResponsiveDOM(authPage, `auth-home-${vp.name}`));

      if (vp.width < 1024) {
        // Real pointer clicks without force:true verify nothing covers MobileBottomNav
        await authPage.locator('[data-testid="bottom-nav-memories"]').click();
        await waitForPageSettled(authPage, 150);
        assertCleanMetrics(await measureResponsiveDOM(authPage, `auth-memories-hub-${vp.name}`));

        await authPage.locator('[data-testid="bottom-nav-family"]').click();
        await waitForPageSettled(authPage, 150);
        assertCleanMetrics(await measureResponsiveDOM(authPage, `auth-family-hub-${vp.name}`));

        await authPage.locator('[data-testid="bottom-nav-more"]').click();
        await waitForPageSettled(authPage, 150);
        assertCleanMetrics(await measureResponsiveDOM(authPage, `auth-more-hub-${vp.name}`));

        await authPage.locator('[data-testid="bottom-nav-home"]').click();
        await waitForPageSettled(authPage, 150);
      }

      // Authenticated routes: MemoryWallViewer, ExperienceWorkspace, Global Settings
      await authPage.goto(`${baseUrl}/memory-wall/${encodeURIComponent(wallId)}`, { waitUntil: 'load' });
      await waitForPageSettled(authPage, 250);
      assertCleanMetrics(await measureResponsiveDOM(authPage, `auth-wall-viewer-${vp.name}`));

      await authPage.goto(`${baseUrl}/experience/${encodeURIComponent(expId)}`, { waitUntil: 'load' });
      await waitForPageSettled(authPage, 250);
      assertCleanMetrics(await measureResponsiveDOM(authPage, `auth-experience-workspace-${vp.name}`));

      await authPage.goto(`${baseUrl}/admin/settings`, { waitUntil: 'load' });
      await waitForPageSettled(authPage, 250);
      assertCleanMetrics(await measureResponsiveDOM(authPage, `auth-admin-settings-${vp.name}`));
    }

    // Check Create sheet + QuickMemoryCaptureModal + ExperienceSelectorModal on 320x844
    await authPage.setViewportSize({ width: 320, height: 844 });
    await authPage.goto(`${baseUrl}/`, { waitUntil: 'load' });
    await authPage.waitForSelector('[data-testid="mobile-bottom-nav"]', { timeout: 15000 });
    await waitForPageSettled(authPage, 200);

    await authPage.locator('[data-testid="bottom-nav-create"]').click();
    await waitForPageSettled(authPage, 200);
    assertCleanMetrics(await measureResponsiveDOM(authPage, 'auth-create-sheet-320x844'));

    // Open Quick Memory Capture Modal from the first option in the sheet
    await authPage.locator('[role="dialog"] button').nth(1).click();
    await authPage.waitForSelector('[data-testid="quick-capture-modal"]', { timeout: 10000 });
    await waitForPageSettled(authPage, 200);
    assertCleanMetrics(await measureResponsiveDOM(authPage, 'auth-quick-capture-modal-320x844'));
    await authPage.keyboard.press('Escape');
    await waitForPageSettled(authPage, 150);

    // Open ExperienceSelectorModal from Create sheet's last action button
    await authPage.locator('[data-testid="bottom-nav-create"]').click();
    await waitForPageSettled(authPage, 200);
    await authPage.locator('[role="dialog"] button').last().click();
    await authPage.locator('[aria-label="Close selector"]').waitFor({ state: 'visible', timeout: 10000 });
    await waitForPageSettled(authPage, 200);
    assertCleanMetrics(await measureResponsiveDOM(authPage, 'auth-experience-selector-modal-320x844'));
    await authPage.keyboard.press('Escape');
    await waitForPageSettled(authPage, 150);

    // Check Romanian (longest mobile labels) on Authenticated Home + Bottom Nav
    await authPage.evaluate(() => {
      window.localStorage.setItem('lm_ui_language_v1', 'ro');
    });
    await authPage.reload({ waitUntil: 'load' });
    await authPage.waitForSelector('[data-testid="mobile-bottom-nav"]', { timeout: 15000 });
    await waitForPageSettled(authPage, 200);
    assertCleanMetrics(await measureResponsiveDOM(authPage, 'auth-home-ro-320x844'));

    await authCtx.close();
    assert.deepEqual(consoleErrors, [], `Unexpected runtime page errors: ${consoleErrors.join('; ')}`);

    console.log(
      'Responsive DOM layout & mobile alignment audit passed across all 9 viewports, EN/RO/ES/FR locales, public demos, and authenticated studio flows.'
    );
  } finally {
    await browser.close();
    await vite.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Responsive layout audit failed:', err);
  process.exit(1);
});
