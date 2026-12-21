import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import sharp from 'sharp';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-social-sharing-audit-'));

// Isolate persistence to /tmp and disable remote DB/S3 bindings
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

async function main() {
  const { createApiApp } = await import('../server/app.ts');
  const { renderShareRouteHtml } = await import('../server/shareMeta.ts');
  const { SHARE_TRANSLATIONS, createShareTranslator } = await import('../src/lib/shareI18n.ts');
  const { buildDestinationShareUrl, SOCIAL_DESTINATIONS } = await import(
    '../src/lib/socialDestinations.ts'
  );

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
      create: { width: 96, height: 72, channels: 3, background: { r: 152, g: 76, b: 88 } },
    })
      .jpeg({ quality: 88 })
      .toBuffer();

    console.log('Setup: Creating test users (OwnerA, EditorA, ViewerA, OwnerB)...');
    const setupRes = await api('/api/auth/setup', {
      method: 'POST',
      body: {
        name: 'Platform Admin',
        email: 'admin-share@example.com',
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

    const ownerA = await signup('Clara Owner', 'clara-share@example.com');
    const editorA = await signup('Lucas Editor', 'lucas-share@example.com');
    const viewerA = await signup('Beatrice Viewer', 'beatrice-share@example.com');
    const ownerB = await signup('Marco Outsider', 'marco-share@example.com');

    // -------------------------------------------------------------------------
    // 1. Create all 6 experience types
    // -------------------------------------------------------------------------
    console.log('1. Creating saved keepsakes across all 6 STORYNORA experience types...');

    // (a) Advent Calendar
    const todayDate = new Date().toISOString().slice(0, 10);
    const futureYearDate = `${new Date().getUTCFullYear() + 2}-12-24`;
    const calRes = await api<{ calendar: { id: string } }>('/api/calendars', {
      method: 'POST',
      token: ownerA.token,
      body: {
        calendar_title: 'Clara Winter Advent 2026',
        baby_name: 'Nora',
        start_date: todayDate,
        total_days: 4,
        theme_id: 'christmas-heritage',
      },
    });
    assert.equal(calRes.status, 201);
    const calId = calRes.data.calendar.id;

    // Upload Day 1 photo + publish today
    const calPhotoForm = new FormData();
    calPhotoForm.append('photo', new Blob([new Uint8Array(tinyJpegBuf)], { type: 'image/jpeg' }), 'day1.jpg');
    calPhotoForm.append('photo_title', 'First Snowfall');
    calPhotoForm.append('caption', 'Hot cocoa by the window');
    calPhotoForm.append('message', 'Happy Day 1!');
    calPhotoForm.append('status', 'published');
    const day1Up = await api(`/api/admin/days/1/photo?calendarId=${calId}`, {
      method: 'POST',
      token: ownerA.token,
      formData: calPhotoForm,
    });
    assert.equal(day1Up.status, 201);
    const day1Meta = await api(`/api/admin/days/1?calendarId=${calId}`, {
      method: 'PUT',
      token: ownerA.token,
      body: { scheduled_date: todayDate, status: 'published' },
    });
    assert.equal(day1Meta.status, 200);

    // Day 2: Future locked/draft surprise must NEVER leak
    const day2Meta = await api(`/api/admin/days/2?calendarId=${calId}`, {
      method: 'PUT',
      token: ownerA.token,
      body: {
        photo_title: 'SECRET FUTURE DOOR',
        message: 'Locked secret surprise that must never be visible before unlock',
        scheduled_date: futureYearDate,
        status: 'scheduled',
      },
    });
    assert.equal(day2Meta.status, 200);

    // Invite EditorA & ViewerA onto Calendar
    const calEdInv = await api<{ rawToken: string }>(`/api/admin/invitations?calendarId=${calId}`, {
      method: 'POST',
      token: ownerA.token,
      body: { invited_name: 'Lucas Editor', invited_role: 'editor' },
    });
    assert.equal(calEdInv.status, 201);
    assert.equal(
      (
        await api(`/api/invite/${calEdInv.data.rawToken}/accept`, {
          method: 'POST',
          token: editorA.token,
          body: { displayName: 'Lucas Editor' },
        })
      ).status,
      200
    );

    const calVwInv = await api<{ rawToken: string }>(`/api/admin/invitations?calendarId=${calId}`, {
      method: 'POST',
      token: ownerA.token,
      body: { invited_name: 'Beatrice Viewer', invited_role: 'viewer' },
    });
    assert.equal(calVwInv.status, 201);
    assert.equal(
      (
        await api(`/api/invite/${calVwInv.data.rawToken}/accept`, {
          method: 'POST',
          token: viewerA.token,
          body: { displayName: 'Beatrice Viewer' },
        })
      ).status,
      200
    );

    // (b) Memory Wall
    const wallRes = await api<{ memoryWall: { id: string } }>('/api/memory-walls', {
      method: 'POST',
      token: ownerA.token,
      body: {
        title: 'Family Courtyard Wall',
        description: 'Summers in the garden',
        theme_id: 'warm-editorial',
        layout_style: 'grid',
        access_mode: 'invite',
      },
    });
    assert.equal(wallRes.status, 201);
    const wallId = wallRes.data.memoryWall.id;

    const wallEntryForm = new FormData();
    wallEntryForm.append('photo', new Blob([new Uint8Array(tinyJpegBuf)], { type: 'image/jpeg' }), 'garden.jpg');
    wallEntryForm.append('title', 'Approved Garden Picnic');
    wallEntryForm.append('caption', 'Sunshine & figs');
    wallEntryForm.append('entry_date', '2026-07-14');
    const wallApproved = await api<{ entry: { id: string } }>(`/api/memory-walls/${wallId}/entries`, {
      method: 'POST',
      token: ownerA.token,
      formData: wallEntryForm,
    });
    assert.equal(wallApproved.status, 201);

    // Add EditorA to Memory Wall with moderation off or create pending entry via Editor + reject/pending check
    const wallEdInv = await api<{ rawToken: string }>(`/api/admin/invitations?memoryWallId=${wallId}`, {
      method: 'POST',
      token: ownerA.token,
      body: { invited_name: 'Lucas Editor', invited_role: 'editor' },
    });
    assert.equal(wallEdInv.status, 201);
    assert.equal(
      (
        await api(`/api/invite/${wallEdInv.data.rawToken}/accept`, {
          method: 'POST',
          token: editorA.token,
          body: { displayName: 'Lucas Editor' },
        })
      ).status,
      200
    );
    const wallPendingRes = await api<{ entry: { id: string } }>(`/api/memory-walls/${wallId}/entries`, {
      method: 'POST',
      token: ownerA.token,
      body: { title: 'UNAPPROVED WALL SECRET', description: 'Should be rejected and hidden' },
    });
    assert.equal(wallPendingRes.status, 201);
    assert.equal(
      (
        await api(`/api/memory-walls/${wallId}/entries/${wallPendingRes.data.entry.id}/approve`, {
          method: 'POST',
          token: ownerA.token,
          body: { decision: 'rejected' },
        })
      ).status,
      200
    );

    // Add comment on Memory Wall
    assert.equal(
      (
        await api('/api/collaboration/comments', {
          method: 'POST',
          token: ownerA.token,
          body: {
            resource_type: 'memory_wall',
            resource_id: wallId,
            body: 'Such a warm afternoon together!',
          },
        })
      ).status,
      201
    );

    // (c) Baby's First Year
    const babyRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerA.token,
      body: {
        experience_type: 'baby_first_year',
        title: "Nora's First Year Book",
        subtitle: 'Twelve months of tiny wonders',
        theme_id: 'pastel-nursery',
        access_mode: 'invite',
      },
    });
    assert.equal(babyRes.status, 201);
    const babyId = babyRes.data.experience.id;
    const babyEntryRes = await api(`/api/experiences/${babyId}/entries`, {
      method: 'POST',
      token: ownerA.token,
      body: {
        entry_type: 'milestone',
        title: 'First Smile',
        body: 'Smiled right after morning nap.',
        entry_date: '2026-03-04',
      },
    });
    assert.equal(babyEntryRes.status, 201);

    // (d) Digital Time Capsule
    const capsuleRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerA.token,
      body: {
        experience_type: 'time_capsule',
        title: 'For Nora at Age 18',
        subtitle: 'Sealed family letters',
        theme_id: 'luxury-minimal',
        access_mode: 'invite',
      },
    });
    assert.equal(capsuleRes.status, 201);
    const capsuleId = capsuleRes.data.experience.id;
    assert.equal(
      (
        await api(`/api/experiences/${capsuleId}/entries`, {
          method: 'POST',
          token: ownerA.token,
          body: {
            entry_type: 'letter',
            title: 'TOP SECRET CAPSULE LETTER',
            body: 'Do not reveal while sealed!',
            entry_date: '2026-06-01',
          },
        })
      ).status,
      201
    );
    const futureCapsuleDate = new Date(Date.now() + 30 * 86400_000).toISOString();
    assert.equal(
      (
        await api(`/api/experiences/${capsuleId}/capsule/seal`, {
          method: 'POST',
          token: ownerA.token,
          body: { capsule_open_at: futureCapsuleDate },
        })
      ).status,
      200
    );

    // (e) Wedding & Pregnancy + QR guest moderation check
    const wedRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerA.token,
      body: {
        experience_type: 'wedding',
        title: 'Clara & Lucas Wedding Album',
        subtitle: 'September 2026',
        theme_id: 'romantic-rose',
        access_mode: 'invite',
      },
    });
    assert.equal(wedRes.status, 201);
    const wedId = wedRes.data.experience.id;

    // Configure wedding QR guest sharing, upload approved + hidden + pending guest entries
    const wedTokRes = await api<{ rawToken: string }>(`/api/experiences/${wedId}/wedding-share/token`, {
      method: 'POST',
      token: ownerA.token,
    });
    assert.equal(wedTokRes.status, 200);
    const wedQrRawToken = wedTokRes.data.rawToken;
    assert.equal(
      (
        await api(`/api/experiences/${wedId}/wedding-share`, {
          method: 'PATCH',
          token: ownerA.token,
          body: { enabled: true, require_approval: true, allow_messages: true },
        })
      ).status,
      200
    );

    const submitGuestWish = async (guestName: string, message: string, withPhoto: boolean) => {
      const f = new FormData();
      f.append('guestName', guestName);
      f.append('message', message);
      f.append('consentAccepted', 'true');
      if (withPhoto) {
        f.append('photos', new Blob([new Uint8Array(tinyJpegBuf)], { type: 'image/jpeg' }), 'guest.jpg');
      }
      const r = await api<{ contributionId: string }>(
        `/api/public/wedding-share/${encodeURIComponent(wedQrRawToken)}/contributions`,
        { method: 'POST', formData: f }
      );
      assert.equal(r.status, 201);
      return r.data.contributionId;
    };

    const gApprovedId = await submitGuestWish('Aunt Elena', 'Approved courtyard toast!', true);
    const gHiddenId = await submitGuestWish('Hidden Guest', 'SECRET HIDDEN CONTRIBUTION', true);
    await submitGuestWish('Pending Guest', 'SECRET PENDING CONTRIBUTION', false);

    assert.equal(
      (
        await api(`/api/experiences/${wedId}/wedding-guest/contributions/${gApprovedId}`, {
          method: 'PATCH',
          token: ownerA.token,
          body: { action: 'approve' },
        })
      ).status,
      200
    );
    assert.equal(
      (
        await api(`/api/experiences/${wedId}/wedding-guest/contributions/${gHiddenId}`, {
          method: 'PATCH',
          token: ownerA.token,
          body: { action: 'approve' },
        })
      ).status,
      200
    );
    assert.equal(
      (
        await api(`/api/experiences/${wedId}/wedding-guest/contributions/${gHiddenId}`, {
          method: 'PATCH',
          token: ownerA.token,
          body: { action: 'hide' },
        })
      ).status,
      200
    );

    const pregRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerA.token,
      body: {
        experience_type: 'pregnancy',
        title: 'Waiting For Baby Nora',
        theme_id: 'pastel-nursery',
        access_mode: 'invite',
      },
    });
    assert.equal(pregRes.status, 201);
    const pregId = pregRes.data.experience.id;

    // (f) Birthday / Anniversary
    const bdayRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerA.token,
      body: {
        experience_type: 'birthday',
        title: "Grandma's 70th Celebration",
        theme_id: 'luxury-minimal',
        access_mode: 'invite',
      },
    });
    assert.equal(bdayRes.status, 201);
    const bdayId = bdayRes.data.experience.id;

    // -------------------------------------------------------------------------
    // 2. RBAC & Authentication checks on /api/shares*
    // -------------------------------------------------------------------------
    console.log('2. Verifying RBAC and authentication boundaries...');
    assert.equal((await api(`/api/shares?resourceType=calendar&resourceId=${calId}`)).status, 401);
    assert.equal(
      (
        await api('/api/shares', {
          method: 'POST',
          body: { resource_type: 'calendar', resource_id: calId },
        })
      ).status,
      401
    );

    // OwnerA creates share link for Calendar
    const calShareCreate = await api<{
      share: { id: string; token_prefix: string; share_path: string; status: string };
      rawToken: string;
    }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'calendar',
        resource_id: calId,
        visibility: 'link',
        custom_message: 'Open our winter keepsake',
        show_creator_name: false,
        show_cover_photo: true,
        include_comments: false,
        allow_media_download: true,
      },
    });
    assert.equal(calShareCreate.status, 201);
    const calShareId = calShareCreate.data.share.id;
    const calRawToken = calShareCreate.data.rawToken;
    assert.ok(calRawToken.length >= 32, 'Share token must have >= 32 characters');
    assert.ok(!calRawToken.includes(calId) && !calRawToken.includes('clara'));
    assert.equal(calShareCreate.data.share.token_prefix, calRawToken.slice(0, 8));
    assert.equal(calShareCreate.data.share.status, 'active');

    // EditorA CAN list and create/update on Calendar
    const edList = await api<{ shares: unknown[] }>(
      `/api/shares?resourceType=calendar&resourceId=${calId}`,
      { token: editorA.token }
    );
    assert.equal(edList.status, 200);
    assert.ok(edList.data.shares.length >= 1);

    const edCreate = await api<{ share: { id: string }; rawToken: string }>('/api/shares', {
      method: 'POST',
      token: editorA.token,
      body: { resource_type: 'calendar', resource_id: calId, custom_message: 'From Editor' },
    });
    assert.equal(edCreate.status, 201);
    assert.notEqual(edCreate.data.rawToken, calRawToken, 'Tokens must be unique per link');

    // ViewerA CANNOT list, create, patch, or revoke
    assert.equal(
      (await api(`/api/shares?resourceType=calendar&resourceId=${calId}`, { token: viewerA.token })).status,
      403
    );
    assert.equal(
      (
        await api('/api/shares', {
          method: 'POST',
          token: viewerA.token,
          body: { resource_type: 'calendar', resource_id: calId },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await api(`/api/shares/${calShareId}`, {
          method: 'PATCH',
          token: viewerA.token,
          body: { custom_message: 'Tamper' },
        })
      ).status,
      403
    );
    assert.equal(
      (await api(`/api/shares/${calShareId}/revoke`, { method: 'POST', token: viewerA.token })).status,
      403
    );

    // OwnerB (outsider) CANNOT list, create, patch, or revoke
    assert.equal(
      (await api(`/api/shares?resourceType=calendar&resourceId=${calId}`, { token: ownerB.token })).status,
      403
    );
    assert.equal(
      (
        await api('/api/shares', {
          method: 'POST',
          token: ownerB.token,
          body: { resource_type: 'calendar', resource_id: calId },
        })
      ).status,
      403
    );
    assert.equal(
      (await api(`/api/shares/${calShareId}/revoke`, { method: 'POST', token: ownerB.token })).status,
      403
    );

    // Verify plaintext rawToken is NOT stored unencrypted in local db.json
    const dbRaw = fs.readFileSync(path.join(tmpDir, 'db.json'), 'utf8');
    assert.ok(!dbRaw.includes(calRawToken), 'Raw social share token must not be stored in plaintext on disk');

    // -------------------------------------------------------------------------
    // 3. Calendar content filtering (published vs future/draft doors) + DTO safety
    // -------------------------------------------------------------------------
    console.log('3. Testing Calendar public payload filtering, DTO sanitization, and view counter...');
    const calPub = await api<{
      status: string;
      share: { creator_name: string | null; allow_media_download: boolean };
      experience: { title: string; cover_photo_url: string | null };
      items: Array<{ title: string; body: string; day_number: number }>;
      calendar_experience?: {
        calendar_title: string;
        days: Array<{
          day_number: number;
          is_available: boolean;
          photo_title: string | null;
          message: string | null;
          photo_url: string | null;
        }>;
      };
    }>(`/api/public/share/${encodeURIComponent(calRawToken)}`);
    assert.equal(calPub.status, 200);
    assert.equal(calPub.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
    assert.equal(calPub.data.status, 'active');
    assert.equal(calPub.data.share.creator_name, null, 'Creator name hidden when toggle false');
    assert.equal(calPub.data.items.length, 1, 'Only Day 1 should be visible; Day 2 is future/locked');
    assert.equal(calPub.data.items[0].day_number, 1);
    assert.ok(calPub.data.calendar_experience, 'Active calendar share must include interactive calendar_experience');
    assert.ok(calPub.data.calendar_experience!.days.length >= 2, 'calendar_experience must include locked doors for the 24-door grid');
    const sharedDay1 = calPub.data.calendar_experience!.days.find((d) => d.day_number === 1);
    const sharedDay2 = calPub.data.calendar_experience!.days.find((d) => d.day_number === 2);
    assert.equal(sharedDay1?.is_available, true, 'Day 1 should be interactive/available');
    assert.equal(sharedDay2?.is_available, false, 'Day 2 must remain locked');
    assert.equal(sharedDay2?.photo_title, null, 'Locked door title must be null');
    assert.equal(sharedDay2?.message, null, 'Locked door message must be null');
    assert.equal(sharedDay2?.photo_url, null, 'Locked door photo_url must be null');
    const calJson = JSON.stringify(calPub.data);
    assert.ok(!calJson.includes('SECRET FUTURE DOOR'));
    assert.ok(!calJson.includes('clara-share@example.com'));
    assert.ok(!calJson.includes(ownerA.user.id));
    assert.ok(!calJson.includes(calId), 'Internal calendar UUID must not leak in public share payload');

    // Toggle show_creator_name true -> creator name visible without email
    assert.equal(
      (
        await api(`/api/shares/${calShareId}`, {
          method: 'PATCH',
          token: ownerA.token,
          body: { show_creator_name: true },
        })
      ).status,
      200
    );
    const calPub2 = await api<{ share: { creator_name: string | null } }>(
      `/api/public/share/${encodeURIComponent(calRawToken)}?skipCount=1`
    );
    assert.equal(calPub2.status, 200);
    assert.equal(calPub2.data.share.creator_name, 'Clara Owner');

    // Verify view_count incremented once (not twice due to skipCount=1)
    const listedAfter = await api<{ shares: Array<{ id: string; view_count: number }> }>(
      `/api/shares?resourceType=calendar&resourceId=${calId}`,
      { token: ownerA.token }
    );
    const calShareMeta = listedAfter.data.shares.find((s) => s.id === calShareId);
    assert.equal(calShareMeta?.view_count, 1);

    // -------------------------------------------------------------------------
    // 4. Memory Wall, Comments toggle, and Revocation / Expiration / 404
    // -------------------------------------------------------------------------
    console.log('4. Testing Memory Wall moderation filtering, comments toggle, revocation & expiration...');
    const wallShareRes = await api<{ share: { id: string }; rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'memory_wall',
        resource_id: wallId,
        include_comments: false,
        custom_message: 'Look at our courtyard memories',
      },
    });
    assert.equal(wallShareRes.status, 201);
    const wallShareId = wallShareRes.data.share.id;
    const wallToken = wallShareRes.data.rawToken;

    const wallPubNoComments = await api<{
      items: Array<{ title: string }>;
      comments: Array<{ body: string }>;
    }>(`/api/public/share/${encodeURIComponent(wallToken)}`);
    assert.equal(wallPubNoComments.status, 200);
    assert.equal(wallPubNoComments.data.items.length, 1);
    assert.equal(wallPubNoComments.data.items[0].title, 'Approved Garden Picnic');
    assert.equal(wallPubNoComments.data.comments.length, 0);
    assert.ok(!JSON.stringify(wallPubNoComments.data).includes('UNAPPROVED WALL SECRET'));

    // Enable include_comments
    assert.equal(
      (
        await api(`/api/shares/${wallShareId}`, {
          method: 'PATCH',
          token: ownerA.token,
          body: { include_comments: true },
        })
      ).status,
      200
    );
    const wallPubWithComments = await api<{ comments: Array<{ body: string }> }>(
      `/api/public/share/${encodeURIComponent(wallToken)}`
    );
    assert.equal(wallPubWithComments.status, 200);
    assert.equal(wallPubWithComments.data.comments.length, 1);
    assert.equal(wallPubWithComments.data.comments[0].body, 'Such a warm afternoon together!');

    // Expiration -> 410
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    assert.equal(
      (
        await api(`/api/shares/${wallShareId}`, {
          method: 'PATCH',
          token: ownerA.token,
          body: { expires_at: pastIso },
        })
      ).status,
      200
    );
    const expiredResp = await api<{ status: string }>(`/api/public/share/${encodeURIComponent(wallToken)}`);
    assert.equal(expiredResp.status, 410);
    assert.equal(expiredResp.data.status, 'expired');

    // Immediate Revocation -> 403
    const revokeResp = await api<{ share: { status: string; is_active: boolean; share_path: string | null } }>(
      `/api/shares/${calShareId}/revoke`,
      { method: 'POST', token: ownerA.token }
    );
    assert.equal(revokeResp.status, 200);
    assert.equal(revokeResp.data.share.status, 'revoked');
    assert.equal(revokeResp.data.share.is_active, false);
    assert.equal(revokeResp.data.share.share_path, null);

    const afterRevokePub = await api<{ status: string }>(
      `/api/public/share/${encodeURIComponent(calRawToken)}`
    );
    assert.equal(afterRevokePub.status, 403);
    assert.equal(afterRevokePub.data.status, 'revoked');

    // Random nonexistent token -> 404
    const notFoundPub = await api<{ status: string }>('/api/public/share/nonexistent_random_token_1234567890');
    assert.equal(notFoundPub.status, 404);
    assert.equal(notFoundPub.data.status, 'not_found');

    // -------------------------------------------------------------------------
    // 5. Sealed vs Opened Digital Time Capsule, Baby's First Year, Wedding, Pregnancy, Birthday
    // -------------------------------------------------------------------------
    console.log("5. Testing Time Capsule seal/reveal, Baby's First Year, Wedding guest filtering, Pregnancy, and Birthday...");
    const capShare = await api<{ share: { id: string }; rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: { resource_type: 'experience', resource_id: capsuleId },
    });
    assert.equal(capShare.status, 201);
    const sealedCapPub = await api<{
      experience: { is_capsule_locked: boolean; cover_photo_url: string | null };
      items: unknown[];
      chapters: unknown[];
    }>(`/api/public/share/${encodeURIComponent(capShare.data.rawToken)}`);
    assert.equal(sealedCapPub.status, 200);
    assert.equal(sealedCapPub.data.experience.is_capsule_locked, true);
    assert.equal(sealedCapPub.data.items.length, 0);
    assert.equal(sealedCapPub.data.experience.cover_photo_url, null);
    assert.ok(!JSON.stringify(sealedCapPub.data).includes('TOP SECRET CAPSULE LETTER'));

    // Create a second capsule whose reveal time has arrived, open it, and verify letters reveal cleanly
    const openCapCreate = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerA.token,
      body: {
        experience_type: 'time_capsule',
        title: 'Opened 2020 Family Capsule',
        subtitle: 'Now unlocked',
        theme_id: 'luxury-minimal',
        access_mode: 'invite',
      },
    });
    assert.equal(openCapCreate.status, 201);
    const openedCapId = openCapCreate.data.experience.id;
    assert.equal(
      (
        await api(`/api/experiences/${openedCapId}/entries`, {
          method: 'POST',
          token: ownerA.token,
          body: {
            entry_type: 'letter',
            title: 'REVEALED CAPSULE LETTER',
            body: 'Happy 18th birthday from 2020!',
            entry_date: '2020-06-01',
          },
        })
      ).status,
      201
    );
    const pastCapsuleDate = new Date(Date.now() - 60_000).toISOString();
    assert.equal(
      (
        await api(`/api/experiences/${openedCapId}/capsule/seal`, {
          method: 'POST',
          token: ownerA.token,
          body: { capsule_open_at: pastCapsuleDate },
        })
      ).status,
      200
    );
    assert.equal(
      (
        await api(`/api/experiences/${openedCapId}/capsule/open`, {
          method: 'POST',
          token: ownerA.token,
        })
      ).status,
      200
    );
    const openedCapShare = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: { resource_type: 'experience', resource_id: openedCapId },
    });
    assert.equal(openedCapShare.status, 201);
    const openedCapPub = await api<{
      experience: { is_capsule_locked: boolean };
      items: Array<{ title: string }>;
    }>(`/api/public/share/${encodeURIComponent(openedCapShare.data.rawToken)}`);
    assert.equal(openedCapPub.status, 200);
    assert.equal(openedCapPub.data.experience.is_capsule_locked, false);
    assert.equal(openedCapPub.data.items.length, 1);
    assert.equal(openedCapPub.data.items[0].title, 'REVEALED CAPSULE LETTER');

    // Baby's First Year
    const babyShare = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: { resource_type: 'experience', resource_id: babyId },
    });
    assert.equal(babyShare.status, 201);
    const babyPub = await api<{
      experience: { experience_type: string };
      chapters: Array<{ title: string }>;
      items: Array<{ title: string }>;
    }>(`/api/public/share/${encodeURIComponent(babyShare.data.rawToken)}`);
    assert.equal(babyPub.status, 200);
    assert.equal(babyPub.data.experience.experience_type, 'baby_first_year');
    assert.ok(babyPub.data.chapters.length >= 1, 'Expected Baby First Year default chapters');
    assert.equal(babyPub.data.items.length, 1);

    // Wedding Album (approved guest wishes included; hidden & pending excluded!)
    const wedShare = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'experience',
        resource_id: wedId,
        custom_message: 'Highlights from our autumn wedding',
      },
    });
    assert.equal(wedShare.status, 201);
    const wedPub = await api<{
      experience: { experience_type: string };
      items: Array<{ kind: string; body: string; photo_url: string | null }>;
    }>(`/api/public/share/${encodeURIComponent(wedShare.data.rawToken)}`);
    assert.equal(wedPub.status, 200);
    assert.equal(wedPub.data.experience.experience_type, 'wedding');
    const wedGuestItems = wedPub.data.items.filter((i) => i.kind === 'wedding_guest');
    assert.equal(wedGuestItems.length, 1, 'Only approved and non-hidden wedding guest contribution should appear');
    assert.equal(wedGuestItems[0].body, 'Approved courtyard toast!');
    assert.ok(wedGuestItems[0].photo_url, 'Approved guest photo signed URL must be included');
    const wedJson = JSON.stringify(wedPub.data);
    assert.ok(!wedJson.includes('SECRET HIDDEN CONTRIBUTION'));
    assert.ok(!wedJson.includes('SECRET PENDING CONTRIBUTION'));

    // Pregnancy & Birthday shares
    const pregShare = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: { resource_type: 'experience', resource_id: pregId },
    });
    assert.equal(pregShare.status, 201);
    assert.equal((await api(`/api/public/share/${encodeURIComponent(pregShare.data.rawToken)}`)).status, 200);

    const bdayShare = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: { resource_type: 'experience', resource_id: bdayId },
    });
    assert.equal(bdayShare.status, 201);
    assert.equal((await api(`/api/public/share/${encodeURIComponent(bdayShare.data.rawToken)}`)).status, 200);

    // -------------------------------------------------------------------------
    // 6. Invite-only visibility, Password protection + cookie scoping, OG meta & PNG
    // -------------------------------------------------------------------------
    console.log('6. Verifying invite_only visibility, password protection & unlock scoping, SSR OG meta & PNG...');

    // Invite-only share on Calendar (ViewerA has access; OwnerB & anonymous do NOT)
    const inviteOnlyShare = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'calendar',
        resource_id: calId,
        visibility: 'invite_only',
        custom_message: 'Secret family-only title',
      },
    });
    assert.equal(inviteOnlyShare.status, 201);
    const invTok = inviteOnlyShare.data.rawToken;

    const invAnon = await api<{ status: string }>(`/api/public/share/${encodeURIComponent(invTok)}`);
    assert.equal(invAnon.status, 403);
    assert.equal(invAnon.data.status, 'invite_required');

    const invOutsider = await api<{ status: string }>(
      `/api/public/share/${encodeURIComponent(invTok)}`,
      { token: ownerB.token }
    );
    assert.equal(invOutsider.status, 403);
    assert.equal(invOutsider.data.status, 'invite_required');

    const invViewer = await api<{ status: string }>(
      `/api/public/share/${encodeURIComponent(invTok)}`,
      { token: viewerA.token }
    );
    assert.equal(invViewer.status, 200);
    assert.equal(invViewer.data.status, 'active');

    // Password-protected share #1 & #2 (ensure unlock token is scoped strictly per share)
    const pwShare1 = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'experience',
        resource_id: babyId,
        password: 'NoraPassword1',
        custom_message: 'Secret Baby Book Caption',
      },
    });
    assert.equal(pwShare1.status, 201);
    const pwTok1 = pwShare1.data.rawToken;

    const pwShare2 = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'experience',
        resource_id: bdayId,
        password: 'GrandmaPassword2',
      },
    });
    assert.equal(pwShare2.status, 201);
    const pwTok2 = pwShare2.data.rawToken;

    // Locked check (401 + no title/items leaked)
    const lockedRes = await api<{ status: string; experience?: unknown; share?: { custom_message: string } }>(
      `/api/public/share/${encodeURIComponent(pwTok1)}`
    );
    assert.equal(lockedRes.status, 401);
    assert.equal(lockedRes.data.status, 'password_required');
    assert.equal(lockedRes.data.experience, undefined);
    assert.equal(lockedRes.data.share?.custom_message, '');

    // Wrong password -> 401
    const wrongPwRes = await api<{ ok: boolean; reason: string }>(
      `/api/public/share/${encodeURIComponent(pwTok1)}/verify-password`,
      { method: 'POST', body: { password: 'WrongPassword' } }
    );
    assert.equal(wrongPwRes.status, 401);
    assert.equal(wrongPwRes.data.reason, 'invalid_password');

    // Correct password -> 200 + unlockToken + HttpOnly cookie
    const rightPwRes = await api<{ ok: boolean; unlockToken: string }>(
      `/api/public/share/${encodeURIComponent(pwTok1)}/verify-password`,
      { method: 'POST', body: { password: 'NoraPassword1' } }
    );
    assert.equal(rightPwRes.status, 200);
    assert.equal(rightPwRes.data.ok, true);
    assert.ok(rightPwRes.data.unlockToken.length > 20);
    const setCookieHeader = rightPwRes.headers.get('set-cookie') || '';
    assert.ok(setCookieHeader.includes('HttpOnly'), 'Unlock cookie must be HttpOnly');
    const cookiePair = setCookieHeader.split(';')[0];

    // Cookie & header unlock Share #1
    const unlockedByCookie = await api(`/api/public/share/${encodeURIComponent(pwTok1)}`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(unlockedByCookie.status, 200);

    const unlockedByHeader = await api(`/api/public/share/${encodeURIComponent(pwTok1)}`, {
      headers: { 'X-Share-Unlock': rightPwRes.data.unlockToken },
    });
    assert.equal(unlockedByHeader.status, 200);

    // Share #1 unlock MUST NOT unlock Share #2
    const crossUnlockAttempt = await api<{ status: string }>(
      `/api/public/share/${encodeURIComponent(pwTok2)}`,
      { headers: { 'X-Share-Unlock': rightPwRes.data.unlockToken } }
    );
    assert.equal(crossUnlockAttempt.status, 401);
    assert.equal(crossUnlockAttempt.data.status, 'password_required');

    // SSR Crawler Metadata & OG Image verification
    const baseHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const renderShareHtml = async (token: string) => {
      let capturedHtml = '';
      const headers: Record<string, string> = {};
      const mockReq = {
        path: `/share/${encodeURIComponent(token)}`,
        originalUrl: `/share/${encodeURIComponent(token)}`,
        protocol: 'https',
        headers: { host: 'storynora.example.test' },
      } as unknown as Parameters<typeof renderShareRouteHtml>[0];
      const mockRes = {
        setHeader(k: string, v: string) {
          headers[k.toLowerCase()] = v;
        },
        type() {
          return this;
        },
        send(body: string) {
          capturedHtml = body;
          return this;
        },
      } as unknown as Parameters<typeof renderShareRouteHtml>[1];
      await renderShareRouteHtml(mockReq, mockRes, baseHtml);
      return { html: capturedHtml, headers };
    };

    // Unprotected wedding share -> dynamic title + message + OG image URL + noindex header
    const activeHtml = await renderShareHtml(wedShare.data.rawToken);
    assert.equal(activeHtml.headers['x-robots-tag'], 'noindex, nofollow, noarchive');
    assert.ok(activeHtml.html.includes('Clara &amp; Lucas Wedding Album'));
    assert.ok(activeHtml.html.includes('Highlights from our autumn wedding'));
    assert.ok(activeHtml.html.includes(`/api/public/share/${wedShare.data.rawToken}/og-image`));
    assert.ok(activeHtml.html.includes('noindex, nofollow, noarchive'));

    // Protected (password or invite_only) & revoked shares -> generic fallback title, NEVER leak real title
    const pwHtml = await renderShareHtml(pwTok1);
    assert.ok(pwHtml.html.includes('Private Family Keepsake'));
    assert.ok(!pwHtml.html.includes("Nora's First Year Book"));
    assert.ok(!pwHtml.html.includes('Secret Baby Book Caption'));

    const invHtml = await renderShareHtml(invTok);
    assert.ok(invHtml.html.includes('Private Family Keepsake'));
    assert.ok(!invHtml.html.includes('Clara Winter Advent 2026'));
    assert.ok(!invHtml.html.includes('Secret family-only title'));

    const revokedHtml = await renderShareHtml(calRawToken);
    assert.ok(revokedHtml.html.includes('Private Family Keepsake'));
    assert.ok(!revokedHtml.html.includes('Clara Winter Advent 2026'));

    // OG Image endpoint returns valid PNG signature with noindex
    const ogPngActive = await api(`/api/public/share/${encodeURIComponent(wedShare.data.rawToken)}/og-image`);
    assert.equal(ogPngActive.status, 200);
    assert.equal(ogPngActive.headers.get('content-type'), 'image/png');
    assert.equal(ogPngActive.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
    assert.ok(ogPngActive.rawBuffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])));

    const ogPngProtected = await api(`/api/public/share/${encodeURIComponent(pwTok1)}/og-image`);
    assert.equal(ogPngProtected.status, 200);
    assert.equal(ogPngProtected.headers.get('content-type'), 'image/png');
    assert.ok(ogPngProtected.rawBuffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])));

    // -------------------------------------------------------------------------
    // 7. Rate limiting on password verification (>10 bad attempts -> 429)
    // -------------------------------------------------------------------------
    console.log('7. Testing password brute-force rate limit (429 + Retry-After)...');
    let hit429 = false;
    for (let i = 0; i < 12; i += 1) {
      const attempt = await api(`/api/public/share/${encodeURIComponent(pwTok2)}/verify-password`, {
        method: 'POST',
        body: { password: `BadPass${i}` },
      });
      if (attempt.status === 429) {
        assert.ok(attempt.headers.get('retry-after'), '429 must include Retry-After header');
        hit429 = true;
        break;
      }
      assert.equal(attempt.status, 401);
    }
    assert.ok(hit429, 'Expected 429 rate limit after exceeding 10 password verification attempts');

    // -------------------------------------------------------------------------
    // 8. Multilingual completeness (EN / RO / ES / FR) & destination builder
    // -------------------------------------------------------------------------
    console.log('8. Verifying EN/RO/ES/FR translations and destination URL builders...');
    const enKeys = Object.keys(SHARE_TRANSLATIONS.en);
    for (const lang of ['ro', 'es', 'fr'] as const) {
      const dict = SHARE_TRANSLATIONS[lang];
      for (const k of enKeys) {
        assert.ok(typeof dict[k] === 'string' && dict[k].trim().length > 0, `Missing ${lang}.${k}`);
      }
      const tr = createShareTranslator(lang);
      assert.notEqual(tr('share.modalTitle'), 'share.modalTitle');
    }

    for (const dest of SOCIAL_DESTINATIONS) {
      const built = buildDestinationShareUrl(dest.id, {
        url: `https://storynora.example.test/share/${wedShare.data.rawToken}`,
        title: 'Clara & Lucas Wedding',
        message: 'Highlights from our day',
        ogImageUrl: `https://storynora.example.test/api/public/share/${wedShare.data.rawToken}/og-image`,
      });
      assert.ok(built && built.length > 8, `Expected valid destination URL for ${dest.id}`);
    }

    // -------------------------------------------------------------------------
    // 9. Existing Invitation & Wedding QR flows remain operational
    // -------------------------------------------------------------------------
    console.log('9. Verifying existing family invitation and Wedding QR settings stay intact...');
    const existingWedCfg = await api(`/api/experiences/${wedId}/wedding-share`, { token: ownerA.token });
    assert.equal(existingWedCfg.status, 200);
    const existingInvInfo = await api(`/api/invite/${calVwInv.data.rawToken}`);
    assert.equal(existingInvInfo.status, 200);

    console.log('All Social Sharing Audit tests PASSED cleanly!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Social Sharing Audit FAILED:', err);
  process.exit(1);
});
