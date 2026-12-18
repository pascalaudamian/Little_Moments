import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { getMobileCopy } from '../src/lib/mobileI18n.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-batch-reorder-audit-'));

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

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

function makePngBuffer(): Buffer {
  return Buffer.from(TINY_PNG_BASE64, 'base64');
}

function assertRecursiveStringParity(
  reference: Record<string, unknown>,
  target: Record<string, unknown>,
  lang: string,
  prefix = ''
): void {
  const refKeys = Object.keys(reference).sort();
  const targetKeys = Object.keys(target).sort();
  assert.deepEqual(
    targetKeys,
    refKeys,
    `Key mismatch in mobileI18n (${lang}) at "${prefix || 'root'}"`
  );
  for (const key of refKeys) {
    const nextPath = prefix ? `${prefix}.${key}` : key;
    const refVal = reference[key];
    const targetVal = target[key];
    if (typeof refVal === 'string') {
      assert.equal(typeof targetVal, 'string', `Expected string at ${lang}.${nextPath}`);
      assert.ok((targetVal as string).trim().length > 0, `Empty translation at ${lang}.${nextPath}`);
    } else if (refVal && typeof refVal === 'object' && !Array.isArray(refVal)) {
      assert.ok(
        targetVal && typeof targetVal === 'object' && !Array.isArray(targetVal),
        `Expected nested object at ${lang}.${nextPath}`
      );
      assertRecursiveStringParity(
        refVal as Record<string, unknown>,
        targetVal as Record<string, unknown>,
        lang,
        nextPath
      );
    }
  }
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

function verifyI18nBatchAndReorderCopy(): void {
  const enRoot = getMobileCopy('en');
  for (const key of [
    'addMorePhotosBtn',
    'photosQueuedCount',
    'batchModeLabel',
    'batchModeGrouped',
    'batchModeGroupedHint',
    'batchModeSeparate',
    'batchModeSeparateHint',
    'reorderHint',
    'coverBadge',
    'moveEarlier',
    'moveLater',
    'uploadingItemProgress',
    'partialBatchError',
  ] as const) {
    assert.ok(enRoot.capture[key]?.trim().length > 0, `Missing en.capture.${key}`);
  }
  for (const key of [
    'sortNewest',
    'sortOldest',
    'sortCustom',
    'arrangeOrder',
    'doneArranging',
    'savingOrder',
    'orderSaved',
    'moveUp',
    'moveDown',
    'dragToReorderHint',
  ] as const) {
    assert.ok(enRoot.viewer[key]?.trim().length > 0, `Missing en.viewer.${key}`);
  }
  for (const lang of ['ro', 'es', 'fr'] as const) {
    assertRecursiveStringParity(
      enRoot as unknown as Record<string, unknown>,
      getMobileCopy(lang) as unknown as Record<string, unknown>,
      lang
    );
  }
}

async function waitSettled(page: any, ms = 220): Promise<void> {
  await page.locator('[data-testid="home-auth-loading"]').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(ms);
}

async function assertNoMobileOverflowAndTouchTargets(page: any, scopeSelector: string, label: string): Promise<void> {
  const metrics = await page.evaluate((sel: string) => {
    const vw = window.innerWidth;
    const docScrollW = document.documentElement.scrollWidth;
    const root = (sel ? document.querySelector(sel) : document.body) || document.body;
    const buttons = Array.from(root.querySelectorAll('button')) as HTMLElement[];
    const small: Array<{ desc: string; w: number; h: number }> = [];
    const clipped: Array<{ desc: string; left: number; right: number }> = [];
    for (const btn of buttons) {
      const st = getComputedStyle(btn);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      const r = btn.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const tid = btn.getAttribute('data-testid') || btn.getAttribute('aria-label') || btn.innerText.trim().slice(0, 30);
      if (vw < 768 && (r.height < 42 || r.width < 36)) {
        small.push({ desc: tid, w: Math.round(r.width), h: Math.round(r.height) });
      }
      if (r.right > vw + 1.5 || r.left < -1.5) {
        clipped.push({ desc: tid, left: Math.round(r.left), right: Math.round(r.right) });
      }
    }
    return { vw, docScrollW, overflowX: docScrollW > vw + 1, small, clipped };
  }, scopeSelector);

  assert.equal(
    metrics.overflowX,
    false,
    `[${label}] Horizontal overflow: scrollWidth=${metrics.docScrollW} > innerWidth=${metrics.vw}`
  );
  assert.deepEqual(metrics.clipped, [], `[${label}] Clipped buttons outside viewport: ${JSON.stringify(metrics.clipped)}`);
  assert.deepEqual(metrics.small, [], `[${label}] Touch targets under 42px on mobile: ${JSON.stringify(metrics.small)}`);
}

async function main(): Promise<void> {
  verifyI18nBatchAndReorderCopy();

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
    throw new Error('Failed to bind audit server');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  async function api<T = Record<string, any>>(
    pathname: string,
    opts: { method?: string; token?: string; body?: unknown; formData?: FormData } = {}
  ): Promise<{ status: number; data: T }> {
    const method = opts.method || 'GET';
    const headers: Record<string, string> = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers['X-Requested-With'] = 'XMLHttpRequest';
    }
    if (opts.token) {
      headers.Authorization = `Bearer ${opts.token}`;
    }
    let bodyPayload: string | FormData | undefined;
    if (opts.formData) {
      bodyPayload = opts.formData;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      bodyPayload = JSON.stringify(opts.body);
    }
    const res = await fetch(`${baseUrl}${pathname}`, { method, headers, body: bodyPayload });
    const data = (await res.json().catch(() => ({}))) as T;
    return { status: res.status, data };
  }

  const chromium = await resolvePlaywrightChromium();
  const browser = await chromium.launch({ headless: true });

  try {
    // 1. Seed Admin Owner, Editor, Viewer, Outsider
    const adminSetup = await api<{ token: string }>('/api/auth/setup', {
      method: 'POST',
      body: { fullName: 'Batch Admin', email: 'admin@batch.test', password: 'Password123!' },
    });
    assert.equal(adminSetup.status, 201);

    const ownerSignup = await api<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: { fullName: 'Owner Family', email: 'owner@batch.test', password: 'Password123!', acceptedTerms: true },
    });
    assert.equal(ownerSignup.status, 201);
    const ownerToken = ownerSignup.data.token;

    const editorSignup = await api<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: { fullName: 'Editor Aunt', email: 'editor@batch.test', password: 'Password123!', acceptedTerms: true },
    });
    assert.equal(editorSignup.status, 201);
    const editorToken = editorSignup.data.token;

    const viewerSignup = await api<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: { fullName: 'Viewer Cousin', email: 'viewer@batch.test', password: 'Password123!', acceptedTerms: true },
    });
    assert.equal(viewerSignup.status, 201);
    const viewerToken = viewerSignup.data.token;

    const outsiderSignup = await api<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: { fullName: 'Outsider User', email: 'outsider@batch.test', password: 'Password123!', acceptedTerms: true },
    });
    assert.equal(outsiderSignup.status, 201);
    const outsiderToken = outsiderSignup.data.token;

    // 2. Owner creates a Memory Wall + invites Editor & Viewer
    const wallRes = await api<{ memoryWall: { id: string } }>('/api/memory-walls', {
      method: 'POST',
      token: ownerToken,
      body: { title: 'Batch Story Wall', subtitle: 'Testing multi-photo batch & order', layout: 'grid' },
    });
    assert.equal(wallRes.status, 201);
    const wallId = wallRes.data.memoryWall.id;

    const edInvRes = await api<{ rawToken: string }>('/api/admin/invitations', {
      method: 'POST',
      token: ownerToken,
      body: {
        invited_name: 'Editor Aunt',
        invited_role: 'editor',
        resource_type: 'memory_wall',
        memoryWallId: wallId,
      },
    });
    assert.equal(edInvRes.status, 201);
    const edAccept = await api(`/api/invite/${encodeURIComponent(edInvRes.data.rawToken)}/accept`, {
      method: 'POST',
      token: editorToken,
      body: {},
    });
    assert.equal(edAccept.status, 200);

    const vwInvRes = await api<{ rawToken: string }>('/api/admin/invitations', {
      method: 'POST',
      token: ownerToken,
      body: {
        invited_name: 'Viewer Cousin',
        invited_role: 'viewer',
        resource_type: 'memory_wall',
        memoryWallId: wallId,
      },
    });
    assert.equal(vwInvRes.status, 201);
    const vwAccept = await api(`/api/invite/${encodeURIComponent(vwInvRes.data.rawToken)}/accept`, {
      method: 'POST',
      token: viewerToken,
      body: {},
    });
    assert.equal(vwAccept.status, 200);

    // 3. API-level Batch Grouped Upload & Reorder RBAC Tests
    const pngBlob = new Blob([new Uint8Array(makePngBuffer())], { type: 'image/png' });
    const extraUploadForm = new FormData();
    extraUploadForm.append('file', pngBlob, 'extra-one.png');
    extraUploadForm.append('resourceType', 'memory_wall');
    extraUploadForm.append('resourceId', wallId);
    extraUploadForm.append('expectedKind', 'image');
    extraUploadForm.append('title', 'Extra One');
    const mediaRes = await api<{ asset: { id: string; storage_path?: string; signed_url?: string } }>('/api/media/upload', {
      method: 'POST',
      token: ownerToken,
      formData: extraUploadForm,
    });
    assert.equal(mediaRes.status, 201);

    const groupedForm = new FormData();
    groupedForm.append('photo', pngBlob, 'cover-photo.png');
    groupedForm.append('title', 'API Grouped Story');
    groupedForm.append('entry_date', '2026-10-01');
    groupedForm.append(
      'media_items',
      JSON.stringify([
        {
          id: mediaRes.data.asset.id,
          media_kind: 'image',
          storage_path: mediaRes.data.asset.storage_path || null,
          signed_url: mediaRes.data.asset.signed_url || null,
          thumbnail_url: mediaRes.data.asset.signed_url || null,
          title: 'Extra One',
        },
      ])
    );
    const groupedEntry = await api<{ entry: { id: string; media_items: Array<{ id: string }> } }>(
      `/api/memory-walls/${wallId}/entries`,
      { method: 'POST', token: ownerToken, formData: groupedForm }
    );
    assert.equal(groupedEntry.status, 201);
    assert.equal(groupedEntry.data.entry.media_items.length, 1);

    const sep2 = await api<{ entry: { id: string } }>(`/api/memory-walls/${wallId}/entries`, {
      method: 'POST',
      token: ownerToken,
      body: { title: 'API Separate Entry 2', entry_date: '2026-10-02' },
    });
    assert.equal(sep2.status, 201);

    // Invalid empty reorder -> 400
    const badReorder = await api(`/api/memory-walls/${wallId}/entries/reorder`, {
      method: 'PUT',
      token: ownerToken,
      body: { orderedEntryIds: [] },
    });
    assert.equal(badReorder.status, 400);

    // Viewer & Outsider reorder -> 403
    const viewerReorder = await api(`/api/memory-walls/${wallId}/entries/reorder`, {
      method: 'PUT',
      token: viewerToken,
      body: { orderedEntryIds: [groupedEntry.data.entry.id, sep2.data.entry.id] },
    });
    assert.equal(viewerReorder.status, 403, 'Viewer must receive 403 when attempting to reorder entries');

    const outsiderReorder = await api(`/api/memory-walls/${wallId}/entries/reorder`, {
      method: 'PUT',
      token: outsiderToken,
      body: { orderedEntryIds: [groupedEntry.data.entry.id, sep2.data.entry.id] },
    });
    assert.equal(outsiderReorder.status, 403, 'Outsider must receive 403 when attempting to reorder entries');

    // Editor reorder -> 200 and persisted
    const editorReorder = await api<{ entries: Array<{ id: string; sort_order: number }> }>(
      `/api/memory-walls/${wallId}/entries/reorder`,
      {
        method: 'PUT',
        token: editorToken,
        body: { orderedEntryIds: [sep2.data.entry.id, groupedEntry.data.entry.id] },
      }
    );
    assert.equal(editorReorder.status, 200, 'Editor must be allowed to reorder entries');
    assert.deepEqual(
      editorReorder.data.entries.map((e) => e.id),
      [sep2.data.entry.id, groupedEntry.data.entry.id]
    );
    assert.deepEqual(
      editorReorder.data.entries.map((e) => e.sort_order),
      [1, 2]
    );

    const wallDetailCheck = await api<{ entries: Array<{ id: string; sort_order: number }> }>(
      `/api/memory-walls/${wallId}`,
      { token: ownerToken }
    );
    assert.equal(wallDetailCheck.status, 200);
    assert.deepEqual(
      wallDetailCheck.data.entries.map((e) => e.id),
      [sep2.data.entry.id, groupedEntry.data.entry.id],
      'Memory Wall GET detail must preserve curated sort_order'
    );

    // 4. Real Browser End-to-End Flow on 320x844 Mobile & 1280x800 Desktop
    const pageErrors: string[] = [];
    const ctx = await browser.newContext({ viewport: { width: 320, height: 844 } });
    const page = await ctx.newPage();
    page.on('pageerror', (err: Error) => {
      if (!/WebSocket/i.test(err.message)) pageErrors.push(err.message);
    });

    await page.addInitScript(() => {
      window.localStorage.setItem('lm_ui_language_v1', 'en');
    });

    await page.goto(`${baseUrl}/login`, { waitUntil: 'load' });
    await waitSettled(page);
    const cookieBtn = page.locator('[aria-labelledby="cookie-consent-title"] button').first();
    if (await cookieBtn.isVisible().catch(() => false)) {
      await cookieBtn.click();
      await page.waitForTimeout(150);
    }

    await page.fill('input[type="email"]', 'owner@batch.test');
    await page.fill('input[type="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await page.waitForSelector('[data-testid="mobile-bottom-nav"]', { timeout: 15000 });
    await waitSettled(page);

    // Dismiss cookie banner again if needed after auth redirect
    const cookieBtn2 = page.locator('[aria-labelledby="cookie-consent-title"] button').first();
    if (await cookieBtn2.isVisible().catch(() => false)) {
      await cookieBtn2.click();
      await page.waitForTimeout(150);
    }

    // 4A. Open QuickMemoryCaptureModal on 320x844 mobile, select 2 photos, reorder them, save Separate cards
    await page.locator('[data-testid="bottom-nav-create"]').click();
    await waitSettled(page, 200);
    await page.locator('[role="dialog"] button').nth(1).click();
    await page.waitForSelector('[data-testid="quick-capture-modal"]', { timeout: 10000 });

    const pngBuf = makePngBuffer();
    await page.locator('[data-testid="quick-capture-photo-input"]').setInputFiles([
      { name: 'first-sunrise.png', mimeType: 'image/png', buffer: pngBuf },
      { name: 'second-breakfast.png', mimeType: 'image/png', buffer: pngBuf },
    ]);
    await page.waitForSelector('[data-testid="quick-capture-photo-queue"]', { timeout: 10000 });
    await waitSettled(page, 180);

    // Verify zero overflow & 44px touch targets with multi-photo queue visible on 320px
    await assertNoMobileOverflowAndTouchTargets(page, '[data-testid="quick-capture-modal"]', 'quick-capture-queue-320x844');

    // Move first item right -> second-breakfast becomes #1
    await page.locator('[data-testid="quick-capture-move-later-0"]').click();
    const firstCardText = await page.locator('[data-testid="quick-capture-queue-item-0"] img').getAttribute('alt');
    assert.equal(firstCardText, 'second-breakfast');

    // Select Separate cards mode
    await page.locator('[data-testid="quick-capture-batch-mode-separate"]').click();
    const isSeparateChecked = await page
      .locator('[data-testid="quick-capture-batch-mode-separate"]')
      .getAttribute('aria-checked');
    assert.equal(isSeparateChecked, 'true');

    await page.locator('[data-testid="quick-capture-modal"] input[type="text"]').first().fill('Morning Pair');
    await page.locator('[data-testid="quick-capture-modal"] button[type="submit"]').click();
    await page.locator('[data-testid="quick-capture-modal"]').waitFor({ state: 'detached', timeout: 15000 });
    await waitSettled(page);

    // Verify both reordered separate entries exist in wall
    const afterSeparateRes = await api<{ entries: Array<{ id: string; title: string }> }>(
      `/api/memory-walls/${wallId}`,
      { token: ownerToken }
    );
    assert.equal(
      afterSeparateRes.data.entries.filter((e) => e.title.startsWith('Morning Pair')).length,
      2,
      'Quick Capture separate mode must create 2 individual wall memories'
    );

    // 4B. Re-open QuickMemoryCaptureModal, save One grouped story with 3 photos
    await page.locator('[data-testid="bottom-nav-create"]').click();
    await waitSettled(page, 150);
    await page.locator('[role="dialog"] button').nth(1).click();
    await page.waitForSelector('[data-testid="quick-capture-modal"]', { timeout: 10000 });

    await page.locator('[data-testid="quick-capture-photo-input"]').setInputFiles([
      { name: 'trip-cover.png', mimeType: 'image/png', buffer: pngBuf },
      { name: 'trip-detail-1.png', mimeType: 'image/png', buffer: pngBuf },
      { name: 'trip-detail-2.png', mimeType: 'image/png', buffer: pngBuf },
    ]);
    await page.waitForSelector('[data-testid="quick-capture-batch-mode-grouped"]', { timeout: 10000 });
    assert.equal(
      await page.locator('[data-testid="quick-capture-batch-mode-grouped"]').getAttribute('aria-checked'),
      'true'
    );
    await page.locator('[data-testid="quick-capture-modal"] input[type="text"]').first().fill('Grouped Weekend Story');
    await page.locator('[data-testid="quick-capture-modal"] button[type="submit"]').click();
    await page.locator('[data-testid="quick-capture-modal"]').waitFor({ state: 'detached', timeout: 15000 });
    await waitSettled(page);

    const afterGroupedRes = await api<{
      entries: Array<{ id: string; title: string; media_items: Array<{ id: string }> }>;
    }>(`/api/memory-walls/${wallId}`, { token: ownerToken });
    const groupedCreated = afterGroupedRes.data.entries.find((e) => e.title === 'Grouped Weekend Story');
    assert.ok(groupedCreated, 'Grouped story entry must exist on wall');
    assert.equal(groupedCreated.media_items.length, 2, 'Grouped story must preserve extra photos in media_items');

    // 4C. Memory Wall Viewer: Arrange Order, 320px Mobile Check, Contribute Batch Queue, and Reload Persistence
    await page.goto(`${baseUrl}/memory-wall/${encodeURIComponent(wallId)}`, { waitUntil: 'load' });
    await waitSettled(page, 250);

    // Custom Order should auto-select because entries already have curated sort_order > 0
    const sortText = await page.locator('[data-testid="wall-sort-toggle"]').innerText();
    assert.ok(/Custom Order/i.test(sortText), `Expected auto-selected Custom Order, got "${sortText}"`);

    // Enter Arrange Order mode on 320x844 mobile and check responsiveness
    await page.locator('[data-testid="viewer-reorder-toggle"]').click();
    await page.waitForSelector('[data-testid="viewer-arrange-grid"]', { timeout: 10000 });
    await waitSettled(page, 180);
    await assertNoMobileOverflowAndTouchTargets(page, '[data-testid="viewer-arrange-grid"]', 'viewer-arrange-320x844');

    const beforeTitles = await page.locator('[data-testid="viewer-arrange-grid"] p.text-lg').allInnerTexts();
    assert.ok(beforeTitles.length >= 4);

    // Move first entry down -> persists via PUT /entries/reorder
    const reorderRespPromise = page.waitForResponse(
      (r: any) => r.url().includes(`/api/memory-walls/${wallId}/entries/reorder`) && r.request().method() === 'PUT'
    );
    await page.locator('[data-testid="viewer-move-down-0"]').click();
    const reorderResp = await reorderRespPromise;
    assert.equal(reorderResp.status(), 200);
    await waitSettled(page, 200);

    const afterTitles = await page.locator('[data-testid="viewer-arrange-grid"] p.text-lg').allInnerTexts();
    assert.equal(afterTitles[0], beforeTitles[1], 'First item should swap with second item');
    assert.equal(afterTitles[1], beforeTitles[0], 'Second item should now be first item');

    await page.locator('[data-testid="viewer-reorder-toggle"]').click();
    await page.reload({ waitUntil: 'load' });
    await waitSettled(page, 250);

    // Verify order persisted across reload in grid view
    const gridTitlesAfterReload = await page.locator('article h3').allInnerTexts();
    assert.equal(gridTitlesAfterReload[0], afterTitles[0], 'Custom order must persist after full page reload');

    // Open Contribute drawer on 320px mobile, select 2 files, check queue responsiveness
    await page.locator('header button[aria-label="Contribute Memory"]').click();
    await page.locator('#contribute-photo-input').setInputFiles([
      { name: 'contrib-one.png', mimeType: 'image/png', buffer: pngBuf },
      { name: 'contrib-two.png', mimeType: 'image/png', buffer: pngBuf },
    ]);
    await page.waitForSelector('[data-testid="viewer-contribute-photo-queue"]', { timeout: 10000 });
    await waitSettled(page, 180);
    await assertNoMobileOverflowAndTouchTargets(
      page,
      '[data-testid="viewer-contribute-photo-queue"]',
      'viewer-contribute-queue-320x844'
    );

    // 4D. Memory Wall Studio on 1280x800 Desktop: Batch queue & Studio Arrange Order
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${baseUrl}/`, { waitUntil: 'load' });
    await waitSettled(page, 250);
    await page.locator(`button:has-text("Manage")`).first().click().catch(() => {});

    // Navigate directly into Studio by clicking Studio in Viewer so we always target the exact wall
    await page.goto(`${baseUrl}/memory-wall/${encodeURIComponent(wallId)}`, { waitUntil: 'load' });
    await waitSettled(page, 250);
    await page.locator('header button:has-text("Studio")').click();
    await page.waitForSelector('#studio-entry-photo', { timeout: 10000 });
    await waitSettled(page, 200);

    await page.locator('#studio-entry-photo').setInputFiles([
      { name: 'studio-a.png', mimeType: 'image/png', buffer: pngBuf },
      { name: 'studio-b.png', mimeType: 'image/png', buffer: pngBuf },
    ]);
    await page.waitForSelector('[data-testid="studio-photo-queue"]', { timeout: 10000 });
    await page.locator('[data-testid="studio-move-later-0"]').click();
    assert.equal(await page.locator('[data-testid="studio-queue-item-0"] img').getAttribute('alt'), 'studio-b');

    await page.locator('[data-testid="studio-reorder-toggle"]').click();
    await page.waitForSelector('[data-testid="studio-move-down-0"]', { timeout: 10000 });
    const studioReorderPromise = page.waitForResponse(
      (r: any) => r.url().includes(`/api/memory-walls/${wallId}/entries/reorder`) && r.request().method() === 'PUT'
    );
    await page.locator('[data-testid="studio-move-down-0"]').click();
    assert.equal((await studioReorderPromise).status(), 200);

    await ctx.close();
    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);

    console.log(
      'Multi-photo batch upload & drag-and-drop reorder audit passed (i18n EN/RO/ES/FR, API RBAC & grouped/separate persistence, Quick Capture, Wall Viewer & Studio).'
    );
  } finally {
    await browser.close();
    await vite.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Batch upload & reorder audit failed:', err);
  process.exit(1);
});
