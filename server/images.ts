import { createRequire } from 'module';
import sharp from 'sharp';
import type { ImageVariantTier } from '../src/types/calendar.ts';
import { sha256Hex } from './security.ts';

const require = createRequire(import.meta.url);
const decodeHeic = require('heic-decode') as (input: {
  buffer: Uint8Array | Buffer;
}) => Promise<{ width: number; height: number; data: Uint8Array | Buffer }>;
const bmpJs = require('bmp-js') as {
  decode: (buf: Buffer) => {
    width: number;
    height: number;
    bitPP: number;
    data: Buffer;
  };
};

export const MAX_IMAGE_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

export const SUPPORTED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
  'image/gif',
  'image/bmp',
  'image/tiff',
] as const;

export const ALLOWED_UPLOAD_MIME_SET = new Set<string>([
  ...SUPPORTED_IMAGE_MIME_TYPES,
  'image/jpg',
  'image/x-ms-bmp',
  'image/heic-sequence',
  'image/heif-sequence',
  'image/tif',
]);

export const ALLOWED_UPLOAD_EXTENSIONS = new Set<string>([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.heic',
  '.heif',
  '.gif',
  '.bmp',
  '.tif',
  '.tiff',
]);

export type DetectedImageFormat =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'avif'
  | 'heic'
  | 'gif'
  | 'bmp'
  | 'tiff';

export interface GeneratedVariantAsset {
  tier: ImageVariantTier;
  width: number;
  height: number;
  avif?: Buffer;
  webp?: Buffer;
  fallback: Buffer;
  fallbackMime: string;
  fallbackExt: string;
}

export interface ProcessedUploadResult {
  fileHash: string;
  detectedFormat: DetectedImageFormat;
  originalBuffer: Buffer;
  originalMime: string;
  originalExt: string;
  isBrowserDisplayable: boolean;
  fullResBrowserBuffer: Buffer | null;
  fullResBrowserMime: string | null;
  fullResBrowserExt: string | null;
  width: number;
  height: number;
  isAnimated: boolean;
  hasAlpha: boolean;
  variants: GeneratedVariantAsset[];
}

export const IMAGE_PROCESSING_SETTINGS = {
  avif: { quality: 74, effort: 4 },
  webp: { quality: 88, smartSubsample: true },
  jpeg: { quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' as const },
  fullResFallbackJpeg: { quality: 94, mozjpeg: true, chromaSubsampling: '4:4:4' as const },
  png: { compressionLevel: 6, adaptiveFiltering: true },
  animatedWebp: { quality: 88 },
} as const;

const TIER_SPECS: Array<{
  tier: ImageVariantTier;
  maxWidth: number;
  maxHeight: number;
}> = [
  { tier: 'thumb_320', maxWidth: 320, maxHeight: 580 },
  { tier: 'small_640', maxWidth: 640, maxHeight: 1160 },
  { tier: 'mobile_1080', maxWidth: 1080, maxHeight: 1920 },
  { tier: 'tablet_1440', maxWidth: 1440, maxHeight: 2400 },
  { tier: 'desktop_1920', maxWidth: 1920, maxHeight: 3200 },
];

export function isBrowserRenderableImageFormat(format: DetectedImageFormat): boolean {
  return (
    format === 'jpeg' ||
    format === 'png' ||
    format === 'webp' ||
    format === 'avif' ||
    format === 'gif'
  );
}

export function detectImageMagicFormat(buf: Buffer): DetectedImageFormat | null {
  if (!buf || buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'png';
  }
  // GIF: GIF87a or GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return 'gif';
  }
  // BMP: BM
  if (buf[0] === 0x42 && buf[1] === 0x4d) {
    return 'bmp';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  // TIFF: II*\0 (little-endian) or MM\0* (big-endian)
  if (
    (buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
    (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)
  ) {
    return 'tiff';
  }
  // ISO BMFF (AVIF / HEIC / HEIF): ....ftyp<brand>
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand === 'avif' || brand === 'avis') return 'avif';
    if (
      brand === 'heic' ||
      brand === 'heix' ||
      brand === 'hevc' ||
      brand === 'hevx' ||
      brand === 'mif1' ||
      brand === 'msf1'
    ) {
      return 'heic';
    }
  }
  return null;
}

export function getMimeForFormat(format: DetectedImageFormat): { mime: string; ext: string } {
  switch (format) {
    case 'jpeg':
      return { mime: 'image/jpeg', ext: 'jpg' };
    case 'png':
      return { mime: 'image/png', ext: 'png' };
    case 'webp':
      return { mime: 'image/webp', ext: 'webp' };
    case 'avif':
      return { mime: 'image/avif', ext: 'avif' };
    case 'heic':
      return { mime: 'image/heic', ext: 'heic' };
    case 'gif':
      return { mime: 'image/gif', ext: 'gif' };
    case 'bmp':
      return { mime: 'image/bmp', ext: 'bmp' };
    case 'tiff':
      return { mime: 'image/tiff', ext: 'tiff' };
  }
}

export function getContentTypeFromPath(storagePath: string): string {
  const lower = storagePath.toLowerCase();
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  if (lower.endsWith('.tiff') || lower.endsWith('.tif')) return 'image/tiff';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  return 'image/jpeg';
}

function decodeBmpToRgba(rawBuffer: Buffer): { width: number; height: number; rgba: Buffer } {
  const decoded = bmpJs.decode(rawBuffer);
  if (!decoded || !decoded.width || !decoded.height || !decoded.data) {
    throw new Error('Could not decode BMP photograph.');
  }
  const pixelBytes = decoded.width * decoded.height * 4;
  const rgba = Buffer.allocUnsafe(pixelBytes);

  let hasRealAlpha = false;
  if (decoded.bitPP === 32) {
    for (let i = 0; i < pixelBytes; i += 4) {
      if (decoded.data[i] !== 0) {
        hasRealAlpha = true;
        break;
      }
    }
  }

  for (let i = 0; i < pixelBytes; i += 4) {
    rgba[i] = decoded.data[i + 3]; // R
    rgba[i + 1] = decoded.data[i + 2]; // G
    rgba[i + 2] = decoded.data[i + 1]; // B
    rgba[i + 3] = hasRealAlpha ? decoded.data[i] : 255; // A
  }
  return { width: decoded.width, height: decoded.height, rgba };
}

async function detectRealAlpha(pngBuffer: Buffer, channels: number): Promise<boolean> {
  if (channels !== 4) return false;
  const stats = await sharp(pngBuffer).stats();
  return stats.channels.length === 4 && stats.channels[3].min < 255;
}

async function decodeStillMaster(
  rawBuffer: Buffer,
  detectedFormat: DetectedImageFormat
): Promise<{
  masterBuffer: Buffer;
  width: number;
  height: number;
  hasAlpha: boolean;
}> {
  if (detectedFormat === 'bmp') {
    const { width, height, rgba } = decodeBmpToRgba(rawBuffer);
    const { data, info } = await sharp(rgba, {
      raw: { width, height, channels: 4 },
    })
      .toColorspace('srgb')
      .withIccProfile('srgb')
      .png({ compressionLevel: 2 })
      .toBuffer({ resolveWithObject: true });
    const hasAlpha = await detectRealAlpha(data, info.channels);
    return {
      masterBuffer: data,
      width: info.width,
      height: info.height,
      hasAlpha,
    };
  }

  if (detectedFormat === 'heic') {
    try {
      // Orient once via .rotate(), convert any embedded ICC (e.g. Display P3) to sRGB,
      // and avoid copying sensitive EXIF tags (e.g. GPS coordinates) into derivatives.
      const { data, info } = await sharp(rawBuffer, { limitInputPixels: false })
        .rotate()
        .toColorspace('srgb')
        .withIccProfile('srgb')
        .png({ compressionLevel: 2 })
        .toBuffer({ resolveWithObject: true });
      const hasAlpha = await detectRealAlpha(data, info.channels);
      return {
        masterBuffer: data,
        width: info.width,
        height: info.height,
        hasAlpha,
      };
    } catch {
      const decoded = await decodeHeic({ buffer: rawBuffer });
      const rgba = Buffer.from(decoded.data);
      const { data, info } = await sharp(rgba, {
        raw: { width: decoded.width, height: decoded.height, channels: 4 },
      })
        .toColorspace('srgb')
        .withIccProfile('srgb')
        .png({ compressionLevel: 2 })
        .toBuffer({ resolveWithObject: true });
      const hasAlpha = await detectRealAlpha(data, info.channels);
      return {
        masterBuffer: data,
        width: info.width,
        height: info.height,
        hasAlpha,
      };
    }
  }

  // Standard Sharp formats: JPEG, PNG, WEBP, AVIF, TIFF, still GIF
  // Orient once via .rotate() so width/height reflect true display orientation,
  // convert embedded ICC profiles (e.g. Display P3 / AdobeRGB) cleanly to sRGB,
  // and strip sensitive EXIF metadata (e.g. GPS coordinates) from derived assets.
  const { data, info } = await sharp(rawBuffer, { limitInputPixels: false })
    .rotate()
    .toColorspace('srgb')
    .withIccProfile('srgb')
    .png({ compressionLevel: 2 })
    .toBuffer({ resolveWithObject: true });

  const hasAlpha = await detectRealAlpha(data, info.channels);

  return {
    masterBuffer: data,
    width: info.width,
    height: info.height,
    hasAlpha,
  };
}

export async function decodeImageToSharpMaster(rawBuffer: Buffer): Promise<Buffer> {
  if (!rawBuffer || rawBuffer.length === 0) {
    throw new Error('Uploaded image file is empty.');
  }
  if (rawBuffer.length > MAX_IMAGE_FILE_SIZE_BYTES) {
    throw new Error('File size exceeds the 20 MB maximum upload limit.');
  }
  const detectedFormat = detectImageMagicFormat(rawBuffer);
  if (!detectedFormat) {
    throw new Error(
      'Unsupported or corrupted image file. Supported formats: JPG, PNG, WEBP, HEIC, HEIF, AVIF, GIF, BMP, TIFF.'
    );
  }
  const { masterBuffer } = await decodeStillMaster(rawBuffer, detectedFormat);
  return masterBuffer;
}

function selectTiersToGenerate(sourceWidth: number, sourceHeight: number) {
  const selected: typeof TIER_SPECS = [];
  for (const spec of TIER_SPECS) {
    const exceedsTier = sourceWidth > spec.maxWidth || sourceHeight > spec.maxHeight;
    if (selected.length === 0 || exceedsTier) {
      selected.push(spec);
    } else {
      // Include one natural-resolution ceiling tier cleanly without generating duplicate oversized tiers
      selected.push(spec);
      break;
    }
  }
  return selected;
}

export async function processUploadedImage(rawBuffer: Buffer): Promise<ProcessedUploadResult> {
  if (!rawBuffer || rawBuffer.length === 0) {
    throw new Error('Uploaded image file is empty.');
  }
  if (rawBuffer.length > MAX_IMAGE_FILE_SIZE_BYTES) {
    throw new Error('File size exceeds the 20 MB maximum upload limit.');
  }

  const detectedFormat = detectImageMagicFormat(rawBuffer);
  if (!detectedFormat) {
    throw new Error(
      'Unsupported or corrupted image file. Supported formats: JPG, PNG, WEBP, HEIC, HEIF, AVIF, GIF, BMP, TIFF.'
    );
  }

  const fileHash = sha256Hex(rawBuffer);
  const { mime: originalMime, ext: originalExt } = getMimeForFormat(detectedFormat);
  const isBrowserDisplayable = isBrowserRenderableImageFormat(detectedFormat);

  // Check for animated GIF / animated WebP
  if (detectedFormat === 'gif' || detectedFormat === 'webp') {
    const meta = await sharp(rawBuffer, { animated: true, limitInputPixels: false }).metadata();
    const pages = meta.pages || 1;
    if (pages > 1) {
      const width = meta.width || 800;
      const height = meta.pageHeight || meta.height || 800;
      const tiers = selectTiersToGenerate(width, height);

      const variants: GeneratedVariantAsset[] = await Promise.all(
        tiers.map(async (spec) => {
          const resizedWebp = await sharp(rawBuffer, { animated: true, limitInputPixels: false })
            .resize({
              width: spec.maxWidth,
              height: spec.maxHeight,
              fit: 'inside',
              withoutEnlargement: true,
            })
            .webp(IMAGE_PROCESSING_SETTINGS.animatedWebp)
            .toBuffer({ resolveWithObject: true });

          const resizedGif = await sharp(rawBuffer, { animated: true, limitInputPixels: false })
            .resize({
              width: spec.maxWidth,
              height: spec.maxHeight,
              fit: 'inside',
              withoutEnlargement: true,
            })
            .gif({ effort: 5 })
            .toBuffer({ resolveWithObject: true });

          return {
            tier: spec.tier,
            width: resizedWebp.info.width,
            height: resizedWebp.info.pageHeight || resizedWebp.info.height,
            webp: resizedWebp.data,
            fallback: resizedGif.data,
            fallbackMime: 'image/gif',
            fallbackExt: 'gif',
          };
        })
      );

      return {
        fileHash,
        detectedFormat,
        originalBuffer: rawBuffer,
        originalMime,
        originalExt,
        isBrowserDisplayable: true,
        fullResBrowserBuffer: null,
        fullResBrowserMime: null,
        fullResBrowserExt: null,
        width,
        height,
        isAnimated: true,
        hasAlpha: Boolean(meta.hasAlpha),
        variants,
      };
    }
  }

  // Still image pipeline (JPEG, PNG, WEBP, AVIF, HEIC/HEIF, BMP, TIFF, still GIF)
  const { masterBuffer, width, height, hasAlpha } = await decodeStillMaster(
    rawBuffer,
    detectedFormat
  );
  const tiers = selectTiersToGenerate(width, height);

  const variants: GeneratedVariantAsset[] = await Promise.all(
    tiers.map(async (spec) => {
      const base = sharp(masterBuffer).resize({
        width: spec.maxWidth,
        height: spec.maxHeight,
        fit: 'inside',
        withoutEnlargement: true,
      });

      const [avifRes, webpRes, fallbackRes] = await Promise.all([
        base
          .clone()
          .keepIccProfile()
          .avif(IMAGE_PROCESSING_SETTINGS.avif)
          .toBuffer({ resolveWithObject: true }),
        base
          .clone()
          .keepIccProfile()
          .webp(IMAGE_PROCESSING_SETTINGS.webp)
          .toBuffer({ resolveWithObject: true }),
        hasAlpha
          ? base
              .clone()
              .keepIccProfile()
              .png(IMAGE_PROCESSING_SETTINGS.png)
              .toBuffer({ resolveWithObject: true })
          : base
              .clone()
              .keepIccProfile()
              .jpeg(IMAGE_PROCESSING_SETTINGS.jpeg)
              .toBuffer({ resolveWithObject: true }),
      ]);

      return {
        tier: spec.tier,
        width: fallbackRes.info.width,
        height: fallbackRes.info.height,
        avif: avifRes.data,
        webp: webpRes.data,
        fallback: fallbackRes.data,
        fallbackMime: hasAlpha ? 'image/png' : 'image/jpeg',
        fallbackExt: hasAlpha ? 'png' : 'jpg',
      };
    })
  );

  // When the original upload is not universally browser-displayable (e.g. HEIC, TIFF, BMP),
  // keep rawBuffer untouched at original_path AND generate an unresized full-resolution
  // browser-safe master so fullscreen/PDF views never lose original pixel dimensions.
  let fullResBrowserBuffer: Buffer | null = null;
  let fullResBrowserMime: string | null = null;
  let fullResBrowserExt: string | null = null;
  if (!isBrowserDisplayable) {
    if (hasAlpha) {
      fullResBrowserBuffer = await sharp(masterBuffer)
        .keepIccProfile()
        .png(IMAGE_PROCESSING_SETTINGS.png)
        .toBuffer();
      fullResBrowserMime = 'image/png';
      fullResBrowserExt = 'png';
    } else {
      fullResBrowserBuffer = await sharp(masterBuffer)
        .keepIccProfile()
        .jpeg(IMAGE_PROCESSING_SETTINGS.fullResFallbackJpeg)
        .toBuffer();
      fullResBrowserMime = 'image/jpeg';
      fullResBrowserExt = 'jpg';
    }
  }

  return {
    fileHash,
    detectedFormat,
    originalBuffer: rawBuffer,
    originalMime,
    originalExt,
    isBrowserDisplayable,
    fullResBrowserBuffer,
    fullResBrowserMime,
    fullResBrowserExt,
    width,
    height,
    isAnimated: false,
    hasAlpha,
    variants,
  };
}
