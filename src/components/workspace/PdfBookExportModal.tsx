import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, Eye, SlidersHorizontal, X } from 'lucide-react';
import type {
  ExperienceType,
  FontChoice,
  PdfBookExportOptions,
  PdfTemplateCategory,
  PdfTemplateId,
  ResourceType,
  WeddingGuestContributionRecord,
} from '../../types/calendar';
import { exportMemoryBookPdf } from '../../lib/api';
import {
  ALL_PDF_TEMPLATES,
  getDefaultPdfTemplateForContext,
  getPdfTemplate,
  getRecommendedPdfCategory,
  getTemplatesForCategory,
  type PdfBookTemplateDefinition,
} from '../../lib/pdfTemplates';
import { useToast } from '../ToastContext';
import { useOverlayBack } from '../../lib/overlayHistory';
import { PdfTemplateCoverCard } from './PdfTemplateCoverCard';
import { LiveBookPreviewModal } from './LiveBookPreviewModal';

interface PdfBookExportModalProps {
  open: boolean;
  resourceType: ResourceType;
  resourceId: string;
  experienceType?: ExperienceType;
  defaultTitle: string;
  defaultSubtitle?: string;
  isWedding?: boolean;
  approvedGuestContributions?: WeddingGuestContributionRecord[];
  onClose: () => void;
}

const NO_GUEST_CONTRIBUTIONS: WeddingGuestContributionRecord[] = [];

export function PdfBookExportModal({
  open,
  resourceType,
  resourceId,
  experienceType,
  defaultTitle,
  defaultSubtitle = '',
  isWedding = false,
  approvedGuestContributions = NO_GUEST_CONTRIBUTIONS,
  onClose,
}: PdfBookExportModalProps) {
  const { notify } = useToast();
  useOverlayBack('pdf-book-export-modal', open, onClose);

  const recommendedTemplate = useMemo(
    () => getDefaultPdfTemplateForContext(resourceType, experienceType),
    [resourceType, experienceType]
  );
  const recommendedCategory = useMemo(
    () => getRecommendedPdfCategory(resourceType, experienceType),
    [resourceType, experienceType]
  );

  const [selectedTemplateId, setSelectedTemplateId] = useState<PdfTemplateId>(recommendedTemplate.id);
  const [galleryTab, setGalleryTab] = useState<PdfTemplateCategory | 'all'>(() =>
    recommendedCategory === 'keepsake' ? 'all' : recommendedCategory
  );
  const [coverTitle, setCoverTitle] = useState(defaultTitle);
  const [coverSubtitle, setCoverSubtitle] = useState(defaultSubtitle);
  const [pageSize, setPageSize] = useState<PdfBookExportOptions['pageSize']>('a4');
  const [orientation, setOrientation] = useState<PdfBookExportOptions['orientation']>('portrait');
  const [fontChoice, setFontChoice] = useState<FontChoice>(recommendedTemplate.defaultFont);
  const [photoLayout, setPhotoLayout] = useState<PdfBookExportOptions['photoLayout']>(
    recommendedTemplate.defaultPhotoLayout
  );
  const [backgroundColor, setBackgroundColor] = useState(recommendedTemplate.palette.paper);
  const [textColor, setTextColor] = useState(recommendedTemplate.palette.ink);
  const [accentColor, setAccentColor] = useState(recommendedTemplate.palette.primaryAccent);
  const [includeCaptions, setIncludeCaptions] = useState(true);
  const [includeDates, setIncludeDates] = useState(true);
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [orderMode, setOrderMode] = useState<'chronological' | 'reverse'>('chronological');
  const [includeGuestContributions, setIncludeGuestContributions] = useState(true);
  const [selectedGuestIds, setSelectedGuestIds] = useState<string[]>([]);
  const [showAdvancedColors, setShowAdvancedColors] = useState(false);
  // True once the user edits a color; template clicks then keep those colors.
  const [colorsCustomized, setColorsCustomized] = useState(false);
  const [livePreviewOpen, setLivePreviewOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const applyTemplateDefaults = (tpl: PdfBookTemplateDefinition) => {
    setSelectedTemplateId(tpl.id);
    setFontChoice(tpl.defaultFont);
    setPhotoLayout(tpl.defaultPhotoLayout);
    if (!colorsCustomized) {
      setBackgroundColor(tpl.palette.paper);
      setTextColor(tpl.palette.ink);
      setAccentColor(tpl.palette.primaryAccent);
    }
  };

  useEffect(() => {
    if (!open) {
      setLivePreviewOpen(false);
      return;
    }
    const defTpl = getDefaultPdfTemplateForContext(resourceType, experienceType);
    const recCat = getRecommendedPdfCategory(resourceType, experienceType);
    setSelectedTemplateId(defTpl.id);
    setGalleryTab(recCat === 'keepsake' ? 'all' : recCat);
    setFontChoice(defTpl.defaultFont);
    setPhotoLayout(defTpl.defaultPhotoLayout);
    setBackgroundColor(defTpl.palette.paper);
    setTextColor(defTpl.palette.ink);
    setAccentColor(defTpl.palette.primaryAccent);
    setCoverTitle(defaultTitle);
    setCoverSubtitle(defaultSubtitle);
    setColorsCustomized(false);
    const hasApproved = isWedding && approvedGuestContributions.length > 0;
    setIncludeGuestContributions(hasApproved);
    setSelectedGuestIds(approvedGuestContributions.map((c) => c.id));
    // Reset only when the modal opens. Depending on the props here re-ran this
    // effect on every render and wiped the user's template, fonts, colors and title.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const currentExportOptions = useMemo<PdfBookExportOptions & { includeDates?: boolean }>(
    () => ({
      resourceType,
      resourceId,
      templateId: selectedTemplateId,
      experienceType,
      coverTitle: coverTitle.trim() || defaultTitle || 'STORYNORA Keepsake',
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
    }),
    [
      resourceType,
      resourceId,
      selectedTemplateId,
      experienceType,
      coverTitle,
      defaultTitle,
      coverSubtitle,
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
      orderMode,
      isWedding,
      includeGuestContributions,
      selectedGuestIds,
    ]
  );

  if (!open) return null;

  const activeTemplate = getPdfTemplate(selectedTemplateId);
  const visibleTemplates =
    galleryTab === 'all' ? ALL_PDF_TEMPLATES : getTemplatesForCategory(galleryTab);

  const performDownload = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await exportMemoryBookPdf({
        ...currentExportOptions,
        previewMode: false,
      });
      const safeName = (coverTitle.trim() || 'storynora-book')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${safeName || 'storynora-book'}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      notify('Printable PDF Keepsake Book downloaded.', 'success');
      setLivePreviewOpen(false);
      onClose();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performDownload();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
        onClick={onClose}
      >
        <div
          className="app-surface w-full max-w-5xl max-h-[94dvh] flex flex-col shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div
            className="px-4 sm:px-6 py-4 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <BookOpen className="w-5 h-5 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <div className="min-w-0">
                <h2 className="font-serif-display text-xl sm:text-2xl font-medium truncate" style={{ color: 'var(--app-text)' }}>
                  Create Your Printable PDF Book
                </h2>
                <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                  Choose an illustrated template, preview every real page, and download print-ready PDF
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF Export"
              className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl flex items-center justify-center shrink-0"
              style={{ color: 'var(--app-muted)' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={(e) => void handleExportSubmit(e)} className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Colorful PDF Template Gallery */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold" style={{ color: 'var(--app-text)' }}>
                        Book Template Collection
                      </h3>
                      <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                        Selected: {activeTemplate.name} · {activeTemplate.categoryLabel}
                      </p>
                    </div>

                    <div
                      className="app-scroll-row p-1 rounded-lg border max-w-full"
                      style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                    >
                      {(
                        [
                          { id: 'advent_calendar', label: 'Advent (6)' },
                          { id: 'baby_first_year', label: "Baby's 1st Year (6)" },
                          { id: 'all', label: 'All Styles' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setGalleryTab(tab.id)}
                          className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors"
                          style={
                            galleryTab === tab.id
                              ? { backgroundColor: 'var(--app-surface)', color: 'var(--app-primary)' }
                              : { color: 'var(--app-muted)' }
                          }
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-3">
                    {visibleTemplates.map((tpl) => (
                      <PdfTemplateCoverCard
                        key={tpl.id}
                        template={tpl}
                        selected={tpl.id === selectedTemplateId}
                        sampleTitle={coverTitle || defaultTitle}
                        onSelect={() => applyTemplateDefaults(tpl)}
                        onPreview={() => {
                          applyTemplateDefaults(tpl);
                          setLivePreviewOpen(true);
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Right Column: Book Details & Print Options */}
                <div className="lg:col-span-5 space-y-4">
                  <div
                    className="rounded-2xl border p-4 space-y-4"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                          Selected Design: {activeTemplate.name}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                          {activeTemplate.tagline}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLivePreviewOpen(true)}
                        className="shrink-0 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors hover:opacity-90"
                        style={{
                          borderColor: 'var(--app-primary)',
                          color: 'var(--app-primary)',
                          backgroundColor: 'var(--app-surface)',
                        }}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview My Book</span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                        Cover Title
                      </label>
                      <input
                        type="text"
                        required
                        value={coverTitle}
                        onChange={(e) => setCoverTitle(e.target.value)}
                        className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-base sm:text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                        Cover Subtitle or Dedication (Optional)
                      </label>
                      <input
                        type="text"
                        value={coverSubtitle}
                        onChange={(e) => setCoverSubtitle(e.target.value)}
                        placeholder="Preserved for our family"
                        className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-base sm:text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                          Page Size
                        </label>
                        <select
                          value={pageSize}
                          onChange={(e) => setPageSize(e.target.value as PdfBookExportOptions['pageSize'])}
                          className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                        >
                          <option value="a4">A4 Print</option>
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
                          className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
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
                          className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                        >
                          <option value="cormorant">Editorial Serif</option>
                          <option value="playfair">Classic Heirloom Serif</option>
                          <option value="fraunces">Storybook Serif</option>
                          <option value="lora">Warm Book Serif</option>
                          <option value="outfit">Clean Modern Sans</option>
                          <option value="plus-jakarta">Cheerful Sans</option>
                          <option value="dm-sans">Minimal Scandinavian Sans</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                          Photo Layout
                        </label>
                        <select
                          value={photoLayout}
                          onChange={(e) => setPhotoLayout(e.target.value as PdfBookExportOptions['photoLayout'])}
                          className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                        >
                          <option value="editorial">Editorial Feature</option>
                          <option value="single">Full Page Single</option>
                          <option value="grid">Compact 2-Up Grid</option>
                        </select>
                      </div>

                      <div className="col-span-1 min-[380px]:col-span-2">
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                          Chapter &amp; Entry Order
                        </label>
                        <select
                          value={orderMode}
                          onChange={(e) => setOrderMode(e.target.value as 'chronological' | 'reverse')}
                          className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                        >
                          <option value="chronological">Chronological (Oldest / Day 1 First)</option>
                          <option value="reverse">Reverse Chronological (Newest First)</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1 text-xs" style={{ color: 'var(--app-text)' }}>
                      <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeCaptions}
                          onChange={(e) => setIncludeCaptions(e.target.checked)}
                          style={{ accentColor: 'var(--app-primary)' }}
                        />
                        <span>Captions &amp; Stories</span>
                      </label>
                      <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeDates}
                          onChange={(e) => setIncludeDates(e.target.checked)}
                          style={{ accentColor: 'var(--app-primary)' }}
                        />
                        <span>Include Dates</span>
                      </label>
                      <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includePageNumbers}
                          onChange={(e) => setIncludePageNumbers(e.target.checked)}
                          style={{ accentColor: 'var(--app-primary)' }}
                        />
                        <span>Page Numbers</span>
                      </label>
                    </div>

                    {/* Optional Fine Color Override Toggle */}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAdvancedColors((v) => !v)}
                        className="min-h-[44px] sm:min-h-0 text-xs font-medium flex items-center gap-1.5 hover:underline"
                        style={{ color: 'var(--app-primary)' }}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>{showAdvancedColors ? 'Hide Custom Colors' : 'Customize Paper & Accent Colors'}</span>
                      </button>

                      {showAdvancedColors && (
                        <div className="grid grid-cols-3 gap-3 mt-3">
                          <label className="text-xs font-medium flex flex-col gap-1" style={{ color: 'var(--app-text)' }}>
                            <span>Paper</span>
                            <input
                              type="color"
                              value={backgroundColor}
                              onChange={(e) => {
                                setBackgroundColor(e.target.value);
                                setColorsCustomized(true);
                              }}
                              className="h-9 w-full rounded border cursor-pointer"
                            />
                          </label>
                          <label className="text-xs font-medium flex flex-col gap-1" style={{ color: 'var(--app-text)' }}>
                            <span>Ink</span>
                            <input
                              type="color"
                              value={textColor}
                              onChange={(e) => {
                                setTextColor(e.target.value);
                                setColorsCustomized(true);
                              }}
                              className="h-9 w-full rounded border cursor-pointer"
                            />
                          </label>
                          <label className="text-xs font-medium flex flex-col gap-1" style={{ color: 'var(--app-text)' }}>
                            <span>Accent</span>
                            <input
                              type="color"
                              value={accentColor}
                              onChange={(e) => {
                                setAccentColor(e.target.value);
                                setColorsCustomized(true);
                              }}
                              className="h-9 w-full rounded border cursor-pointer"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>

                  {isWedding && (
                    <div
                      className="rounded-xl border p-3.5 space-y-2.5"
                      style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 text-xs font-medium cursor-pointer" style={{ color: 'var(--app-text)' }}>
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
                            className="min-h-[44px] sm:min-h-0 px-2 text-[11px] font-medium hover:underline"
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
            </div>

            {/* Footer Action Bar */}
            <div
              className="px-4 sm:px-6 py-3.5 pb-safe border-t app-btn-row app-mobile-stack sm:justify-between"
              style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>

              <div className="app-btn-row app-mobile-stack sm:ml-auto">
                <button
                  type="button"
                  onClick={() => setLivePreviewOpen(true)}
                  className="app-btn-secondary min-h-[44px] px-3.5 sm:px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 sm:whitespace-nowrap"
                >
                  <Eye className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                  <span>Preview My Book</span>
                </button>

                <button
                  type="submit"
                  disabled={exporting}
                  className="app-btn-primary min-h-[44px] px-4 sm:px-5 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 sm:whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{exporting ? 'Generating PDF Book...' : 'Generate & Download PDF'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Real-PDF Live Interactive Book Preview */}
      <LiveBookPreviewModal
        open={livePreviewOpen}
        exportOptions={currentExportOptions}
        selectedTemplateId={selectedTemplateId}
        onSelectTemplate={(tpl) => applyTemplateDefaults(tpl)}
        onDownloadPdf={performDownload}
        downloading={exporting}
        onClose={() => setLivePreviewOpen(false)}
      />
    </>
  );
}
