import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import sharp from 'sharp';
import type { PdfBookExportOptions } from '../src/types/calendar.ts';

export interface PdfBookPageEntry {
  title: string;
  subtitle?: string;
  dateLabel?: string;
  caption?: string;
  body?: string;
  imageBuffer?: Buffer | null;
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

function hexToRgb(hex: string, fallback: RGB): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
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

function wrapLines(text: string, maxChars: number): string[] {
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
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current += ' ' + word;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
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

export async function generateMemoryBookPdf(input: {
  options: PdfBookExportOptions;
  entries: PdfBookPageEntry[];
  collectionTitle: string;
  collectionSubtitle?: string;
}): Promise<Buffer> {
  const { options, entries, collectionTitle, collectionSubtitle } = input;
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  pdfDoc.setTitle(sanitizePdfText(options.coverTitle || collectionTitle));
  pdfDoc.setCreator('24 Little Moments Memory Book Studio');

  const isSerif = ['cormorant', 'playfair', 'fraunces', 'lora'].includes(options.fontChoice);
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

  const bgRgb = hexToRgb(options.backgroundColor, rgb(0.98, 0.97, 0.95));
  const textRgb = hexToRgb(options.textColor, rgb(0.32, 0.28, 0.25));
  const accentRgb = hexToRgb(options.accentColor, rgb(0.56, 0.07, 0.22));
  const mutedRgb = rgb(0.48, 0.44, 0.4);

  const [pageW, pageH] = getPageDimensions(options.pageSize, options.orientation);
  const margin = 48;

  // 1. Cover Page
  const coverPage = pdfDoc.addPage([pageW, pageH]);
  coverPage.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: bgRgb });
  coverPage.drawRectangle({
    x: 24,
    y: 24,
    width: pageW - 48,
    height: pageH - 48,
    borderColor: accentRgb,
    borderWidth: 1.2,
  });

  const coverTitleLines = wrapLines(options.coverTitle || collectionTitle, 28);
  let coverY = pageH * 0.58;
  for (const line of coverTitleLines.slice(0, 4)) {
    const w = headingFont.widthOfTextAtSize(line, 28);
    coverPage.drawText(line, {
      x: Math.max(margin, (pageW - w) / 2),
      y: coverY,
      size: 28,
      font: headingFont,
      color: textRgb,
    });
    coverY -= 36;
  }

  const subText = sanitizePdfText(options.coverSubtitle || collectionSubtitle || '');
  if (subText) {
    const subLines = wrapLines(subText, 48).slice(0, 3);
    coverY -= 12;
    for (const line of subLines) {
      const w = italicFont.widthOfTextAtSize(line, 13);
      coverPage.drawText(line, {
        x: Math.max(margin, (pageW - w) / 2),
        y: coverY,
        size: 13,
        font: italicFont,
        color: mutedRgb,
      });
      coverY -= 18;
    }
  }

  const footerMark = sanitizePdfText(`Keepsake Edition · ${entries.length} Memories`);
  const fmW = bodyFont.widthOfTextAtSize(footerMark, 10);
  coverPage.drawText(footerMark, {
    x: (pageW - fmW) / 2,
    y: 44,
    size: 10,
    font: bodyFont,
    color: accentRgb,
  });

  // 2. Content Pages
  const entriesPerPage = options.photoLayout === 'grid' ? 2 : 1;
  let pageNumber = 1;

  for (let idx = 0; idx < entries.length; idx += entriesPerPage) {
    const slice = entries.slice(idx, idx + entriesPerPage);
    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: bgRgb });

    // Subtle header line
    const headerTitle = sanitizePdfText(options.coverTitle || collectionTitle).slice(0, 60);
    page.drawText(headerTitle, {
      x: margin,
      y: pageH - 32,
      size: 8.5,
      font: bodyFont,
      color: mutedRgb,
    });

    const slotHeight = (pageH - margin * 2 - 20) / slice.length;

    for (let sIdx = 0; sIdx < slice.length; sIdx++) {
      const entry = slice[sIdx];
      const slotTop = pageH - margin - 12 - sIdx * slotHeight;
      let cursorY = slotTop;

      if (entry.dateLabel) {
        page.drawText(sanitizePdfText(entry.dateLabel), {
          x: margin,
          y: cursorY - 10,
          size: 9.5,
          font: bodyFont,
          color: accentRgb,
        });
        cursorY -= 16;
      }

      if (entry.title) {
        const titleLines = wrapLines(entry.title, 48).slice(0, 2);
        for (const tl of titleLines) {
          page.drawText(tl, {
            x: margin,
            y: cursorY - 14,
            size: 15,
            font: headingFont,
            color: textRgb,
          });
          cursorY -= 19;
        }
      }

      if (entry.subtitle) {
        const subEntryLines = wrapLines(entry.subtitle, 64).slice(0, 2);
        for (const sl of subEntryLines) {
          page.drawText(sl, {
            x: margin,
            y: cursorY - 9,
            size: 9.5,
            font: italicFont,
            color: mutedRgb,
          });
          cursorY -= 13;
        }
      }

      // Image rendering with sharp -> JPEG at print resolution & preserved aspect ratio
      if (entry.imageBuffer) {
        try {
          const printJpg = await sharp(entry.imageBuffer, { failOn: 'none' })
            .rotate()
            .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 88, mozjpeg: true })
            .toBuffer();

          const embedded = await pdfDoc.embedJpg(printJpg);
          const availW = pageW - margin * 2;
          const availH = Math.max(120, slotHeight - (slotTop - cursorY) - 96);
          const scale = Math.min(availW / embedded.width, availH / embedded.height, 1);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          const drawX = margin + (availW - drawW) / 2;
          const drawY = cursorY - drawH - 8;

          // Photo mat frame
          page.drawRectangle({
            x: drawX - 6,
            y: drawY - 6,
            width: drawW + 12,
            height: drawH + 12,
            color: rgb(1, 1, 1),
            borderColor: rgb(0.88, 0.85, 0.8),
            borderWidth: 0.75,
          });

          page.drawImage(embedded, {
            x: drawX,
            y: drawY,
            width: drawW,
            height: drawH,
          });
          cursorY = drawY - 14;
        } catch {
          // Skip unrenderable image gracefully
        }
      }

      if (options.includeCaptions && entry.caption) {
        const capLines = wrapLines(entry.caption, 66).slice(0, 2);
        for (const cl of capLines) {
          if (cursorY < slotTop - slotHeight + 18) break;
          page.drawText(cl, {
            x: margin,
            y: cursorY - 10,
            size: 10.5,
            font: italicFont,
            color: textRgb,
          });
          cursorY -= 14;
        }
      }

      if (entry.body) {
        const bodyLines = wrapLines(entry.body, 74).slice(0, entriesPerPage === 1 ? 8 : 3);
        for (const bl of bodyLines) {
          if (cursorY < slotTop - slotHeight + 14) break;
          page.drawText(bl, {
            x: margin,
            y: cursorY - 10,
            size: 10,
            font: bodyFont,
            color: mutedRgb,
          });
          cursorY -= 13.5;
        }
      }
    }

    if (options.includePageNumbers) {
      const pn = `${pageNumber}`;
      const pnW = bodyFont.widthOfTextAtSize(pn, 9);
      page.drawText(pn, {
        x: (pageW - pnW) / 2,
        y: 26,
        size: 9,
        font: bodyFont,
        color: mutedRgb,
      });
    }
    pageNumber += 1;
  }

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}
