import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-guest-invite-'));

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

interface ApiResp<T = Record<string, unknown>> {
  status: number;
  headers: Headers;
  data: T;
  cookies: Record<string, string>;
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
    } = {}
  ): Promise<ApiResp<T>> {
    const method = opts.method || 'GET';
    const headers: Record<string, string> = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers['X-Requested-With'] = 'XMLHttpRequest';
    }
    if (opts.token) {
      headers.Authorization = `Bearer ${opts.token}`;
    }
    if (opts.cookieHeader) {
      headers.Cookie = opts.cookieHeader;
    }
    let payloadBody: string | undefined;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payloadBody = JSON.stringify(opts.body);
    }
    const res = await fetch(`${baseUrl}${pathname}`, {
      method,
      headers,
      body: payloadBody,
    });
    const cookies = parseSetCookies(res.headers);
    const text = await res.text();
    let data = {} as T;
    try {
      data = text ? (JSON.parse(text) as T) : ({} as T);
    } catch {
      data = { raw: text } as unknown as T;
    }
    return { status: res.status, headers: res.headers, data, cookies };
  }

  try {
    console.log('1. Creating owner, calendars, memory wall & invitations...');
    const ownerSignup = await api<{ token: string; user: { id: string } }>('/api/auth/setup', {
      method: 'POST',
      body: {
        fullName: 'Owner Olivia',
        email: 'olivia@guest-test.local',
        password: 'OliviaPassword!2026',
      },
    });
    assert.equal(ownerSignup.status, 201);
    const ownerToken = ownerSignup.data.token;

    const calARes = await api<{ calendar: { id: string } }>('/api/calendars', {
      method: 'POST',
      token: ownerToken,
      body: {
        calendar_title: 'December Keepsake',
        baby_name: 'Noah',
        calendar_year: 2026,
        total_days: 24,
      },
    });
    assert.equal(calARes.status, 201);
    const calAId = calARes.data.calendar.id;

    const calBRes = await api<{ calendar: { id: string } }>('/api/calendars', {
      method: 'POST',
      token: ownerToken,
      body: {
        calendar_title: 'Private Second Calendar',
        baby_name: 'Maya',
        calendar_year: 2026,
        total_days: 24,
      },
    });
    assert.equal(calBRes.status, 201);
    const calBId = calBRes.data.calendar.id;

    const wallRes = await api<{ memoryWall: { id: string } }>('/api/memory-walls', {
      method: 'POST',
      token: ownerToken,
      body: { title: 'Olivia Family Wall', layout_style: 'masonry', access_mode: 'invite' },
    });
    assert.equal(wallRes.status, 201);
    const wallId = wallRes.data.memoryWall.id;

    const viewerCalInv = await api<{ rawToken: string }>(`/api/admin/invitations?calendarId=${calAId}`, {
      method: 'POST',
      token: ownerToken,
      body: { invited_name: 'Family & Friends', invited_role: 'viewer', max_uses: null },
    });
    assert.equal(viewerCalInv.status, 201);

    const editorCalInv = await api<{ rawToken: string }>(`/api/admin/invitations?calendarId=${calAId}`, {
      method: 'POST',
      token: ownerToken,
      body: { invited_name: 'Co-Editor', invited_role: 'editor', max_uses: 5 },
    });
    assert.equal(editorCalInv.status, 201);

    const viewerWallInv = await api<{ rawToken: string }>(`/api/admin/invitations?memoryWallId=${wallId}`, {
      method: 'POST',
      token: ownerToken,
      body: { invited_name: 'Wall Guest', invited_role: 'viewer', max_uses: 5 },
    });
    assert.equal(viewerWallInv.status, 201);

    console.log('2. Verifying editor & non-calendar invites still require sign-in...');
    const editorUnauth = await api(`/api/invite/${encodeURIComponent(editorCalInv.data.rawToken)}/accept`, {
      method: 'POST',
      body: { displayName: 'Unauthorized Editor' },
    });
    assert.equal(editorUnauth.status, 401);

    const wallUnauth = await api(`/api/invite/${encodeURIComponent(viewerWallInv.data.rawToken)}/accept`, {
      method: 'POST',
      body: { displayName: 'Unauthorized Wall Guest' },
    });
    assert.equal(wallUnauth.status, 401);

    console.log('3. Accepting viewer calendar invite without account (named guest + blank optional guest)...');
    const previewRes = await api<{ valid: boolean; resource_type: string; invited_role: string }>(
      `/api/invite/${encodeURIComponent(viewerCalInv.data.rawToken)}`
    );
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.data.valid, true);
    assert.equal(previewRes.data.resource_type, 'calendar');
    assert.equal(previewRes.data.invited_role, 'viewer');

    const guestAAccept = await api<{
      ok: boolean;
      token: string;
      calendarId: string | null;
      invitedName: string;
      invitedRole: string;
      guestAccess?: boolean;
    }>(`/api/invite/${encodeURIComponent(viewerCalInv.data.rawToken)}/accept`, {
      method: 'POST',
      body: { displayName: 'Aunt Sofia' },
    });
    assert.equal(guestAAccept.status, 200);
    assert.equal(guestAAccept.data.guestAccess, true);
    assert.equal(guestAAccept.data.invitedName, 'Aunt Sofia');
    assert.equal(guestAAccept.data.invitedRole, 'viewer');
    assert.equal(guestAAccept.data.calendarId, calAId);
    const guestACookie = `lm_family_session=${guestAAccept.cookies.lm_family_session || guestAAccept.data.token}`;

    const guestBAccept = await api<{
      ok: boolean;
      token: string;
      invitedName: string;
      guestAccess?: boolean;
    }>('/api/family/verify-invite', {
      method: 'POST',
      body: { inviteToken: viewerCalInv.data.rawToken, displayName: '   ' },
    });
    assert.equal(guestBAccept.status, 200);
    assert.equal(guestBAccept.data.guestAccess, true);
    assert.equal(guestBAccept.data.invitedName, 'Family Member');
    const guestBCookie = `lm_family_session=${guestBAccept.cookies.lm_family_session || guestBAccept.data.token}`;

    console.log('4. Verifying guest session auth status, calendar view, family notes & reactions...');
    const statusA = await api<{
      authenticated: boolean;
      hasFamilyAccess: boolean;
      guestViewer: { memberId: string; calendarId: string; memberName: string } | null;
    }>(`/api/auth/status?calendarId=${calAId}`, { cookieHeader: guestACookie });
    assert.equal(statusA.status, 200);
    assert.equal(statusA.data.authenticated, false);
    assert.equal(statusA.data.hasFamilyAccess, true);
    assert.equal(statusA.data.guestViewer?.memberName, 'Aunt Sofia');
    assert.equal(statusA.data.guestViewer?.calendarId, calAId);
    const guestAMemberId = statusA.data.guestViewer!.memberId;

    const calPublicA = await api<{ requires_access?: boolean }>(`/api/public/calendar?calendarId=${calAId}`, {
      cookieHeader: guestACookie,
    });
    assert.equal(calPublicA.status, 200);
    assert.equal(calPublicA.data.requires_access, false);

    const noteA = await api<{
      comment: { id: string; author_name: string; author_user_id: string | null; author_member_id?: string | null };
    }>('/api/collaboration/comments', {
      method: 'POST',
      cookieHeader: guestACookie,
      body: {
        resource_type: 'calendar',
        resource_id: calAId,
        entry_id: 'day-1',
        body: 'So excited to follow every day!',
      },
    });
    assert.equal(noteA.status, 201);
    assert.equal(noteA.data.comment.author_name, 'Aunt Sofia');
    assert.equal(noteA.data.comment.author_user_id, null);
    assert.equal(noteA.data.comment.author_member_id, guestAMemberId);

    const noteB = await api<{
      comment: { id: string; author_name: string; author_user_id: string | null };
    }>('/api/collaboration/comments', {
      method: 'POST',
      cookieHeader: guestBCookie,
      body: {
        resource_type: 'calendar',
        resource_id: calAId,
        entry_id: 'day-1',
        body: 'Warm holiday wishes!',
      },
    });
    assert.equal(noteB.status, 201);
    assert.equal(noteB.data.comment.author_name, 'Family Member');
    assert.equal(noteB.data.comment.author_user_id, null);

    // Reactions are tracked independently per guest member
    const reactA = await api<{
      reactions: Array<{ reaction_type: string; count: number; user_reacted: boolean }>;
    }>('/api/collaboration/reactions', {
      method: 'POST',
      cookieHeader: guestACookie,
      body: {
        resource_type: 'calendar',
        resource_id: calAId,
        entry_id: 'day-1',
        reaction_type: 'heart',
      },
    });
    assert.equal(reactA.status, 200);
    assert.equal(reactA.data.reactions.find((r) => r.reaction_type === 'heart')?.count, 1);
    assert.equal(reactA.data.reactions.find((r) => r.reaction_type === 'heart')?.user_reacted, true);

    const listB = await api<{
      reactions: Array<{ reaction_type: string; count: number; user_reacted: boolean }>;
    }>(`/api/collaboration/comments?resourceType=calendar&resourceId=${calAId}&entryId=day-1`, {
      cookieHeader: guestBCookie,
    });
    assert.equal(listB.status, 200);
    assert.equal(listB.data.reactions.find((r) => r.reaction_type === 'heart')?.count, 1);
    assert.equal(listB.data.reactions.find((r) => r.reaction_type === 'heart')?.user_reacted, false);

    const reactB = await api<{
      reactions: Array<{ reaction_type: string; count: number; user_reacted: boolean }>;
    }>('/api/collaboration/reactions', {
      method: 'POST',
      cookieHeader: guestBCookie,
      body: {
        resource_type: 'calendar',
        resource_id: calAId,
        entry_id: 'day-1',
        reaction_type: 'heart',
      },
    });
    assert.equal(reactB.status, 200);
    assert.equal(reactB.data.reactions.find((r) => r.reaction_type === 'heart')?.count, 2);
    assert.equal(reactB.data.reactions.find((r) => r.reaction_type === 'heart')?.user_reacted, true);

    const untoggleA = await api<{
      reactions: Array<{ reaction_type: string; count: number; user_reacted: boolean }>;
    }>('/api/collaboration/reactions', {
      method: 'POST',
      cookieHeader: guestACookie,
      body: {
        resource_type: 'calendar',
        resource_id: calAId,
        entry_id: 'day-1',
        reaction_type: 'heart',
      },
    });
    assert.equal(untoggleA.status, 200);
    assert.equal(untoggleA.data.reactions.find((r) => r.reaction_type === 'heart')?.count, 1);
    assert.equal(untoggleA.data.reactions.find((r) => r.reaction_type === 'heart')?.user_reacted, false);

    console.log('5. Verifying self-delete, cross-calendar isolation & immediate revocation...');
    assert.equal(
      (
        await api(`/api/collaboration/comments/${noteA.data.comment.id}`, {
          method: 'DELETE',
          cookieHeader: guestBCookie,
        })
      ).status,
      403
    );
    assert.equal(
      (
        await api(`/api/collaboration/comments/${noteB.data.comment.id}`, {
          method: 'DELETE',
          cookieHeader: guestBCookie,
        })
      ).status,
      200
    );

    // Cross-calendar isolation
    assert.equal(
      (
        await api('/api/collaboration/comments', {
          method: 'POST',
          cookieHeader: guestACookie,
          body: {
            resource_type: 'calendar',
            resource_id: calBId,
            entry_id: 'day-1',
            body: 'Should fail on Cal B',
          },
        })
      ).status,
      401
    );

    // Revoke Guest A -> immediately loses access to status, calendar, notes & reactions
    assert.equal(
      (
        await api(`/api/admin/members/${guestAMemberId}/revoke?calendarId=${calAId}`, {
          method: 'POST',
          token: ownerToken,
        })
      ).status,
      200
    );
    const revokedStatus = await api<{ hasFamilyAccess: boolean; guestViewer: unknown }>(
      `/api/auth/status?calendarId=${calAId}`,
      { cookieHeader: guestACookie }
    );
    assert.equal(revokedStatus.data.hasFamilyAccess, false);
    assert.equal(revokedStatus.data.guestViewer, null);
    assert.equal(
      (
        await api('/api/collaboration/comments', {
          method: 'POST',
          cookieHeader: guestACookie,
          body: {
            resource_type: 'calendar',
            resource_id: calAId,
            entry_id: 'day-1',
            body: 'Revoked guest note',
          },
        })
      ).status,
      401
    );

    console.log('ALL ACCOUNTLESS CALENDAR INVITATION, OPTIONAL NAME, NOTES & REACTIONS TESTS PASSED!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('GUEST CALENDAR INVITE TEST SUITE FAILED:', err);
  process.exit(1);
});
