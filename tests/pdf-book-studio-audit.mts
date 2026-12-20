import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-pdf-studio-audit-'));

// Force isolated local persistence so tests never touch production databases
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

function makeMinimalPng(r: number, g: number, b: number): Buffer {
  // 1x1 solid PNG generated via zlib? Even simpler: pre-encoded valid 1x1 PNG or sharp
  return Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  ).subarray(0, r + g + b >= 0 ? undefined : 0);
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
    throw new Error('Failed to bind ephemeral PDF Studio audit server');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  async function api(
    pathname: string,
    opts: { method?: string; token?: string; body?: unknown; isForm?: boolean } = {}
  ) {
    const method = opts.method || 'GET';
    const headers: Record<string, string> = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers['X-Requested-With'] = 'XMLHttpRequest';
    }
    if (opts.token) {
      headers.Authorization = `Bearer ${opts.token}`;
    }
    let body: BodyInit | undefined;
    if (opts.isForm) {
      body = opts.body as FormData;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    const res = await fetch(`${baseUrl}${pathname}`, { method, headers, body });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/pdf')) {
      const ab = await res.arrayBuffer();
      return { status: res.status, headers: res.headers, pdf: Buffer.from(ab), data: {} as Record<string, any> };
    }
    return {
      status: res.status,
      headers: res.headers,
      pdf: null,
      data: (await res.json().catch(() => ({}))) as Record<string, any>,
    };
  }

  console.log('1. Setting up Owner A, Owner B, Memory Wall entries, and sealed Time Capsule...');
  const setupA = await api('/api/auth/setup', {
    method: 'POST',
    body: { fullName: 'Owner A', email: 'owner-a@pdf.test', password: 'Password123!' },
  });
  assert.equal(setupA.status, 201);
  const tokenA = setupA.data.token as string;

  const setupB = await api('/api/auth/signup', {
    method: 'POST',
    body: { fullName: 'Owner B', email: 'owner-b@pdf.test', password: 'Password123!', acceptedTerms: true },
  });
  assert.equal(setupB.status, 201);
  const tokenB = setupB.data.token as string;

  const wallRes = await api('/api/memory-walls', {
    method: 'POST',
    token: tokenA,
    body: { title: 'Family Keepsake Book Wall', description: 'Warm memories together', layout: 'masonry' },
  });
  assert.equal(wallRes.status, 201);
  const wallId = wallRes.data.memoryWall?.id as string;
  assert.ok(wallId);

  const sharp = (await import('sharp')).default;
  const imgBuf = await sharp({
    create: { width: 800, height: 600, channels: 3, background: { r: 185, g: 145, b: 98 } },
  })
    .png()
    .toBuffer();

  const uploadEntry = async (title: string, caption: string, entryDate: string) => {
    const fd = new FormData();
    fd.append('title', title);
    fd.append('caption', caption);
    fd.append('description', `Story for ${title}`);
    fd.append('entry_date', entryDate);
    fd.append('photo', new Blob([new Uint8Array(imgBuf)], { type: 'image/png' }), `${title.toLowerCase().replace(/\s+/g, '-')}.png`);
    const res = await api(`/api/memory-walls/${wallId}/entries`, {
      method: 'POST',
      token: tokenA,
      body: fd,
      isForm: true,
    });
    assert.equal(res.status, 201);
    return res.data.entry.id as string;
  };

  const entry1Id = await uploadEntry('First Morning', 'Sunrise coffee together', '2026-07-01');
  const entry2Id = await uploadEntry('Second Afternoon', 'Walk in the garden', '2026-07-02');
  void makeMinimalPng;

  // Create and seal a Time Capsule to verify sealed rejection on draft + export endpoints
  const capRes = await api('/api/experiences', {
    method: 'POST',
    token: tokenA,
    body: { experience_type: 'time_capsule', title: 'Future Sealed Letters', subtitle: 'Do not open early' },
  });
  assert.equal(capRes.status, 201);
  const capId = capRes.data.experience?.id as string;
  assert.ok(capId);

  const sealRes = await api(`/api/experiences/${capId}/capsule/seal`, {
    method: 'POST',
    token: tokenA,
    body: { capsule_open_at: '2030-12-25T10:00:00.000Z' },
  });
  assert.equal(sealRes.status, 200);

  console.log('2. Testing API validation, RBAC, sealed Time Capsule shielding, and draft persistence stability...');
  const invalidTypeExport = await api('/api/exports/pdf', {
    method: 'POST',
    token: tokenA,
    body: { resourceType: 'invalid_type', resourceId: wallId },
  });
  assert.equal(invalidTypeExport.status, 400, 'Invalid resourceType must be rejected with 400');

  const unauthDraft = await api(`/api/exports/pdf/draft?resourceType=memory_wall&resourceId=${wallId}`);
  assert.equal(unauthDraft.status, 401);

  const crossTenantRead = await api(`/api/exports/pdf/draft?resourceType=memory_wall&resourceId=${wallId}`, {
    token: tokenB,
  });
  assert.equal(crossTenantRead.status, 403);

  const crossTenantWrite = await api('/api/exports/pdf/draft', {
    method: 'PUT',
    token: tokenB,
    body: { resourceType: 'memory_wall', resourceId: wallId, coverTitle: 'Tampered' },
  });
  assert.equal(crossTenantWrite.status, 403);

  const sealedDraft = await api(`/api/exports/pdf/draft?resourceType=experience&resourceId=${capId}`, {
    token: tokenA,
  });
  assert.equal(sealedDraft.status, 403, 'Sealed Time Capsule draft must return 403');

  const sealedExport = await api('/api/exports/pdf', {
    method: 'POST',
    token: tokenA,
    body: { resourceType: 'experience', resourceId: capId },
  });
  assert.equal(sealedExport.status, 403, 'Sealed Time Capsule export must return 403');

  const saveDraft = await api('/api/exports/pdf/draft', {
    method: 'PUT',
    token: tokenA,
    body: {
      resourceType: 'memory_wall',
      resourceId: wallId,
      coverTitle: 'Our Summer Keepsake',
      coverSubtitle: 'Edited in Studio',
      dedicationText: 'For our family across every season.',
      coverPhotoKey: `wall-entry:${entry2Id}`,
      coverCrop: { focalX: 0.35, focalY: 0.6, zoom: 1.5 },
      backgroundColor: '#FFFDF8',
      textColor: '#2B221E',
      accentColor: '#7D243B',
      pageOverrides: [
        { key: `wall-entry:${entry2Id}`, included: true, order: 0, title: 'Garden Walk First', caption: 'Custom garden caption' },
        { key: `wall-entry:${entry1Id}`, included: true, order: 1, title: 'Morning Coffee Second' },
      ],
    },
  });
  assert.equal(saveDraft.status, 200);
  const savedDraftId = saveDraft.data.draft?.id as string;
  const savedUpdatedAt = saveDraft.data.draft?.updatedAt as string;
  assert.ok(savedDraftId && savedUpdatedAt);

  // Read back twice and assert id & updatedAt remain stable (local DB persistence fix)
  const read1 = await api(`/api/exports/pdf/draft?resourceType=memory_wall&resourceId=${wallId}`, {
    token: tokenA,
  });
  assert.equal(read1.status, 200);
  assert.equal(read1.data.draft?.id, savedDraftId, 'Draft id must persist across reads');
  assert.equal(read1.data.draft?.updatedAt, savedUpdatedAt, 'Draft updatedAt must persist across reads');
  assert.equal(read1.data.draft?.coverCrop?.zoom, 1.5);
  assert.equal(read1.data.draft?.coverPhotoKey, `wall-entry:${entry2Id}`);

  // Generate PDF with non-string coverTitle guard + cover photo + dedication + overrides
  const pdfRes = await api('/api/exports/pdf', {
    method: 'POST',
    token: tokenA,
    body: {
      resourceType: 'memory_wall',
      resourceId: wallId,
      coverTitle: 12345, // should safely fall back instead of throwing
      coverSubtitle: 'Summer Edition',
      dedicationText: 'For our family across every season.',
      coverPhotoKey: `wall-entry:${entry2Id}`,
      coverCrop: { focalX: 0.35, focalY: 0.6, zoom: 1.5 },
      pageOverrides: [
        { key: `wall-entry:${entry2Id}`, included: true, order: 0, title: 'Garden Walk First' },
        { key: `wall-entry:${entry1Id}`, included: false, order: 1 },
      ],
    },
  });
  assert.equal(pdfRes.status, 200);
  assert.ok(pdfRes.pdf && pdfRes.pdf.subarray(0, 5).toString('latin1') === '%PDF-');

  console.log('3. Running Playwright mobile (320x844) Studio modal, cropper, preview & close checks...');
  const chromium = await resolvePlaywrightChromium();
  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 844 } });
    const page = await ctx.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', (err: Error) => {
      if (!/WebSocket/i.test(err.message)) pageErrors.push(err.message);
    });

    await page.goto(`${baseUrl}/login`, { waitUntil: 'load' });
    const cookieBtn = page.locator('[aria-labelledby="cookie-consent-title"] button').first();
    if (await cookieBtn.isVisible().catch(() => false)) {
      await cookieBtn.click();
    }
    await page.fill('input[type="email"]', 'owner-a@pdf.test');
    await page.fill('input[type="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await page.waitForSelector('[data-testid="mobile-bottom-nav"]', { timeout: 15000 });

    await page.goto(`${baseUrl}/memory-wall/${encodeURIComponent(wallId)}`, { waitUntil: 'load' });
    await page.waitForSelector('header button[aria-label="More memory wall actions"]', { timeout: 15000 });
    await page.locator('header button[aria-label="More memory wall actions"]').click();
    await page.locator('button:has-text("PDF Book"):visible').first().click();
    await page.waitForSelector('[data-testid="pdf-book-studio-modal"]', { timeout: 10000 });

    // Confirm hydrated draft values loaded
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="pdf-cover-title-input"]') as HTMLInputElement | null;
      return Boolean(el && el.value === 'Our Summer Keepsake');
    }, { timeout: 10000 });

    // Adjust cropper zoom, switch to Pages tab, save draft
    await page.locator('[data-testid="cover-crop-zoom-in"]').click();
    await page.locator('[data-testid="studio-tab-pages"]').click();
    await page.waitForSelector('[data-testid="studio-pages-list"]', { timeout: 10000 });
    await page.locator('[data-testid="save-pdf-draft-btn"]').click();
    await page.waitForSelector('[data-testid="pdf-draft-saved-badge"]', { timeout: 10000 });

    // Open Live Book Preview and close specifically the top-layer Preview modal (not the studio modal underneath!)
    await page.locator('[data-testid="preview-pdf-book-btn"]').click();
    const previewDialog = page.locator('[role="dialog"][aria-label="Interactive Book Preview"]');
    await previewDialog.waitFor({ state: 'visible', timeout: 15000 });
    await previewDialog.locator('button[aria-label="Close Preview"]').click();
    await previewDialog.waitFor({ state: 'detached', timeout: 10000 });

    // Confirm studio modal remained open and can be closed cleanly
    assert.equal(await page.locator('[data-testid="pdf-book-studio-modal"]').isVisible(), true);
    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);

    await ctx.close();
  } finally {
    await browser.close();
  }

  console.log('ALL PDF BOOK STUDIO AUDIT CHECKS PASSED!');
  await vite.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

main().catch((err) => {
  console.error('PDF Book Studio audit failed:', err);
  process.exit(1);
});
