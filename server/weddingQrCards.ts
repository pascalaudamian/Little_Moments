import fs from 'node:fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import sharp from 'sharp';
import type {
  WeddingQrPaperFormat,
  WeddingShareTemplateId,
} from '../src/types/calendar.ts';
import { resolveFontFile, sanitizePdfText } from './pdfExport.ts';

function escapeXml(input: string): string {
  return (input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapTextForCard(text: string, maxChars: number, maxLines: number): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

interface TemplatePalette {
  paperBg: string;
  bandBg: string | null;
  outerBorder: string;
  innerBorder: string;
  titleColor: string;
  subtitleColor: string;
  accentColor: string;
  qrBoxBorder: string;
  eyebrow: string;
  cta: string;
}

function getTemplatePalette(template: WeddingShareTemplateId): TemplatePalette {
  switch (template) {
    case 'romantic':
      return {
        paperBg: '#FDF7F6',
        bandBg: null,
        outerBorder: '#D8B8AD',
        innerBorder: '#7D243B',
        titleColor: '#4A1826',
        subtitleColor: '#75575D',
        accentColor: '#7D243B',
        qrBoxBorder: '#D8B8AD',
        eyebrow: 'WITH LOVE FROM EVERY GUEST',
        cta: 'Scan to Share Photos & Wishes',
      };
    case 'modern-celebration':
      return {
        paperBg: '#FAF7F2',
        bandBg: '#2C2220',
        outerBorder: '#2C2220',
        innerBorder: '#C4A477',
        titleColor: '#FAF7F2',
        subtitleColor: '#E5D3B8',
        accentColor: '#C4A477',
        qrBoxBorder: '#C4A477',
        eyebrow: 'CAPTURE THE CELEBRATION',
        cta: 'Scan with Camera · Upload Moments',
      };
    case 'minimal-elegant':
    default:
      return {
        paperBg: '#FBF8F3',
        bandBg: null,
        outerBorder: '#C4A477',
        innerBorder: '#E4D6C1',
        titleColor: '#2E2420',
        subtitleColor: '#6D6057',
        accentColor: '#9E7D4F',
        qrBoxBorder: '#D7C4A8',
        eyebrow: 'SHARE THE LOVE · CAPTURE THE MOMENTS',
        cta: 'Scan to Share Your Photos & Wishes',
      };
  }
}

export async function generateStandardQrPng(shareUrl: string): Promise<Buffer> {
  return QRCode.toBuffer(shareUrl, {
    type: 'png',
    width: 1024,
    margin: 4,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}

export async function generateWeddingQrCardPng(input: {
  shareUrl: string;
  template: WeddingShareTemplateId;
  paperFormat: WeddingQrPaperFormat;
  coupleNames: string;
  weddingDate?: string | null;
  welcomeMessage?: string;
}): Promise<Buffer> {
  const isA4 = input.paperFormat !== 'table-card';
  const width = isA4 ? 1654 : 1050;
  const height = isA4 ? 2339 : 1500;
  const qrSize = isA4 ? 760 : 490;
  const palette = getTemplatePalette(input.template);

  const qrPng = await QRCode.toBuffer(input.shareUrl, {
    type: 'png',
    width: qrSize,
    margin: 4,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });

  const cx = Math.round(width / 2);
  const padOuter = isA4 ? 64 : 42;
  const padInner = isA4 ? 86 : 56;
  const coupleLines = wrapTextForCard(input.coupleNames || 'Our Wedding Day', isA4 ? 28 : 24, 2);
  const noteLines = wrapTextForCard(
    input.welcomeMessage || 'Your photos and wishes help us remember every beautiful moment of this special day.',
    isA4 ? 46 : 38,
    3
  );

  const bandHeight = palette.bandBg ? (isA4 ? 540 : 350) : 0;
  const qrX = Math.round((width - qrSize) / 2);
  const qrY = isA4 ? 770 : 485;
  const qrBoxPad = isA4 ? 36 : 24;

  const titleStartY = palette.bandBg
    ? isA4
      ? 235
      : 155
    : isA4
    ? 340
    : 225;
  const titleStep = isA4 ? 105 : 68;
  const titleFontSize = isA4 ? 86 : 54;
  const eyebrowY = palette.bandBg ? (isA4 ? 135 : 88) : isA4 ? 215 : 140;
  const dateY =
    titleStartY + Math.max(0, coupleLines.length - 1) * titleStep + (isA4 ? 82 : 52);

  const ctaY = qrY + qrSize + qrBoxPad + (isA4 ? 120 : 78);
  const noteStartY = ctaY + (isA4 ? 78 : 50);
  const noteStep = isA4 ? 46 : 32;

  const romanticFlourish =
    input.template === 'romantic'
      ? `
        <path d="M ${padInner + 28} ${padInner + 90} Q ${padInner + 28} ${padInner + 28} ${padInner + 90} ${padInner + 28}" fill="none" stroke="${palette.accentColor}" stroke-width="3" opacity="0.45"/>
        <path d="M ${width - padInner - 28} ${padInner + 90} Q ${width - padInner - 28} ${padInner + 28} ${width - padInner - 90} ${padInner + 28}" fill="none" stroke="${palette.accentColor}" stroke-width="3" opacity="0.45"/>
        <path d="M ${padInner + 28} ${height - padInner - 90} Q ${padInner + 28} ${height - padInner - 28} ${padInner + 90} ${height - padInner - 28}" fill="none" stroke="${palette.accentColor}" stroke-width="3" opacity="0.45"/>
        <path d="M ${width - padInner - 28} ${height - padInner - 90} Q ${width - padInner - 28} ${height - padInner - 28} ${width - padInner - 90} ${height - padInner - 28}" fill="none" stroke="${palette.accentColor}" stroke-width="3" opacity="0.45"/>
      `
      : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect x="0" y="0" width="${width}" height="${height}" fill="${palette.paperBg}" />
    ${
      palette.bandBg
        ? `<rect x="0" y="0" width="${width}" height="${bandHeight}" fill="${palette.bandBg}" />`
        : ''
    }
    <rect x="${padOuter}" y="${padOuter}" width="${width - padOuter * 2}" height="${height - padOuter * 2}" fill="none" stroke="${palette.outerBorder}" stroke-width="${isA4 ? 4 : 3}" rx="${isA4 ? 18 : 14}" />
    <rect x="${padInner}" y="${padInner}" width="${width - padInner * 2}" height="${height - padInner * 2}" fill="none" stroke="${palette.innerBorder}" stroke-width="${isA4 ? 1.5 : 1.2}" rx="${isA4 ? 12 : 10}" />
    ${romanticFlourish}

    <text x="${cx}" y="${eyebrowY}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${isA4 ? 26 : 17}" letter-spacing="${isA4 ? 5 : 3}" fill="${palette.accentColor}" font-weight="600">${escapeXml(palette.eyebrow)}</text>

    ${coupleLines
      .map(
        (line, idx) =>
          `<text x="${cx}" y="${titleStartY + idx * titleStep}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${titleFontSize}" fill="${palette.titleColor}" font-weight="500">${escapeXml(line)}</text>`
      )
      .join('')}

    ${
      input.weddingDate
        ? `<text x="${cx}" y="${dateY}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${isA4 ? 32 : 21}" letter-spacing="2" fill="${palette.subtitleColor}">${escapeXml(input.weddingDate)}</text>`
        : ''
    }

    <rect x="${qrX - qrBoxPad}" y="${qrY - qrBoxPad}" width="${qrSize + qrBoxPad * 2}" height="${qrSize + qrBoxPad * 2}" fill="#FFFFFF" stroke="${palette.qrBoxBorder}" stroke-width="${isA4 ? 3 : 2}" rx="${isA4 ? 24 : 18}" />

    <text x="${cx}" y="${ctaY}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${isA4 ? 44 : 28}" fill="${input.template === 'modern-celebration' ? '#2E2420' : palette.titleColor}" font-weight="600">${escapeXml(palette.cta)}</text>

    ${noteLines
      .map(
        (line, idx) =>
          `<text x="${cx}" y="${noteStartY + idx * noteStep}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${isA4 ? 28 : 19}" fill="#6D6057">${escapeXml(line)}</text>`
      )
      .join('')}

    <line x1="${cx - (isA4 ? 110 : 75)}" y1="${height - padInner - (isA4 ? 95 : 62)}" x2="${cx + (isA4 ? 110 : 75)}" y2="${height - padInner - (isA4 ? 95 : 62)}" stroke="${palette.accentColor}" stroke-width="2" opacity="0.65" />
    <text x="${cx}" y="${height - padInner - (isA4 ? 48 : 30)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${isA4 ? 21 : 14}" letter-spacing="3" fill="${palette.accentColor}">LITTLE MOMENTS · WEDDING KEEPSAKE</text>
  </svg>`;

  return sharp(Buffer.from(svg))
    .composite([{ input: qrPng, left: qrX, top: qrY }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

export async function generateWeddingQrCardPdf(input: {
  shareUrl: string;
  template: WeddingShareTemplateId;
  paperFormat: WeddingQrPaperFormat;
  coupleNames: string;
  weddingDate?: string | null;
  welcomeMessage?: string;
}): Promise<Buffer> {
  const isA4 = input.paperFormat !== 'table-card';
  const pageW = isA4 ? 595.28 : 360;
  const pageH = isA4 ? 841.89 : 504;
  const palette = getTemplatePalette(input.template);

  const hex = (v: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(v.trim());
    if (!m) return rgb(0.2, 0.16, 0.14);
    const n = parseInt(m[1], 16);
    return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  };

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  pdfDoc.setTitle(sanitizePdfText(`${input.coupleNames || 'Wedding'} QR Photo Sharing`));
  pdfDoc.setCreator('Little Moments Wedding Studio');

  const serifBoldPath = resolveFontFile('DejaVuSerif-Bold.ttf');
  const serifPath = resolveFontFile('DejaVuSerif.ttf');
  const sansPath = resolveFontFile('DejaVuSans.ttf');

  const headingFont = serifBoldPath
    ? await pdfDoc.embedFont(fs.readFileSync(serifBoldPath))
    : await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifFont = serifPath
    ? await pdfDoc.embedFont(fs.readFileSync(serifPath))
    : await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bodyFont = sansPath
    ? await pdfDoc.embedFont(fs.readFileSync(sansPath))
    : await pdfDoc.embedFont(StandardFonts.Helvetica);

  const page = pdfDoc.addPage([pageW, pageH]);
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageW,
    height: pageH,
    color: hex(palette.paperBg),
  });

  if (palette.bandBg) {
    const bandH = isA4 ? 200 : 122;
    page.drawRectangle({
      x: 0,
      y: pageH - bandH,
      width: pageW,
      height: bandH,
      color: hex(palette.bandBg),
    });
  }

  const mOuter = isA4 ? 24 : 15;
  const mInner = isA4 ? 32 : 20;
  page.drawRectangle({
    x: mOuter,
    y: mOuter,
    width: pageW - mOuter * 2,
    height: pageH - mOuter * 2,
    borderColor: hex(palette.outerBorder),
    borderWidth: isA4 ? 1.5 : 1.1,
  });
  page.drawRectangle({
    x: mInner,
    y: mInner,
    width: pageW - mInner * 2,
    height: pageH - mInner * 2,
    borderColor: hex(palette.innerBorder),
    borderWidth: 0.75,
  });

  const drawCentered = (
    text: string,
    y: number,
    size: number,
    font: typeof headingFont,
    color: ReturnType<typeof rgb>
  ) => {
    const clean = sanitizePdfText(text);
    if (!clean) return;
    const tw = font.widthOfTextAtSize(clean, size);
    page.drawText(clean, {
      x: Math.max(mInner + 8, (pageW - tw) / 2),
      y,
      size,
      font,
      color,
    });
  };

  const eyebrowY = pageH - (palette.bandBg ? (isA4 ? 54 : 34) : isA4 ? 78 : 48);
  drawCentered(palette.eyebrow, eyebrowY, isA4 ? 9.5 : 6.5, bodyFont, hex(palette.accentColor));

  const coupleLines = wrapTextForCard(input.coupleNames || 'Our Wedding Day', isA4 ? 26 : 22, 2);
  let titleY = pageH - (palette.bandBg ? (isA4 ? 95 : 60) : isA4 ? 128 : 78);
  for (const line of coupleLines) {
    drawCentered(line, titleY, isA4 ? 29 : 18.5, headingFont, hex(palette.titleColor));
    titleY -= isA4 ? 36 : 23;
  }

  if (input.weddingDate) {
    drawCentered(
      input.weddingDate,
      titleY - (isA4 ? 4 : 2),
      isA4 ? 12 : 8.5,
      serifFont,
      hex(palette.subtitleColor)
    );
  }

  // High-res crisp QR with generous white quiet-zone mat
  const qrPng = await QRCode.toBuffer(input.shareUrl, {
    type: 'png',
    width: 1024,
    margin: 4,
    errorCorrectionLevel: 'H',
    color: { dark: '#000000', light: '#FFFFFF' },
  });
  const embeddedQr = await pdfDoc.embedPng(qrPng);
  const qrPt = isA4 ? 270 : 168;
  const qrBoxPad = isA4 ? 14 : 9;
  const qrX = (pageW - qrPt) / 2;
  const qrY = isA4 ? 272 : 158;

  page.drawRectangle({
    x: qrX - qrBoxPad,
    y: qrY - qrBoxPad,
    width: qrPt + qrBoxPad * 2,
    height: qrPt + qrBoxPad * 2,
    color: rgb(1, 1, 1),
    borderColor: hex(palette.qrBoxBorder),
    borderWidth: 1,
  });
  page.drawImage(embeddedQr, {
    x: qrX,
    y: qrY,
    width: qrPt,
    height: qrPt,
  });

  const ctaY = qrY - qrBoxPad - (isA4 ? 42 : 26);
  drawCentered(
    palette.cta,
    ctaY,
    isA4 ? 16.5 : 10.5,
    headingFont,
    hex(input.template === 'modern-celebration' ? '#2E2420' : palette.titleColor)
  );

  const noteLines = wrapTextForCard(
    input.welcomeMessage || 'Your photos and wishes help us remember every beautiful moment of this special day.',
    isA4 ? 52 : 42,
    3
  );
  let noteY = ctaY - (isA4 ? 26 : 17);
  for (const line of noteLines) {
    drawCentered(line, noteY, isA4 ? 10.5 : 7.5, bodyFont, hex('#6D6057'));
    noteY -= isA4 ? 15 : 10.5;
  }

  drawCentered(
    'LITTLE MOMENTS · WEDDING KEEPSAKE',
    mInner + (isA4 ? 18 : 12),
    isA4 ? 8 : 5.5,
    bodyFont,
    hex(palette.accentColor)
  );

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}
