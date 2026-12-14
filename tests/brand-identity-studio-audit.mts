import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import {
  BRAND_BANNER_IDS,
  BRAND_BANNER_PRESETS,
  BRAND_LOGO_IDS,
  BRAND_LOGO_PRESETS,
  isSafeBrandArtworkInput,
  sanitizeBannerCopyInput,
} from '../src/lib/brandIdentity.ts';
import {
  BRAND_STUDIO_TRANSLATIONS,
  getBrandStudioCopy,
} from '../src/lib/brandStudioI18n.ts';
import type {
  BrandBannerAdminResponse,
  BrandIdentityPublicResponse,
  BrandLogoAdminResponse,
  GlobalAppearanceConfig,
} from '../src/types/calendar.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-brand-identity-audit-'));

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

async function main() {
  const { createApiApp } = await import('../server/app.ts');
  const { generateMemoryBookPdf } = await import('../server/pdfExport.ts');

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
    // 1. Registry completeness, zero-emoji SVG policy, and EN/RO/ES/FR i18n
    // -------------------------------------------------------------------------
    console.log('1. Auditing banner presets, logo collection presets, and EN/RO/ES/FR copy...');
    assert.deepEqual(
      [...BRAND_BANNER_IDS],
      ['story-forever', 'living-storybook', 'connected-memories']
    );
    assert.deepEqual(
      [...BRAND_LOGO_IDS],
      ['primary', 'stacked', 'eternal-heart', 'story-heart', 'sn-monogram']
    );
    for (const id of BRAND_BANNER_IDS) {
      const def = BRAND_BANNER_PRESETS[id];
      assert.ok(def.headline.length > 5);
      assert.ok(def.supportingText.length > 5);
    }
    for (const id of BRAND_LOGO_IDS) {
      const def = BRAND_LOGO_PRESETS[id];
      assert.ok(def.name.length > 2);
      assert.ok(!/[\u2764\uFE0F]|❤️/u.test(def.name + def.subtitle));
    }

    for (const lang of ['en', 'ro', 'es', 'fr'] as const) {
      const tr = BRAND_STUDIO_TRANSLATIONS[lang];
      assert.ok(tr);
      const copy = getBrandStudioCopy(lang);
      assert.ok(copy.studioTitle.length > 4);
      for (const bId of BRAND_BANNER_IDS) {
        assert.ok(copy.banners[bId].title.length > 3);
        assert.ok(copy.banners[bId].headline.length > 3);
      }
      for (const lId of BRAND_LOGO_IDS) {
        assert.ok(copy.logos[lId].title.length > 3);
      }
    }

    // -------------------------------------------------------------------------
    // 2. Sanitization & Artwork URL Validation
    // -------------------------------------------------------------------------
    console.log('2. Auditing artwork URL & copy sanitization guards...');
    assert.equal(isSafeBrandArtworkInput('preset'), true);
    assert.equal(isSafeBrandArtworkInput('storybook-open'), true);
    assert.equal(
      isSafeBrandArtworkInput('/src/assets/images/banner_storybook_desktop_1797236255935.jpg'),
      true
    );
    assert.equal(isSafeBrandArtworkInput('javascript:alert(1)'), false);
    assert.equal(isSafeBrandArtworkInput('data:text/html,<svg>'), false);
    assert.equal(isSafeBrandArtworkInput('https://evil.example/banner.png'), false);
    assert.equal(isSafeBrandArtworkInput('/src/assets/../../etc/passwd.png'), false);
    assert.equal(sanitizeBannerCopyInput('<b>Hello</b> Family  ', 140), 'bHello/b Family');

    // -------------------------------------------------------------------------
    // 3. Bootstrap Admin & Non-Admin Accounts + RBAC Security Check
    // -------------------------------------------------------------------------
    console.log('3. Auditing admin-only RBAC on brand banner, logo, and theme endpoints...');
    const setupRes = await api<{ token: string; user: { id: string; email: string } }>(
      '/api/auth/setup',
      {
        method: 'POST',
        body: {
          name: 'Brand Studio Admin',
          email: 'brand-admin@example.com',
          password: 'StrongPassword123!',
        },
      }
    );
    assert.equal(setupRes.status, 201);
    const adminToken = setupRes.data.token;

    const userSignup = await api<{ token: string; user: { id: string; email: string } }>(
      '/api/auth/signup',
      {
        method: 'POST',
        body: {
          fullName: 'Standard Family User',
          email: 'family-member@example.com',
          password: 'StrongPassword123!',
          acceptedTerms: true,
        },
      }
    );
    assert.equal(userSignup.status, 201);
    const standardToken = userSignup.data.token;

    const protectedEndpoints: Array<{ method: string; path: string; body?: unknown }> = [
      { method: 'GET', path: '/api/admin/brand/banner' },
      { method: 'PUT', path: '/api/admin/brand/banner', body: { active_banner_id: 'living-storybook' } },
      { method: 'POST', path: '/api/admin/brand/banner/publish', body: { active_banner_id: 'living-storybook' } },
      { method: 'POST', path: '/api/admin/brand/banner/restore-previous' },
      { method: 'POST', path: '/api/admin/brand/banner/reset', body: { banner_id: 'story-forever' } },
      { method: 'GET', path: '/api/admin/brand/logo' },
      { method: 'PUT', path: '/api/admin/brand/logo', body: { active_logo_id: 'eternal-heart' } },
      { method: 'POST', path: '/api/admin/brand/logo/publish', body: { active_logo_id: 'eternal-heart' } },
      { method: 'POST', path: '/api/admin/brand/logo/restore-previous' },
      { method: 'POST', path: '/api/admin/brand/logo/reset', body: { logo_id: 'primary' } },
      { method: 'GET', path: '/api/admin/global-appearance' },
    ];

    for (const ep of protectedEndpoints) {
      const unauth = await api(ep.path, { method: ep.method, body: ep.body });
      assert.equal(unauth.status, 401, `Expected 401 unauthenticated for ${ep.method} ${ep.path}`);

      const nonAdmin = await api(ep.path, {
        method: ep.method,
        token: standardToken,
        body: ep.body,
      });
      assert.equal(nonAdmin.status, 403, `Expected 403 non-admin for ${ep.method} ${ep.path}`);
    }

    // Public read should work unauthenticated and match defaults
    const publicInit = await api<BrandIdentityPublicResponse>('/api/brand-identity');
    assert.equal(publicInit.status, 200);
    assert.equal(publicInit.data.banner.active_banner_id, 'story-forever');
    assert.equal(publicInit.data.logo.active_logo_id, 'primary');

    // Invalid payloads rejected cleanly with 400
    const badBanner = await api('/api/admin/brand/banner/publish', {
      method: 'POST',
      token: adminToken,
      body: { active_banner_id: 'not-a-banner' },
    });
    assert.equal(badBanner.status, 400);

    const badArt = await api('/api/admin/brand/banner/publish', {
      method: 'POST',
      token: adminToken,
      body: { desktop_artwork_key: 'https://malicious.invalid/img.jpg' },
    });
    assert.equal(badArt.status, 400);

    const badLogo = await api('/api/admin/brand/logo/publish', {
      method: 'POST',
      token: adminToken,
      body: { active_logo_id: 'emoji-heart' },
    });
    assert.equal(badLogo.status, 400);

    // -------------------------------------------------------------------------
    // 4. STRICT CROSS-SUBSYSTEM INDEPENDENCE VERIFICATION
    // -------------------------------------------------------------------------
    console.log('4. Verifying strict 3-way independence across Banner, Logo & Global Theme...');

    // Step 4A: Customize Global App Theme first
    const themeRes = await api<{ appearance: GlobalAppearanceConfig }>(
      '/api/admin/global-appearance/apply-theme',
      {
        method: 'POST',
        token: adminToken,
        body: { theme_id: 'nordic-festive' },
      }
    );
    assert.equal(themeRes.status, 200);
    const customThemeSave = await api<{ appearance: GlobalAppearanceConfig }>(
      '/api/admin/global-appearance',
      {
        method: 'PUT',
        token: adminToken,
        body: {
          active_theme_id: 'nordic-festive',
          custom_color_tokens: {
            ...themeRes.data.appearance.custom_color_tokens,
            primary: '#1F495B',
            secondary: '#B99162',
          },
        },
      }
    );
    assert.equal(customThemeSave.status, 200);
    const pinnedThemeSnapshot = customThemeSave.data.appearance;
    assert.equal(pinnedThemeSnapshot.active_theme_id, 'nordic-festive');
    assert.equal(pinnedThemeSnapshot.custom_color_tokens.primary, '#1F495B');

    // Verify Brand Banner & Logo were NOT affected by changing Global App Theme
    let publicState = await api<BrandIdentityPublicResponse>('/api/brand-identity');
    assert.equal(publicState.data.banner.active_banner_id, 'story-forever');
    assert.equal(publicState.data.logo.active_logo_id, 'primary');

    // Step 4B: Publish Brand Banner ('living-storybook' + custom copy + mobile art)
    const bannerPublish = await api<BrandBannerAdminResponse>('/api/admin/brand/banner/publish', {
      method: 'POST',
      token: adminToken,
      body: {
        active_banner_id: 'living-storybook',
        desktop_artwork_key: 'storybook-open',
        mobile_artwork_key: 'connected-flatlay',
        focal_point: 'top',
        overlay_style: 'editorial',
        text_placement: 'overlay-bottom',
        text_alignment: 'center',
        show_logo_badge: true,
        show_golden_thread: true,
        custom_headline: 'Our Heirloom Chapters',
        custom_supporting_text: 'Saved together across every season.',
      },
    });
    assert.equal(bannerPublish.status, 200);
    assert.equal(bannerPublish.data.banner.active_banner_id, 'living-storybook');
    assert.equal(bannerPublish.data.banner.custom_headline, 'Our Heirloom Chapters');
    assert.equal(bannerPublish.data.banner.text_placement, 'overlay-bottom');
    assert.equal(bannerPublish.data.history.length, 1);
    assert.equal(bannerPublish.data.history[0].changed_by_email, 'brand-admin@example.com');

    // Assert Global Theme AND Logo remained 100% untouched!
    const themeAfterBanner = await api<{ appearance: GlobalAppearanceConfig }>('/api/global-appearance');
    assert.equal(themeAfterBanner.data.appearance.active_theme_id, 'nordic-festive');
    assert.equal(themeAfterBanner.data.appearance.custom_color_tokens.primary, '#1F495B');
    publicState = await api<BrandIdentityPublicResponse>('/api/brand-identity');
    assert.equal(publicState.data.logo.active_logo_id, 'primary');
    assert.equal(publicState.data.banner.active_banner_id, 'living-storybook');

    // Step 4C: Publish Logo Variation ('sn-monogram' + compact mobile + xl)
    const logoPublish = await api<BrandLogoAdminResponse>('/api/admin/brand/logo/publish', {
      method: 'POST',
      token: adminToken,
      body: {
        active_logo_id: 'sn-monogram',
        logo_size: 'lg',
        alignment: 'center',
        display_mode: 'symbol-wordmark',
        tone_mode: 'burgundy',
        header_size: 'prominent',
        compact_mobile: false,
      },
    });
    assert.equal(logoPublish.status, 200);
    assert.equal(logoPublish.data.logo.active_logo_id, 'sn-monogram');
    assert.equal(logoPublish.data.logo.header_size, 'prominent');
    assert.equal(logoPublish.data.logo.compact_mobile, false);
    assert.equal(logoPublish.data.history.length, 1);
    assert.equal(logoPublish.data.history[0].changed_by_email, 'brand-admin@example.com');

    // Assert Brand Banner AND Global Theme remained 100% untouched!
    publicState = await api<BrandIdentityPublicResponse>('/api/brand-identity');
    assert.equal(publicState.data.banner.active_banner_id, 'living-storybook');
    assert.equal(publicState.data.banner.custom_headline, 'Our Heirloom Chapters');
    assert.equal(publicState.data.logo.active_logo_id, 'sn-monogram');
    const themeAfterLogo = await api<{ appearance: GlobalAppearanceConfig }>('/api/global-appearance');
    assert.equal(themeAfterLogo.data.appearance.active_theme_id, 'nordic-festive');
    assert.equal(themeAfterLogo.data.appearance.custom_color_tokens.primary, '#1F495B');

    // Step 4D: Switch Global App Theme to 'candy-christmas' — assert Banner & Logo stay intact!
    const themeCandy = await api<{ appearance: GlobalAppearanceConfig }>(
      '/api/admin/global-appearance/apply-theme',
      {
        method: 'POST',
        token: adminToken,
        body: { theme_id: 'candy-christmas' },
      }
    );
    assert.equal(themeCandy.status, 200);
    assert.equal(themeCandy.data.appearance.active_theme_id, 'candy-christmas');

    publicState = await api<BrandIdentityPublicResponse>('/api/brand-identity');
    assert.equal(publicState.data.banner.active_banner_id, 'living-storybook');
    assert.equal(publicState.data.banner.custom_headline, 'Our Heirloom Chapters');
    assert.equal(publicState.data.logo.active_logo_id, 'sn-monogram');
    assert.equal(publicState.data.logo.header_size, 'prominent');

    // Step 4E: Independent Restore Previous & Reset operations
    const restoredBanner = await api<BrandBannerAdminResponse>(
      '/api/admin/brand/banner/restore-previous',
      { method: 'POST', token: adminToken }
    );
    assert.equal(restoredBanner.status, 200);
    assert.equal(restoredBanner.data.banner.active_banner_id, 'story-forever');
    // Logo & Global Theme unaffected
    publicState = await api<BrandIdentityPublicResponse>('/api/brand-identity');
    assert.equal(publicState.data.logo.active_logo_id, 'sn-monogram');
    const themeAfterBannerRestore = await api<{ appearance: GlobalAppearanceConfig }>(
      '/api/global-appearance'
    );
    assert.equal(themeAfterBannerRestore.data.appearance.active_theme_id, 'candy-christmas');

    const restoredLogo = await api<BrandLogoAdminResponse>(
      '/api/admin/brand/logo/restore-previous',
      { method: 'POST', token: adminToken }
    );
    assert.equal(restoredLogo.status, 200);
    assert.equal(restoredLogo.data.logo.active_logo_id, 'primary');

    const resetBanner = await api<BrandBannerAdminResponse>('/api/admin/brand/banner/reset', {
      method: 'POST',
      token: adminToken,
      body: { banner_id: 'connected-memories' },
    });
    assert.equal(resetBanner.status, 200);
    assert.equal(resetBanner.data.banner.active_banner_id, 'connected-memories');

    const resetLogo = await api<BrandLogoAdminResponse>('/api/admin/brand/logo/reset', {
      method: 'POST',
      token: adminToken,
      body: { logo_id: 'eternal-heart' },
    });
    assert.equal(resetLogo.status, 200);
    assert.equal(resetLogo.data.logo.active_logo_id, 'eternal-heart');

    // Global theme STILL candy-christmas across independent resets!
    const themeFinal = await api<{ appearance: GlobalAppearanceConfig }>('/api/global-appearance');
    assert.equal(themeFinal.data.appearance.active_theme_id, 'candy-christmas');

    // -------------------------------------------------------------------------
    // 5. PDF Keepsake Cover Seal & Golden Memory Thread Rendering Audit
    // -------------------------------------------------------------------------
    console.log('5. Verifying branded PDF cover seals across all 5 logo variations...');
    const sampleImg = await sharp({
      create: { width: 120, height: 90, channels: 3, background: { r: 125, g: 36, b: 59 } },
    })
      .jpeg({ quality: 88 })
      .toBuffer();

    for (const logoId of BRAND_LOGO_IDS) {
      const pdfBytes = await generateMemoryBookPdf({
        options: {
          resourceType: 'memory_wall',
          resourceId: 'audit-wall',
          templateId: 'classic-heirloom',
          coverTitle: `Family Book (${logoId})`,
          coverSubtitle: 'Preserved forever with STORYNORA',
          pageSize: 'a4',
          orientation: 'portrait',
          fontChoice: 'cormorant',
          backgroundColor: '#FBF5EE',
          textColor: '#40312F',
          accentColor: '#7D243B',
          photoLayout: 'single',
          includeCaptions: true,
          includePageNumbers: true,
        },
        entries: [
          {
            title: 'Golden Autumn Walk',
            caption: 'Warm light through the leaves.',
            dateLabel: 'October 2026',
            imageBuffer: sampleImg,
          },
        ],
        collectionTitle: 'Family Keepsake',
        brandLogoId: logoId,
      });

      assert.ok(pdfBytes.subarray(0, 5).toString('utf8') === '%PDF-');
      const parsed = await PDFDocument.load(pdfBytes);
      assert.ok(parsed.getPageCount() >= 3, `Expected >= 3 pages for ${logoId} PDF`);
    }

    console.log('✅ All Brand Identity Studio audits passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('❌ Brand Identity Studio audit failed:', err);
  process.exit(1);
});
