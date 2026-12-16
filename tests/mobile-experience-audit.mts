import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { getMobileCopy } from '../src/lib/mobileI18n.ts';
import { getWebPushCapability } from '../src/lib/pwaPush.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-mobile-audit-'));

// Force isolated local persistence in /tmp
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
  data: T;
}

function assertRecursiveStringParity(
  reference: Record<string, unknown>,
  target: Record<string, unknown>,
  lang: string,
  prefix = ''
): void {
  const refKeys = Object.keys(reference).sort();
  const targetKeys = Object.keys(target).sort();
  assert.deepEqual(
    targetKeys,
    refKeys,
    `Key mismatch in mobileI18n (${lang}) at "${prefix || 'root'}"`
  );
  for (const key of refKeys) {
    const nextPath = prefix ? `${prefix}.${key}` : key;
    const refVal = reference[key];
    const targetVal = target[key];
    if (typeof refVal === 'string') {
      assert.equal(typeof targetVal, 'string', `Expected string at ${lang}.${nextPath}`);
      assert.ok((targetVal as string).trim().length > 0, `Empty translation at ${lang}.${nextPath}`);
    } else if (refVal && typeof refVal === 'object' && !Array.isArray(refVal)) {
      assert.ok(
        targetVal && typeof targetVal === 'object' && !Array.isArray(targetVal),
        `Expected nested object at ${lang}.${nextPath}`
      );
      assertRecursiveStringParity(
        refVal as Record<string, unknown>,
        targetVal as Record<string, unknown>,
        lang,
        nextPath
      );
    }
  }
}

function verifyMobileI18nAndViewerArchitecture(): void {
  const enRoot = getMobileCopy('en') as unknown as Record<string, unknown>;
  for (const lang of ['ro', 'es', 'fr'] as const) {
    const dict = getMobileCopy(lang) as unknown as Record<string, unknown>;
    assertRecursiveStringParity(enRoot, dict, lang);
  }
  const pushCap = getWebPushCapability();
  assert.equal(pushCap.configuredServerEndpoint, false);

  // Structural verification of mobile PhotoModal order:
  // PHOTO -> PHOTO TITLE -> DATE / METADATA -> REACTIONS -> COMMENTS -> FAMILY NOTES
  const photoModalSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'PhotoModal.tsx'), 'utf8');
  const mobilePhotoPos = photoModalSrc.indexOf('data-testid="mobile-viewer-photo"');
  const mobileTitlePos = photoModalSrc.indexOf('data-testid="mobile-viewer-title"');
  const mobileMetaPos = photoModalSrc.indexOf('data-testid="mobile-viewer-metadata"');
  const mobileCommentsPanelPos = photoModalSrc.indexOf('showFamilyNotesSection', mobileMetaPos);
  assert.ok(mobilePhotoPos !== -1, 'Mobile photo stage testid must exist');
  assert.ok(mobileTitlePos > mobilePhotoPos, 'Photo Title must render strictly after Photo on mobile');
  assert.ok(mobileMetaPos > mobileTitlePos, 'Photo metadata must render strictly after Photo Title on mobile');
  assert.ok(
    mobileCommentsPanelPos > mobileMetaPos,
    'Reactions, Comments, and Family Notes must render strictly after metadata on mobile'
  );
  assert.ok(
    !photoModalSrc.slice(mobileTitlePos, mobileMetaPos).includes('truncate'),
    'Mobile Photo Title must wrap naturally without truncate'
  );

  // CommentsReactionsPanel stale async response prevention & exact vertical order
  const commentsSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'workspace', 'CommentsReactionsPanel.tsx'),
    'utf8'
  );
  const reactPos = commentsSrc.indexOf('data-testid="viewer-reactions-section"');
  const commPos = commentsSrc.indexOf('data-testid="viewer-comments-section"');
  const notesPos = commentsSrc.indexOf('data-testid="viewer-family-notes-section"');
  assert.ok(reactPos !== -1 && commPos > reactPos && notesPos > commPos, 'Must preserve Reactions -> Comments -> Family Notes order');
  assert.ok(commentsSrc.includes('fetchSeqRef.current') && commentsSrc.includes('activeKeyRef.current'), 'Must prevent stale async comment/reaction responses on photo change');

  // MemoryWallViewerPage mobile lightbox order (order-1 title before order-2 date on mobile, preserved sm:order on desktop)
  const mwSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'workspace', 'MemoryWallViewerPage.tsx'),
    'utf8'
  );
  assert.ok(
    mwSrc.includes('data-testid="lightbox-title"') &&
      mwSrc.includes('order-1 sm:order-2') &&
      mwSrc.includes('order-2 sm:order-1'),
    'MemoryWallViewerPage lightbox must show Title immediately below Photo on mobile while preserving desktop layout'
  );
  assert.ok(
    mwSrc.includes('data-testid="lightbox-view-details-toggle"') && mwSrc.includes('mobileHeaderMenuOpen'),
    'MemoryWallViewerPage must support immersive mobile View Details toggle and overflow action menu'
  );

  // 5-tab MobileBottomNav
  const bottomNavSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'workspace', 'MobileBottomNav.tsx'),
    'utf8'
  );
  for (const tid of ['bottom-nav-home', 'bottom-nav-memories', 'bottom-nav-create', 'bottom-nav-family', 'bottom-nav-more']) {
    assert.ok(bottomNavSrc.includes(tid), `MobileBottomNav must render ${tid}`);
  }

  // MobileFamilyHub & MobileMoreHub RBAC / TWA APK checks
  const familyHubSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'workspace', 'MobileFamilyHub.tsx'),
    'utf8'
  );
  assert.ok(
    familyHubSrc.includes('hasOwnedResources || isCalendarAdmin'),
    'MobileFamilyHub must gate invitations tab on ownership or calendar admin'
  );
  const moreHubSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'workspace', 'MobileMoreHub.tsx'),
    'utf8'
  );
  assert.ok(
    moreHubSrc.includes("user.role === 'admin'") && moreHubSrc.includes('/downloads/storynora-latest.apk'),
    'MobileMoreHub must gate Brand Studio to admins and keep signed Android TWA APK download'
  );

  // MobileMemoriesHub instant search
  const memHubSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'workspace', 'MobileMemoriesHub.tsx'),
    'utf8'
  );
  assert.ok(memHubSrc.includes('memories-hub-search'), 'MobileMemoriesHub must include inline search input');

  // ExperienceWorkspaceView tap-to-open photo lightbox
  const expSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'workspace', 'ExperienceWorkspaceView.tsx'),
    'utf8'
  );
  assert.ok(
    expSrc.includes('data-testid="experience-photo-lightbox"'),
    'ExperienceWorkspaceView must provide a fullscreen photo lightbox for entries'
  );
}

async function main(): Promise<void> {
  verifyMobileI18nAndViewerArchitecture();

  const { createApiApp } = await import('../server/app.ts');
  const { platformStore } = await import('../server/platformStore.ts');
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
    opts: { method?: string; token?: string; body?: unknown } = {}
  ): Promise<ApiResp<T>> {
    const method = opts.method || 'GET';
    const headers: Record<string, string> = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers['X-Requested-With'] = 'XMLHttpRequest';
    }
    if (opts.token) {
      headers.Authorization = `Bearer ${opts.token}`;
    }
    let body: string | undefined;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    const res = await fetch(`${baseUrl}${pathname}`, { method, headers, body });
    const text = await res.text();
    let data = {} as T;
    try {
      data = text ? (JSON.parse(text) as T) : ({} as T);
    } catch {
      data = { raw: text } as unknown as T;
    }
    return { status: res.status, data };
  }

  try {
    // 1. Setup admin & two separate family users
    const setupRes = await api<{ token: string; user: { id: string } }>('/api/auth/setup', {
      method: 'POST',
      body: {
        fullName: 'Audit Admin',
        email: 'audit-admin@example.test',
        password: 'Password123!',
      },
    });
    assert.equal(setupRes.status, 201);

    const signupA = await api<{ token: string; user: { id: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Elena Family',
        email: 'elena@example.test',
        password: 'Password123!',
        acceptedTerms: true,
      },
    });
    assert.equal(signupA.status, 201);
    const tokenA = signupA.data.token;
    const userAId = signupA.data.user.id;

    const signupB = await api<{ token: string; user: { id: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Marco Other',
        email: 'marco@example.test',
        password: 'Password123!',
        acceptedTerms: true,
      },
    });
    assert.equal(signupB.status, 201);
    const tokenB = signupB.data.token;
    const userBId = signupB.data.user.id;

    // 2. Create User A's Memory Wall + past-year entry for Today's Memory
    const wallRes = await api<{ memoryWall: { id: string } }>('/api/memory-walls', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Elena Summer Vault',
        subtitle: 'Private family moments',
        layout: 'masonry',
      },
    });
    assert.equal(wallRes.status, 201);
    const wallId = wallRes.data.memoryWall.id;

    const todayStr = '2026-12-15';
    const lastYearStr = '2024-12-15';

    const pastEntryRes = await api<{ entry: { id: string } }>(`/api/memory-walls/${wallId}/entries`, {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'First Snow Walk',
        caption: 'Two years ago today',
        description: 'Warm scarves and cocoa.',
        entry_date: lastYearStr,
      },
    });
    assert.equal(pastEntryRes.status, 201);
    const pastEntryId = pastEntryRes.data.entry.id;

    const secondEntryRes = await api<{ entry: { id: string } }>(`/api/memory-walls/${wallId}/entries`, {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Holiday Lights Walk',
        caption: 'December evening glow',
        description: 'Hot apple cider downtown.',
        entry_date: todayStr,
      },
    });
    assert.equal(secondEntryRes.status, 201);
    const secondEntryId = secondEntryRes.data.entry.id;

    // 3. Create User A's Time Capsule, add secret entry, seal it for future year
    const capsuleRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: tokenA,
      body: {
        experience_type: 'time_capsule',
        title: 'Graduation 2035 Capsule',
        subtitle: 'Sealed letters for later',
        capsule_open_at: '2035-06-15T10:00:00.000Z',
        capsule_seal_message: 'Hold tight until 2035.',
      },
    });
    assert.equal(capsuleRes.status, 201);
    const capsuleId = capsuleRes.data.experience.id;

    const secretEntryRes = await api(`/api/experiences/${capsuleId}/entries`, {
      method: 'POST',
      token: tokenA,
      body: {
        entry_type: 'letter',
        title: 'TOP_SECRET_CAPSULE_LETTER',
        body: 'Must never appear before 2035 reveal.',
        entry_date: lastYearStr,
      },
    });
    assert.equal(secretEntryRes.status, 201);

    const sealRes = await api(`/api/experiences/${capsuleId}/capsule/seal`, {
      method: 'POST',
      token: tokenA,
      body: {
        capsule_open_at: '2035-06-15T10:00:00.000Z',
      },
    });
    assert.equal(sealRes.status, 200);

    // 4. Verify Workspace Highlights: includes past memory, excludes sealed capsule, isolates User B
    const wsA = await api<{
      todaysMemories: Array<{ title: string; years_ago?: number }>;
      recentMemories: Array<{ title: string }>;
    }>(`/api/workspace?localDate=${todayStr}`, { token: tokenA });
    assert.equal(wsA.status, 200);
    assert.ok(
      wsA.data.todaysMemories.some((m) => m.title === 'First Snow Walk' && m.years_ago === 2),
      'User A todaysMemories must include 2-years-ago memory'
    );
    assert.ok(
      !wsA.data.todaysMemories.some((m) => m.title.includes('TOP_SECRET_CAPSULE_LETTER')) &&
        !wsA.data.recentMemories.some((m) => m.title.includes('TOP_SECRET_CAPSULE_LETTER')),
      'Sealed Time Capsule entries must NEVER appear in workspace highlights'
    );

    const wsB = await api<{
      todaysMemories: Array<{ title: string }>;
      recentMemories: Array<{ title: string }>;
    }>(`/api/workspace?localDate=${todayStr}`, { token: tokenB });
    assert.equal(wsB.status, 200);
    assert.equal(wsB.data.todaysMemories.length, 0, 'User B must see 0 memories from User A');
    assert.equal(wsB.data.recentMemories.length, 0, 'User B recentMemories must remain empty');

    // 5. Photo Viewer Reactions, Comments & Entry Isolation
    const reactRes = await api<{ reactions: Array<{ reaction_type: string; count: number; user_reacted: boolean }> }>(
      '/api/collaboration/reactions',
      {
        method: 'POST',
        token: tokenA,
        body: {
          resource_type: 'memory_wall',
          resource_id: wallId,
          entry_id: pastEntryId,
          reaction_type: 'heart',
        },
      }
    );
    assert.equal(reactRes.status, 200);
    assert.equal(
      reactRes.data.reactions.find((r) => r.reaction_type === 'heart')?.count,
      1
    );

    const commentRes = await api<{ comment: { id: string; body: string } }>(
      '/api/collaboration/comments',
      {
        method: 'POST',
        token: tokenA,
        body: {
          resource_type: 'memory_wall',
          resource_id: wallId,
          entry_id: pastEntryId,
          body: 'What a warm afternoon together!',
        },
      }
    );
    assert.equal(commentRes.status, 201);
    const commentId = commentRes.data.comment.id;

    // Switching to second entry returns 0 reactions/comments from first entry
    const secondCollab = await api<{ comments: unknown[]; reactions: unknown[] }>(
      `/api/collaboration/comments?resourceType=memory_wall&resourceId=${wallId}&entryId=${secondEntryId}`,
      { token: tokenA }
    );
    assert.equal(secondCollab.status, 200);
    assert.equal(secondCollab.data.comments.length, 0);

    // User B cannot view or delete User A's private wall comments
    const forbiddenComments = await api(
      `/api/collaboration/comments?resourceType=memory_wall&resourceId=${wallId}&entryId=${pastEntryId}`,
      { token: tokenB }
    );
    assert.equal(forbiddenComments.status, 403);

    const forbiddenDeleteComment = await api(`/api/collaboration/comments/${commentId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(forbiddenDeleteComment.status, 403);

    // 6. One Memory a Day API: validation, RBAC check, streak math & duplicate idempotency
    const badDateRes = await api('/api/daily-memory/status?localDate=not-a-date', { token: tokenA });
    assert.equal(badDateRes.status, 400);

    const crossTenantPromptRes = await api('/api/daily-memory/complete', {
      method: 'POST',
      token: tokenB,
      body: {
        localDate: todayStr,
        resourceType: 'memory_wall',
        resourceId: wallId,
        entryId: pastEntryId,
      },
    });
    assert.equal(crossTenantPromptRes.status, 403, 'User B cannot attach User A resource to daily check-in');

    const yestComplete = await api<{ status: { status: string; streakCount: number } }>(
      '/api/daily-memory/complete',
      {
        method: 'POST',
        token: tokenA,
        body: { localDate: '2026-12-14', resourceType: 'memory_wall', resourceId: wallId, entryId: pastEntryId },
      }
    );
    assert.equal(yestComplete.status, 200);
    assert.equal(yestComplete.data.status.streakCount, 1);

    const todayComplete1 = await api<{ status: { status: string; streakCount: number } }>(
      '/api/daily-memory/complete',
      {
        method: 'POST',
        token: tokenA,
        body: { localDate: todayStr, resourceType: 'memory_wall', resourceId: wallId, entryId: pastEntryId },
      }
    );
    assert.equal(todayComplete1.status, 200);
    assert.equal(todayComplete1.data.status.status, 'completed');
    assert.equal(todayComplete1.data.status.streakCount, 2);

    const todayCompleteDup = await api<{ status: { status: string; streakCount: number } }>(
      '/api/daily-memory/complete',
      {
        method: 'POST',
        token: tokenA,
        body: { localDate: todayStr, resourceType: 'memory_wall', resourceId: wallId, entryId: pastEntryId },
      }
    );
    assert.equal(todayCompleteDup.status, 200);
    assert.equal(todayCompleteDup.data.status.streakCount, 2);

    const dismissRes = await api<{ status: { status: string } }>('/api/daily-memory/dismiss', {
      method: 'POST',
      token: tokenB,
      body: { localDate: todayStr },
    });
    assert.equal(dismissRes.status, 200);
    assert.equal(dismissRes.data.status.status, 'dismissed');

    // 7. Family Events inline editing & cross-tenant protection
    const createEventRes = await api<{ event: { id: string; title: string; reminder_enabled: boolean } }>(
      '/api/family-events',
      {
        method: 'POST',
        token: tokenA,
        body: {
          title: 'Grandma Birthday',
          event_type: 'birthday',
          event_date: '2026-12-22',
          recurring_yearly: true,
          notes: 'Bake walnut cake',
          reminder_enabled: true,
        },
      }
    );
    assert.equal(createEventRes.status, 201);
    const eventId = createEventRes.data.event.id;

    const patchEventRes = await api<{ event: { title: string; notes: string; reminder_enabled: boolean } }>(
      `/api/family-events/${eventId}`,
      {
        method: 'PATCH',
        token: tokenA,
        body: {
          title: 'Grandma 80th Birthday',
          notes: 'Dinner at 18:00',
          reminder_enabled: false,
        },
      }
    );
    assert.equal(patchEventRes.status, 200);
    assert.equal(patchEventRes.data.event.title, 'Grandma 80th Birthday');
    assert.equal(patchEventRes.data.event.reminder_enabled, false);

    const forbiddenPatch = await api(`/api/family-events/${eventId}`, {
      method: 'PATCH',
      token: tokenB,
      body: { title: 'Hacked' },
    });
    assert.equal(forbiddenPatch.status, 403);

    // 8. Notifications 60s duplicate suppression
    await platformStore.emitNotification(userBId, {
      event_type: 'contribution',
      resource_type: 'memory_wall',
      resource_id: wallId,
      title: 'New photo added',
      body: 'Elena added a photo',
    });
    await platformStore.emitNotification(userBId, {
      event_type: 'contribution',
      resource_type: 'memory_wall',
      resource_id: wallId,
      title: 'New photo added',
      body: 'Elena added a photo',
    });
    await platformStore.emitNotification(userBId, {
      event_type: 'contribution',
      resource_type: 'memory_wall',
      resource_id: `${wallId}-2`,
      title: 'Different resource notification',
      body: 'Should appear',
    });

    const notifListRes = await api<{ notifications: Array<{ title: string }>; unreadCount: number }>(
      '/api/notifications',
      { token: tokenB }
    );
    assert.equal(notifListRes.status, 200);
    assert.equal(
      notifListRes.data.notifications.filter((n) => n.title === 'New photo added').length,
      1,
      'Duplicate notification within 60s must be suppressed'
    );
    assert.equal(notifListRes.data.notifications.length, 2);

    assert.ok(userAId.length > 0);
    console.log(
      'Mobile experience & photo viewer audit passed (i18n EN/RO/ES/FR, Photo->Title->Metadata->Reactions->Comments->Notes layout, collaboration isolation, daily check-in, calendar edit, 60s notification deduplication).'
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Mobile experience audit failed:', err);
  process.exit(1);
});
