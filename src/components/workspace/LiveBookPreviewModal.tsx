import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minimize2,
  Palette,
  RefreshCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PdfBookExportOptions, PdfTemplateId } from '../../types/calendar';
import {
  ALL_PDF_TEMPLATES,
  getPdfTemplate,
  getTemplatesForCategory,
  type PdfBookTemplateDefinition,
} from '../../lib/pdfTemplates';
import { exportMemoryBookPdf } from '../../lib/api';
import { useOverlayBack } from '../../lib/overlayHistory';
import { PdfTemplateCoverCard } from './PdfTemplateCoverCard';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface LiveBookPreviewModalProps {
  open: boolean;
  exportOptions: PdfBookExportOptions & { includeDates?: boolean };
  selectedTemplateId: PdfTemplateId;
  onSelectTemplate: (template: PdfBookTemplateDefinition) => void;
  onDownloadPdf: () => Promise<void>;
  downloading?: boolean;
  onClose: () => void;
}

type ZoomMode = 'fit-page' | 'fit-width' | 'custom';

export function LiveBookPreviewModal({
  open,
  exportOptions,
  selectedTemplateId,
  onSelectTemplate,
  onDownloadPdf,
  downloading = false,
  onClose,
}: LiveBookPreviewModalProps) {
  useOverlayBack('live-pdf-book-preview', open, onClose);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastFetchedKeyRef = useRef<string>('');

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [renderingPage, setRenderingPage] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-page');
  const [customZoom, setCustomZoom] = useState(1);
  const [effectiveZoomPct, setEffectiveZoomPct] = useState(100);
  const [stageSize, setStageSize] = useState({ width: 820, height: 640 });

  const [showThumbnails, setShowThumbnails] = useState(true);
  const [showTemplateDrawer, setShowTemplateDrawer] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [templateTab, setTemplateTab] = useState<'advent_calendar' | 'baby_first_year' | 'all'>(() =>
    exportOptions.resourceType === 'calendar'
      ? 'advent_calendar'
      : exportOptions.experienceType === 'baby_first_year'
        ? 'baby_first_year'
        : 'all'
  );
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});

  const activeTemplate = useMemo(() => getPdfTemplate(selectedTemplateId), [selectedTemplateId]);

  const requestKey = useMemo(
    () =>
      JSON.stringify({
        ...exportOptions,
        templateId: selectedTemplateId,
      }),
    [exportOptions, selectedTemplateId]
  );

  // Track viewport / stage container size so Fit-Page & Fit-Width compute crisp scales
  useEffect(() => {
    if (!open || !stageRef.current) return;
    const el = stageRef.current;
    const updateSize = () => {
      setStageSize({
        width: Math.max(260, el.clientWidth - 32),
        height: Math.max(260, el.clientHeight - 32),
      });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, showThumbnails, showTemplateDrawer]);

  // Listen for browser fullscreen exit
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Fetch & parse real PDF bytes when modal opens or template/options change
  useEffect(() => {
    if (!open) {
      lastFetchedKeyRef.current = '';
      if (loadingTaskRef.current) {
        void loadingTaskRef.current.destroy();
        loadingTaskRef.current = null;
      }
      setPdfDoc((prev) => {
        if (prev) void prev.cleanup();
        return null;
      });
      setThumbnails({});
      setTotalPages(0);
      setCurrentPage(1);
      setErrorMsg(null);
      return;
    }

    const combinedKey = `${requestKey}::r${retryCounter}`;
    if (lastFetchedKeyRef.current === combinedKey) return;
    lastFetchedKeyRef.current = combinedKey;

    const controller = new AbortController();
    let cancelled = false;

    const loadPreviewPdf = async () => {
      setLoadingPdf(true);
      setErrorMsg(null);
      setThumbnails({});

      try {
        const blob = await exportMemoryBookPdf(
          {
            ...exportOptions,
            templateId: selectedTemplateId,
            previewMode: true,
          },
          { signal: controller.signal }
        );
        if (cancelled) return;

        const arrayBuffer = await blob.arrayBuffer();
        if (cancelled) return;

        if (loadingTaskRef.current) {
          void loadingTaskRef.current.destroy();
          loadingTaskRef.current = null;
        }
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
        });
        loadingTaskRef.current = loadingTask;
        const loadedDoc = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }

        setPdfDoc((prev) => {
          if (prev && prev !== loadedDoc) void prev.cleanup();
          return loadedDoc;
        });
        setTotalPages(loadedDoc.numPages);
        setCurrentPage((prev) => Math.min(Math.max(1, prev), loadedDoc.numPages));
      } catch (err) {
        if (cancelled || (err as Error)?.name === 'AbortError') return;
        lastFetchedKeyRef.current = '';
        setErrorMsg((err as Error).message || 'Could not generate book preview.');
      } finally {
        if (!cancelled) {
          setLoadingPdf(false);
        }
      }
    };

    void loadPreviewPdf();
    return () => {
      cancelled = true;
      controller.abort();
      if (loadingTaskRef.current) {
        void loadingTaskRef.current.destroy();
        loadingTaskRef.current = null;
      }
    };
  }, [open, requestKey, retryCounter, exportOptions, selectedTemplateId]);

  // Render active central page onto high-DPI canvas
  useEffect(() => {
    if (!open || !pdfDoc || currentPage < 1 || currentPage > pdfDoc.numPages) return;
    const canvas = mainCanvasRef.current;
    if (!canvas) return;

    let cancelled = false;

    const renderActivePage = async () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
      setRenderingPage(true);
      try {
        const page = await pdfDoc.getPage(currentPage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        let cssScale = customZoom;
        if (zoomMode === 'fit-page') {
          cssScale = Math.min(
            stageSize.width / baseViewport.width,
            stageSize.height / baseViewport.height
          );
        } else if (zoomMode === 'fit-width') {
          cssScale = stageSize.width / baseViewport.width;
        }
        cssScale = Math.max(0.35, Math.min(3.0, cssScale));
        setEffectiveZoomPct(Math.round(cssScale * 100));

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const cssWidth = Math.floor(baseViewport.width * cssScale);
        const cssHeight = Math.floor(baseViewport.height * cssScale);
        const renderViewport = page.getViewport({ scale: cssScale * dpr });

        canvas.width = Math.max(1, Math.floor(renderViewport.width));
        canvas.height = Math.max(1, Math.floor(renderViewport.height));
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const task = page.render({
          canvasContext: ctx,
          viewport: renderViewport,
          canvas,
        });
        renderTaskRef.current = task;
        await task.promise;
      } catch (err) {
        if ((err as { name?: string })?.name !== 'RenderingCancelledException') {
          // Non-fatal render glitch ignored cleanly
        }
      } finally {
        if (!cancelled) {
          setRenderingPage(false);
        }
      }
    };

    void renderActivePage();
    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [open, pdfDoc, currentPage, zoomMode, customZoom, stageSize]);

  // Lazy-render miniature thumbnails prioritizing currentPage neighborhood
  useEffect(() => {
    if (!open || !pdfDoc || !showThumbnails || totalPages === 0) return;
    let cancelled = false;

    const order: number[] = [currentPage];
    for (let offset = 1; offset < totalPages; offset++) {
      if (currentPage + offset <= totalPages) order.push(currentPage + offset);
      if (currentPage - offset >= 1) order.push(currentPage - offset);
    }

    const renderQueue = async () => {
      const offscreen = document.createElement('canvas');
      const ctx = offscreen.getContext('2d');
      if (!ctx) return;

      for (const pageNum of order) {
        if (cancelled) return;
        if (thumbnails[pageNum]) continue;
        try {
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) return;
          const vp = page.getViewport({ scale: 0.28 });
          offscreen.width = Math.max(1, Math.floor(vp.width));
          offscreen.height = Math.max(1, Math.floor(vp.height));
          await page.render({ canvasContext: ctx, viewport: vp, canvas: offscreen }).promise;
          if (cancelled) return;
          const dataUrl = offscreen.toDataURL('image/jpeg', 0.8);
          setThumbnails((prev) => (prev[pageNum] ? prev : { ...prev, [pageNum]: dataUrl }));
        } catch {
          // Ignore interrupted thumbnail task
        }
      }
    };

    void renderQueue();
    return () => {
      cancelled = true;
    };
  }, [open, pdfDoc, totalPages, showThumbnails, currentPage, thumbnails]);

  const goToPage = useCallback(
    (next: number) => {
      setCurrentPage((prev) => {
        const clamped = Math.max(1, Math.min(totalPages || 1, next));
        return clamped === prev ? prev : clamped;
      });
    },
    [totalPages]
  );

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        goToPage(currentPage + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToPage(currentPage - 1);
      } else if (e.key === 'Escape') {
        if (showTemplateDrawer) {
          setShowTemplateDrawer(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, currentPage, goToPage, onClose, showTemplateDrawer]);

  if (!open) return null;

  const handleToggleFullscreen = async () => {
    const target = rootRef.current;
    if (!target) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (target.requestFullscreen) {
        await target.requestFullscreen();
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  const handleZoomOut = () => {
    setZoomMode('custom');
    setCustomZoom((prev) => {
      const base = zoomMode === 'custom' ? prev : effectiveZoomPct / 100;
      return Math.max(0.5, Number((base - 0.2).toFixed(2)));
    });
  };

  const handleZoomIn = () => {
    setZoomMode('custom');
    setCustomZoom((prev) => {
      const base = zoomMode === 'custom' ? prev : effectiveZoomPct / 100;
      return Math.min(2.5, Number((base + 0.2).toFixed(2)));
    });
  };

  const visibleTemplates =
    templateTab === 'all' ? ALL_PDF_TEMPLATES : getTemplatesForCategory(templateTab);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[70] flex flex-col bg-[#161311] text-[#F5EFE6]"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Book Preview"
    >
      {/* Top Control Bar */}
      <header className="shrink-0 border-b border-white/10 bg-[#1F1A17] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] shrink-0 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            aria-label="Close Preview"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="font-serif-display text-base sm:text-lg font-medium truncate">
              {exportOptions.coverTitle || 'Keepsake Book Preview'}
            </h2>
            <p className="text-[11px] text-[#C8BEB3] truncate">
              {activeTemplate.name} · {exportOptions.pageSize.toUpperCase()} {exportOptions.orientation}
              {totalPages > 0 ? ` · ${totalPages} pages` : ''}
            </p>
          </div>
        </div>

        {/* Center Zoom & View Controls (Desktop/Tablet) */}
        <div className="hidden lg:flex items-center gap-1.5 bg-white/6 rounded-xl p-1 border border-white/10">
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className="min-h-[32px] min-w-[32px] rounded-lg hover:bg-white/10 flex items-center justify-center"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-medium tabular-nums px-2 min-w-[48px] text-center">
            {effectiveZoomPct}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="min-h-[32px] min-w-[32px] rounded-lg hover:bg-white/10 flex items-center justify-center"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="h-4 w-px bg-white/15 mx-0.5" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setZoomMode('fit-page')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              zoomMode === 'fit-page' ? 'bg-white text-[#1F1A17]' : 'hover:bg-white/10 text-[#E6DDD3]'
            }`}
          >
            Fit Page
          </button>
          <button
            type="button"
            onClick={() => setZoomMode('fit-width')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              zoomMode === 'fit-width' ? 'bg-white text-[#1F1A17]' : 'hover:bg-white/10 text-[#E6DDD3]'
            }`}
          >
            Fit Width
          </button>
        </div>

        {/* Right Actions: Thumbnails, Switch Template, Fullscreen, Download */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setShowThumbnails((v) => !v)}
            aria-label="Toggle Page Thumbnails"
            className={`min-h-[44px] min-w-[44px] sm:min-w-0 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              showThumbnails
                ? 'bg-white/15 border-white/25 text-white'
                : 'border-white/12 text-[#D5CBC0] hover:bg-white/8'
            }`}
            aria-pressed={showThumbnails}
          >
            <LayoutGrid className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Pages</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTemplateDrawer((v) => !v)}
            className={`min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showTemplateDrawer
                ? 'bg-[#D4A53E] text-[#1A1410] border-[#D4A53E]'
                : 'border-white/18 bg-white/8 hover:bg-white/15 text-white'
            }`}
            aria-expanded={showTemplateDrawer}
          >
            <Palette className="w-3.5 h-3.5" />
            <span className="sm:hidden">Templates</span>
            <span className="hidden sm:inline">Switch Template</span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="hidden sm:flex min-h-[44px] min-w-[44px] rounded-xl border border-white/12 hover:bg-white/10 items-center justify-center"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => void onDownloadPdf()}
            disabled={downloading || loadingPdf}
            className="min-h-[44px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#B51F2E] hover:bg-[#9E1927] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors"
          >
            {downloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span className="sm:hidden">{downloading ? 'PDF...' : 'PDF'}</span>
            <span className="hidden sm:inline">{downloading ? 'Preparing PDF...' : 'Download PDF'}</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Desktop Page Thumbnail Sidebar */}
        {showThumbnails && totalPages > 0 && (
          <aside
            className="hidden md:flex w-44 shrink-0 border-r border-white/10 bg-[#1B1714] flex-col overflow-y-auto p-3 gap-3"
            aria-label="Page Thumbnails"
          >
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
              const active = pageNum === currentPage;
              const thumbSrc = thumbnails[pageNum];
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => goToPage(pageNum)}
                  className={`group rounded-xl p-1.5 border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                    active
                      ? 'border-[#D4A53E] bg-white/10 shadow'
                      : 'border-white/10 bg-white/4 hover:border-white/25'
                  }`}
                >
                  <div className="aspect-[3/4] w-full rounded-lg overflow-hidden bg-white/10 flex items-center justify-center">
                    {thumbSrc ? (
                      <img
                        src={thumbSrc}
                        alt={`Page ${pageNum}`}
                        className="w-full h-full object-contain bg-white"
                      />
                    ) : (
                      <span className="text-[10px] text-[#B8ADA2] tabular-nums">{pageNum}</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-center tabular-nums text-[#E5DDD3]">
                    {pageNum === 1 ? '1 · Cover' : pageNum === totalPages ? `${pageNum} · Closing` : `Page ${pageNum}`}
                  </p>
                </button>
              );
            })}
          </aside>
        )}

        {/* Central PDF Page Viewport */}
        <div
          ref={stageRef}
          className="flex-1 min-w-0 min-h-0 overflow-auto flex items-center justify-center p-4 sm:p-6 relative"
          onTouchStart={(e) => {
            if (e.touches.length === 1) {
              touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            }
          }}
          onTouchEnd={(e) => {
            // Only swipe pages on fit-page view so panning a zoomed page never accidentally turns pages
            if (zoomMode !== 'fit-page' || !touchStartRef.current || e.changedTouches.length === 0) {
              touchStartRef.current = null;
              return;
            }
            const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
            const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
            touchStartRef.current = null;
            if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
              if (dx < 0) goToPage(currentPage + 1);
              else goToPage(currentPage - 1);
            }
          }}
        >
          {loadingPdf ? (
            <div className="flex flex-col items-center justify-center text-center gap-3 max-w-xs">
              <Loader2 className="w-8 h-8 animate-spin text-[#D4A53E]" />
              <p className="font-serif-display text-xl">Generating Book Preview</p>
              <p className="text-xs text-[#C8BEB3]">
                Composing pages, illustrations, and high-resolution photographs for {activeTemplate.name}...
              </p>
            </div>
          ) : errorMsg ? (
            <div className="rounded-2xl border border-white/15 bg-[#241E1B] p-6 max-w-sm text-center space-y-3">
              <p className="font-serif-display text-xl text-white">Preview Unavailable</p>
              <p className="text-xs text-[#D5CBC0]">{errorMsg}</p>
              <button
                type="button"
                onClick={() => {
                  lastFetchedKeyRef.current = '';
                  setRetryCounter((c) => c + 1);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white text-[#1F1A17] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          ) : (
            <div className="relative inline-flex items-center justify-center my-auto">
              <canvas
                ref={mainCanvasRef}
                className="rounded-md shadow-[0_24px_64px_rgba(0,0,0,0.65)] bg-white"
              />
              {renderingPage && (
                <div className="absolute inset-0 bg-black/15 flex items-center justify-center rounded-md pointer-events-none">
                  <Loader2 className="w-6 h-6 animate-spin text-white drop-shadow" />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Template Switcher Drawer */}
        {showTemplateDrawer && (
          <aside
            className="absolute inset-y-0 right-0 z-20 w-full sm:w-[400px] border-l border-white/15 bg-[#FAF7F2] text-[#2E2420] flex flex-col shadow-2xl"
            aria-label="Live Template Switcher"
          >
            <div className="px-4 py-3 border-b border-black/10 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-serif-display text-lg font-medium">Switch Book Template</h3>
                <p className="text-[11px] text-[#6F635B]">
                  Your photos and stories stay intact while updating the visual design.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateDrawer(false)}
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] shrink-0 rounded-lg hover:bg-black/5 flex items-center justify-center"
                aria-label="Close Template Switcher"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2 border-b border-black/10 app-scroll-row">
              {(
                [
                  { id: 'advent_calendar', label: 'Advent (6)' },
                  { id: 'baby_first_year', label: "Baby's 1st Year (6)" },
                  { id: 'all', label: 'All Templates' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTemplateTab(tab.id)}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    templateTab === tab.id
                      ? 'bg-[#2E2420] text-white'
                      : 'text-[#6F635B] hover:bg-black/5'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 content-start">
              {visibleTemplates.map((tpl) => (
                <PdfTemplateCoverCard
                  key={tpl.id}
                  template={tpl}
                  selected={tpl.id === selectedTemplateId}
                  sampleTitle={exportOptions.coverTitle}
                  compact
                  onSelect={() => {
                    onSelectTemplate(tpl);
                    if (window.innerWidth < 640) {
                      setShowTemplateDrawer(false);
                    }
                  }}
                />
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* Mobile Thumbnail Strip (visible when Pages toggled on < md) */}
      {showThumbnails && totalPages > 0 && (
        <div className="md:hidden shrink-0 border-t border-white/10 bg-[#1B1714] px-3 py-2 flex items-center gap-2 overflow-x-auto">
          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
            const active = pageNum === currentPage;
            const thumbSrc = thumbnails[pageNum];
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => goToPage(pageNum)}
                className={`shrink-0 w-12 rounded-lg p-0.5 border ${
                  active ? 'border-[#D4A53E] bg-white/10' : 'border-white/10 opacity-75'
                }`}
              >
                <div className="aspect-[3/4] rounded overflow-hidden bg-white/10 flex items-center justify-center">
                  {thumbSrc ? (
                    <img src={thumbSrc} alt={`Page ${pageNum}`} className="w-full h-full object-contain bg-white" />
                  ) : (
                    <span className="text-[10px] tabular-nums">{pageNum}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom Page Navigation & Mobile Zoom Bar */}
      <footer className="shrink-0 border-t border-white/10 bg-[#1F1A17] px-3 sm:px-6 py-2.5 pb-safe flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 lg:hidden">
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className="min-h-[44px] min-w-[44px] rounded-lg bg-white/8 flex items-center justify-center"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs tabular-nums min-w-[38px] text-center">{effectiveZoomPct}%</span>
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="min-h-[44px] min-w-[44px] rounded-lg bg-white/8 flex items-center justify-center"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoomMode((m) => (m === 'fit-page' ? 'fit-width' : 'fit-page'))}
            className="hidden min-[380px]:inline-flex items-center min-h-[44px] px-2.5 rounded-lg bg-white/8 text-[11px] font-medium whitespace-nowrap"
          >
            {zoomMode === 'fit-page' ? 'Fit Width' : 'Fit Page'}
          </button>
        </div>

        <div className="hidden lg:block text-xs text-[#B8ADA2]">
          Use Left / Right arrow keys to browse pages · Click any thumbnail to jump
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1 || loadingPdf}
            aria-label="Previous Page"
            className="min-h-[44px] min-w-[44px] sm:min-w-0 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-35 text-xs font-medium flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Previous</span>
          </button>

          <span className="text-xs sm:text-sm font-medium tabular-nums px-1.5 min-w-[54px] sm:min-w-[76px] text-center">
            {totalPages > 0 ? `${currentPage} / ${totalPages}` : '— / —'}
          </span>

          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= totalPages || loadingPdf}
            aria-label="Next Page"
            className="min-h-[44px] min-w-[44px] sm:min-w-0 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-35 text-xs font-medium flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}
