import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import bcrypt from 'bcryptjs';
import { types as pgTypes } from 'pg';
import { sortAndLoadMigrationFiles } from '../scripts/migrate.ts';
import {
  hasPersistentVolumeConfigured,
  isValidPostgresConnectionString,
  resolvePersistentDataDir,
  resolvePostgresConnectionString,
  resolvePostgresSslOption,
  resolveRuntimeStorageMode,
  resolveS3Config,
  resolveSupabaseAnonKey,
  resolveSupabaseServiceKey,
  resolveSupabaseUrl,
  resolveJwtSecret,
} from '../server/env.ts';
import { checkPostgresHealthStatus } from '../server/migrate.ts';
import {
  compileWhereClause,
  normalizePgRow,
  parsePostgrestOrExpression,
  serializeParamValue,
  verifyPasswordCompat,
} from '../server/pgBackend.ts';
import {
  createRailwayObjectStorageAdapter,
  resolveSafeVolumeStoragePath,
  sanitizeObjectKey,
} from '../server/s3Storage.ts';

async function main() {
  console.log('1. Verifying deterministic SQL migration sort order, 015 & checksums...');
  const migDir = path.resolve(process.cwd(), 'supabase', 'migrations');
  const ordered = sortAndLoadMigrationFiles(migDir);
  assert.ok(ordered.length >= 15, `Expected >=15 migrations, found ${ordered.length}`);

  const idxThemes = ordered.findIndex((m) => m.filename === '006_themes_and_backgrounds.sql');
  const idxResp = ordered.findIndex((m) => m.filename === '006_responsive_images_and_variants.sql');
  const idx014 = ordered.findIndex((m) => m.filename === '014_rls_storage_and_infra_hardening.sql');
  const idx015 = ordered.findIndex((m) => m.filename === '015_railway_pg_auth_and_recovery.sql');
  const idx017 = ordered.findIndex((m) => m.filename === '017_wedding_qr_guest_sharing.sql');
  const idx018 = ordered.findIndex((m) => m.filename === '018_shared_rate_limits_and_security.sql');
  const idx019 = ordered.findIndex((m) => m.filename === '019_guest_invite_reactions_and_notes.sql');
  assert.ok(idxThemes !== -1 && idxResp !== -1 && idxThemes < idxResp, '006 themes must sort before 006 responsive');
  assert.ok(idx014 !== -1 && idx015 > idx014, '015_railway_pg_auth_and_recovery.sql must run after 014');
  assert.ok(idx017 !== -1 && idx018 > idx017, '018_shared_rate_limits_and_security.sql must run after 017');
  assert.ok(idx018 !== -1 && idx019 > idx018, '019_guest_invite_reactions_and_notes.sql must run after 018');

  const sql015 = fs.readFileSync(ordered[idx015].fullPath, 'utf8');
  assert.ok(sql015.includes('CREATE TABLE IF NOT EXISTS public.password_reset_tokens'));
  assert.ok(sql015.includes('CREATE TABLE IF NOT EXISTS public.pdf_exports'));
  assert.ok(sql015.includes('ENABLE ROW LEVEL SECURITY'));

  const sql018 = fs.readFileSync(ordered[idx018].fullPath, 'utf8');
  assert.ok(sql018.includes('CREATE TABLE IF NOT EXISTS public.rate_limit_buckets'));
  assert.ok(sql018.includes('ENABLE ROW LEVEL SECURITY'));

  const sql019 = fs.readFileSync(ordered[idx019].fullPath, 'utf8');
  assert.ok(sql019.includes('author_member_id'));
  assert.ok(sql019.includes('uq_resource_reactions_member_entry'));

  console.log('2. Verifying Railway PG private network SSL, Volume & S3 env resolution...');
  const origEnv = { ...process.env };
  try {
    process.env.DATABASE_URL = 'postgresql://postgres:secret@base:5432/postgres';
    assert.equal(isValidPostgresConnectionString(process.env.DATABASE_URL), false);

    // Railway internal DNS auto-disables SSL; public proxies require TLS
    delete process.env.POSTGRES_SSL_MODE;
    const railwayInternal = 'postgresql://postgres:pw@postgres.railway.internal:5432/railway';
    assert.equal(resolvePostgresSslOption(railwayInternal), false);

    const railwayExternal = 'postgresql://postgres:pw@roundhouse.proxy.rlwy.net:12345/railway';
    assert.deepEqual(resolvePostgresSslOption(railwayExternal), { rejectUnauthorized: false });

    delete process.env.DATABASE_URL;
    delete process.env.ADVENT_POSTGRES_URL;
    delete process.env.ADVENT_POSTGRES_URL_NON_POOLING;
    delete process.env.ADVENT_POSTGRES_PRISMA_URL;
    process.env.PGHOST = 'postgres.railway.internal';
    process.env.PGPASSWORD = 'pg-password';
    process.env.PGDATABASE = 'railway';
    const pgResolved = resolvePostgresConnectionString();
    assert.ok(pgResolved?.includes('postgres.railway.internal'));
    assert.ok(pgResolved?.includes('sslmode=disable'));

    // Storage mode precedence: supabase -> s3 -> volume -> local
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.ADVENT_SUPABASE_PROJECT_REF;
    delete process.env.NEXT_PUBLIC_ADVENT_SUPABASE_URL;
    delete process.env.S3_BUCKET;
    delete process.env.S3_ACCESS_KEY_ID;
    delete process.env.S3_SECRET_ACCESS_KEY;
    delete process.env.RAILWAY_VOLUME_MOUNT_PATH;
    delete process.env.LITTLE_MOMENTS_DATA_DIR;
    assert.equal(resolveRuntimeStorageMode(), 'local');
    assert.equal(hasPersistentVolumeConfigured(), false);

    process.env.RAILWAY_VOLUME_MOUNT_PATH = '/tmp/lm-test-vol';
    assert.equal(hasPersistentVolumeConfigured(), true);
    assert.equal(resolveRuntimeStorageMode(), 'volume');
    assert.equal(resolvePersistentDataDir(), path.join('/tmp/lm-test-vol', 'little-moments'));

    process.env.S3_BUCKET = 'advent-photos-staging';
    process.env.S3_ENDPOINT = 'https://storage.railway.app';
    process.env.S3_ACCESS_KEY_ID = 'key-id';
    process.env.S3_SECRET_ACCESS_KEY = 'secret-key';
    assert.ok(resolveS3Config()?.bucket === 'advent-photos-staging');
    assert.equal(resolveRuntimeStorageMode(), 's3');

    process.env.SUPABASE_URL = 'https://api.example.com';
    process.env.SUPABASE_ANON_KEY = 'anon-key-test';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key-test';
    process.env.SUPABASE_JWT_SECRET = 'jwt-secret-test';
    assert.equal(resolveSupabaseUrl(), 'https://api.example.com');
    assert.equal(resolveSupabaseAnonKey(), 'anon-key-test');
    assert.equal(resolveSupabaseServiceKey(), 'service-key-test');
    assert.equal(resolveJwtSecret(), 'jwt-secret-test');
  } finally {
    process.env = origEnv;
  }

  console.log('3. Verifying SQL query compiler, JSONB serialization & bcrypt/scrypt compat...');
  const params: unknown[] = [];
  const orSql = parsePostgrestOrExpression(
    'resource_role.in.(editor,viewer),invited_email.ilike.*family@example.com*,revoked_at.is.null',
    params
  );
  assert.ok(orSql.includes('"resource_role" IN ($1, $2)'));
  assert.ok(orSql.includes('"invited_email" ILIKE $3'));
  assert.ok(orSql.includes('"revoked_at" IS NULL'));
  assert.deepEqual(params, ['editor', 'viewer', '%family@example.com%']);

  const whereParams: unknown[] = [];
  const whereSql = compileWhereClause(
    [
      { type: 'eq', column: 'id', value: '00000000-0000-0000-0000-000000000001' },
      { type: 'in', column: 'status', value: ['published', 'scheduled'] },
    ],
    whereParams
  );
  assert.equal(whereSql, ' WHERE "id" = $1 AND "status" IN ($2, $3)');
  assert.equal(serializeParamValue({ theme: 'warm' }), '{"theme":"warm"}');
  assert.equal(serializeParamValue(['a', 'b']), '["a","b"]');

  const parsedDate = pgTypes.getTypeParser(1082)('2026-12-08');
  assert.equal(parsedDate, '2026-12-08');
  const parsedDateIso = pgTypes.getTypeParser(1082)('2026-12-01T00:00:00.000Z');
  assert.equal(parsedDateIso, '2026-12-01');
  const parsedTsTz = pgTypes.getTypeParser(1184)('2026-12-08 11:52:00+00') as string;
  assert.equal(typeof parsedTsTz, 'string');
  assert.equal(parsedTsTz.slice(0, 10), '2026-12-08');
  const normalizedPg = normalizePgRow<Record<string, unknown>>({
    id: 'cal-1',
    updated_at: new Date('2026-12-08T11:52:00.000Z'),
    created_at: new Date('2026-12-01T00:00:00.000Z'),
  });
  assert.equal(typeof normalizedPg.updated_at, 'string');
  assert.equal((normalizedPg.updated_at as string).slice(0, 10), '2026-12-08');

  const bcryptHash = bcrypt.hashSync('MyFamilySecret!2026', 8);
  assert.equal(verifyPasswordCompat('MyFamilySecret!2026', bcryptHash), true);
  assert.equal(verifyPasswordCompat('WrongPassword', bcryptHash), false);

  console.log('4. Verifying Railway Volume Object Storage + Signed Range streaming + Recovery flow...');
  const tmpVolDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-railway-vol-'));
  const savedEnv = { ...process.env };
  let server: Server | null = null;
  try {
    process.env.LITTLE_MOMENTS_DATA_DIR = '';
    process.env.RAILWAY_VOLUME_MOUNT_PATH = tmpVolDir;
    process.env.DATABASE_URL = '';
    process.env.PGHOST = '';
    process.env.POSTGRES_HOST = '';
    process.env.ADVENT_POSTGRES_URL = '';
    process.env.S3_BUCKET = '';
    process.env.SUPABASE_URL = '';
    process.env.SUPABASE_SERVICE_ROLE_KEY = '';
    process.env.ADVENT_SUPABASE_PROJECT_REF = '';
    process.env.NEXT_PUBLIC_ADVENT_SUPABASE_URL = '';

    // Path traversal rejection check
    assert.throws(() => sanitizeObjectKey('../etc/passwd'));
    assert.throws(() => resolveSafeVolumeStoragePath('advent-photos', '../../secrets.json'));

    const storage = createRailwayObjectStorageAdapter();
    const payload = Buffer.from('0123456789ABCDEF-LITTLE-MOMENTS-BINARY', 'utf8');
    const up = await storage.from('advent-photos').upload('cal-1/sample.bin', payload, {
      upsert: true,
      contentType: 'application/octet-stream',
    });
    assert.equal(up.error, null);

    const listed = await storage.from('advent-photos').list('cal-1');
    assert.equal(listed.error, null);
    assert.equal(listed.data?.some((f) => f.name === 'sample.bin'), true);

    const signed = await storage.from('advent-photos').createSignedUrl('cal-1/sample.bin', 120);
    assert.ok(signed.data?.signedUrl.startsWith('/api/media/volume-object?'));

    const health = await checkPostgresHealthStatus();
    assert.equal(health.dbConfigured, false);
    assert.equal(health.dbConnected, null);
    assert.equal(health.schemaReady, true);

    const { createApiApp } = await import('../server/app.ts');
    const { repository } = await import('../server/store.ts');
    const app = await createApiApp();
    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind ephemeral server');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Verify /api/health reflects 'volume' mode
    const healthResp = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthResp.status, 200);
    const healthJson = (await healthResp.json()) as Record<string, unknown>;
    assert.equal(healthJson.storage, 'volume');
    assert.equal(healthJson.dbBackend, 'local');

    // Verify signed volume object endpoint + HTTP 206 Partial Content byte range
    const fullObjResp = await fetch(`${baseUrl}${signed.data!.signedUrl}`);
    assert.equal(fullObjResp.status, 200);
    assert.equal(await fullObjResp.text(), payload.toString('utf8'));

    const rangeResp = await fetch(`${baseUrl}${signed.data!.signedUrl}`, {
      headers: { Range: 'bytes=0-9' },
    });
    assert.equal(rangeResp.status, 206);
    assert.equal(rangeResp.headers.get('content-range'), `bytes 0-9/${payload.length}`);
    assert.equal(await rangeResp.text(), '0123456789');

    // Verify tampered signature rejected
    const badSigResp = await fetch(`${baseUrl}${signed.data!.signedUrl}tamper`);
    assert.equal(badSigResp.status, 403);

    // Verify Railway-native Forgot Password + Reset Token flow
    const setupResp = await fetch(`${baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        fullName: 'Railway Owner',
        email: 'owner@railway-test.local',
        password: 'InitialPassword!2026',
      }),
    });
    assert.equal(setupResp.status, 201);

    delete process.env.RESEND_API_KEY;
    const unconfiguredForgot = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ email: 'owner@railway-test.local' }),
    });
    assert.equal(unconfiguredForgot.status, 503);

    process.env.RESEND_API_KEY = 're_test_key_local';
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === 'https://api.resend.com/emails') {
        return new Response(JSON.stringify({ id: 'email_test_1' }), { status: 200 });
      }
      return realFetch(input, init);
    }) as typeof fetch;
    try {
      const forgotResp = await realFetch(`${baseUrl}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ email: 'owner@railway-test.local' }),
      });
      assert.equal(forgotResp.status, 200);
    } finally {
      globalThis.fetch = realFetch;
      delete process.env.RESEND_API_KEY;
    }

    const issued = await repository.createPasswordResetToken('owner@railway-test.local');
    assert.equal(issued.issued, true);
    assert.ok(issued.rawToken && issued.rawToken.length >= 20);

    const recoverResp = await fetch(`${baseUrl}/api/auth/recover-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        token: issued.rawToken,
        newPassword: 'UpdatedPassword!2026',
      }),
    });
    assert.equal(recoverResp.status, 200);

    // Reusing consumed token must fail
    const reuseResp = await fetch(`${baseUrl}/api/auth/recover-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        token: issued.rawToken,
        newPassword: 'AnotherPassword!2026',
      }),
    });
    assert.equal(reuseResp.status, 400);

    // Login succeeds with updated password and fails with old password
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ email: 'owner@railway-test.local', password: 'InitialPassword!2026' }),
    });
    assert.equal(badLogin.status, 401);

    const okLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ email: 'owner@railway-test.local', password: 'UpdatedPassword!2026' }),
    });
    assert.equal(okLogin.status, 200);
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    process.env = savedEnv;
    fs.rmSync(tmpVolDir, { recursive: true, force: true });
  }

  console.log('5. Verifying Railway infrastructure files, scripts & archive layout...');
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'scripts', 'backup-postgres.sh')));
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'scripts', 'restore-postgres.sh')));
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'scripts', 'verify-staging.sh')));
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'infra', 'archive', 'hetzner-vps', 'README.md')));
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'infra', 'supabase-vps', 'docker-compose.yml')), false);
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'docs', 'RAILWAY_ARCHITECTURE_MIGRATION.md')));
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'docs', 'RAILWAY_STAGING_AND_PRODUCTION.md')));

  const migrateScript = fs.readFileSync(path.resolve(process.cwd(), 'scripts', 'migrate.ts'), 'utf8');
  assert.ok(migrateScript.includes("to_regprocedure('storage.foldername(text)')"));
  assert.ok(migrateScript.includes('CREATE FUNCTION storage.foldername(name text)'));
  assert.ok(migrateScript.includes('017_wedding_qr_guest_sharing.sql'));
  assert.ok(migrateScript.includes('018_shared_rate_limits_and_security.sql'));
  assert.ok(migrateScript.includes('019_guest_invite_reactions_and_notes.sql'));

  const verifyScript = fs.readFileSync(path.resolve(process.cwd(), 'scripts', 'verify-migration.ts'), 'utf8');
  assert.ok(verifyScript.includes('015_railway_pg_auth_and_recovery.sql'));
  assert.ok(verifyScript.includes('017_wedding_qr_guest_sharing.sql'));
  assert.ok(verifyScript.includes('018_shared_rate_limits_and_security.sql'));
  assert.ok(verifyScript.includes('019_guest_invite_reactions_and_notes.sql'));
  assert.ok(verifyScript.includes('trg_protect_experience_columns_and_capsule'));
  assert.ok(verifyScript.includes('relrowsecurity'));

  console.log('ALL RAILWAY-ONLY INFRASTRUCTURE, AUTH, STORAGE & MIGRATION CHECKS PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
