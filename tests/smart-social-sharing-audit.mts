import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import sharp from 'sharp';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-smart-share-audit-'));

// Isolate persistence to /tmp and disable external DB/S3 bindings
process.env.APP_URL = '';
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

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function assertMetaTag(html: string, attr: 'property' | 'name', key: string, expectedSubstr?: string) {
  const re = new RegExp(
    `<meta\\s+${attr}=["']${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']\\s+content=["']([^"']*)["']`,
    'i'
  );
  const match = html.match(re);
  assert.ok(match, `Expected <meta ${attr}="${key}"> to be present in initial HTML`);
  assert.ok(match[1].length > 0, `Expected <meta ${attr}="${key}"> to have non-empty content`);
  if (expectedSubstr) {
    assert.ok(
      match[1].includes(expectedSubstr),
      `Expected <meta ${attr}="${key}" content="${match[1]}"> to include "${expectedSubstr}"`
    );
  }
  return match[1];
}

async function main() {
  const { createApiApp } = await import('../server/app.ts');
  const { renderPublicRouteMetadataHtml, renderShareRouteHtml } = await import('../server/shareMeta.ts');
  const {
    SOCIAL_PREVIEW_HEIGHT,
    SOCIAL_PREVIEW_WIDTH,
    SOCIAL_PREVIEW_TEMPLATES,
    SUPPORTED_PREVIEW_LOCALES,
    resolveShareLocale,
  } = await import('../server/socialPreviewEngine.ts');
  const { SHARE_TRANSLATIONS } = await import('../src/lib/shareI18n.ts');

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
    const baseHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

    // -------------------------------------------------------------------------
    // 1. Verify exact English copy templates & EN/RO/ES/FR completeness
    // -------------------------------------------------------------------------
    console.log('1. Verifying 6-category × 4-language preview templates and i18n parity...');
    const categories = [
      'generic',
      'advent_calendar',
      'memory_wall',
      'baby_first_year',
      'time_capsule',
      'wedding',
      'birthday',
    ] as const;

    const createMockRes = () => {
      const headers: Record<string, string> = {};
      let html = '';
      const res = {
        setHeader(k: string, v: string) {
          headers[k] = String(v);
        },
        type() {
          return res;
        },
        send(body: string) {
          html = String(body);
          return res;
        },
      };
      return {
        res: res as unknown as Parameters<typeof renderPublicRouteMetadataHtml>[1],
        getHeaders: () => headers,
        getHtml: () => html,
      };
    };

    assert.equal(
      SOCIAL_PREVIEW_TEMPLATES.en.advent_calendar.title,
      'Christmas Memories — A Special Countdown'
    );
    assert.equal(
      SOCIAL_PREVIEW_TEMPLATES.en.memory_wall.title,
      'Our Family Memories — STORYNORA'
    );
    assert.equal(
      SOCIAL_PREVIEW_TEMPLATES.en.baby_first_year.title,
      "Baby's First Year — 12 Months of Memories"
    );
    assert.equal(
      SOCIAL_PREVIEW_TEMPLATES.en.time_capsule.title,
      'A Message for the Future — STORYNORA'
    );
    assert.equal(
      SOCIAL_PREVIEW_TEMPLATES.en.wedding.title,
      'Our Beautiful Beginning — STORYNORA'
    );
    assert.equal(
      SOCIAL_PREVIEW_TEMPLATES.en.birthday.title,
      'A Celebration Worth Remembering — STORYNORA'
    );

    for (const cat of categories) {
      for (const locale of SUPPORTED_PREVIEW_LOCALES) {
        const copy = SOCIAL_PREVIEW_TEMPLATES[locale][cat];
        assert.ok(copy.title.length >= 10, `Missing title for ${cat}/${locale}`);
        assert.ok(copy.description.length >= 20, `Missing description for ${cat}/${locale}`);
        assert.ok(copy.badge.length >= 3, `Missing badge for ${cat}/${locale}`);
        assert.ok(copy.imageAlt.length >= 5, `Missing imageAlt for ${cat}/${locale}`);
      }
    }

    const enKeys = Object.keys(SHARE_TRANSLATIONS.en);
    for (const lang of ['ro', 'es', 'fr'] as const) {
      for (const key of enKeys) {
        assert.ok(
          SHARE_TRANSLATIONS[lang][key] && SHARE_TRANSLATIONS[lang][key].trim().length > 0,
          `Missing shareI18n key "${key}" in language "${lang}"`
        );
      }
    }

    // -------------------------------------------------------------------------
    // 2. Verify locale resolution priority: explicit > ?lang= > Accept-Language > en
    // -------------------------------------------------------------------------
    console.log('2. Verifying locale resolution priority...');
    assert.equal(
      resolveShareLocale({ explicitLocale: 'ro', queryLang: 'fr', acceptLanguage: 'es-ES,es;q=0.9' }),
      'ro'
    );
    assert.equal(
      resolveShareLocale({ explicitLocale: null, queryLang: 'fr', acceptLanguage: 'es-ES,es;q=0.9' }),
      'fr'
    );
    assert.equal(
      resolveShareLocale({ explicitLocale: null, queryLang: 'invalid', acceptLanguage: 'es-ES,es;q=0.9' }),
      'es'
    );
    assert.equal(
      resolveShareLocale({ explicitLocale: null, queryLang: null, acceptLanguage: 'de-DE,de;q=0.9' }),
      'en'
    );
    assert.equal(resolveShareLocale({}), 'en');

    // -------------------------------------------------------------------------
    // 3. Category preview PNG endpoint (all 7 categories × 4 languages + invalid 404)
    // -------------------------------------------------------------------------
    console.log('3. Testing /api/social-preview/category/:category.png across categories & locales...');
    for (const cat of categories) {
      for (const locale of SUPPORTED_PREVIEW_LOCALES) {
        const res = await api(`/api/social-preview/category/${cat}.png?lang=${locale}`);
        assert.equal(res.status, 200, `Expected 200 for ${cat}.png?lang=${locale}`);
        assert.equal(res.headers.get('content-type'), 'image/png');
        assert.ok(
          res.rawBuffer.subarray(0, 8).equals(PNG_MAGIC),
          `Invalid PNG signature for ${cat}/${locale}`
        );
        const cacheCtrl = res.headers.get('cache-control') || '';
        assert.ok(cacheCtrl.includes('public'), `Expected public cache for ${cat}`);
        const meta = await sharp(res.rawBuffer).metadata();
        assert.equal(meta.width, SOCIAL_PREVIEW_WIDTH, `Width mismatch for ${cat}/${locale}`);
        assert.equal(meta.height, SOCIAL_PREVIEW_HEIGHT, `Height mismatch for ${cat}/${locale}`);
      }
    }

    const badCat = await api('/api/social-preview/category/not-real.png');
    assert.equal(badCat.status, 404, 'Unknown category must return 404');
    const badExt = await api('/api/social-preview/category/wedding.jpg');
    assert.equal(badExt.status, 404, 'Non-PNG category preview request must return 404');
    const travCat = await api('/api/social-preview/category/..%2F..%2Fetc%2Fpasswd.png');
    assert.equal(travCat.status, 404, 'Path traversal category must return 404');

    // -------------------------------------------------------------------------
    // 4. Server-rendered HTML metadata for public demo routes & wedding QR route
    // -------------------------------------------------------------------------
    console.log('4. Verifying server-side initial HTML metadata across routes & crawlers...');
    const demoCases: Array<{ path: string; category: (typeof categories)[number] }> = [
      { path: '/', category: 'generic' },
      { path: '/demos', category: 'generic' },
      { path: '/demo/advent-calendar', category: 'advent_calendar' },
      { path: '/demo/memory-wall', category: 'memory_wall' },
      { path: '/demo/babys-first-year', category: 'baby_first_year' },
      { path: '/demo/time-capsule', category: 'time_capsule' },
      { path: '/demo/weddings-pregnancy', category: 'wedding' },
      { path: '/demo/birthdays-anniversaries', category: 'birthday' },
    ];

    for (const ua of ['facebookexternalhit/1.1', 'WhatsApp/2.23.20.0', 'Facebot']) {
      for (const dc of demoCases) {
        const mockReq = {
          path: dc.path,
          originalUrl: `${dc.path}?lang=ro`,
          protocol: 'https',
          headers: {
            host: 'storynora.test',
            'x-forwarded-proto': 'https',
            'user-agent': ua,
          },
          query: { lang: 'ro' },
        } as unknown as Parameters<typeof renderPublicRouteMetadataHtml>[0];

        const mockRes = createMockRes();
        await renderPublicRouteMetadataHtml(mockReq, mockRes.res, baseHtml);
        const headers = mockRes.getHeaders();
        const html = mockRes.getHtml();

        assert.equal(headers['Vary'], 'Accept-Language');
        assertMetaTag(html, 'property', 'og:site_name', 'STORYNORA');
        assertMetaTag(html, 'property', 'og:type', 'website');
        assertMetaTag(html, 'property', 'og:locale', 'ro_RO');
        assertMetaTag(html, 'property', 'og:title', SOCIAL_PREVIEW_TEMPLATES.ro[dc.category].title);
        assertMetaTag(html, 'property', 'og:description');
        const ogImg = assertMetaTag(
          html,
          'property',
          'og:image',
          `https://storynora.test/api/social-preview/category/${dc.category}.png?lang=ro`
        );
        assertMetaTag(html, 'property', 'og:image:secure_url', ogImg);
        assertMetaTag(html, 'property', 'og:image:width', '1200');
        assertMetaTag(html, 'property', 'og:image:height', '630');
        assertMetaTag(html, 'property', 'og:image:alt');
        assertMetaTag(html, 'property', 'og:url', `https://storynora.test${dc.path}`);
        assertMetaTag(html, 'name', 'twitter:card', 'summary_large_image');
        assertMetaTag(html, 'name', 'twitter:title');
        assertMetaTag(html, 'name', 'twitter:description');
        assertMetaTag(html, 'name', 'twitter:image', ogImg);
        assertMetaTag(html, 'name', 'twitter:image:alt');
        assert.ok(html.includes('<link rel="canonical"'), `Expected canonical on ${dc.path}`);
        assert.ok(html.includes('og:locale:alternate'), `Expected alternate locales on ${dc.path}`);
      }
    }

    // Wedding guest QR route stays protected/noindex with generic preview
    const weddingQrReq = {
      path: '/wedding-share/some-secret-token',
      originalUrl: '/wedding-share/some-secret-token',
      protocol: 'https',
      headers: { host: 'storynora.test', 'x-forwarded-proto': 'https', 'accept-language': 'fr-FR' },
      query: {},
    } as unknown as Parameters<typeof renderPublicRouteMetadataHtml>[0];
    const weddingQrRes = createMockRes();
    await renderPublicRouteMetadataHtml(weddingQrReq, weddingQrRes.res, baseHtml);
    const wqHeaders = weddingQrRes.getHeaders();
    const wqHtml = weddingQrRes.getHtml();
    assert.equal(wqHeaders['X-Robots-Tag'], 'noindex, nofollow, noarchive');
    assert.equal(wqHeaders['Cache-Control'], 'private, no-store, max-age=0');
    assert.ok(!wqHtml.includes('some-secret-token'), 'Token must never leak in HTML meta');
    assert.ok(!wqHtml.includes('<link rel="canonical"'), 'No canonical on protected route');
    assertMetaTag(wqHtml, 'name', 'robots', 'noindex, nofollow, noarchive');
    assertMetaTag(wqHtml, 'property', 'og:locale', 'fr_FR');

    // -------------------------------------------------------------------------
    // 5. Real user experiences: public share, locale priority, refresh, privacy & RBAC
    // -------------------------------------------------------------------------
    console.log('5. Creating OwnerA & OwnerB experiences to test privacy, isolation, and cache refresh...');
    const setupRes = await api('/api/auth/setup', {
      method: 'POST',
      body: {
        name: 'Platform Admin',
        email: 'admin-smart-share@example.com',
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
    const ownerA = await signup('Elena Owner', 'elena-smart@example.com');
    const ownerB = await signup('Radu Outsider', 'radu-smart@example.com');

    const coverBuf = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 125, g: 36, b: 59 } },
    })
      .jpeg({ quality: 88 })
      .toBuffer();

    // Wedding experience with cover
    const weddingRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerA.token,
      body: {
        experience_type: 'wedding',
        title: 'Elena & Mihai Autumn Wedding',
        subtitle: 'Celebrated beneath the oaks',
        theme_id: 'christmas-heritage',
      },
    });
    assert.equal(weddingRes.status, 201);
    const weddingId = weddingRes.data.experience.id;

    // Upload a wedding item photo
    const wForm = new FormData();
    wForm.append('photo', new Blob([new Uint8Array(coverBuf)], { type: 'image/jpeg' }), 'wedding.jpg');
    wForm.append('title', 'First Dance');
    wForm.append('caption', 'Golden hour waltz');
    const wItemRes = await api(`/api/experiences/${weddingId}/entries`, {
      method: 'POST',
      token: ownerA.token,
      formData: wForm,
    });
    assert.equal(wItemRes.status, 201);

    // Public share with explicit preferred_locale='ro'
    const pubShareRes = await api<{
      share: { id: string; preferred_locale?: string | null; share_path: string };
      rawToken: string;
    }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'experience',
        resource_id: weddingId,
        visibility: 'link',
        preferred_locale: 'ro',
        custom_message: 'Vă invităm să retrăiți ziua noastră!',
        show_cover_photo: true,
      },
    });
    assert.equal(pubShareRes.status, 201);
    assert.equal(pubShareRes.data.share.preferred_locale, 'ro');
    const pubShareId = pubShareRes.data.share.id;
    const pubToken = pubShareRes.data.rawToken;

    // Even when ?lang=fr and Accept-Language: es, explicit saved preferred_locale='ro' wins
    const pubMetaRes = await api<{
      metadata: {
        title: string;
        description: string;
        locale: string;
        ogLocale: string;
        ogImageUrl: string;
        ogImageSecureUrl: string | null;
        cacheVersion: string;
        isProtectedOrUnavailable: boolean;
        metaDebuggerUrl: string;
      };
    }>(`/api/public/share/${pubToken}/metadata?lang=fr`, {
      headers: {
        'accept-language': 'es-ES,es;q=0.9',
        'x-forwarded-proto': 'https',
        host: 'storynora.test',
      },
    });
    assert.equal(pubMetaRes.status, 200);
    assert.equal(pubMetaRes.data.metadata.locale, 'ro');
    assert.equal(pubMetaRes.data.metadata.ogLocale, 'ro_RO');
    assert.equal(pubMetaRes.data.metadata.isProtectedOrUnavailable, false);
    assert.ok(pubMetaRes.data.metadata.title.includes('Elena & Mihai Autumn Wedding'));
    assert.equal(pubMetaRes.data.metadata.description, 'Vă invităm să retrăiți ziua noastră!');
    assert.ok(pubMetaRes.data.metadata.ogImageUrl.includes('?v='));
    assert.ok(pubMetaRes.data.metadata.ogImageUrl.includes('lang=ro'));
    assert.ok(pubMetaRes.data.metadata.metaDebuggerUrl.startsWith('https://developers.facebook.com/tools/debug/'));

    // Dynamic OG image is 1200x630 PNG with public cache header
    const pubOgRes = await api(`/api/public/share/${pubToken}/og-image`);
    assert.equal(pubOgRes.status, 200);
    assert.equal(pubOgRes.headers.get('content-type'), 'image/png');
    assert.equal(pubOgRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
    assert.ok((pubOgRes.headers.get('cache-control') || '').includes('public'));
    const pubOgMeta = await sharp(pubOgRes.rawBuffer).metadata();
    assert.equal(pubOgMeta.width, 1200);
    assert.equal(pubOgMeta.height, 630);

    // Owner A preview & refresh endpoints + cacheVersion update after edit
    const ownerPreview = await api<{ preview: { cacheVersion: string } }>(
      `/api/shares/${pubShareId}/preview`,
      { token: ownerA.token }
    );
    assert.equal(ownerPreview.status, 200);
    const v1 = ownerPreview.data.preview.cacheVersion;

    const patchRes = await api(`/api/shares/${pubShareId}`, {
      method: 'PATCH',
      token: ownerA.token,
      body: { custom_message: 'Updated celebration invitation message!' },
    });
    assert.equal(patchRes.status, 200);

    const refreshed = await api<{ preview: { cacheVersion: string; description: string } }>(
      `/api/shares/${pubShareId}/refresh-preview`,
      { method: 'POST', token: ownerA.token }
    );
    assert.equal(refreshed.status, 200);
    assert.notEqual(refreshed.data.preview.cacheVersion, v1, 'Refresh must change OG image cacheVersion');
    assert.equal(refreshed.data.preview.description, 'Updated celebration invitation message!');

    // Multi-tenant isolation: Owner B forbidden from Owner A's preview & refresh
    const intruderPreview = await api(`/api/shares/${pubShareId}/preview`, { token: ownerB.token });
    assert.equal(intruderPreview.status, 403);
    const intruderRefresh = await api(`/api/shares/${pubShareId}/refresh-preview`, {
      method: 'POST',
      token: ownerB.token,
    });
    assert.equal(intruderRefresh.status, 403);
    const anonPreview = await api(`/api/shares/${pubShareId}/preview`);
    assert.equal(anonPreview.status, 401);

    // SSR HTML for public share token contains real title & metadata
    const ssrPubReq = {
      path: `/share/${pubToken}`,
      originalUrl: `/share/${pubToken}`,
      protocol: 'https',
      headers: { host: 'storynora.test', 'x-forwarded-proto': 'https', 'user-agent': 'WhatsApp/2.23' },
      query: {},
    } as unknown as Parameters<typeof renderShareRouteHtml>[0];
    const ssrPubRes = createMockRes();
    await renderShareRouteHtml(ssrPubReq, ssrPubRes.res, baseHtml);
    const ssrPubHtml = ssrPubRes.getHtml();
    const ssrPubHeaders = ssrPubRes.getHeaders();
    assert.ok(ssrPubHtml.includes('Elena &amp; Mihai Autumn Wedding'));
    assert.ok(ssrPubHtml.includes('Updated celebration invitation message!'));
    assert.ok(ssrPubHtml.includes('og:image:secure_url'));
    assert.ok(ssrPubHtml.includes('twitter:image:alt'));
    assert.equal(ssrPubHeaders['X-Robots-Tag'], 'noindex, nofollow, noarchive');

    // Protected shares (invite_only, password, revoked, invalid) must NEVER leak
    const inviteShare = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'experience',
        resource_id: weddingId,
        visibility: 'invite_only',
        custom_message: 'TOP_SECRET_INVITE_NOTE',
      },
    });
    assert.equal(inviteShare.status, 201);

    const pwShare = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'experience',
        resource_id: weddingId,
        visibility: 'link',
        password: 'FamilyPassphrase99!',
        custom_message: 'TOP_SECRET_PASSWORD_NOTE',
      },
    });
    assert.equal(pwShare.status, 201);

    for (const badToken of [inviteShare.data.rawToken, pwShare.data.rawToken, 'nonexistent-token-xyz']) {
      const m = await api<{
        metadata: { title: string; description: string; isProtectedOrUnavailable: boolean; ogImageUrl: string };
      }>(`/api/public/share/${badToken}/metadata`);
      assert.equal(m.status, 200);
      assert.equal(m.data.metadata.isProtectedOrUnavailable, true);
      assert.ok(!m.data.metadata.title.includes('Elena & Mihai'), 'Protected metadata leaked title');
      assert.ok(!m.data.metadata.description.includes('TOP_SECRET'), 'Protected metadata leaked message');
      assert.ok(!m.data.metadata.description.includes('elena-smart@example.com'), 'Protected metadata leaked email');
      assert.ok(!m.data.metadata.ogImageUrl.includes(badToken), 'Protected og:image must use generic category image');
      assert.ok(
        (m.headers.get('cache-control') || '').includes('no-store'),
        'Protected metadata must not be publicly cached'
      );

      const ogImg = await api(`/api/public/share/${badToken}/og-image`);
      assert.equal(ogImg.status, 200);
      assert.ok(
        (ogImg.headers.get('cache-control') || '').includes('no-store'),
        'Protected OG image must not be publicly cached'
      );
      const imgMeta = await sharp(ogImg.rawBuffer).metadata();
      assert.equal(imgMeta.width, 1200);
      assert.equal(imgMeta.height, 630);
    }

    // Revoked share must immediately fall back to generic metadata
    const revokeRes = await api(`/api/shares/${pubShareId}/revoke`, {
      method: 'POST',
      token: ownerA.token,
    });
    assert.equal(revokeRes.status, 200);
    const afterRevoke = await api<{ metadata: { title: string; isProtectedOrUnavailable: boolean } }>(
      `/api/public/share/${pubToken}/metadata`
    );
    assert.equal(afterRevoke.status, 200);
    assert.equal(afterRevoke.data.metadata.isProtectedOrUnavailable, true);
    assert.ok(!afterRevoke.data.metadata.title.includes('Elena & Mihai'));

    // Sealed Time Capsule must never leak secret letters or photo contents
    const futureDate = `${new Date().getUTCFullYear() + 5}-06-15T12:00:00.000Z`;
    const capsuleRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token: ownerA.token,
      body: {
        experience_type: 'time_capsule',
        title: 'Letter to Future Maya',
        subtitle: 'Open on your 18th birthday',
        capsule_open_at: futureDate,
      },
    });
    assert.equal(capsuleRes.status, 201);
    const capId = capsuleRes.data.experience.id;

    const capEntryRes = await api(`/api/experiences/${capId}/entries`, {
      method: 'POST',
      token: ownerA.token,
      body: {
        title: 'SECRET_CAPSULE_LETTER_TITLE',
        body: 'SECRET_CAPSULE_LETTER_BODY_DO_NOT_LEAK',
      },
    });
    assert.equal(capEntryRes.status, 201);

    const capShare = await api<{ rawToken: string }>('/api/shares', {
      method: 'POST',
      token: ownerA.token,
      body: {
        resource_type: 'experience',
        resource_id: capId,
        visibility: 'link',
        preferred_locale: 'en',
      },
    });
    assert.equal(capShare.status, 201);

    const capMeta = await api<{ metadata: { title: string; description: string; ogImageUrl: string } }>(
      `/api/public/share/${capShare.data.rawToken}/metadata`
    );
    assert.equal(capMeta.status, 200);
    assert.ok(capMeta.data.metadata.description.toLowerCase().includes('sealed'));
    assert.ok(!capMeta.data.metadata.title.includes('SECRET_CAPSULE'));
    assert.ok(!capMeta.data.metadata.description.includes('SECRET_CAPSULE'));

    const capOg = await api(`/api/public/share/${capShare.data.rawToken}/og-image`);
    assert.equal(capOg.status, 200);
    const capOgInfo = await sharp(capOg.rawBuffer).metadata();
    assert.equal(capOgInfo.width, 1200);
    assert.equal(capOgInfo.height, 630);

    // Regression guard: prevent infinite 429 re-fetch loop on /share/:token
    const { createShareTranslator } = await import('../src/lib/shareI18n.ts');
    assert.equal(
      createShareTranslator('en'),
      createShareTranslator('en'),
      'createShareTranslator must return a referentially stable function per language'
    );
    assert.notEqual(
      createShareTranslator('en'),
      createShareTranslator('ro'),
      'createShareTranslator must distinguish different languages'
    );
    const publicShareSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/sharing/PublicSharePage.tsx'),
      'utf8'
    );
    assert.ok(
      /const\s+st\s*=\s*useMemo\(\(\)\s*=>\s*createShareTranslator\(language\),\s*\[language\]\)/.test(
        publicShareSrc
      ),
      'PublicSharePage must memoize createShareTranslator(language)'
    );
    const loadShareMatch = publicShareSrc.match(
      /const\s+loadShare\s*=\s*useCallback\([\s\S]*?,\s*\[([^\]]*)\]\s*\);/
    );
    assert.ok(loadShareMatch, 'PublicSharePage must declare loadShare with useCallback');
    assert.ok(
      !loadShareMatch[1].split(',').map((s) => s.trim()).includes('st'),
      `loadShare must not depend on translator reference "st" (found deps: [${loadShareMatch[1]}])`
    );
    assert.ok(
      publicShareSrc.includes('res.httpStatus === 429'),
      'PublicSharePage must explicitly handle HTTP 429 rate-limit responses'
    );
    assert.ok(
      SHARE_TRANSLATIONS.en['share.publicRateLimitedTitle'] &&
        SHARE_TRANSLATIONS.ro['share.publicRateLimitedTitle'] &&
        SHARE_TRANSLATIONS.es['share.publicRateLimitedTitle'] &&
        SHARE_TRANSLATIONS.fr['share.publicRateLimitedTitle'],
      'All 4 languages must define share.publicRateLimitedTitle'
    );

    // Regression guard: interactive Advent Calendar invite-first Share flow + /calendar?calendarId= resolution
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const resourcesSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/workspace/WorkspaceResourcesView.tsx'),
      'utf8'
    );
    const calManagerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/admin/CalendarManager.tsx'),
      'utf8'
    );
    assert.ok(
      appSrc.includes('function parseRoute(pathname: string, search = \'\')') &&
        appSrc.includes('queryCalId'),
      'App.tsx parseRoute must resolve ?calendarId= query parameter'
    );
    assert.ok(
      resourcesSrc.includes('if (cal.is_owner && onShareCalendar)') &&
        appSrc.includes('onShareCalendar={(cal) =>'),
      'WorkspaceResourcesView must prioritize ShareCalendarModal (/invite/...) for calendar owners'
    );
    assert.ok(
      calManagerSrc.includes('isOwner && onOpenShareModal') &&
        appSrc.includes('isOwner={isCalendarAdmin}'),
      'CalendarManager must prioritize ShareCalendarModal (/invite/...) for calendar owners'
    );

    console.log('✅ SMART SOCIAL SHARING & PREMIUM LINK PREVIEWS AUDIT PASSED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('❌ SMART SOCIAL SHARING AUDIT FAILED:', err);
  process.exit(1);
});
