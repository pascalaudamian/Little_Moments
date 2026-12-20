import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import sharp from 'sharp';
import type { BrandLogoId, PdfBookExportOptions, PdfCoverCropConfig } from '../src/types/calendar.ts';
import {
  getPdfTemplate,
  type PdfBookTemplateDefinition,
  type PdfMotifStyle,
} from '../src/lib/pdfTemplates.ts';
import { detectImageMagicFormat, decodeImageToSharpMaster } from './images.ts';
import {
  drawBlossom,
  drawCornerMounts,
  drawCoverArtwork,
  drawCrescentMoon,
  drawFivePointStar,
  drawFourPointSparkle,
  drawGoldenMemoryThreadPdf,
  drawInteriorPageChrome,
  drawPineTree,
  drawSnowflake,
  drawStorynoraBrandCoverSeal,
  hexToRgb,
  mixRgb,
  type PdfResolvedPalette,
} from './pdfArtwork.ts';

export interface PdfBookPageEntry {
  sourceKey?: string;
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  dateLabel?: string;
  caption?: string;
  body?: string;
  imageBuffer?: Buffer | null;
}

export interface PdfAdventOverviewItem {
  dayNumber: number;
  date: string;
  title: string;
  unlocked: boolean;
  hasPhoto: boolean;
}

export interface PdfBabyChapterSection {
  id: string;
  index: number;
  title: string;
  subtitle?: string;
  description?: string;
  milestoneDate?: string | null;
  measurements?: {
    weight?: string;
    height?: string;
    firsts?: string;
    favorite_moment?: string;
  };
  entries: PdfBookPageEntry[];
}

export function resolveFontFile(filename: string): string | null {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.join(here, 'fonts', filename),
    path.resolve(process.cwd(), 'server', 'fonts', filename),
    path.join('/usr/share/fonts/truetype/dejavu', filename),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function sanitizePdfText(text: string): string {
  // Normalize smart punctuation and strip ASCII control chars, variation selectors & non-BMP emojis while preserving UTF-8 diacritics (ăâîșțĂÂÎȘȚ, etc.)
  return (text || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F\u200B-\u200D\uFE00-\uFE0F]/g, ' ')
    .replace(/[\uD800-\uDFFF]/g, '')
    .trim();
}

function wrapLinesByWidth(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Handle extremely long unbroken strings gracefully
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function fitSingleLineText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string {
  const clean = sanitizePdfText(text);
  if (!clean) return '';
  if (font.widthOfTextAtSize(clean, fontSize) <= maxWidth) return clean;
  let truncated = clean;
  while (truncated.length > 1 && font.widthOfTextAtSize(`${truncated}...`, fontSize) > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated.trim()}...`;
}

function getPageDimensions(
  pageSize: PdfBookExportOptions['pageSize'],
  orientation: PdfBookExportOptions['orientation']
): [number, number] {
  let w = 595.28; // A4 portrait
  let h = 841.89;
  if (pageSize === 'letter') {
    w = 612;
    h = 792;
  } else if (pageSize === 'square') {
    w = 576; // 8x8 inches
    h = 576;
  }
  if (orientation === 'landscape' && w < h) {
    return [h, w];
  }
  return [w, h];
}

function resolvePalette(
  template: PdfBookTemplateDefinition,
  options: PdfBookExportOptions
): PdfResolvedPalette {
  const isCustomClassic = template.id === 'classic-heirloom';
  const paper = isCustomClassic
    ? hexToRgb(options.backgroundColor, hexToRgb(template.palette.paper, rgb(0.98, 0.97, 0.95)))
    : hexToRgb(options.backgroundColor || template.palette.paper, hexToRgb(template.palette.paper, rgb(0.98, 0.97, 0.95)));
  const ink = isCustomClassic
    ? hexToRgb(options.textColor, hexToRgb(template.palette.ink, rgb(0.2, 0.16, 0.14)))
    : hexToRgb(options.textColor || template.palette.ink, hexToRgb(template.palette.ink, rgb(0.2, 0.16, 0.14)));
  const primaryAccent = isCustomClassic
    ? hexToRgb(options.accentColor, hexToRgb(template.palette.primaryAccent, rgb(0.56, 0.07, 0.22)))
    : hexToRgb(options.accentColor || template.palette.primaryAccent, hexToRgb(template.palette.primaryAccent, rgb(0.56, 0.07, 0.22)));

  const secondaryAccent = hexToRgb(template.palette.secondaryAccent, primaryAccent);
  const highlightAccent = hexToRgb(template.palette.highlightAccent, primaryAccent);
  const secondaryTint = hexToRgb(template.palette.secondaryTint, mixRgb(paper, secondaryAccent, 0.08));
  const coverSurface = isCustomClassic ? paper : hexToRgb(template.palette.coverSurface, paper);
  const mutedInk = mixRgb(ink, paper, 0.34);

  return {
    paper,
    secondaryTint,
    coverSurface,
    ink,
    mutedInk,
    primaryAccent,
    secondaryAccent,
    highlightAccent,
    frameBg: hexToRgb(template.palette.frameBg, rgb(1, 1, 1)),
    frameBorder: hexToRgb(template.palette.frameBorder, mixRgb(primaryAccent, paper, 0.55)),
    bannerBg: primaryAccent,
    bannerText: hexToRgb(template.palette.bannerText, rgb(1, 1, 1)),
    isDarkCover: Boolean(template.isDarkCover),
  };
}

async function embedHighResPhoto(
  pdfDoc: PDFDocument,
  rawBuffer: Buffer,
  isPreviewMode: boolean
): Promise<PDFImage | null> {
  try {
    const maxDim = isPreviewMode ? 1400 : 2400;
    const format = detectImageMagicFormat(rawBuffer);
    let workingBuffer = rawBuffer;
    if (format === 'heic' || format === 'bmp' || format === 'tiff' || format === 'avif') {
      // Decode non-PDF formats cleanly using the platform's ICC-safe, EXIF-aware decoder
      workingBuffer = await decodeImageToSharpMaster(rawBuffer);
    }

    const oriented = sharp(workingBuffer, { failOn: 'none', limitInputPixels: false })
      .rotate()
      .toColorspace('srgb')
      .resize({
        width: maxDim,
        height: maxDim,
        fit: 'inside',
        withoutEnlargement: true,
      });

    const meta = await oriented.clone().metadata().catch(() => null);
    const hasAlpha = Boolean(meta?.hasAlpha && (format === 'png' || format === 'webp' || format === 'gif'));

    if (hasAlpha) {
      const pngBuf = await oriented.png({ compressionLevel: 6 }).toBuffer();
      return await pdfDoc.embedPng(pngBuf);
    }

    const jpgBuf = await oriented
      .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' })
      .toBuffer();
    return await pdfDoc.embedJpg(jpgBuf);
  } catch {
    return null;
  }
}

async function embedCroppedCoverPhoto(
  pdfDoc: PDFDocument,
  rawBuffer: Buffer,
  targetAspectRatio: number,
  crop: Partial<PdfCoverCropConfig> | undefined,
  isPreviewMode: boolean
): Promise<PDFImage | null> {
  try {
    const maxDim = isPreviewMode ? 1200 : 2200;
    const format = detectImageMagicFormat(rawBuffer);
    let workingBuffer = rawBuffer;
    if (format === 'heic' || format === 'bmp' || format === 'tiff' || format === 'avif') {
      workingBuffer = await decodeImageToSharpMaster(rawBuffer);
    }

    const rotatedBuffer = await sharp(workingBuffer, { failOn: 'none', limitInputPixels: false })
      .rotate()
      .toColorspace('srgb')
      .png({ compressionLevel: 2 })
      .toBuffer({ resolveWithObject: true });

    const imgW = Math.max(16, rotatedBuffer.info.width);
    const imgH = Math.max(16, rotatedBuffer.info.height);

    const focalX =
      typeof crop?.focalX === 'number' && Number.isFinite(crop.focalX)
        ? Math.min(1, Math.max(0, crop.focalX))
        : 0.5;
    const focalY =
      typeof crop?.focalY === 'number' && Number.isFinite(crop.focalY)
        ? Math.min(1, Math.max(0, crop.focalY))
        : 0.5;
    const zoom =
      typeof crop?.zoom === 'number' && Number.isFinite(crop.zoom)
        ? Math.min(3, Math.max(1, crop.zoom))
        : 1;

    const aspect = targetAspectRatio > 0 ? targetAspectRatio : 4 / 3;
    const baseW = imgW / imgH > aspect ? Math.round(imgH * aspect) : imgW;
    const baseH = imgW / imgH > aspect ? imgH : Math.round(imgW / aspect);
    const cropW = Math.max(16, Math.min(imgW, Math.round(baseW / zoom)));
    const cropH = Math.max(16, Math.min(imgH, Math.round(baseH / zoom)));

    const left = Math.max(0, Math.min(imgW - cropW, Math.round(focalX * imgW - cropW / 2)));
    const top = Math.max(0, Math.min(imgH - cropH, Math.round(focalY * imgH - cropH / 2)));

    const jpgBuf = await sharp(rotatedBuffer.data, { limitInputPixels: false })
      .extract({ left, top, width: cropW, height: cropH })
      .resize({
        width: maxDim,
        height: maxDim,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' })
      .toBuffer();

    return await pdfDoc.embedJpg(jpgBuf);
  } catch {
    return embedHighResPhoto(pdfDoc, rawBuffer, isPreviewMode);
  }
}

function drawCenteredText(
  page: PDFPage,
  text: string,
  y: number,
  size: number,
  font: PDFFont,
  color: RGB,
  pageW: number,
  margin: number
) {
  const maxW = pageW - margin * 2;
  const line = fitSingleLineText(text, font, size, maxW);
  const w = font.widthOfTextAtSize(line, size);
  page.drawText(line, {
    x: Math.max(margin, (pageW - w) / 2),
    y,
    size,
    font,
    color,
  });
}

function drawFooter(
  page: PDFPage,
  pageW: number,
  pageNumber: number,
  includePageNumbers: boolean,
  bookTitle: string,
  bodyFont: PDFFont,
  pal: PdfResolvedPalette
) {
  const cleanTitle = fitSingleLineText(bookTitle, bodyFont, 8, pageW * 0.55);
  page.drawText(cleanTitle, {
    x: 42,
    y: 28,
    size: 8,
    font: bodyFont,
    color: pal.mutedInk,
    opacity: 0.85,
  });
  if (includePageNumbers) {
    const label = `${pageNumber}`;
    const lw = bodyFont.widthOfTextAtSize(label, 8.5);
    page.drawText(label, {
      x: pageW - 42 - lw,
      y: 28,
      size: 8.5,
      font: bodyFont,
      color: pal.primaryAccent,
    });
  }
}

function drawPhotoWithThemedFrame(
  page: PDFPage,
  embedded: PDFImage,
  boxX: number,
  boxTopY: number,
  availW: number,
  availH: number,
  motif: PdfMotifStyle,
  pal: PdfResolvedPalette
): number {
  const scale = Math.min(availW / embedded.width, availH / embedded.height, 1);
  const drawW = embedded.width * scale;
  const drawH = embedded.height * scale;
  const drawX = boxX + (availW - drawW) / 2;
  const drawY = boxTopY - drawH;

  // Soft elevation drop rectangle
  page.drawRectangle({
    x: drawX - 5,
    y: drawY - 11,
    width: drawW + 14,
    height: drawH + 14,
    color: mixRgb(pal.ink, pal.paper, 0.9),
    opacity: 0.45,
  });

  // Polaroid / Archival white mat frame
  const bottomMatExtra = motif === 'heirloom-scrapbook' || motif === 'woodland-explorer' ? 14 : 8;
  page.drawRectangle({
    x: drawX - 7,
    y: drawY - bottomMatExtra,
    width: drawW + 14,
    height: drawH + 7 + bottomMatExtra,
    color: pal.frameBg,
    borderColor: pal.frameBorder,
    borderWidth: 1,
  });

  page.drawImage(embedded, {
    x: drawX,
    y: drawY,
    width: drawW,
    height: drawH,
  });

  if (motif === 'heirloom-scrapbook' || motif === 'wonderland-ornaments') {
    drawCornerMounts(page, drawX - 7, drawY - bottomMatExtra, drawW + 14, drawH + 7 + bottomMatExtra, pal.highlightAccent, 10);
  }

  return drawY - bottomMatExtra - 10;
}

export async function generateMemoryBookPdf(input: {
  options: PdfBookExportOptions;
  entries: PdfBookPageEntry[];
  collectionTitle: string;
  collectionSubtitle?: string;
  bookKind?: 'advent_calendar' | 'baby_first_year' | 'keepsake';
  subjectName?: string;
  dateRangeLabel?: string;
  adventOverview?: PdfAdventOverviewItem[];
  babyChapters?: PdfBabyChapterSection[];
  brandLogoId?: BrandLogoId;
  coverPhotoBuffer?: Buffer | null;
}): Promise<Buffer> {
  const {
    options,
    entries,
    collectionTitle,
    collectionSubtitle,
    bookKind = options.resourceType === 'calendar'
      ? 'advent_calendar'
      : options.experienceType === 'baby_first_year'
        ? 'baby_first_year'
        : 'keepsake',
    subjectName,
    dateRangeLabel,
    adventOverview = [],
    babyChapters = [],
    brandLogoId = 'primary',
    coverPhotoBuffer = null,
  } = input;

  const template = getPdfTemplate(options.templateId);
  const pal = resolvePalette(template, options);
  const motif = template.motif;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const bookTitle = sanitizePdfText(options.coverTitle || collectionTitle || 'STORYNORA Keepsake');
  const bookSubtitle = sanitizePdfText(options.coverSubtitle || collectionSubtitle || '');
  pdfDoc.setTitle(bookTitle);
  pdfDoc.setCreator('STORYNORA Keepsake Book Studio');

  const isSerif = ['cormorant', 'playfair', 'fraunces', 'lora'].includes(options.fontChoice || template.defaultFont);
  const headingPath = resolveFontFile(isSerif ? 'DejaVuSerif-Bold.ttf' : 'DejaVuSans-Bold.ttf');
  const bodyPath = resolveFontFile(isSerif ? 'DejaVuSerif.ttf' : 'DejaVuSans.ttf');

  let headingFont: PDFFont;
  let bodyFont: PDFFont;
  let italicFont: PDFFont;

  if (headingPath && bodyPath) {
    headingFont = await pdfDoc.embedFont(fs.readFileSync(headingPath));
    bodyFont = await pdfDoc.embedFont(fs.readFileSync(bodyPath));
    italicFont = bodyFont;
  } else {
    headingFont = await pdfDoc.embedFont(
      isSerif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold
    );
    bodyFont = await pdfDoc.embedFont(
      isSerif ? StandardFonts.TimesRoman : StandardFonts.Helvetica
    );
    italicFont = await pdfDoc.embedFont(
      isSerif ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique
    );
  }

  const [pageW, pageH] = getPageDimensions(options.pageSize || 'a4', options.orientation || 'portrait');
  const margin = 46;
  const contentW = pageW - margin * 2;
  const isPreviewMode = Boolean(options.previewMode);

  // =========================================================================
  // 1. ILLUSTRATED COVER PAGE (WITH OPTIONAL CROPPED COVER PHOTOGRAPH)
  // =========================================================================
  const coverPage = pdfDoc.addPage([pageW, pageH]);
  drawCoverArtwork(coverPage, pageW, pageH, motif, pal);

  const coverEmbedded = coverPhotoBuffer
    ? await embedCroppedCoverPhoto(pdfDoc, coverPhotoBuffer, 4 / 3, options.coverCrop, isPreviewMode)
    : null;

  // For dark full-bleed covers without an inner cream card, render text in crisp bright tones;
  // for covers with an inner cream card (`wonderland-ornaments` gets one cleanly below), render dark ink.
  if (motif === 'wonderland-ornaments') {
    coverPage.drawRectangle({
      x: 54,
      y: coverEmbedded ? pageH * 0.12 : pageH * 0.16,
      width: pageW - 108,
      height: coverEmbedded ? pageH * 0.65 : pageH * 0.56,
      color: pal.paper,
      borderColor: pal.highlightAccent,
      borderWidth: 1.6,
    });
  }

  const coverHasLightCard = motif !== 'winter-aurora';
  const coverInk = coverHasLightCard ? pal.ink : rgb(0.97, 0.99, 1);
  const coverMuted = coverHasLightCard ? pal.mutedInk : rgb(0.82, 0.91, 0.96);
  const coverAccent = coverHasLightCard ? pal.primaryAccent : rgb(0.75, 0.91, 0.98);
  const coverFooterY = motif === 'storybook-bunting' ? 66 : 52;

  const badgeText = sanitizePdfText(
    bookKind === 'advent_calendar'
      ? `${template.name} · Advent Calendar Edition`
      : bookKind === 'baby_first_year'
        ? `${template.name} · Baby's First Year`
        : `${template.name} · Keepsake Book`
  );

  let titleBoxTop =
    motif === 'happy-geometric'
      ? pageH * 0.56
      : motif === 'rainbow-clouds'
        ? pageH * 0.49
        : motif === 'wonderland-ornaments'
          ? pageH * 0.58
          : pageH * 0.57;

  if (coverEmbedded) {
    const safeTop =
      motif === 'rainbow-clouds'
        ? pageH - 200
        : motif === 'wonderland-ornaments'
          ? pageH * 0.745
          : motif === 'happy-geometric'
            ? pageH - 148
            : Math.min(pageH * 0.78, pageH - 164);

    drawCenteredText(coverPage, badgeText, safeTop - 6, 9, bodyFont, coverAccent, pageW, margin + 22);

    const minBelowPhotoNeeded = 152;
    const maxPhotoH = Math.max(92, safeTop - 22 - (coverFooterY + minBelowPhotoNeeded));
    const desiredPhotoH = Math.min(Math.round(pageH * 0.26), maxPhotoH);
    const photoBoxW = Math.min(contentW - 60, Math.round(desiredPhotoH * (4 / 3)));
    const photoBoxH = Math.round(photoBoxW * 0.75);
    const photoX = (pageW - photoBoxW) / 2;
    const photoTopY = safeTop - 20;
    const photoY = photoTopY - photoBoxH;

    // Soft drop shadow + archival mat frame around cover photo
    coverPage.drawRectangle({
      x: photoX - 5,
      y: photoY - 11,
      width: photoBoxW + 14,
      height: photoBoxH + 14,
      color: mixRgb(pal.ink, pal.paper, 0.88),
      opacity: 0.42,
    });
    coverPage.drawRectangle({
      x: photoX - 7,
      y: photoY - 9,
      width: photoBoxW + 14,
      height: photoBoxH + 16,
      color: pal.frameBg,
      borderColor: pal.highlightAccent,
      borderWidth: 1.25,
    });
    coverPage.drawImage(coverEmbedded, {
      x: photoX,
      y: photoY,
      width: photoBoxW,
      height: photoBoxH,
    });
    drawCornerMounts(
      coverPage,
      photoX - 7,
      photoY - 9,
      photoBoxW + 14,
      photoBoxH + 16,
      pal.highlightAccent,
      9
    );

    titleBoxTop = photoY - 34;
  } else {
    drawCenteredText(coverPage, badgeText, titleBoxTop + 42, 9.5, bodyFont, coverAccent, pageW, margin + 22);
  }

  const titleFontSize = coverEmbedded && pageH < 640 ? 21 : 26;
  const titleLineStep = coverEmbedded && pageH < 640 ? 26 : 33;
  const coverTitleLines = wrapLinesByWidth(bookTitle, headingFont, titleFontSize, contentW - 52).slice(
    0,
    coverEmbedded ? 2 : 4
  );
  let coverY = titleBoxTop;
  for (const line of coverTitleLines) {
    drawCenteredText(coverPage, line, coverY, titleFontSize, headingFont, coverInk, pageW, margin + 24);
    coverY -= titleLineStep;
  }

  if (subjectName && sanitizePdfText(subjectName) !== bookTitle) {
    coverY -= 2;
    drawCenteredText(
      coverPage,
      sanitizePdfText(subjectName),
      coverY,
      coverEmbedded ? 11.5 : 13,
      headingFont,
      coverAccent,
      pageW,
      margin + 28
    );
    coverY -= 18;
  }

  if (bookSubtitle) {
    coverY -= 4;
    const subLines = wrapLinesByWidth(bookSubtitle, italicFont, 11.5, contentW - 64).slice(
      0,
      coverEmbedded ? 2 : 3
    );
    for (const line of subLines) {
      drawCenteredText(coverPage, line, coverY, 11.5, italicFont, coverMuted, pageW, margin + 30);
      coverY -= 16;
    }
  }

  // Ornamental Golden Memory Thread & Brand Seal divider
  const divY = Math.max(coverFooterY + 42, Math.min(coverY - 12, pageH * 0.34));
  drawGoldenMemoryThreadPdf(
    coverPage,
    pageW / 2,
    divY,
    pal.highlightAccent,
    coverAccent
  );
  drawStorynoraBrandCoverSeal(
    coverPage,
    pageW / 2,
    divY - 22,
    brandLogoId,
    coverAccent,
    pal.highlightAccent
  );

  const photoCount =
    bookKind === 'baby_first_year'
      ? babyChapters.reduce((acc, c) => acc + c.entries.filter((e) => e.imageBuffer).length, 0) +
        entries.filter((e) => e.imageBuffer).length
      : entries.filter((e) => e.imageBuffer).length;
  const memoryTotal =
    bookKind === 'baby_first_year'
      ? babyChapters.reduce((acc, c) => acc + c.entries.length, 0) + entries.length
      : entries.length;
  const totalCountLabel =
    bookKind === 'advent_calendar'
      ? `${adventOverview.length || entries.length || 24} Days · ${photoCount} Photograph${photoCount === 1 ? '' : 's'}`
      : bookKind === 'baby_first_year'
        ? `${babyChapters.length || 12} Monthly Chapters · ${memoryTotal} Memor${memoryTotal === 1 ? 'y' : 'ies'}`
        : `${memoryTotal} Memor${memoryTotal === 1 ? 'y' : 'ies'}`;
  const coverFooterLine = sanitizePdfText(
    [dateRangeLabel || '', totalCountLabel].filter(Boolean).join(' · ')
  );
  const coverFooterColor =
    motif === 'wonderland-ornaments' || motif === 'heirloom-scrapbook'
      ? rgb(0.98, 0.94, 0.82)
      : motif === 'winter-aurora'
        ? pal.coverSurface
        : coverAccent;
  drawCenteredText(coverPage, coverFooterLine, coverFooterY, 9.5, bodyFont, coverFooterColor, pageW, margin + 20);

  let pageNumber = 1;

  // =========================================================================
  // 2. PERSONALIZED INTRO & DEDICATION PAGE
  // =========================================================================
  const introPage = pdfDoc.addPage([pageW, pageH]);
  drawInteriorPageChrome(introPage, pageW, pageH, motif, pal);

  let introY = pageH - 72;
  drawCenteredText(
    introPage,
    bookKind === 'advent_calendar'
      ? 'PERSONALIZED ADVENT INTRODUCTION'
      : bookKind === 'baby_first_year'
        ? "BABY'S FIRST YEAR INTRODUCTION"
        : 'FOREWORD & KEEPSAKE NOTES',
    introY,
    9.5,
    headingFont,
    pal.primaryAccent,
    pageW,
    margin
  );
  introY -= 32;
  drawCenteredText(introPage, bookTitle, introY, 21, headingFont, pal.ink, pageW, margin);
  introY -= 26;

  if (bookSubtitle) {
    const introSubLines = wrapLinesByWidth(bookSubtitle, italicFont, 11.5, contentW - 40).slice(0, 3);
    for (const line of introSubLines) {
      drawCenteredText(introPage, line, introY, 11.5, italicFont, pal.mutedInk, pageW, margin);
      introY -= 16;
    }
    introY -= 8;
  }

  // Dedication Card
  const cardH = bookKind === 'baby_first_year' ? 148 : 162;
  introPage.drawRectangle({
    x: margin + 12,
    y: introY - cardH,
    width: contentW - 24,
    height: cardH,
    color: pal.secondaryTint,
    borderColor: pal.frameBorder,
    borderWidth: 1,
  });

  const customDedication = sanitizePdfText(options.dedicationText || '');
  const introParagraph =
    customDedication ||
    (bookKind === 'advent_calendar'
      ? `Every door in this Advent Calendar preserves a moment of family wonder, warmth, and togetherness. Collected day by day in the ${template.name} keepsake edition so these holiday photographs and stories remain timeless.`
      : bookKind === 'baby_first_year'
        ? `From the very first breath to the twelfth month milestone, every ounce, first smile, tiny footprint, and family note is woven into this ${template.name} keepsake chronicle of a magical first year.`
        : `These treasured photographs, stories, and handwritten family notes have been preserved in the ${template.name} keepsake collection for generations to revisit and cherish.`);

  const introTextLines = wrapLinesByWidth(introParagraph, bodyFont, 11, contentW - 64).slice(0, 6);
  let py = introY - 34;
  for (const line of introTextLines) {
    drawCenteredText(introPage, line, py, 11, bodyFont, pal.ink, pageW, margin + 28);
    py -= 17;
  }

  if (subjectName) {
    drawCenteredText(
      introPage,
      `Dedicated to: ${sanitizePdfText(subjectName)}`,
      introY - cardH + 22,
      11,
      headingFont,
      pal.primaryAccent,
      pageW,
      margin + 28
    );
  }

  introY -= cardH + 26;

  // Stat summary strip on Intro page (3 clean boxes)
  const statItems: Array<{ label: string; value: string }> =
    bookKind === 'advent_calendar'
      ? [
          { label: 'Calendar Doors', value: `${adventOverview.length || entries.length || 24}` },
          { label: 'Unlocked Moments', value: `${entries.length}` },
          { label: 'Edition Style', value: template.name },
        ]
      : bookKind === 'baby_first_year'
        ? [
            { label: 'Monthly Chapters', value: `${babyChapters.length || 12}` },
            {
              label: 'Growth Milestones',
              value: `${babyChapters.filter((c) => c.measurements?.weight || c.measurements?.height || c.measurements?.firsts).length}`,
            },
            { label: 'Edition Style', value: template.name },
          ]
        : [
            { label: 'Saved Memories', value: `${entries.length}` },
            { label: 'Photographs', value: `${entries.filter((e) => Boolean(e.imageBuffer)).length}` },
            { label: 'Edition Style', value: template.name },
          ];

  const gap = 12;
  const boxW = (contentW - gap * 2) / 3;
  const boxH = 62;
  for (let i = 0; i < statItems.length; i++) {
    const bx = margin + i * (boxW + gap);
    introPage.drawRectangle({
      x: bx,
      y: introY - boxH,
      width: boxW,
      height: boxH,
      color: pal.frameBg,
      borderColor: pal.frameBorder,
      borderWidth: 0.9,
    });
    const rawVal = statItems[i].value;
    let valFontSize = 12.5;
    if (headingFont.widthOfTextAtSize(rawVal, valFontSize) > boxW - 14) {
      valFontSize = 10.2;
    }
    if (headingFont.widthOfTextAtSize(rawVal, valFontSize) > boxW - 14) {
      valFontSize = 9.0;
    }
    const valStr = fitSingleLineText(rawVal, headingFont, valFontSize, boxW - 14);
    const valW = headingFont.widthOfTextAtSize(valStr, valFontSize);
    introPage.drawText(valStr, {
      x: bx + (boxW - valW) / 2,
      y: introY - 27,
      size: valFontSize,
      font: headingFont,
      color: pal.primaryAccent,
    });
    const lblStr = fitSingleLineText(statItems[i].label, bodyFont, 8.5, boxW - 14);
    const lblW = bodyFont.widthOfTextAtSize(lblStr, 8.5);
    introPage.drawText(lblStr, {
      x: bx + (boxW - lblW) / 2,
      y: introY - 46,
      size: 8.5,
      font: bodyFont,
      color: pal.mutedInk,
    });
  }

  // For Baby's First Year: render recorded Monthly Milestones Snapshot right below stats if available
  if (bookKind === 'baby_first_year' && babyChapters.length > 0) {
    const measured = babyChapters.filter(
      (c) =>
        c.measurements?.weight ||
        c.measurements?.height ||
        c.measurements?.firsts ||
        c.measurements?.favorite_moment
    );
    let my = introY - boxH - 28;
    introPage.drawText('FIRST ACHIEVEMENTS & GROWTH AT A GLANCE', {
      x: margin,
      y: my,
      size: 9.5,
      font: headingFont,
      color: pal.secondaryAccent,
    });
    my -= 16;

    if (measured.length === 0) {
      introPage.drawText(
        'Monthly weight, height, and milestone highlights will appear here as each month is recorded.',
        {
          x: margin,
          y: my,
          size: 9.5,
          font: italicFont,
          color: pal.mutedInk,
        }
      );
    } else {
      for (const ch of measured.slice(0, 6)) {
        if (my < 64) break;
        const mParts = [
          ch.measurements?.weight ? `Weight: ${ch.measurements.weight}` : '',
          ch.measurements?.height ? `Height: ${ch.measurements.height}` : '',
          ch.measurements?.firsts ? `Firsts: ${ch.measurements.firsts}` : '',
        ].filter(Boolean);
        const chLabel = ch.title.toLowerCase().startsWith(`month ${ch.index}`)
          ? ch.title
          : `Month ${ch.index} (${ch.title})`;
        const line = fitSingleLineText(
          `${chLabel}: ${mParts.join(' · ')}`,
          bodyFont,
          9.2,
          contentW
        );
        introPage.drawText(line, {
          x: margin,
          y: my,
          size: 9.2,
          font: bodyFont,
          color: pal.ink,
        });
        my -= 15;
      }
    }
  }

  drawFooter(introPage, pageW, pageNumber++, Boolean(options.includePageNumbers), bookTitle, bodyFont, pal);

  // =========================================================================
  // 3. ADVENT CALENDAR 24-DAY OVERVIEW GRID
  // =========================================================================
  if (bookKind === 'advent_calendar' && adventOverview.length > 0) {
    const gridPage = pdfDoc.addPage([pageW, pageH]);
    drawInteriorPageChrome(gridPage, pageW, pageH, motif, pal);

    let gy = pageH - 64;
    drawCenteredText(
      gridPage,
      `COMPLETE ${adventOverview.length}-DAY ADVENT CALENDAR OVERVIEW`,
      gy,
      11,
      headingFont,
      pal.primaryAccent,
      pageW,
      margin
    );
    gy -= 18;
    drawCenteredText(
      gridPage,
      'Every festive door at a glance',
      gy,
      10,
      italicFont,
      pal.mutedInk,
      pageW,
      margin
    );
    gy -= 20;

    const totalDoors = adventOverview.length;
    const cols = pageW > pageH ? 6 : 4;
    const rows = Math.ceil(totalDoors / cols);
    const cellGap = 8;
    const gridAvailW = contentW;
    const gridAvailH = Math.max(220, gy - 54);
    const cellW = (gridAvailW - cellGap * (cols - 1)) / cols;
    const cellH = Math.min(92, (gridAvailH - cellGap * (rows - 1)) / rows);

    for (let i = 0; i < totalDoors; i++) {
      const item = adventOverview[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = margin + col * (cellW + cellGap);
      const cy = gy - row * (cellH + cellGap) - cellH;
      if (cy < 42) break;

      gridPage.drawRectangle({
        x: cx,
        y: cy,
        width: cellW,
        height: cellH,
        color: item.unlocked ? pal.frameBg : pal.secondaryTint,
        borderColor: item.unlocked ? pal.primaryAccent : pal.frameBorder,
        borderWidth: item.unlocked ? 1.1 : 0.75,
      });

      // Door number header band
      gridPage.drawRectangle({
        x: cx,
        y: cy + cellH - 20,
        width: cellW,
        height: 20,
        color: item.unlocked ? pal.primaryAccent : pal.frameBorder,
      });
      const dayBadge = `Day ${item.dayNumber}`;
      gridPage.drawText(dayBadge, {
        x: cx + 6,
        y: cy + cellH - 14,
        size: 8.5,
        font: headingFont,
        color: item.unlocked ? pal.bannerText : pal.ink,
      });

      if (item.hasPhoto && item.unlocked) {
        drawFourPointSparkle(gridPage, cx + cellW - 12, cy + cellH - 10, 4.5, pal.highlightAccent, 0.95);
      }

      const labelText = item.unlocked
        ? item.title || 'Opened Memory'
        : 'Sealed Door';
      const titleLines = wrapLinesByWidth(labelText, bodyFont, 8, cellW - 12).slice(0, 2);
      let ly = cy + cellH - 33;
      for (const tl of titleLines) {
        gridPage.drawText(tl, {
          x: cx + 6,
          y: ly,
          size: 8,
          font: item.unlocked ? bodyFont : italicFont,
          color: item.unlocked ? pal.ink : pal.mutedInk,
        });
        ly -= 10.5;
      }

      if (options.includePageNumbers || item.date) {
        const dStr = fitSingleLineText(item.date || '', bodyFont, 7, cellW - 12);
        if (dStr) {
          gridPage.drawText(dStr, {
            x: cx + 6,
            y: cy + 6,
            size: 7,
            font: bodyFont,
            color: pal.mutedInk,
          });
        }
      }
    }

    drawFooter(gridPage, pageW, pageNumber++, Boolean(options.includePageNumbers), bookTitle, bodyFont, pal);
  }

  // Helper to render one rich entry card (handles smart image/caption/body layout and optional continuation page)
  const renderEntrySlot = async (
    page: PDFPage,
    entry: PdfBookPageEntry,
    slotTop: number,
    slotBottom: number,
    isGridTwoUp: boolean
  ) => {
    let cursorY = slotTop;

    // Optional Day / Chapter Badge + Date Row
    if (entry.badgeLabel || entry.dateLabel) {
      let badgeRightX = margin;
      if (entry.badgeLabel) {
        const bText = fitSingleLineText(entry.badgeLabel, headingFont, 8.5, 160);
        const bw = headingFont.widthOfTextAtSize(bText, 8.5) + 16;
        page.drawRectangle({
          x: margin,
          y: cursorY - 17,
          width: bw,
          height: 17,
          color: pal.primaryAccent,
        });
        page.drawText(bText, {
          x: margin + 8,
          y: cursorY - 12,
          size: 8.5,
          font: headingFont,
          color: pal.bannerText,
        });
        badgeRightX = margin + bw + 10;
      }
      if (entry.dateLabel) {
        page.drawText(fitSingleLineText(entry.dateLabel, bodyFont, 9, contentW - (badgeRightX - margin)), {
          x: badgeRightX,
          y: cursorY - 12,
          size: 9,
          font: bodyFont,
          color: pal.secondaryAccent,
        });
      }
      cursorY -= 24;
    }

    if (entry.title) {
      const titleSize = isGridTwoUp ? 13 : 16;
      const titleLines = wrapLinesByWidth(entry.title, headingFont, titleSize, contentW).slice(0, 2);
      for (const tl of titleLines) {
        page.drawText(tl, {
          x: margin,
          y: cursorY - titleSize + 2,
          size: titleSize,
          font: headingFont,
          color: pal.ink,
        });
        cursorY -= titleSize + 5;
      }
    }

    if (entry.subtitle) {
      const subLines = wrapLinesByWidth(entry.subtitle, italicFont, 9.5, contentW).slice(0, 2);
      for (const sl of subLines) {
        page.drawText(sl, {
          x: margin,
          y: cursorY - 9,
          size: 9.5,
          font: italicFont,
          color: pal.mutedInk,
        });
        cursorY -= 13;
      }
    }

    // Reserve text room below image
    const hasCaption = Boolean(options.includeCaptions && entry.caption);
    const hasBody = Boolean(entry.body);
    const reservedTextH = isGridTwoUp
      ? (hasCaption ? 26 : 0) + (hasBody ? 36 : 0)
      : (hasCaption ? 32 : 0) + (hasBody ? 84 : 0);

    if (entry.imageBuffer) {
      const embedded = await embedHighResPhoto(pdfDoc, entry.imageBuffer, isPreviewMode);
      if (embedded) {
        const availH = Math.max(
          isGridTwoUp ? 110 : options.photoLayout === 'single' ? 280 : 185,
          cursorY - slotBottom - reservedTextH - 12
        );
        cursorY = drawPhotoWithThemedFrame(
          page,
          embedded,
          margin + 4,
          cursorY - 6,
          contentW - 8,
          availH,
          motif,
          pal
        );
      }
    }

    if (hasCaption && entry.caption) {
      const capLines = wrapLinesByWidth(entry.caption, italicFont, 10.5, contentW).slice(0, 2);
      for (const cl of capLines) {
        if (cursorY - 12 < slotBottom) break;
        page.drawText(cl, {
          x: margin,
          y: cursorY - 10,
          size: 10.5,
          font: italicFont,
          color: pal.primaryAccent,
        });
        cursorY -= 14;
      }
    }

    let overflowLines: string[] = [];
    if (hasBody && entry.body) {
      const bodyLines = wrapLinesByWidth(entry.body, bodyFont, 10, contentW);
      for (let i = 0; i < bodyLines.length; i++) {
        if (cursorY - 12 < slotBottom + 6) {
          if (!isGridTwoUp) {
            overflowLines = bodyLines.slice(i);
          }
          break;
        }
        page.drawText(bodyLines[i], {
          x: margin,
          y: cursorY - 10,
          size: 10,
          font: bodyFont,
          color: pal.ink,
        });
        cursorY -= 14;
      }
    }

    // Clean continuation pages for long multi-paragraph stories in single/editorial layouts
    if (overflowLines.length > 0 && !isGridTwoUp) {
      let idx = 0;
      while (idx < overflowLines.length) {
        const contPage = pdfDoc.addPage([pageW, pageH]);
        drawInteriorPageChrome(contPage, pageW, pageH, motif, pal);
        let cy = pageH - 64;
        contPage.drawText(
          fitSingleLineText(`${entry.title || 'Story'} (Continued)`, headingFont, 12, contentW),
          {
            x: margin,
            y: cy,
            size: 12,
            font: headingFont,
            color: pal.primaryAccent,
          }
        );
        cy -= 24;
        while (idx < overflowLines.length && cy > 56) {
          contPage.drawText(overflowLines[idx], {
            x: margin,
            y: cy,
            size: 10.5,
            font: bodyFont,
            color: pal.ink,
          });
          cy -= 15;
          idx += 1;
        }
        drawFooter(
          contPage,
          pageW,
          pageNumber++,
          Boolean(options.includePageNumbers),
          bookTitle,
          bodyFont,
          pal
        );
      }
    }
  };

  // =========================================================================
  // 4. BABY'S FIRST YEAR CHAPTERS OR STANDARD / ADVENT ENTRIES
  // =========================================================================
  if (bookKind === 'baby_first_year' && babyChapters.length > 0) {
    // Track chapters without entries separately only if batching 2-up empty milestone cards;
    // preserve exact chapter ordering!
    let idx = 0;
    while (idx < babyChapters.length) {
      const ch = babyChapters[idx];
      const nextCh = babyChapters[idx + 1];
      const chHasMeasures = Boolean(
        ch.measurements?.weight ||
          ch.measurements?.height ||
          ch.measurements?.firsts ||
          ch.measurements?.favorite_moment
      );
      const nextHasMeasures = Boolean(
        nextCh &&
          (nextCh.measurements?.weight ||
            nextCh.measurements?.height ||
            nextCh.measurements?.firsts ||
            nextCh.measurements?.favorite_moment)
      );

      // Pair two empty-entry chapters cleanly onto 1 page so all 12 months appear without 12 empty pages
      if (ch.entries.length === 0 && nextCh && nextCh.entries.length === 0 && !chHasMeasures && !nextHasMeasures) {
        const pairPage = pdfDoc.addPage([pageW, pageH]);
        drawInteriorPageChrome(pairPage, pageW, pageH, motif, pal);
        const pair = [ch, nextCh];
        const cardSpace = (pageH - 120) / 2;
        for (let pIdx = 0; pIdx < pair.length; pIdx++) {
          const item = pair[pIdx];
          const topY = pageH - 58 - pIdx * (cardSpace + 10);
          pairPage.drawRectangle({
            x: margin,
            y: topY - cardSpace + 16,
            width: contentW,
            height: cardSpace - 16,
            color: pal.secondaryTint,
            borderColor: pal.frameBorder,
            borderWidth: 1,
          });
          pairPage.drawRectangle({
            x: margin,
            y: topY - 28,
            width: contentW,
            height: 28,
            color: pal.primaryAccent,
          });
          const chHeading = item.title.toLowerCase().startsWith(`month ${item.index}`)
            ? item.title
            : `Month ${item.index} · ${item.title}`;
          pairPage.drawText(
            fitSingleLineText(chHeading, headingFont, 11.5, contentW - 24),
            {
              x: margin + 12,
              y: topY - 19,
              size: 11.5,
              font: headingFont,
              color: pal.bannerText,
            }
          );
          pairPage.drawText(
            item.subtitle ? sanitizePdfText(item.subtitle) : `Month ${item.index} Keepsake Chapter`,
            {
              x: margin + 14,
              y: topY - 52,
              size: 10,
              font: italicFont,
              color: pal.mutedInk,
            }
          );
          pairPage.drawText(
            'Ready for photographs, growth stats, and sweet milestone stories.',
            {
              x: margin + 14,
              y: topY - 72,
              size: 9.5,
              font: bodyFont,
              color: pal.ink,
            }
          );
        }
        drawFooter(pairPage, pageW, pageNumber++, Boolean(options.includePageNumbers), bookTitle, bodyFont, pal);
        idx += 2;
        continue;
      }

      // Dedicated Monthly Chapter Spread
      const chapPage = pdfDoc.addPage([pageW, pageH]);
      drawInteriorPageChrome(chapPage, pageW, pageH, motif, pal);

      let cy = pageH - 54;
      // Chapter Title Banner
      chapPage.drawRectangle({
        x: margin,
        y: cy - 34,
        width: contentW,
        height: 34,
        color: pal.primaryAccent,
      });
      const dedicatedHeading = ch.title.toLowerCase().startsWith(`month ${ch.index}`)
        ? ch.title
        : `Month ${ch.index} · ${ch.title}`;
      chapPage.drawText(
        fitSingleLineText(dedicatedHeading, headingFont, 13.5, contentW - 28),
        {
          x: margin + 14,
          y: cy - 22,
          size: 13.5,
          font: headingFont,
          color: pal.bannerText,
        }
      );
      cy -= 44;

      if (ch.milestoneDate || ch.subtitle) {
        const meta = [ch.milestoneDate || '', ch.subtitle || ''].filter(Boolean).join(' · ');
        chapPage.drawText(fitSingleLineText(meta, italicFont, 9.5, contentW), {
          x: margin,
          y: cy,
          size: 9.5,
          font: italicFont,
          color: pal.mutedInk,
        });
        cy -= 16;
      }

      // Growth Measurements Strip (Weight / Height / Firsts / Favorite Moment)
      const m = ch.measurements || {};
      const measureBoxes = [
        m.weight ? { label: 'Weight', val: m.weight } : null,
        m.height ? { label: 'Height', val: m.height } : null,
        m.firsts ? { label: 'First Milestone', val: m.firsts } : null,
        m.favorite_moment ? { label: 'Favorite Moment', val: m.favorite_moment } : null,
      ].filter(Boolean) as Array<{ label: string; val: string }>;

      if (measureBoxes.length > 0) {
        const mGap = 8;
        const mW = (contentW - mGap * (measureBoxes.length - 1)) / measureBoxes.length;
        const mH = 48;
        for (let mi = 0; mi < measureBoxes.length; mi++) {
          const bx = margin + mi * (mW + mGap);
          chapPage.drawRectangle({
            x: bx,
            y: cy - mH,
            width: mW,
            height: mH,
            color: pal.secondaryTint,
            borderColor: pal.frameBorder,
            borderWidth: 0.85,
          });
          chapPage.drawText(fitSingleLineText(measureBoxes[mi].label, headingFont, 7.5, mW - 10), {
            x: bx + 6,
            y: cy - 13,
            size: 7.5,
            font: headingFont,
            color: pal.secondaryAccent,
          });
          const valLines = wrapLinesByWidth(measureBoxes[mi].val, bodyFont, 8.3, mW - 12).slice(0, 2);
          for (let vli = 0; vli < valLines.length; vli++) {
            chapPage.drawText(valLines[vli], {
              x: bx + 6,
              y: cy - 26 - vli * 10.5,
              size: 8.3,
              font: bodyFont,
              color: pal.ink,
            });
          }
        }
        cy -= mH + 14;
      }

      if (ch.description) {
        const descLines = wrapLinesByWidth(ch.description, bodyFont, 9.5, contentW).slice(0, 3);
        for (const dl of descLines) {
          chapPage.drawText(dl, { x: margin, y: cy, size: 9.5, font: bodyFont, color: pal.ink });
          cy -= 13;
        }
        cy -= 6;
      }

      if (ch.entries.length === 0) {
        chapPage.drawRectangle({
          x: margin,
          y: cy - 88,
          width: contentW,
          height: 88,
          color: pal.frameBg,
          borderColor: pal.frameBorder,
          borderWidth: 0.9,
        });
        drawCenteredText(
          chapPage,
          `Chapter ${ch.index} Milestones Preserved`,
          cy - 36,
          12,
          headingFont,
          pal.primaryAccent,
          pageW,
          margin
        );
        drawCenteredText(
          chapPage,
          'Add photographs or journal notes to enrich this month even further.',
          cy - 56,
          9.5,
          italicFont,
          pal.mutedInk,
          pageW,
          margin
        );
        drawFooter(chapPage, pageW, pageNumber++, Boolean(options.includePageNumbers), bookTitle, bodyFont, pal);
      } else {
        // Render first entry on the chapter header page
        await renderEntrySlot(chapPage, ch.entries[0], cy, 46, false);
        drawFooter(chapPage, pageW, pageNumber++, Boolean(options.includePageNumbers), bookTitle, bodyFont, pal);

        // Render additional entries in this month cleanly
        const remaining = ch.entries.slice(1);
        const perPage = options.photoLayout === 'grid' ? 2 : 1;
        for (let rIdx = 0; rIdx < remaining.length; rIdx += perPage) {
          const slice = remaining.slice(rIdx, rIdx + perPage);
          const extraPage = pdfDoc.addPage([pageW, pageH]);
          drawInteriorPageChrome(extraPage, pageW, pageH, motif, pal);
          extraPage.drawText(
            fitSingleLineText(`Month ${ch.index} · ${ch.title}`, bodyFont, 8.5, contentW),
            {
              x: margin,
              y: pageH - 36,
              size: 8.5,
              font: bodyFont,
              color: pal.secondaryAccent,
            }
          );
          const slotH = (pageH - 96) / slice.length;
          for (let s = 0; s < slice.length; s++) {
            const top = pageH - 52 - s * slotH;
            const bottom = top - slotH + 10;
            await renderEntrySlot(extraPage, slice[s], top, bottom, slice.length > 1);
          }
          drawFooter(extraPage, pageW, pageNumber++, Boolean(options.includePageNumbers), bookTitle, bodyFont, pal);
        }
      }

      idx += 1;
    }
  }

  // Render all standard entries (Advent Days, Memory Wall items, or unassigned Experience entries)
  if (entries.length > 0) {
    const entriesPerPage = options.photoLayout === 'grid' ? 2 : 1;
    for (let idx = 0; idx < entries.length; idx += entriesPerPage) {
      const slice = entries.slice(idx, idx + entriesPerPage);
      const page = pdfDoc.addPage([pageW, pageH]);
      drawInteriorPageChrome(page, pageW, pageH, motif, pal);

      page.drawText(fitSingleLineText(bookTitle, bodyFont, 8.5, contentW), {
        x: margin,
        y: pageH - 36,
        size: 8.5,
        font: bodyFont,
        color: pal.mutedInk,
      });

      const slotHeight = (pageH - 96) / slice.length;
      for (let sIdx = 0; sIdx < slice.length; sIdx++) {
        const slotTop = pageH - 54 - sIdx * slotHeight;
        const slotBottom = slotTop - slotHeight + 10;
        await renderEntrySlot(page, slice[sIdx], slotTop, slotBottom, slice.length > 1);
      }

      drawFooter(page, pageW, pageNumber++, Boolean(options.includePageNumbers), bookTitle, bodyFont, pal);
    }
  } else if (bookKind !== 'baby_first_year') {
    // Graceful empty-memories page when no entries are unlocked or uploaded yet
    const emptyPage = pdfDoc.addPage([pageW, pageH]);
    drawInteriorPageChrome(emptyPage, pageW, pageH, motif, pal);
    drawCenteredText(
      emptyPage,
      'Your Story Awaits Its First Photographs',
      pageH * 0.56,
      18,
      headingFont,
      pal.ink,
      pageW,
      margin
    );
    drawCenteredText(
      emptyPage,
      bookKind === 'advent_calendar'
        ? 'Add or unlock Advent days to fill these pages with holiday memories.'
        : 'Add photographs and notes to see them preserved inside this keepsake book.',
      pageH * 0.50,
      10.5,
      italicFont,
      pal.mutedInk,
      pageW,
      margin
    );
    drawFooter(emptyPage, pageW, pageNumber++, Boolean(options.includePageNumbers), bookTitle, bodyFont, pal);
  }

  // =========================================================================
  // 5. FINAL MEMORIES CLOSING PAGE
  // =========================================================================
  const closingPage = pdfDoc.addPage([pageW, pageH]);
  drawInteriorPageChrome(closingPage, pageW, pageH, motif, pal);

  closingPage.drawRectangle({
    x: margin + 16,
    y: pageH * 0.28,
    width: contentW - 32,
    height: pageH * 0.44,
    color: pal.secondaryTint,
    borderColor: pal.highlightAccent,
    borderWidth: 1.4,
  });

  // Closing motif emblem centered above card text
  const emblemY = pageH * 0.64;
  if (motif === 'wonderland-ornaments' || motif === 'winter-aurora' || motif === 'nordic-folk') {
    drawSnowflake(closingPage, pageW / 2, emblemY, 20, pal.primaryAccent, 0.85);
  } else if (motif === 'woodland-explorer') {
    drawPineTree(closingPage, pageW / 2, emblemY - 20, 42, pal.secondaryAccent, pal.primaryAccent, 0.9);
  } else if (motif === 'botanical-blooms') {
    drawBlossom(closingPage, pageW / 2, emblemY, 18, pal.primaryAccent, pal.highlightAccent, 0.9);
  } else if (motif === 'dreamy-moon') {
    drawCrescentMoon(closingPage, pageW / 2, emblemY, 18, pal.highlightAccent, pal.secondaryTint);
  } else {
    drawFivePointStar(closingPage, pageW / 2, emblemY, 16, 7, pal.highlightAccent, 0.92);
  }

  const closingHeading =
    bookKind === 'advent_calendar'
      ? 'Holiday Memories Forever Cherished'
      : bookKind === 'baby_first_year'
        ? 'End of Year One · Forever Loved'
        : 'Memories Preserved Forever';
  drawCenteredText(closingPage, closingHeading, pageH * 0.54, 19, headingFont, pal.ink, pageW, margin + 24);

  const closingNote =
    bookKind === 'advent_calendar'
      ? 'May every December bring back the laughter, cozy traditions, and magic held inside these pages.'
      : bookKind === 'baby_first_year'
        ? 'A tiny hand, a bright smile, and twelve unforgettable months woven together with love.'
        : 'Thank you for sharing, remembering, and keeping these treasured family stories alive.';
  const closingLines = wrapLinesByWidth(closingNote, italicFont, 11, contentW - 76).slice(0, 3);
  let closeY = pageH * 0.47;
  for (const line of closingLines) {
    drawCenteredText(closingPage, line, closeY, 11, italicFont, pal.mutedInk, pageW, margin + 32);
    closeY -= 17;
  }

  drawCenteredText(
    closingPage,
    `STORYNORA Keepsake Press · ${template.name}`,
    pageH * 0.32,
    9,
    headingFont,
    pal.primaryAccent,
    pageW,
    margin + 24
  );

  drawFooter(closingPage, pageW, pageNumber++, Boolean(options.includePageNumbers), bookTitle, bodyFont, pal);

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}
