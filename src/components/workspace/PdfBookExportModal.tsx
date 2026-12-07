import React, { useEffect, useState } from 'react';
import { BookOpen, Download, X } from 'lucide-react';
import type {
  FontChoice,
  PdfBookExportOptions,
  ResourceType,
  WeddingGuestContributionRecord,
} from '../../types/calendar';
import { exportMemoryBookPdf } from '../../lib/api';
import { FONT_FAMILY_MAP } from '../../lib/themes';
import { useToast } from '../ToastContext';
import { useOverlayBack } from '../../lib/overlayHistory';

interface PdfBookExportModalProps {
  open: boolean;
  resourceType: ResourceType;
  resourceId: string;
  defaultTitle: string;
  defaultSubtitle?: string;
  isWedding?: boolean;
  approvedGuestContributions?: WeddingGuestContributionRecord[];
  onClose: () => void;
}

export function PdfBookExportModal({
  open,
  resourceType,
  resourceId,
  defaultTitle,
  defaultSubtitle = '',
  isWedding = false,
  approvedGuestContributions = [],
  onClose,
}: PdfBookExportModalProps) {
  const { notify } = useToast();
  useOverlayBack('pdf-book-export-modal', open, onClose);

  const [coverTitle, setCoverTitle] = useState(defaultTitle);
  const [coverSubtitle, setCoverSubtitle] = useState(defaultSubtitle);
  const [pageSize, setPageSize] = useState<PdfBookExportOptions['pageSize']>('a4');
  const [orientation, setOrientation] = useState<PdfBookExportOptions['orientation']>('portrait');
  const [fontChoice, setFontChoice] = useState<FontChoice>('cormorant');
  const [photoLayout, setPhotoLayout] = useState<PdfBookExportOptions['photoLayout']>('editorial');
  const [backgroundColor, setBackgroundColor] = useState('#FAF7F2');
  const [textColor, setTextColor] = useState('#2E2420');
  const [accentColor, setAccentColor] = useState('#8F1238');
  const [includeCaptions, setIncludeCaptions] = useState(true);
  const [includeDates, setIncludeDates] = useState(true);
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [orderMode, setOrderMode] = useState<'chronological' | 'reverse'>('chronological');
  const [previewMode, setPreviewMode] = useState<'cover' | 'spread'>('cover');
  const [includeGuestContributions, setIncludeGuestContributions] = useState(true);
  const [selectedGuestIds, setSelectedGuestIds] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCoverTitle(defaultTitle);
    setCoverSubtitle(defaultSubtitle);
    const hasApproved = isWedding && approvedGuestContributions.length > 0;
    setIncludeGuestContributions(hasApproved);
    setSelectedGuestIds(approvedGuestContributions.map((c) => c.id));
  }, [open, defaultTitle, defaultSubtitle, isWedding, approvedGuestContributions]);

  if (!open) return null;

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setExporting(true);
    try {
      const blob = await exportMemoryBookPdf({
        resourceType,
        resourceId,
        coverTitle: coverTitle.trim() || defaultTitle || 'Little Moments Keepsake',
        coverSubtitle: coverSubtitle.trim() || undefined,
        pageSize,
        orientation,
        fontChoice,
        backgroundColor,
        textColor,
        accentColor,
        photoLayout,
        includeCaptions,
        includeDates,
        includePageNumbers,
        chapterOrder: [orderMode],
        includeGuestContributions: isWedding ? includeGuestContributions : undefined,
        selectedGuestContributionIds:
          isWedding && includeGuestContributions ? selectedGuestIds : undefined,
      });
      const safeName = (coverTitle.trim() || 'memory-book')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${safeName || 'little-moments-book'}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      notify('Printable PDF Memory Book downloaded.', 'success');
      onClose();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="app-surface w-full max-w-2xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              Export Printable PDF Memory Book
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF Export"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center"
            style={{ color: 'var(--app-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleExport(e)} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Mini Cover / Interior Spread Preview */}
            <div className="md:col-span-5 space-y-2.5">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-lg border"
                style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
              >
                <button
                  type="button"
                  onClick={() => setPreviewMode('cover')}
                  className="px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors"
                  style={
                    previewMode === 'cover'
                      ? { backgroundColor: 'var(--app-surface)', color: 'var(--app-primary)' }
                      : { color: 'var(--app-muted)' }
                  }
                >
                  Cover
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('spread')}
                  className="px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors"
                  style={
                    previewMode === 'spread'
                      ? { backgroundColor: 'var(--app-surface)', color: 'var(--app-primary)' }
                      : { color: 'var(--app-muted)' }
                  }
                >
                  Interior Spread
                </button>
              </div>

              {previewMode === 'cover' ? (
                <div
                  className="aspect-[3/4] rounded-2xl border p-6 flex flex-col justify-between shadow-sm"
                  style={{
                    backgroundColor,
                    color: textColor,
                    borderColor: accentColor,
                    fontFamily: FONT_FAMILY_MAP[fontChoice],
                  }}
                >
                  <div className="text-[10px] uppercase tracking-widest" style={{ color: accentColor }}>
                    Little Moments Keepsake
                  </div>
                  <div className="space-y-2 text-center my-auto">
                    <p className="text-2xl leading-snug break-words">
                      {coverTitle || 'Our Memory Book'}
                    </p>
                    {coverSubtitle && (
                      <p className="text-xs opacity-80 leading-relaxed break-words">{coverSubtitle}</p>
                    )}
                  </div>
                  <div className="h-0.5 w-12 mx-auto" style={{ backgroundColor: accentColor }} />
                </div>
              ) : (
                <div
                  className="aspect-[3/4] rounded-2xl border p-5 flex flex-col justify-between shadow-sm"
                  style={{
                    backgroundColor,
                    color: textColor,
                    borderColor: accentColor,
                    fontFamily: FONT_FAMILY_MAP[fontChoice],
                  }}
                >
                  <div className="space-y-1">
                    {includeDates && (
                      <p className="text-[10px] uppercase tracking-wider opacity-75 tabular-nums" style={{ color: accentColor }}>
                        {orderMode === 'reverse' ? '2026-12-24 · Latest First' : '2026-12-01 · Chronological'}
                      </p>
                    )}
                    <p className="text-base font-medium leading-snug">Winter Morning Keepsake</p>
                  </div>

                  {photoLayout === 'grid' ? (
                    <div className="grid grid-cols-2 gap-2 my-3">
                      <div
                        className="aspect-square rounded-lg border flex items-center justify-center text-[10px] opacity-70"
                        style={{ borderColor: accentColor }}
                      >
                        Photo 1
                      </div>
                      <div
                        className="aspect-square rounded-lg border flex items-center justify-center text-[10px] opacity-70"
                        style={{ borderColor: accentColor }}
                      >
                        Photo 2
                      </div>
                    </div>
                  ) : photoLayout === 'single' ? (
                    <div
                      className="flex-1 my-3 rounded-lg border flex items-center justify-center text-xs opacity-70"
                      style={{ borderColor: accentColor }}
                    >
                      Full Page Photo
                    </div>
                  ) : (
                    <div
                      className="aspect-[16/10] my-2.5 rounded-lg border flex items-center justify-center text-xs opacity-70"
                      style={{ borderColor: accentColor }}
                    >
                      Editorial Feature Photo
                    </div>
                  )}

                  {includeCaptions && (
                    <p className="text-[11px] leading-relaxed opacity-85 line-clamp-3">
                      Warm golden light and treasured handwritten stories preserved on archival ivory pages.
                    </p>
                  )}

                  <div className="pt-2 flex items-center justify-between text-[10px] opacity-65 tabular-nums">
                    <span>{coverTitle || 'Memory Book'}</span>
                    {includePageNumbers && <span>Page 2</span>}
                  </div>
                </div>
              )}
            </div>

            {/* Book Controls */}
            <div className="md:col-span-7 space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                  Cover Title
                </label>
                <input
                  type="text"
                  required
                  value={coverTitle}
                  onChange={(e) => setCoverTitle(e.target.value)}
                  className="app-input w-full min-h-[40px] px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                  Cover Subtitle (Optional)
                </label>
                <input
                  type="text"
                  value={coverSubtitle}
                  onChange={(e) => setCoverSubtitle(e.target.value)}
                  placeholder="Preserved for our family"
                  className="app-input w-full min-h-[40px] px-3.5 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Page Size
                  </label>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(e.target.value as PdfBookExportOptions['pageSize'])}
                    className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
                  >
                    <option value="a4">A4</option>
                    <option value="letter">US Letter</option>
                    <option value="square">Square Keepsake (8×8 in)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Orientation
                  </label>
                  <select
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value as PdfBookExportOptions['orientation'])}
                    className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Typography Style
                  </label>
                  <select
                    value={fontChoice}
                    onChange={(e) => setFontChoice(e.target.value as FontChoice)}
                    className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
                  >
                    <option value="cormorant">Editorial Serif</option>
                    <option value="playfair">Classic Heirloom Serif</option>
                    <option value="outfit">Clean Modern Sans</option>
                    <option value="dm-sans">Minimal Contemporary</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Photo Layout
                  </label>
                  <select
                    value={photoLayout}
                    onChange={(e) => setPhotoLayout(e.target.value as PdfBookExportOptions['photoLayout'])}
                    className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
                  >
                    <option value="editorial">Editorial Feature</option>
                    <option value="single">Full Page Single</option>
                    <option value="grid">Compact Grid</option>
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Chapter &amp; Entry Order
                  </label>
                  <select
                    value={orderMode}
                    onChange={(e) => setOrderMode(e.target.value as 'chronological' | 'reverse')}
                    className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
                  >
                    <option value="chronological">Chronological (Oldest First)</option>
                    <option value="reverse">Reverse Chronological (Newest First)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="text-xs font-medium flex flex-col gap-1" style={{ color: 'var(--app-text)' }}>
                  <span>Paper</span>
                  <input
                    type="color"
                    value={backgroundColor}
                    onChange={(e) => setBackgroundColor(e.target.value)}
                    className="h-9 w-full rounded border cursor-pointer"
                  />
                </label>
                <label className="text-xs font-medium flex flex-col gap-1" style={{ color: 'var(--app-text)' }}>
                  <span>Ink</span>
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="h-9 w-full rounded border cursor-pointer"
                  />
                </label>
                <label className="text-xs font-medium flex flex-col gap-1" style={{ color: 'var(--app-text)' }}>
                  <span>Accent</span>
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-9 w-full rounded border cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs" style={{ color: 'var(--app-text)' }}>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCaptions}
                    onChange={(e) => setIncludeCaptions(e.target.checked)}
                    style={{ accentColor: 'var(--app-primary)' }}
                  />
                  <span>Include Captions &amp; Stories</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDates}
                    onChange={(e) => setIncludeDates(e.target.checked)}
                    style={{ accentColor: 'var(--app-primary)' }}
                  />
                  <span>Include Dates</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePageNumbers}
                    onChange={(e) => setIncludePageNumbers(e.target.checked)}
                    style={{ accentColor: 'var(--app-primary)' }}
                  />
                  <span>Page Numbers</span>
                </label>
              </div>

              {isWedding && (
                <div
                  className="rounded-xl border p-3.5 space-y-2.5"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer" style={{ color: 'var(--app-text)' }}>
                      <input
                        type="checkbox"
                        checked={includeGuestContributions}
                        disabled={approvedGuestContributions.length === 0}
                        onChange={(e) => setIncludeGuestContributions(e.target.checked)}
                        style={{ accentColor: 'var(--app-primary)' }}
                      />
                      <span>
                        Include Approved Wedding Guestbook ({approvedGuestContributions.length})
                      </span>
                    </label>
                    {includeGuestContributions && approvedGuestContributions.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedGuestIds((prev) =>
                            prev.length === approvedGuestContributions.length
                              ? []
                              : approvedGuestContributions.map((c) => c.id)
                          )
                        }
                        className="text-[11px] font-medium hover:underline"
                        style={{ color: 'var(--app-primary)' }}
                      >
                        {selectedGuestIds.length === approvedGuestContributions.length ? 'Clear All' : 'Select All'}
                      </button>
                    )}
                  </div>

                  {approvedGuestContributions.length === 0 ? (
                    <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      No approved guest QR uploads or wishes yet. Pending, rejected, and hidden submissions are always excluded.
                    </p>
                  ) : (
                    includeGuestContributions && (
                      <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                        {approvedGuestContributions.map((contrib) => {
                          const checked = selectedGuestIds.includes(contrib.id);
                          return (
                            <label
                              key={contrib.id}
                              className="flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] cursor-pointer"
                              style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface)' }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedGuestIds((prev) => [...prev, contrib.id]);
                                  } else {
                                    setSelectedGuestIds((prev) => prev.filter((id) => id !== contrib.id));
                                  }
                                }}
                                className="mt-0.5"
                                style={{ accentColor: 'var(--app-primary)' }}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="font-medium block truncate" style={{ color: 'var(--app-text)' }}>
                                  {contrib.guest_name || 'Wedding Guest'} ·{' '}
                                  {contrib.photos.length > 0
                                    ? `${contrib.photos.length} photo${contrib.photos.length === 1 ? '' : 's'}`
                                    : 'Wish'}
                                </span>
                                {contrib.message && (
                                  <span className="block truncate opacity-80" style={{ color: 'var(--app-muted)' }}>
                                    “{contrib.message}”
                                  </span>
                                )}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          </div>

          <div
            className="pt-4 border-t flex items-center justify-end gap-3"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="app-btn-secondary min-h-[42px] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={exporting}
              className="app-btn-primary min-h-[42px] px-5 py-2 text-xs font-medium flex items-center gap-2 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? 'Generating PDF Book...' : 'Generate & Download PDF'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
