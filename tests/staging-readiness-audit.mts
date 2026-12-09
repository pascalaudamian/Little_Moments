import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import {
  checkRateLimitShared,
  setSharedRateLimitPoolForTests,
  type SharedRateLimitPool,
} from '../server/security.ts';
import { consumePostgresRateLimitBucket } from '../server/pgBackend.ts';
import {
  injectRobotsMetaIntoHtml,
  isStagingEnvironment,
  resolveRobotsPolicy,
} from '../server/seoPolicy.ts';

interface SimulatedBucketRow {
  bucketKey: string;
  windowStartMs: number;
  requestCount: number;
  expiresAtMs: number;
}

/**
 * Simulates PostgreSQL's atomic row-locked `INSERT ... ON CONFLICT (bucket_key) DO UPDATE`
 * semantics across multiple Express application instances.
 */
function createAtomicPostgresRateLimitSimulator(): {
  pool: SharedRateLimitPool;
  buckets: Map<string, SimulatedBucketRow>;
  expireAll: () => void;
} {
  const buckets = new Map<string, SimulatedBucketRow>();
  const keyLocks = new Map<string, Promise<void>>();

  async function withKeyLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = keyLocks.get(key) || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    keyLocks.set(key, next);
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (keyLocks.get(key) === next) {
        keyLocks.delete(key);
      }
    }
  }

  const pool: SharedRateLimitPool = {
    async query<T extends Record<string, unknown>>(text: string, values: unknown[] = []) {
      if (text.includes('DELETE FROM public.rate_limit_buckets')) {
        const now = Date.now();
        for (const [k, row] of buckets.entries()) {
          if (row.expiresAtMs < now - 5 * 60 * 1000) {
            buckets.delete(k);
          }
        }
        return { rows: [] as T[] };
      }

      const bucketKey = String(values[0] || '');
      const windowMs = Number(values[1] || 60000);
      return withKeyLock(bucketKey, async () => {
        // Yield microtask to verify concurrency serialization works under parallel Promise.all bursts
        await Promise.resolve();
        const now = Date.now();
        const existing = buckets.get(bucketKey);
        let row: SimulatedBucketRow;
        if (!existing || existing.expiresAtMs <= now) {
          row = {
            bucketKey,
            windowStartMs: now,
            requestCount: 1,
            expiresAtMs: now + windowMs,
          };
        } else {
          row = {
            bucketKey,
            windowStartMs: existing.windowStartMs,
            requestCount: existing.requestCount + 1,
            expiresAtMs: existing.expiresAtMs,
          };
        }
        buckets.set(bucketKey, row);
        const retryAfterSeconds = Math.max(1, Math.ceil((row.expiresAtMs - now) / 1000));
        return {
          rows: [
            {
              request_count: row.requestCount,
              retry_after_seconds: retryAfterSeconds,
            } as unknown as T,
          ],
        };
      });
    },
  };

  return {
    pool,
    buckets,
    expireAll: () => {
      const past = Date.now() - 1000;
      for (const row of buckets.values()) {
        row.expiresAtMs = past;
      }
    },
  };
}

async function runSharedRateLimitTests() {
  console.log('1. Verifying shared PostgreSQL atomic rate limiting across multiple instances & bursts...');
  const sim = createAtomicPostgresRateLimitSimulator();

  // Direct atomic concurrency test + window reset check
  const directBurst = await Promise.all(
    Array.from({ length: 15 }, () =>
      consumePostgresRateLimitBucket(sim.pool, 'direct:burst-ip', 10, 60_000)
    )
  );
  assert.equal(directBurst.filter((r) => r.allowed).length, 10);
  assert.equal(directBurst.filter((r) => !r.allowed).length, 5);

  sim.expireAll();
  const afterExpire = await consumePostgresRateLimitBucket(sim.pool, 'direct:burst-ip', 10, 60_000);
  assert.equal(afterExpire.allowed, true);
  assert.equal(afterExpire.requestCount, 1);

  // Fail-safe behavior when configured PostgreSQL errors on sensitive vs non-sensitive endpoints
  const failingPool: SharedRateLimitPool = {
    async query() {
      throw new Error('ECONNREFUSED simulated Postgres outage');
    },
  };
  const failClosedRes = await checkRateLimitShared('login:198.51.100.1', 20, 900_000, {
    pool: failingPool,
    failClosed: true,
  });
  assert.equal(failClosedRes.allowed, false);
  assert.equal(failClosedRes.backend, 'fail-closed');
  assert.ok(failClosedRes.retryAfterSeconds >= 1);

  const nonSensitiveFallback = await checkRateLimitShared('qr:user-1', 60, 60_000, {
    pool: failingPool,
    failClosed: false,
  });
  assert.equal(nonSensitiveFallback.allowed, true);
  assert.equal(nonSensitiveFallback.backend, 'memory');

  // Boot TWO independent Express app instances sharing the same PG rate-limit pool
  const tmpDirA = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-rl-a-'));
  const savedEnv = { ...process.env };
  let serverA: Server | null = null;
  let serverB: Server | null = null;

  try {
    process.env.LITTLE_MOMENTS_DATA_DIR = tmpDirA;
    process.env.DATABASE_URL = '';
    process.env.PGHOST = '';
    process.env.POSTGRES_HOST = '';
    process.env.SUPABASE_URL = '';
    process.env.SUPABASE_SERVICE_ROLE_KEY = '';
    process.env.S3_BUCKET = '';
    process.env.RAILWAY_VOLUME_MOUNT_PATH = '';

    setSharedRateLimitPoolForTests(sim.pool);
    const { createApiApp } = await import('../server/app.ts');
    const appA = await createApiApp();
    const appB = await createApiApp();

    serverA = await new Promise<Server>((resolve) => {
      const s = appA.listen(0, '127.0.0.1', () => resolve(s));
    });
    serverB = await new Promise<Server>((resolve) => {
      const s = appB.listen(0, '127.0.0.1', () => resolve(s));
    });

    const addrA = serverA.address();
    const addrB = serverB.address();
    if (!addrA || typeof addrA === 'string' || !addrB || typeof addrB === 'string') {
      throw new Error('Failed to bind ephemeral ports');
    }
    const urlA = `http://127.0.0.1:${addrA.port}`;
    const urlB = `http://127.0.0.1:${addrB.port}`;

    // Burst 24 concurrent login attempts from the same IP across Instance A (12) and Instance B (12).
    // Shared login limit is 20 per 15m, so across BOTH instances combined: exactly 20 must reach 401 and 4 must get 429!
    const sharedIp = '203.0.113.77';
    const burstResponses = await Promise.all(
      Array.from({ length: 24 }, (_, idx) => {
        const target = idx % 2 === 0 ? urlA : urlB;
        return fetch(`${target}/api/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Forwarded-For': sharedIp,
          },
          body: JSON.stringify({
            email: 'nonexistent@example.com',
            password: 'WrongPassword123!',
          }),
        });
      })
    );

    const statuses = burstResponses.map((r) => r.status);
    assert.equal(statuses.filter((s) => s === 401).length, 20);
    assert.equal(statuses.filter((s) => s === 429).length, 4);
    const throttled = burstResponses.find((r) => r.status === 429);
    assert.ok(Number(throttled?.headers.get('retry-after') || '0') >= 1);

    // Per-token wedding guest upload isolation across Instance A & Instance B (limit 15 per token+IP)
    const guestIp = '203.0.113.88';
    const tokenBurst = await Promise.all(
      Array.from({ length: 17 }, (_, idx) => {
        const target = idx % 2 === 0 ? urlA : urlB;
        return fetch(`${target}/api/public/wedding-share/shared-token-alpha/contributions`, {
          method: 'POST',
          headers: {
            'X-Requested-With': 'XMLHttpRequest',
            'X-Forwarded-For': guestIp,
          },
        });
      })
    );
    const token429s = tokenBurst.filter((r) => r.status === 429).length;
    assert.equal(token429s, 2, '16th and 17th requests on same token+IP must hit per-token limit (15)');

    // Different token & IP on Instance B remains unaffected
    const otherGuestRes = await fetch(
      `${urlB}/api/public/wedding-share/shared-token-beta/contributions`,
      {
        method: 'POST',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          'X-Forwarded-For': '203.0.113.89',
        },
      }
    );
    assert.notEqual(otherGuestRes.status, 429);

    // Outage fail-closed check on sensitive login endpoint via live HTTP
    setSharedRateLimitPoolForTests(failingPool);
    const outageLogin = await fetch(`${urlA}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-Forwarded-For': '203.0.113.99',
      },
      body: JSON.stringify({ email: 'a@b.com', password: 'Password123!' }),
    });
    assert.equal(outageLogin.status, 429);
  } finally {
    setSharedRateLimitPoolForTests(undefined);
    if (serverA) await new Promise<void>((resolve) => serverA!.close(() => resolve()));
    if (serverB) await new Promise<void>((resolve) => serverB!.close(() => resolve()));
    process.env = savedEnv;
    fs.rmSync(tmpDirA, { recursive: true, force: true });
  }
}

async function runSeoRobotsPolicyTests() {
  console.log('2. Verifying environment-specific SEO / X-Robots-Tag & index.html policies...');

  // Static index.html must not hardcode noindex blocking Production public pages
  const indexHtmlPath = path.resolve(process.cwd(), 'index.html');
  const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  assert.equal(/<meta\s+name=["']robots["'][^>]*noindex/i.test(indexHtml), false);
  const injectedProd = injectRobotsMetaIntoHtml(indexHtml, 'index, follow');
  assert.ok(injectedProd.includes('<meta name="robots" content="index, follow" />'));
  const injectedStaging = injectRobotsMetaIntoHtml(indexHtml, 'noindex, nofollow, noarchive');
  assert.ok(injectedStaging.includes('<meta name="robots" content="noindex, nofollow, noarchive" />'));

  // Unit policy matrix: Staging (Railway subdomain & explicit staging env)
  const stagingSubdomainEnv = {
    NODE_ENV: 'production',
    APP_URL: 'https://storynora.up.railway.app',
  } as unknown as NodeJS.ProcessEnv;
  assert.equal(isStagingEnvironment('storynora.up.railway.app', stagingSubdomainEnv), true);
  assert.equal(resolveRobotsPolicy('/', 'storynora.up.railway.app', stagingSubdomainEnv), 'noindex, nofollow, noarchive');
  assert.equal(resolveRobotsPolicy('/demo/advent-calendar', 'storynora.up.railway.app', stagingSubdomainEnv), 'noindex, nofollow, noarchive');

  const explicitStagingEnv = {
    NODE_ENV: 'production',
    RAILWAY_ENVIRONMENT_NAME: 'staging',
    APP_URL: 'https://staging.storynora.app',
  } as unknown as NodeJS.ProcessEnv;
  assert.equal(isStagingEnvironment('staging.storynora.app', explicitStagingEnv), true);
  assert.equal(resolveRobotsPolicy('/', 'staging.storynora.app', explicitStagingEnv), 'noindex, nofollow, noarchive');

  // Unit policy matrix: Production custom domain
  const prodEnv = {
    NODE_ENV: 'production',
    RAILWAY_ENVIRONMENT_NAME: 'production',
    APP_URL: 'https://storynora.app',
  } as unknown as NodeJS.ProcessEnv;
  assert.equal(isStagingEnvironment('storynora.app', prodEnv), false);
  assert.equal(resolveRobotsPolicy('/', 'storynora.app', prodEnv), 'index, follow');
  assert.equal(resolveRobotsPolicy('/demo/advent-calendar', 'storynora.app', prodEnv), 'index, follow');
  assert.equal(resolveRobotsPolicy('/demo/weddings-pregnancy', 'storynora.app', prodEnv), 'index, follow');
  assert.equal(resolveRobotsPolicy('/demos/memory-wall', 'storynora.app', prodEnv), 'index, follow');

  // Production private & API routes must ALWAYS stay noindex, nofollow, noarchive
  for (const privatePath of [
    '/api/health',
    '/api/public/calendar',
    '/workspace',
    '/workspace/exp-1',
    '/admin',
    '/admin/settings',
    '/invite/secret-token',
    '/wedding-share/guest-token',
    '/memory-wall/wall-1',
    '/experience/exp-1',
    '/memories',
    '/calendar',
    '/login',
    '/signup',
    '/forgot-password',
    '/reset-password',
  ]) {
    assert.equal(
      resolveRobotsPolicy(privatePath, 'storynora.app', prodEnv),
      'noindex, nofollow, noarchive',
      `Expected noindex for production private path ${privatePath}`
    );
  }

  // Live Express HTTP verification in both Staging and Production configurations
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-seo-audit-'));
  const savedEnv = { ...process.env };
  let server: Server | null = null;
  try {
    process.env.LITTLE_MOMENTS_DATA_DIR = tmpDir;
    process.env.DATABASE_URL = '';
    process.env.PGHOST = '';
    process.env.POSTGRES_HOST = '';
    process.env.SUPABASE_URL = '';
    process.env.SUPABASE_SERVICE_ROLE_KEY = '';
    process.env.S3_BUCKET = '';
    process.env.RAILWAY_VOLUME_MOUNT_PATH = '';
    process.env.NODE_ENV = 'production';
    process.env.RAILWAY_ENVIRONMENT_NAME = 'production';
    process.env.APP_URL = 'https://storynora.app';
    delete process.env.SEO_ALLOW_INDEXING;

    const { createApiApp } = await import('../server/app.ts');
    const app = await createApiApp();
    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind port');
    const port = addr.port;

    const sendRawGet = (
      reqPath: string,
      hostHeader: string
    ): Promise<{ status: number; robotsTag: string | undefined; body: string }> =>
      new Promise((resolve, reject) => {
        const req = http.request(
          {
            hostname: '127.0.0.1',
            port,
            path: reqPath,
            method: 'GET',
            headers: { Host: hostHeader },
          },
          (res) => {
            const chunks: Buffer[] = [];
            res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
            res.on('end', () => {
              const rawHeader = res.headers['x-robots-tag'];
              resolve({
                status: res.statusCode || 0,
                robotsTag: Array.isArray(rawHeader) ? rawHeader.join(', ') : rawHeader,
                body: Buffer.concat(chunks).toString('utf8'),
              });
            });
          }
        );
        req.on('error', reject);
        req.end();
      });

    // Production public route on custom host -> index, follow
    const prodRoot = await sendRawGet('/', 'storynora.app');
    assert.equal(prodRoot.robotsTag, 'index, follow');

    const prodDemo = await sendRawGet('/demo/advent-calendar', 'storynora.app');
    assert.equal(prodDemo.robotsTag, 'index, follow');

    // Production private/API routes -> noindex, nofollow, noarchive
    for (const pathItem of [
      '/workspace',
      '/invite/secret',
      '/wedding-share/token-1',
      '/memory-wall/123',
      '/experience/456',
      '/api/health',
      '/api/public/calendar',
    ]) {
      const resp = await sendRawGet(pathItem, 'storynora.app');
      assert.equal(
        resp.robotsTag,
        'noindex, nofollow, noarchive',
        `Live HTTP check failed for ${pathItem}`
      );
    }

    // Staging host override (e.g. storynora.up.railway.app) -> always noindex even on /
    const railwayStagingRoot = await sendRawGet('/', 'storynora.up.railway.app');
    assert.equal(railwayStagingRoot.robotsTag, 'noindex, nofollow, noarchive');

    // Verify /api/public/calendar exposes neutral non-personal landing metadata only
    const publicCalResp = await sendRawGet('/api/public/calendar', 'storynora.app');
    assert.ok(!publicCalResp.body.includes('Oliver'));
    assert.ok(publicCalResp.body.includes('STORYNORA'));
  } finally {
    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    process.env = savedEnv;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  await runSharedRateLimitTests();
  await runSeoRobotsPolicyTests();
  console.log('ALL SHARED RATE-LIMIT CONCURRENCY & ENVIRONMENT SEO POLICY CHECKS PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
