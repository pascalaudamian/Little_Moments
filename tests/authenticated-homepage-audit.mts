import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { getMobileCopy } from '../src/lib/mobileI18n.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-auth-home-audit-'));

// Force isolated local persistence in /tmp for multi-tenant API checks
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

function assertRecursiveParity(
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
      assertRecursiveParity(
        refVal as Record<string, unknown>,
        targetVal as Record<string, unknown>,
        lang,
        nextPath
      );
    }
  }
}

function verifyMultilingualAndStructuralContracts(): void {
  // 1. i18n parity across en/ro/es/fr for home & discovery copy
  const enHome = getMobileCopy('en').home as unknown as Record<string, unknown>;
  for (const lang of ['ro', 'es', 'fr'] as const) {
    const targetHome = getMobileCopy(lang).home as unknown as Record<string, unknown>;
    assertRecursiveParity(enHome, targetHome, lang, 'home');
  }

  const rootDir = process.cwd();
  const i18nSrc = fs.readFileSync(path.join(rootDir, 'src', 'lib', 'i18n.ts'), 'utf8');
  for (const key of ['nav.home', 'nav.backToHome', 'nav.discoverExperiences', 'nav.signOut']) {
    const matches = i18nSrc.match(new RegExp(`'${key.replace('.', '\\.')}':`, 'g')) || [];
    assert.equal(matches.length, 4, `Expected ${key} in all 4 languages in i18n.ts`);
  }

  // 2. Auth-aware root / routing & safe loading/error states in App.tsx
  const appSrc = fs.readFileSync(path.join(rootDir, 'src', 'App.tsx'), 'utf8');
  assert.ok(
    appSrc.includes('data-testid="home-auth-loading"') &&
      appSrc.includes("route === 'home' && authChecking"),
    'App.tsx must show a neutral loading shell on / while authChecking is true'
  );
  assert.ok(
    appSrc.includes('data-testid="home-auth-error"') &&
      appSrc.includes("route === 'home' && authError && !isAuthenticatedSession"),
    'App.tsx must show explicit session retry UI on / if auth fails'
  );
  assert.ok(
    appSrc.includes("route === 'admin' || route === 'workspace' || (route === 'home' && isAuthenticatedSession)"),
    'App.tsx must render the authenticated studio shell on / when signed in'
  );
  assert.ok(
    appSrc.includes("const effectiveTab: AdminTab =\n      route === 'home' ? 'overview'") ||
      appSrc.includes("route === 'home' ? 'overview' : isAllowedTab(adminTab)"),
    'Authenticated / must render the overview personalized homepage tab'
  );
  assert.ok(
    appSrc.includes("if (tab === 'overview') {\n        setRoute('home');") &&
      appSrc.includes("pushRouteHistory('/')"),
    'Selecting Home/overview must navigate cleanly to /'
  );
  assert.ok(
    appSrc.includes('setWorkspaceError(null)') &&
      appSrc.includes('setDailyMemoryStatusOverride(null)') &&
      appSrc.includes('setPreselectedExperienceType(null)'),
    'Logout and account switching must clear workspace error and personal overrides'
  );
  assert.ok(
    appSrc.includes("else if (route === 'home' && isAuthedUser)") &&
      appSrc.includes("document.title = formatBrandedTitle('Home')"),
    'Authenticated / must keep neutral document title and strip public FAQ JSON-LD'
  );

  // 3. Sidebar logo navigation & Header authenticated navigation isolation
  const sidebarSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'admin', 'AdminSidebar.tsx'),
    'utf8'
  );
  assert.ok(
    sidebarSrc.includes("aria-label=\"STORYNORA Home\"") &&
      sidebarSrc.includes("onSelectTab('overview')"),
    'AdminSidebar brand logo must be clickable and return to Home (overview)'
  );

  const headerSrc = fs.readFileSync(path.join(rootDir, 'src', 'components', 'Header.tsx'), 'utf8');
  assert.ok(
    headerSrc.includes('!hasCustomTheme && !isAuthenticated') &&
      headerSrc.includes("(hasCustomTheme || !isAuthenticated)") &&
      headerSrc.includes("t('nav.backToHome')"),
    'Header must hide public marketing links for authenticated users and route Home/CTA back to /'
  );
  assert.ok(
    headerSrc.includes('--app-') && !headerSrc.includes('var(--calendar-'),
    'Header must use global --app-* tokens without --calendar-* leaks'
  );

  // 4. Demo shell & Discover isolation
  const demoShellSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'demo', 'DemoExperienceShell.tsx'),
    'utf8'
  );
  assert.ok(
    demoShellSrc.includes('onCreateFromDemo') && demoShellSrc.includes('Back to My Home'),
    'DemoExperienceShell must support Back to My Home and targeted Create Your Own when authenticated'
  );

  const discoverSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'workspace', 'DiscoverLifeExperiencesSection.tsx'),
    'utf8'
  );
  assert.ok(
    discoverSrc.includes('DEMO_EXPERIENCE_LIST') &&
      discoverSrc.includes('data-testid="discover-life-experiences"') &&
      !discoverSrc.includes('../lib/api') &&
      !discoverSrc.includes('../../lib/api'),
    'DiscoverLifeExperiencesSection must stay isolated from backend API writes and personal state'
  );
  assert.ok(
    discoverSrc.includes('--app-') && !discoverSrc.includes('var(--calendar-'),
    'DiscoverLifeExperiencesSection must adhere to --app-* global theme tokens'
  );

  // 5. Targeted Creation modal & WorkspaceOverview checks
  const selectorSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'workspace', 'ExperienceSelectorModal.tsx'),
    'utf8'
  );
  assert.ok(
    selectorSrc.includes('initialExperienceType') &&
      selectorSrc.includes('setSelectedType(initialExperienceType)'),
    'ExperienceSelectorModal must preselect target experience category when launched from Discover'
  );

  const overviewSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'workspace', 'WorkspaceOverview.tsx'),
    'utf8'
  );
  assert.ok(
    overviewSrc.includes('data-testid="authenticated-homepage"') &&
      overviewSrc.includes('data-testid="my-experiences-section"') &&
      overviewSrc.includes('data-testid="todays-memory-card"') &&
      overviewSrc.includes('data-testid="recent-memories-feed"') &&
      overviewSrc.includes('data-testid="authenticated-home-empty-onboarding"') &&
      overviewSrc.includes('data-testid="authenticated-home-error"') &&
      overviewSrc.includes('<DiscoverLifeExperiencesSection'),
    'WorkspaceOverview must render personal sections, empty/error states, and isolated Discover section'
  );
  assert.ok(
    overviewSrc.includes('item.canManage && item.onManage') &&
      overviewSrc.includes('--app-') &&
      !overviewSrc.includes('var(--calendar-'),
    'WorkspaceOverview must gate Manage actions by resource permissions and use --app-* tokens only'
  );
}

async function verifyMultiTenantWorkspaceIsolation(): Promise<void> {
  const { createApiApp } = await import('../server/app.ts');
  const app = await createApiApp();

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind ephemeral server port');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  async function api<T = Record<string, unknown>>(
    endpoint: string,
    opts: { method?: string; token?: string; body?: unknown } = {}
  ): Promise<ApiResp<T>> {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: opts.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    });
    const text = await res.text();
    let data: T;
    try {
      data = JSON.parse(text) as T;
    } catch {
      data = { raw: text } as unknown as T;
    }
    return { status: res.status, data };
  }

  try {
    // 1. Unauthenticated /api/workspace must reject cleanly
    const unauthWs = await api('/api/workspace');
    assert.equal(unauthWs.status, 401, 'Unauthenticated /api/workspace must return 401');

    // 2. Claim initial platform admin, then signup independent users Alice and Bob
    const platformSetup = await api<{ token: string; user: { id: string } }>('/api/auth/setup', {
      method: 'POST',
      body: {
        fullName: 'Platform Owner',
        email: 'platform@example.test',
        password: 'Password123!',
      },
    });
    assert.equal(platformSetup.status, 201);

    const regA = await api<{ token: string; user: { id: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Alice Parent',
        email: 'alice@example.test',
        password: 'Password123!',
        acceptedTerms: true,
      },
    });
    assert.equal(regA.status, 201);
    const tokenA = regA.data.token;

    const regB = await api<{ token: string; user: { id: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Bob Uncle',
        email: 'bob@example.test',
        password: 'Password123!',
        acceptedTerms: true,
      },
    });
    assert.equal(regB.status, 201);
    const tokenB = regB.data.token;

    // 3. Empty-account check for newly registered User B
    const emptyWsB = await api<{
      ownedCalendars: unknown[];
      sharedCalendars: unknown[];
      ownedMemoryWalls: unknown[];
      sharedMemoryWalls: unknown[];
      ownedExperiences: unknown[];
      sharedExperiences: unknown[];
      recentMemories: unknown[];
    }>('/api/workspace', { token: tokenB });
    assert.equal(emptyWsB.status, 200);
    assert.equal(emptyWsB.data.ownedCalendars.length, 0);
    assert.equal(emptyWsB.data.ownedMemoryWalls.length, 0);
    assert.equal(emptyWsB.data.ownedExperiences.length, 0);
    assert.equal(emptyWsB.data.sharedCalendars.length, 0);
    assert.equal(emptyWsB.data.sharedMemoryWalls.length, 0);
    assert.equal(emptyWsB.data.sharedExperiences.length, 0);
    assert.equal(emptyWsB.data.recentMemories.length, 0);

    // 4. User A creates records across all 6 experience categories
    const calA = await api<{ calendar: { id: string } }>('/api/calendars', {
      method: 'POST',
      token: tokenA,
      body: { calendar_title: 'Alice Advent 2026', baby_name: 'Clara', access_mode: 'invite' },
    });
    assert.equal(calA.status, 201);

    const wallA = await api<{ memoryWall: { id: string } }>('/api/memory-walls', {
      method: 'POST',
      token: tokenA,
      body: { title: 'Alice Summer Wall', access_mode: 'invite' },
    });
    assert.equal(wallA.status, 201);

    const babyA = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: tokenA,
      body: { experience_type: 'baby_first_year', title: 'Clara First Year', access_mode: 'invite' },
    });
    assert.equal(babyA.status, 201);

    const capsuleA = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: tokenA,
      body: {
        experience_type: 'time_capsule',
        title: 'Clara 2035 Capsule',
        access_mode: 'invite',
        capsule_open_at: '2035-06-01T10:00:00.000Z',
      },
    });
    assert.equal(capsuleA.status, 201);

    const weddingA = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: tokenA,
      body: { experience_type: 'wedding', title: 'Alice & Leo Wedding', access_mode: 'invite' },
    });
    assert.equal(weddingA.status, 201);

    const bdayA = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: tokenA,
      body: { experience_type: 'birthday', title: 'Grandma 70th Toast', access_mode: 'invite' },
    });
    assert.equal(bdayA.status, 201);

    // User B creates one private wall that User A must never see
    const wallB = await api<{ memoryWall: { id: string } }>('/api/memory-walls', {
      method: 'POST',
      token: tokenB,
      body: { title: 'Bob Private Studio Wall', access_mode: 'invite' },
    });
    assert.equal(wallB.status, 201);

    // 5. Verify strict isolation before sharing
    const wsA = await api<{
      ownedCalendars: Array<{ calendar_title: string; is_owner: boolean }>;
      ownedMemoryWalls: Array<{ title: string; is_owner: boolean }>;
      ownedExperiences: Array<{ title: string; is_owner: boolean }>;
    }>('/api/workspace', { token: tokenA });
    assert.equal(wsA.status, 200);
    assert.equal(wsA.data.ownedCalendars.length, 1);
    assert.equal(wsA.data.ownedMemoryWalls.length, 1);
    assert.equal(wsA.data.ownedExperiences.length, 4);
    assert.ok(
      !JSON.stringify(wsA.data).includes('Bob Private Studio Wall'),
      'User A workspace must never include User B unshared resources'
    );

    const wsB = await api<{
      ownedMemoryWalls: Array<{ title: string }>;
      sharedCalendars: unknown[];
      sharedMemoryWalls: unknown[];
      sharedExperiences: unknown[];
    }>('/api/workspace', { token: tokenB });
    assert.equal(wsB.status, 200);
    assert.equal(wsB.data.ownedMemoryWalls.length, 1);
    assert.equal(wsB.data.ownedMemoryWalls[0].title, 'Bob Private Studio Wall');
    assert.ok(
      !JSON.stringify(wsB.data).includes('Alice') && !JSON.stringify(wsB.data).includes('Clara'),
      'User B workspace must never include User A unshared resources'
    );

    // 6. Resource-scoped sharing: User A shares ONLY Alice Summer Wall as Viewer and Alice Advent 2026 as Editor
    const invWall = await api<{ rawToken: string; invitation: { id: string } }>(
      `/api/admin/invitations?memoryWallId=${encodeURIComponent(wallA.data.memoryWall.id)}`,
      {
        method: 'POST',
        token: tokenA,
        body: {
          resource_type: 'memory_wall',
          invited_role: 'viewer',
          invited_name: 'Uncle Bob',
        },
      }
    );
    assert.equal(invWall.status, 201);

    const accWall = await api(`/api/invite/${encodeURIComponent(invWall.data.rawToken)}/accept`, {
      method: 'POST',
      token: tokenB,
      body: {},
    });
    assert.equal(accWall.status, 200);

    const invCal = await api<{ rawToken: string; invitation: { id: string } }>(
      `/api/admin/invitations?calendarId=${encodeURIComponent(calA.data.calendar.id)}`,
      {
        method: 'POST',
        token: tokenA,
        body: {
          resource_type: 'calendar',
          invited_role: 'editor',
          invited_name: 'Uncle Bob',
        },
      }
    );
    assert.equal(invCal.status, 201);

    const accCal = await api(`/api/invite/${encodeURIComponent(invCal.data.rawToken)}/accept`, {
      method: 'POST',
      token: tokenB,
      body: {},
    });
    assert.equal(accCal.status, 200);

    const wsBAfterShare = await api<{
      sharedCalendars: Array<{
        id: string;
        calendar_title: string;
        is_owner: boolean;
        resource_role: string;
        can_edit_content: boolean;
      }>;
      sharedMemoryWalls: Array<{
        id: string;
        title: string;
        is_owner: boolean;
        resource_role: string;
        can_upload_photos: boolean;
      }>;
      sharedExperiences: unknown[];
    }>('/api/workspace', { token: tokenB });
    assert.equal(wsBAfterShare.status, 200);
    assert.equal(wsBAfterShare.data.sharedCalendars.length, 1);
    assert.equal(wsBAfterShare.data.sharedCalendars[0].id, calA.data.calendar.id);
    assert.equal(wsBAfterShare.data.sharedCalendars[0].is_owner, false);
    assert.equal(wsBAfterShare.data.sharedCalendars[0].resource_role, 'editor');
    assert.equal(wsBAfterShare.data.sharedCalendars[0].can_edit_content, true);

    assert.equal(wsBAfterShare.data.sharedMemoryWalls.length, 1);
    assert.equal(wsBAfterShare.data.sharedMemoryWalls[0].id, wallA.data.memoryWall.id);
    assert.equal(wsBAfterShare.data.sharedMemoryWalls[0].is_owner, false);
    assert.equal(wsBAfterShare.data.sharedMemoryWalls[0].resource_role, 'viewer');
    assert.equal(wsBAfterShare.data.sharedMemoryWalls[0].can_upload_photos, false);

    assert.equal(wsBAfterShare.data.sharedExperiences.length, 0);
    assert.ok(
      !JSON.stringify(wsBAfterShare.data).includes('Clara First Year') &&
        !JSON.stringify(wsBAfterShare.data).includes('Clara 2035 Capsule') &&
        !JSON.stringify(wsBAfterShare.data).includes('Alice & Leo Wedding') &&
        !JSON.stringify(wsBAfterShare.data).includes('Grandma 70th Toast'),
      'Resource-scoped invitations must never leak unshared experiences of the inviter'
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  verifyMultilingualAndStructuralContracts();
  await verifyMultiTenantWorkspaceIsolation();
  console.log('Authenticated homepage & Life Experiences discovery audit passed.');
}

main().catch((err) => {
  console.error('Authenticated homepage audit failed:', err);
  process.exit(1);
});
