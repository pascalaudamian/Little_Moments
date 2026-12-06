import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-privacy-audit-'));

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

async function main() {
  const { createApiApp } = await import('../server/app.ts');
  const app = await createApiApp();

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind ephemeral port');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Setup + create a private calendar, memory wall, and baby milestone experience
    const setupRes = await fetch(`${baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        name: 'Private Parent',
        email: 'private-parent@example.test',
        password: 'Password123!',
      }),
    });
    assert.equal(setupRes.status, 201);
    const { token } = (await setupRes.json()) as { token: string };

    const calRes = await fetch(`${baseUrl}/api/calendars`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        calendar_title: 'Secret Baby Oliver 2026',
        baby_name: 'Oliver',
        access_mode: 'invite',
      }),
    });
    assert.equal(calRes.status, 201);
    const { calendar } = (await calRes.json()) as { calendar: { id: string } };

    const wallRes = await fetch(`${baseUrl}/api/memory-walls`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: 'Oliver Secret Wall',
        description: 'Top secret family album',
        access_mode: 'invite',
      }),
    });
    assert.equal(wallRes.status, 201);
    const { memoryWall } = (await wallRes.json()) as { memoryWall: { id: string } };

    const expRes = await fetch(`${baseUrl}/api/experiences`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        experience_type: 'baby_first_year',
        title: 'Oliver Private First Year',
        access_mode: 'invite',
      }),
    });
    assert.equal(expRes.status, 201);
    const { experience } = (await expRes.json()) as { experience: { id: string } };

    // 2. Unauthenticated public endpoints MUST NOT leak any private titles, baby names, or records
    const authStatus = await fetch(`${baseUrl}/api/auth/status`);
    assert.equal(authStatus.status, 200);
    const authStatusText = await authStatus.text();
    assert.ok(!authStatusText.includes('Oliver'));
    assert.ok(!authStatusText.includes('private-parent@example.test'));

    const unauthCal = await fetch(`${baseUrl}/api/calendar?calendarId=${calendar.id}`);
    const unauthCalText = await unauthCal.text();
    assert.ok(!unauthCalText.includes('Secret Baby Oliver 2026'));
    assert.ok(!unauthCalText.includes('Oliver'));

    const unauthWall = await fetch(`${baseUrl}/api/memory-walls/${memoryWall.id}`);
    const unauthWallJson = (await unauthWall.json()) as { requires_access?: boolean; entries?: unknown[] };
    const unauthWallText = JSON.stringify(unauthWallJson);
    assert.equal(unauthWallJson.requires_access, true);
    assert.equal((unauthWallJson.entries || []).length, 0);
    assert.ok(!unauthWallText.includes('Oliver Secret Wall'));

    const unauthExp = await fetch(`${baseUrl}/api/experiences/${experience.id}`);
    const unauthExpText = await unauthExp.text();
    assert.ok(unauthExp.status === 403 || unauthExpText.includes('"requires_access":true'));
    assert.ok(!unauthExpText.includes('Oliver Private First Year'));

    const landingSource = fs.readFileSync(
      path.join(process.cwd(), 'src', 'components', 'PlatformLandingPage.tsx'),
      'utf8'
    );
    assert.ok(!landingSource.includes('fetchPublicCalendar'));
    assert.ok(!landingSource.includes('Oliver'));

    console.log('PASS: Public landing & unauthenticated endpoints enforce strict zero-leak privacy.');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
