import React, { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Heart,
  ImagePlus,
  Layers,
  LayoutGrid,
  Lock,
  MapPin,
  MoreVertical,
  Play,
  Search,
  Settings,
  X,
} from 'lucide-react';
import type {
  MediaAssetRecord,
  MediaAttachmentItem,
  MemoryWallDetailResponse,
  MemoryWallEntryRecord,
  MemoryWallLayout,
  SignedImageVariantsMap,
} from '../../types/calendar';
import {
  fetchMemoryWallDetail,
  recordRecentlyOpened,
  reorderMemoryWallEntries,
  toggleFavorite,
  uploadMediaAsset,
  uploadMemoryWallEntry,
} from '../../lib/api';
import {
  FONT_FAMILY_MAP,
  getPhotoFrameStyles,
  getShadowStyle,
  getThemeExperienceProfile,
  mergeThemeConfig,
} from '../../lib/themes';
import { AnimatePresence, motion } from 'motion/react';
import { useAccessibility } from '../../lib/accessibility';
import {
  cappedStaggerDelay,
  getThemeHoverProps,
  getThemeMotionVariants,
  layoutFadeVariants,
  lightboxBackdropVariants,
  lightboxModalVariants,
  timelineNodeVariants,
  timelineSpineVariants,
  useCanHover,
} from '../../lib/motion';
import { ThemeBackgroundLayer } from '../ThemeBackgroundLayer';
import { ThemeEffectsCanvas } from '../ThemeEffectsCanvas';
import { ThemeExperienceBackdrop } from '../ThemeExperienceBackdrop';
import { useToast } from '../ToastContext';
import { toDateInputValue } from '../../lib/date';
import { useOverlayBack } from '../../lib/overlayHistory';
import { ResponsivePicture } from '../ResponsivePicture';
import { CommentsReactionsPanel } from './CommentsReactionsPanel';
import { PdfBookExportModal } from './PdfBookExportModal';
import { SlideshowPlayerModal } from './SlideshowPlayerModal';
import { VoiceRecorderCard } from './VoiceRecorderCard';
import { VideoMemoryCard } from './VideoMemoryCard';
import { LanguageDropdown } from '../LanguageDropdown';
import { AccessibilityTrigger } from '../AccessibilityMenu';
import { useI18n } from '../../lib/i18n';
import { formatLocalizedDate, getMobileCopy } from '../../lib/mobileI18n';
import { usePinchZoom } from '../../lib/usePinchZoom';

interface MemoryWallViewerPageProps {
  wallId: string;
  isAuthenticated: boolean;
  onBackWorkspace: () => void;
  onManageWall: (wallId: string) => void;
  onNavigateLogin: () => void;
  onNavigateSignUp: () => void;
}

const SCRAPBOOK_ROTATIONS = [-1.6, 1.2, -0.8, 1.8, -1.2, 0.9];

const SCRAPBOOK_PAPER_BG: Record<string, string> = {
  'warm-ivory': '#FBF7EE',
  linen: '#F5F0E6',
  'vintage-parchment': '#F3EBD8',
  'blush-cream': '#FCF2F0',
  'midnight-ink': '#16201D',
};

export function MemoryWallViewerPage({
  wallId,
  isAuthenticated,
  onBackWorkspace,
  onManageWall,
  onNavigateLogin,
  onNavigateSignUp,
}: MemoryWallViewerPageProps) {
  const { notify } = useToast();
  const [detail, setDetail] = useState<MemoryWallDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'custom'>('newest');
  const initializedSortWallRef = useRef<string | null>(null);
  const [arrangeMode, setArrangeMode] = useState(false);
  const [savingArrange, setSavingArrange] = useState(false);
  const [dragEntryId, setDragEntryId] = useState<string | null>(null);
  const [dragOverEntryId, setDragOverEntryId] = useState<string | null>(null);
  const arrangeSeqRef = useRef(0);
  const [viewLayout, setViewLayout] = useState<MemoryWallLayout>('masonry');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxPhotoIndex, setLightboxPhotoIndex] = useState(0);
  const [lightboxPopBurst, setLightboxPopBurst] = useState(false);
  const { language } = useI18n();
  const mobileCopy = getMobileCopy(language);
  const viewerCopy = mobileCopy.viewer;
  const captureCopy = mobileCopy.capture;
  const lbZoom = usePinchZoom();
  const lightboxTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const canHover = useCanHover();
  const { effectiveReducedMotion } = useAccessibility();
  const [favoritedIds, setFavoritedIds] = useState<Record<string, boolean>>({});
  const [pdfOpen, setPdfOpen] = useState(false);
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [mobileHeaderMenuOpen, setMobileHeaderMenuOpen] = useState(false);
  const [lightboxDetailsOpen, setLightboxDetailsOpen] = useState(false);

  useEffect(() => {
    setLightboxDetailsOpen(false);
  }, [lightboxIndex]);

  // Contribution drawer for authorized contributors (multi-photo batch queue)
  const [addOpen, setAddOpen] = useState(false);
  const [addPhotoQueue, setAddPhotoQueue] = useState<
    Array<{ id: string; file: File; previewUrl: string; baseName: string }>
  >([]);
  const [addBatchMode, setAddBatchMode] = useState<'grouped' | 'separate'>('grouped');
  const [addQueueDragIdx, setAddQueueDragIdx] = useState<number | null>(null);
  const [addQueueDragOverIdx, setAddQueueDragOverIdx] = useState<number | null>(null);
  const [addDragActive, setAddDragActive] = useState(false);
  const [addUploadPercent, setAddUploadPercent] = useState<number | null>(null);
  const [addUploadStatusText, setAddUploadStatusText] = useState<string | null>(null);
  const [addExtraPhotos, setAddExtraPhotos] = useState<MediaAttachmentItem[]>([]);
  const [uploadingExtras, setUploadingExtras] = useState(false);
  const [addTitle, setAddTitle] = useState('');
  const [addCaption, setAddCaption] = useState('');
  const [addDescription, setAddDescription] = useState('');
  const [addDate, setAddDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [addLocation, setAddLocation] = useState('');
  const [addCategories, setAddCategories] = useState('');
  const [addPeople, setAddPeople] = useState('');
  const [addAudioUrl, setAddAudioUrl] = useState<string | null>(null);
  const [addVideoUrl, setAddVideoUrl] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const addFormRef = useRef<HTMLFormElement | null>(null);
  const addFileRef = useRef<HTMLInputElement | null>(null);
  const addExtrasRef = useRef<HTMLInputElement | null>(null);
  const addQueueUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = addQueueUrlsRef.current;
    return () => {
      for (const u of urls) URL.revokeObjectURL(u);
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (!addOpen) return;
    requestAnimationFrame(() => {
      addFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [addOpen]);

  const handleSelectAddFiles = (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const valid: Array<{ id: string; file: File; previewUrl: string; baseName: string }> = [];
    for (const file of Array.from(files)) {
      if (file.size > 20 * 1024 * 1024) {
        notify(`"${file.name}" exceeds the 20 MB limit.`, 'error');
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      addQueueUrlsRef.current.add(previewUrl);
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl,
        baseName: file.name.replace(/\.[^.]+$/, ''),
      });
    }
    if (valid.length === 0) return;
    setAddPhotoQueue((prev) => {
      const combined = [...prev, ...valid];
      if (combined.length > 15) {
        notify('Up to 15 photos can be added per batch.', 'info');
        for (const extra of combined.slice(15)) {
          URL.revokeObjectURL(extra.previewUrl);
          addQueueUrlsRef.current.delete(extra.previewUrl);
        }
        return combined.slice(0, 15);
      }
      return combined;
    });
    if (!addTitle.trim() && valid[0]?.baseName) {
      setAddTitle(valid[0].baseName);
    }
  };

  const removeAddQueuedPhoto = (id: string) => {
    setAddPhotoQueue((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        addQueueUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const moveAddQueuedPhoto = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    setAddPhotoQueue((prev) => {
      if (fromIdx >= prev.length || toIdx >= prev.length) return prev;
      const next = prev.slice();
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  useOverlayBack('memory-wall-quick-add', addOpen, () => setAddOpen(false));
  useOverlayBack('memory-wall-lightbox', lightboxIndex !== null, () => setLightboxIndex(null));

  const loadWall = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMemoryWallDetail(wallId);
      setDetail(res);
      setViewLayout(res.wall.layout_style || 'masonry');
      if (initializedSortWallRef.current !== wallId) {
        initializedSortWallRef.current = wallId;
        const hasCuratedOrder = (res.entries || []).some((e) => (e.sort_order ?? 0) > 0);
        setSortOrder(hasCuratedOrder ? 'custom' : 'newest');
        setArrangeMode(false);
      }
      if (isAuthenticated && res.wall?.title) {
        void recordRecentlyOpened({
          resource_type: 'memory_wall',
          resource_id: res.wall.id,
          title: res.wall.title,
          subtitle: res.wall.description || 'Memory Wall',
        }).catch(() => {});
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [wallId, isAuthenticated]);

  useEffect(() => {
    void loadWall();
  }, [loadWall]);

  useEffect(() => {
    const defaultTitle = 'STORYNORA – Your Family. Your Stories. Forever.';
    if (detail && !detail.requires_access && detail.wall?.title) {
      document.title = `${detail.wall.title} · STORYNORA`;
    } else {
      document.title = defaultTitle;
    }
    return () => {
      document.title = defaultTitle;
    };
  }, [detail]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const e of detail?.entries || []) {
      for (const c of e.categories || []) {
        if (c.trim()) set.add(c.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [detail?.entries]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const e of detail?.entries || []) {
      if (e.entry_date && e.entry_date.length >= 7) {
        set.add(e.entry_date.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [detail?.entries]);

  const sortedEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = (detail?.entries || []).filter((e) => {
      if (categoryFilter !== 'all') {
        const hasCat = (e.categories || []).some(
          (c) => c.toLowerCase() === categoryFilter.toLowerCase()
        );
        if (!hasCat) return false;
      }
      if (monthFilter !== 'all' && !(e.entry_date || '').startsWith(monthFilter)) {
        return false;
      }
      if (q) {
        const haystack = [
          e.title,
          e.caption,
          e.description,
          e.location,
          ...(e.categories || []),
          ...(e.people_tags || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    if (sortOrder === 'custom') {
      list.sort((a, b) => {
        const ao = typeof a.sort_order === 'number' ? a.sort_order : 0;
        const bo = typeof b.sort_order === 'number' ? b.sort_order : 0;
        if (ao > 0 && bo > 0 && ao !== bo) return ao - bo;
        if (ao > 0 && bo <= 0) return 1;
        if (bo > 0 && ao <= 0) return -1;
        return b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at);
      });
    } else if (sortOrder === 'newest') {
      list.sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at));
    } else {
      list.sort((a, b) => a.entry_date.localeCompare(b.entry_date) || a.created_at.localeCompare(b.created_at));
    }
    return list;
  }, [detail?.entries, sortOrder, searchQuery, categoryFilter, monthFilter]);

  const timelineGroups = useMemo(() => {
    const groups: Array<{ key: string; label: string; entries: MemoryWallEntryRecord[] }> = [];
    const map = new Map<string, MemoryWallEntryRecord[]>();
    for (const entry of sortedEntries) {
      const ym = entry.entry_date?.slice(0, 7) || 'undated';
      const arr = map.get(ym) || [];
      arr.push(entry);
      map.set(ym, arr);
    }
    for (const [ym, entries] of map.entries()) {
      let label = 'Undated Memories';
      if (/^\d{4}-\d{2}$/.test(ym)) {
        const [y, m] = ym.split('-').map(Number);
        label = new Intl.DateTimeFormat('en-US', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(Date.UTC(y, m - 1, 1)));
      }
      groups.push({ key: ym, label, entries });
    }
    return groups;
  }, [sortedEntries]);

  const handleToggleFavoriteEntry = async (entry: MemoryWallEntryRecord) => {
    try {
      const res = await toggleFavorite({
        resource_type: 'memory_wall',
        resource_id: wallId,
        entry_id: entry.id,
        title_snapshot: entry.title || 'Cherished Memory',
        subtitle_snapshot: entry.caption || entry.entry_date,
        preview_url: entry.thumbnail_url || entry.photo_url,
      });
      setFavoritedIds((prev) => ({ ...prev, [entry.id]: res.favorited }));
      notify(res.favorited ? 'Saved to Favorites.' : 'Removed from Favorites.', 'info');
    } catch {
      notify('Sign in to save favorites to your personal workspace.', 'info');
    }
  };

  const handleExtraPhotosSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingExtras(true);
    try {
      const added: MediaAttachmentItem[] = [];
      for (const file of Array.from(files).slice(0, 8)) {
        if (file.size > 20 * 1024 * 1024) {
          notify(`"${file.name}" exceeds the 20 MB limit and was skipped.`, 'error');
          continue;
        }
        const res = await uploadMediaAsset(file, {
          resourceType: 'memory_wall',
          resourceId: wallId,
          expectedKind: 'image',
          title: file.name.replace(/\.[^.]+$/, ''),
        });
        const asset = res.asset as MediaAssetRecord & { storage_path?: string };
        added.push({
          id: asset.id,
          media_kind: 'image',
          storage_path: asset.storage_path || null,
          signed_url: asset.signed_url || null,
          thumbnail_url: asset.thumbnail_url || asset.signed_url || null,
          title: asset.title,
        });
      }
      if (added.length > 0) {
        setAddExtraPhotos((prev) => [...prev, ...added]);
        notify(`Attached ${added.length} additional photograph${added.length > 1 ? 's' : ''}.`, 'success');
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploadingExtras(false);
    }
  };

  const persistViewerOrder = async (nextEntries: MemoryWallEntryRecord[]) => {
    if (!detail) return;
    const previousEntries = detail.entries;
    const seq = ++arrangeSeqRef.current;
    setDetail((prev) => (prev ? { ...prev, entries: nextEntries } : prev));
    setSortOrder('custom');
    setSavingArrange(true);
    try {
      const res = await reorderMemoryWallEntries(
        wallId,
        nextEntries.map((e) => e.id)
      );
      if (seq === arrangeSeqRef.current) {
        setDetail((prev) => (prev ? { ...prev, entries: res.entries } : prev));
        notify(viewerCopy.orderSaved, 'success');
      }
    } catch (err) {
      if (seq === arrangeSeqRef.current) {
        setDetail((prev) => (prev ? { ...prev, entries: previousEntries } : prev));
        notify((err as Error).message, 'error');
      }
    } finally {
      if (seq === arrangeSeqRef.current) {
        setSavingArrange(false);
      }
    }
  };

  const moveViewerEntryById = (fromId: string, toId: string) => {
    if (!detail || fromId === toId) return;
    const list = sortedEntries.slice();
    const fromIdx = list.findIndex((e) => e.id === fromId);
    const toIdx = list.findIndex((e) => e.id === toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    const remaining = detail.entries.filter((e) => !list.some((x) => x.id === e.id));
    void persistViewerOrder([...list, ...remaining]);
  };

  const moveViewerEntryOffset = (entryId: string, delta: number) => {
    if (!detail) return;
    const list = sortedEntries.slice();
    const fromIdx = list.findIndex((e) => e.id === entryId);
    const toIdx = fromIdx + delta;
    if (fromIdx < 0 || toIdx < 0 || toIdx >= list.length) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    const remaining = detail.entries.filter((e) => !list.some((x) => x.id === e.id));
    void persistViewerOrder([...list, ...remaining]);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      addPhotoQueue.length === 0 &&
      addExtraPhotos.length === 0 &&
      !addTitle.trim() &&
      !addCaption.trim() &&
      !addAudioUrl &&
      !addVideoUrl
    ) {
      notify('Please select media or enter a title.', 'error');
      return;
    }

    const categoriesList = addCategories
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const peopleList = addPeople
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setAdding(true);
    setAddUploadPercent(addPhotoQueue.length > 0 ? 5 : null);
    setAddUploadStatusText(null);
    let savedInBatch = 0;
    let anyPending = false;
    const totalQueued = addPhotoQueue.length;
    const isSeparateBatch = totalQueued > 1 && addBatchMode === 'separate';

    try {
      if (isSeparateBatch) {
        const snapshot = addPhotoQueue.slice();
        for (let idx = 0; idx < snapshot.length; idx++) {
          const item = snapshot[idx];
          setAddUploadStatusText(
            captureCopy.uploadingItemProgress
              .replace('{current}', String(idx + 1))
              .replace('{total}', String(snapshot.length))
          );
          const itemTitle = addTitle.trim()
            ? `${addTitle.trim()} (${idx + 1}/${snapshot.length})`
            : item.baseName || `Memory ${idx + 1}`;
          const res = await uploadMemoryWallEntry(
            wallId,
            item.file,
            {
              title: itemTitle,
              caption: addCaption.trim(),
              description: addDescription.trim(),
              entry_date: addDate || null,
              location: addLocation.trim(),
              categories: categoriesList,
              people_tags: peopleList,
              media_items: idx === 0 ? addExtraPhotos : [],
              audio_url: idx === 0 ? addAudioUrl : null,
              video_url: idx === 0 ? addVideoUrl : null,
            },
            (pct) => {
              const overall = Math.round(((idx + pct / 100) / snapshot.length) * 100);
              setAddUploadPercent(Math.max(5, Math.min(99, overall)));
            }
          );
          if (res.entry.approval_status === 'pending') anyPending = true;
          savedInBatch++;
          removeAddQueuedPhoto(item.id);
        }
      } else {
        const primaryItem = addPhotoQueue[0] || null;
        const extraQueued = addPhotoQueue.slice(1);
        const totalSteps = Math.max(1, addPhotoQueue.length);
        const uploadedQueuedExtras: MediaAttachmentItem[] = [];

        for (let i = 0; i < extraQueued.length; i++) {
          const item = extraQueued[i];
          setAddUploadStatusText(
            captureCopy.uploadingItemProgress
              .replace('{current}', String(i + 2))
              .replace('{total}', String(totalSteps))
          );
          const assetRes = await uploadMediaAsset(
            item.file,
            {
              resourceType: 'memory_wall',
              resourceId: wallId,
              expectedKind: 'image',
              title: item.baseName || `Photo ${i + 2}`,
            },
            (pct) => {
              const overall = Math.round((((i + 1) + pct / 100) / totalSteps) * 100);
              setAddUploadPercent(Math.max(10, Math.min(99, overall)));
            }
          );
          const asset = assetRes.asset as MediaAssetRecord & { storage_path?: string };
          uploadedQueuedExtras.push({
            id: asset.id,
            media_kind: 'image',
            storage_path: asset.storage_path || null,
            signed_url: asset.signed_url || null,
            thumbnail_url: asset.thumbnail_url || asset.signed_url || null,
            image_width: asset.image_width ?? null,
            image_height: asset.image_height ?? null,
            variants: asset.variants ?? null,
            title: asset.title,
          });
        }

        if (primaryItem && totalSteps > 1) {
          setAddUploadStatusText(
            captureCopy.uploadingItemProgress
              .replace('{current}', '1')
              .replace('{total}', String(totalSteps))
          );
        }

        const res = await uploadMemoryWallEntry(
          wallId,
          primaryItem ? primaryItem.file : null,
          {
            title: addTitle.trim(),
            caption: addCaption.trim(),
            description: addDescription.trim(),
            entry_date: addDate || null,
            location: addLocation.trim(),
            categories: categoriesList,
            people_tags: peopleList,
            media_items: [...uploadedQueuedExtras, ...addExtraPhotos],
            audio_url: addAudioUrl,
            video_url: addVideoUrl,
          },
          primaryItem
            ? (pct) => {
                const overall =
                  extraQueued.length > 0
                    ? Math.round(((extraQueued.length + pct / 100) / totalSteps) * 100)
                    : pct;
                setAddUploadPercent(overall);
              }
            : undefined
        );
        anyPending = res.entry.approval_status === 'pending';

        for (const q of addPhotoQueue) {
          URL.revokeObjectURL(q.previewUrl);
          addQueueUrlsRef.current.delete(q.previewUrl);
        }
        setAddPhotoQueue([]);
      }

      setAddBatchMode('grouped');
      setAddExtraPhotos([]);
      setAddTitle('');
      setAddCaption('');
      setAddDescription('');
      setAddLocation('');
      setAddCategories('');
      setAddPeople('');
      setAddAudioUrl(null);
      setAddVideoUrl(null);
      if (addFileRef.current) addFileRef.current.value = '';
      if (addExtrasRef.current) addExtrasRef.current.value = '';
      setAddOpen(false);
      notify(
        anyPending
          ? 'Memory submitted for owner approval.'
          : isSeparateBatch
          ? `${savedInBatch} memories added.`
          : 'Memory added.',
        'success'
      );
      await loadWall();
    } catch (err) {
      if (isSeparateBatch && savedInBatch > 0) {
        notify(
          captureCopy.partialBatchError
            .replace('{saved}', String(savedInBatch))
            .replace('{remaining}', String(Math.max(0, totalQueued - savedInBatch))),
          'error'
        );
        await loadWall();
      } else {
        notify((err as Error).message, 'error');
      }
    } finally {
      setAdding(false);
      setAddUploadPercent(null);
      setAddUploadStatusText(null);
    }
  };

  useEffect(() => {
    lbZoom.reset();
  }, [lightboxIndex, lightboxPhotoIndex, lbZoom.reset]);

  useEffect(() => {
    if (lightboxIndex === null || sortedEntries.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowLeft' && sortedEntries.length > 1) {
        setLightboxPhotoIndex(0);
        setLightboxIndex((i) =>
          i === null ? 0 : (i - 1 + sortedEntries.length) % sortedEntries.length
        );
      } else if (e.key === 'ArrowRight' && sortedEntries.length > 1) {
        setLightboxPhotoIndex(0);
        setLightboxIndex((i) => (i === null ? 0 : (i + 1) % sortedEntries.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, sortedEntries.length]);

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center px-4"
        style={{ backgroundColor: 'var(--app-background)' }}
      >
        <p className="font-serif-display text-2xl" style={{ color: 'var(--app-muted)' }}>
          Opening Memory Wall...
        </p>
      </div>
    );
  }

  if (error || !detail || detail.requires_access) {
    return (
      <div
        className="min-h-screen flex items-center justify-center px-4 py-12"
        style={{ backgroundColor: 'var(--app-background)' }}
      >
        <div className="app-surface max-w-md w-full p-8 text-center space-y-4">
          <div
            className="w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto"
            style={{
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-border)',
              color: 'var(--app-primary)',
            }}
          >
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-serif-display text-3xl" style={{ color: 'var(--app-text)' }}>
            {detail?.wall?.title || 'Private Memory Wall'}
          </h1>
          <p className="text-sm" style={{ color: 'var(--app-muted)' }}>
            {error ||
              'This Memory Wall is private. Sign in with an authorized account or open your personal invitation link to view it.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onBackWorkspace}
                className="app-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-medium"
              >
                Back to My Workspace
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="app-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-medium"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={onNavigateSignUp}
                  className="app-btn-secondary min-h-[44px] px-5 py-2.5 text-sm font-medium"
                >
                  Create Account
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const wall = detail.wall;
  const theme = mergeThemeConfig({ ...wall, calendar_id: wall.id }, wall.id);
  const experience = getThemeExperienceProfile(theme.theme_id);
  const moodVariants = getThemeMotionVariants(experience.mood);
  const hoverMotion = getThemeHoverProps(experience.mood, canHover && !effectiveReducedMotion);
  const isDark = Boolean(theme.custom_design_settings?.isDark);
  const titleFont = FONT_FAMILY_MAP[theme.typography_settings.titleFont || 'cormorant'];
  const bodyFont = FONT_FAMILY_MAP[theme.typography_settings.bodyFont || 'plus-jakarta'];
  const frameStyles = getPhotoFrameStyles(
    theme.tile_settings.photoFrameStyle || 'polaroid',
    theme.tile_settings,
    theme.typography_settings.accentColor,
    isDark
  );
  const cardSurfaceTreatmentStyle: CSSProperties =
    experience.cardTreatment === 'archival-heirloom'
      ? {
          backgroundImage: isDark
            ? undefined
            : 'linear-gradient(180deg, rgba(255,253,247,0.98) 0%, rgba(248,240,224,0.92) 100%)',
        }
      : experience.cardTreatment === 'editorial-mat'
      ? {
          outline: `1px solid ${theme.typography_settings.accentColor}26`,
          outlineOffset: '-6px',
        }
      : {};

  const canContribute = Boolean(
    detail.can_edit_content ||
      detail.can_upload_photos ||
      (isAuthenticated && wall.contribution_settings?.publishPolicy === 'all_members')
  );
  const commentsEnabled = wall.contribution_settings?.commentsEnabled !== false;
  const scrapbookCfg = wall.scrapbook_settings || {
    paperStyle: 'warm-ivory',
    showStickers: true,
    showDatesOnPolaroid: true,
    columns: 3,
    handwritingFont: 'caveat',
  };

  const getEntryPhotos = (entry: MemoryWallEntryRecord): Array<{
    url: string;
    thumbnailUrl?: string | null;
    variants?: SignedImageVariantsMap | null;
    imageWidth?: number | null;
    imageHeight?: number | null;
    title?: string;
  }> => {
    const photos: Array<{
      url: string;
      thumbnailUrl?: string | null;
      variants?: SignedImageVariantsMap | null;
      imageWidth?: number | null;
      imageHeight?: number | null;
      title?: string;
    }> = [];
    const primary = entry.photo_url || entry.thumbnail_url;
    if (primary) {
      photos.push({
        url: primary,
        thumbnailUrl: entry.thumbnail_url,
        variants: entry.variants,
        imageWidth: entry.image_width,
        imageHeight: entry.image_height,
        title: entry.title,
      });
    }
    for (const item of entry.media_items || []) {
      if (item.media_kind === 'image' && (item.signed_url || item.thumbnail_url)) {
        const u = item.signed_url || item.thumbnail_url || '';
        if (u && !photos.some((p) => p.url === u)) {
          photos.push({
            url: u,
            thumbnailUrl: item.thumbnail_url,
            variants: item.variants,
            imageWidth: item.image_width,
            imageHeight: item.image_height,
            title: item.title,
          });
        }
      }
    }
    return photos;
  };

  const openLightbox = (entry: MemoryWallEntryRecord) => {
    const idx = sortedEntries.findIndex((e) => e.id === entry.id);
    if (idx >= 0) {
      setLightboxIndex(idx);
      setLightboxPhotoIndex(0);
      if (experience.celebrationPop && !effectiveReducedMotion) {
        setLightboxPopBurst(true);
        window.setTimeout(() => setLightboxPopBurst(false), 1200);
      }
    }
  };

  const activeLightbox = lightboxIndex !== null ? sortedEntries[lightboxIndex] : null;
  const activeLightboxPhotos = activeLightbox ? getEntryPhotos(activeLightbox) : [];
  const activeLightboxPhoto =
    activeLightboxPhotos.length > 0
      ? activeLightboxPhotos[Math.min(lightboxPhotoIndex, activeLightboxPhotos.length - 1)]
      : null;

  const renderEntryMetadata = (entry: MemoryWallEntryRecord) => {
    const bits: string[] = [];
    if (entry.location) bits.push(entry.location);
    if (entry.categories?.length) bits.push(entry.categories.join(', '));
    if (entry.people_tags?.length) bits.push(`With ${entry.people_tags.join(', ')}`);
    if (bits.length === 0) return null;
    return (
      <p
        className="text-[11px] flex items-center gap-1 flex-wrap"
        style={{ color: theme.typography_settings.subtitleColor }}
      >
        {entry.location && <MapPin className="w-3 h-3 shrink-0" />}
        <span>{bits.join(' · ')}</span>
      </p>
    );
  };

  const renderEntryMedia = (entry: MemoryWallEntryRecord) => (
    <>
      {entry.audio_url && (
        <div className="mt-2">
          <audio controls src={entry.audio_url} className="w-full h-9" />
        </div>
      )}
      {entry.video_url && (
        <div className="mt-2">
          <video
            controls
            playsInline
            preload="metadata"
            src={entry.video_url}
            className="w-full max-h-52 rounded-lg bg-black"
          />
        </div>
      )}
    </>
  );

  return (
    <div
      className="min-h-screen flex flex-col relative overflow-x-hidden"
      style={
        {
          fontFamily: bodyFont,
          backgroundColor:
            viewLayout === 'scrapbook'
              ? SCRAPBOOK_PAPER_BG[scrapbookCfg.paperStyle] || theme.background_color
              : theme.background_color,
          color: theme.typography_settings.titleColor,
        } as CSSProperties
      }
    >
      <ThemeBackgroundLayer theme={theme} />
      <ThemeExperienceBackdrop theme={theme} profile={experience} />
      <ThemeEffectsCanvas
        effects={theme.background_effects}
        accentColor={theme.typography_settings.accentColor}
        isDark={isDark}
        motifHint={theme.background_effects?.pattern}
      />

      {/* Soft Glassmorphism Sticky Top Navigation */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md saturate-150 transition-colors"
        style={{
          borderColor: `${theme.tile_settings.borderColor}CC`,
          backgroundColor: isDark ? 'rgba(14, 31, 26, 0.78)' : 'rgba(255, 252, 247, 0.78)',
          boxShadow: isDark
            ? 'inset 0 -1px 0 rgba(255,255,255,0.06), 0 8px 24px -18px rgba(0,0,0,0.45)'
            : 'inset 0 1px 0 rgba(255,255,255,0.65), 0 8px 24px -18px rgba(45,38,30,0.16)',
          paddingTop: 'env(safe-area-inset-top, 0px)',
        }}
      >
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBackWorkspace}
              className="min-h-[44px] min-w-[44px] justify-center px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
              style={{
                borderColor: theme.tile_settings.borderColor,
                backgroundColor: theme.tile_settings.cardBg,
                color: theme.typography_settings.titleColor,
              }}
              aria-label={isAuthenticated ? 'Back to Workspace' : 'Back to Home'}
            >
              <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="hidden min-[420px]:inline">{isAuthenticated ? 'Workspace' : 'Home'}</span>
            </button>
            <span
              className="text-base sm:text-xl font-medium truncate min-w-0"
              style={{ fontFamily: titleFont, color: theme.typography_settings.titleColor }}
            >
              {wall.title}
            </span>
          </div>

          <div className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <LanguageDropdown id="memory-wall-language-select" theme={theme} compactOnMobile />
              <AccessibilityTrigger theme={theme} compact />
            </div>
            {sortedEntries.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setSlideshowOpen(true)}
                  className="hidden lg:inline-flex min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium items-center gap-1.5"
                  style={{
                    borderColor: theme.tile_settings.borderColor,
                    backgroundColor: theme.tile_settings.cardBg,
                    color: theme.typography_settings.titleColor,
                  }}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Slideshow</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPdfOpen(true)}
                  className="hidden lg:inline-flex min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium items-center gap-1.5"
                  style={{
                    borderColor: theme.tile_settings.borderColor,
                    backgroundColor: theme.tile_settings.cardBg,
                    color: theme.typography_settings.titleColor,
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>PDF Book</span>
                </button>
              </>
            )}

            {canContribute && (
              <button
                type="button"
                onClick={() => setAddOpen((v) => !v)}
                aria-label="Contribute Memory"
                className="min-h-[44px] min-w-[44px] justify-center px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                style={{ backgroundColor: theme.typography_settings.accentColor }}
              >
                <ImagePlus className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden min-[420px]:inline">Contribute</span>
              </button>
            )}
            {(detail.resource_role === 'owner' ||
              detail.can_edit_content ||
              detail.can_customize_theme) && (
              <button
                type="button"
                onClick={() => onManageWall(wall.id)}
                className="hidden lg:inline-flex min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium items-center gap-1.5"
                style={{
                  borderColor: theme.tile_settings.borderColor,
                  backgroundColor: theme.tile_settings.cardBg,
                  color: theme.typography_settings.titleColor,
                }}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Studio</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileHeaderMenuOpen((v) => !v)}
              aria-expanded={mobileHeaderMenuOpen}
              aria-label="More memory wall actions"
              className="mobile-menu-toggle lg:hidden min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center shrink-0"
              style={
                {
                  borderColor: theme.tile_settings.borderColor,
                  backgroundColor: theme.tile_settings.cardBg,
                  color: theme.typography_settings.titleColor,
                  '--menu-ring-color': theme.typography_settings.accentColor,
                } as CSSProperties
              }
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {mobileHeaderMenuOpen && (
              <div
                className="lg:hidden absolute right-0 top-full mt-2 w-56 max-w-[calc(100vw-1.5rem)] rounded-2xl border shadow-xl p-1.5 space-y-1 z-40"
                style={{
                  borderColor: theme.tile_settings.borderColor,
                  backgroundColor: theme.tile_settings.cardBg,
                }}
              >
                {sortedEntries.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileHeaderMenuOpen(false);
                        setSlideshowOpen(true);
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-medium flex items-center gap-2 hover:bg-black/5"
                      style={{ color: theme.typography_settings.titleColor }}
                    >
                      <Play className="w-4 h-4" />
                      <span>Slideshow</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileHeaderMenuOpen(false);
                        setPdfOpen(true);
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-medium flex items-center gap-2 hover:bg-black/5"
                      style={{ color: theme.typography_settings.titleColor }}
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>PDF Book</span>
                    </button>
                  </>
                )}
                {(detail.resource_role === 'owner' ||
                  detail.can_edit_content ||
                  detail.can_customize_theme) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileHeaderMenuOpen(false);
                      onManageWall(wall.id);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-medium flex items-center gap-2 hover:bg-black/5"
                    style={{ color: theme.typography_settings.titleColor }}
                  >
                    <Settings className="w-4 h-4" />
                    <span>Studio &amp; Settings</span>
                  </button>
                )}
                <div
                  className="md:hidden pt-1.5 mt-1 border-t flex flex-col gap-2 px-1 pb-1"
                  style={{ borderColor: theme.tile_settings.borderColor }}
                >
                  <LanguageDropdown id="memory-wall-drawer-language-select" theme={theme} fullWidth />
                  <AccessibilityTrigger theme={theme} fullWidth />
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 relative z-20 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8 focus:outline-none">
        {/* Hero Header */}
        <motion.div
          initial={effectiveReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-xs font-medium uppercase tracking-wider"
                style={{ color: theme.typography_settings.accentColor }}
              >
                {experience.heroBadgeLabel}
              </span>
              {wall.owner_name && (
                <span
                  className="text-xs"
                  style={{ color: theme.typography_settings.subtitleColor }}
                >
                  · Curated by {wall.owner_name}
                </span>
              )}
              {experience.celebrationPop && sortedEntries.length > 0 && (
                <span
                  className="text-[11px] font-medium px-2 py-0.5 rounded-md border tabular-nums"
                  style={{
                    borderColor: `${theme.typography_settings.accentColor}55`,
                    backgroundColor: `${theme.typography_settings.accentColor}14`,
                    color: theme.typography_settings.accentColor,
                  }}
                >
                  {sortedEntries.length} {sortedEntries.length === 1 ? 'Milestone' : 'Milestones'}
                </span>
              )}
            </div>
            <h1
              className="text-4xl sm:text-5xl font-medium leading-tight"
              style={{ fontFamily: titleFont, color: theme.typography_settings.titleColor }}
            >
              {wall.title}
            </h1>
            {wall.description && (
              <p className="text-sm leading-relaxed" style={{ color: theme.typography_settings.subtitleColor }}>
                {wall.description}
              </p>
            )}
            <div className="flex items-center gap-2 pt-0.5" aria-hidden="true">
              <span
                className="h-0.5 w-10 rounded-full"
                style={{ backgroundColor: theme.typography_settings.accentColor }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full opacity-70"
                style={{ backgroundColor: theme.typography_settings.accentColor }}
              />
              <span
                className="h-px w-16 opacity-35"
                style={{ backgroundColor: theme.typography_settings.accentColor }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto w-full md:w-auto">
            <div
              className="app-scroll-row max-w-full flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md"
              style={{
                borderColor: theme.tile_settings.borderColor,
                backgroundColor: isDark ? 'rgba(21, 44, 37, 0.72)' : 'rgba(255, 255, 255, 0.76)',
              }}
            >
              {(['masonry', 'grid', 'timeline', 'scrapbook'] as const).map((layout) => (
                <button
                  key={layout}
                  type="button"
                  onClick={() => setViewLayout(layout)}
                  className="relative min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium capitalize whitespace-nowrap shrink-0 transition-colors"
                  style={{
                    color:
                      viewLayout === layout
                        ? isDark
                          ? '#0E1F1A'
                          : '#FFFFFF'
                        : theme.typography_settings.subtitleColor,
                  }}
                >
                  {viewLayout === layout && (
                    <motion.span
                      layoutId="mw-layout-pill"
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg"
                      style={{ backgroundColor: theme.typography_settings.accentColor }}
                      transition={effectiveReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative">{layout}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="wall-sort-toggle"
              onClick={() =>
                setSortOrder((s) => (s === 'newest' ? 'oldest' : s === 'oldest' ? 'custom' : 'newest'))
              }
              className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 backdrop-blur-md transition-transform active:scale-[0.98]"
              style={{
                borderColor: sortOrder === 'custom' ? theme.typography_settings.accentColor : theme.tile_settings.borderColor,
                backgroundColor: isDark ? 'rgba(21, 44, 37, 0.72)' : 'rgba(255, 255, 255, 0.78)',
                color: theme.typography_settings.titleColor,
              }}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>
                {sortOrder === 'custom'
                  ? viewerCopy.sortCustom
                  : sortOrder === 'newest'
                  ? viewerCopy.sortNewest
                  : viewerCopy.sortOldest}
              </span>
            </button>

            {detail.can_edit_content && detail.entries.length > 1 && (
              <button
                type="button"
                data-testid="viewer-reorder-toggle"
                onClick={() => {
                  setArrangeMode((v) => {
                    const next = !v;
                    if (next) setSortOrder('custom');
                    return next;
                  });
                }}
                className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 backdrop-blur-md transition-transform active:scale-[0.98]"
                style={{
                  borderColor: arrangeMode ? theme.typography_settings.accentColor : theme.tile_settings.borderColor,
                  backgroundColor: arrangeMode
                    ? theme.typography_settings.accentColor
                    : isDark
                    ? 'rgba(21, 44, 37, 0.72)'
                    : 'rgba(255, 255, 255, 0.78)',
                  color: arrangeMode ? '#FFFFFF' : theme.typography_settings.titleColor,
                }}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>{arrangeMode ? viewerCopy.doneArranging : viewerCopy.arrangeOrder}</span>
              </button>
            )}
          </div>
        </motion.div>

        {/* In-Wall Search, Category & Month Filter Toolbar */}
        {(detail.entries.length > 0) && (
          <div
            className="rounded-2xl border p-3 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 backdrop-blur-md saturate-150"
            style={{
              borderColor: theme.tile_settings.borderColor,
              backgroundColor: isDark ? 'rgba(21, 44, 37, 0.72)' : 'rgba(255, 255, 255, 0.76)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28)',
            }}
          >
            <div className="relative min-w-0 w-full sm:flex-1 sm:min-w-[200px]">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: theme.typography_settings.subtitleColor }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search memories, people, captions, or locations..."
                className="app-input w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-3 py-1.5 text-base sm:text-xs"
              />
            </div>

            {availableCategories.length > 0 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="app-input min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-base sm:text-xs"
              >
                <option value="all">All Categories</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}

            {availableMonths.length > 1 && (
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                aria-label="Jump to month"
                className="app-input min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-base sm:text-xs"
              >
                <option value="all">All Dates</option>
                {availableMonths.map((ym) => (
                  <option key={ym} value={ym}>
                    {ym}
                  </option>
                ))}
              </select>
            )}

            {(searchQuery || categoryFilter !== 'all' || monthFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('all');
                  setMonthFilter('all');
                }}
                className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0"
                style={{
                  borderColor: theme.tile_settings.borderColor,
                  color: theme.typography_settings.accentColor,
                }}
              >
                Clear Filters ({sortedEntries.length})
              </button>
            )}
          </div>
        )}

        {/* Inline Contribution Drawer */}
        {addOpen && canContribute && (
          <form
            ref={addFormRef}
            onSubmit={handleQuickAdd}
            encType="multipart/form-data"
            className="rounded-3xl border p-4 sm:p-6 space-y-5 backdrop-blur-md"
            style={{
              borderColor: theme.tile_settings.borderColor,
              backgroundColor: theme.tile_settings.cardBg,
              boxShadow: getShadowStyle(theme.tile_settings.shadow, isDark),
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-medium" style={{ fontFamily: titleFont }}>
                  Contribute a Memory
                </h2>
                <p className="text-xs mt-0.5" style={{ color: theme.typography_settings.subtitleColor }}>
                  Upload a picture, write a note, or share a voice or video keepsake.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                aria-label="Close contribution form"
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl flex items-center justify-center shrink-0"
                style={{ color: theme.typography_settings.subtitleColor }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dedicated Batch Photo Upload Field */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="contribute-photo-input"
                  className="text-xs font-medium"
                  style={{ color: theme.typography_settings.titleColor }}
                >
                  Upload Photographs (Optional · multi-select up to 20 MB each)
                </label>
                <span className="text-xs" style={{ color: theme.typography_settings.subtitleColor }}>
                  JPEG, PNG, WEBP, AVIF, HEIC
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setAddDragActive(true);
                }}
                onDragLeave={() => setAddDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setAddDragActive(false);
                  handleSelectAddFiles(e.dataTransfer.files);
                }}
                className="rounded-2xl border border-dashed p-4 space-y-3 transition-colors"
                style={{
                  borderColor: addDragActive
                    ? theme.typography_settings.accentColor
                    : theme.tile_settings.borderColor,
                  backgroundColor: isDark ? 'rgba(14,31,26,0.35)' : 'rgba(255,255,255,0.55)',
                }}
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                      style={{
                        borderColor: theme.tile_settings.borderColor,
                        color: theme.typography_settings.accentColor,
                      }}
                    >
                      <ImagePlus className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium" style={{ color: theme.typography_settings.titleColor }}>
                        Add one or multiple keepsake photographs
                      </p>
                      <p className="text-xs" style={{ color: theme.typography_settings.subtitleColor }}>
                        Choose multiple files below or drag &amp; drop pictures here.
                      </p>
                    </div>
                  </div>
                  <input
                    id="contribute-photo-input"
                    name="photo"
                    ref={addFileRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.gif,.bmp,.tif,.tiff"
                    onChange={(e) => {
                      handleSelectAddFiles(e.target.files);
                      e.target.value = '';
                    }}
                    className="app-input w-full sm:w-auto max-w-full min-w-0 overflow-hidden min-h-[44px] sm:min-h-[40px] px-2.5 py-1.5 text-xs file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:cursor-pointer"
                  />
                </div>
              </div>

              {addPhotoQueue.length > 0 && (
                <div
                  data-testid="viewer-contribute-photo-queue"
                  className="rounded-2xl border p-3.5 space-y-3"
                  style={{
                    borderColor: theme.tile_settings.borderColor,
                    backgroundColor: isDark ? 'rgba(14,31,26,0.35)' : 'rgba(255,255,255,0.55)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold tabular-nums" style={{ color: theme.typography_settings.titleColor }}>
                      {captureCopy.photosQueuedCount.replace('{n}', String(addPhotoQueue.length))}
                    </span>
                    {addPhotoQueue.length > 1 && (
                      <span className="text-[11px]" style={{ color: theme.typography_settings.subtitleColor }}>
                        {captureCopy.reorderHint}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {addPhotoQueue.map((item, idx) => {
                      const isDragging = addQueueDragIdx === idx;
                      const isDropTarget = addQueueDragOverIdx === idx && addQueueDragIdx !== null && addQueueDragIdx !== idx;
                      return (
                        <div
                          key={item.id}
                          data-testid={`viewer-contribute-queue-item-${idx}`}
                          draggable={!adding && addPhotoQueue.length > 1}
                          onDragStart={(e) => {
                            setAddQueueDragIdx(idx);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', String(idx));
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (addQueueDragOverIdx !== idx) setAddQueueDragOverIdx(idx);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const src = addQueueDragIdx ?? Number(e.dataTransfer.getData('text/plain'));
                            if (!Number.isNaN(src) && src !== idx) moveAddQueuedPhoto(src, idx);
                            setAddQueueDragIdx(null);
                            setAddQueueDragOverIdx(null);
                          }}
                          onDragEnd={() => {
                            setAddQueueDragIdx(null);
                            setAddQueueDragOverIdx(null);
                          }}
                          className={`rounded-xl border overflow-hidden flex flex-col ${
                            isDragging ? 'opacity-60' : ''
                          } ${isDropTarget ? 'ring-2' : ''}`}
                          style={{
                            borderColor: isDropTarget ? theme.typography_settings.accentColor : theme.tile_settings.borderColor,
                            backgroundColor: theme.tile_settings.cardBg,
                          }}
                        >
                          <div className="relative aspect-[4/3] bg-black/5 overflow-hidden">
                            <img
                              src={item.previewUrl}
                              alt={item.baseName}
                              className="w-full h-full object-cover select-none pointer-events-none"
                            />
                            <span
                              className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-white tabular-nums"
                              style={{ backgroundColor: idx === 0 ? theme.typography_settings.accentColor : 'rgba(20,20,20,0.72)' }}
                            >
                              {idx === 0 && addBatchMode === 'grouped' ? `#1 · ${captureCopy.coverBadge}` : `#${idx + 1}`}
                            </span>
                          </div>
                          <div className="p-1.5 flex items-center justify-between gap-1">
                            {addPhotoQueue.length > 1 ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={adding || idx === 0}
                                  data-testid={`viewer-contribute-move-earlier-${idx}`}
                                  aria-label={captureCopy.moveEarlier}
                                  onClick={() => moveAddQueuedPhoto(idx, idx - 1)}
                                  className="min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                                  style={{ borderColor: theme.tile_settings.borderColor, color: theme.typography_settings.titleColor }}
                                >
                                  <ArrowLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={adding || idx === addPhotoQueue.length - 1}
                                  data-testid={`viewer-contribute-move-later-${idx}`}
                                  aria-label={captureCopy.moveLater}
                                  onClick={() => moveAddQueuedPhoto(idx, idx + 1)}
                                  className="min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                                  style={{ borderColor: theme.tile_settings.borderColor, color: theme.typography_settings.titleColor }}
                                >
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] truncate px-1" style={{ color: theme.typography_settings.subtitleColor }}>
                                {item.baseName}
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={adding}
                              data-testid={`viewer-contribute-remove-${idx}`}
                              aria-label={captureCopy.removeFile}
                              onClick={() => removeAddQueuedPhoto(item.id)}
                              className="min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] rounded-lg border flex items-center justify-center shrink-0"
                              style={{ borderColor: theme.tile_settings.borderColor, color: theme.typography_settings.subtitleColor }}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {addPhotoQueue.length > 1 && (
                    <div className="pt-2 border-t space-y-2" style={{ borderColor: theme.tile_settings.borderColor }}>
                      <p className="text-xs font-medium" style={{ color: theme.typography_settings.titleColor }}>
                        {captureCopy.batchModeLabel}
                      </p>
                      <div role="radiogroup" aria-label={captureCopy.batchModeLabel} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={addBatchMode === 'grouped'}
                          onClick={() => setAddBatchMode('grouped')}
                          className="min-h-[50px] px-3 py-2 rounded-xl border text-left flex items-start gap-2.5"
                          style={{
                            borderColor: addBatchMode === 'grouped' ? theme.typography_settings.accentColor : theme.tile_settings.borderColor,
                            backgroundColor: addBatchMode === 'grouped' ? `${theme.typography_settings.accentColor}14` : theme.tile_settings.cardBg,
                          }}
                        >
                          <Layers className="w-4 h-4 mt-0.5 shrink-0" style={{ color: theme.typography_settings.accentColor }} />
                          <span>
                            <span className="block text-xs font-semibold" style={{ color: theme.typography_settings.titleColor }}>
                              {captureCopy.batchModeGrouped}
                            </span>
                            <span className="block text-[11px]" style={{ color: theme.typography_settings.subtitleColor }}>
                              {captureCopy.batchModeGroupedHint.replace('{n}', String(addPhotoQueue.length))}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={addBatchMode === 'separate'}
                          onClick={() => setAddBatchMode('separate')}
                          className="min-h-[50px] px-3 py-2 rounded-xl border text-left flex items-start gap-2.5"
                          style={{
                            borderColor: addBatchMode === 'separate' ? theme.typography_settings.accentColor : theme.tile_settings.borderColor,
                            backgroundColor: addBatchMode === 'separate' ? `${theme.typography_settings.accentColor}14` : theme.tile_settings.cardBg,
                          }}
                        >
                          <LayoutGrid className="w-4 h-4 mt-0.5 shrink-0" style={{ color: theme.typography_settings.accentColor }} />
                          <span>
                            <span className="block text-xs font-semibold" style={{ color: theme.typography_settings.titleColor }}>
                              {captureCopy.batchModeSeparate}
                            </span>
                            <span className="block text-[11px]" style={{ color: theme.typography_settings.subtitleColor }}>
                              {captureCopy.batchModeSeparateHint.replace('{n}', String(addPhotoQueue.length))}
                            </span>
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={addTitle}
                onChange={(e) => setAddTitle(e.target.value)}
                placeholder="Memory Title"
                className="app-input min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm"
              />
              <input
                type="text"
                value={addCaption}
                onChange={(e) => setAddCaption(e.target.value)}
                placeholder="Short Caption"
                className="app-input min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm"
              />
              <input
                type="date"
                value={toDateInputValue(addDate)}
                onChange={(e) => setAddDate(e.target.value)}
                className="app-input min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={addLocation}
                onChange={(e) => setAddLocation(e.target.value)}
                placeholder="Location (e.g. Grandma's Garden)"
                className="app-input min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
              />
              <input
                type="text"
                value={addCategories}
                onChange={(e) => setAddCategories(e.target.value)}
                placeholder="Categories (comma-separated)"
                className="app-input min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
              />
              <input
                type="text"
                value={addPeople}
                onChange={(e) => setAddPeople(e.target.value)}
                placeholder="People tagged (comma-separated)"
                className="app-input min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={addDescription}
              onChange={(e) => setAddDescription(e.target.value)}
              placeholder="Write the story behind this moment..."
              className="app-input w-full px-3 py-2 text-base sm:text-sm"
            />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium" style={{ color: theme.typography_settings.subtitleColor }}>
                  Additional Photos ({addExtraPhotos.length})
                </span>
                <div>
                  <input
                    ref={addExtrasRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.gif,.bmp,.tif,.tiff"
                    onChange={(e) => {
                      void handleExtraPhotosSelected(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingExtras}
                    onClick={() => addExtrasRef.current?.click()}
                    className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0"
                    style={{
                      borderColor: theme.tile_settings.borderColor,
                      color: theme.typography_settings.titleColor,
                    }}
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{uploadingExtras ? 'Uploading...' : 'Attach Extra Photos'}</span>
                  </button>
                </div>
              </div>
              {addExtraPhotos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {addExtraPhotos.map((item) => (
                    <div key={item.id} className="relative w-16 h-16 rounded-lg overflow-hidden border" style={{ borderColor: theme.tile_settings.borderColor }}>
                      <img src={item.thumbnail_url || item.signed_url || ''} alt={item.title || 'Extra photo'} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setAddExtraPhotos((prev) => prev.filter((p) => p.id !== item.id))}
                        aria-label="Remove extra photo"
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <VoiceRecorderCard
                resourceType="memory_wall"
                resourceId={wallId}
                onUploaded={(asset) => setAddAudioUrl(asset.signed_url || null)}
              />
              <VideoMemoryCard
                resourceType="memory_wall"
                resourceId={wallId}
                onUploaded={(asset) => setAddVideoUrl(asset.signed_url || null)}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={adding}
                className="min-h-[44px] sm:min-h-[42px] px-5 py-2 rounded-xl text-xs font-medium text-white disabled:opacity-60 whitespace-nowrap shrink-0"
                style={{ backgroundColor: theme.typography_settings.accentColor }}
              >
                {adding
                  ? addUploadStatusText ||
                    (addUploadPercent !== null ? `Uploading (${addUploadPercent}%)...` : 'Saving...')
                  : addPhotoQueue.length > 1 && addBatchMode === 'separate'
                  ? `Save ${addPhotoQueue.length} Memories`
                  : 'Save Memory'}
              </button>
            </div>
          </form>
        )}

        {/* Entries Rendering */}
        {sortedEntries.length === 0 ? (
          <div
            className="rounded-3xl border p-12 text-center backdrop-blur-md space-y-4"
            style={{
              borderColor: theme.tile_settings.borderColor,
              backgroundColor: theme.tile_settings.cardBg,
            }}
          >
            <div>
              <p className="text-2xl font-medium" style={{ fontFamily: titleFont }}>
                No memories posted yet
              </p>
              <p className="mt-1 text-sm" style={{ color: theme.typography_settings.subtitleColor }}>
                {canContribute
                  ? 'Upload a keepsake photograph or write your first family story to begin.'
                  : 'Check back soon as family members add photos and stories here.'}
              </p>
            </div>
            {canContribute && !addOpen && (
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="min-h-[42px] px-5 py-2.5 rounded-xl text-xs font-medium text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                style={{ backgroundColor: theme.typography_settings.accentColor }}
              >
                <ImagePlus className="w-4 h-4" />
                <span>Contribute &amp; Upload a Picture</span>
              </button>
            )}
          </div>
        ) : arrangeMode && detail.can_edit_content ? (
          <div data-testid="viewer-arrange-grid" className="space-y-4">
            <div
              className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 backdrop-blur-md"
              style={{
                borderColor: theme.typography_settings.accentColor,
                backgroundColor: isDark ? 'rgba(21, 44, 37, 0.85)' : 'rgba(255, 255, 255, 0.88)',
              }}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold" style={{ color: theme.typography_settings.titleColor }}>
                  {viewerCopy.sortCustom} · {sortedEntries.length}
                </p>
                <p className="text-[11px]" style={{ color: theme.typography_settings.subtitleColor }}>
                  {savingArrange ? viewerCopy.savingOrder : viewerCopy.dragToReorderHint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setArrangeMode(false)}
                className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-medium text-white shrink-0"
                style={{ backgroundColor: theme.typography_settings.accentColor }}
              >
                {viewerCopy.doneArranging}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedEntries.map((entry, idx) => {
                const photos = getEntryPhotos(entry);
                const isDragging = dragEntryId === entry.id;
                const isDropTarget = dragOverEntryId === entry.id && dragEntryId !== null && dragEntryId !== entry.id;
                return (
                  <div
                    key={entry.id}
                    data-testid={`viewer-arrange-card-${entry.id}`}
                    draggable
                    onDragStart={(e) => {
                      setDragEntryId(entry.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', entry.id);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverEntryId !== entry.id) setDragOverEntryId(entry.id);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const srcId = dragEntryId || e.dataTransfer.getData('text/plain');
                      if (srcId && srcId !== entry.id) {
                        moveViewerEntryById(srcId, entry.id);
                      }
                      setDragEntryId(null);
                      setDragOverEntryId(null);
                    }}
                    onDragEnd={() => {
                      setDragEntryId(null);
                      setDragOverEntryId(null);
                    }}
                    className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${
                      isDragging ? 'opacity-60 scale-[0.98]' : ''
                    } ${isDropTarget ? 'ring-2' : ''}`}
                    style={{
                      borderColor: isDropTarget ? theme.typography_settings.accentColor : theme.tile_settings.borderColor,
                      backgroundColor: theme.tile_settings.cardBg,
                    }}
                  >
                    <div>
                      {photos[0] && (
                        <div className="relative aspect-[4/3] overflow-hidden bg-black/5">
                          <img
                            src={photos[0].thumbnailUrl || photos[0].url}
                            alt={entry.title || 'Memory'}
                            className="w-full h-full object-cover select-none pointer-events-none"
                          />
                          <span
                            className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[11px] font-semibold tabular-nums inline-flex items-center gap-1"
                          >
                            <GripVertical className="w-3 h-3" />
                            #{idx + 1}
                          </span>
                        </div>
                      )}
                      <div className="p-3.5 space-y-1">
                        <p
                          className="text-lg font-medium truncate"
                          style={{ fontFamily: titleFont, color: theme.typography_settings.titleColor }}
                        >
                          {entry.title || 'Untitled Memory'}
                        </p>
                        <p className="text-[11px] tabular-nums" style={{ color: theme.typography_settings.subtitleColor }}>
                          {entry.entry_date}
                        </p>
                      </div>
                    </div>
                    <div
                      className="px-3.5 py-2.5 border-t flex items-center justify-between gap-2"
                      style={{ borderColor: theme.tile_settings.borderColor }}
                    >
                      <span className="text-[11px] tabular-nums font-medium" style={{ color: theme.typography_settings.subtitleColor }}>
                        #{idx + 1} / {sortedEntries.length}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          data-testid={`viewer-move-up-${idx}`}
                          aria-label={viewerCopy.moveUp}
                          onClick={() => moveViewerEntryOffset(entry.id, -1)}
                          className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-xl border flex items-center justify-center disabled:opacity-35"
                          style={{
                            borderColor: theme.tile_settings.borderColor,
                            color: theme.typography_settings.titleColor,
                          }}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sortedEntries.length - 1}
                          data-testid={`viewer-move-down-${idx}`}
                          aria-label={viewerCopy.moveDown}
                          onClick={() => moveViewerEntryOffset(entry.id, 1)}
                          className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-xl border flex items-center justify-center disabled:opacity-35"
                          style={{
                            borderColor: theme.tile_settings.borderColor,
                            color: theme.typography_settings.titleColor,
                          }}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {viewLayout === 'scrapbook' ? (
              <motion.div
                key="layout-scrapbook"
                variants={layoutFadeVariants}
                initial={effectiveReducedMotion ? false : 'hidden'}
                animate="visible"
                exit="exit"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 pt-2"
              >
                {sortedEntries.map((entry, idx) => {
                  const rot = SCRAPBOOK_ROTATIONS[idx % SCRAPBOOK_ROTATIONS.length];
                  const photos = getEntryPhotos(entry);
                  return (
                    <motion.article
                      key={entry.id}
                      initial={effectiveReducedMotion ? { rotate: rot } : { opacity: 0, y: 18, rotate: rot }}
                      whileInView={{ opacity: 1, y: 0, rotate: rot }}
                      viewport={{ once: true, margin: '0px 0px -50px 0px' }}
                      transition={{
                        duration: 0.45,
                        ease: [0.22, 1, 0.36, 1],
                        delay: cappedStaggerDelay(idx),
                      }}
                      whileHover={
                        canHover && !effectiveReducedMotion
                          ? { rotate: 0, scale: 1.02, y: -4 }
                          : undefined
                      }
                      className="relative bg-white text-stone-900 p-4 pb-6 border border-stone-200 shadow-lg"
                    >
                      {scrapbookCfg.showStickers && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-5 shadow-2xs rotate-1 border"
                          style={{
                            backgroundColor:
                              experience.occasionGroup === 'wedding'
                                ? 'rgba(247, 232, 234, 0.88)'
                                : experience.occasionGroup === 'baby'
                                ? 'rgba(232, 240, 252, 0.88)'
                                : 'rgba(254, 243, 199, 0.85)',
                            borderColor: `${theme.typography_settings.accentColor}45`,
                          }}
                        />
                      )}
                      {photos[0] && (
                        <button
                          type="button"
                          onClick={() => openLightbox(entry)}
                          className="group relative w-full aspect-[4/3] overflow-hidden mb-3 block bg-stone-100"
                        >
                          <ResponsivePicture
                            variants={photos[0].variants}
                            photoUrl={photos[0].url}
                            thumbnailUrl={photos[0].thumbnailUrl}
                            imageWidth={photos[0].imageWidth}
                            imageHeight={photos[0].imageHeight}
                            context="grid"
                            loading="lazy"
                            alt={entry.title || 'Scrapbook memory'}
                            className="block w-full h-full"
                            imgClassName="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                          />
                          {photos.length > 1 && (
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/65 text-white text-[11px] font-medium tabular-nums">
                              1 / {photos.length} photos
                            </span>
                          )}
                        </button>
                      )}
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className={`${
                              scrapbookCfg.handwritingFont === 'caveat' ? 'font-handwritten text-2xl' : 'text-xl font-medium'
                            }`}
                            style={{
                              fontFamily:
                                scrapbookCfg.handwritingFont === 'caveat' ? undefined : titleFont,
                            }}
                          >
                            {entry.title || 'Cherished Moment'}
                          </h3>
                          <button
                            type="button"
                            onClick={() => void handleToggleFavoriteEntry(entry)}
                            aria-label="Favorite entry"
                            className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] -mr-2 -my-1 flex items-center justify-center rounded-xl text-stone-400 hover:text-rose-600 transition-transform active:scale-90 shrink-0"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                favoritedIds[entry.id] || entry.is_favorited ? 'fill-rose-600 text-rose-600' : ''
                              }`}
                            />
                          </button>
                        </div>
                        {scrapbookCfg.showDatesOnPolaroid && (
                          <p className="text-[11px] tabular-nums text-stone-500">{entry.entry_date}</p>
                        )}
                        {entry.caption && (
                          <p className="font-handwritten text-lg text-amber-900">{entry.caption}</p>
                        )}
                        {entry.description && (
                          <p className="text-xs leading-relaxed text-stone-600">{entry.description}</p>
                        )}
                        {renderEntryMetadata(entry)}
                        {renderEntryMedia(entry)}
                      </div>
                    </motion.article>
                  );
                })}
              </motion.div>
            ) : viewLayout === 'timeline' ? (
              <motion.div
                key="layout-timeline"
                variants={layoutFadeVariants}
                initial={effectiveReducedMotion ? false : 'hidden'}
                animate="visible"
                exit="exit"
                className="space-y-10 max-w-3xl mx-auto"
              >
                {timelineGroups.map((group) => (
                  <section key={group.key} className="space-y-5">
                    <motion.div
                      initial={effectiveReducedMotion ? false : { opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: '0px 0px -40px 0px' }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      className="flex items-center gap-3"
                    >
                      <h2
                        className="text-2xl font-medium whitespace-nowrap"
                        style={{ fontFamily: titleFont, color: theme.typography_settings.titleColor }}
                      >
                        {group.label}
                      </h2>
                      <div className="h-px flex-1" style={{ backgroundColor: theme.tile_settings.borderColor }} />
                      <span className="text-xs tabular-nums" style={{ color: theme.typography_settings.subtitleColor }}>
                        {group.entries.length} {group.entries.length === 1 ? 'memory' : 'memories'}
                      </span>
                    </motion.div>
                    <div className="relative pl-6 space-y-6">
                      {/* Progressive animated timeline spine */}
                      <motion.div
                        aria-hidden="true"
                        variants={timelineSpineVariants}
                        initial={effectiveReducedMotion ? false : 'hidden'}
                        whileInView="visible"
                        viewport={{ once: true, margin: '0px 0px -40px 0px' }}
                        className="absolute left-0 top-2 bottom-2 w-0.5 origin-top rounded-full"
                        style={{ backgroundColor: `${theme.typography_settings.accentColor}4D` }}
                      />
                      {group.entries.map((entry, idx) => {
                        const photos = getEntryPhotos(entry);
                        return (
                          <div key={entry.id} className="relative">
                            <motion.span
                              aria-hidden="true"
                              variants={timelineNodeVariants}
                              initial={effectiveReducedMotion ? false : 'hidden'}
                              whileInView="visible"
                              viewport={{ once: true, margin: '0px 0px -40px 0px' }}
                              className="absolute -left-[29px] top-6 w-3 h-3 rounded-full ring-4"
                              style={{
                                backgroundColor: theme.typography_settings.accentColor,
                                boxShadow: `0 0 0 4px ${theme.background_color}`,
                              }}
                            />
                            <motion.article
                              custom={cappedStaggerDelay(idx)}
                              variants={moodVariants}
                              initial={effectiveReducedMotion ? false : 'hidden'}
                              whileInView="visible"
                              viewport={{ once: true, margin: '0px 0px -50px 0px' }}
                              whileHover={hoverMotion}
                              className="flex flex-col sm:flex-row gap-5 items-start"
                              style={{
                                ...frameStyles.containerStyle,
                                ...cardSurfaceTreatmentStyle,
                                boxShadow: getShadowStyle(theme.tile_settings.shadow, isDark),
                              }}
                            >
                              {photos[0] && (
                                <button
                                  type="button"
                                  onClick={() => openLightbox(entry)}
                                  className="group relative w-full sm:w-56 aspect-[4/3] overflow-hidden shrink-0"
                                  style={{ borderRadius: frameStyles.imageRadius }}
                                >
                                  <ResponsivePicture
                                    variants={photos[0].variants}
                                    photoUrl={photos[0].url}
                                    thumbnailUrl={photos[0].thumbnailUrl}
                                    imageWidth={photos[0].imageWidth}
                                    imageHeight={photos[0].imageHeight}
                                    context="grid"
                                    loading="lazy"
                                    alt={entry.title || 'Memory'}
                                    className="block w-full h-full"
                                    imgClassName="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                                  />
                                  {photos.length > 1 && (
                                    <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/65 text-white text-[11px] font-medium tabular-nums">
                                      1 / {photos.length}
                                    </span>
                                  )}
                                </button>
                              )}
                              <div className="space-y-1.5 flex-1 p-1 w-full">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className="text-xs font-medium tabular-nums"
                                    style={{ color: theme.typography_settings.accentColor }}
                                  >
                                    {entry.entry_date}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleFavoriteEntry(entry)}
                                    aria-label="Favorite entry"
                                    className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] -mr-2 -my-1 flex items-center justify-center rounded-xl transition-transform active:scale-90 shrink-0"
                                    style={{ color: favoritedIds[entry.id] || entry.is_favorited ? '#E11D48' : theme.typography_settings.subtitleColor }}
                                  >
                                    <Heart className={`w-4 h-4 ${favoritedIds[entry.id] || entry.is_favorited ? 'fill-current' : ''}`} />
                                  </button>
                                </div>
                                <h3
                                  className="text-2xl font-medium"
                                  style={{ fontFamily: titleFont, color: theme.typography_settings.titleColor }}
                                >
                                  {entry.title || 'Cherished Moment'}
                                </h3>
                                {entry.caption && (
                                  <p className="text-xs font-medium" style={{ color: theme.typography_settings.subtitleColor }}>
                                    {entry.caption}
                                  </p>
                                )}
                                {entry.description && (
                                  <p className="text-sm leading-relaxed" style={{ color: theme.typography_settings.subtitleColor }}>
                                    {entry.description}
                                  </p>
                                )}
                                {renderEntryMetadata(entry)}
                                {renderEntryMedia(entry)}
                              </div>
                            </motion.article>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </motion.div>
            ) : viewLayout === 'masonry' ? (
              <motion.div
                key="layout-masonry"
                variants={layoutFadeVariants}
                initial={effectiveReducedMotion ? false : 'hidden'}
                animate="visible"
                exit="exit"
                className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5"
              >
                {sortedEntries.map((entry, idx) => {
                  const photos = getEntryPhotos(entry);
                  return (
                    <motion.article
                      key={entry.id}
                      className="break-inside-avoid relative overflow-hidden"
                      custom={cappedStaggerDelay(idx)}
                      variants={moodVariants}
                      initial={effectiveReducedMotion ? false : 'hidden'}
                      whileInView="visible"
                      viewport={{ once: true, margin: '0px 0px -60px 0px' }}
                      whileHover={hoverMotion}
                      style={{
                        ...frameStyles.containerStyle,
                        ...cardSurfaceTreatmentStyle,
                        boxShadow: getShadowStyle(theme.tile_settings.shadow, isDark),
                      }}
                    >
                      {experience.cardTreatment === 'celebration-pop' && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-1 opacity-80"
                          style={{ backgroundColor: theme.typography_settings.accentColor }}
                        />
                      )}
                      {photos[0] && (
                        <button
                          type="button"
                          onClick={() => openLightbox(entry)}
                          className="group relative w-full block overflow-hidden mb-3"
                          style={{ borderRadius: frameStyles.imageRadius }}
                        >
                          <ResponsivePicture
                            variants={photos[0].variants}
                            photoUrl={photos[0].url}
                            thumbnailUrl={photos[0].thumbnailUrl}
                            imageWidth={photos[0].imageWidth}
                            imageHeight={photos[0].imageHeight}
                            context="grid"
                            loading="lazy"
                            alt={entry.title || 'Memory'}
                            className="block w-full"
                            imgClassName="w-full h-auto object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                          />
                          {photos.length > 1 && (
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/65 text-white text-[11px] font-medium tabular-nums">
                              +{photos.length - 1} more
                            </span>
                          )}
                        </button>
                      )}
                      <div className="px-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3
                            className="text-xl font-medium"
                            style={{ fontFamily: titleFont, color: theme.typography_settings.titleColor }}
                          >
                            {entry.title || 'Memory'}
                          </h3>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] tabular-nums" style={{ color: theme.typography_settings.accentColor }}>
                              {entry.entry_date}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleToggleFavoriteEntry(entry)}
                              aria-label="Favorite entry"
                              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] -mr-2 -my-1 flex items-center justify-center rounded-xl transition-transform active:scale-90 shrink-0"
                              style={{ color: favoritedIds[entry.id] || entry.is_favorited ? '#E11D48' : theme.typography_settings.subtitleColor }}
                            >
                              <Heart className={`w-3.5 h-3.5 ${favoritedIds[entry.id] || entry.is_favorited ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>
                        {entry.caption && (
                          <p className="text-xs font-medium" style={{ color: theme.typography_settings.accentColor }}>
                            {entry.caption}
                          </p>
                        )}
                        {entry.description && (
                          <p className="text-xs leading-relaxed" style={{ color: theme.typography_settings.subtitleColor }}>
                            {entry.description}
                          </p>
                        )}
                        {renderEntryMetadata(entry)}
                        {renderEntryMedia(entry)}
                      </div>
                    </motion.article>
                  );
                })}
              </motion.div>
            ) : (
              <motion.div
                key="layout-grid"
                variants={layoutFadeVariants}
                initial={effectiveReducedMotion ? false : 'hidden'}
                animate="visible"
                exit="exit"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {sortedEntries.map((entry, idx) => {
                  const photos = getEntryPhotos(entry);
                  return (
                    <motion.article
                      key={entry.id}
                      className="flex flex-col relative overflow-hidden"
                      custom={cappedStaggerDelay(idx)}
                      variants={moodVariants}
                      initial={effectiveReducedMotion ? false : 'hidden'}
                      whileInView="visible"
                      viewport={{ once: true, margin: '0px 0px -60px 0px' }}
                      whileHover={hoverMotion}
                      style={{
                        ...frameStyles.containerStyle,
                        ...cardSurfaceTreatmentStyle,
                        boxShadow: getShadowStyle(theme.tile_settings.shadow, isDark),
                      }}
                    >
                      {experience.cardTreatment === 'celebration-pop' && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-1 opacity-80"
                          style={{ backgroundColor: theme.typography_settings.accentColor }}
                        />
                      )}
                      {photos[0] && (
                        <button
                          type="button"
                          onClick={() => openLightbox(entry)}
                          className="group relative w-full aspect-[4/3] overflow-hidden mb-3"
                          style={{ borderRadius: frameStyles.imageRadius }}
                        >
                          <ResponsivePicture
                            variants={photos[0].variants}
                            photoUrl={photos[0].url}
                            thumbnailUrl={photos[0].thumbnailUrl}
                            imageWidth={photos[0].imageWidth}
                            imageHeight={photos[0].imageHeight}
                            context="grid"
                            loading="lazy"
                            alt={entry.title || 'Memory'}
                            className="block w-full h-full"
                            imgClassName="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                          />
                          {photos.length > 1 && (
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/65 text-white text-[11px] font-medium tabular-nums">
                              1 / {photos.length}
                            </span>
                          )}
                        </button>
                      )}
                      <div className="px-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3
                            className="text-xl font-medium truncate"
                            style={{ fontFamily: titleFont, color: theme.typography_settings.titleColor }}
                          >
                            {entry.title || 'Memory'}
                          </h3>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] tabular-nums" style={{ color: theme.typography_settings.accentColor }}>
                              {entry.entry_date}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleToggleFavoriteEntry(entry)}
                              aria-label="Favorite entry"
                              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] -mr-2 -my-1 flex items-center justify-center rounded-xl transition-transform active:scale-90 shrink-0"
                              style={{ color: favoritedIds[entry.id] || entry.is_favorited ? '#E11D48' : theme.typography_settings.subtitleColor }}
                            >
                              <Heart className={`w-3.5 h-3.5 ${favoritedIds[entry.id] || entry.is_favorited ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>
                        {entry.caption && (
                          <p className="text-xs font-medium" style={{ color: theme.typography_settings.accentColor }}>
                            {entry.caption}
                          </p>
                        )}
                        {entry.description && (
                          <p className="text-xs leading-relaxed line-clamp-3" style={{ color: theme.typography_settings.subtitleColor }}>
                            {entry.description}
                          </p>
                        )}
                        {renderEntryMetadata(entry)}
                        {renderEntryMedia(entry)}
                      </div>
                    </motion.article>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      {/* Cinematic Fullscreen Lightbox + Comments/Reactions */}
      <AnimatePresence>
        {activeLightbox && (
          <motion.div
            key="mw-lightbox-backdrop"
            variants={lightboxBackdropVariants}
            initial={effectiveReducedMotion ? false : 'hidden'}
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-0 sm:p-4"
            onClick={() => setLightboxIndex(null)}
            role="dialog"
            aria-modal="true"
            aria-label={activeLightbox.title || 'Memory Viewer'}
          >
            <motion.div
              key="mw-lightbox-dialog"
              data-testid="memory-wall-lightbox"
              variants={lightboxModalVariants}
              initial={effectiveReducedMotion ? false : 'hidden'}
              animate="visible"
              exit="exit"
              className="w-full h-[100dvh] sm:h-auto sm:max-w-4xl sm:max-h-[94dvh] rounded-none sm:rounded-3xl flex flex-col sm:block overflow-hidden sm:overflow-y-auto overscroll-contain shadow-2xl relative border-0 sm:border"
              style={{
                backgroundColor: isDark ? '#12241E' : '#FFFFFF',
                borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(226, 214, 197, 0.7)',
                ['--app-surface' as string]: isDark ? '#183028' : '#FFFFFF',
                ['--app-background' as string]: isDark ? '#12241E' : '#FBF5EE',
                ['--app-text' as string]: isDark ? '#F5EFE2' : '#1C1917',
                ['--app-muted' as string]: isDark ? 'rgba(245, 239, 226, 0.68)' : '#78716C',
                ['--app-border' as string]: isDark ? 'rgba(255,255,255,0.14)' : '#E7E5E4',
                ['--app-primary' as string]: theme.typography_settings.accentColor,
              }}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => {
                if (
                  lbZoom.isZoomed ||
                  e.touches.length > 1 ||
                  (e.target instanceof Element &&
                    Boolean(e.target.closest('input, textarea, select, button, a, audio, video, [data-no-swipe="true"]')))
                ) {
                  lightboxTouchStartRef.current = null;
                  return;
                }
                const touch = e.touches[0];
                lightboxTouchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
              }}
              onTouchEnd={(e) => {
                if (lbZoom.isZoomed || !lightboxTouchStartRef.current || sortedEntries.length <= 1) {
                  lightboxTouchStartRef.current = null;
                  return;
                }
                const touch = e.changedTouches[0];
                if (!touch) {
                  lightboxTouchStartRef.current = null;
                  return;
                }
                const deltaX = touch.clientX - lightboxTouchStartRef.current.x;
                const deltaY = touch.clientY - lightboxTouchStartRef.current.y;
                lightboxTouchStartRef.current = null;
                if (Math.abs(deltaX) < 56 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.4) return;
                setLightboxPhotoIndex(0);
                if (deltaX > 0) {
                  setLightboxIndex((i) =>
                    i === null ? 0 : (i - 1 + sortedEntries.length) % sortedEntries.length
                  );
                } else {
                  setLightboxIndex((i) => (i === null ? 0 : (i + 1) % sortedEntries.length));
                }
              }}
            >
              {lightboxPopBurst && !effectiveReducedMotion && (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-40 z-20 overflow-hidden" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, idx) => (
                    <motion.span
                      key={idx}
                      initial={{ y: -8, opacity: 1, rotate: 0 }}
                      animate={{
                        y: 160,
                        x: (idx % 2 === 0 ? 1 : -1) * (12 + (idx % 4) * 10),
                        opacity: 0,
                        rotate: idx * 38,
                      }}
                      transition={{ duration: 1.1, delay: (idx % 4) * 0.05, ease: 'easeOut' }}
                      className="absolute top-0 w-2 h-2 rounded-xs"
                      style={{
                        left: `${10 + ((idx * 7.2) % 80)}%`,
                        backgroundColor:
                          idx % 3 === 0
                            ? theme.typography_settings.accentColor
                            : idx % 3 === 1
                            ? '#F2B94B'
                            : '#E88FA1',
                      }}
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label={viewerCopy.closeViewer}
                className="absolute top-3 right-3 z-20 min-w-[44px] min-h-[44px] rounded-full bg-black/65 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              {activeLightboxPhoto && (
                <div
                  data-testid="lightbox-photo"
                  className="bg-[#0d0c0b] flex-1 min-h-0 sm:flex-none flex flex-col items-center relative"
                >
                  <div
                    className="relative flex-1 sm:flex-none w-full h-full sm:h-auto sm:max-h-[75dvh] flex items-center justify-center p-2 overflow-hidden"
                    onTouchStart={lbZoom.handlers.onTouchStart}
                    onTouchMove={lbZoom.handlers.onTouchMove}
                    onTouchEnd={lbZoom.handlers.onTouchEnd}
                    onDoubleClick={() => lbZoom.toggleDoubleTap()}
                  >
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`mw-lb-wrap-${activeLightbox.id}-${activeLightboxPhoto.url}`}
                        initial={effectiveReducedMotion ? false : { opacity: 0, scale: 0.985 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={effectiveReducedMotion ? undefined : { opacity: 0, scale: 0.99 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="flex items-center justify-center h-full sm:h-auto sm:max-h-[73dvh] w-full"
                      >
                        <div style={lbZoom.transformStyle} className="flex items-center justify-center h-full sm:h-auto sm:max-h-[73dvh] w-full">
                          <ResponsivePicture
                            variants={activeLightboxPhoto.variants}
                            photoUrl={activeLightboxPhoto.url}
                            thumbnailUrl={activeLightboxPhoto.thumbnailUrl}
                            imageWidth={activeLightboxPhoto.imageWidth}
                            imageHeight={activeLightboxPhoto.imageHeight}
                            context="fullscreen"
                            alt={activeLightbox.title || 'Memory'}
                            className="flex items-center justify-center h-full sm:h-auto sm:max-h-[73dvh] w-full"
                            imgClassName="max-h-full sm:max-h-[73dvh] max-w-full w-auto object-contain select-none"
                          />
                        </div>
                      </motion.div>
                    </AnimatePresence>

                    {/* Mobile bottom dark gradient title & date overlay */}
                    <div
                      className="sm:hidden pointer-events-none absolute inset-x-0 bottom-0 px-4 pt-12 pb-3"
                      style={{
                        background:
                          'linear-gradient(to top, rgba(0,0,0,0.84) 0%, rgba(0,0,0,0.48) 60%, rgba(0,0,0,0) 100%)',
                      }}
                    >
                      <p
                        className="text-xl leading-snug font-medium break-words text-white"
                        style={{ fontFamily: titleFont, textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
                      >
                        {activeLightbox.title || viewerCopy.untitledMemory}
                      </p>
                      <p
                        className="mt-1 text-xs text-white/80 tabular-nums"
                        style={{ textShadow: '0 1px 4px rgba(0,0,0,0.55)' }}
                      >
                        {formatLocalizedDate(activeLightbox.entry_date, language)}
                        {activeLightbox.location ? ` · ${activeLightbox.location}` : ''}
                      </p>
                    </div>

                    {lbZoom.isZoomed ? (
                      <button
                        type="button"
                        onClick={() => lbZoom.reset()}
                        className="absolute top-3 left-3 sm:top-auto sm:bottom-3 z-20 min-h-[44px] sm:min-h-[40px] px-3 rounded-full bg-black/70 text-white text-xs font-medium"
                      >
                        {viewerCopy.resetZoom}
                      </button>
                    ) : (
                      <span className="pointer-events-none sm:hidden absolute top-3 left-3 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] text-white/80">
                        {viewerCopy.zoomInHint}
                      </span>
                    )}

                    {activeLightboxPhotos.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxPhotoIndex((i) => (i - 1 + activeLightboxPhotos.length) % activeLightboxPhotos.length)
                          }
                          aria-label={viewerCopy.previousPhoto}
                          className="absolute left-3 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition-colors"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setLightboxPhotoIndex((i) => (i + 1) % activeLightboxPhotos.length)}
                          aria-label={viewerCopy.nextPhoto}
                          className="absolute right-3 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition-colors"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}
                  </div>
                  {activeLightboxPhotos.length > 1 && (
                    <div data-no-swipe="true" className="shrink-0 flex items-center gap-2 p-2.5 overflow-x-auto max-w-full">
                      {activeLightboxPhotos.map((ph, idx) => (
                        <button
                          key={ph.url}
                          type="button"
                          onClick={() => setLightboxPhotoIndex(idx)}
                          className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                            idx === Math.min(lightboxPhotoIndex, activeLightboxPhotos.length - 1)
                              ? 'border-white scale-105'
                              : 'border-transparent opacity-60 hover:opacity-100'
                          }`}
                        >
                          <img src={ph.url} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Mobile View Details Toggle + Entry Prev/Next Thumb Bar */}
              <div
                className="sm:hidden shrink-0 px-3 py-2 border-t flex items-center gap-2 pb-safe"
                style={{
                  backgroundColor: isDark ? '#12241E' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(255,255,255,0.14)' : '#E7E5E4',
                }}
              >
                <button
                  type="button"
                  data-testid="lightbox-view-details-toggle"
                  aria-expanded={lightboxDetailsOpen}
                  onClick={() => setLightboxDetailsOpen((v) => !v)}
                  className="flex-1 min-h-[44px] px-4 rounded-xl border flex items-center justify-center gap-2 text-sm font-medium transition-colors"
                  style={{
                    borderColor: isDark ? 'rgba(255,255,255,0.18)' : '#E7E5E4',
                    backgroundColor: isDark ? '#183028' : '#FBF5EE',
                    color: theme.typography_settings.accentColor,
                  }}
                >
                  <span>{lightboxDetailsOpen ? viewerCopy.hideDetails : viewerCopy.viewDetails}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`w-4 h-4 transition-transform duration-200 ${lightboxDetailsOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {sortedEntries.length > 1 && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setLightboxPhotoIndex(0);
                        setLightboxIndex((i) =>
                          i === null ? 0 : (i - 1 + sortedEntries.length) % sortedEntries.length
                        );
                      }}
                      className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center"
                      style={{
                        borderColor: isDark ? 'rgba(255,255,255,0.18)' : '#E7E5E4',
                        color: isDark ? '#F5EFE2' : '#44403C',
                      }}
                      aria-label={viewerCopy.previousMemory}
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <span
                      className="text-xs tabular-nums px-1"
                      style={{ color: isDark ? 'rgba(245, 239, 226, 0.72)' : '#78716C' }}
                    >
                      {(lightboxIndex ?? 0) + 1}/{sortedEntries.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setLightboxPhotoIndex(0);
                        setLightboxIndex((i) => (i === null ? 0 : (i + 1) % sortedEntries.length));
                      }}
                      className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center"
                      style={{
                        borderColor: isDark ? 'rgba(255,255,255,0.18)' : '#E7E5E4',
                        color: isDark ? '#F5EFE2' : '#44403C',
                      }}
                      aria-label={viewerCopy.nextMemory}
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                )}
              </div>

              <div
                className={`${
                  lightboxDetailsOpen ? 'block max-h-[50dvh] overflow-y-auto overscroll-contain border-t pb-safe' : 'hidden'
                } sm:block sm:max-h-none sm:overflow-visible sm:border-t-0 p-4 sm:p-6 space-y-4`}
                style={{
                  borderColor: isDark ? 'rgba(255,255,255,0.14)' : '#E7E5E4',
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-col min-w-0">
                    {/* Mobile-first: Photo Title immediately under photo; Desktop preserves Date -> Title */}
                    <p
                      data-testid="lightbox-metadata"
                      className="order-2 sm:order-1 mt-1 sm:mt-0 sm:mb-1 text-xs font-medium tabular-nums"
                      style={{ color: isDark ? 'rgba(245, 239, 226, 0.65)' : '#8A7E72' }}
                    >
                      {formatLocalizedDate(activeLightbox.entry_date, language)}
                      {activeLightbox.location ? ` · ${activeLightbox.location}` : ''}
                    </p>
                    <h3
                      data-testid="lightbox-title"
                      className="order-1 sm:order-2 text-2xl font-medium break-words"
                      style={{
                        fontFamily: titleFont,
                        color: isDark ? '#F5EFE2' : '#1C1917',
                      }}
                    >
                      {activeLightbox.title || viewerCopy.untitledMemory}
                    </h3>
                    {(activeLightbox.caption ||
                      activeLightbox.description ||
                      activeLightbox.categories?.length ||
                      activeLightbox.people_tags?.length) && (
                      <div className="order-3 mt-1.5 space-y-1.5">
                        {activeLightbox.caption && (
                          <p
                            className="text-sm font-medium break-words"
                            style={{ color: theme.typography_settings.accentColor }}
                          >
                            {activeLightbox.caption}
                          </p>
                        )}
                        {activeLightbox.description && (
                          <p
                            className="text-sm leading-relaxed break-words"
                            style={{ color: isDark ? 'rgba(245, 239, 226, 0.8)' : '#57534E' }}
                          >
                            {activeLightbox.description}
                          </p>
                        )}
                        {(activeLightbox.categories?.length || activeLightbox.people_tags?.length) ? (
                          <p
                            className="text-xs"
                            style={{ color: isDark ? 'rgba(245, 239, 226, 0.6)' : '#78716C' }}
                          >
                            {[
                              ...(activeLightbox.categories || []),
                              ...(activeLightbox.people_tags || []).map((p) => `With ${p}`),
                            ].join(' · ')}
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>

                  {sortedEntries.length > 1 && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setLightboxPhotoIndex(0);
                          setLightboxIndex((i) =>
                            i === null ? 0 : (i - 1 + sortedEntries.length) % sortedEntries.length
                          );
                        }}
                        className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors"
                        style={{
                          borderColor: isDark ? 'rgba(255,255,255,0.18)' : '#E7E5E4',
                          color: isDark ? '#F5EFE2' : '#44403C',
                        }}
                        aria-label={viewerCopy.previousMemory}
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <span
                        className="text-xs tabular-nums px-1"
                        style={{ color: isDark ? 'rgba(245, 239, 226, 0.65)' : '#78716C' }}
                      >
                        {(lightboxIndex ?? 0) + 1} / {sortedEntries.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLightboxPhotoIndex(0);
                          setLightboxIndex((i) => (i === null ? 0 : (i + 1) % sortedEntries.length));
                        }}
                        className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors"
                        style={{
                          borderColor: isDark ? 'rgba(255,255,255,0.18)' : '#E7E5E4',
                          color: isDark ? '#F5EFE2' : '#44403C',
                        }}
                        aria-label={viewerCopy.nextMemory}
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                  )}
                </div>

                {activeLightbox.audio_url && (
                  <audio controls src={activeLightbox.audio_url} className="w-full h-10" />
                )}
                {activeLightbox.video_url && (
                  <video controls playsInline src={activeLightbox.video_url} className="w-full max-h-64 rounded-xl bg-black" />
                )}

                {commentsEnabled && (
                  <CommentsReactionsPanel
                    resourceType="memory_wall"
                    resourceId={wallId}
                    entryId={activeLightbox.id}
                    canComment={isAuthenticated || detail.can_edit_content}
                    canModerate={detail.resource_role === 'owner'}
                    compact
                    showFamilyNotesMobileOnly
                  />
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <PdfBookExportModal
        open={pdfOpen}
        resourceType="memory_wall"
        resourceId={wallId}
        defaultTitle={wall.title}
        defaultSubtitle={wall.description}
        onClose={() => setPdfOpen(false)}
      />

      <SlideshowPlayerModal
        open={slideshowOpen}
        title={wall.title}
        items={sortedEntries.map((e) => ({
          id: e.id,
          title: e.title || 'Cherished Memory',
          caption: e.caption || e.description,
          date: e.entry_date,
          imageUrl: e.photo_url || e.thumbnail_url,
        }))}
        onOpenPdfExport={() => setPdfOpen(true)}
        onClose={() => setSlideshowOpen(false)}
      />
    </div>
  );
}
