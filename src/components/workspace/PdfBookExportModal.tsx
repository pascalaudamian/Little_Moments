import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkCheck,
  BookOpen,
  Check,
  Download,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Image as ImageIcon,
  Layers,
  RotateCcw,
  Save,
  Settings2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  ExperienceType,
  FontChoice,
  PdfBookExportOptions,
  PdfBookPageOverride,
  PdfBookStudioItem,
  PdfBookStudioPhotoOption,
  PdfCoverCropConfig,
  PdfTemplateCategory,
  PdfTemplateId,
  ResourceType,
  WeddingGuestContributionRecord,
} from '../../types/calendar';
import {
  exportMemoryBookPdf,
  fetchPdfBookDraft,
  savePdfBookDraft,
} from '../../lib/api';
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
import { PdfCoverCropper } from './PdfCoverCropper';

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

interface EditableBookPage {
  key: string;
  defaultTitle: string;
  defaultCaption: string;
  defaultBody: string;
  dateLabel: string;
  badgeLabel?: string;
  chapterTitle?: string;
  thumbnailUrl: string | null;
  included: boolean;
  title: string;
  caption: string;
}

type StudioTabId = 'cover' | 'pages' | 'layout';

const NO_GUEST_CONTRIBUTIONS: WeddingGuestContributionRecord[] = [];
const DEFAULT_COVER_CROP: PdfCoverCropConfig = { focalX: 0.5, focalY: 0.5, zoom: 1 };

function buildEditablePages(
  items: PdfBookStudioItem[],
  overrides?: PdfBookPageOverride[] | null
): EditableBookPage[] {
  const byKey = new Map(items.map((item) => [item.key, item]));
  const result: EditableBookPage[] = [];
  const used = new Set<string>();

  if (Array.isArray(overrides) && overrides.length > 0) {
    const sortedOverrides = [...overrides].sort(
      (a, b) => (a.order ?? 9999) - (b.order ?? 9999)
    );
    for (const ov of sortedOverrides) {
      const item = byKey.get(ov.key);
      if (!item || used.has(item.key)) continue;
      used.add(item.key);
      result.push({
        key: item.key,
        defaultTitle: item.defaultTitle,
        defaultCaption: item.defaultCaption,
        defaultBody: item.defaultBody,
        dateLabel: item.dateLabel,
        badgeLabel: item.badgeLabel,
        chapterTitle: item.chapterTitle,
        thumbnailUrl: item.thumbnailUrl || item.previewUrl,
        included: ov.included !== false,
        title:
          ov.title !== undefined && ov.title.trim().length > 0
            ? ov.title
            : item.defaultTitle,
        caption: ov.caption !== undefined ? ov.caption : item.defaultCaption,
      });
    }
  }

  for (const item of items) {
    if (used.has(item.key)) continue;
    result.push({
      key: item.key,
      defaultTitle: item.defaultTitle,
      defaultCaption: item.defaultCaption,
      defaultBody: item.defaultBody,
      dateLabel: item.dateLabel,
      badgeLabel: item.badgeLabel,
      chapterTitle: item.chapterTitle,
      thumbnailUrl: item.thumbnailUrl || item.previewUrl,
      included: true,
      title: item.defaultTitle,
      caption: item.defaultCaption,
    });
  }

  return result;
}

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

  const [studioTab, setStudioTab] = useState<StudioTabId>('cover');
  const [selectedTemplateId, setSelectedTemplateId] = useState<PdfTemplateId>(recommendedTemplate.id);
  const [galleryTab, setGalleryTab] = useState<PdfTemplateCategory | 'all'>(() =>
    recommendedCategory === 'keepsake' ? 'all' : recommendedCategory
  );
  const [coverTitle, setCoverTitle] = useState(defaultTitle);
  const [coverSubtitle, setCoverSubtitle] = useState(defaultSubtitle);
  const [dedicationText, setDedicationText] = useState('');
  const [coverPhotoKey, setCoverPhotoKey] = useState<string | null>(null);
  const [coverCrop, setCoverCrop] = useState<PdfCoverCropConfig>(DEFAULT_COVER_CROP);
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
  const [colorsCustomized, setColorsCustomized] = useState(false);

  const [studioLoading, setStudioLoading] = useState(false);
  const [canSaveDraft, setCanSaveDraft] = useState(false);
  const [studioItems, setStudioItems] = useState<PdfBookStudioItem[]>([]);
  const [studioPhotos, setStudioPhotos] = useState<PdfBookStudioPhotoOption[]>([]);
  const [editablePages, setEditablePages] = useState<EditableBookPage[]>([]);
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [livePreviewOpen, setLivePreviewOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const markDirty = () => {
    setHasUnsavedChanges(true);
  };

  const applyTemplateDefaults = (tpl: PdfBookTemplateDefinition) => {
    setSelectedTemplateId(tpl.id);
    setFontChoice(tpl.defaultFont);
    setPhotoLayout(tpl.defaultPhotoLayout);
    if (!colorsCustomized) {
      setBackgroundColor(tpl.palette.paper);
      setTextColor(tpl.palette.ink);
      setAccentColor(tpl.palette.primaryAccent);
    }
    markDirty();
  };

  useEffect(() => {
    if (!open) {
      setLivePreviewOpen(false);
      return;
    }

    const defTpl = getDefaultPdfTemplateForContext(resourceType, experienceType);
    const recCat = getRecommendedPdfCategory(resourceType, experienceType);
    setStudioTab('cover');
    setSelectedTemplateId(defTpl.id);
    setGalleryTab(recCat === 'keepsake' ? 'all' : recCat);
    setFontChoice(defTpl.defaultFont);
    setPhotoLayout(defTpl.defaultPhotoLayout);
    setBackgroundColor(defTpl.palette.paper);
    setTextColor(defTpl.palette.ink);
    setAccentColor(defTpl.palette.primaryAccent);
    setCoverTitle(defaultTitle);
    setCoverSubtitle(defaultSubtitle);
    setDedicationText('');
    setCoverPhotoKey(null);
    setCoverCrop(DEFAULT_COVER_CROP);
    setOrderMode('chronological');
    setIncludeCaptions(true);
    setIncludeDates(true);
    setIncludePageNumbers(true);
    setColorsCustomized(false);
    setLastSavedAt(null);
    setHasUnsavedChanges(false);

    const hasApproved = isWedding && approvedGuestContributions.length > 0;
    setIncludeGuestContributions(hasApproved);
    setSelectedGuestIds(approvedGuestContributions.map((c) => c.id));

    const controller = new AbortController();
    let cancelled = false;

    const loadStudioDraft = async () => {
      setStudioLoading(true);
      try {
        const res = await fetchPdfBookDraft(resourceType, resourceId, {
          signal: controller.signal,
        });
        if (cancelled) return;
        setCanSaveDraft(Boolean(res.canSaveDraft));
        setStudioItems(res.items || []);
        setStudioPhotos(res.photos || []);

        if (res.draft) {
          const d = res.draft;
          const tpl = getPdfTemplate(d.templateId);
          setSelectedTemplateId(tpl.id);
          setCoverTitle(d.coverTitle || res.defaults.coverTitle || defaultTitle);
          setCoverSubtitle(d.coverSubtitle ?? res.defaults.coverSubtitle ?? defaultSubtitle);
          setDedicationText(d.dedicationText || '');
          setCoverPhotoKey(d.coverPhotoKey || null);
          setCoverCrop(d.coverCrop || DEFAULT_COVER_CROP);
          setPageSize(d.pageSize || 'a4');
          setOrientation(d.orientation || 'portrait');
          setFontChoice(d.fontChoice || tpl.defaultFont);
          setPhotoLayout(d.photoLayout || tpl.defaultPhotoLayout);
          const nextBg = d.backgroundColor || tpl.palette.paper;
          const nextText = d.textColor || tpl.palette.ink;
          const nextAccent = d.accentColor || tpl.palette.primaryAccent;
          setBackgroundColor(nextBg);
          setTextColor(nextText);
          setAccentColor(nextAccent);
          setColorsCustomized(
            nextBg.toLowerCase() !== tpl.palette.paper.toLowerCase() ||
              nextText.toLowerCase() !== tpl.palette.ink.toLowerCase() ||
              nextAccent.toLowerCase() !== tpl.palette.primaryAccent.toLowerCase()
          );
          setIncludeCaptions(d.includeCaptions !== false);
          setIncludeDates(d.includeDates !== false);
          setIncludePageNumbers(d.includePageNumbers !== false);
          setOrderMode(d.orderMode === 'reverse' ? 'reverse' : 'chronological');
          if (isWedding) {
            setIncludeGuestContributions(d.includeGuestContributions !== false);
            if (Array.isArray(d.selectedGuestContributionIds) && d.selectedGuestContributionIds.length > 0) {
              setSelectedGuestIds(d.selectedGuestContributionIds);
            }
          }
          setEditablePages(buildEditablePages(res.items || [], d.pageOverrides));
          setLastSavedAt(d.updatedAt || null);
          setHasUnsavedChanges(false);
        } else {
          setEditablePages(buildEditablePages(res.items || [], null));
          if (res.photos && res.photos.length > 0) {
            setCoverPhotoKey(res.photos[0].key);
          }
        }
      } catch (err) {
        if (!cancelled && (err as Error)?.name !== 'AbortError') {
          setCanSaveDraft(false);
          setStudioItems([]);
          setStudioPhotos([]);
          setEditablePages([]);
        }
      } finally {
        if (!cancelled) {
          setStudioLoading(false);
        }
      }
    };

    void loadStudioDraft();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // Hydrate cleanly when the modal opens for a specific resource.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resourceType, resourceId]);

  const pageOverridesPayload = useMemo<PdfBookPageOverride[]>(() => {
    return editablePages.map((p, idx) => {
      const ov: PdfBookPageOverride = {
        key: p.key,
        included: p.included,
        order: idx,
      };
      if (p.title.trim() !== p.defaultTitle.trim()) {
        ov.title = p.title.trim();
      }
      if (p.caption.trim() !== p.defaultCaption.trim()) {
        ov.caption = p.caption.trim();
      }
      return ov;
    });
  }, [editablePages]);

  const currentExportOptions = useMemo<PdfBookExportOptions & { includeDates?: boolean }>(
    () => ({
      resourceType,
      resourceId,
      templateId: selectedTemplateId,
      experienceType,
      coverTitle: coverTitle.trim() || defaultTitle || 'STORYNORA Keepsake',
      coverSubtitle: coverSubtitle.trim() || undefined,
      dedicationText: dedicationText.trim() || undefined,
      coverPhotoKey,
      coverCrop,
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
      pageOverrides: pageOverridesPayload.length > 0 ? pageOverridesPayload : undefined,
    }),
    [
      resourceType,
      resourceId,
      selectedTemplateId,
      experienceType,
      coverTitle,
      defaultTitle,
      coverSubtitle,
      dedicationText,
      coverPhotoKey,
      coverCrop,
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
      pageOverridesPayload,
    ]
  );

  if (!open) return null;

  const activeTemplate = getPdfTemplate(selectedTemplateId);
  const visibleTemplates =
    galleryTab === 'all' ? ALL_PDF_TEMPLATES : getTemplatesForCategory(galleryTab);
  const includedCount = editablePages.filter((p) => p.included).length;

  const movePage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= editablePages.length || fromIndex === toIndex) return;
    setEditablePages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    markDirty();
  };

  const applySortDirection = (nextMode: 'chronological' | 'reverse') => {
    setOrderMode(nextMode);
    if (studioItems.length > 0) {
      const orderedItems = nextMode === 'reverse' ? [...studioItems].reverse() : [...studioItems];
      setEditablePages((prev) => {
        const prevMap = new Map(prev.map((p) => [p.key, p]));
        return orderedItems.map((item) => {
          const existing = prevMap.get(item.key);
          return (
            existing || {
              key: item.key,
              defaultTitle: item.defaultTitle,
              defaultCaption: item.defaultCaption,
              defaultBody: item.defaultBody,
              dateLabel: item.dateLabel,
              badgeLabel: item.badgeLabel,
              chapterTitle: item.chapterTitle,
              thumbnailUrl: item.thumbnailUrl || item.previewUrl,
              included: true,
              title: item.defaultTitle,
              caption: item.defaultCaption,
            }
          );
        });
      });
    }
    markDirty();
  };

  const resetPagesToDefault = () => {
    setOrderMode('chronological');
    setEditablePages(buildEditablePages(studioItems, null));
    markDirty();
  };

  const persistDraft = async (silent = false): Promise<boolean> => {
    if (!canSaveDraft || savingDraft) return false;
    setSavingDraft(true);
    try {
      const res = await savePdfBookDraft({
        resourceType,
        resourceId,
        templateId: selectedTemplateId,
        coverTitle: coverTitle.trim() || defaultTitle,
        coverSubtitle: coverSubtitle.trim(),
        dedicationText: dedicationText.trim(),
        coverPhotoKey,
        coverCrop,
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
        includeGuestContributions,
        selectedGuestContributionIds: selectedGuestIds,
        pageOverrides: pageOverridesPayload,
      });
      setLastSavedAt(res.draft.updatedAt);
      setHasUnsavedChanges(false);
      if (!silent) {
        notify('Book layout, cover crop & page edits saved for this album.', 'success');
      }
      return true;
    } catch (err) {
      if (!silent) {
        notify((err as Error).message || 'Could not save book draft.', 'error');
      }
      return false;
    } finally {
      setSavingDraft(false);
    }
  };

  const performDownload = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      if (canSaveDraft && hasUnsavedChanges) {
        await persistDraft(true);
      }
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
          className="app-surface w-full max-w-6xl max-h-[94dvh] flex flex-col shadow-2xl overflow-hidden"
          data-testid="pdf-book-studio-modal"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div
            className="px-4 sm:px-6 py-3.5 sm:py-4 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <BookOpen className="w-5 h-5 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif-display text-lg sm:text-2xl font-medium truncate" style={{ color: 'var(--app-text)' }}>
                    Interactive PDF Book Studio
                  </h2>
                  {lastSavedAt && !hasUnsavedChanges && (
                    <span
                      data-testid="pdf-draft-saved-badge"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--app-primary) 12%, transparent)',
                        color: 'var(--app-primary)',
                      }}
                    >
                      <BookmarkCheck className="w-3 h-3 shrink-0" />
                      <span>Draft saved</span>
                    </span>
                  )}
                </div>
                <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                  Crop your cover portrait, reorder pages, customize captions &amp; preview real print pages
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

          {/* Studio Mode Tabs */}
          <div
            className="px-4 sm:px-6 py-2 border-b flex items-center justify-between gap-2 overflow-x-auto"
            style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
          >
            <div className="app-scroll-row p-1 rounded-xl border w-full sm:w-auto" style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface)' }}>
              {(
                [
                  { id: 'cover', label: 'Cover & Style', icon: ImageIcon },
                  {
                    id: 'pages',
                    label:
                      editablePages.length > 0
                        ? `Pages & Captions (${includedCount}/${editablePages.length})`
                        : 'Pages & Captions',
                    icon: Layers,
                  },
                  { id: 'layout', label: 'Print & Layout', icon: Settings2 },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = studioTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`studio-tab-${tab.id}`}
                    onClick={() => setStudioTab(tab.id)}
                    className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    style={
                      active
                        ? { backgroundColor: 'var(--app-primary)', color: '#fff' }
                        : { color: 'var(--app-text)' }
                    }
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {studioLoading && (
              <span className="text-[11px] whitespace-nowrap shrink-0" style={{ color: 'var(--app-muted)' }}>
                Loading studio draft...
              </span>
            )}
          </div>

          <form onSubmit={(e) => void handleExportSubmit(e)} className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {/* TAB 1: COVER PHOTO CROPPER, TITLES & TEMPLATE GALLERY */}
              {studioTab === 'cover' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Cover Details & Interactive Cover Cropper */}
                  <div className="lg:col-span-5 space-y-4">
                    <div
                      className="rounded-2xl border p-3.5 sm:p-4 space-y-3.5"
                      style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                            {activeTemplate.name}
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
                          <span>Preview Book</span>
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                          Cover Title
                        </label>
                        <input
                          type="text"
                          required
                          data-testid="pdf-cover-title-input"
                          value={coverTitle}
                          onChange={(e) => {
                            setCoverTitle(e.target.value);
                            markDirty();
                          }}
                          className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-base sm:text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                          Cover Subtitle (Optional)
                        </label>
                        <input
                          type="text"
                          data-testid="pdf-cover-subtitle-input"
                          value={coverSubtitle}
                          onChange={(e) => {
                            setCoverSubtitle(e.target.value);
                            markDirty();
                          }}
                          placeholder="Preserved for our family"
                          className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-base sm:text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                          Intro Page Dedication Note (Optional)
                        </label>
                        <textarea
                          rows={2}
                          data-testid="pdf-dedication-input"
                          value={dedicationText}
                          onChange={(e) => {
                            setDedicationText(e.target.value);
                            markDirty();
                          }}
                          placeholder="Write a personal keepsake dedication printed on Page 2..."
                          className="app-input w-full px-3.5 py-2 text-base sm:text-sm resize-y"
                        />
                      </div>
                    </div>

                    <PdfCoverCropper
                      photos={studioPhotos}
                      selectedPhotoKey={coverPhotoKey}
                      crop={coverCrop}
                      accentColor={accentColor}
                      onSelectPhoto={(key) => {
                        setCoverPhotoKey(key);
                        setCoverCrop(DEFAULT_COVER_CROP);
                        markDirty();
                      }}
                      onChangeCrop={(next) => {
                        setCoverCrop(next);
                        markDirty();
                      }}
                    />
                  </div>

                  {/* Right Column: Illustrated PDF Template Collection */}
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
                </div>
              )}

              {/* TAB 2: PAGE ORDER, INCLUSION TOGGLES & PER-PAGE CAPTIONS */}
              {studioTab === 'pages' && (
                <div className="space-y-4">
                  <div
                    className="rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                  >
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold flex items-center gap-1.5" style={{ color: 'var(--app-text)' }}>
                        <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                        <span>Arrange Pages &amp; Edit Keepsake Captions</span>
                      </h3>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
                        Use the Up/Down buttons or drag handles to reorder. Captions and titles edit only this book draft without changing your original memories.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => applySortDirection('chronological')}
                        className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium"
                        style={
                          orderMode === 'chronological'
                            ? {
                                borderColor: 'var(--app-primary)',
                                color: 'var(--app-primary)',
                                backgroundColor: 'var(--app-surface)',
                              }
                            : {
                                borderColor: 'var(--app-border)',
                                color: 'var(--app-text)',
                                backgroundColor: 'var(--app-surface)',
                              }
                        }
                      >
                        Oldest First
                      </button>
                      <button
                        type="button"
                        onClick={() => applySortDirection('reverse')}
                        className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium"
                        style={
                          orderMode === 'reverse'
                            ? {
                                borderColor: 'var(--app-primary)',
                                color: 'var(--app-primary)',
                                backgroundColor: 'var(--app-surface)',
                              }
                            : {
                                borderColor: 'var(--app-border)',
                                color: 'var(--app-text)',
                                backgroundColor: 'var(--app-surface)',
                              }
                        }
                      >
                        Newest First
                      </button>
                      <button
                        type="button"
                        onClick={resetPagesToDefault}
                        className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5"
                        style={{
                          borderColor: 'var(--app-border)',
                          backgroundColor: 'var(--app-surface)',
                          color: 'var(--app-text)',
                        }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>

                  {editablePages.length === 0 ? (
                    <div
                      className="rounded-2xl border p-8 text-center space-y-2"
                      style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                    >
                      <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                        {studioLoading
                          ? 'Loading album pages...'
                          : 'No unlocked memories or photos are ready to arrange yet.'}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                        You can still customize your cover style and generate a keepsake starter PDF.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3" data-testid="studio-pages-list">
                      {editablePages.map((item, idx) => (
                        <div
                          key={item.key}
                          draggable
                          onDragStart={() => setDraggedKey(item.key)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (!draggedKey || draggedKey === item.key) return;
                            const fromIdx = editablePages.findIndex((p) => p.key === draggedKey);
                            if (fromIdx !== -1) movePage(fromIdx, idx);
                            setDraggedKey(null);
                          }}
                          onDragEnd={() => setDraggedKey(null)}
                          data-testid={`studio-page-row-${item.key}`}
                          className={`rounded-2xl border p-3 sm:p-4 transition-opacity ${
                            item.included ? 'opacity-100' : 'opacity-60'
                          }`}
                          style={{
                            borderColor: 'var(--app-border)',
                            backgroundColor: 'var(--app-background)',
                          }}
                        >
                          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-start">
                            {/* Left: Drag Handle + Order Pill + Thumbnail */}
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span
                                className="hidden sm:flex min-h-[36px] min-w-[28px] items-center justify-center cursor-grab active:cursor-grabbing opacity-60"
                                title="Drag to reorder"
                              >
                                <GripVertical className="w-4 h-4" />
                              </span>

                              <span
                                className="px-2 py-1 rounded-lg text-xs font-bold tabular-nums shrink-0"
                                style={{
                                  backgroundColor: 'var(--app-surface)',
                                  border: '1px solid var(--app-border)',
                                  color: 'var(--app-primary)',
                                }}
                              >
                                #{idx + 1}
                              </span>

                              {item.thumbnailUrl ? (
                                <img
                                  src={item.thumbnailUrl}
                                  alt={item.title}
                                  className="w-16 h-12 rounded-lg object-cover border shrink-0 bg-black/5"
                                  style={{ borderColor: 'var(--app-border)' }}
                                  loading="lazy"
                                />
                              ) : (
                                <div
                                  className="w-16 h-12 rounded-lg border shrink-0 flex items-center justify-center"
                                  style={{
                                    borderColor: 'var(--app-border)',
                                    backgroundColor: 'var(--app-surface)',
                                  }}
                                >
                                  <FileText className="w-4 h-4 opacity-50" />
                                </div>
                              )}

                              <div className="min-w-0 sm:hidden flex-1">
                                {(item.badgeLabel || item.dateLabel) && (
                                  <p className="text-[11px] font-medium truncate" style={{ color: 'var(--app-muted)' }}>
                                    {[item.badgeLabel, item.dateLabel].filter(Boolean).join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Center: Editable Title & Caption */}
                            <div className="flex-1 min-w-0 space-y-2">
                              {(item.badgeLabel || item.dateLabel || item.chapterTitle) && (
                                <div className="hidden sm:flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--app-muted)' }}>
                                  {item.badgeLabel && (
                                    <span className="font-semibold" style={{ color: 'var(--app-primary)' }}>
                                      {item.badgeLabel}
                                    </span>
                                  )}
                                  {item.chapterTitle && <span>{item.chapterTitle}</span>}
                                  {item.dateLabel && <span>{item.dateLabel}</span>}
                                </div>
                              )}

                              <div className="grid grid-cols-1 gap-2">
                                <input
                                  type="text"
                                  value={item.title}
                                  aria-label={`Page ${idx + 1} title`}
                                  data-testid={`studio-page-title-${item.key}`}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEditablePages((prev) =>
                                      prev.map((p) => (p.key === item.key ? { ...p, title: val } : p))
                                    );
                                    markDirty();
                                  }}
                                  placeholder="Page heading"
                                  className="app-input w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-base sm:text-sm font-medium"
                                />
                                <textarea
                                  rows={2}
                                  value={item.caption}
                                  aria-label={`Page ${idx + 1} caption`}
                                  data-testid={`studio-page-caption-${item.key}`}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEditablePages((prev) =>
                                      prev.map((p) => (p.key === item.key ? { ...p, caption: val } : p))
                                    );
                                    markDirty();
                                  }}
                                  placeholder="Add or customize the caption printed beneath this memory..."
                                  className="app-input w-full px-3 py-1.5 text-base sm:text-sm resize-y"
                                />
                              </div>
                            </div>

                            {/* Right: Mobile-First >=44px Reorder & Include Controls */}
                            <div className="flex flex-wrap sm:flex-col items-center justify-between sm:items-end gap-2 shrink-0 pt-1 sm:pt-0">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => movePage(idx, idx - 1)}
                                  aria-label={`Move ${item.title} up`}
                                  data-testid={`studio-page-up-${item.key}`}
                                  className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center disabled:opacity-35"
                                  style={{
                                    borderColor: 'var(--app-border)',
                                    backgroundColor: 'var(--app-surface)',
                                    color: 'var(--app-text)',
                                  }}
                                >
                                  <ArrowUp className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === editablePages.length - 1}
                                  onClick={() => movePage(idx, idx + 1)}
                                  aria-label={`Move ${item.title} down`}
                                  data-testid={`studio-page-down-${item.key}`}
                                  className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center disabled:opacity-35"
                                  style={{
                                    borderColor: 'var(--app-border)',
                                    backgroundColor: 'var(--app-surface)',
                                    color: 'var(--app-text)',
                                  }}
                                >
                                  <ArrowDown className="w-4 h-4" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  setEditablePages((prev) =>
                                    prev.map((p) =>
                                      p.key === item.key ? { ...p, included: !p.included } : p
                                    )
                                  );
                                  markDirty();
                                }}
                                data-testid={`studio-page-toggle-${item.key}`}
                                className="min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                                style={
                                  item.included
                                    ? {
                                        borderColor: 'var(--app-primary)',
                                        backgroundColor: 'var(--app-surface)',
                                        color: 'var(--app-primary)',
                                      }
                                    : {
                                        borderColor: 'var(--app-border)',
                                        backgroundColor: 'var(--app-surface)',
                                        color: 'var(--app-muted)',
                                      }
                                }
                              >
                                {item.included ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Included</span>
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5" />
                                    <span>Hidden</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: PAPER SIZE, TYPOGRAPHY, PHOTO LAYOUT, COLORS & WEDDING GUESTBOOK */}
              {studioTab === 'layout' && (
                <div className="max-w-3xl mx-auto space-y-5">
                  <div
                    className="rounded-2xl border p-4 sm:p-5 space-y-4"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                  >
                    <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                          Page Size
                        </label>
                        <select
                          value={pageSize}
                          onChange={(e) => {
                            setPageSize(e.target.value as PdfBookExportOptions['pageSize']);
                            markDirty();
                          }}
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
                          onChange={(e) => {
                            setOrientation(e.target.value as PdfBookExportOptions['orientation']);
                            markDirty();
                          }}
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
                          onChange={(e) => {
                            setFontChoice(e.target.value as FontChoice);
                            markDirty();
                          }}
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
                          onChange={(e) => {
                            setPhotoLayout(e.target.value as PdfBookExportOptions['photoLayout']);
                            markDirty();
                          }}
                          className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                        >
                          <option value="editorial">Editorial Feature</option>
                          <option value="single">Full Page Single</option>
                          <option value="grid">Compact 2-Up Grid</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs" style={{ color: 'var(--app-text)' }}>
                      <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeCaptions}
                          onChange={(e) => {
                            setIncludeCaptions(e.target.checked);
                            markDirty();
                          }}
                          style={{ accentColor: 'var(--app-primary)' }}
                        />
                        <span>Captions &amp; Stories</span>
                      </label>
                      <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeDates}
                          onChange={(e) => {
                            setIncludeDates(e.target.checked);
                            markDirty();
                          }}
                          style={{ accentColor: 'var(--app-primary)' }}
                        />
                        <span>Include Dates</span>
                      </label>
                      <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includePageNumbers}
                          onChange={(e) => {
                            setIncludePageNumbers(e.target.checked);
                            markDirty();
                          }}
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
                                markDirty();
                              }}
                              className="h-10 w-full rounded border cursor-pointer"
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
                                markDirty();
                              }}
                              className="h-10 w-full rounded border cursor-pointer"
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
                                markDirty();
                              }}
                              className="h-10 w-full rounded border cursor-pointer"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>

                  {isWedding && (
                    <div
                      className="rounded-2xl border p-4 space-y-2.5"
                      style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 text-xs font-medium cursor-pointer" style={{ color: 'var(--app-text)' }}>
                          <input
                            type="checkbox"
                            checked={includeGuestContributions}
                            disabled={approvedGuestContributions.length === 0}
                            onChange={(e) => {
                              setIncludeGuestContributions(e.target.checked);
                              markDirty();
                            }}
                            style={{ accentColor: 'var(--app-primary)' }}
                          />
                          <span>
                            Include Approved Wedding Guestbook ({approvedGuestContributions.length})
                          </span>
                        </label>
                        {includeGuestContributions && approvedGuestContributions.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedGuestIds((prev) =>
                                prev.length === approvedGuestContributions.length
                                  ? []
                                  : approvedGuestContributions.map((c) => c.id)
                              );
                              markDirty();
                            }}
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
                          <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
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
                                      markDirty();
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
              )}
            </div>

            {/* Footer Action Bar */}
            <div
              className="px-4 sm:px-6 py-3.5 pb-safe border-t flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
              style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="app-btn-secondary w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:ml-auto">
                {canSaveDraft && (
                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={() => void persistDraft(false)}
                    data-testid="save-pdf-draft-btn"
                    className="app-btn-secondary w-full sm:w-auto min-h-[44px] px-3.5 sm:px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 sm:whitespace-nowrap"
                  >
                    <Save className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                    <span>
                      {savingDraft
                        ? 'Saving Draft...'
                        : hasUnsavedChanges || !lastSavedAt
                          ? 'Save Draft'
                          : 'Draft Saved'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setLivePreviewOpen(true)}
                  data-testid="preview-pdf-book-btn"
                  className="app-btn-secondary w-full sm:w-auto min-h-[44px] px-3.5 sm:px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 sm:whitespace-nowrap"
                >
                  <Eye className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                  <span>Preview My Book</span>
                </button>

                <button
                  type="submit"
                  disabled={exporting}
                  data-testid="download-pdf-book-btn"
                  className="app-btn-primary w-full sm:w-auto min-h-[44px] px-4 sm:px-5 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 sm:whitespace-nowrap"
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
