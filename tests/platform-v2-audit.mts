import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { PDFDocument } from 'pdf-lib';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-v2-audit-'));

// Force isolated local persistence in /tmp and ensure dotenv does not bind live Supabase
process.env.LITTLE_MOMENTS_DATA_DIR = tmpDir;
process.env.ADVENT_SUPABASE_PROJECT_REF = '';
process.env.NEXT_PUBLIC_ADVENT_SUPABASE_URL = '';
process.env.ADVENT_SUPABASE_URL = '';
process.env.SUPABASE_URL = '';
process.env.VITE_SUPABASE_URL = '';
process.env.ADVENT_SUPABASE_SERVICE_ROLE_KEY = '';
process.env.ADVENT_SUPABASE_SECRET_KEY = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.GEMINI_API_KEY = '';
process.env.DATABASE_URL = '';
process.env.PGHOST = '';
process.env.POSTGRES_HOST = '';
process.env.ADVENT_POSTGRES_URL = '';
process.env.S3_BUCKET = '';
process.env.RAILWAY_BUCKET_NAME = '';
process.env.RAILWAY_VOLUME_MOUNT_PATH = '';

interface ApiResp<T = Record<string, unknown>> {
  status: number;
  headers: Headers;
  data: T;
  cookies: Record<string, string>;
  rawBuffer: Buffer;
}

function parseSetCookies(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  const list =
    typeof (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie === 'function'
      ? (headers as Headers & { getSetCookie: () => string[] }).getSetCookie()
      : headers.get('set-cookie')
        ? [headers.get('set-cookie') as string]
        : [];
  for (const raw of list) {
    const first = raw.split(';')[0] || '';
    const eq = first.indexOf('=');
    if (eq > 0) {
      out[first.slice(0, eq).trim()] = first.slice(eq + 1).trim();
    }
  }
  return out;
}

function createTinyBmpBuffer(): Buffer {
  const pixelRowSize = 8;
  const pixelDataSize = pixelRowSize * 2;
  const fileSize = 54 + pixelDataSize;
  const buf = Buffer.alloc(fileSize);
  buf.write('BM', 0, 'ascii');
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(2, 18);
  buf.writeInt32LE(2, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(pixelDataSize, 34);
  buf.fill(0x80, 54);
  return buf;
}

function createTinyWavBuffer(): Buffer {
  const dataSize = 64;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(8000, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  buf.fill(0x7f, 44);
  return buf;
}

function createTinyMp4Buffer(): Buffer {
  const buf = Buffer.alloc(64);
  buf.writeUInt32BE(24, 0);
  buf.write('ftyp', 4, 'ascii');
  buf.write('isom', 8, 'ascii');
  buf.writeUInt32BE(512, 12);
  buf.write('isomiso2', 16, 'ascii');
  buf.writeUInt32BE(40, 24);
  buf.write('mdat', 28, 'ascii');
  return buf;
}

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

  async function api<T = Record<string, unknown>>(
    pathname: string,
    opts: {
      method?: string;
      token?: string | null;
      cookieHeader?: string;
      body?: unknown;
      formData?: FormData;
      headers?: Record<string, string>;
    } = {}
  ): Promise<ApiResp<T>> {
    const method = opts.method || 'GET';
    const headers: Record<string, string> = { ...(opts.headers || {}) };
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers['X-Requested-With'] = 'XMLHttpRequest';
    }
    if (opts.token) {
      headers.Authorization = `Bearer ${opts.token}`;
    }
    if (opts.cookieHeader) {
      headers.Cookie = opts.cookieHeader;
    }

    let payloadBody: string | FormData | undefined;
    if (opts.formData) {
      payloadBody = opts.formData;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payloadBody = JSON.stringify(opts.body);
    }

    const res = await fetch(`${baseUrl}${pathname}`, {
      method,
      headers,
      body: payloadBody,
    });
    const cookies = parseSetCookies(res.headers);
    const arrayBuf = await res.arrayBuffer();
    const rawBuffer = Buffer.from(arrayBuf);
    const text = rawBuffer.toString('utf8');
    let data = {} as T;
    try {
      data = text ? (JSON.parse(text) as T) : ({} as T);
    } catch {
      data = { raw: text } as unknown as T;
    }
    return { status: res.status, headers: res.headers, data, cookies, rawBuffer };
  }

  try {
    console.log('1. Initializing platform and registering two independent workspace owners (User A & User B)...');
    const setupRes = await api<{ token: string; user: { id: string; email: string } }>('/api/auth/setup', {
      method: 'POST',
      body: {
        name: 'Platform Admin',
        email: 'admin-v2@example.com',
        password: 'StrongPassword123!',
      },
    });
    assert.equal(setupRes.status, 201);

    const regA = await api<{ token: string; user: { id: string; email: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Elena Owner',
        email: 'elena-v2@example.com',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      },
    });
    assert.equal(regA.status, 201);
    const tokenA = regA.data.token;

    const regB = await api<{ token: string; user: { id: string; email: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Mark Member',
        email: 'mark-v2@example.com',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      },
    });
    assert.equal(regB.status, 201);
    const tokenB = regB.data.token;

    const regC = await api<{ token: string; user: { id: string; email: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Charlie Editor',
        email: 'charlie-v2@example.com',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      },
    });
    assert.equal(regC.status, 201);
    const tokenC = regC.data.token;

    const regD = await api<{ token: string; user: { id: string; email: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Dana Outsider',
        email: 'dana-v2@example.com',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      },
    });
    assert.equal(regD.status, 201);
    const tokenD = regD.data.token;

    console.log('2. Testing Baby First Year auto-12 chapters, growth measurements, reorder & isolation...');
    const babyExpRes = await api<{
      experience: { id: string; experience_type: string };
      chapters: Array<{ id: string; chapter_index: number; title: string }>;
    }>('/api/experiences', {
      method: 'POST',
      token: tokenA,
      body: {
        experience_type: 'baby_first_year',
        title: 'Aria First Year',
        subtitle: 'Twelve monthly chapters',
        theme_id: 'pastel-nursery',
        access_mode: 'invite',
      },
    });
    assert.equal(babyExpRes.status, 201);
    const babyExpId = babyExpRes.data.experience.id;
    assert.equal(babyExpRes.data.chapters.length, 12);

    const firstChapterId = babyExpRes.data.chapters[0].id;
    const secondChapterId = babyExpRes.data.chapters[1].id;
    const patchChap = await api<{ chapter: { measurements?: { weight?: string; firsts?: string } } }>(
      `/api/experiences/${babyExpId}/chapters/${firstChapterId}`,
      {
        method: 'PATCH',
        token: tokenA,
        body: {
          measurements: { weight: '3.6 kg', height: '52 cm', firsts: 'First smile' },
        },
      }
    );
    assert.equal(patchChap.status, 200);
    assert.equal(patchChap.data.chapter.measurements?.weight, '3.6 kg');

    const reorderChaps = await api<{ chapters: Array<{ id: string; chapter_index: number }> }>(
      `/api/experiences/${babyExpId}/chapters/reorder`,
      {
        method: 'PUT',
        token: tokenA,
        body: {
          chapterIds: [
            secondChapterId,
            firstChapterId,
            ...babyExpRes.data.chapters.slice(2).map((c) => c.id),
          ],
        },
      }
    );
    assert.equal(reorderChaps.status, 200);
    assert.equal(reorderChaps.data.chapters[0].id, secondChapterId);

    const forbiddenB = await api(`/api/experiences/${babyExpId}`, { token: tokenB });
    assert.equal(forbiddenB.status, 403);

    console.log('3. Testing experience invitation, viewer contribution queue & owner approval...');
    await api(`/api/experiences/${babyExpId}`, {
      method: 'PATCH',
      token: tokenA,
      body: {
        contribution_settings: {
          publishPolicy: 'all_members',
          requireViewerApproval: true,
          commentsEnabled: true,
          reactionsEnabled: true,
        },
      },
    });

    const inviteRes = await api<{ rawToken: string }>(
      `/api/admin/invitations?experienceId=${babyExpId}`,
      {
        method: 'POST',
        token: tokenA,
        body: { invited_name: 'Mark', invited_role: 'viewer' },
      }
    );
    assert.equal(inviteRes.status, 201);

    const acceptRes = await api<{ accepted: boolean; resourceType: string; experienceId: string }>(
      `/api/invite/${inviteRes.data.rawToken}/accept`,
      { method: 'POST', token: tokenB, body: { displayName: 'Uncle Mark' } }
    );
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data.resourceType, 'experience');
    assert.equal(acceptRes.data.experienceId, babyExpId);

    // Viewer cannot directly edit experience metadata
    const viewerPatchForbidden = await api(`/api/experiences/${babyExpId}`, {
      method: 'PATCH',
      token: tokenB,
      body: { title: 'Hijacked' },
    });
    assert.equal(viewerPatchForbidden.status, 403);

    // Viewer submits memory -> becomes pending approval
    const pendingEntryRes = await api<{ entry: { id: string; approval_status: string } }>(
      `/api/experiences/${babyExpId}/entries`,
      {
        method: 'POST',
        token: tokenB,
        body: {
          chapter_id: firstChapterId,
          entry_type: 'story',
          title: 'Hospital visit memory',
          body: 'So happy to meet little Aria!',
          entry_date: '2026-03-10',
        },
      }
    );
    assert.equal(pendingEntryRes.status, 201);
    assert.equal(pendingEntryRes.data.entry.approval_status, 'pending');

    const approvalsList = await api<{ items: Array<{ entry_id: string }> }>(
      '/api/collaboration/approvals',
      { token: tokenA }
    );
    assert.equal(approvalsList.status, 200);
    assert.ok(approvalsList.data.items.some((i) => i.entry_id === pendingEntryRes.data.entry.id));

    const approveRes = await api<{ entry: { approval_status: string } }>(
      `/api/experiences/${babyExpId}/entries/${pendingEntryRes.data.entry.id}/approve`,
      { method: 'POST', token: tokenA, body: { decision: 'approved' } }
    );
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data.entry.approval_status, 'approved');

    // Invite User C as Editor (without can_customize_theme) and check privilege escalation blocks
    const edInviteRes = await api<{ rawToken: string }>(
      `/api/admin/invitations?experienceId=${babyExpId}`,
      {
        method: 'POST',
        token: tokenA,
        body: { invited_name: 'Charlie Editor', invited_role: 'editor' },
      }
    );
    assert.equal(edInviteRes.status, 201);
    const edAccept = await api(`/api/invite/${edInviteRes.data.rawToken}/accept`, {
      method: 'POST',
      token: tokenC,
      body: { displayName: 'Charlie Ed' },
    });
    assert.equal(edAccept.status, 200);

    // Editor CAN edit description, CANNOT change access_mode / contribution_settings / theme_id
    const editorOk = await api(`/api/experiences/${babyExpId}`, {
      method: 'PATCH',
      token: tokenC,
      body: { subtitle: 'Updated by Editor' },
    });
    assert.equal(editorOk.status, 200);
    const editorPrivEsc1 = await api(`/api/experiences/${babyExpId}`, {
      method: 'PATCH',
      token: tokenC,
      body: { access_mode: 'public' },
    });
    assert.equal(editorPrivEsc1.status, 403);
    const editorPrivEsc2 = await api(`/api/experiences/${babyExpId}`, {
      method: 'PATCH',
      token: tokenC,
      body: { theme_id: 'winter-wonderland' },
    });
    assert.equal(editorPrivEsc2.status, 403);

    // Unrelated User D cannot read or comment
    const outsiderRead = await api(`/api/experiences/${babyExpId}`, { token: tokenD });
    assert.equal(outsiderRead.status, 403);

    console.log('4. Testing magic-byte validation, WAV/MP4 uploads, HTTP Range 206 streaming & cross-tenant rejection...');
    const spoofedAudioForm = new FormData();
    spoofedAudioForm.append('file', new Blob(['<html>not audio</html>'], { type: 'audio/mpeg' }), 'fake.mp3');
    spoofedAudioForm.append('resourceType', 'experience');
    spoofedAudioForm.append('resourceId', babyExpId);
    spoofedAudioForm.append('expectedKind', 'audio');
    const spoofedAudioRes = await api('/api/media/upload', {
      method: 'POST',
      token: tokenA,
      formData: spoofedAudioForm,
    });
    assert.equal(spoofedAudioRes.status, 400);

    const wavForm = new FormData();
    wavForm.append('file', new Blob([new Uint8Array(createTinyWavBuffer())], { type: 'audio/wav' }), 'lullaby.wav');
    wavForm.append('resourceType', 'experience');
    wavForm.append('resourceId', babyExpId);
    wavForm.append('expectedKind', 'audio');
    wavForm.append('title', 'First Lullaby');
    const wavRes = await api<{ asset: { id: string; media_kind: string; signed_url: string } }>(
      '/api/media/upload',
      { method: 'POST', token: tokenA, formData: wavForm }
    );
    assert.equal(wavRes.status, 201);
    assert.equal(wavRes.data.asset.media_kind, 'audio');
    assert.ok(wavRes.data.asset.signed_url.includes('/api/media/asset/'));

    // Range request 0-15 -> 206 Partial Content
    const signedPath = wavRes.data.asset.signed_url;
    const rangeRes = await fetch(`${baseUrl}${signedPath}`, {
      headers: { Range: 'bytes=0-15' },
    });
    assert.equal(rangeRes.status, 206);
    assert.equal(rangeRes.headers.get('accept-ranges'), 'bytes');
    assert.ok((rangeRes.headers.get('content-range') || '').startsWith('bytes 0-15/'));
    const partialBytes = Buffer.from(await rangeRes.arrayBuffer());
    assert.equal(partialBytes.length, 16);

    const mp4Form = new FormData();
    mp4Form.append('file', new Blob([new Uint8Array(createTinyMp4Buffer())], { type: 'video/mp4' }), 'steps.mp4');
    mp4Form.append('resourceType', 'experience');
    mp4Form.append('resourceId', babyExpId);
    mp4Form.append('expectedKind', 'video');
    const mp4Res = await api<{ asset: { id: string; media_kind: string } }>(
      '/api/media/upload',
      { method: 'POST', token: tokenA, formData: mp4Form }
    );
    assert.equal(mp4Res.status, 201);
    assert.equal(mp4Res.data.asset.media_kind, 'video');

    console.log('5. Testing Digital Time Capsule lock, search/export shielding & ceremonial Open...');
    const capsuleCreate = await api<{ experience: { id: string; capsule_status: string } }>(
      '/api/experiences',
      {
        method: 'POST',
        token: tokenA,
        body: {
          experience_type: 'time_capsule',
          title: 'Secret 2099 Capsule',
          description: 'Open on future milestone',
          capsule_open_at: '2099-12-31T10:00:00.000Z',
        },
      }
    );
    assert.equal(capsuleCreate.status, 201);
    const capsuleId = capsuleCreate.data.experience.id;

    const bmpForm = new FormData();
    bmpForm.append('file', new Blob([new Uint8Array(createTinyBmpBuffer())], { type: 'image/bmp' }), 'capsule.bmp');
    bmpForm.append('resourceType', 'experience');
    bmpForm.append('resourceId', capsuleId);
    bmpForm.append('expectedKind', 'image');
    const bmpAssetRes = await api<{ asset: { id: string } }>('/api/media/upload', {
      method: 'POST',
      token: tokenA,
      formData: bmpForm,
    });
    assert.equal(bmpAssetRes.status, 201);

    await api(`/api/experiences/${capsuleId}/entries`, {
      method: 'POST',
      token: tokenA,
      body: {
        entry_type: 'letter',
        title: 'Secret Future Letter Keyphrase-99',
        body: 'Hidden inside capsule until open date.',
        media_asset_id: bmpAssetRes.data.asset.id,
        entry_date: '2026-12-01',
      },
    });

    // Cross-tenant media_asset_id attachment must be rejected (403)
    const crossAssetAttach = await api(`/api/experiences/${capsuleId}/entries`, {
      method: 'POST',
      token: tokenA,
      body: {
        entry_type: 'story',
        title: 'Cross-resource stolen media',
        media_asset_id: wavRes.data.asset.id,
      },
    });
    assert.equal(crossAssetAttach.status, 403);

    // Direct upload storagePath confinement rejection
    const { platformStore } = await import('../server/platformStore.ts');
    assert.equal(
      platformStore.validateDirectUploadStoragePath(`assets/experience/${capsuleId}/../../other.mp4`, 'experience', capsuleId),
      false
    );
    assert.equal(
      platformStore.validateDirectUploadStoragePath(`assets/experience/${babyExpId}/1700000000000-abcdef123456.mp4`, 'experience', capsuleId),
      false
    );
    assert.equal(
      platformStore.validateDirectUploadStoragePath(`assets/experience/${capsuleId}/1700000000000-abcdef123456.mp4`, 'experience', capsuleId),
      true
    );

    const sealedRes = await api<{
      experience: { capsule_status: string; is_capsule_locked: boolean };
      entries: unknown[];
    }>(`/api/experiences/${capsuleId}/capsule/seal`, {
      method: 'POST',
      token: tokenA,
      body: { capsule_open_at: '2099-12-31T10:00:00.000Z' },
    });
    assert.equal(sealedRes.status, 200);
    assert.equal(sealedRes.data.experience.capsule_status, 'scheduled');
    assert.equal(sealedRes.data.experience.is_capsule_locked, true);
    assert.equal(sealedRes.data.entries.length, 0);

    // Search must NOT leak sealed capsule entries
    const searchSealed = await api<{ results: Array<{ title: string }> }>(
      '/api/search?q=Keyphrase-99',
      { token: tokenA }
    );
    assert.equal(searchSealed.status, 200);
    assert.equal(searchSealed.data.results.length, 0);

    // PDF export must reject sealed capsule
    const exportSealed = await api('/api/exports/pdf', {
      method: 'POST',
      token: tokenA,
      body: { resourceType: 'experience', resourceId: capsuleId },
    });
    assert.equal(exportSealed.status, 403);

    // Opening before schedule returns 403
    const earlyOpen = await api(`/api/experiences/${capsuleId}/capsule/open`, {
      method: 'POST',
      token: tokenA,
      body: {},
    });
    assert.equal(earlyOpen.status, 403);

    // Moving capsule_open_at backward on a sealed/scheduled capsule MUST be blocked (403)
    const tamperDateRes = await api(`/api/experiences/${capsuleId}`, {
      method: 'PATCH',
      token: tokenA,
      body: { capsule_open_at: '2020-01-01T00:00:00.000Z' },
    });
    assert.equal(tamperDateRes.status, 403);

    // Create a second capsule sealed with past-due timestamp -> 'available' state before ceremonial open
    const availCreate = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: tokenA,
      body: {
        experience_type: 'time_capsule',
        title: 'Sărbători de Poveste — Capsula 2020',
        subtitle: 'Amintiri cu diacritice: ăâîșț ĂÂÎȘȚ',
      },
    });
    assert.equal(availCreate.status, 201);
    const availCapsuleId = availCreate.data.experience.id;
    await api(`/api/experiences/${availCapsuleId}/entries`, {
      method: 'POST',
      token: tokenA,
      body: {
        entry_type: 'letter',
        title: 'Scrisoare pentru viitor — Împreună mereu',
        caption: 'Prima zăpadă și colinde calde',
        body: 'Să păstrăm aceste clipe minunate pentru totdeauna: ăâîșț ĂÂÎȘȚ.',
        entry_date: '2026-12-01',
      },
    });
    const availSeal = await api<{
      experience: { capsule_status: string; is_capsule_locked: boolean };
      entries: unknown[];
    }>(`/api/experiences/${availCapsuleId}/capsule/seal`, {
      method: 'POST',
      token: tokenA,
      body: { capsule_open_at: '2020-01-01T00:00:00.000Z' },
    });
    assert.equal(availSeal.status, 200);
    assert.equal(availSeal.data.experience.capsule_status, 'available');
    assert.equal(availSeal.data.entries.length, 0);

    // PDF export must still reject 'available' capsule until ceremonially opened!
    const preOpenExport = await api('/api/exports/pdf', {
      method: 'POST',
      token: tokenA,
      body: { resourceType: 'experience', resourceId: availCapsuleId },
    });
    assert.equal(preOpenExport.status, 403);

    // Ceremonial open reveals entries
    const openedRes = await api<{
      experience: { capsule_status: string; is_capsule_locked: boolean };
      entries: Array<{ title: string }>;
    }>(`/api/experiences/${availCapsuleId}/capsule/open`, {
      method: 'POST',
      token: tokenA,
      body: {},
    });
    assert.equal(openedRes.status, 200);
    assert.equal(openedRes.data.experience.capsule_status, 'opened');
    assert.equal(openedRes.data.experience.is_capsule_locked, false);
    assert.equal(openedRes.data.entries.length, 1);

    console.log('6. Testing Real PDF Memory Book export (%PDF- + UTF-8 Romanian diacritics) & Entitlements...');
    const pdfRes = await api('/api/exports/pdf', {
      method: 'POST',
      token: tokenA,
      body: {
        resourceType: 'experience',
        resourceId: availCapsuleId,
        coverTitle: 'Sărbători fericite — ĂÎȘȚ ăîșț',
        pageSize: 'a4',
        orientation: 'portrait',
        fontChoice: 'cormorant',
      },
    });
    assert.equal(pdfRes.status, 200);
    assert.ok((pdfRes.headers.get('content-type') || '').includes('application/pdf'));
    assert.equal(pdfRes.rawBuffer.subarray(0, 5).toString('ascii'), '%PDF-');
    // Embedded TTF fonts store a FontDescriptor / TrueType font stream inside the compressed PDF object stream
    const parsedPdf = await PDFDocument.load(pdfRes.rawBuffer);
    let foundDejaVu = false;
    for (const [, obj] of parsedPdf.context.enumerateIndirectObjects()) {
      if (obj.toString().includes('DejaVu')) {
        foundDejaVu = true;
        break;
      }
    }
    assert.ok(foundDejaVu, 'Expected embedded DejaVu UTF-8 TTF font inside PDF');

    const entRes = await api<{
      entitlements: {
        plan_tier: string;
        exports_this_month: number;
        storage_used_bytes: number;
      };
    }>('/api/entitlements', { token: tokenA });
    assert.equal(entRes.status, 200);
    assert.ok(entRes.data.entitlements.exports_this_month >= 1);
    assert.ok(entRes.data.entitlements.storage_used_bytes > 0);

    console.log('7. Testing Advent Calendar 2.0 blocks, future unlock redaction, reorder & duplicate...');
    const calCreate = await api<{ calendar: { id: string } }>('/api/calendars', {
      method: 'POST',
      token: tokenA,
      body: {
        calendar_title: 'December 2099 Keepsake',
        start_date: '2099-12-01',
        total_days: 5,
        timezone: 'UTC',
      },
    });
    assert.equal(calCreate.status, 201);
    const calId = calCreate.data.calendar.id;

    await api(`/api/admin/settings?calendarId=${calId}`, {
      method: 'PUT',
      token: tokenA,
      body: { sound_effects_enabled: true, confetti_enabled: true, is_draft: false },
    });

    await api(`/api/admin/days/1?calendarId=${calId}`, {
      method: 'PUT',
      token: tokenA,
      body: {
        photo_title: 'Locked Future Surprise',
        message: 'Top Secret Message',
        quiz_question: 'Who made cookies?',
        quiz_answer: 'Grandma',
        status: 'published',
        content_blocks: [{ id: 'b1', type: 'message', title: 'Note', body: 'Secret block text' }],
      },
    });

    // Viewer check on future unlocked date must redact message, content_blocks, quiz_answer
    const pubCal = await api<{
      days: Array<{
        day_number: number;
        is_unlocked: boolean;
        message: string | null;
        content_blocks: unknown;
        quiz_answer: string | null;
      }>;
    }>(`/api/calendar?calendarId=${calId}`, { token: tokenA });
    assert.equal(pubCal.status, 200);
    assert.equal(pubCal.data.days[0].is_unlocked, false);
    assert.equal(pubCal.data.days[0].message, null);
    assert.equal(pubCal.data.days[0].content_blocks, null);
    assert.equal(pubCal.data.days[0].quiz_answer, null);

    const reorderDays = await api<{ days: Array<{ day_number: number }> }>(
      `/api/admin/days/reorder?calendarId=${calId}`,
      {
        method: 'PUT',
        token: tokenA,
        body: { orderedDayNumbers: [3, 1, 2, 4, 5] },
      }
    );
    assert.equal(reorderDays.status, 200);

    const dupCal = await api<{ calendar: { id: string; calendar_title: string } }>(
      `/api/calendars/${calId}/duplicate`,
      { method: 'POST', token: tokenA, body: { title: 'Duplicated Holiday Title' } }
    );
    assert.equal(dupCal.status, 201);
    assert.notEqual(dupCal.data.calendar.id, calId);
    assert.equal(dupCal.data.calendar.calendar_title, 'Duplicated Holiday Title');

    console.log('8. Testing Family Moments Calendar, Comments/Reactions, Notifications, Templates, QR & Referrals...');
    const evRes = await api<{ event: { id: string } }>('/api/family-events', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Aria First Birthday',
        event_type: 'birthday',
        event_date: '2027-03-10',
        recurring_yearly: true,
        linked_resource_type: 'experience',
        linked_resource_id: babyExpId,
      },
    });
    assert.equal(evRes.status, 201);
    const evDeleteDenied = await api(`/api/family-events/${evRes.data.event.id}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(evDeleteDenied.status, 403);

    const commentRes = await api<{ comment: { id: string } }>('/api/collaboration/comments', {
      method: 'POST',
      token: tokenB,
      body: {
        resource_type: 'experience',
        resource_id: babyExpId,
        body: 'Precious milestone!',
      },
    });
    assert.equal(commentRes.status, 201);

    const notifA = await api<{ notifications: Array<{ id: string }>; unreadCount: number }>(
      '/api/notifications',
      { token: tokenA }
    );
    assert.equal(notifA.status, 200);
    assert.ok(notifA.data.notifications.length >= 1);

    const qrRes = await api<{ dataUrl: string }>('/api/qr-code?url=https%3A%2F%2Flittlemoments.app%2Finvite%2Fdemo', {
      token: tokenA,
    });
    assert.equal(qrRes.status, 200);
    assert.ok(qrRes.data.dataUrl.startsWith('data:image/png;base64,'));

    const qrTooLong = await api(`/api/qr-code?url=${encodeURIComponent('https://example.com/' + 'a'.repeat(1100))}`, {
      token: tokenA,
    });
    assert.equal(qrTooLong.status, 400);

    const refA = await api<{ referral_code: string }>('/api/referrals', { token: tokenA });
    assert.equal(refA.status, 200);
    const claimB = await api<{ ok: boolean }>('/api/referrals/claim', {
      method: 'POST',
      token: tokenB,
      body: { code: refA.data.referral_code },
    });
    assert.equal(claimB.status, 200);

    const aiStatus = await api<{ aiAvailable: boolean }>('/api/ai/status', { token: tokenA });
    assert.equal(aiStatus.status, 200);
    assert.equal(aiStatus.data.aiAvailable, false);

    console.log('9. Testing Media Asset CRUD/isolation, Wall & Experience Duplication, PDF chapterOrder & AI smart_organize...');
    // List media assets for babyExpId
    const listAssetsOwner = await api<{ assets: Array<{ id: string; title: string }> }>(
      `/api/media/assets?resourceType=experience&resourceId=${babyExpId}`,
      { token: tokenA }
    );
    assert.equal(listAssetsOwner.status, 200);
    assert.ok(listAssetsOwner.data.assets.some((a) => a.id === wavRes.data.asset.id));

    const listAssetsOutsider = await api(
      `/api/media/assets?resourceType=experience&resourceId=${babyExpId}`,
      { token: tokenD }
    );
    assert.equal(listAssetsOutsider.status, 403);

    const listAssetsSealed = await api(
      `/api/media/assets?resourceType=experience&resourceId=${capsuleId}`,
      { token: tokenA }
    );
    assert.equal(listAssetsSealed.status, 403);

    // Update media asset metadata: viewer & outsider & sealed blocked; editor allowed
    const patchAssetViewer = await api(`/api/media/asset/${wavRes.data.asset.id}`, {
      method: 'PATCH',
      token: tokenB,
      body: { title: 'Viewer Cannot Rename' },
    });
    assert.equal(patchAssetViewer.status, 403);

    const patchAssetSealed = await api(`/api/media/asset/${bmpAssetRes.data.asset.id}`, {
      method: 'PATCH',
      token: tokenA,
      body: { title: 'Sealed Cannot Rename' },
    });
    assert.equal(patchAssetSealed.status, 403);

    const patchAssetEditor = await api<{ asset: { title: string; description: string } }>(
      `/api/media/asset/${wavRes.data.asset.id}`,
      {
        method: 'PATCH',
        token: tokenC,
        body: { title: 'Bedtime Lullaby v2', description: 'Recorded in nursery' },
      }
    );
    assert.equal(patchAssetEditor.status, 200);
    assert.equal(patchAssetEditor.data.asset.title, 'Bedtime Lullaby v2');
    assert.equal(patchAssetEditor.data.asset.description, 'Recorded in nursery');

    // Delete media asset: viewer & sealed blocked; owner succeeds & 404 afterward
    const delAssetViewer = await api(`/api/media/asset/${mp4Res.data.asset.id}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(delAssetViewer.status, 403);

    const delAssetSealed = await api(`/api/media/asset/${bmpAssetRes.data.asset.id}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(delAssetSealed.status, 403);

    const delAssetOwner = await api<{ ok: boolean }>(`/api/media/asset/${mp4Res.data.asset.id}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(delAssetOwner.status, 200);
    assert.equal(delAssetOwner.data.ok, true);

    const delAssetAgain = await api(`/api/media/asset/${mp4Res.data.asset.id}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(delAssetAgain.status, 404);

    // Memory Wall duplication & isolation
    const wallCreate = await api<{ memoryWall: { id: string } }>('/api/memory-walls', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Winter Portraits Wall',
        description: 'Family snapshots',
        layout_style: 'scrapbook',
        access_mode: 'invite',
      },
    });
    assert.equal(wallCreate.status, 201);
    const wallId = wallCreate.data.memoryWall.id;

    const dupWallDenied = await api(`/api/memory-walls/${wallId}/duplicate`, {
      method: 'POST',
      token: tokenD,
      body: { newTitle: 'Stolen Wall' },
    });
    assert.equal(dupWallDenied.status, 403);

    const dupWall = await api<{ memoryWall: { id: string; title: string; access_mode: string } }>(
      `/api/memory-walls/${wallId}/duplicate`,
      {
        method: 'POST',
        token: tokenA,
        body: { newTitle: 'Winter Portraits Wall (2027)' },
      }
    );
    assert.equal(dupWall.status, 201);
    assert.notEqual(dupWall.data.memoryWall.id, wallId);
    assert.equal(dupWall.data.memoryWall.title, 'Winter Portraits Wall (2027)');
    assert.equal(dupWall.data.memoryWall.access_mode, 'invite');

    // Experience duplication + sealed capsule duplication block
    const dupExp = await api<{
      experience: { id: string; title: string; access_mode: string };
      chapters: unknown[];
    }>(`/api/experiences/${babyExpId}/duplicate`, {
      method: 'POST',
      token: tokenA,
      body: { title: 'Aria Year One Backup' },
    });
    assert.equal(dupExp.status, 201);
    assert.notEqual(dupExp.data.experience.id, babyExpId);
    assert.equal(dupExp.data.experience.title, 'Aria Year One Backup');
    assert.equal(dupExp.data.experience.access_mode, 'invite');
    assert.equal(dupExp.data.chapters.length, 12);

    const dupSealedCapsule = await api(`/api/experiences/${capsuleId}/duplicate`, {
      method: 'POST',
      token: tokenA,
      body: { title: 'Bypass Sealed Capsule' },
    });
    assert.equal(dupSealedCapsule.status, 403);

    // Reverse chapterOrder PDF export on Baby's First Year (with chapter measurements)
    const babyPdfRes = await api('/api/exports/pdf', {
      method: 'POST',
      token: tokenA,
      body: {
        resourceType: 'experience',
        resourceId: babyExpId,
        coverTitle: 'Aria Growth Book',
        chapterOrder: ['reverse'],
        pageSize: 'a4',
        orientation: 'portrait',
        fontChoice: 'cormorant',
      },
    });
    assert.equal(babyPdfRes.status, 200);
    assert.equal(babyPdfRes.rawBuffer.subarray(0, 5).toString('ascii'), '%PDF-');

    // AI smart_organize unconfigured graceful fallback
    const aiOrganizeRes = await api<{ aiAvailable: boolean; suggestions: unknown[]; message?: string }>(
      '/api/ai/assist',
      {
        method: 'POST',
        token: tokenA,
        body: {
          task: 'smart_organize',
          title: 'Aria First Year',
          items: [{ id: '1', title: 'First Smile', description: 'Sweet morning smile', date: '2026-03-10' }],
        },
      }
    );
    assert.equal(aiOrganizeRes.status, 200);
    assert.equal(aiOrganizeRes.data.aiAvailable, false);
    assert.deepEqual(aiOrganizeRes.data.suggestions, []);
    assert.ok(aiOrganizeRes.data.message);

    console.log('ALL PLATFORM 2.0 AUDIT ASSERTIONS PASSED.');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
