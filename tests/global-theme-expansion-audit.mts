import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import {
  buildDefaultGlobalAppearance,
  buildGlobalCssVariables,
  DEFAULT_GLOBAL_THEME_ID,
  evaluateGlobalContrastIssues,
  getContrastRatio,
  getGlobalThemeDefinition,
  GLOBAL_THEMES,
  mergeGlobalAppearance,
  VALID_GLOBAL_THEME_IDS,
} from '../src/lib/globalThemes.ts';
import type {
  BrandIdentityPublicResponse,
  CalendarThemeConfig,
  GlobalAppearanceConfig,
  GlobalThemeId,
} from '../src/types/calendar.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-global-theme-expansion-'));

// Isolate local persistence in /tmp without touching Supabase/Postgres/R2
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
}

const EXPECTED_LEGACY_IDS: GlobalThemeId[] = [
  'ruby-christmas',
  'nordic-festive',
  'candy-christmas',
];

const EXPECTED_NEW_IDS: GlobalThemeId[] = [
  'soft-champagne',
  'blush-serenity',
  'sage-linen',
  'coastal-calm',
  'lavender-mist',
  'morning-light',
  'olive-heritage',
  'dusty-rose',
  'forest-cream',
  'blue-horizon',
  'terracotta-earth',
  'midnight-plum',
];

async function main() {
  const { createApiApp } = await import('../server/app.ts');

  const app = await createApiApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind ephemeral HTTP server');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  async function api<T = Record<string, unknown>>(
    pathname: string,
    opts: {
      method?: string;
      token?: string | null;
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
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(opts.body);
    }
    const res = await fetch(`${baseUrl}${pathname}`, {
      method,
      headers,
      body: payload,
    });
    const text = await res.text();
    let data = {} as T;
    try {
      data = text ? (JSON.parse(text) as T) : ({} as T);
    } catch {
      data = { raw: text } as unknown as T;
    }
    return { status: res.status, headers: res.headers, data };
  }

  try {
    // -------------------------------------------------------------------------
    // 1. Registry Completeness, Legacy ID Preservation & Contrast Audit
    // -------------------------------------------------------------------------
    console.log('1. Auditing 15 Built-In Global Color Themes, softAccent tokens & WCAG contrast...');
    assert.equal(GLOBAL_THEMES.length, 15, 'Expected 15 built-in global themes');
    assert.equal(VALID_GLOBAL_THEME_IDS.length, 15, 'Expected 15 valid global theme IDs');
    assert.equal(new Set(VALID_GLOBAL_THEME_IDS).size, 15, 'Theme IDs must be unique');
    assert.equal(DEFAULT_GLOBAL_THEME_ID, 'ruby-christmas');

    for (const id of [...EXPECTED_LEGACY_IDS, ...EXPECTED_NEW_IDS]) {
      assert.ok(
        VALID_GLOBAL_THEME_IDS.includes(id),
        `Missing expected global theme ID: ${id}`
      );
    }

    for (const theme of GLOBAL_THEMES) {
      assert.ok(theme.name.length > 2, `${theme.id} missing name`);
      assert.ok(theme.tagline.length > 4, `${theme.id} missing tagline`);
      assert.ok(theme.description.length > 10, `${theme.id} missing description`);
      assert.ok(/^#[0-9A-Fa-f]{6}$/.test(theme.colors.softAccent || ''), `${theme.id} missing softAccent hex`);

      const vars = buildGlobalCssVariables(buildDefaultGlobalAppearance(theme.id));
      for (const requiredVar of [
        '--app-theme-id',
        '--app-primary',
        '--app-primary-fg',
        '--app-secondary',
        '--app-secondary-fg',
        '--app-accent',
        '--app-soft-accent',
        '--app-soft-accent-fg',
        '--app-highlight',
        '--app-background',
        '--app-surface',
        '--app-surface-tint',
        '--app-nav-bg',
        '--app-nav-surface',
        '--app-scrim',
        '--app-text',
        '--app-muted',
        '--app-border',
        '--color-soft-accent',
      ]) {
        assert.ok(vars[requiredVar], `${theme.id} missing CSS variable ${requiredVar}`);
      }

      // Check softAccent foreground readability
      const softFgRatio = getContrastRatio(
        vars['--app-soft-accent-fg'],
        theme.colors.softAccent || theme.colors.accent
      );
      assert.ok(
        softFgRatio >= 4.5,
        `${theme.id} --app-soft-accent-fg contrast ratio ${softFgRatio} < 4.5`
      );
    }

    // All 12 new themes + STORYNORA Heritage must pass every WCAG AA check cleanly (0 warnings)
    for (const id of ['ruby-christmas', ...EXPECTED_NEW_IDS] as GlobalThemeId[]) {
      const def = getGlobalThemeDefinition(id);
      const issues = evaluateGlobalContrastIssues(def.colors);
      assert.deepEqual(
        issues,
        [],
        `Expected 0 WCAG AA contrast warnings on ${id}, got: ${JSON.stringify(issues)}`
      );
    }

    // Backward-compatible merge falls back gracefully when softAccent was omitted in older saved configs
    const mergedLegacy = mergeGlobalAppearance({
      active_theme_id: 'ruby-christmas',
      custom_color_tokens: {
        ...getGlobalThemeDefinition('ruby-christmas').colors,
        softAccent: '' as string,
      },
    });
    assert.equal(mergedLegacy.custom_color_tokens.softAccent, '#E9D5C5');

    // -------------------------------------------------------------------------
    // 2. Setup Admin + Standard User & RBAC Check
    // -------------------------------------------------------------------------
    console.log('2. Auditing RBAC, public endpoint privacy, and invalid theme rejection...');
    const setupRes = await api<{ token: string }>('/api/auth/setup', {
      method: 'POST',
      body: {
        name: 'Platform Admin',
        email: 'theme-admin@example.com',
        password: 'StrongPassword123!',
      },
    });
    assert.equal(setupRes.status, 201);
    const adminToken = setupRes.data.token;

    const userRes = await api<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Family Member',
        email: 'family-owner@example.com',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      },
    });
    assert.equal(userRes.status, 201);
    const memberToken = userRes.data.token;

    const unauthAdminGet = await api('/api/admin/global-appearance');
    assert.equal(unauthAdminGet.status, 401);

    const memberApply = await api('/api/admin/global-appearance/apply-theme', {
      method: 'POST',
      token: memberToken,
      body: { theme_id: 'soft-champagne' },
    });
    assert.equal(memberApply.status, 403);

    const invalidApply = await api('/api/admin/global-appearance/apply-theme', {
      method: 'POST',
      token: adminToken,
      body: { theme_id: 'non-existent-theme' },
    });
    assert.equal(invalidApply.status, 400);

    // -------------------------------------------------------------------------
    // 3. Apply & Persist Every Single Built-In Global Theme End-to-End
    // -------------------------------------------------------------------------
    console.log('3. Applying, persisting, and verifying all 15 built-in global themes via API...');

    // First create a personal calendar + customize its theme so we verify independence across all 15 global switches
    const calCreate = await api<{ calendar: { id: string } }>('/api/calendars', {
      method: 'POST',
      token: memberToken,
      body: {
        calendar_title: 'Lina Winter Countdown',
        baby_name: 'Lina',
        theme_id: 'little-dreamer',
      },
    });
    assert.equal(calCreate.status, 201);
    const memberCalId = calCreate.data.calendar.id;

    const customCalTheme = await api<{ theme: CalendarThemeConfig }>(
      `/api/admin/theme?calendarId=${encodeURIComponent(memberCalId)}`,
      {
        method: 'PUT',
        token: memberToken,
        body: {
          theme_id: 'little-dreamer',
          background_color: '#123456',
        },
      }
    );
    assert.equal(customCalTheme.status, 200);
    assert.equal(customCalTheme.data.theme.theme_id, 'little-dreamer');
    assert.equal(customCalTheme.data.theme.background_color, '#123456');

    // Pin a Brand Banner + Logo before cycling global themes
    await api('/api/admin/brand/banner/publish', {
      method: 'POST',
      token: adminToken,
      body: {
        active_banner_id: 'living-storybook',
        custom_headline: 'Global Theme Independence Check',
      },
    });
    await api('/api/admin/brand/logo/publish', {
      method: 'POST',
      token: adminToken,
      body: { active_logo_id: 'eternal-heart' },
    });

    for (const themeId of VALID_GLOBAL_THEME_IDS) {
      const applyRes = await api<{ appearance: GlobalAppearanceConfig }>(
        '/api/admin/global-appearance/apply-theme',
        {
          method: 'POST',
          token: adminToken,
          body: { theme_id: themeId },
        }
      );
      assert.equal(applyRes.status, 200, `Failed to apply theme ${themeId}`);
      assert.equal(applyRes.data.appearance.active_theme_id, themeId);

      const publicRes = await api<{ appearance: GlobalAppearanceConfig; history?: unknown }>(
        '/api/global-appearance'
      );
      assert.equal(publicRes.status, 200);
      assert.equal(publicRes.data.appearance.active_theme_id, themeId);
      assert.equal(
        publicRes.data.appearance.custom_color_tokens.primary.toUpperCase(),
        getGlobalThemeDefinition(themeId).colors.primary.toUpperCase()
      );
      assert.equal(
        (publicRes.data.appearance.custom_color_tokens.softAccent || '').toUpperCase(),
        (getGlobalThemeDefinition(themeId).colors.softAccent || '').toUpperCase()
      );
      // Privacy guard: public response must never contain private user emails, calendar IDs, baby names, or admin history
      const rawJson = JSON.stringify(publicRes.data);
      assert.ok(!rawJson.includes('theme-admin@example.com'));
      assert.ok(!rawJson.includes('family-owner@example.com'));
      assert.ok(!rawJson.includes('Lina Winter Countdown'));
      assert.ok(!rawJson.includes(memberCalId));
      assert.equal(publicRes.data.history, undefined);
    }

    // Verify restore-previous & reset work cleanly
    const restoreRes = await api<{ appearance: GlobalAppearanceConfig }>(
      '/api/admin/global-appearance/restore-previous',
      { method: 'POST', token: adminToken }
    );
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.data.appearance.active_theme_id, 'terracotta-earth');

    // Verify calendar theme & brand identity remained 100% isolated across all 15 global theme changes
    const brandAfter = await api<BrandIdentityPublicResponse>('/api/brand-identity');
    assert.equal(brandAfter.data.banner.active_banner_id, 'living-storybook');
    assert.equal(brandAfter.data.banner.custom_headline, 'Global Theme Independence Check');
    assert.equal(brandAfter.data.logo.active_logo_id, 'eternal-heart');

    const calThemeAfter = await api<{ theme: CalendarThemeConfig }>(
      `/api/admin/theme?calendarId=${encodeURIComponent(memberCalId)}`,
      { token: memberToken }
    );
    assert.equal(calThemeAfter.status, 200);
    assert.equal(calThemeAfter.data.theme.theme_id, 'little-dreamer');
    assert.equal(calThemeAfter.data.theme.background_color, '#123456');

    // Conversely, modifying a personal calendar theme must NEVER alter global appearance
    await api(`/api/admin/theme/reset?calendarId=${encodeURIComponent(memberCalId)}`, {
      method: 'POST',
      token: memberToken,
      body: { theme_id: 'scandinavian-cozy' },
    });
    const publicGlobalAfterCalReset = await api<{ appearance: GlobalAppearanceConfig }>(
      '/api/global-appearance'
    );
    assert.equal(publicGlobalAfterCalReset.data.appearance.active_theme_id, 'terracotta-earth');

    // -------------------------------------------------------------------------
    // 4. Platform-Wide CSS Token Integration Static Audit
    // -------------------------------------------------------------------------
    console.log('4. Auditing landing page, shared chrome, Brand Studio & 6 demo modules for --app-* usage...');
    const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
    const filesRequiringGlobalTokens = [
      'src/components/Header.tsx',
      'src/components/PlatformLandingPage.tsx',
      'src/components/landing/LandingHeroSection.tsx',
      'src/components/landing/ExperienceDiscoverySection.tsx',
      'src/components/landing/ExperienceStagePreview.tsx',
      'src/components/landing/ThemeGallerySection.tsx',
      'src/components/landing/MiniStoryCreatorSection.tsx',
      'src/components/landing/StorySequenceSection.tsx',
      'src/components/landing/FamilyTimelineSection.tsx',
      'src/components/landing/KeepsakeBooksSection.tsx',
      'src/components/landing/CollaborationPrivacyWhySections.tsx',
      'src/components/landing/FaqAndFinalSections.tsx',
      'src/components/landing/InteractiveExplorerModal.tsx',
      'src/components/demo/DemoExperienceShell.tsx',
      'src/components/demo/AdventCalendarDemo.tsx',
      'src/components/demo/MemoryWallDemo.tsx',
      'src/components/demo/BabysFirstYearDemo.tsx',
      'src/components/demo/TimeCapsuleDemo.tsx',
      'src/components/demo/BirthdaysAnniversariesDemo.tsx',
      'src/components/demo/WeddingsPregnancyDemo.tsx',
      'src/components/admin/AppearanceBrandStudioPanel.tsx',
      'src/components/admin/GlobalThemeInteractivePreview.tsx',
    ];

    for (const rel of filesRequiringGlobalTokens) {
      const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
      assert.ok(
        content.includes('--app-'),
        `Expected ${rel} to consume --app-* global theme tokens`
      );
      assert.ok(
        !content.includes('var(--calendar-'),
        `Global component ${rel} must not bind directly to per-calendar --calendar-* tokens`
      );
    }

    console.log('✅ All Global Color Theme Expansion audits passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('❌ Global Color Theme Expansion audit failed:', err);
  process.exit(1);
});
