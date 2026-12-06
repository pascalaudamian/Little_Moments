import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import bcrypt from 'bcryptjs';
import {
  resolveJwtSecret,
  resolvePersistentDataDir,
} from '../server/env.ts';
import { verifyPasswordCompat } from '../server/pgBackend.ts';
import {
  resolveSafeVolumeStoragePath,
  sanitizeObjectKey,
} from '../server/s3Storage.ts';
import {
  hashSecret,
  sha256Hex,
  signToken,
  verifySecret,
  verifyToken,
} from '../server/security.ts';

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-sec-audit-'));
  const savedEnv = { ...process.env };
  let server: Server | null = null;

  try {
    process.env.LITTLE_MOMENTS_DATA_DIR = tmpDir;
    process.env.RAILWAY_VOLUME_MOUNT_PATH = '';
    process.env.DATABASE_URL = '';
    process.env.PGHOST = '';
    process.env.POSTGRES_HOST = '';
    process.env.ADVENT_POSTGRES_URL = '';
    process.env.S3_BUCKET = '';
    process.env.SUPABASE_URL = '';
    process.env.SUPABASE_SERVICE_ROLE_KEY = '';
    process.env.ADVENT_SUPABASE_PROJECT_REF = '';
    process.env.NEXT_PUBLIC_ADVENT_SUPABASE_URL = '';
    process.env.SESSION_SECRET = 'audit-session-secret-0123456789abcdef0123456789abcdef';

    console.log('1. Verifying Supabase bcrypt ($2a$/$2b$) + scrypt hash compatibility & DoS length limits...');
    const rawPw = 'SupabaseMigratedPass!2026';
    const hash2b = bcrypt.hashSync(rawPw, 10);
    const hash2a = hash2b.replace(/^\$2b\$/, '$2a$');
    const scryptHash = hashSecret(rawPw);

    assert.equal(verifyPasswordCompat(rawPw, hash2b), true);
    assert.equal(verifyPasswordCompat(rawPw, hash2a), true);
    assert.equal(verifyPasswordCompat(rawPw, scryptHash), true);
    assert.equal(verifySecret(rawPw, scryptHash), true);
    assert.equal(verifyPasswordCompat('WrongPass', hash2a), false);
    assert.equal(verifyPasswordCompat('x'.repeat(600), hash2b), false);

    console.log('2. Verifying compatibility SQL schemas, RLS session controls & persistent secret dir...');
    const migrateSrc = fs.readFileSync(path.resolve(process.cwd(), 'scripts', 'migrate.ts'), 'utf8');
    assert.ok(migrateSrc.includes('instance_id UUID'));
    assert.ok(migrateSrc.includes('aud TEXT'));
    assert.ok(migrateSrc.includes('role TEXT'));
    assert.ok(migrateSrc.includes('raw_app_meta_data JSONB'));

    const sql015 = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase', 'migrations', '015_railway_pg_auth_and_recovery.sql'),
      'utf8'
    );
    assert.ok(sql015.includes('public.user_session_controls'));
    assert.ok(sql015.includes('public.revoked_tokens'));
    assert.ok(sql015.includes('REVOKE ALL ON public.user_session_controls FROM anon'));
    assert.ok(sql015.includes('REVOKE ALL ON public.revoked_tokens FROM anon'));

    process.env.RAILWAY_VOLUME_MOUNT_PATH = tmpDir;
    process.env.LITTLE_MOMENTS_DATA_DIR = '';
    assert.equal(resolvePersistentDataDir(), path.join(tmpDir, 'little-moments'));
    process.env.LITTLE_MOMENTS_DATA_DIR = tmpDir;
    process.env.RAILWAY_VOLUME_MOUNT_PATH = '';
    assert.ok(resolveJwtSecret().length >= 32);

    console.log('3. Booting ephemeral API server for live auth, session revocation, RBAC & media audit...');
    const { createApiApp } = await import('../server/app.ts');
    const { readLocalDb, writeLocalDb, repository, resolveSafeUploadPath } = await import('../server/store.ts');
    const app = await createApiApp();
    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind ephemeral server');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Register Owner A & User B (attempting role escalation on signup must still assign family_member)
    const regA = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        fullName: 'Owner Alice',
        email: 'alice@audit.local',
        password: 'AlicePassword!2026',
        acceptedTerms: true,
        role: 'admin',
      }),
    });
    assert.equal(regA.status, 201);
    const aliceData = (await regA.json()) as { token: string; user: { id: string; role: string } };
    assert.equal(aliceData.user.role, 'family_member');
    const tokenA1 = aliceData.token;

    const regB = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        fullName: 'Outsider Bob',
        email: 'bob@audit.local',
        password: 'BobPassword!2026',
        acceptedTerms: true,
      }),
    });
    assert.equal(regB.status, 201);
    const bobData = (await regB.json()) as { token: string; user: { id: string } };
    const tokenB = bobData.token;

    console.log('4. Testing invalid, expired, logged-out & password-reset session revocation...');
    // Invalid / expired tokens rejected
    const badAuth = await fetch(`${baseUrl}/api/account`, {
      headers: { Authorization: `Bearer ${tokenA1}tampered` },
    });
    assert.equal(badAuth.status, 401);

    const expiredToken = signToken(
      { sub: aliceData.user.id, email: 'alice@audit.local', role: 'family_member' },
      -60
    );
    assert.equal(verifyToken(expiredToken), null);
    const expiredAuth = await fetch(`${baseUrl}/api/account`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredAuth.status, 401);

    // Logout immediately revokes the presented Bearer token server-side
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA1}`,
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    assert.equal(logoutRes.status, 200);
    const afterLogout = await fetch(`${baseUrl}/api/account`, {
      headers: { Authorization: `Bearer ${tokenA1}` },
    });
    assert.equal(afterLogout.status, 401);

    // Re-login & acquire two sessions (A2, A3), then change password -> old tokens rejected, rotated token valid
    const loginA2Res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ email: 'alice@audit.local', password: 'AlicePassword!2026' }),
    });
    assert.equal(loginA2Res.status, 200);
    const { token: tokenA2 } = (await loginA2Res.json()) as { token: string };

    const loginA3Res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ email: 'alice@audit.local', password: 'AlicePassword!2026' }),
    });
    assert.equal(loginA3Res.status, 200);
    const { token: tokenA3 } = (await loginA3Res.json()) as { token: string };

    const resetPwRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA2}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        currentPassword: 'AlicePassword!2026',
        newPassword: 'AliceNewPass!2026',
      }),
    });
    assert.equal(resetPwRes.status, 200);
    const resetPwJson = (await resetPwRes.json()) as { ok: boolean; token?: string };
    assert.ok(resetPwJson.token);

    // Old sessions A2 & A3 are revoked, rotated token remains valid
    assert.equal(
      (await fetch(`${baseUrl}/api/account`, { headers: { Authorization: `Bearer ${tokenA2}` } })).status,
      401
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/account`, { headers: { Authorization: `Bearer ${tokenA3}` } })).status,
      401
    );
    const tokenA = resetPwJson.token!;
    assert.equal(
      (await fetch(`${baseUrl}/api/account`, { headers: { Authorization: `Bearer ${tokenA}` } })).status,
      200
    );

    console.log('5. Testing password recovery anti-enumeration, missing email config, expiry & single-use...');
    delete process.env.RESEND_API_KEY;
    const forgotNoKey = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ email: 'unknown@audit.local' }),
    });
    assert.equal(forgotNoKey.status, 503);

    process.env.RESEND_API_KEY = 're_audit_key';
    const capturedLinks: string[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === 'https://api.resend.com/emails') {
        const parsed = JSON.parse(String(init?.body || '{}')) as { html?: string };
        capturedLinks.push(parsed.html || '');
        return new Response(JSON.stringify({ id: 'mail_1' }), { status: 200 });
      }
      return realFetch(input, init);
    }) as typeof fetch;

    try {
      const unknownRes = await realFetch(`${baseUrl}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ email: 'nobody@audit.local' }),
      });
      assert.equal(unknownRes.status, 200);
      const unknownBody = (await unknownRes.json()) as { message: string };

      const knownRes = await realFetch(`${baseUrl}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ email: 'alice@audit.local' }),
      });
      assert.equal(knownRes.status, 200);
      const knownBody = (await knownRes.json()) as { message: string };
      assert.equal(knownBody.message, unknownBody.message);
      assert.equal(capturedLinks.length, 1);

      const m = /recoveryToken=([^"&]+)/.exec(capturedLinks[0] || '');
      assert.ok(m && m[1]);
      const recoveryToken = decodeURIComponent(m[1]);

      const recoverOk = await realFetch(`${baseUrl}/api/auth/recover-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ token: recoveryToken, newPassword: 'AliceRecovered!2026' }),
      });
      assert.equal(recoverOk.status, 200);

      // Token A issued before recovery must now be invalidated!
      const oldAfterRecover = await realFetch(`${baseUrl}/api/account`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(oldAfterRecover.status, 401);

      // Reusing recovery token fails
      const reuse = await realFetch(`${baseUrl}/api/auth/recover-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ token: recoveryToken, newPassword: 'AliceRecovered2!2026' }),
      });
      assert.equal(reuse.status, 400);

      // Expired recovery token rejected
      const expiredRec = await repository.createPasswordResetToken('alice@audit.local');
      assert.ok(expiredRec.rawToken);
      const dbSnap = readLocalDb();
      const targetRec = (dbSnap.passwordResetTokens || []).find(
        (t) => t.token_hash === sha256Hex(expiredRec.rawToken!)
      );
      assert.ok(targetRec);
      targetRec.expires_at = new Date(Date.now() - 60_000).toISOString();
      writeLocalDb(dbSnap);

      const expiredRecResp = await realFetch(`${baseUrl}/api/auth/recover-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ token: expiredRec.rawToken, newPassword: 'ShouldFail!2026' }),
      });
      assert.equal(expiredRecResp.status, 400);
    } finally {
      globalThis.fetch = realFetch;
      delete process.env.RESEND_API_KEY;
    }

    // Re-login Alice with recovered password
    const loginRecovered = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ email: 'alice@audit.local', password: 'AliceRecovered!2026' }),
    });
    assert.equal(loginRecovered.status, 200);
    const { token: aliceFreshToken } = (await loginRecovered.json()) as { token: string };

    console.log('6. Testing cross-tenant denial, editor/viewer privilege boundaries & media isolation...');
    const wallARes = await fetch(`${baseUrl}/api/memory-walls`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${aliceFreshToken}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ title: 'Alice Private Wall', access_mode: 'invite' }),
    });
    assert.equal(wallARes.status, 201);
    const wallAId = ((await wallARes.json()) as { memoryWall: { id: string } }).memoryWall.id;

    const wallBRes = await fetch(`${baseUrl}/api/memory-walls`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ title: 'Bob Wall', access_mode: 'invite' }),
    });
    assert.equal(wallBRes.status, 201);
    const wallBId = ((await wallBRes.json()) as { memoryWall: { id: string } }).memoryWall.id;

    // Cross-tenant access denied
    const bobReadsAlice = await fetch(`${baseUrl}/api/memory-walls/${wallAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    const bobReadsJson = (await bobReadsAlice.json()) as { requires_access?: boolean; entries?: unknown[] };
    assert.equal(bobReadsJson.requires_access, true);
    assert.equal((bobReadsJson.entries || []).length, 0);

    const bobDeletesAlice = await fetch(`${baseUrl}/api/memory-walls/${wallAId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}`, 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(bobDeletesAlice.status, 403);

    // Upload private PNG asset to Wall A
    const sharpMod = (await import('sharp')).default;
    const validPng = await sharpMod({
      create: { width: 4, height: 4, channels: 3, background: { r: 210, g: 140, b: 90 } },
    })
      .png()
      .toBuffer();
    const fd = new FormData();
    fd.append('file', new Blob([new Uint8Array(validPng)], { type: 'image/png' }), 'secret.png');
    fd.append('resourceType', 'memory_wall');
    fd.append('resourceId', wallAId);
    fd.append('expectedKind', 'image');

    const upA = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${aliceFreshToken}`, 'X-Requested-With': 'XMLHttpRequest' },
      body: fd,
    });
    assert.equal(upA.status, 201);
    const assetA = ((await upA.json()) as { asset: { id: string; signed_url: string } }).asset;

    // Tampered signed media URL & byte range checks
    assert.equal((await fetch(`${baseUrl}${assetA.signed_url}bad`)).status, 403);
    assert.equal((await fetch(`${baseUrl}${assetA.signed_url}`)).status, 200);
    assert.equal(
      (await fetch(`${baseUrl}${assetA.signed_url}`, { headers: { Range: 'bytes=999999-1000000' } })).status,
      416
    );
    assert.equal(
      (await fetch(`${baseUrl}${assetA.signed_url}`, { headers: { Range: 'bytes=-5--1' } })).status,
      200
    );

    // Bob uploading to Alice's wall must be 403
    const fdCross = new FormData();
    fdCross.append('file', new Blob([new Uint8Array(validPng)], { type: 'image/png' }), 'hack.png');
    fdCross.append('resourceType', 'memory_wall');
    fdCross.append('resourceId', wallAId);
    fdCross.append('expectedKind', 'image');
    const upCross = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}`, 'X-Requested-With': 'XMLHttpRequest' },
      body: fdCross,
    });
    assert.equal(upCross.status, 403);

    // Storage path traversal defenses
    assert.throws(() => sanitizeObjectKey('../passwd'));
    assert.throws(() => sanitizeObjectKey('a\\..\\b'));
    assert.throws(() => resolveSafeVolumeStoragePath('advent-photos', '../../db.json'));
    assert.throws(() => resolveSafeUploadPath('../../outside.txt'));

    // Bob attaching Alice's asset ID into Bob's wall fails (cross-resource media attachment rejected)
    const expBRes = await fetch(`${baseUrl}/api/experiences`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ experience_type: 'custom', title: 'Bob Experience' }),
    });
    assert.equal(expBRes.status, 201);
    const expBId = ((await expBRes.json()) as { experience: { id: string } }).experience.id;

    const crossAttach = await fetch(`${baseUrl}/api/experiences/${expBId}/entries`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        title: 'Stolen media attempt',
        body: 'Attempting cross-resource asset attach',
        media_items: [{ id: assetA.id, kind: 'image', url: assetA.signed_url }],
      }),
    });
    // Either rejected (400/403) OR stripped so assetA is NOT linked to Bob's experience
    if (crossAttach.ok) {
      const entryJson = (await crossAttach.json()) as { entry?: { media_items?: Array<{ id?: string }> } };
      const attachedIds = (entryJson.entry?.media_items || []).map((m) => m.id);
      assert.equal(attachedIds.includes(assetA.id), false);
    }

    // Viewer & Editor boundary tests on Wall B
    const viewerReg = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        fullName: 'Viewer Vera',
        email: 'vera@audit.local',
        password: 'VeraPassword!2026',
        acceptedTerms: true,
      }),
    });
    const viewerToken = ((await viewerReg.json()) as { token: string }).token;

    const editorReg = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        fullName: 'Editor Evan',
        email: 'evan@audit.local',
        password: 'EvanPassword!2026',
        acceptedTerms: true,
      }),
    });
    const editorToken = ((await editorReg.json()) as { token: string }).token;

    // Invite Vera as viewer, Evan as editor on Bob's Experience
    const invViewer = await fetch(`${baseUrl}/api/admin/invitations?experienceId=${expBId}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ invited_name: 'Vera', invited_role: 'viewer', max_uses: 1 }),
    });
    assert.equal(invViewer.status, 201);
    const invViewerToken = ((await invViewer.json()) as { rawToken: string }).rawToken;

    const invEditor = await fetch(`${baseUrl}/api/admin/invitations?experienceId=${expBId}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ invited_name: 'Evan', invited_role: 'editor', max_uses: 1 }),
    });
    assert.equal(invEditor.status, 201);
    const invEditorToken = ((await invEditor.json()) as { rawToken: string }).rawToken;

    assert.equal(
      (
        await fetch(`${baseUrl}/api/invite/${invViewerToken}/accept`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${viewerToken}`,
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ displayName: 'Vera' }),
        })
      ).status,
      200
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/invite/${invEditorToken}/accept`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${editorToken}`,
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ displayName: 'Evan' }),
        })
      ).status,
      200
    );

    // Viewer cannot add entry or upload media
    const viewerMut = await fetch(`${baseUrl}/api/experiences/${expBId}/entries`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${viewerToken}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ title: 'Viewer spam', body: 'Should fail' }),
    });
    assert.equal(viewerMut.status, 403);

    // Editor cannot delete owner's experience or mint owner invitations
    const editorDel = await fetch(`${baseUrl}/api/experiences/${expBId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${editorToken}`, 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(editorDel.status, 403);

    const editorInv = await fetch(`${baseUrl}/api/admin/invitations?experienceId=${expBId}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${editorToken}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ invited_name: 'Unauthorized', invited_role: 'editor' }),
    });
    assert.equal(editorInv.status, 403);

    console.log('ALL RAILWAY NATIVE AUTH, SESSION, RBAC & STORAGE SECURITY AUDIT TESTS PASSED.');
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    process.env = savedEnv;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
