export type ExportCardPresetId = 'story_9_16' | 'square_1_1' | 'landscape_16_9' | 'pinterest_2_3';

export interface ExportCardPreset {
  id: ExportCardPresetId;
  width: number;
  height: number;
  filenameSuffix: string;
}

export const EXPORT_CARD_PRESETS: Record<ExportCardPresetId, ExportCardPreset> = {
  story_9_16: {
    id: 'story_9_16',
    width: 1080,
    height: 1920,
    filenameSuffix: 'story-9x16',
  },
  square_1_1: {
    id: 'square_1_1',
    width: 1080,
    height: 1080,
    filenameSuffix: 'square-1x1',
  },
  landscape_16_9: {
    id: 'landscape_16_9',
    width: 1200,
    height: 630,
    filenameSuffix: 'landscape-16x9',
  },
  pinterest_2_3: {
    id: 'pinterest_2_3',
    width: 1000,
    height: 1500,
    filenameSuffix: 'pinterest-2x3',
  },
};

function sanitizeSlug(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'storynora-keepsake';
}

function loadCorsImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  radius = 28
) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const targetRatio = dw / dh;
  const srcRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (srcRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else if (srcRatio < targetRatio) {
    sh = iw / targetRatio;
    sy = (ih - sh) / 2;
  }
  ctx.save();
  drawRoundedRect(ctx, dx, dy, dw, dh, radius);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines) break;
    }
  }
  if (lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.length > 0) {
    const joined = lines.join(' ');
    if (joined.length < text.trim().length && !lines[maxLines - 1].endsWith('…')) {
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,!?;:\s]+$/, '')}…`;
    }
  }
  return lines.slice(0, maxLines);
}

export async function renderShareCardBlob(params: {
  presetId: ExportCardPresetId;
  title: string;
  categoryLabel: string;
  message?: string;
  coverPhotoUrl?: string | null;
  creatorName?: string | null;
  primaryColor?: string;
  accentColor?: string;
}): Promise<{ blob: Blob; filename: string; mimeType: 'image/png' }> {
  const preset = EXPORT_CARD_PRESETS[params.presetId];
  const canvas = document.createElement('canvas');
  canvas.width = preset.width;
  canvas.height = preset.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas exporter.');
  }

  const primary = params.primaryColor || '#7D243B';
  const accent = params.accentColor || '#B99162';
  const isLandscape = preset.id === 'landscape_16_9';
  const isStory = preset.id === 'story_9_16';

  // Warm ivory editorial gradient background
  const grad = ctx.createLinearGradient(0, 0, preset.width, preset.height);
  grad.addColorStop(0, '#FBF5EE');
  grad.addColorStop(0.55, '#F6EAE2');
  grad.addColorStop(1, '#EEDCD3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, preset.width, preset.height);

  // Subtle inner champagne gold border
  const margin = isLandscape ? 32 : 48;
  ctx.save();
  ctx.strokeStyle = `${accent}66`;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, margin, margin, preset.width - margin * 2, preset.height - margin * 2, 30);
  ctx.stroke();
  ctx.restore();

  const img = params.coverPhotoUrl ? await loadCorsImage(params.coverPhotoUrl) : null;

  if (isLandscape) {
    const photoW = 480;
    const photoH = preset.height - margin * 2 - 48;
    const textX = img ? margin + photoW + 52 : margin + 56;
    const textMaxW = preset.width - textX - margin - 40;

    if (img) {
      drawCoverImage(ctx, img, margin + 24, margin + 24, photoW, photoH, 24);
    }

    ctx.fillStyle = primary;
    ctx.font = '600 18px Inter, system-ui, sans-serif';
    ctx.fillText(params.categoryLabel.toUpperCase(), textX, margin + 88);

    ctx.fillStyle = '#3B2C2A';
    ctx.font = '600 48px Georgia, "Cormorant Garamond", serif';
    const titleLines = wrapTextLines(ctx, params.title, textMaxW, 3);
    let cursorY = margin + 152;
    for (const line of titleLines) {
      ctx.fillText(line, textX, cursorY);
      cursorY += 58;
    }

    if (params.message?.trim()) {
      ctx.fillStyle = '#6A5652';
      ctx.font = '400 24px Inter, system-ui, sans-serif';
      const msgLines = wrapTextLines(ctx, params.message.trim(), textMaxW, 3);
      cursorY += 16;
      for (const line of msgLines) {
        ctx.fillText(line, textX, cursorY);
        cursorY += 34;
      }
    }

    ctx.fillStyle = primary;
    ctx.font = '600 22px Georgia, serif';
    ctx.fillText('STORYNORA', textX, preset.height - margin - 42);
  } else {
    const padX = isStory ? 84 : 76;
    const innerW = preset.width - padX * 2;
    ctx.textAlign = 'center';

    ctx.fillStyle = primary;
    ctx.font = '600 20px Inter, system-ui, sans-serif';
    ctx.fillText(params.categoryLabel.toUpperCase(), preset.width / 2, margin + 84);

    let contentTop = margin + 128;
    if (img) {
      const photoH = isStory ? 960 : preset.id === 'pinterest_2_3' ? 760 : 480;
      drawCoverImage(ctx, img, padX, contentTop, innerW, photoH, 32);
      contentTop += photoH + (isStory ? 72 : 52);
    } else {
      contentTop += isStory ? 220 : 90;
    }

    ctx.fillStyle = '#3B2C2A';
    ctx.font = `600 ${isStory ? 64 : 52}px Georgia, "Cormorant Garamond", serif`;
    const titleLines = wrapTextLines(ctx, params.title, innerW, 3);
    for (const line of titleLines) {
      ctx.fillText(line, preset.width / 2, contentTop);
      contentTop += isStory ? 76 : 62;
    }

    if (params.message?.trim()) {
      ctx.fillStyle = '#6A5652';
      ctx.font = `400 ${isStory ? 30 : 25}px Inter, system-ui, sans-serif`;
      const msgLines = wrapTextLines(ctx, params.message.trim(), innerW - 36, 3);
      contentTop += 14;
      for (const line of msgLines) {
        ctx.fillText(line, preset.width / 2, contentTop);
        contentTop += isStory ? 42 : 34;
      }
    }

    const footerY = preset.height - margin - 52;
    ctx.fillStyle = primary;
    ctx.font = '600 24px Georgia, serif';
    ctx.fillText(
      params.creatorName ? `STORYNORA · ${params.creatorName}` : 'STORYNORA · YOUR FAMILY STORIES',
      preset.width / 2,
      footerY
    );
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to render PNG image.'))),
      'image/png'
    );
  });

  const filename = `${sanitizeSlug(params.title)}-${preset.filenameSuffix}.png`;
  return { blob, filename, mimeType: 'image/png' };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
