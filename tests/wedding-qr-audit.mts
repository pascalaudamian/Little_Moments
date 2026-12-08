import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-wedding-qr-audit-'));

// Force isolated local persistence in /tmp and ensure dotenv does not bind live DB or S3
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
  rawBuffer: Buffer;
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

function collectDiskFilePaths(root: string): string[] {
  if (!fs.existsSync(root)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectDiskFilePaths(full));
    } else {
      results.push(full);
    }
  }
  return results;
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
    const rawBuffer = Buffer.from(await res.arrayBuffer());
    const text = rawBuffer.toString('utf8');
    let data = {} as T;
    try {
      data = text ? (JSON.parse(text) as T) : ({} as T);
    } catch {
      data = { raw: text } as unknown as T;
    }
    return { status: res.status, headers: res.headers, data, rawBuffer };
  }

  try {
    const tinyJpegBuf = await sharp({
      create: { width: 48, height: 36, channels: 3, background: { r: 175, g: 112, b: 96 } },
    })
      .jpeg({ quality: 88 })
      .toBuffer();

    const tinyPngBuf = await sharp({
      create: { width: 48, height: 36, channels: 4, background: { r: 125, g: 36, b: 59, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const rawLarge = crypto.randomBytes(780 * 580 * 3);
    const largePngOver1Mb = await sharp(rawLarge, {
      raw: { width: 780, height: 580, channels: 3 },
    })
      .png({ compressionLevel: 0 })
      .toBuffer();
    assert.ok(largePngOver1Mb.length > 1024 * 1024, 'Expected oversized PNG > 1 MB');

    console.log('Setup: Initializing platform & users (OwnerA, EditorA, ViewerA, OwnerB)...');
    const setupRes = await api('/api/auth/setup', {
      method: 'POST',
      body: {
        name: 'Platform Admin',
        email: 'admin-qr@example.com',
        password: 'StrongPassword123!',
      },
    });
    assert.equal(setupRes.status, 201);

    const signup = async (fullName: string, email: string) => {
      const r = await api<{ token: string; user: { id: string; email: string } }>('/api/auth/signup', {
        method: 'POST',
        body: { fullName, email, password: 'StrongPassword123!', acceptedTerms: true },
      });
      assert.equal(r.status, 201);
      return r.data;
    };

    const ownerA = await signup('Clara Owner', 'clara-qr@example.com');
    const editorA = await signup('Lucas Editor', 'lucas-qr@example.com');
    const viewerA = await signup('Beatrice Viewer', 'beatrice-qr@example.com');
    const ownerB = await signup('Marco OwnerB', 'marco-qr@example.com');

    const wedARes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerA.token,
      body: {
        experience_type: 'wedding',
        title: 'Clara & Lucas Private Wedding',
        subtitle: 'Secret Courtyard Ceremony',
        description: 'Private internal note NOT for public QR guests.',
        event_date: '2026-09-21',
        theme_id: 'romantic-rose',
        access_mode: 'invite',
      },
    });
    assert.equal(wedARes.status, 201);
    const wedAId = wedARes.data.experience.id;

    // Create private entry inside Wedding A that must NEVER leak to QR public routes
    const privateEntryRes = await api('/api/experiences/' + wedAId + '/entries', {
      method: 'POST',
      token: ownerA.token,
      body: {
        entry_type: 'letter',
        title: 'Private Couple Vows Draft',
        body: 'Top secret couple vows text never meant for QR guests.',
        entry_date: '2026-09-20',
      },
    });
    assert.equal(privateEntryRes.status, 201);

    const wedBRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerB.token,
      body: {
        experience_type: 'wedding',
        title: 'Marco & Elena Wedding',
        event_date: '2026-10-12',
        theme_id: 'romantic-rose',
        access_mode: 'invite',
      },
    });
    assert.equal(wedBRes.status, 201);
    const wedBId = wedBRes.data.experience.id;

    // Invite EditorA & ViewerA onto Wedding A
    const edInvite = await api<{ rawToken: string }>(`/api/admin/invitations?experienceId=${wedAId}`, {
      method: 'POST',
      token: ownerA.token,
      body: { invited_name: 'Lucas Editor', invited_role: 'editor' },
    });
    assert.equal(edInvite.status, 201);
    const edAccept = await api(`/api/invite/${edInvite.data.rawToken}/accept`, {
      method: 'POST',
      token: editorA.token,
      body: { displayName: 'Lucas Editor' },
    });
    assert.equal(edAccept.status, 200);

    const vwInvite = await api<{ rawToken: string }>(`/api/admin/invitations?experienceId=${wedAId}`, {
      method: 'POST',
      token: ownerA.token,
      body: { invited_name: 'Aunt Beatrice', invited_role: 'viewer' },
    });
    assert.equal(vwInvite.status, 201);
    const vwAccept = await api(`/api/invite/${vwInvite.data.rawToken}/accept`, {
      method: 'POST',
      token: viewerA.token,
      body: { displayName: 'Aunt Beatrice' },
    });
    assert.equal(vwAccept.status, 200);

    // -------------------------------------------------------------------------
    // TEST 1: Secure QR token generation (cryptographic, no internal DB IDs)
    // -------------------------------------------------------------------------
    console.log('Test 1: Secure QR token generation...');
    const genA = await api<{
      settings: {
        id: string;
        enabled: boolean;
        has_token: boolean;
        share_path: string | null;
        token_prefix: string | null;
      };
      rawToken: string;
    }>(`/api/experiences/${wedAId}/wedding-share/token`, {
      method: 'POST',
      token: ownerA.token,
    });
    assert.equal(genA.status, 200);
    const rawTokenA1 = genA.data.rawToken;
    assert.ok(rawTokenA1 && rawTokenA1.length >= 24);
    assert.ok(!rawTokenA1.includes(wedAId), 'Token must not contain internal experience UUID');
    assert.equal(genA.data.settings.has_token, true);
    assert.equal(genA.data.settings.share_path, `/wedding-share/${encodeURIComponent(rawTokenA1)}`);

    // Check DB persisted hashed + encrypted token, never raw token in plain token_hash
    const dbJsonPath = path.join(tmpDir, 'db.json');
    const persistedRaw = fs.readFileSync(dbJsonPath, 'utf8');
    const persisted = JSON.parse(persistedRaw) as {
      weddingShareSettings?: Array<{ experience_id: string; token_hash: string; token_encrypted: string }>;
    };
    const rowA = persisted.weddingShareSettings?.find((r) => r.experience_id === wedAId);
    assert.ok(rowA);
    assert.notEqual(rowA.token_hash, rawTokenA1);
    assert.notEqual(rowA.token_encrypted, rawTokenA1);

    // -------------------------------------------------------------------------
    // TEST 2: Token validation & safe public payload (no PII/private entries)
    // -------------------------------------------------------------------------
    console.log('Test 2: Token validation & privacy-filtered public payload...');
    const patchSettingsA = await api(`/api/experiences/${wedAId}/wedding-share`, {
      method: 'PATCH',
      token: ownerA.token,
      body: {
        enabled: true,
        show_couple_names: true,
        couple_names_display: 'Clara & Lucas',
        show_wedding_date: true,
        wedding_date_display: 'September 21, 2026',
        show_cover_photo: true,
        welcome_message: 'Welcome to our autumn wedding album!',
        allowed_formats: ['jpeg', 'png'],
        max_file_size_mb: 5,
        allow_messages: true,
        allow_anonymous: true,
        require_approval: false,
      },
    });
    assert.equal(patchSettingsA.status, 200);

    // Upload a wedding share cover photo
    const coverForm = new FormData();
    coverForm.append('file', new Blob([new Uint8Array(tinyJpegBuf)], { type: 'image/jpeg' }), 'cover.jpg');
    const coverUpload = await api<{ settings: { cover_photo_url: string | null } }>(
      `/api/experiences/${wedAId}/wedding-share/cover`,
      { method: 'POST', token: ownerA.token, formData: coverForm }
    );
    assert.equal(coverUpload.status, 200);
    assert.ok(coverUpload.data.settings.cover_photo_url?.includes('/api/media/wedding-cover/'));

    const pubInfo = await api<{
      info: {
        status: string;
        couple_names: string | null;
        wedding_date: string | null;
        welcome_message: string;
        cover_photo_url: string | null;
      };
    }>(`/api/public/wedding-share/${encodeURIComponent(rawTokenA1)}`);
    assert.equal(pubInfo.status, 200);
    assert.equal(pubInfo.data.info.status, 'active');
    assert.equal(pubInfo.data.info.couple_names, 'Clara & Lucas');
    assert.ok(pubInfo.data.info.cover_photo_url);

    // Must not expose couple email, internal couple notes, or private experience entries
    const pubJsonText = JSON.stringify(pubInfo.data);
    assert.ok(!pubJsonText.includes('clara-qr@example.com'));
    assert.ok(!pubJsonText.includes('Private Couple Vows Draft'));
    assert.ok(!pubJsonText.includes('Top secret couple vows'));

    // Fetch signed cover image
    const coverMediaRes = await api(pubInfo.data.info.cover_photo_url!);
    assert.equal(coverMediaRes.status, 200, `Unexpected cover status: ${JSON.stringify(coverMediaRes.data)}`);
    assert.ok((coverMediaRes.headers.get('content-type') || '').includes('image/'));

    // -------------------------------------------------------------------------
    // TEST 15a: Owner & Editor QR card/settings access vs Viewer restriction
    // -------------------------------------------------------------------------
    console.log('Test 15a: Owner & Editor QR Card PNG/PDF access vs Viewer 403...');
    const edSettings = await api(`/api/experiences/${wedAId}/wedding-share`, { token: editorA.token });
    assert.equal(edSettings.status, 200);

    const vwSettings = await api(`/api/experiences/${wedAId}/wedding-share`, { token: viewerA.token });
    assert.equal(vwSettings.status, 403);

    const qrPngRes = await api(
      `/api/experiences/${wedAId}/wedding-share/qr-card?output=qr-png`,
      { token: editorA.token }
    );
    assert.equal(qrPngRes.status, 200);
    assert.equal(qrPngRes.headers.get('content-type'), 'image/png');
    assert.ok(qrPngRes.rawBuffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])));

    const cardPdfRes = await api(
      `/api/experiences/${wedAId}/wedding-share/qr-card?output=card-pdf&template=romantic&format=table-card`,
      { token: ownerA.token }
    );
    assert.equal(cardPdfRes.status, 200);
    assert.equal(cardPdfRes.headers.get('content-type'), 'application/pdf');
    const cardPdfDoc = await PDFDocument.load(cardPdfRes.rawBuffer);
    assert.equal(cardPdfDoc.getPageCount(), 1);

    const vwQrForbidden = await api(
      `/api/experiences/${wedAId}/wedding-share/qr-card?output=qr-png`,
      { token: viewerA.token }
    );
    assert.equal(vwQrForbidden.status, 403);

    // -------------------------------------------------------------------------
    // TEST 3: Token revocation immediately blocks metadata & uploads
    // -------------------------------------------------------------------------
    console.log('Test 3: Token revocation...');
    const revokeRes = await api(`/api/experiences/${wedAId}/wedding-share/token`, {
      method: 'DELETE',
      token: ownerA.token,
    });
    assert.equal(revokeRes.status, 200);

    const revokedInfo = await api<{ info: { status: string } }>(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA1)}`
    );
    assert.equal(revokedInfo.status, 403);
    assert.equal(revokedInfo.data.info.status, 'revoked');

    const revokedUploadForm = new FormData();
    revokedUploadForm.append('consentAccepted', 'true');
    revokedUploadForm.append('message', 'Trying revoked link');
    const revokedUpload = await api(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA1)}/contributions`,
      { method: 'POST', formData: revokedUploadForm }
    );
    assert.equal(revokedUpload.status, 403);

    // Regenerate fresh active token A2
    const genA2 = await api<{ rawToken: string }>(`/api/experiences/${wedAId}/wedding-share/token`, {
      method: 'POST',
      token: editorA.token,
    });
    assert.equal(genA2.status, 200);
    const rawTokenA2 = genA2.data.rawToken;
    assert.notEqual(rawTokenA2, rawTokenA1);

    // -------------------------------------------------------------------------
    // TEST 4: Token expiration blocks guest uploads
    // -------------------------------------------------------------------------
    console.log('Test 4: Token expiration...');
    await api(`/api/experiences/${wedAId}/wedding-share`, {
      method: 'PATCH',
      token: ownerA.token,
      body: { closes_at: new Date(Date.now() - 3600 * 1000).toISOString() },
    });
    const expiredInfo = await api<{ info: { status: string } }>(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}`
    );
    assert.equal(expiredInfo.status, 403);
    assert.equal(expiredInfo.data.info.status, 'expired');

    const expiredUploadForm = new FormData();
    expiredUploadForm.append('consentAccepted', 'true');
    expiredUploadForm.append('message', 'Late upload');
    const expiredUpload = await api(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`,
      { method: 'POST', formData: expiredUploadForm }
    );
    assert.equal(expiredUpload.status, 403);

    // -------------------------------------------------------------------------
    // TEST 5: Disabled guest sharing pauses uploads
    // -------------------------------------------------------------------------
    console.log('Test 5: Disabled sharing setting...');
    await api(`/api/experiences/${wedAId}/wedding-share`, {
      method: 'PATCH',
      token: ownerA.token,
      body: { closes_at: null, enabled: false },
    });
    const disabledUploadForm = new FormData();
    disabledUploadForm.append('consentAccepted', 'true');
    disabledUploadForm.append('message', 'While paused');
    const disabledUpload = await api(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`,
      { method: 'POST', formData: disabledUploadForm }
    );
    assert.equal(disabledUpload.status, 403);

    // Re-enable Wedding A guest sharing
    await api(`/api/experiences/${wedAId}/wedding-share`, {
      method: 'PATCH',
      token: ownerA.token,
      body: { enabled: true },
    });

    // -------------------------------------------------------------------------
    // TEST 6 & 12: Public guest upload authorization + mixed-media creation
    // -------------------------------------------------------------------------
    console.log('Test 6 & 12: Public upload auth, consent enforcement & mixed-media contributions...');
    const noConsentForm = new FormData();
    noConsentForm.append('message', 'Missing consent');
    noConsentForm.append('consentAccepted', 'false');
    const noConsentRes = await api(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`,
      { method: 'POST', formData: noConsentForm }
    );
    assert.equal(noConsentRes.status, 400);

    // 12a: Text-only wish
    const textOnlyForm = new FormData();
    textOnlyForm.append('guestName', 'Grandpa Matteo');
    textOnlyForm.append('message', 'May your table always be filled with laughter and music.');
    textOnlyForm.append('consentAccepted', 'true');
    const textOnlyRes = await api<{
      ok: boolean;
      contributionId: string;
      approvalStatus: string;
      uploadedPhotoCount: number;
    }>(`/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`, {
      method: 'POST',
      formData: textOnlyForm,
    });
    assert.equal(textOnlyRes.status, 201);
    assert.equal(textOnlyRes.data.ok, true);
    assert.equal(textOnlyRes.data.uploadedPhotoCount, 0);
    const textOnlyId = textOnlyRes.data.contributionId;

    // 12b: Photo-only anonymous contribution
    const photoOnlyForm = new FormData();
    photoOnlyForm.append('isAnonymous', 'true');
    photoOnlyForm.append('consentAccepted', 'true');
    photoOnlyForm.append('captions', JSON.stringify(['Champagne tower sparklers']));
    photoOnlyForm.append('photos', new Blob([new Uint8Array(tinyPngBuf)], { type: 'image/png' }), 'sparkler.png');
    const photoOnlyRes = await api<{
      ok: boolean;
      contributionId: string;
      uploadedPhotoCount: number;
    }>(`/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`, {
      method: 'POST',
      formData: photoOnlyForm,
    });
    assert.equal(photoOnlyRes.status, 201);
    assert.equal(photoOnlyRes.data.uploadedPhotoCount, 1);
    const hiddenContribId = photoOnlyRes.data.contributionId;

    // 12c: Multi-photo + wish contribution
    const multiForm = new FormData();
    multiForm.append('guestName', 'Sofia Laurent');
    multiForm.append('message', 'Dancing under the courtyard string lights!');
    multiForm.append('consentAccepted', 'true');
    multiForm.append('captions', JSON.stringify(['First dance glow', 'Table 3 family toast']));
    multiForm.append('photos', new Blob([new Uint8Array(tinyJpegBuf)], { type: 'image/jpeg' }), 'dance.jpg');
    multiForm.append('photos', new Blob([new Uint8Array(tinyPngBuf)], { type: 'image/png' }), 'toast.png');
    const multiRes = await api<{
      ok: boolean;
      contributionId: string;
      uploadedPhotoCount: number;
    }>(`/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`, {
      method: 'POST',
      formData: multiForm,
    });
    assert.equal(multiRes.status, 201);
    assert.equal(multiRes.data.uploadedPhotoCount, 2);
    const sofiaContribId = multiRes.data.contributionId;

    // Verify stored guestbook metadata via OwnerA's view
    const initialOwnerList = await api<{
      contributions: Array<{
        id: string;
        source: string;
        is_anonymous: boolean;
        photos: Array<{ id: string }>;
      }>;
    }>(`/api/experiences/${wedAId}/wedding-guest/contributions`, { token: ownerA.token });
    assert.equal(initialOwnerList.status, 200);
    const storedText = initialOwnerList.data.contributions.find((c) => c.id === textOnlyId);
    const storedAnon = initialOwnerList.data.contributions.find((c) => c.id === hiddenContribId);
    const storedMulti = initialOwnerList.data.contributions.find((c) => c.id === sofiaContribId);
    assert.equal(storedText?.source, 'qr_guest_upload');
    assert.equal(storedText?.photos.length, 0);
    assert.equal(storedAnon?.is_anonymous, true);
    assert.equal(storedAnon?.photos.length, 1);
    assert.equal(storedMulti?.photos.length, 2);

    // -------------------------------------------------------------------------
    // TEST 7: Cross-event isolation
    // -------------------------------------------------------------------------
    console.log('Test 7: Cross-event isolation...');
    const genB = await api<{ rawToken: string }>(`/api/experiences/${wedBId}/wedding-share/token`, {
      method: 'POST',
      token: ownerB.token,
    });
    assert.equal(genB.status, 200);
    const wedBContribForm = new FormData();
    wedBContribForm.append('guestName', 'Guest For Marco');
    wedBContribForm.append('message', 'Wedding B exclusive wish');
    wedBContribForm.append('consentAccepted', 'true');
    const wedBUpload = await api(
      `/api/public/wedding-share/${encodeURIComponent(genB.data.rawToken)}/contributions`,
      { method: 'POST', formData: wedBContribForm }
    );
    assert.equal(wedBUpload.status, 201);

    // Owner B cannot inspect or moderate Wedding A
    const ownerBCrossRead = await api(`/api/experiences/${wedAId}/wedding-guest/contributions`, {
      token: ownerB.token,
    });
    assert.equal(ownerBCrossRead.status, 403);
    const ownerBCrossMod = await api(
      `/api/experiences/${wedAId}/wedding-guest/contributions/${sofiaContribId}`,
      { method: 'PATCH', token: ownerB.token, body: { action: 'reject' } }
    );
    assert.equal(ownerBCrossMod.status, 403);

    // Wedding B list must not include Sofia Laurent from Wedding A
    const wedBList = await api<{ contributions: Array<{ guest_name: string }> }>(
      `/api/experiences/${wedBId}/wedding-guest/contributions`,
      { token: ownerB.token }
    );
    assert.equal(wedBList.status, 200);
    assert.ok(!wedBList.data.contributions.some((c) => c.guest_name === 'Sofia Laurent'));

    // -------------------------------------------------------------------------
    // TEST 9: Image magic-byte validation & format allowlist enforcement
    // -------------------------------------------------------------------------
    console.log('Test 9: Magic-byte validation & allowed format check...');
    const spoofedForm = new FormData();
    spoofedForm.append('consentAccepted', 'true');
    spoofedForm.append('photos', new Blob(['<html>fake jpg</html>'], { type: 'image/jpeg' }), 'malicious.jpg');
    const spoofedRes = await api(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`,
      { method: 'POST', formData: spoofedForm }
    );
    assert.equal(spoofedRes.status, 400);

    // BMP is a real image magic signature, but Wedding A only allows ['jpeg', 'png']
    const disallowedBmpForm = new FormData();
    disallowedBmpForm.append('consentAccepted', 'true');
    disallowedBmpForm.append('photos', new Blob([new Uint8Array(createTinyBmpBuffer())], { type: 'image/bmp' }), 'photo.bmp');
    const disallowedBmpRes = await api(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`,
      { method: 'POST', formData: disallowedBmpForm }
    );
    assert.equal(disallowedBmpRes.status, 400);

    // -------------------------------------------------------------------------
    // TEST 10: Upload file size limit enforcement
    // -------------------------------------------------------------------------
    console.log('Test 10: Configurable max file size limit enforcement...');
    await api(`/api/experiences/${wedAId}/wedding-share`, {
      method: 'PATCH',
      token: ownerA.token,
      body: { max_file_size_mb: 1 },
    });
    const oversizeForm = new FormData();
    oversizeForm.append('consentAccepted', 'true');
    oversizeForm.append('photos', new Blob([new Uint8Array(largePngOver1Mb)], { type: 'image/png' }), 'huge.png');
    const oversizeRes = await api(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`,
      { method: 'POST', formData: oversizeForm }
    );
    assert.equal(oversizeRes.status, 400);

    // Restore 10 MB limit & turn ON require_approval for moderation tests
    await api(`/api/experiences/${wedAId}/wedding-share`, {
      method: 'PATCH',
      token: ownerA.token,
      body: { max_file_size_mb: 10, require_approval: true },
    });

    // -------------------------------------------------------------------------
    // TEST 14 & 8 & 15b: Pending queue, unauthorized media access, moderation
    // -------------------------------------------------------------------------
    console.log('Test 8, 14, 15b: Pending contributions, signed media access blocks & Owner/Editor moderation...');
    const pendingForm1 = new FormData();
    pendingForm1.append('guestName', 'Pending Guest One');
    pendingForm1.append('message', 'Holding for couple review');
    pendingForm1.append('consentAccepted', 'true');
    pendingForm1.append('photos', new Blob([new Uint8Array(tinyJpegBuf)], { type: 'image/jpeg' }), 'pending1.jpg');
    const pendingRes1 = await api<{
      contributionId: string;
      approvalStatus: string;
      uploadedPhotoCount: number;
    }>(`/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`, {
      method: 'POST',
      formData: pendingForm1,
    });
    assert.equal(pendingRes1.status, 201);
    assert.equal(pendingRes1.data.approvalStatus, 'pending');
    assert.equal(pendingRes1.data.uploadedPhotoCount, 1);
    const pending1Id = pendingRes1.data.contributionId;

    // Upload a second pending submission to test Rejection & disk purge
    const pendingForm2 = new FormData();
    pendingForm2.append('guestName', 'Rejected Guest Two');
    pendingForm2.append('message', 'Blurry test shot to reject');
    pendingForm2.append('consentAccepted', 'true');
    pendingForm2.append('photos', new Blob([new Uint8Array(tinyPngBuf)], { type: 'image/png' }), 'reject2.png');
    const pendingRes2 = await api<{
      contributionId: string;
      uploadedPhotoCount: number;
    }>(`/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`, {
      method: 'POST',
      formData: pendingForm2,
    });
    assert.equal(pendingRes2.status, 201);
    const pending2Id = pendingRes2.data.contributionId;

    // Upload a third pending submission for Bulk Approve
    const pendingForm3 = new FormData();
    pendingForm3.append('guestName', 'Bulk Guest Three');
    pendingForm3.append('message', 'Happy anniversary ahead of time!');
    pendingForm3.append('consentAccepted', 'true');
    const pendingRes3 = await api<{ contributionId: string }>(
      `/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`,
      { method: 'POST', formData: pendingForm3 }
    );
    assert.equal(pendingRes3.status, 201);
    const pending3Id = pendingRes3.data.contributionId;

    // Test 8: Public / Viewer cannot fetch pending photo binary or see pending items
    const ownerContribs = await api<{
      contributions: Array<{ id: string; approval_status: string; photos: Array<{ id: string; signed_url: string }> }>;
    }>(`/api/experiences/${wedAId}/wedding-guest/contributions`, { token: ownerA.token });
    assert.equal(ownerContribs.status, 200);
    const ownerPending1 = ownerContribs.data.contributions.find((c) => c.id === pending1Id);
    const ownerPending2 = ownerContribs.data.contributions.find((c) => c.id === pending2Id);
    assert.ok(ownerPending1?.photos[0]?.signed_url);
    assert.ok(ownerPending2?.photos[0]?.id);
    const pending1PhotoId = ownerPending1.photos[0].id;
    const pending2PhotoId = ownerPending2.photos[0].id;

    // Owner/Editor signed URL works (scope=admin)
    const modPhotoFetch = await api(ownerPending1.photos[0].signed_url);
    assert.equal(modPhotoFetch.status, 200);

    // Tampered HMAC signature rejected (403)
    const tamperedUrl = ownerPending1.photos[0].signed_url.replace(/sig=[^&]+/i, 'sig=deadbeef');
    const tamperedRes = await api(tamperedUrl);
    assert.equal(tamperedRes.status, 403);

    // Scope=public URL cannot view pending photo (even if someone had a public signature or tries public endpoint)
    const forcePublicScope = ownerPending1.photos[0].signed_url.replace('scope=admin', 'scope=public');
    const forcePublicRes = await api(forcePublicScope);
    assert.equal(forcePublicRes.status, 403);

    // Viewer gets ONLY approved & non-hidden contributions (pending items absent)
    const vwContribs = await api<{ contributions: Array<{ id: string; approval_status: string }> }>(
      `/api/experiences/${wedAId}/wedding-guest/contributions`,
      { token: viewerA.token }
    );
    assert.equal(vwContribs.status, 200);
    assert.ok(!vwContribs.data.contributions.some((c) => c.id === pending1Id));

    // Unauthenticated guest cannot read experience guestbook endpoint (401/403)
    const unauthContribs = await api(`/api/experiences/${wedAId}/wedding-guest/contributions`);
    assert.ok(unauthContribs.status === 401 || unauthContribs.status === 403);

    // Viewer CANNOT moderate (403)
    const vwModAttempt = await api(
      `/api/experiences/${wedAId}/wedding-guest/contributions/${pending1Id}`,
      { method: 'PATCH', token: viewerA.token, body: { action: 'approve' } }
    );
    assert.equal(vwModAttempt.status, 403);

    // Editor CAN approve pending1 & feature it!
    const edApprove = await api<{ contribution: { approval_status: string; is_featured: boolean } }>(
      `/api/experiences/${wedAId}/wedding-guest/contributions/${pending1Id}`,
      {
        method: 'PATCH',
        token: editorA.token,
        body: { action: 'approve', moderation_note: 'Great shot' },
      }
    );
    assert.equal(edApprove.status, 200);
    assert.equal(edApprove.data.contribution.approval_status, 'approved');

    const edFeature = await api<{ contribution: { is_featured: boolean } }>(
      `/api/experiences/${wedAId}/wedding-guest/contributions/${pending1Id}`,
      {
        method: 'PATCH',
        token: editorA.token,
        body: { action: 'feature' },
      }
    );
    assert.equal(edFeature.status, 200);
    assert.equal(edFeature.data.contribution.is_featured, true);

    // Now Viewer DOES see pending1!
    const vwAfterApprove = await api<{ contributions: Array<{ id: string }> }>(
      `/api/experiences/${wedAId}/wedding-guest/contributions`,
      { token: viewerA.token }
    );
    assert.ok(vwAfterApprove.data.contributions.some((c) => c.id === pending1Id));

    // Bulk Approve pending3
    const bulkRes = await api<{ approvedCount: number }>(
      `/api/experiences/${wedAId}/wedding-guest/contributions/bulk-approve`,
      { method: 'POST', token: ownerA.token, body: { contributionIds: [pending3Id] } }
    );
    assert.equal(bulkRes.status, 200);
    assert.equal(bulkRes.data.approvedCount, 1);

    // Reject pending2 -> photo binaries must be purged from disk!
    const filesBeforeReject = collectDiskFilePaths(tmpDir);
    assert.ok(filesBeforeReject.some((p) => p.includes(pending2PhotoId)));
    const rejectRes = await api<{ contribution: { approval_status: string; photos: unknown[] } }>(
      `/api/experiences/${wedAId}/wedding-guest/contributions/${pending2Id}`,
      { method: 'PATCH', token: ownerA.token, body: { action: 'reject' } }
    );
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.data.contribution.approval_status, 'rejected');
    const filesAfterReject = collectDiskFilePaths(tmpDir);
    assert.ok(
      !filesAfterReject.some((p) => p.includes(pending2PhotoId)),
      'Rejected photo files should be purged from private storage'
    );

    // Hide photoOnlyRes from public/viewer view
    const hideRes = await api<{ contribution: { is_hidden: boolean } }>(
      `/api/experiences/${wedAId}/wedding-guest/contributions/${hiddenContribId}`,
      { method: 'PATCH', token: ownerA.token, body: { action: 'hide' } }
    );
    assert.equal(hideRes.status, 200);
    assert.equal(hideRes.data.contribution.is_hidden, true);
    const vwAfterHide = await api<{ contributions: Array<{ id: string }> }>(
      `/api/experiences/${wedAId}/wedding-guest/contributions`,
      { token: viewerA.token }
    );
    assert.ok(!vwAfterHide.data.contributions.some((c) => c.id === hiddenContribId));

    // -------------------------------------------------------------------------
    // TEST 13: Guestbook filters (status, search, sort) & stats
    // -------------------------------------------------------------------------
    console.log('Test 13: Guestbook filters, search, chronological sort & stats...');
    const searchRes = await api<{
      contributions: Array<{ id: string; guest_name: string }>;
      stats: { total_submissions: number; approved_count: number; rejected_count: number; hidden_count: number; featured_count: number };
    }>(`/api/experiences/${wedAId}/wedding-guest/contributions?search=Sofia`, { token: ownerA.token });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.contributions.length, 1);
    assert.equal(searchRes.data.contributions[0].id, sofiaContribId);
    assert.equal(searchRes.data.stats.rejected_count, 1);
    assert.equal(searchRes.data.stats.hidden_count, 1);
    assert.equal(searchRes.data.stats.featured_count, 1);

    const featuredFilter = await api<{ contributions: Array<{ id: string }> }>(
      `/api/experiences/${wedAId}/wedding-guest/contributions?status=featured`,
      { token: ownerA.token }
    );
    assert.equal(featuredFilter.status, 200);
    assert.equal(featuredFilter.data.contributions.length, 1);
    assert.equal(featuredFilter.data.contributions[0].id, pending1Id);

    // -------------------------------------------------------------------------
    // TEST 17: PDF Keepsake Book Export inclusion & moderation rules
    // -------------------------------------------------------------------------
    console.log('Test 17: PDF Keepsake Book inclusion rules...');
    const pdfWithoutGuest = await api('/api/exports/pdf', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resourceType: 'experience',
        resourceId: wedAId,
        coverTitle: 'Clara & Lucas Book',
        includeGuestContributions: false,
      },
    });
    assert.equal(pdfWithoutGuest.status, 200);
    const docNoGuest = await PDFDocument.load(pdfWithoutGuest.rawBuffer);

    const pdfWithApprovedGuest = await api('/api/exports/pdf', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resourceType: 'experience',
        resourceId: wedAId,
        coverTitle: 'Clara & Lucas Book',
        includeGuestContributions: true,
      },
    });
    assert.equal(pdfWithApprovedGuest.status, 200);
    const docWithGuest = await PDFDocument.load(pdfWithApprovedGuest.rawBuffer);
    assert.ok(
      docWithGuest.getPageCount() > docNoGuest.getPageCount(),
      'PDF with approved guest contributions must contain more pages than without'
    );

    // Selecting ONLY textOnlyRes + trying to force-include hidden/rejected IDs must still exclude hidden/rejected!
    const pdfSelective = await api('/api/exports/pdf', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resourceType: 'experience',
        resourceId: wedAId,
        coverTitle: 'Clara & Lucas Selective Book',
        includeGuestContributions: true,
        selectedGuestContributionIds: [textOnlyId, hiddenContribId, pending2Id],
      },
    });
    assert.equal(pdfSelective.status, 200);
    const docSelective = await PDFDocument.load(pdfSelective.rawBuffer);
    // Only 1 valid approved non-hidden item (textOnlyRes) added vs no-guest baseline
    assert.equal(docSelective.getPageCount(), docNoGuest.getPageCount() + 1);
    assert.ok(docWithGuest.getPageCount() > docSelective.getPageCount());

    // -------------------------------------------------------------------------
    // TEST 16: Guest & Viewer deletion restrictions + Owner permanent delete
    // -------------------------------------------------------------------------
    console.log('Test 16: Deletion permissions & permanent storage purge...');
    const unauthDel = await api(
      `/api/experiences/${wedAId}/wedding-guest/contributions/${pending1Id}`,
      { method: 'DELETE' }
    );
    assert.equal(unauthDel.status, 401);

    const vwDel = await api(
      `/api/experiences/${wedAId}/wedding-guest/contributions/${pending1Id}`,
      { method: 'DELETE', token: viewerA.token }
    );
    assert.equal(vwDel.status, 403);

    const filesBeforeDel = collectDiskFilePaths(tmpDir);
    assert.ok(filesBeforeDel.some((p) => p.includes(pending1PhotoId)));
    const ownerDel = await api(
      `/api/experiences/${wedAId}/wedding-guest/contributions/${pending1Id}`,
      { method: 'DELETE', token: ownerA.token }
    );
    assert.equal(ownerDel.status, 200);
    const filesAfterDel = collectDiskFilePaths(tmpDir);
    assert.ok(
      !filesAfterDel.some((p) => p.includes(pending1PhotoId)),
      'Deleted guest contribution photo files must be removed from disk'
    );

    // -------------------------------------------------------------------------
    // TEST 11: Public upload rate limiting (429 + Retry-After)
    // -------------------------------------------------------------------------
    console.log('Test 11: Public upload rate limiting...');
    let hitRateLimit = false;
    let retryAfterHeader: string | null = null;
    for (let i = 0; i < 20; i++) {
      const f = new FormData();
      f.append('guestName', `Burst Guest ${i}`);
      f.append('message', `Burst wish #${i}`);
      f.append('consentAccepted', 'true');
      const r = await api(
        `/api/public/wedding-share/${encodeURIComponent(rawTokenA2)}/contributions`,
        { method: 'POST', formData: f }
      );
      if (r.status === 429) {
        hitRateLimit = true;
        retryAfterHeader = r.headers.get('retry-after');
        break;
      }
      assert.equal(r.status, 201);
    }
    assert.equal(hitRateLimit, true, 'Expected 429 rate limit after rapid consecutive public uploads');
    assert.ok(retryAfterHeader && Number(retryAfterHeader) > 0, 'Expected positive Retry-After header');

    // -------------------------------------------------------------------------
    // TEST 18: Demo isolation verification
    // -------------------------------------------------------------------------
    console.log('Test 18: Demo data isolation check...');
    const finalDb = JSON.parse(fs.readFileSync(dbJsonPath, 'utf8')) as {
      experiences?: Array<{ title: string }>;
      weddingGuestContributions?: Array<{ guest_name: string }>;
    };
    assert.equal(finalDb.experiences?.length, 2, 'Zero demo experiences should exist in real DB');
    assert.ok(
      !(finalDb.weddingGuestContributions || []).some(
        (c) => c.guest_name === 'Sofia & Julian' || c.guest_name === 'Aunt Beatrice'
      ),
      'Demo guest contributions must stay isolated from real DB'
    );

    console.log('ALL 18 WEDDING QR PHOTO SHARING & GUESTBOOK AUDIT CHECKS PASSED!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
