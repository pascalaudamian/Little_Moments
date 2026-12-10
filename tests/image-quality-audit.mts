import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import sharp from 'sharp';
import { IMAGE_PROCESSING_SETTINGS } from '../server/images.ts';
import { selectOptimalImageConfig } from '../src/lib/responsiveImage.ts';
import type { SignedImageVariantsMap } from '../src/types/calendar.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'storynora-img-audit-'));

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

function sha256(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function createGradientRgb(width: number, height: number): Buffer {
  const buf = Buffer.allocUnsafe(width * height * 3);
  for (let y = 0; y < height; y++) {
    const yf = Math.floor((y * 255) / height);
    for (let x = 0; x < width; x++) {
      const off = (y * width + x) * 3;
      const xf = Math.floor((x * 255) / width);
      buf[off] = xf;
      buf[off + 1] = yf;
      buf[off + 2] = (xf + yf) >> 1;
    }
  }
  return buf;
}

function toFile(buf: Buffer, name: string, type: string): File {
  return new File([new Uint8Array(buf)], name, { type });
}

function createBmpBuffer(width: number, height: number): Buffer {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelDataSize = rowSize * height;
  const fileSize = 54 + pixelDataSize;
  const buf = Buffer.alloc(fileSize);
  buf.write('BM', 0, 'ascii');
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(pixelDataSize, 34);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const off = 54 + y * rowSize + x * 3;
      buf[off] = (x * 7) % 255;
      buf[off + 1] = (y * 5) % 255;
      buf[off + 2] = ((x + y) * 3) % 255;
    }
  }
  return buf;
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
  ): Promise<{ status: number; headers: Headers; data: T; rawBuffer: Buffer }> {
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

  async function fetchSigned(urlPath: string): Promise<{ status: number; headers: Headers; buf: Buffer }> {
    const res = await fetch(`${baseUrl}${urlPath}`);
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, buf };
  }

  try {
    console.log('Image Quality Processing Settings:', JSON.stringify(IMAGE_PROCESSING_SETTINGS));

    // 1. Construct realistic test image fixtures
    const gradient3200 = createGradientRgb(3200, 2400);
    const highResJpeg = await sharp(gradient3200, {
      raw: { width: 3200, height: 2400, channels: 3 },
    })
      .withIccProfile('p3')
      .withExif({
        IFD0: { Make: 'StorynoraCam', Orientation: '1' },
        IFD2: { GPSLatitudeRef: 'N', GPSLatitude: '37/1 46/1 30/1' },
      })
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .toBuffer();

    const portraitRaw = createGradientRgb(2400, 1600);
    const portraitExifJpeg = await sharp(portraitRaw, {
      raw: { width: 2400, height: 1600, channels: 3 },
    })
      .withExif({
        IFD2: { GPSLongitudeRef: 'W', GPSLongitude: '122/1 25/1 10/1' },
      })
      .withMetadata({ orientation: 6 })
      .jpeg({ quality: 92 })
      .toBuffer();
    assert.equal((await sharp(portraitExifJpeg).metadata()).orientation, 6);

    const transparentPng = await sharp({
      create: {
        width: 1600,
        height: 1200,
        channels: 4,
        background: { r: 214, g: 52, b: 88, alpha: 0.45 },
      },
    })
      .png({ compressionLevel: 6 })
      .toBuffer();

    const smallJpeg = await sharp({
      create: { width: 500, height: 400, channels: 3, background: { r: 72, g: 132, b: 196 } },
    })
      .jpeg({ quality: 92 })
      .toBuffer();

    const tiffPhoto = await sharp({
      create: { width: 1800, height: 1200, channels: 3, background: { r: 205, g: 158, b: 92 } },
    })
      .tiff()
      .toBuffer();

    const bmpPhoto = createBmpBuffer(1200, 900);

    // 2. Setup admin & creator workspace
    const setupRes = await api('/api/auth/setup', {
      method: 'POST',
      body: {
        name: 'Audit Admin',
        email: 'audit-img-admin@example.com',
        password: 'StrongPassword123!',
      },
    });
    assert.equal(setupRes.status, 201);

    const signupRes = await api<{ token: string; user: { id: string } }>('/api/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Clara Family',
        email: 'clara-img-audit@example.com',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      },
    });
    assert.equal(signupRes.status, 201);
    const token = signupRes.data.token;

    // Create future-dated Advent Calendar so Day 1 can be unlocked (past date) and Day 24 locked (future date)
    const calRes = await api<{ calendar: { id: string } }>('/api/calendars', {
      method: 'POST',
      token,
      body: {
        calendar_title: 'Image Pipeline Audit Calendar',
        baby_name: 'Clara',
        calendar_year: 2025,
        start_date: '2025-12-01',
        end_date: '2025-12-24',
        timezone: 'UTC',
      },
    });
    assert.equal(calRes.status, 201);
    const calendarId = calRes.data.calendar.id;

    // Upload Day 1: 3200x2400 P3 + GPS EXIF JPEG
    const day1Form = new FormData();
    day1Form.append('photo', toFile(highResJpeg, 'highres-p3-gps.jpg', 'image/jpeg'));
    day1Form.append('photo_title', 'Full Res P3');
    day1Form.append('status', 'published');
    const day1Up = await api<{
      day: {
        id: string;
        image_width: number;
        image_height: number;
        photo_url: string;
        thumbnail_url: string;
        original_url: string;
        variants: SignedImageVariantsMap;
      };
    }>(`/api/admin/days/1/photo?calendarId=${encodeURIComponent(calendarId)}`, {
      method: 'POST',
      token,
      formData: day1Form,
    });
    assert.equal(day1Up.status, 201);
    const day1 = day1Up.data.day;
    assert.equal(day1.image_width, 3200);
    assert.equal(day1.image_height, 2400);
    assert.ok(day1.original_url && day1.photo_url && day1.thumbnail_url && day1.variants);

    // Verify original & primary full URLs serve EXACT byte-for-byte source JPEG
    const day1Full = await fetchSigned(day1.photo_url);
    const day1Orig = await fetchSigned(day1.original_url);
    assert.equal(day1Full.status, 200);
    assert.equal(day1Orig.status, 200);
    assert.equal(sha256(day1Full.buf), sha256(highResJpeg));
    assert.equal(sha256(day1Orig.buf), sha256(highResJpeg));
    assert.equal(day1Orig.buf.length, highResJpeg.length);

    // Verify separate derivatives: thumb_320 and desktop_1920
    assert.notEqual(day1.thumbnail_url, day1.original_url);
    const day1Thumb = await fetchSigned(day1.thumbnail_url);
    assert.equal(day1Thumb.status, 200);
    const thumbMeta = await sharp(day1Thumb.buf).metadata();
    assert.equal(thumbMeta.width, 320);
    assert.equal(thumbMeta.height, 240);
    assert.equal(thumbMeta.exif, undefined, 'GPS EXIF must be stripped from thumb derivative');

    const desktop1920 = day1.variants.desktop_1920!;
    assert.ok(desktop1920.avif_url && desktop1920.webp_url && desktop1920.fallback_url);
    const d1920Webp = await fetchSigned(desktop1920.webp_url!);
    const d1920Avif = await fetchSigned(desktop1920.avif_url!);
    const d1920Fallback = await fetchSigned(desktop1920.fallback_url);
    assert.equal(d1920Webp.status, 200);
    assert.equal(d1920Avif.status, 200);
    assert.equal(d1920Fallback.status, 200);

    const d1920WebpMeta = await sharp(d1920Webp.buf).metadata();
    const d1920JpgMeta = await sharp(d1920Fallback.buf).metadata();
    assert.equal(d1920WebpMeta.width, 1920);
    assert.equal(d1920WebpMeta.height, 1440);
    assert.equal(d1920JpgMeta.width, 1920);
    assert.equal(d1920JpgMeta.height, 1440);
    assert.equal(d1920WebpMeta.space, 'srgb');
    assert.equal(d1920WebpMeta.hasProfile, true);
    assert.equal(d1920WebpMeta.exif, undefined, 'GPS EXIF must be stripped from desktop_1920 WebP');
    assert.equal(d1920JpgMeta.exif, undefined, 'GPS EXIF must be stripped from desktop_1920 JPEG');

    console.log(
      `[Day 1 3200x2400 P3+GPS] original=${highResJpeg.length}B | desktop_1920(avif=${d1920Avif.buf.length}B, webp=${d1920Webp.buf.length}B, jpeg=${d1920Fallback.buf.length}B) | thumb_320=${day1Thumb.buf.length}B`
    );

    // Upload Day 2: EXIF Orientation 6 portrait image (raw 2400x1600 -> upright 1600x2400)
    const day2Form = new FormData();
    day2Form.append('photo', toFile(portraitExifJpeg, 'portrait-rot6.jpg', 'image/jpeg'));
    day2Form.append('photo_title', 'Portrait Upright');
    day2Form.append('status', 'published');
    const day2Up = await api<{
      day: {
        image_width: number;
        image_height: number;
        original_url: string;
        variants: SignedImageVariantsMap;
      };
    }>(`/api/admin/days/2/photo?calendarId=${encodeURIComponent(calendarId)}`, {
      method: 'POST',
      token,
      formData: day2Form,
    });
    assert.equal(day2Up.status, 201);
    assert.equal(day2Up.data.day.image_width, 1600, 'Expected EXIF Orientation 6 auto-oriented width=1600');
    assert.equal(day2Up.data.day.image_height, 2400, 'Expected EXIF Orientation 6 auto-oriented height=2400');

    const day2MobileWebp = await fetchSigned(day2Up.data.day.variants.mobile_1080!.webp_url!);
    assert.equal(day2MobileWebp.status, 200);
    const day2MobileMeta = await sharp(day2MobileWebp.buf).metadata();
    assert.equal(day2MobileMeta.width, 1080);
    assert.equal(day2MobileMeta.height, 1620);
    assert.equal(day2MobileMeta.exif, undefined);
    const day2Orig = await fetchSigned(day2Up.data.day.original_url);
    assert.equal(sha256(day2Orig.buf), sha256(portraitExifJpeg));

    // Verify tamper & lock protection on Day media
    assert.equal((await fetchSigned(`${day1.original_url}tampered`)).status, 403);
    assert.equal((await fetchSigned(`${desktop1920.webp_url!}tampered`)).status, 403);

    // Test future locked day privacy (2099 calendar)
    const lockedCalRes = await api<{ calendar: { id: string } }>('/api/calendars', {
      method: 'POST',
      token,
      body: {
        calendar_title: 'Locked Future Calendar',
        calendar_year: 2099,
        start_date: '2099-12-01',
        end_date: '2099-12-24',
        timezone: 'UTC',
      },
    });
    assert.equal(lockedCalRes.status, 201);
    const lockedForm = new FormData();
    lockedForm.append('photo', toFile(smallJpeg, 'locked.jpg', 'image/jpeg'));
    lockedForm.append('status', 'scheduled');
    const lockedDayUp = await api<{ day: { id: string; original_url: string } }>(
      `/api/admin/days/1/photo?calendarId=${encodeURIComponent(lockedCalRes.data.calendar.id)}`,
      { method: 'POST', token, formData: lockedForm }
    );
    assert.equal(lockedDayUp.status, 201);
    const { signMediaUrl } = await import('../server/security.ts');
    const lockedPublicUrl = signMediaUrl(
      lockedDayUp.data.day.id,
      'original',
      // Force public scope signature check using repository record path
      (await (await import('../server/store.ts')).repository.getAdminDayById(lockedDayUp.data.day.id))!.original_path!,
      'public'
    );
    assert.equal((await fetchSigned(lockedPublicUrl)).status, 403, 'Locked calendar day /original must return 403 for public scope');

    // 3. Flow B: Memory Wall entry with transparent RGBA PNG
    const mwRes = await api<{ memoryWall: { id: string } }>('/api/memory-walls', {
      method: 'POST',
      token,
      body: { title: 'Audit Alpha Wall', layout_style: 'masonry' },
    });
    assert.equal(mwRes.status, 201);
    const wallId = mwRes.data.memoryWall.id;

    const mwForm = new FormData();
    mwForm.append('title', 'Alpha Transparency Test');
    mwForm.append('photo', toFile(transparentPng, 'alpha-overlay.png', 'image/png'));
    const mwEntryUp = await api<{
      entry: {
        id: string;
        photo_url: string;
        original_url: string;
        image_width: number;
        image_height: number;
        variants: SignedImageVariantsMap;
      };
    }>(`/api/memory-walls/${wallId}/entries`, {
      method: 'POST',
      token,
      formData: mwForm,
    });
    assert.equal(mwEntryUp.status, 201);
    const mwEntry = mwEntryUp.data.entry;
    assert.equal(mwEntry.image_width, 1600);
    assert.equal(mwEntry.image_height, 1200);

    const mwOrig = await fetchSigned(mwEntry.original_url);
    assert.equal(mwOrig.status, 200);
    assert.equal(sha256(mwOrig.buf), sha256(transparentPng));

    const mwFallback = await fetchSigned(mwEntry.variants.mobile_1080!.fallback_url);
    assert.equal(mwFallback.status, 200);
    assert.equal(mwFallback.headers.get('content-type'), 'image/png', 'Transparent PNG fallback must preserve PNG format');
    const mwFbStats = await sharp(mwFallback.buf).stats();
    const mwFbMeta = await sharp(mwFallback.buf).metadata();
    assert.equal(mwFbMeta.channels, 4);
    assert.ok(mwFbStats.channels[3].min < 200, 'Alpha transparency channel must be preserved');
    assert.ok((mwEntry.variants.desktop_1920?.width || 0) <= 1600, 'Must never upscale 1600px PNG');
    assert.equal((await fetchSigned(`${mwEntry.variants.mobile_1080!.fallback_url}bad`)).status, 403);

    console.log(
      `[Memory Wall 1600x1200 RGBA PNG] original=${transparentPng.length}B | mobile_1080 PNG fallback=${mwFallback.buf.length}B (channels=${mwFbMeta.channels})`
    );

    // 4. Flow C: Media Asset Upload (/api/media/upload) - small photo no-upscale + TIFF preservation
    const expRes = await api<{ experience: { id: string } }>('/api/experiences', {
      method: 'POST',
      token,
      body: { experience_type: 'wedding', title: 'Media Audit Wedding', access_mode: 'invite' },
    });
    assert.equal(expRes.status, 201);
    const expId = expRes.data.experience.id;

    const smallForm = new FormData();
    smallForm.append('file', toFile(smallJpeg, 'small-500x400.jpg', 'image/jpeg'));
    smallForm.append('resourceType', 'experience');
    smallForm.append('resourceId', expId);
    smallForm.append('expectedKind', 'image');
    const smallUp = await api<{
      asset: {
        signed_url: string;
        original_url: string;
        image_width: number;
        image_height: number;
        variants: SignedImageVariantsMap;
      };
    }>('/api/media/upload', { method: 'POST', token, formData: smallForm });
    assert.equal(smallUp.status, 201);
    assert.equal(smallUp.data.asset.image_width, 500);
    assert.equal(smallUp.data.asset.image_height, 400);
    for (const [tierKey, v] of Object.entries(smallUp.data.asset.variants)) {
      assert.ok(v && v.width <= 500 && (v.height ?? 0) <= 400, `Tier ${tierKey} must not upscale 500x400 image`);
    }
    assert.equal(smallUp.data.asset.variants.desktop_1920, undefined, '500x400 image must stop at small_640 ceiling without unnecessary desktop_1920 tier');
    const smallCeilingFallback = await fetchSigned(smallUp.data.asset.variants.small_640!.fallback_url);
    assert.equal(smallCeilingFallback.status, 200);
    const smallCeilingMeta = await sharp(smallCeilingFallback.buf).metadata();
    assert.equal(smallCeilingMeta.width, 500);
    assert.equal(smallCeilingMeta.height, 400);

    // Upload 1800x1200 TIFF asset
    const tiffForm = new FormData();
    tiffForm.append('file', toFile(tiffPhoto, 'archive-scan.tiff', 'image/tiff'));
    tiffForm.append('resourceType', 'experience');
    tiffForm.append('resourceId', expId);
    tiffForm.append('expectedKind', 'image');
    const tiffUp = await api<{
      asset: {
        signed_url: string;
        original_url: string;
        image_width: number;
        image_height: number;
      };
    }>('/api/media/upload', { method: 'POST', token, formData: tiffForm });
    assert.equal(tiffUp.status, 201);
    const tiffOrig = await fetchSigned(tiffUp.data.asset.original_url);
    const tiffBrowser = await fetchSigned(tiffUp.data.asset.signed_url);
    assert.equal(tiffOrig.status, 200);
    assert.equal(tiffBrowser.status, 200);
    assert.equal(tiffOrig.headers.get('content-type'), 'image/tiff');
    assert.equal(sha256(tiffOrig.buf), sha256(tiffPhoto), 'Raw TIFF original must be untouched byte-for-byte');
    const tiffBrowserMeta = await sharp(tiffBrowser.buf).metadata();
    assert.equal(tiffBrowserMeta.format, 'jpeg', 'Browser primary view for TIFF must be compatible full-res JPEG');
    assert.equal(tiffBrowserMeta.width, 1800);
    assert.equal(tiffBrowserMeta.height, 1200);

    console.log(
      `[Media Asset 1800x1200 TIFF] raw_tiff=${tiffOrig.buf.length}B | unresized_browser_jpeg=${tiffBrowser.buf.length}B (${tiffBrowserMeta.width}x${tiffBrowserMeta.height})`
    );

    // 5. Flow D: Wedding QR guest sharing with BMP + highResJpeg
    const sharePatch = await api(`/api/experiences/${expId}/wedding-share`, {
      method: 'PATCH',
      token,
      body: {
        enabled: true,
        require_approval: true,
        allowed_formats: ['jpeg', 'png', 'webp', 'bmp'],
        max_uploads_per_guest: 5,
      },
    });
    assert.equal(sharePatch.status, 200);
    const tokRes = await api<{ rawToken: string }>(`/api/experiences/${expId}/wedding-share/token`, {
      method: 'POST',
      token,
    });
    assert.equal(tokRes.status, 200);
    const shareToken = tokRes.data.rawToken;

    const guestForm = new FormData();
    guestForm.append('guestName', 'Uncle Victor');
    guestForm.append('message', 'Uncompressed memories!');
    guestForm.append('consentAccepted', 'true');
    guestForm.append('photos', toFile(highResJpeg, 'canon-shot.jpg', 'image/jpeg'));
    guestForm.append('photos', toFile(bmpPhoto, 'retro-frame.bmp', 'image/bmp'));

    const guestSub = await api<{
      contributionId: string;
      uploadedPhotoCount: number;
    }>(`/api/public/wedding-share/${encodeURIComponent(shareToken)}/contributions`, {
      method: 'POST',
      formData: guestForm,
    });
    assert.equal(guestSub.status, 201, `Guest upload error: ${JSON.stringify(guestSub.data)}`);
    assert.equal(guestSub.data.uploadedPhotoCount, 2);

    // Fetch owner-signed guestbook list
    const listRes = await api<{
      contributions: Array<{
        id: string;
        photos: Array<{
          sort_order: number;
          mime_type: string;
          signed_url: string;
          original_url: string;
          image_variants: SignedImageVariantsMap;
        }>;
      }>;
    }>(`/api/experiences/${expId}/wedding-guest/contributions`, { token });
    assert.equal(listRes.status, 200);
    const contrib = listRes.data.contributions.find((c) => c.id === guestSub.data.contributionId)!;
    assert.ok(contrib && contrib.photos.length === 2);
    const guestJpg = contrib.photos.find((p) => p.sort_order === 0)!;
    const guestBmp = contrib.photos.find((p) => p.sort_order === 1)!;

    assert.equal(sha256((await fetchSigned(guestJpg.original_url)).buf), sha256(highResJpeg));
    assert.equal(sha256((await fetchSigned(guestJpg.signed_url)).buf), sha256(highResJpeg));
    assert.equal(sha256((await fetchSigned(guestBmp.original_url)).buf), sha256(bmpPhoto));

    const guestBmpBrowser = await fetchSigned(guestBmp.signed_url);
    assert.equal(guestBmpBrowser.status, 200);
    const guestBmpMeta = await sharp(guestBmpBrowser.buf).metadata();
    assert.equal(guestBmpMeta.width, 1200);
    assert.equal(guestBmpMeta.height, 900);

    // Unapproved guest photo cannot be fetched on public scope
    const publicUnapproved = guestJpg.original_url.replace('scope=admin', 'scope=public');
    assert.equal((await fetchSigned(publicUnapproved)).status, 403);

    // 6. Frontend selectOptimalImageConfig audit (mobile Retina, tablet, desktop, slow 3G, fullscreen)
    const sampleVariants: SignedImageVariantsMap = {
      thumb_320: { width: 320, height: 240, avif_url: '/t.avif', webp_url: '/t.webp', fallback_url: '/t.jpg' },
      small_640: { width: 640, height: 480, avif_url: '/s.avif', webp_url: '/s.webp', fallback_url: '/s.jpg' },
      mobile_1080: { width: 1080, height: 810, avif_url: '/m.avif', webp_url: '/m.webp', fallback_url: '/m.jpg' },
      tablet_1440: { width: 1440, height: 1080, avif_url: '/tb.avif', webp_url: '/tb.webp', fallback_url: '/tb.jpg' },
      desktop_1920: { width: 1920, height: 1440, avif_url: '/d.avif', webp_url: '/d.webp', fallback_url: '/d.jpg' },
    };

    const mobileGrid = selectOptimalImageConfig({
      variants: sampleVariants,
      photoUrl: '/full.jpg',
      thumbnailUrl: '/t.jpg',
      imageWidth: 3200,
      imageHeight: 2400,
      context: 'grid',
      metrics: { width: 390, height: 844, dpr: 3 },
    });
    assert.equal(mobileGrid.selectedTier, 'mobile_1080', 'Retina mobile grid must pick high-DPI mobile_1080 instead of low-res thumb');

    const mobileFullscreen = selectOptimalImageConfig({
      variants: sampleVariants,
      photoUrl: '/full.jpg',
      thumbnailUrl: '/t.jpg',
      imageWidth: 3200,
      imageHeight: 2400,
      context: 'fullscreen',
      metrics: { width: 390, height: 844, dpr: 3 },
    });
    assert.equal(mobileFullscreen.useDirectPrimary, true);
    assert.equal(mobileFullscreen.primarySrc, '/full.jpg', 'Mobile fullscreen must load full-resolution source when > 1920px');

    const desktopFullscreen = selectOptimalImageConfig({
      variants: sampleVariants,
      photoUrl: '/full.jpg',
      thumbnailUrl: '/t.jpg',
      imageWidth: 3200,
      imageHeight: 2400,
      context: 'fullscreen',
      metrics: { width: 1440, height: 900, dpr: 2 },
    });
    assert.equal(desktopFullscreen.useDirectPrimary, true);
    assert.equal(desktopFullscreen.primarySrc, '/full.jpg');

    const bounded1600Fullscreen = selectOptimalImageConfig({
      variants: {
        ...sampleVariants,
        desktop_1920: { width: 1600, height: 1200, avif_url: '/1600.avif', webp_url: '/1600.webp', fallback_url: '/1600.jpg' },
      },
      photoUrl: '/full-1600.jpg',
      thumbnailUrl: '/t.jpg',
      imageWidth: 1600,
      imageHeight: 1200,
      context: 'fullscreen',
      metrics: { width: 1440, height: 900, dpr: 2 },
    });
    assert.equal(bounded1600Fullscreen.useDirectPrimary, false);
    assert.equal(bounded1600Fullscreen.selectedTier, 'desktop_1920', 'When full resolution <= 1920px matches variant width, deliver lossless-res AVIF/WebP tier');

    const legacyModal = selectOptimalImageConfig({
      variants: null,
      photoUrl: '/legacy-full.jpg',
      thumbnailUrl: '/legacy-thumb.jpg',
      context: 'modal',
      metrics: { width: 390, height: 844, dpr: 2 },
    });
    assert.equal(legacyModal.primarySrc, '/legacy-full.jpg', 'Legacy modal must never load thumbnail when photoUrl exists');

    console.log('ALL IMAGE QUALITY & HIGH-RES AUDIT CHECKS PASSED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Image quality audit failed:', err);
  process.exit(1);
});
