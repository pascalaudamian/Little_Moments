import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import {
  DEFAULT_NEUTRAL_THEME_ID,
  THEME_CATEGORIES,
  THEME_EXPERIENCE_PROFILES,
  THEME_PRESETS,
  buildDefaultThemeConfig,
  getPatternDataUri,
  getThemeExperienceProfile,
  getThemePreset,
  mergeThemeConfig,
} from '../src/lib/themes.ts';
import {
  MAX_STAGGER_SECONDS,
  cappedStaggerDelay,
  getThemeMotionVariants,
  type ThemeMotionMood,
} from '../src/lib/motion.ts';
import type { ThemeId } from '../src/types/calendar.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'storynora-theme-audit-'));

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

const REQUIRED_NEW_THEMES: Array<{ id: ThemeId; name: string }> = [
  { id: 'little-dreamer', name: 'Little Dreamer' },
  { id: 'first-birthday', name: 'First Birthday' },
  { id: 'forever-together', name: 'Forever Together' },
  { id: 'golden-love', name: 'Golden Love' },
  { id: 'family-memories', name: 'Family Memories' },
  { id: 'summer-adventures', name: 'Summer Adventures' },
  { id: 'blooming-moments', name: 'Blooming Moments' },
  { id: 'timeless-memories', name: 'Timeless Memories' },
  { id: 'minimal-elegance', name: 'Minimal Elegance' },
  { id: 'celebration-time', name: 'Celebration Time' },
  { id: 'growing-up', name: 'Growing Up' },
  { id: 'golden-seasons', name: 'Golden Seasons' },
  { id: 'pregnancy-journey', name: 'Pregnancy Journey' },
  { id: 'our-engagement', name: 'Our Engagement' },
  { id: 'our-love-story', name: 'Our Love Story' },
  { id: 'little-princess', name: 'Little Princess' },
  { id: 'little-explorer', name: 'Little Explorer' },
  { id: 'graduation-day', name: 'Graduation Day' },
  { id: 'pet-memories', name: 'Pet Memories' },
  { id: 'travel-diary', name: 'Travel Diary' },
];

const PRESERVED_LEGACY_IDS: ThemeId[] = [
  'elegant-christmas',
  'scandinavian-cozy',
  'baby-wonderland',
  'classic-christmas',
  'winter-magic',
  'midnight-christmas',
  'minimal-modern',
  'candy-christmas',
];

async function main() {
  // 1. Validate catalog completeness, uniqueness, non-Christmas ordering, & tokens
  assert.equal(THEME_PRESETS.length, 28, 'Expected 20 new themes + 8 preserved themes');
  assert.equal(new Set(THEME_PRESETS.map((t) => t.id)).size, 28, 'Theme IDs must be unique');

  assert.equal(
    THEME_PRESETS[0].id.includes('christmas'),
    false,
    'Default gallery order must not start with a Christmas theme'
  );
  assert.equal(DEFAULT_NEUTRAL_THEME_ID, 'family-memories');
  assert.equal(DEFAULT_NEUTRAL_THEME_ID.includes('christmas'), false);

  for (const req of REQUIRED_NEW_THEMES) {
    const found = THEME_PRESETS.find((t) => t.id === req.id);
    assert.ok(found, `Missing required theme preset ${req.id}`);
    assert.equal(found.name, req.name, `Theme name mismatch for ${req.id}`);
  }

  for (const legacyId of PRESERVED_LEGACY_IDS) {
    const found = THEME_PRESETS.find((t) => t.id === legacyId);
    assert.ok(found, `Existing theme ${legacyId} must remain preserved`);
    assert.equal(getThemePreset(legacyId).id, legacyId);
  }

  for (const preset of THEME_PRESETS) {
    assert.ok(THEME_CATEGORIES.includes(preset.category), `Invalid category on ${preset.id}`);
    assert.ok(preset.tagline.trim().length > 4, `Missing tagline on ${preset.id}`);
    assert.ok(preset.description.trim().length > 12, `Missing description on ${preset.id}`);
    assert.ok(preset.searchKeywords.length >= 3, `Missing search keywords on ${preset.id}`);
    assert.equal(preset.swatches.length, 3, `Must define 3 swatches on ${preset.id}`);

    const cfg = buildDefaultThemeConfig(preset.id, 'test-cal');
    assert.equal(cfg.theme_id, preset.id);
    assert.match(cfg.typography_settings.titleColor, /^#[0-9A-Fa-f]{6}$/);
    assert.match(cfg.typography_settings.accentColor, /^#[0-9A-Fa-f]{6}$/);
    assert.match(cfg.tile_settings.cardBg, /^#[0-9A-Fa-f]{6}$/);

    const expProfile = getThemeExperienceProfile(preset.id);
    assert.ok(THEME_EXPERIENCE_PROFILES[preset.id], `Missing experience profile for ${preset.id}`);
    assert.ok(expProfile.heroBadgeLabel.trim().length > 2, `Missing heroBadgeLabel on ${preset.id}`);
    assert.ok(expProfile.parallaxFactor > 0 && expProfile.parallaxFactor <= 0.25);

    if (cfg.background_effects.pattern !== 'none') {
      const uri = getPatternDataUri(
        cfg.background_effects.pattern,
        cfg.typography_settings.accentColor
      );
      assert.ok(uri && uri.startsWith('url("data:image/svg+xml'), `Pattern SVG missing for ${preset.id}`);
    }
  }

  // Verify motion helper & capped stagger bounds
  assert.equal(cappedStaggerDelay(0), 0);
  assert.equal(cappedStaggerDelay(200), MAX_STAGGER_SECONDS);
  for (const mood of ['gentle', 'editorial', 'playful', 'cinematic', 'crisp'] as ThemeMotionMood[]) {
    const v = getThemeMotionVariants(mood);
    assert.ok(v.hidden && v.visible, `Motion variants missing states for mood ${mood}`);
  }

  // Legacy fallback compatibility preserved
  const legacyMerge = mergeThemeConfig(undefined, 'cal-legacy');
  assert.equal(legacyMerge.theme_id, 'elegant-christmas');
  assert.equal(getThemeExperienceProfile('unknown-theme-id').occasionGroup, 'seasonal');

  // 2. End-to-end API persistence & tenant isolation across new themes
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
    opts: { method?: string; token?: string; body?: unknown } = {}
  ): Promise<{ status: number; data: T }> {
    const method = opts.method || 'GET';
    const headers: Record<string, string> = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers['X-Requested-With'] = 'XMLHttpRequest';
    }
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const resp = await fetch(`${baseUrl}${pathname}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const text = await resp.text();
    const data = text ? (JSON.parse(text) as T) : ({} as T);
    return { status: resp.status, data };
  }

  try {
    const setupRes = await api('/api/auth/setup', {
      method: 'POST',
      body: {
        name: 'Theme Audit Admin',
        email: 'theme-admin@storynora.test',
        password: 'Password123!',
      },
    });
    assert.equal(setupRes.status, 201);

    const userAReg = await api<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'theme-owner@storynora.test',
        password: 'Password123!',
        fullName: 'Owner A',
        acceptedTerms: true,
      },
    });
    assert.equal(userAReg.status, 201);
    const tokenA = userAReg.data.token;

    const userBReg = await api<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'theme-other@storynora.test',
        password: 'Password123!',
        fullName: 'Other B',
        acceptedTerms: true,
      },
    });
    assert.equal(userBReg.status, 201);
    const tokenB = userBReg.data.token;

    // Create Memory Wall with new theme 'little-dreamer'
    const wallRes = await api<{
      memoryWall: { id: string; theme_id: string; typography_settings: { accentColor: string } };
    }>('/api/memory-walls', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Nursery Keepsakes',
        theme_id: 'little-dreamer',
        layout_style: 'masonry',
        access_mode: 'invite',
      },
    });
    assert.equal(wallRes.status, 201);
    assert.equal(wallRes.data.memoryWall.theme_id, 'little-dreamer');
    assert.equal(
      wallRes.data.memoryWall.typography_settings.accentColor,
      getThemePreset('little-dreamer').defaults.typography_settings.accentColor
    );

    const wallId = wallRes.data.memoryWall.id;

    // Add a memory entry before switching themes to verify theme isolation preserves content
    const entryRes = await api<{ entry: { id: string; title: string } }>(
      `/api/memory-walls/${wallId}/entries`,
      {
        method: 'POST',
        token: tokenA,
        body: {
          title: 'First Steps Memory',
          caption: 'Sunny afternoon',
          entry_date: '2026-06-15',
        },
      }
    );
    assert.equal(entryRes.status, 201);

    // Update Memory Wall theme to 'summer-adventures'
    const patchWall = await api<{
      memoryWall: { id: string; theme_id: string; background_effects: { pattern: string } };
    }>(`/api/memory-walls/${wallId}`, {
      method: 'PATCH',
      token: tokenA,
      body: { theme_id: 'summer-adventures' },
    });
    assert.equal(patchWall.status, 200);
    assert.equal(patchWall.data.memoryWall.theme_id, 'summer-adventures');

    // Create second Memory Wall with 'pet-memories' and verify first wall remained untouched
    const wall2Res = await api<{ memoryWall: { id: string; theme_id: string } }>('/api/memory-walls', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Buddy Paws Album',
        theme_id: 'pet-memories',
        layout_style: 'scrapbook',
      },
    });
    assert.equal(wall2Res.status, 201);
    assert.equal(wall2Res.data.memoryWall.theme_id, 'pet-memories');

    const checkWall1 = await api<{
      wall: { theme_id: string; title: string };
      entries: Array<{ id: string; title: string }>;
    }>(`/api/memory-walls/${wallId}`, {
      token: tokenA,
    });
    assert.equal(checkWall1.status, 200);
    assert.equal(checkWall1.data.wall.theme_id, 'summer-adventures');
    assert.equal(checkWall1.data.wall.title, 'Nursery Keepsakes');
    assert.equal(checkWall1.data.entries.length, 1);
    assert.equal(checkWall1.data.entries[0].title, 'First Steps Memory');

    // Create Calendar with 'golden-love' AND another with legacy 'scandinavian-cozy'
    const calNew = await api<{ calendar: { id: string }; theme: { theme_id: string } }>(
      '/api/calendars',
      {
        method: 'POST',
        token: tokenA,
        body: {
          calendar_title: 'Ten Years Anniversary',
          theme_id: 'golden-love',
          total_days: 12,
        },
      }
    );
    assert.equal(calNew.status, 201);
    assert.equal(calNew.data.theme.theme_id, 'golden-love');

    const calLegacy = await api<{ calendar: { id: string }; theme: { theme_id: string } }>(
      '/api/calendars',
      {
        method: 'POST',
        token: tokenA,
        body: {
          calendar_title: 'Nordic December',
          theme_id: 'scandinavian-cozy',
          total_days: 24,
        },
      }
    );
    assert.equal(calLegacy.status, 201);
    assert.equal(calLegacy.data.theme.theme_id, 'scandinavian-cozy');

    // Create Experience with 'forever-together'
    const expRes = await api<{ experience: { id: string; theme_id: string } }>(
      '/api/experiences',
      {
        method: 'POST',
        token: tokenA,
        body: {
          experience_type: 'wedding',
          title: 'Claire & Daniel Wedding',
          theme_id: 'forever-together',
        },
      }
    );
    assert.equal(expRes.status, 201);
    assert.equal(expRes.data.experience.theme_id, 'forever-together');

    // Tenant isolation: User B cannot alter User A's Memory Wall theme
    const forbiddenWallPatch = await api(`/api/memory-walls/${wallId}`, {
      method: 'PATCH',
      token: tokenB,
      body: { theme_id: 'graduation-day' },
    });
    assert.ok(forbiddenWallPatch.status === 403 || forbiddenWallPatch.status === 404);

    console.log('ALL THEME COLLECTION AUDIT CHECKS PASSED (28 themes + multi-tenant persistence)');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
