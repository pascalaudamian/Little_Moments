import { rgb, type PDFPage, type RGB } from 'pdf-lib';
import type { BrandLogoId } from '../src/types/calendar.ts';
import type { PdfMotifStyle } from '../src/lib/pdfTemplates.ts';

export function hexToRgb(hex: string | undefined, fallback: RGB): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export function mixRgb(a: RGB, b: RGB, weightB: number): RGB {
  const t = Math.max(0, Math.min(1, weightB));
  return rgb(
    a.red * (1 - t) + b.red * t,
    a.green * (1 - t) + b.green * t,
    a.blue * (1 - t) + b.blue * t
  );
}

export interface PdfResolvedPalette {
  paper: RGB;
  secondaryTint: RGB;
  coverSurface: RGB;
  ink: RGB;
  mutedInk: RGB;
  primaryAccent: RGB;
  secondaryAccent: RGB;
  highlightAccent: RGB;
  frameBg: RGB;
  frameBorder: RGB;
  bannerBg: RGB;
  bannerText: RGB;
  isDarkCover: boolean;
}

function drawPolygon(
  page: PDFPage,
  points: Array<[number, number]>,
  cx: number,
  cy: number,
  color: RGB,
  opacity = 1
) {
  if (points.length < 3) return;
  const path =
    points
      .map(([px, py], i) => `${i === 0 ? 'M' : 'L'} ${px.toFixed(2)} ${(-py).toFixed(2)}`)
      .join(' ') + ' Z';
  page.drawSvgPath(path, { x: cx, y: cy, color, opacity });
}

export function drawFivePointStar(
  page: PDFPage,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  color: RGB,
  opacity = 0.9
) {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 2) + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  drawPolygon(page, pts, cx, cy, color, opacity);
}

export function drawFourPointSparkle(
  page: PDFPage,
  cx: number,
  cy: number,
  r: number,
  color: RGB,
  opacity = 0.85
) {
  const inner = r * 0.28;
  const pts: Array<[number, number]> = [
    [0, r],
    [inner, inner],
    [r, 0],
    [inner, -inner],
    [0, -r],
    [-inner, -inner],
    [-r, 0],
    [-inner, inner],
  ];
  drawPolygon(page, pts, cx, cy, color, opacity);
}

export function drawSnowflake(
  page: PDFPage,
  cx: number,
  cy: number,
  r: number,
  color: RGB,
  opacity = 0.7
) {
  const thickness = Math.max(0.7, r * 0.11);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x2 = cx + Math.cos(a) * r;
    const y2 = cy + Math.sin(a) * r;
    page.drawLine({
      start: { x: cx, y: cy },
      end: { x: x2, y: y2 },
      color,
      thickness,
      opacity,
    });
    const branchBase = r * 0.58;
    const branchLen = r * 0.3;
    const bx = cx + Math.cos(a) * branchBase;
    const by = cy + Math.sin(a) * branchBase;
    for (const dir of [-1, 1]) {
      const ba = a + dir * 0.65;
      page.drawLine({
        start: { x: bx, y: by },
        end: { x: bx + Math.cos(ba) * branchLen, y: by + Math.sin(ba) * branchLen },
        color,
        thickness: thickness * 0.85,
        opacity,
      });
    }
  }
  page.drawCircle({ x: cx, y: cy, size: Math.max(1.2, r * 0.14), color, opacity });
}

export function drawOrnament(
  page: PDFPage,
  cx: number,
  topY: number,
  radius: number,
  stringLen: number,
  ballColor: RGB,
  goldColor: RGB,
  stripeColor?: RGB
) {
  const cy = topY - stringLen - radius;
  page.drawLine({
    start: { x: cx, y: topY },
    end: { x: cx, y: cy + radius },
    color: goldColor,
    thickness: 1.1,
    opacity: 0.9,
  });
  page.drawRectangle({
    x: cx - radius * 0.24,
    y: cy + radius - 2,
    width: radius * 0.48,
    height: radius * 0.28,
    color: goldColor,
  });
  page.drawCircle({
    x: cx,
    y: cy,
    size: radius,
    color: ballColor,
  });
  if (stripeColor) {
    page.drawRectangle({
      x: cx - radius * 0.82,
      y: cy - radius * 0.16,
      width: radius * 1.64,
      height: radius * 0.32,
      color: stripeColor,
      opacity: 0.85,
    });
  }
  page.drawCircle({
    x: cx - radius * 0.3,
    y: cy + radius * 0.32,
    size: radius * 0.22,
    color: rgb(1, 1, 1),
    opacity: 0.32,
  });
}

export function drawPineTree(
  page: PDFPage,
  cx: number,
  bottomY: number,
  height: number,
  color: RGB,
  trunkColor: RGB,
  opacity = 0.92
) {
  const trunkW = height * 0.14;
  const trunkH = height * 0.18;
  page.drawRectangle({
    x: cx - trunkW / 2,
    y: bottomY,
    width: trunkW,
    height: trunkH,
    color: trunkColor,
    opacity,
  });

  const tiers = [
    { baseY: bottomY + trunkH * 0.7, w: height * 0.76, h: height * 0.44 },
    { baseY: bottomY + height * 0.34, w: height * 0.6, h: height * 0.38 },
    { baseY: bottomY + height * 0.56, w: height * 0.42, h: height * 0.34 },
  ];
  for (const t of tiers) {
    drawPolygon(
      page,
      [
        [-t.w / 2, 0],
        [t.w / 2, 0],
        [0, t.h],
      ],
      cx,
      t.baseY,
      color,
      opacity
    );
  }
}

export function drawCloud(
  page: PDFPage,
  cx: number,
  cy: number,
  scale: number,
  color: RGB,
  opacity = 0.94
) {
  page.drawEllipse({
    x: cx,
    y: cy,
    xScale: 24 * scale,
    yScale: 11 * scale,
    color,
    opacity,
  });
  page.drawCircle({ x: cx - 12 * scale, y: cy + 5 * scale, size: 11 * scale, color, opacity });
  page.drawCircle({ x: cx + 2 * scale, y: cy + 9 * scale, size: 14 * scale, color, opacity });
  page.drawCircle({ x: cx + 15 * scale, y: cy + 4 * scale, size: 10 * scale, color, opacity });
}

export function drawRainbowArc(
  page: PDFPage,
  cx: number,
  baseY: number,
  outerR: number,
  colors: RGB[],
  innerMaskColor: RGB
) {
  const step = Math.max(5, (outerR * 0.58) / Math.max(colors.length, 1));
  for (let i = 0; i < colors.length; i++) {
    const r = outerR - i * step;
    if (r <= 4) break;
    page.drawCircle({ x: cx, y: baseY, size: r, color: colors[i], opacity: 0.92 });
  }
  const holeR = Math.max(8, outerR - colors.length * step);
  page.drawCircle({ x: cx, y: baseY, size: holeR, color: innerMaskColor });
  // Mask lower half cleanly so rainbow forms an upright semi-circular arch
  page.drawRectangle({
    x: cx - outerR - 4,
    y: baseY - outerR - 4,
    width: (outerR + 4) * 2,
    height: outerR + 4,
    color: innerMaskColor,
  });
}

export function drawCrescentMoon(
  page: PDFPage,
  cx: number,
  cy: number,
  r: number,
  moonColor: RGB,
  maskColor: RGB
) {
  page.drawCircle({ x: cx, y: cy, size: r, color: moonColor });
  page.drawCircle({ x: cx + r * 0.42, y: cy + r * 0.14, size: r * 0.84, color: maskColor });
}

export function drawBlossom(
  page: PDFPage,
  cx: number,
  cy: number,
  r: number,
  petalColor: RGB,
  centerColor: RGB,
  opacity = 0.88
) {
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    page.drawCircle({
      x: cx + Math.cos(a) * r * 0.56,
      y: cy + Math.sin(a) * r * 0.56,
      size: r * 0.46,
      color: petalColor,
      opacity,
    });
  }
  page.drawCircle({ x: cx, y: cy, size: r * 0.34, color: centerColor, opacity: 0.98 });
}

export function drawButterfly(
  page: PDFPage,
  cx: number,
  cy: number,
  s: number,
  wingColor: RGB,
  accentColor: RGB
) {
  page.drawEllipse({ x: cx - 7 * s, y: cy + 4 * s, xScale: 7.5 * s, yScale: 5.5 * s, color: wingColor, opacity: 0.85 });
  page.drawEllipse({ x: cx + 7 * s, y: cy + 4 * s, xScale: 7.5 * s, yScale: 5.5 * s, color: wingColor, opacity: 0.85 });
  page.drawEllipse({ x: cx - 5.5 * s, y: cy - 3.5 * s, xScale: 5.5 * s, yScale: 4 * s, color: accentColor, opacity: 0.82 });
  page.drawEllipse({ x: cx + 5.5 * s, y: cy - 3.5 * s, xScale: 5.5 * s, yScale: 4 * s, color: accentColor, opacity: 0.82 });
  page.drawEllipse({ x: cx, y: cy, xScale: 1.5 * s, yScale: 6.5 * s, color: rgb(0.28, 0.22, 0.24) });
}

export function drawWoodlandFoxEmblem(
  page: PDFPage,
  cx: number,
  cy: number,
  r: number,
  furColor: RGB,
  creamColor: RGB,
  darkColor: RGB
) {
  // Left & Right pointed ears
  drawPolygon(page, [[-r * 0.82, r * 0.15], [-r * 0.2, r * 0.52], [-r * 0.72, r * 1.15]], cx, cy, furColor);
  drawPolygon(page, [[r * 0.82, r * 0.15], [r * 0.2, r * 0.52], [r * 0.72, r * 1.15]], cx, cy, furColor);
  // Head oval
  page.drawEllipse({ x: cx, y: cy, xScale: r * 0.92, yScale: r * 0.72, color: furColor });
  // Cream cheeks
  drawPolygon(page, [[-r * 0.88, -r * 0.05], [0, -r * 0.18], [0, -r * 0.72]], cx, cy, creamColor);
  drawPolygon(page, [[r * 0.88, -r * 0.05], [0, -r * 0.18], [0, -r * 0.72]], cx, cy, creamColor);
  // Eyes & Nose
  page.drawCircle({ x: cx - r * 0.34, y: cy + r * 0.08, size: Math.max(1.5, r * 0.08), color: darkColor });
  page.drawCircle({ x: cx + r * 0.34, y: cy + r * 0.08, size: Math.max(1.5, r * 0.08), color: darkColor });
  page.drawCircle({ x: cx, y: cy - r * 0.55, size: Math.max(2, r * 0.12), color: darkColor });
}

export function drawBuntingGarland(
  page: PDFPage,
  startX: number,
  endX: number,
  topY: number,
  colors: RGB[],
  flagWidth = 22,
  flagHeight = 20
) {
  page.drawLine({
    start: { x: startX, y: topY },
    end: { x: endX, y: topY },
    color: colors[0],
    thickness: 1.2,
    opacity: 0.7,
  });
  let idx = 0;
  for (let x = startX + 8; x + flagWidth <= endX - 6; x += flagWidth + 8) {
    const c = colors[idx % colors.length];
    drawPolygon(
      page,
      [
        [0, 0],
        [flagWidth, 0],
        [flagWidth / 2, -flagHeight],
      ],
      x,
      topY,
      c,
      0.88
    );
    idx += 1;
  }
}

export function drawCornerMounts(
  page: PDFPage,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: RGB,
  cornerSize = 14
) {
  const c = cornerSize;
  // Top-left
  drawPolygon(page, [[0, 0], [c, 0], [0, -c]], x, y + h, accent, 0.9);
  // Top-right
  drawPolygon(page, [[0, 0], [-c, 0], [0, -c]], x + w, y + h, accent, 0.9);
  // Bottom-left
  drawPolygon(page, [[0, 0], [c, 0], [0, c]], x, y, accent, 0.9);
  // Bottom-right
  drawPolygon(page, [[0, 0], [-c, 0], [0, c]], x + w, y, accent, 0.9);
}

export function drawCoverArtwork(
  page: PDFPage,
  pageW: number,
  pageH: number,
  motif: PdfMotifStyle,
  pal: PdfResolvedPalette
) {
  // Base background fill
  page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: pal.coverSurface });

  switch (motif) {
    case 'wonderland-ornaments': {
      // Rich border frame + snow-dusted upper pine header + hanging ornaments
      page.drawRectangle({
        x: 20,
        y: 20,
        width: pageW - 40,
        height: pageH - 40,
        borderColor: pal.highlightAccent,
        borderWidth: 2,
      });
      page.drawRectangle({
        x: 28,
        y: 28,
        width: pageW - 56,
        height: pageH - 56,
        borderColor: pal.primaryAccent,
        borderWidth: 1,
      });
      // Top crimson festive valance
      page.drawRectangle({
        x: 28,
        y: pageH - 110,
        width: pageW - 56,
        height: 82,
        color: pal.primaryAccent,
      });
      drawOrnament(page, pageW * 0.18, pageH - 28, 17, 56, pal.highlightAccent, pal.highlightAccent);
      drawOrnament(page, pageW * 0.34, pageH - 28, 13, 88, rgb(1, 0.96, 0.9), pal.highlightAccent, pal.primaryAccent);
      drawOrnament(page, pageW * 0.66, pageH - 28, 13, 88, rgb(1, 0.96, 0.9), pal.highlightAccent, pal.secondaryAccent);
      drawOrnament(page, pageW * 0.82, pageH - 28, 17, 56, pal.highlightAccent, pal.highlightAccent);

      drawSnowflake(page, 68, pageH * 0.78, 15, rgb(1, 1, 1), 0.42);
      drawSnowflake(page, pageW - 68, pageH * 0.78, 15, rgb(1, 1, 1), 0.42);
      drawSnowflake(page, 84, 108, 14, pal.highlightAccent, 0.55);
      drawSnowflake(page, pageW - 84, 108, 14, pal.highlightAccent, 0.55);

      drawPineTree(page, 74, 34, 62, pal.secondaryAccent, pal.highlightAccent, 0.95);
      drawPineTree(page, pageW - 74, 34, 62, pal.secondaryAccent, pal.highlightAccent, 0.95);
      drawFivePointStar(page, pageW / 2, pageH - 134, 16, 7, pal.highlightAccent, 0.98);
      break;
    }

    case 'candy-sweets': {
      // Peppermint striped outer border + pastel confetti + candy ornaments
      const stripeColors = [pal.primaryAccent, pal.secondaryAccent, pal.highlightAccent];
      const segW = 24;
      for (let i = 0; i * segW < pageW; i++) {
        const c = stripeColors[i % stripeColors.length];
        page.drawRectangle({ x: i * segW, y: pageH - 14, width: segW - 2, height: 14, color: c, opacity: 0.9 });
        page.drawRectangle({ x: i * segW, y: 0, width: segW - 2, height: 14, color: c, opacity: 0.9 });
      }
      page.drawRectangle({
        x: 26,
        y: 26,
        width: pageW - 52,
        height: pageH - 52,
        color: pal.paper,
        borderColor: pal.primaryAccent,
        borderWidth: 1.8,
      });
      // Candy swirls at corners
      for (const [cx, cy, c1, c2] of [
        [66, pageH - 68, pal.primaryAccent, pal.secondaryAccent],
        [pageW - 66, pageH - 68, pal.secondaryAccent, pal.highlightAccent],
        [66, 68, pal.highlightAccent, pal.primaryAccent],
        [pageW - 66, 68, pal.primaryAccent, pal.highlightAccent],
      ] as Array<[number, number, RGB, RGB]>) {
        page.drawCircle({ x: cx, y: cy, size: 18, color: c1, opacity: 0.28 });
        page.drawCircle({ x: cx, y: cy, size: 11, color: c2, opacity: 0.5 });
        page.drawCircle({ x: cx, y: cy, size: 5, color: rgb(1, 1, 1), opacity: 0.9 });
      }
      drawFivePointStar(page, pageW * 0.25, pageH - 96, 10, 4.5, pal.highlightAccent, 0.85);
      drawFivePointStar(page, pageW * 0.75, pageH - 96, 10, 4.5, pal.secondaryAccent, 0.85);
      drawFourPointSparkle(page, pageW * 0.5, pageH - 82, 13, pal.primaryAccent, 0.9);
      break;
    }

    case 'winter-aurora': {
      // Aurora bands at top + snowy hills at bottom + crisp snowflakes
      page.drawEllipse({
        x: pageW * 0.35,
        y: pageH - 70,
        xScale: pageW * 0.5,
        yScale: 70,
        color: pal.secondaryAccent,
        opacity: 0.28,
      });
      page.drawEllipse({
        x: pageW * 0.68,
        y: pageH - 95,
        xScale: pageW * 0.44,
        yScale: 62,
        color: pal.highlightAccent,
        opacity: 0.22,
      });
      // Snowy rolling bottom hills
      page.drawEllipse({ x: pageW * 0.28, y: 12, xScale: pageW * 0.45, yScale: 82, color: rgb(0.92, 0.97, 1) });
      page.drawEllipse({ x: pageW * 0.76, y: 6, xScale: pageW * 0.42, yScale: 72, color: rgb(0.97, 0.99, 1) });
      drawPineTree(page, 62, 54, 48, mixRgb(pal.coverSurface, pal.secondaryAccent, 0.45), pal.highlightAccent, 0.85);
      drawPineTree(page, pageW - 62, 48, 52, mixRgb(pal.coverSurface, pal.secondaryAccent, 0.45), pal.highlightAccent, 0.85);

      const flakes = [
        [70, pageH - 78, 16],
        [pageW - 76, pageH - 84, 18],
        [118, pageH - 150, 10],
        [pageW - 118, pageH - 140, 11],
        [pageW * 0.5, pageH - 64, 14],
      ];
      for (const [fx, fy, fr] of flakes) {
        drawSnowflake(page, fx, fy, fr, rgb(0.92, 0.98, 1), 0.72);
      }
      page.drawRectangle({
        x: 24,
        y: 24,
        width: pageW - 48,
        height: pageH - 48,
        borderColor: pal.highlightAccent,
        borderWidth: 1.2,
        opacity: 0.75,
      });
      break;
    }

    case 'heirloom-scrapbook': {
      // Burgundy heirloom cover with double gilded frame, emerald sash, and photo-corner mounts
      page.drawRectangle({
        x: 22,
        y: 22,
        width: pageW - 44,
        height: pageH - 44,
        borderColor: pal.highlightAccent,
        borderWidth: 2,
      });
      page.drawRectangle({
        x: 32,
        y: 32,
        width: pageW - 64,
        height: pageH - 64,
        borderColor: pal.highlightAccent,
        borderWidth: 0.75,
      });
      // Center cream scrapbook plaque
      page.drawRectangle({
        x: 54,
        y: pageH * 0.22,
        width: pageW - 108,
        height: pageH * 0.56,
        color: pal.paper,
        borderColor: pal.highlightAccent,
        borderWidth: 1.5,
      });
      drawCornerMounts(page, 54, pageH * 0.22, pageW - 108, pageH * 0.56, pal.secondaryAccent, 22);
      drawFourPointSparkle(page, pageW / 2, pageH * 0.84, 14, pal.highlightAccent, 0.95);
      drawFourPointSparkle(page, pageW / 2, pageH * 0.14, 12, pal.highlightAccent, 0.9);
      break;
    }

    case 'storybook-sleigh': {
      // Storybook cream inner arch on crimson cover + bells & golden stars
      page.drawRectangle({
        x: 34,
        y: 34,
        width: pageW - 68,
        height: pageH - 68,
        color: pal.paper,
        borderColor: pal.highlightAccent,
        borderWidth: 2.2,
      });
      page.drawRectangle({
        x: 42,
        y: 42,
        width: pageW - 84,
        height: pageH - 84,
        borderColor: pal.secondaryAccent,
        borderWidth: 1,
      });
      // Hanging festive ribbons + stars at top
      drawOrnament(page, pageW * 0.24, pageH - 42, 13, 38, pal.primaryAccent, pal.highlightAccent);
      drawOrnament(page, pageW * 0.76, pageH - 42, 13, 38, pal.secondaryAccent, pal.highlightAccent);
      drawFivePointStar(page, pageW / 2, pageH - 84, 18, 7.5, pal.highlightAccent, 0.95);
      drawPineTree(page, 84, 52, 54, pal.secondaryAccent, pal.mutedInk, 0.9);
      drawPineTree(page, pageW - 84, 52, 54, pal.secondaryAccent, pal.mutedInk, 0.9);
      break;
    }

    case 'nordic-folk': {
      // Scandinavian folk geometric border + stylized pine trees & diamond stars
      page.drawRectangle({
        x: 24,
        y: 24,
        width: pageW - 48,
        height: pageH - 48,
        color: pal.paper,
        borderColor: pal.secondaryAccent,
        borderWidth: 1.6,
      });
      // Folk diamond frieze top & bottom
      for (let x = 52; x <= pageW - 52; x += 28) {
        drawPolygon(page, [[0, 7], [7, 0], [0, -7], [-7, 0]], x, pageH - 44, pal.primaryAccent, 0.85);
        drawPolygon(page, [[0, 7], [7, 0], [0, -7], [-7, 0]], x, 44, pal.secondaryAccent, 0.85);
      }
      drawPineTree(page, 82, 66, 58, pal.secondaryAccent, pal.highlightAccent, 0.92);
      drawPineTree(page, pageW - 82, 66, 58, pal.secondaryAccent, pal.highlightAccent, 0.92);
      drawSnowflake(page, pageW / 2, pageH - 96, 18, pal.primaryAccent, 0.88);
      break;
    }

    case 'rainbow-clouds': {
      // Pastel rainbow arch + soft puffy clouds + golden twinkling stars
      page.drawRectangle({
        x: 22,
        y: 22,
        width: pageW - 44,
        height: pageH - 44,
        borderColor: pal.frameBorder,
        borderWidth: 1.5,
      });
      const rainbowColors = [
        rgb(0.92, 0.52, 0.48),
        rgb(0.95, 0.75, 0.42),
        rgb(0.55, 0.80, 0.68),
        rgb(0.52, 0.72, 0.90),
        rgb(0.70, 0.62, 0.86),
      ];
      drawRainbowArc(page, pageW / 2, pageH - 175, 92, rainbowColors, pal.coverSurface);
      drawCloud(page, pageW / 2 - 76, pageH - 176, 1.15, rgb(1, 1, 1), 0.98);
      drawCloud(page, pageW / 2 + 76, pageH - 176, 1.15, rgb(1, 1, 1), 0.98);
      drawCloud(page, 92, 72, 1.05, rgb(1, 1, 1), 0.92);
      drawCloud(page, pageW - 92, 72, 1.05, rgb(1, 1, 1), 0.92);
      drawFivePointStar(page, 72, pageH - 72, 11, 4.8, pal.highlightAccent, 0.9);
      drawFivePointStar(page, pageW - 72, pageH - 72, 11, 4.8, pal.primaryAccent, 0.85);
      drawFourPointSparkle(page, pageW / 2, 86, 11, pal.secondaryAccent, 0.8);
      break;
    }

    case 'woodland-explorer': {
      // Woodland foliage border, evergreen pine silhouettes & adorable fox emblem
      page.drawRectangle({
        x: 24,
        y: 24,
        width: pageW - 48,
        height: pageH - 48,
        color: pal.paper,
        borderColor: pal.secondaryAccent,
        borderWidth: 1.8,
      });
      drawPineTree(page, 74, 42, 72, pal.secondaryAccent, pal.primaryAccent, 0.88);
      drawPineTree(page, 116, 42, 50, mixRgb(pal.secondaryAccent, pal.paper, 0.25), pal.primaryAccent, 0.82);
      drawPineTree(page, pageW - 74, 42, 72, pal.secondaryAccent, pal.primaryAccent, 0.88);
      drawPineTree(page, pageW - 116, 42, 50, mixRgb(pal.secondaryAccent, pal.paper, 0.25), pal.primaryAccent, 0.82);
      drawWoodlandFoxEmblem(page, pageW / 2, pageH - 118, 34, pal.primaryAccent, rgb(1, 0.98, 0.94), pal.ink);
      // Leaf accents at top corners
      drawBlossom(page, 68, pageH - 68, 12, pal.highlightAccent, pal.secondaryAccent, 0.8);
      drawBlossom(page, pageW - 68, pageH - 68, 12, pal.highlightAccent, pal.secondaryAccent, 0.8);
      break;
    }

    case 'happy-geometric': {
      // Bold colorful editorial blocks, playful polka circles & sunny arch
      page.drawRectangle({ x: 0, y: pageH - 135, width: pageW, height: 135, color: pal.secondaryAccent });
      page.drawCircle({ x: pageW * 0.16, y: pageH - 68, size: 32, color: pal.coverSurface });
      page.drawCircle({ x: pageW * 0.84, y: pageH - 66, size: 24, color: pal.primaryAccent });
      page.drawCircle({ x: pageW * 0.72, y: pageH - 44, size: 11, color: pal.highlightAccent });
      page.drawRectangle({
        x: 28,
        y: 28,
        width: pageW - 56,
        height: pageH - 130,
        color: pal.paper,
        borderColor: pal.secondaryAccent,
        borderWidth: 2,
      });
      // Bottom joyful color bar
      const stripeW = (pageW - 56) / 4;
      const barColors = [pal.primaryAccent, pal.coverSurface, pal.highlightAccent, pal.secondaryAccent];
      for (let i = 0; i < 4; i++) {
        page.drawRectangle({ x: 28 + i * stripeW, y: 28, width: stripeW, height: 12, color: barColors[i] });
      }
      break;
    }

    case 'botanical-blooms': {
      // Watercolor pastel floral garlands, corner blossoms & butterflies
      page.drawRectangle({
        x: 24,
        y: 24,
        width: pageW - 48,
        height: pageH - 48,
        color: pal.paper,
        borderColor: pal.frameBorder,
        borderWidth: 1.5,
      });
      drawBlossom(page, 72, pageH - 72, 22, pal.primaryAccent, pal.highlightAccent, 0.8);
      drawBlossom(page, 108, pageH - 58, 13, pal.highlightAccent, pal.secondaryAccent, 0.82);
      drawBlossom(page, pageW - 72, pageH - 72, 22, pal.primaryAccent, pal.highlightAccent, 0.8);
      drawBlossom(page, pageW - 108, pageH - 58, 13, pal.secondaryAccent, pal.highlightAccent, 0.72);
      drawBlossom(page, 74, 72, 18, pal.highlightAccent, pal.primaryAccent, 0.78);
      drawBlossom(page, pageW - 74, 72, 18, pal.primaryAccent, pal.highlightAccent, 0.78);
      drawButterfly(page, pageW * 0.28, pageH - 118, 1.05, pal.primaryAccent, pal.highlightAccent);
      drawButterfly(page, pageW * 0.72, pageH - 112, 0.95, pal.secondaryAccent, pal.primaryAccent);
      break;
    }

    case 'dreamy-moon': {
      // Twilight moon, hanging stars & dreamy soft clouds
      page.drawRectangle({
        x: 22,
        y: 22,
        width: pageW - 44,
        height: pageH - 44,
        borderColor: pal.frameBorder,
        borderWidth: 1.5,
      });
      drawCrescentMoon(page, pageW / 2, pageH - 115, 34, pal.highlightAccent, pal.coverSurface);
      drawCloud(page, pageW / 2 - 58, pageH - 144, 1.1, rgb(1, 1, 1), 0.92);
      drawCloud(page, pageW / 2 + 58, pageH - 140, 1.0, rgb(1, 1, 1), 0.92);
      for (const [sx, sy, sr] of [
        [82, pageH - 68, 10],
        [pageW - 82, pageH - 72, 10],
        [118, pageH - 122, 6.5],
        [pageW - 118, pageH - 118, 6.5],
        [92, 82, 8],
        [pageW - 92, 82, 8],
      ]) {
        drawFivePointStar(page, sx, sy, sr, sr * 0.42, pal.primaryAccent, 0.75);
      }
      break;
    }

    case 'storybook-bunting': {
      // Illustrated bunting flags + teal storybook card + sunlit bottom hills
      page.drawRectangle({
        x: 26,
        y: 26,
        width: pageW - 52,
        height: pageH - 52,
        color: pal.paper,
        borderColor: pal.primaryAccent,
        borderWidth: 1.8,
      });
      drawBuntingGarland(
        page,
        34,
        pageW - 34,
        pageH - 42,
        [pal.primaryAccent, pal.secondaryAccent, pal.highlightAccent],
        24,
        22
      );
      page.drawEllipse({
        x: pageW * 0.3,
        y: 12,
        xScale: pageW * 0.36,
        yScale: 24,
        color: mixRgb(pal.primaryAccent, pal.paper, 0.62),
      });
      page.drawEllipse({
        x: pageW * 0.74,
        y: 12,
        xScale: pageW * 0.34,
        yScale: 22,
        color: mixRgb(pal.highlightAccent, pal.paper, 0.58),
      });
      drawFivePointStar(page, pageW / 2, pageH - 102, 13, 5.5, pal.highlightAccent, 0.9);
      break;
    }

    case 'classic-border':
    default: {
      page.drawRectangle({
        x: 24,
        y: 24,
        width: pageW - 48,
        height: pageH - 48,
        borderColor: pal.primaryAccent,
        borderWidth: 1.2,
      });
      page.drawRectangle({
        x: 30,
        y: 30,
        width: pageW - 60,
        height: pageH - 60,
        borderColor: pal.highlightAccent,
        borderWidth: 0.6,
      });
      break;
    }
  }
}

export function drawInteriorPageChrome(
  page: PDFPage,
  pageW: number,
  pageH: number,
  motif: PdfMotifStyle,
  pal: PdfResolvedPalette
) {
  page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: pal.paper });

  // Top accent hairline / ribbon strip
  page.drawRectangle({
    x: 0,
    y: pageH - 8,
    width: pageW,
    height: 8,
    color: pal.primaryAccent,
    opacity: 0.9,
  });
  page.drawRectangle({
    x: 22,
    y: 20,
    width: pageW - 44,
    height: pageH - 38,
    borderColor: pal.frameBorder,
    borderWidth: 0.85,
    opacity: 0.75,
  });

  // Subtle template-specific corner flourishes in top-right corner cleanly above margin text
  switch (motif) {
    case 'wonderland-ornaments':
    case 'winter-aurora':
      drawSnowflake(page, pageW - 36, pageH - 28, 8, pal.primaryAccent, 0.6);
      break;
    case 'candy-sweets':
      page.drawCircle({ x: pageW - 36, y: pageH - 26, size: 6, color: pal.primaryAccent, opacity: 0.45 });
      page.drawCircle({ x: pageW - 50, y: pageH - 26, size: 4, color: pal.secondaryAccent, opacity: 0.45 });
      break;
    case 'heirloom-scrapbook':
      drawCornerMounts(page, 22, 20, pageW - 44, pageH - 38, pal.highlightAccent, 10);
      break;
    case 'storybook-sleigh':
    case 'storybook-bunting':
      drawFivePointStar(page, pageW - 36, pageH - 26, 6.5, 2.8, pal.highlightAccent, 0.85);
      break;
    case 'nordic-folk':
      drawPolygon(page, [[0, 5], [5, 0], [0, -5], [-5, 0]], pageW - 36, pageH - 26, pal.primaryAccent, 0.7);
      break;
    case 'rainbow-clouds':
      drawFivePointStar(page, pageW - 36, pageH - 26, 6.5, 2.8, pal.highlightAccent, 0.88);
      break;
    case 'woodland-explorer':
      drawBlossom(page, pageW - 36, pageH - 26, 6.5, pal.primaryAccent, pal.secondaryAccent, 0.8);
      break;
    case 'happy-geometric':
      page.drawRectangle({ x: 22, y: pageH - 14, width: 52, height: 6, color: pal.highlightAccent });
      page.drawCircle({ x: pageW - 34, y: pageH - 26, size: 5.5, color: pal.primaryAccent, opacity: 0.7 });
      break;
    case 'botanical-blooms':
      drawBlossom(page, pageW - 36, pageH - 26, 7, pal.primaryAccent, pal.highlightAccent, 0.75);
      break;
    case 'dreamy-moon':
      drawCrescentMoon(page, pageW - 36, pageH - 26, 6.5, pal.highlightAccent, pal.paper);
      break;
    default:
      break;
  }
}

export function drawGoldenMemoryThreadPdf(
  page: PDFPage,
  cx: number,
  y: number,
  goldColor: RGB,
  burgundyColor: RGB
) {
  page.drawSvgPath(
    'M -72 0 C -42 -6 -20 5 -8 1 C -4 0 -1 -3 0 -5 C 1 -3 4 0 8 1 C 20 5 42 -6 72 0',
    {
      x: cx,
      y,
      borderColor: goldColor,
      borderWidth: 1.25,
      opacity: 0.85,
    }
  );
  page.drawSvgPath(
    'M 0 6 C -4 3 -7 0 -7 -3 C -7 -5 -5 -6.5 -3.5 -6.5 C -2 -6.5 -0.8 -5.5 0 -4 C 0.8 -5.5 2 -6.5 3.5 -6.5 C 5 -6.5 7 -5 7 -3 C 7 0 4 3 0 6 Z',
    {
      x: cx,
      y: y + 1,
      borderColor: burgundyColor,
      borderWidth: 1.05,
      opacity: 0.82,
    }
  );
}

export function drawStorynoraBrandCoverSeal(
  page: PDFPage,
  cx: number,
  y: number,
  logoId: BrandLogoId,
  primaryColor: RGB,
  goldColor: RGB
) {
  const ox = cx - 12;
  const oy = y + 12;
  if (logoId === 'sn-monogram') {
    page.drawCircle({
      x: cx,
      y,
      size: 11.5,
      borderColor: goldColor,
      borderWidth: 1,
      opacity: 0.85,
    });
    page.drawSvgPath(
      'M 8 5 C 8 3 4 3 4 6 C 4 9 8 8.5 8 11.5 C 8 14 4 14 4 12 M 13 13.5 L 13 4.5 L 19 13.5 L 19 4.5',
      {
        x: cx - 11.5,
        y: y + 9,
        borderColor: primaryColor,
        borderWidth: 1.3,
        opacity: 0.9,
      }
    );
    return;
  }

  if (logoId === 'story-heart') {
    page.drawSvgPath(
      'M 12 20 C 7 17 3.5 13.5 3.5 9 C 3.5 6 6 4 8.6 4.4 C 10.4 4.7 11.4 5.9 12 7.6 C 12.6 5.9 13.6 4.7 15.4 4.4 C 18 4 20.5 6 20.5 9 C 20.5 13.5 17 17 12 20 Z',
      {
        x: ox,
        y: oy,
        borderColor: primaryColor,
        borderWidth: 1.35,
        opacity: 0.92,
      }
    );
    page.drawSvgPath(
      'M 6.5 13 C 8.3 11.4 10.4 11.5 12 13.5 C 13.6 11.5 15.7 11.4 17.5 13',
      {
        x: ox,
        y: oy,
        borderColor: goldColor,
        borderWidth: 1.15,
        opacity: 0.9,
      }
    );
    return;
  }

  // Primary / Stacked / Eternal Heart double-arc seal
  page.drawSvgPath(
    'M 12 19.5 C 7.5 16.9 3.9 13.6 3.9 9.5 C 3.9 6.7 6.1 5 8.7 5.5 C 10.5 5.9 11.5 7.2 12 8.9',
    {
      x: ox,
      y: oy,
      borderColor: primaryColor,
      borderWidth: 1.4,
      opacity: 0.92,
    }
  );
  page.drawSvgPath(
    'M 12 19.5 C 16.5 16.9 20.1 13.6 20.1 9.5 C 20.1 6.7 17.9 5 15.3 5.5 C 13.5 5.9 12.5 7.2 12 8.9',
    {
      x: ox,
      y: oy,
      borderColor: goldColor,
      borderWidth: 1.4,
      opacity: 0.92,
    }
  );
}

