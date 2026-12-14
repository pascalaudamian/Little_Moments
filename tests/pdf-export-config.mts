// Regression tests for the PDF book export config.
// Checks that each control changes the generated PDF (structure and bytes),
// that every template id is unique and renders a distinct document, and that
// page size/orientation reach the MediaBox. Text content is not extracted
// (fonts are subset-embedded), so differences are checked by byte comparison.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { PDFDocument, PDFRawStream } from 'pdf-lib';
import sharp from 'sharp';
import {
  ALL_PDF_TEMPLATES,
  getPdfTemplate,
  type PdfTemplateId,
} from '../src/lib/pdfTemplates.ts';
import type { PdfBookExportOptions } from '../src/types/calendar.ts';
import { generateMemoryBookPdf, type PdfBookPageEntry } from '../server/pdfExport.ts';

const pngOf = (r: number, g: number, b: number) =>
  sharp({ create: { width: 240, height: 180, channels: 3, background: { r, g, b } } }).png().toBuffer();

async function sampleEntries(): Promise<PdfBookPageEntry[]> {
  const colors: [number, number, number][] = [
    [200, 90, 80],
    [80, 140, 200],
    [120, 180, 90],
  ];
  const out: PdfBookPageEntry[] = [];
  for (let i = 0; i < colors.length; i++) {
    out.push({
      title: `Memory ${i + 1}`,
      subtitle: 'A sample subtitle',
      dateLabel: 'June 2026',
      caption: `Caption number ${i + 1}`,
      body: 'A short sample body text for the page.',
      imageBuffer: await pngOf(...colors[i]),
    });
  }
  return out;
}

function baseOptions(overrides: Partial<PdfBookExportOptions> = {}, templateId?: PdfTemplateId): PdfBookExportOptions {
  const tpl = getPdfTemplate(templateId ?? 'classic-heirloom');
  return {
    resourceType: 'memory_wall',
    resourceId: 'test-wall',
    templateId: tpl.id,
    previewMode: false,
    coverTitle: 'Our Summer Book',
    coverSubtitle: 'Summer 2026',
    pageSize: 'a4',
    orientation: 'portrait',
    fontChoice: tpl.defaultFont,
    backgroundColor: tpl.palette.paper,
    textColor: tpl.palette.ink,
    accentColor: tpl.palette.primaryAccent,
    photoLayout: tpl.defaultPhotoLayout,
    includeCaptions: true,
    includePageNumbers: true,
    chapterOrder: ['chronological'],
    ...overrides,
  };
}

async function render(options: PdfBookExportOptions, entries: PdfBookPageEntry[], title = 'Our Summer Book') {
  return generateMemoryBookPdf({
    options,
    entries,
    collectionTitle: title,
    collectionSubtitle: 'Summer 2026',
    bookKind: 'keepsake',
  });
}

async function mediaBox(buf: Buffer) {
  const doc = await PDFDocument.load(buf);
  const page = doc.getPage(0);
  const { width, height } = page.getSize();
  return { width: Math.round(width), height: Math.round(height), pages: doc.getPageCount() };
}

// pdf-lib stamps CreationDate/ModDate on every save, so raw file bytes differ
// between identical renders. Hash the raw content streams instead; the Info
// dictionary (where the dates live) is not a stream and is excluded.
async function signature(buf: Buffer): Promise<string> {
  const doc = await PDFDocument.load(buf);
  const h = createHash('sha256');
  const objs = doc.context
    .enumerateIndirectObjects()
    .sort((a, b) => a[0].objectNumber - b[0].objectNumber);
  for (const [, obj] of objs) {
    if (obj instanceof PDFRawStream) h.update(obj.contents);
  }
  return h.digest('hex');
}

async function sameOutput(a: Buffer, b: Buffer) {
  return (await signature(a)) === (await signature(b));
}

async function main() {
  const entries = await sampleEntries();

  // 1. Template ids are unique and resolvable.
  const ids = ALL_PDF_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'template ids must be unique');
  for (const id of ids) assert.equal(getPdfTemplate(id).id, id, `getPdfTemplate must resolve ${id}`);
  console.log(`ok template ids unique (${ids.length})`);

  // 2. Every template renders a PDF, and switching template changes the bytes.
  const renders = new Map<string, Buffer>();
  for (const tpl of ALL_PDF_TEMPLATES) {
    const buf = await render(baseOptions({}, tpl.id), entries);
    assert.ok(buf.length > 1000, `${tpl.id} must produce a PDF`);
    renders.set(tpl.id, buf);
  }
  const sigs = new Map<string, string>();
  for (const [id, buf] of renders) sigs.set(id, await signature(buf));
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      assert.notEqual(sigs.get(ids[i]), sigs.get(ids[j]), `${ids[i]} and ${ids[j]} must render differently`);
    }
  }
  console.log(`ok each template renders a distinct document (${ids.length} templates)`);

  // 3. Page size reaches the MediaBox.
  const a4 = await mediaBox(await render(baseOptions({ pageSize: 'a4' }), entries));
  const letter = await mediaBox(await render(baseOptions({ pageSize: 'letter' }), entries));
  const square = await mediaBox(await render(baseOptions({ pageSize: 'square' }), entries));
  assert.deepEqual([a4.width, a4.height], [595, 842], 'A4 portrait MediaBox');
  assert.deepEqual([letter.width, letter.height], [612, 792], 'Letter portrait MediaBox');
  assert.deepEqual([square.width, square.height], [576, 576], 'Square MediaBox');
  console.log('ok page size sets MediaBox (A4, Letter, Square)');

  // 4. Orientation swaps width and height.
  const land = await mediaBox(await render(baseOptions({ orientation: 'landscape' }), entries));
  assert.ok(land.width > land.height, 'landscape must be wider than tall');
  assert.equal(land.width, a4.height);
  assert.equal(land.height, a4.width);
  console.log('ok landscape swaps MediaBox');

  // 5. Each boolean/enum control changes the output.
  const base = baseOptions();
  const baseBuf = await render(base, entries);
  const toggles: [string, PdfBookExportOptions][] = [
    ['includePageNumbers', baseOptions({ includePageNumbers: false })],
    ['includeCaptions', baseOptions({ includeCaptions: false })],
    ['photoLayout grid', baseOptions({ photoLayout: 'grid' })],
    // Base is classic-heirloom (cormorant, a serif face). Only the sans face is a real change.
    ['fontChoice sans', baseOptions({ fontChoice: 'outfit' })],
    ['backgroundColor', baseOptions({ backgroundColor: '#101820' })],
    ['textColor', baseOptions({ textColor: '#ffffff' })],
    ['accentColor', baseOptions({ accentColor: '#ff0066' })],
    ['pageSize letter', baseOptions({ pageSize: 'letter' })],
  ];
  for (const [label, opts] of toggles) {
    const buf = await render(opts, entries);
    assert.ok(!(await sameOutput(buf, baseBuf)), `${label} must change the PDF`);
  }
  console.log(`ok ${toggles.length} controls each change the PDF`);

  // 6. Cover title and subtitle apply.
  const titled = await render(baseOptions({ coverTitle: 'A Completely Different Title' }), entries);
  assert.ok(!(await sameOutput(titled, baseBuf)), 'cover title must change the PDF');
  const subtitled = await render(baseOptions({ coverSubtitle: 'Another subtitle' }), entries);
  assert.ok(!(await sameOutput(subtitled, baseBuf)), 'cover subtitle must change the PDF');
  console.log('ok cover title and subtitle change the PDF');

  // 7. A palette equal to the template's own palette renders the same as the default.
  const tpl = getPdfTemplate('classic-heirloom');
  const sameAsTemplate = await render(
    baseOptions({ backgroundColor: tpl.palette.paper, textColor: tpl.palette.ink, accentColor: tpl.palette.primaryAccent }),
    entries
  );
  assert.ok(await sameOutput(sameAsTemplate, baseBuf), 'palette equal to the template must match the default render');

  // 8. Entry content changes the output (captions are present in the pages).
  const fewer = await render(base, entries.slice(0, 1));
  assert.ok(!(await sameOutput(fewer, baseBuf)), 'entry count must change the PDF');
  console.log('ok palette matches template defaults; entry count changes the PDF');

  console.log('PASS pdf-export-config');
}

main().catch((err) => {
  console.error('FAIL pdf-export-config', err);
  process.exit(1);
});
