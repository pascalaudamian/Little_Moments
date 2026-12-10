import React, { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Heart,
  ImagePlus,
  LayoutGrid,
  Lock,
  MapPin,
  Play,
  Search,
  Settings,
  Trash2,
  Upload,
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
  toggleFavorite,
  uploadMediaAsset,
  uploadMemoryWallEntry,
} from '../../lib/api';
import {
  FONT_FAMILY_MAP,
  getPhotoFrameStyles,
  getShadowStyle,
  mergeThemeConfig,
} from '../../lib/themes';
import { motion } from 'motion/react';
import { useAccessibility } from '../../lib/accessibility';
import { cappedStaggerDelay, revealVariants, useCanHover } from '../../lib/motion';
import { ThemeBackgroundLayer } from '../ThemeBackgroundLayer';
import { ThemeEffectsCanvas } from '../ThemeEffectsCanvas';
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
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [viewLayout, setViewLayout] = useState<MemoryWallLayout>('masonry');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxPhotoIndex, setLightboxPhotoIndex] = useState(0);
  const canHover = useCanHover();
  const { effectiveReducedMotion } = useAccessibility();
  const [favoritedIds, setFavoritedIds] = useState<Record<string, boolean>>({});
  const [pdfOpen, setPdfOpen] = useState(false);
  const [slideshowOpen, setSlideshowOpen] = useState(false);

  // Contribution drawer for authorized contributors
  const [addOpen, setAddOpen] = useState(false);
  const [addFile, setAddFile] = useState<File | null>(null);
  const [addFilePreview, setAddFilePreview] = useState<string | null>(null);
  const [addDragActive, setAddDragActive] = useState(false);
  const [addUploadPercent, setAddUploadPercent] = useState<number | null>(null);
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

  useEffect(() => {
    if (!addOpen) return;
    requestAnimationFrame(() => {
      addFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [addOpen]);

  useEffect(() => {
    if (!addFile) {
      setAddFilePreview(null);
      return;
    }
    const url = URL.createObjectURL(addFile);
    setAddFilePreview(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [addFile]);

  const handleSelectAddFile = (file: File | null) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      notify('Please choose an image up to 20 MB.', 'error');
      return;
    }
    setAddFile(file);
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
    list.sort((a, b) =>
      sortOrder === 'newest'
        ? b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at)
        : a.entry_date.localeCompare(b.entry_date) || a.created_at.localeCompare(b.created_at)
    );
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

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !addFile &&
      addExtraPhotos.length === 0 &&
      !addTitle.trim() &&
      !addCaption.trim() &&
      !addAudioUrl &&
      !addVideoUrl
    ) {
      notify('Please select media or enter a title.', 'error');
      return;
    }
    setAdding(true);
    setAddUploadPercent(addFile ? 0 : null);
    try {
      const res = await uploadMemoryWallEntry(
        wallId,
        addFile,
        {
          title: addTitle.trim(),
          caption: addCaption.trim(),
          description: addDescription.trim(),
          entry_date: addDate || null,
          location: addLocation.trim(),
          categories: addCategories
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          people_tags: addPeople
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          media_items: addExtraPhotos,
          audio_url: addAudioUrl,
          video_url: addVideoUrl,
        },
        addFile ? (pct) => setAddUploadPercent(pct) : undefined
      );
      setAddFile(null);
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
        res.entry.approval_status === 'pending'
          ? 'Memory submitted for owner approval.'
          : 'Memory added.',
        'success'
      );
      await loadWall();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setAdding(false);
      setAddUploadPercent(null);
    }
  };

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
  const isDark = Boolean(theme.custom_design_settings?.isDark);
  const titleFont = FONT_FAMILY_MAP[theme.typography_settings.titleFont || 'cormorant'];
  const bodyFont = FONT_FAMILY_MAP[theme.typography_settings.bodyFont || 'plus-jakarta'];
  const frameStyles = getPhotoFrameStyles(
    theme.tile_settings.photoFrameStyle || 'polaroid',
    theme.tile_settings,
    theme.typography_settings.accentColor,
    isDark
  );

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
      <ThemeEffectsCanvas
        effects={theme.background_effects}
        accentColor={theme.typography_settings.accentColor}
        isDark={isDark}
      />

      {/* Sticky Top Navigation */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          borderColor: theme.tile_settings.borderColor,
          backgroundColor: isDark ? 'rgba(14, 31, 26, 0.86)' : 'rgba(250, 248, 243, 0.88)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackWorkspace}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
              style={{
                borderColor: theme.tile_settings.borderColor,
                backgroundColor: theme.tile_settings.cardBg,
                color: theme.typography_settings.titleColor,
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isAuthenticated ? 'Workspace' : 'Home'}</span>
            </button>
            <span
              className="text-lg sm:text-xl font-medium truncate"
              style={{ fontFamily: titleFont, color: theme.typography_settings.titleColor }}
            >
              {wall.title}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageDropdown id="memory-wall-language-select" theme={theme} compactOnMobile />
            <AccessibilityTrigger theme={theme} compact />
            {sortedEntries.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setSlideshowOpen(true)}
                  className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5"
                  style={{
                    borderColor: theme.tile_settings.borderColor,
                    backgroundColor: theme.tile_settings.cardBg,
                    color: theme.typography_settings.titleColor,
                  }}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Slideshow</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPdfOpen(true)}
                  className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5"
                  style={{
                    borderColor: theme.tile_settings.borderColor,
                    backgroundColor: theme.tile_settings.cardBg,
                    color: theme.typography_settings.titleColor,
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">PDF Book</span>
                </button>
              </>
            )}

            {canContribute && (
              <button
                type="button"
                onClick={() => setAddOpen((v) => !v)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                style={{ backgroundColor: theme.typography_settings.accentColor }}
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Contribute</span>
              </button>
            )}
            {(detail.resource_role === 'owner' ||
              detail.can_edit_content ||
              detail.can_customize_theme) && (
              <button
                type="button"
                onClick={() => onManageWall(wall.id)}
                className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5"
                style={{
                  borderColor: theme.tile_settings.borderColor,
                  backgroundColor: theme.tile_settings.cardBg,
                  color: theme.typography_settings.titleColor,
                }}
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Studio</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 relative z-20 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8 focus:outline-none">
        {/* Hero Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-wider"
              style={{ color: theme.typography_settings.accentColor }}
            >
              Memory Wall{wall.owner_name ? ` · Curated by ${wall.owner_name}` : ''}
            </p>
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
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <div
              className="flex items-center gap-1 p-1 rounded-xl border"
              style={{
                borderColor: theme.tile_settings.borderColor,
                backgroundColor: theme.tile_settings.cardBg,
              }}
            >
              {(['masonry', 'grid', 'timeline', 'scrapbook'] as const).map((layout) => (
                <button
                  key={layout}
                  type="button"
                  onClick={() => setViewLayout(layout)}
                  className="relative px-3 py-1.5 rounded-lg text-xs font-medium capitalize"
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
              onClick={() => setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              style={{
                borderColor: theme.tile_settings.borderColor,
                backgroundColor: theme.tile_settings.cardBg,
                color: theme.typography_settings.titleColor,
              }}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{sortOrder === 'newest' ? 'Newest First' : 'Chronological'}</span>
            </button>
          </div>
        </div>

        {/* In-Wall Search, Category & Month Filter Toolbar */}
        {(detail.entries.length > 0) && (
          <div
            className="rounded-2xl border p-3 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 backdrop-blur-xs"
            style={{
              borderColor: theme.tile_settings.borderColor,
              backgroundColor: theme.tile_settings.cardBg,
            }}
          >
            <div className="relative flex-1 min-w-[200px]">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: theme.typography_settings.subtitleColor }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search memories, people, captions, or locations..."
                className="app-input w-full min-h-[38px] pl-9 pr-3 py-1.5 text-xs"
              />
            </div>

            {availableCategories.length > 0 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="app-input min-h-[38px] px-3 py-1.5 text-xs"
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
                className="app-input min-h-[38px] px-3 py-1.5 text-xs"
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
                className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0"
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
            className="rounded-3xl border p-6 space-y-5 backdrop-blur-md"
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
                className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center"
                style={{ color: theme.typography_settings.subtitleColor }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dedicated Picture Upload Field (integrates with upload.single('photo')) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="contribute-photo-input"
                  className="text-xs font-medium"
                  style={{ color: theme.typography_settings.titleColor }}
                >
                  Upload a Picture (Optional · up to 20 MB)
                </label>
                <span className="text-xs" style={{ color: theme.typography_settings.subtitleColor }}>
                  JPEG, PNG, WEBP, AVIF, HEIC, GIF, BMP, TIFF
                </span>
              </div>

              {!addFile ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setAddDragActive(true);
                  }}
                  onDragLeave={() => setAddDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setAddDragActive(false);
                    handleSelectAddFile(e.dataTransfer.files?.[0] || null);
                  }}
                  className="rounded-2xl border border-dashed p-4 space-y-3 transition-colors"
                  style={{
                    borderColor: addDragActive
                      ? theme.typography_settings.accentColor
                      : theme.tile_settings.borderColor,
                    backgroundColor: isDark ? 'rgba(14,31,26,0.35)' : 'rgba(255,255,255,0.55)',
                  }}
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                        style={{
                          borderColor: theme.tile_settings.borderColor,
                          color: theme.typography_settings.accentColor,
                        }}
                      >
                        <ImagePlus className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium" style={{ color: theme.typography_settings.titleColor }}>
                          Add a keepsake photograph
                        </p>
                        <p className="text-xs" style={{ color: theme.typography_settings.subtitleColor }}>
                          Choose an image file below or drag &amp; drop a picture here.
                        </p>
                      </div>
                    </div>
                    <input
                      id="contribute-photo-input"
                      name="photo"
                      ref={addFileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.gif,.bmp,.tif,.tiff"
                      onChange={(e) => handleSelectAddFile(e.target.files?.[0] || null)}
                      className="app-input w-full sm:w-auto max-w-full min-h-[40px] px-2.5 py-1.5 text-xs file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:cursor-pointer"
                    />
                  </div>
                </div>
              ) : (
                <div
                  className="rounded-2xl border p-3.5 flex flex-col sm:flex-row items-start sm:items-center gap-4"
                  style={{
                    borderColor: theme.tile_settings.borderColor,
                    backgroundColor: isDark ? 'rgba(14,31,26,0.35)' : 'rgba(255,255,255,0.55)',
                  }}
                >
                  <input
                    id="contribute-photo-input"
                    name="photo"
                    ref={addFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.gif,.bmp,.tif,.tiff"
                    onChange={(e) => handleSelectAddFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                  {addFilePreview && (
                    <img
                      src={addFilePreview}
                      alt={addFile.name}
                      className="w-20 h-20 rounded-xl object-cover border shrink-0"
                      style={{ borderColor: theme.tile_settings.borderColor }}
                    />
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <p
                      className="text-sm font-medium truncate"
                      style={{ color: theme.typography_settings.titleColor }}
                    >
                      {addFile.name}
                    </p>
                    <p className="text-xs" style={{ color: theme.typography_settings.subtitleColor }}>
                      {addFile.size < 1024 * 1024
                        ? `${Math.max(1, Math.round(addFile.size / 1024))} KB`
                        : `${(addFile.size / (1024 * 1024)).toFixed(1)} MB`}{' '}
                      · Ready to share
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addFileRef.current?.click()}
                        className="min-h-[34px] px-3 py-1 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        style={{
                          borderColor: theme.tile_settings.borderColor,
                          color: theme.typography_settings.titleColor,
                        }}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Change Picture</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddFile(null);
                          if (addFileRef.current) addFileRef.current.value = '';
                        }}
                        className="min-h-[34px] px-3 py-1 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        style={{
                          borderColor: theme.tile_settings.borderColor,
                          color: theme.typography_settings.subtitleColor,
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={addTitle}
                onChange={(e) => setAddTitle(e.target.value)}
                placeholder="Memory Title"
                className="app-input min-h-[42px] px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={addCaption}
                onChange={(e) => setAddCaption(e.target.value)}
                placeholder="Short Caption"
                className="app-input min-h-[42px] px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={toDateInputValue(addDate)}
                onChange={(e) => setAddDate(e.target.value)}
                className="app-input min-h-[42px] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={addLocation}
                onChange={(e) => setAddLocation(e.target.value)}
                placeholder="Location (e.g. Grandma's Garden)"
                className="app-input min-h-[40px] px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={addCategories}
                onChange={(e) => setAddCategories(e.target.value)}
                placeholder="Categories (comma-separated)"
                className="app-input min-h-[40px] px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={addPeople}
                onChange={(e) => setAddPeople(e.target.value)}
                placeholder="People tagged (comma-separated)"
                className="app-input min-h-[40px] px-3 py-1.5 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={addDescription}
              onChange={(e) => setAddDescription(e.target.value)}
              placeholder="Write the story behind this moment..."
              className="app-input w-full px-3 py-2 text-sm"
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
                    className="min-h-[34px] px-3 py-1 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0"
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
                className="min-h-[42px] px-5 py-2 rounded-xl text-xs font-medium text-white disabled:opacity-60 whitespace-nowrap shrink-0"
                style={{ backgroundColor: theme.typography_settings.accentColor }}
              >
                {adding
                  ? addUploadPercent !== null
                    ? `Uploading (${addUploadPercent}%)...`
                    : 'Saving...'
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
        ) : viewLayout === 'scrapbook' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 pt-2">
            {sortedEntries.map((entry, idx) => {
              const rot = SCRAPBOOK_ROTATIONS[idx % SCRAPBOOK_ROTATIONS.length];
              const photos = getEntryPhotos(entry);
              const coverSrc = photos[0]?.url || '';
              return (
                <article
                  key={entry.id}
                  className="relative bg-white text-stone-900 p-4 pb-6 border border-stone-200 shadow-lg transition-transform hover:rotate-0 hover:scale-[1.01]"
                  style={{ transform: `rotate(${rot}deg)` }}
                >
                  {scrapbookCfg.showStickers && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-5 bg-amber-100/80 border border-amber-200/70 shadow-2xs rotate-1"
                    />
                  )}
                  {photos[0] && (
                    <button
                      type="button"
                      onClick={() => openLightbox(entry)}
                      className="relative w-full aspect-[4/3] overflow-hidden mb-3 block bg-stone-100"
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
                        imgClassName="w-full h-full object-cover"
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
                        className="p-1 text-stone-400 hover:text-rose-600"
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
                </article>
              );
            })}
          </div>
        ) : viewLayout === 'timeline' ? (
          <div className="space-y-10 max-w-3xl mx-auto">
            {timelineGroups.map((group) => (
              <section key={group.key} className="space-y-5">
                <div className="flex items-center gap-3">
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
                </div>
                <div
                  className="pl-5 space-y-6 border-l"
                  style={{ borderColor: theme.tile_settings.borderColor }}
                >
                  {group.entries.map((entry) => {
                    const photos = getEntryPhotos(entry);
                    const coverSrc = photos[0]?.url || '';
                    return (
                      <div key={entry.id} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[25px] top-6 w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: theme.typography_settings.accentColor }}
                        />
                        <article
                          className="flex flex-col sm:flex-row gap-5 items-start transition-transform hover:-translate-y-0.5"
                          style={{
                            ...frameStyles.containerStyle,
                            boxShadow: getShadowStyle(theme.tile_settings.shadow, isDark),
                          }}
                        >
                          {photos[0] && (
                            <button
                              type="button"
                              onClick={() => openLightbox(entry)}
                              className="relative w-full sm:w-56 aspect-[4/3] overflow-hidden shrink-0"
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
                                imgClassName="w-full h-full object-cover"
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
                                className="p-1"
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
                        </article>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : viewLayout === 'masonry' ? (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
            {sortedEntries.map((entry) => {
              const photos = getEntryPhotos(entry);
              const coverSrc = photos[0]?.url || '';
              return (
                <motion.article
                  key={entry.id}
                  className="break-inside-avoid"
                  custom={cappedStaggerDelay(sortedEntries.indexOf(entry))}
                  variants={revealVariants}
                  initial={effectiveReducedMotion ? false : 'hidden'}
                  whileInView="visible"
                  viewport={{ once: true, margin: '0px 0px -60px 0px' }}
                  whileHover={canHover && !effectiveReducedMotion ? { y: -3 } : undefined}
                  style={{
                    ...frameStyles.containerStyle,
                    boxShadow: getShadowStyle(theme.tile_settings.shadow, isDark),
                  }}
                >
                  {photos[0] && (
                    <button
                      type="button"
                      onClick={() => openLightbox(entry)}
                      className="relative w-full block overflow-hidden mb-3"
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
                        imgClassName="w-full h-auto object-cover"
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
                          className="p-1"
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
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {sortedEntries.map((entry) => {
              const photos = getEntryPhotos(entry);
              const coverSrc = photos[0]?.url || '';
              return (
                <article
                  key={entry.id}
                  className="flex flex-col transition-transform hover:-translate-y-0.5"
                  style={{
                    ...frameStyles.containerStyle,
                    boxShadow: getShadowStyle(theme.tile_settings.shadow, isDark),
                  }}
                >
                  {photos[0] && (
                    <button
                      type="button"
                      onClick={() => openLightbox(entry)}
                      className="relative w-full aspect-[4/3] overflow-hidden mb-3"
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
                        imgClassName="w-full h-full object-cover"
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
                          className="p-1"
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
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Fullscreen Lightbox + Comments/Reactions */}
      {activeLightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="max-w-4xl w-full max-h-[92dvh] bg-white rounded-3xl overflow-y-auto shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close photo viewer"
              className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-black/55 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>

            {activeLightboxPhoto && (
              <div className="bg-black/95 flex flex-col items-center">
                <div className="relative w-full max-h-[75dvh] flex items-center justify-center p-2">
                  <ResponsivePicture
                    key={`mw-lb-${activeLightbox.id}-${activeLightboxPhoto.url}`}
                    variants={activeLightboxPhoto.variants}
                    photoUrl={activeLightboxPhoto.url}
                    thumbnailUrl={activeLightboxPhoto.thumbnailUrl}
                    imageWidth={activeLightboxPhoto.imageWidth}
                    imageHeight={activeLightboxPhoto.imageHeight}
                    context="fullscreen"
                    alt={activeLightbox.title || 'Memory'}
                    className="flex items-center justify-center max-h-[73dvh] w-full"
                    imgClassName="max-h-[73dvh] max-w-full w-auto object-contain"
                  />
                  {activeLightboxPhotos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxPhotoIndex((i) => (i - 1 + activeLightboxPhotos.length) % activeLightboxPhotos.length)
                        }
                        aria-label="Previous photo in entry"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLightboxPhotoIndex((i) => (i + 1) % activeLightboxPhotos.length)}
                        aria-label="Next photo in entry"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>
                {activeLightboxPhotos.length > 1 && (
                  <div className="flex items-center gap-2 p-2.5 overflow-x-auto max-w-full">
                    {activeLightboxPhotos.map((ph, idx) => (
                      <button
                        key={ph.url}
                        type="button"
                        onClick={() => setLightboxPhotoIndex(idx)}
                        className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 ${
                          idx === Math.min(lightboxPhotoIndex, activeLightboxPhotos.length - 1)
                            ? 'border-white'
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

            <div className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium tabular-nums" style={{ color: '#8A7E72' }}>
                    {activeLightbox.entry_date}
                    {activeLightbox.location ? ` · ${activeLightbox.location}` : ''}
                  </p>
                  <h3 className="font-serif-display text-2xl text-stone-900">
                    {activeLightbox.title || 'Cherished Memory'}
                  </h3>
                  {activeLightbox.caption && (
                    <p className="text-sm font-medium text-amber-800">{activeLightbox.caption}</p>
                  )}
                  {activeLightbox.description && (
                    <p className="text-sm text-stone-600">{activeLightbox.description}</p>
                  )}
                  {(activeLightbox.categories?.length || activeLightbox.people_tags?.length) ? (
                    <p className="text-xs text-stone-500">
                      {[
                        ...(activeLightbox.categories || []),
                        ...(activeLightbox.people_tags || []).map((p) => `With ${p}`),
                      ].join(' · ')}
                    </p>
                  ) : null}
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
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-stone-200 flex items-center justify-center text-stone-700"
                      aria-label="Previous memory"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLightboxPhotoIndex(0);
                        setLightboxIndex((i) => (i === null ? 0 : (i + 1) % sortedEntries.length));
                      }}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-stone-200 flex items-center justify-center text-stone-700"
                      aria-label="Next memory"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                )}
              </div>

              {activeLightbox.audio_url && (
                <audio controls src={activeLightbox.audio_url} className="w-full h-9" />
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
                />
              )}
            </div>
          </div>
        </div>
      )}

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
