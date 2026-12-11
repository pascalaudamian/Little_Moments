import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import {
  ADVENT_PDF_TEMPLATES,
  ALL_PDF_TEMPLATES,
  BABY_FIRST_YEAR_PDF_TEMPLATES,
} from '../src/lib/pdfTemplates.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-pdf-library-audit-'));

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

async function createSampleJpeg(width: number, height: number, bg: { r: number; g: number; b: number }): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: bg,
    },
  })
    .jpeg({ quality: 92 })
    .toBuffer();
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
    console.log('1. Verifying PDF template catalog completeness (6+ Advent, 6+ Baby, Classic)...');
    assert.ok(ADVENT_PDF_TEMPLATES.length >= 6);
    assert.ok(BABY_FIRST_YEAR_PDF_TEMPLATES.length >= 6);
    assert.equal(ALL_PDF_TEMPLATES.length, ADVENT_PDF_TEMPLATES.length + BABY_FIRST_YEAR_PDF_TEMPLATES.length + 1);

    await api('/api/auth/setup', {
      method: 'POST',
      body: { name: 'Admin', email: 'admin-pdf@example.com', password: 'StrongPassword123!' },
    });

    const ownerSignup = await api<{ token: string; user: { id: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Maria Ionescu',
        email: 'maria-pdf@example.com',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      },
    });
    assert.equal(ownerSignup.status, 201);
    const ownerToken = ownerSignup.data.token;

    const viewerSignup = await api<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Bunica Elena',
        email: 'elena-viewer@example.com',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      },
    });
    assert.equal(viewerSignup.status, 201);
    const viewerToken = viewerSignup.data.token;

    const outsiderSignup = await api<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Outsider User',
        email: 'outsider-pdf@example.com',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      },
    });
    assert.equal(outsiderSignup.status, 201);
    const outsiderToken = outsiderSignup.data.token;

    console.log('2. Creating 24-day Advent Calendar with past unlocked days, future sealed days, photos & Romanian diacritics...');
    const calRes = await api<{ calendar: { id: string } }>('/api/calendars', {
      method: 'POST',
      token: ownerToken,
      body: {
        calendar_title: 'Crăciunul lui Tudor — ĂÂÎȘȚ',
        hero_subtitle: 'Amintiri magice din decembrie',
        baby_name: 'Tudor Alexandru',
        start_date: '2020-12-01',
        total_days: 24,
        timezone: 'Europe/Bucharest',
      },
    });
    assert.equal(calRes.status, 201);
    const calId = calRes.data.calendar.id;

    // Upload high-res festive photo to Day 1 (unlocked)
    const festiveImg = await createSampleJpeg(1600, 1066, { r: 175, g: 45, b: 60 });
    const day1Form = new FormData();
    day1Form.append('photo', new Blob([new Uint8Array(festiveImg)], { type: 'image/jpeg' }), 'day1.jpg');
    day1Form.append('photo_title', 'Prima zăpadă și brăduțul');
    day1Form.append('caption', 'Lumini calde în seara de decembrie — ăâîșț');
    day1Form.append('message', 'Am împodobit bradul împreună și am ascultat colinde românești toată seara.');
    day1Form.append('status', 'published');
    const day1Put = await api(`/api/admin/days/1/photo?calendarId=${calId}`, {
      method: 'POST',
      token: ownerToken,
      formData: day1Form,
    });
    assert.equal(day1Put.status, 201);

    // Day 2 unlocked story without photo (graceful missing-photo layout)
    await api(`/api/admin/days/2?calendarId=${calId}`, {
      method: 'PUT',
      token: ownerToken,
      body: {
        photo_title: 'Scrisoare pentru Moș Crăciun',
        caption: 'Dorințe simple și calde',
        message: 'Un mesaj scris de mână, fără fotografie, ca să testăm pagina curată.',
        status: 'published',
      },
    });

    // Day 24 set far in future (2099-12-24) -> MUST be redacted when viewer exports!
    await api(`/api/admin/days/24?calendarId=${calId}`, {
      method: 'PUT',
      token: ownerToken,
      body: {
        photo_title: 'SECRET_FUTURE_DAY_24_TITLE',
        message: 'SECRET_FUTURE_DAY_24_MESSAGE',
        scheduled_date: '2099-12-24',
        status: 'scheduled',
      },
    });

    // Invite viewer
    const calInvite = await api<{ rawToken: string }>(`/api/admin/invitations?calendarId=${calId}`, {
      method: 'POST',
      token: ownerToken,
      body: { invited_name: 'Bunica Elena', invited_role: 'viewer' },
    });
    assert.equal(calInvite.status, 201);
    await api(`/api/invite/${calInvite.data.rawToken}/accept`, {
      method: 'POST',
      token: viewerToken,
      body: {},
    });

    console.log('3. Generating & validating all 6 Advent Calendar PDF templates (incl. A4, Letter, Landscape, Preview Quota, Auth)...');
    for (let i = 0; i < ADVENT_PDF_TEMPLATES.length; i++) {
      const tpl = ADVENT_PDF_TEMPLATES[i];
      const pageSize = i === 1 ? 'letter' : i === 2 ? 'square' : 'a4';
      const orientation = i === 3 ? 'landscape' : 'portrait';
      const pdfRes = await api('/api/exports/pdf', {
        method: 'POST',
        token: ownerToken,
        body: {
          resourceType: 'calendar',
          resourceId: calId,
          templateId: tpl.id,
          previewMode: true,
          coverTitle: `Crăciun de Poveste · ${tpl.name}`,
          coverSubtitle: 'Amintiri cu diacritice ăâîșț ĂÂÎȘȚ',
          pageSize,
          orientation,
          fontChoice: tpl.defaultFont,
        },
      });
      assert.equal(pdfRes.status, 200, `Expected 200 for template ${tpl.id}`);
      assert.equal(pdfRes.rawBuffer.subarray(0, 5).toString('ascii'), '%PDF-');
      assert.ok((pdfRes.headers.get('content-disposition') || '').startsWith('inline;'));
      const doc = await PDFDocument.load(pdfRes.rawBuffer);
      // Cover + Intro + 24-Day Overview + Unlocked Days + Final Closing >= 6 pages
      assert.ok(doc.getPageCount() >= 5, `Expected multi-page Advent PDF for ${tpl.id}, got ${doc.getPageCount()}`);
      const p0 = doc.getPage(0).getSize();
      if (pageSize === 'letter' && orientation === 'portrait') {
        assert.equal(Math.round(p0.width), 612);
        assert.equal(Math.round(p0.height), 792);
      } else if (pageSize === 'a4' && orientation === 'landscape') {
        assert.ok(p0.width > p0.height);
      }
    }

    // Preview mode must NOT increment export quota
    const entAfterPreview = await api<{ entitlements: { exports_this_month: number } }>('/api/entitlements', {
      token: ownerToken,
    });
    assert.equal(entAfterPreview.data.entitlements.exports_this_month, 0);

    // Final non-preview download MUST increment export quota and set attachment disposition
    const downloadPdf = await api('/api/exports/pdf', {
      method: 'POST',
      token: ownerToken,
      body: {
        resourceType: 'calendar',
        resourceId: calId,
        templateId: 'christmas-wonderland',
        previewMode: false,
      },
    });
    assert.equal(downloadPdf.status, 200);
    assert.ok((downloadPdf.headers.get('content-disposition') || '').startsWith('attachment;'));
    const entAfterDownload = await api<{ entitlements: { exports_this_month: number } }>('/api/entitlements', {
      token: ownerToken,
    });
    assert.equal(entAfterDownload.data.entitlements.exports_this_month, 1);

    // Cross-tenant outsider MUST be rejected (403) & unauthenticated rejected (401)
    const outsiderRes = await api('/api/exports/pdf', {
      method: 'POST',
      token: outsiderToken,
      body: { resourceType: 'calendar', resourceId: calId, templateId: 'nordic-christmas' },
    });
    assert.equal(outsiderRes.status, 403);

    const anonRes = await api('/api/exports/pdf', {
      method: 'POST',
      body: { resourceType: 'calendar', resourceId: calId },
    });
    assert.equal(anonRes.status, 401);

    // Viewer PDF must omit locked future Day 24 secret text
    const viewerCalPdf = await api('/api/exports/pdf', {
      method: 'POST',
      token: viewerToken,
      body: {
        resourceType: 'calendar',
        resourceId: calId,
        templateId: 'winter-magic',
        previewMode: true,
      },
    });
    assert.equal(viewerCalPdf.status, 200);
    assert.equal(viewerCalPdf.rawBuffer.toString('latin1').includes('SECRET_FUTURE_DAY_24'), false);

    console.log("4. Creating Baby's First Year (12 months, measurements, photos) & testing all 6 Baby templates...");
    const babyRes = await api<{
      experience: { id: string };
      chapters: Array<{ id: string; chapter_index: number; title: string }>;
    }>('/api/experiences', {
      method: 'POST',
      token: ownerToken,
      body: {
        experience_type: 'baby_first_year',
        title: 'Primul An al Sofiei — ĂÂÎȘȚ',
        subtitle: 'Doisprezece luni de minuni și zâmbete',
        event_date: '2026-01-15',
        access_mode: 'invite',
      },
    });
    assert.equal(babyRes.status, 201);
    const babyId = babyRes.data.experience.id;
    assert.equal(babyRes.data.chapters.length, 12);

    // Update Month 1 & Month 6 measurements + upload photo
    const m1Id = babyRes.data.chapters[0].id;
    const m6Id = babyRes.data.chapters[5].id;
    await api(`/api/experiences/${babyId}/chapters/${m1Id}`, {
      method: 'PATCH',
      token: ownerToken,
      body: {
        milestone_date: '2026-02-15',
        measurements: {
          weight: '4.1 kg',
          height: '54 cm',
          firsts: 'Primul zâmbet adevărat',
          favorite_moment: 'Dormitul liniștit pe piept',
        },
      },
    });
    await api(`/api/experiences/${babyId}/chapters/${m6Id}`, {
      method: 'PATCH',
      token: ownerToken,
      body: {
        milestone_date: '2026-07-15',
        measurements: {
          weight: '7.4 kg',
          height: '67 cm',
          firsts: 'Statul în șezut fără sprijin',
          favorite_moment: 'Râsul în hohote la baie',
        },
      },
    });

    const babyPhoto = await createSampleJpeg(1800, 1200, { r: 235, g: 190, b: 170 });
    const uploadForm = new FormData();
    uploadForm.append('file', new Blob([new Uint8Array(babyPhoto)], { type: 'image/jpeg' }), 'sofia-month1.jpg');
    uploadForm.append('resourceType', 'experience');
    uploadForm.append('resourceId', babyId);
    uploadForm.append('expectedKind', 'image');
    const mediaRes = await api<{ asset: { id: string } }>('/api/media/upload', {
      method: 'POST',
      token: ownerToken,
      formData: uploadForm,
    });
    assert.equal(mediaRes.status, 201);

    await api(`/api/experiences/${babyId}/entries`, {
      method: 'POST',
      token: ownerToken,
      body: {
        chapter_id: m1Id,
        entry_type: 'milestone',
        title: 'Bun venit acasă, Sofia!',
        caption: 'Prima dimineață în camera ei luminoasă — ăâîșț',
        body: 'Fiecare zâmbet ne umple casa de bucurie. Am păstrat această fotografie la rezoluție originală pentru cartea ei.',
        media_asset_id: mediaRes.data.asset.id,
        entry_date: '2026-01-20',
      },
    });

    for (const tpl of BABY_FIRST_YEAR_PDF_TEMPLATES) {
      const pdfRes = await api('/api/exports/pdf', {
        method: 'POST',
        token: ownerToken,
        body: {
          resourceType: 'experience',
          resourceId: babyId,
          templateId: tpl.id,
          previewMode: true,
          coverTitle: `Primul An al Sofiei · ${tpl.name}`,
          coverSubtitle: '12 luni pline de iubire — ăâîșț',
          pageSize: 'a4',
          orientation: 'portrait',
          fontChoice: tpl.defaultFont,
        },
      });
      assert.equal(pdfRes.status, 200, `Expected 200 for Baby template ${tpl.id}`);
      assert.equal(pdfRes.rawBuffer.subarray(0, 5).toString('ascii'), '%PDF-');
      const doc = await PDFDocument.load(pdfRes.rawBuffer);
      // Cover + Intro + 12 chapters (paired empties + dedicated measured/photo months) + Closing >= 8 pages
      assert.ok(doc.getPageCount() >= 8, `Expected >= 8 pages for Baby PDF ${tpl.id}, got ${doc.getPageCount()}`);

      let hasDejaVu = false;
      for (const [, obj] of doc.context.enumerateIndirectObjects()) {
        if (obj.toString().includes('DejaVu')) {
          hasDejaVu = true;
          break;
        }
      }
      assert.ok(hasDejaVu, `Expected embedded DejaVu UTF-8 font in ${tpl.id}`);
    }

    // Outsider blocked from Baby's First Year PDF
    const babyOutsider = await api('/api/exports/pdf', {
      method: 'POST',
      token: outsiderToken,
      body: { resourceType: 'experience', resourceId: babyId, templateId: 'rainbow-baby' },
    });
    assert.equal(babyOutsider.status, 403);

    // Optional sample dump directory if requested via env for visual inspection
    const dumpDir = process.env.PDF_SAMPLE_OUT_DIR;
    if (dumpDir) {
      fs.mkdirSync(dumpDir, { recursive: true });
      for (const tpl of ADVENT_PDF_TEMPLATES) {
        const res = await api('/api/exports/pdf', {
          method: 'POST',
          token: ownerToken,
          body: {
            resourceType: 'calendar',
            resourceId: calId,
            templateId: tpl.id,
            previewMode: true,
            coverTitle: `Crăciunul lui Tudor`,
            coverSubtitle: `${tpl.name} · 24 Amintiri de Sărbătoare`,
            pageSize: 'a4',
            orientation: 'portrait',
            fontChoice: tpl.defaultFont,
          },
        });
        fs.writeFileSync(path.join(dumpDir, `advent_${tpl.id}.pdf`), res.rawBuffer);
      }
      for (const tpl of BABY_FIRST_YEAR_PDF_TEMPLATES) {
        const res = await api('/api/exports/pdf', {
          method: 'POST',
          token: ownerToken,
          body: {
            resourceType: 'experience',
            resourceId: babyId,
            templateId: tpl.id,
            previewMode: true,
            coverTitle: `Primul An al Sofiei`,
            coverSubtitle: `${tpl.name} · 12 Luni de Poveste`,
            pageSize: 'a4',
            orientation: 'portrait',
            fontChoice: tpl.defaultFont,
          },
        });
        fs.writeFileSync(path.join(dumpDir, `baby_${tpl.id}.pdf`), res.rawBuffer);
      }
      console.log(`Rendered 12 sample PDFs to ${dumpDir}`);
    }

    console.log('ALL PDF TEMPLATE LIBRARY & LIVE PREVIEW AUDIT ASSERTIONS PASSED.');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
