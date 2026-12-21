import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-daily-engagement-audit-'));

// Force isolated local persistence & disable email provider so honest fallback is tested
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
process.env.RESEND_API_KEY = '';
process.env.RESEND_FROM_EMAIL = '';

function addDaysIso(baseIso: string, delta: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + delta * 86_400_000).toISOString().slice(0, 10);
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
    throw new Error('Failed to bind ephemeral daily engagement audit server');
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
    return {
      status: res.status,
      headers: res.headers,
      data: (await res.json().catch(() => ({}))) as Record<string, any>,
    };
  }

  let browser: any = null;
  try {
    const todayIso = new Date().toISOString().slice(0, 10);
    const yesterdayIso = addDaysIso(todayIso, -1);
    const twoDaysAgoIso = addDaysIso(todayIso, -2);
    const futureYearIso = addDaysIso(todayIso, 365);

    console.log('1. Checking auth protection and input validation...');
    assert.equal((await api('/api/family-recap')).status, 401);
    assert.equal((await api('/api/family-recap/send-email', { method: 'POST', body: {} })).status, 401);
    assert.equal((await api('/api/daily-memory/reminders/check', { method: 'POST', body: {} })).status, 401);
    assert.equal((await api('/api/daily-memory/reminders/send-test', { method: 'POST', body: {} })).status, 401);

    const setupA = await api('/api/auth/setup', {
      method: 'POST',
      body: { fullName: 'Owner A', email: 'owner-a@engage.test', password: 'Password123!' },
    });
    assert.equal(setupA.status, 201);
    const tokenA = setupA.data.token as string;

    const setupB = await api('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Owner B',
        email: 'owner-b@engage.test',
        password: 'Password123!',
        acceptedTerms: true,
      },
    });
    assert.equal(setupB.status, 201);
    const tokenB = setupB.data.token as string;

    // Bad localDate checks
    assert.equal((await api('/api/family-recap?localDate=not-a-date', { token: tokenA })).status, 400);
    assert.equal(
      (await api('/api/family-recap/send-email', { method: 'POST', token: tokenA, body: { localDate: '2026/12/20' } }))
        .status,
      400
    );
    assert.equal(
      (await api('/api/daily-memory/reminders/check', { method: 'POST', token: tokenA, body: { localDate: 'bad' } }))
        .status,
      400
    );
    assert.equal(
      (await api('/api/daily-memory/reminders/send-test', { method: 'POST', token: tokenA, body: { localDate: '12-20' } }))
        .status,
      400
    );

    // Preference validation checks
    assert.equal(
      (await api('/api/notifications/preferences', { method: 'PUT', token: tokenA, body: { daily_reminder_hour: 25 } }))
        .status,
      400
    );
    assert.equal(
      (
        await api('/api/notifications/preferences', {
          method: 'PUT',
          token: tokenA,
          body: { reminder_timezone: 'Mars/Olympus' },
        })
      ).status,
      400
    );
    const validPrefsRes = await api('/api/notifications/preferences', {
      method: 'PUT',
      token: tokenA,
      body: {
        daily_reminder_enabled: true,
        daily_reminder_email: true,
        daily_reminder_hour: 8,
        reminder_timezone: 'UTC',
        weekly_recap_enabled: true,
        weekly_recap_email: false,
      },
    });
    assert.equal(validPrefsRes.status, 200);
    assert.equal(validPrefsRes.data.preferences.daily_reminder_hour, 8);
    assert.equal(validPrefsRes.data.preferences.daily_reminder_email, true);
    assert.equal(validPrefsRes.data.preferences.reminder_timezone, 'UTC');

    console.log('2. Testing 3-day consecutive streak, 7-day rhythm, and milestone deduplication...');
    await api('/api/daily-memory/complete', { method: 'POST', token: tokenA, body: { localDate: twoDaysAgoIso } });
    await api('/api/daily-memory/complete', { method: 'POST', token: tokenA, body: { localDate: yesterdayIso } });
    const day3 = await api('/api/daily-memory/complete', {
      method: 'POST',
      token: tokenA,
      body: { localDate: todayIso },
    });
    assert.equal(day3.status, 200);
    assert.equal(day3.data.status.streakCount, 3);
    assert.equal(day3.data.status.bestStreakCount, 3);
    assert.equal(day3.data.status.totalCompletedDays, 3);
    assert.equal(day3.data.status.nextMilestoneDays, 7);
    assert.equal(day3.data.status.daysUntilMilestone, 4);
    assert.equal(day3.data.status.last7Days.length, 7);
    assert.equal(
      day3.data.status.last7Days.filter((d: { status: string }) => d.status === 'completed').length,
      3
    );

    // Repeat completion for today should NOT duplicate streak_milestone notification
    await api('/api/daily-memory/complete', { method: 'POST', token: tokenA, body: { localDate: todayIso } });
    const notesA = await api('/api/notifications', { token: tokenA });
    const milestoneNotes = (notesA.data.notifications || []).filter(
      (n: { event_type: string; title: string }) => n.event_type === 'streak_milestone'
    );
    assert.equal(milestoneNotes.length, 1, 'Expected exactly one 3-day streak milestone notification');
    assert.match(milestoneNotes[0].title, /3-day memory streak/);

    console.log('3. Seeding Memory Wall, comment, sealed Time Capsule, and private Owner B entry...');
    const wallARes = await api('/api/memory-walls', {
      method: 'POST',
      token: tokenA,
      body: { title: 'Sunday Family Wall', description: 'Warm moments', layout: 'masonry' },
    });
    assert.equal(wallARes.status, 201);
    const wallAId = wallARes.data.memoryWall.id as string;

    const sharp = (await import('sharp')).default;
    const imgBuf = await sharp({
      create: { width: 400, height: 300, channels: 3, background: { r: 165, g: 120, b: 90 } },
    })
      .png()
      .toBuffer();

    const fdA = new FormData();
    fdA.append('title', 'Pancake Morning');
    fdA.append('caption', 'Golden maple syrup smiles');
    fdA.append('entry_date', todayIso);
    fdA.append('photo', new Blob([new Uint8Array(imgBuf)], { type: 'image/png' }), 'pancake.png');
    const entryARes = await api(`/api/memory-walls/${wallAId}/entries`, {
      method: 'POST',
      token: tokenA,
      body: fdA,
      isForm: true,
    });
    assert.equal(entryARes.status, 201);

    const commentRes = await api('/api/collaboration/comments', {
      method: 'POST',
      token: tokenA,
      body: {
        resource_type: 'memory_wall',
        resource_id: wallAId,
        body: 'Such a cozy morning!',
      },
    });
    assert.equal(commentRes.status, 201);

    // Sealed Time Capsule for Owner A — MUST be excluded from Family Recap
    const capRes = await api('/api/experiences', {
      method: 'POST',
      token: tokenA,
      body: {
        experience_type: 'time_capsule',
        title: 'Future Letter Vault',
        description: 'Open next year',
      },
    });
    assert.equal(capRes.status, 201);
    const capId = capRes.data.experience.id as string;
    const capEntryRes = await api(`/api/experiences/${capId}/entries`, {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Secret Capsule Note',
        body: 'Do not leak before unlock!',
        entry_date: todayIso,
      },
    });
    assert.equal(capEntryRes.status, 201);
    const sealRes = await api(`/api/experiences/${capId}/capsule/seal`, {
      method: 'POST',
      token: tokenA,
      body: { capsule_open_at: `${futureYearIso}T12:00:00.000Z` },
    });
    assert.equal(sealRes.status, 200);

    // Owner B private wall entry — MUST be excluded from Owner A's recap
    const wallBRes = await api('/api/memory-walls', {
      method: 'POST',
      token: tokenB,
      body: { title: 'Owner B Secret Wall', description: 'Private', layout: 'grid' },
    });
    assert.equal(wallBRes.status, 201);
    const fdB = new FormData();
    fdB.append('title', 'Owner B Private Memory');
    fdB.append('entry_date', todayIso);
    fdB.append('photo', new Blob([new Uint8Array(imgBuf)], { type: 'image/png' }), 'b.png');
    await api(`/api/memory-walls/${wallBRes.data.memoryWall.id}/entries`, {
      method: 'POST',
      token: tokenB,
      body: fdB,
      isForm: true,
    });

    console.log('4. Verifying Family Recap RBAC, sealed-capsule shielding, and 7d/30d windows...');
    const recap7 = await api(`/api/family-recap?localDate=${todayIso}&days=7`, { token: tokenA });
    assert.equal(recap7.status, 200);
    assert.match(recap7.headers.get('cache-control') || '', /no-store/);
    const r = recap7.data.recap;
    assert.equal(r.rangeDays, 7);
    const titles = (r.highlights || []).map((h: { title: string }) => h.title);
    assert.ok(titles.includes('Pancake Morning'), `Expected Pancake Morning in highlights, got: ${JSON.stringify(titles)}`);
    assert.ok(!titles.includes('Secret Capsule Note'), 'Sealed Time Capsule entry must not leak into recap');
    assert.ok(!titles.includes('Owner B Private Memory'), 'Owner B entry must not leak into Owner A recap');
    const wallHighlights = (r.highlights || []).filter((h: { resourceType: string }) => h.resourceType === 'memory_wall');
    assert.equal(wallHighlights.length, 1, `Expected 1 memory_wall highlight, got: ${JSON.stringify(r.highlights)}`);
    const expHighlights = (r.highlights || []).filter((h: { resourceType: string }) => h.resourceType === 'experience');
    assert.equal(expHighlights.length, 0, `Expected 0 sealed experience highlights, got: ${JSON.stringify(r.highlights)}`);
    assert.ok(r.memoriesAdded >= 1, 'Expected at least 1 unlocked Owner A memory');
    assert.ok(r.photosAdded >= 1, 'Expected at least 1 photo');
    assert.equal(r.commentsAndReactions, 1);
    assert.equal(r.currentStreak, 3);
    assert.equal(r.bestStreak, 3);

    const recap30 = await api(`/api/family-recap?localDate=${todayIso}&days=30`, { token: tokenA });
    assert.equal(recap30.status, 200);
    assert.equal(recap30.data.recap.rangeDays, 30);

    console.log('5. Verifying reminder deduplication and honest email fallback...');
    // Owner B disables reminders first
    await api('/api/notifications/preferences', {
      method: 'PUT',
      token: tokenB,
      body: { daily_reminder_enabled: false },
    });
    const skippedRes = await api('/api/daily-memory/reminders/check', {
      method: 'POST',
      token: tokenB,
      body: { localDate: todayIso },
    });
    assert.equal(skippedRes.status, 200);
    assert.equal(skippedRes.data.delivery.channel, 'skipped');
    assert.equal(skippedRes.data.delivery.inAppCreated, false);

    // Owner B enables reminders at hour 0 (due immediately)
    await api('/api/notifications/preferences', {
      method: 'PUT',
      token: tokenB,
      body: {
        daily_reminder_enabled: true,
        daily_reminder_email: true,
        daily_reminder_hour: 0,
        reminder_timezone: 'UTC',
      },
    });
    const dueFirst = await api('/api/daily-memory/reminders/check', {
      method: 'POST',
      token: tokenB,
      body: { localDate: todayIso },
    });
    assert.equal(dueFirst.status, 200);
    assert.equal(dueFirst.data.delivery.inAppCreated, true);
    assert.equal(dueFirst.data.delivery.emailSent, false);
    assert.equal(dueFirst.data.delivery.emailConfigured, false);
    assert.equal(dueFirst.data.delivery.channel, 'in_app_only');

    // Second check same day must deduplicate
    const dueSecond = await api('/api/daily-memory/reminders/check', {
      method: 'POST',
      token: tokenB,
      body: { localDate: todayIso },
    });
    assert.equal(dueSecond.status, 200);
    assert.equal(dueSecond.data.delivery.inAppCreated, false);
    assert.equal(dueSecond.data.delivery.channel, 'skipped');

    // Send test reminder & recap digest (honest in_app_only without RESEND_API_KEY)
    const testRem = await api('/api/daily-memory/reminders/send-test', {
      method: 'POST',
      token: tokenA,
      body: { localDate: todayIso },
    });
    assert.equal(testRem.status, 200);
    assert.equal(testRem.data.delivery.inAppCreated, true);
    assert.equal(testRem.data.delivery.emailSent, false);

    const sendRecap = await api('/api/family-recap/send-email', {
      method: 'POST',
      token: tokenA,
      body: { localDate: todayIso, days: 7 },
    });
    assert.equal(sendRecap.status, 200);
    assert.equal(sendRecap.data.delivery.inAppCreated, true);
    assert.equal(sendRecap.data.delivery.emailSent, false);
    assert.equal(sendRecap.data.delivery.emailConfigured, false);

    console.log('6. Running Playwright UI checks across 320x844, 390x844, and 1280x800...');
    const chromium = await resolvePlaywrightChromium();
    browser = await chromium.launch({ headless: true });

    const viewports = [
      { width: 320, height: 844, label: '320x844' },
      { width: 390, height: 844, label: '390x844' },
      { width: 1280, height: 800, label: '1280x800' },
    ];

    for (const vp of viewports) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();

      await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
      const cookieDialog = page.locator('[aria-labelledby="cookie-consent-title"]');
      await cookieDialog.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
      if (await cookieDialog.isVisible().catch(() => false)) {
        await cookieDialog.getByRole('button', { name: /essential|accept/i }).first().click().catch(() => {});
        await cookieDialog.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
      }
      await page.locator('input[type="email"]').fill('owner-a@engage.test');
      await page.locator('input[type="password"]').fill('Password123!');
      await page.locator('button[type="submit"]').click();

      await page.waitForSelector('[data-testid="family-recap-card"]', { timeout: 15000 });
      await page.waitForSelector('[data-testid="one-memory-a-day-completed"]', { timeout: 10000 });
      await page.waitForSelector('[data-testid="daily-streak-rhythm"]', { timeout: 10000 });

      const rhythmItems = await page.locator('[data-testid="daily-streak-rhythm"] [role="listitem"]').count();
      assert.equal(rhythmItems, 7, `Expected 7 rhythm dots at ${vp.label}`);

      const recapText = await page.locator('[data-testid="family-recap-card"]').innerText();
      assert.match(recapText, /Pancake Morning/, `Expected unlocked highlight at ${vp.label}`);
      assert.ok(!recapText.includes('Secret Capsule Note'), `Sealed capsule leaked to UI at ${vp.label}`);

      // Toggle 30 days
      await page.locator('[data-testid="family-recap-range-30"]').click();
      await page.waitForFunction(() =>
        document.querySelector('[data-testid="family-recap-card"]')?.textContent?.includes('Your month in memories')
      );

      // Check zero horizontal overflow on Home
      const homeOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      assert.ok(homeOverflow <= 1, `Home horizontal overflow at ${vp.label}: ${homeOverflow}px`);

      // Check >=44px mobile touch targets on FamilyRecapCard buttons
      if (vp.width <= 390) {
        const heights = await page.evaluate(() => {
          const selectors = [
            '[data-testid="family-recap-range-7"]',
            '[data-testid="family-recap-range-30"]',
            '[data-testid="family-recap-send-email"]',
            '[data-testid="family-recap-settings-btn"]',
          ];
          return selectors.map((sel) => {
            const el = document.querySelector(sel);
            return el ? Math.round(el.getBoundingClientRect().height) : 0;
          });
        });
        for (const h of heights) {
          assert.ok(h >= 44, `Expected mobile button height >=44px at ${vp.label}, got ${h}px`);
        }
      }

      // On first mobile viewport, also test Reminder Settings & Send test reminder flow
      if (vp.width === 390) {
        await page.locator('[data-testid="family-recap-send-email"]').click();
        await page.waitForTimeout(300);

        await page.locator('[data-testid="family-recap-settings-btn"]').click();
        await page.waitForSelector('[data-testid="daily-reminder-settings-card"]', { timeout: 10000 });

        const notifOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        assert.ok(notifOverflow <= 1, `Notifications horizontal overflow at 390x844: ${notifOverflow}px`);

        const beforeCount = await page.locator('text=Test daily reminder').count();
        await page.locator('[data-testid="send-test-reminder-btn"]').click();
        await page.waitForFunction(
          (prev: number) =>
            Array.from(document.querySelectorAll('p')).filter((el) =>
              el.textContent?.includes('Test daily reminder')
            ).length > prev,
          beforeCount,
          { timeout: 10000 }
        );
      }

      await ctx.close();
    }

    console.log('✅ All daily engagement, streak, recap, privacy, and responsive UI checks passed!');
  } finally {
    if (browser) await browser.close().catch(() => {});
    await vite.close().catch(() => {});
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
