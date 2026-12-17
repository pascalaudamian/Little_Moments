import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Baby,
  BookOpen,
  CalendarHeart,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  Film,
  Heart,
  ImagePlus,
  Lock,
  MailPlus,
  Mic,
  Play,
  QrCode,
  Scale,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import type {
  AccessMode,
  BabyMeasurement,
  ContributionSettings,
  ExperienceChapterRecord,
  ExperienceDetailResponse,
  ExperienceEntryRecord,
  ExperienceEntryType,
  FontChoice,
  MediaAssetRecord,
  MediaAttachmentItem,
  ThemeId,
  TypographySettings,
  WeddingGuestContributionRecord,
} from '../../types/calendar';
import { ResponsivePicture } from '../ResponsivePicture';
import {
  approveExperienceEntry,
  createExperienceEntry,
  createFamilyInvitation,
  deleteExperience,
  deleteExperienceEntry,
  deleteMediaAsset,
  fetchExperienceDetail,
  fetchQrCodeDataUrl,
  fetchResourceMediaAssets,
  fetchWeddingGuestContributions,
  openTimeCapsule,
  recordRecentlyOpened,
  removeExperienceMember,
  reorderExperienceChapters,
  revokeExperienceMember,
  sealTimeCapsule,
  toggleFavorite,
  updateExperience,
  updateExperienceChapter,
  updateExperienceEntry,
  updateExperienceMemberPermissions,
  updateMediaAsset,
  uploadMediaAsset,
} from '../../lib/api';
import { FONT_FAMILY_MAP, FONT_LABELS, getThemePreset } from '../../lib/themes';
import { toDateInputValue } from '../../lib/date';
import { useToast } from '../ToastContext';
import { AiMemoryStudioModal } from './AiMemoryStudioModal';
import { CommentsReactionsPanel } from './CommentsReactionsPanel';
import { PdfBookExportModal } from './PdfBookExportModal';
import { SlideshowPlayerModal, type SlideshowSlideItem } from './SlideshowPlayerModal';
import { VideoMemoryCard } from './VideoMemoryCard';
import { VoiceRecorderCard } from './VoiceRecorderCard';
import { ThemeGalleryGrid } from '../admin/ThemeGalleryGrid';
import { WeddingShareSettingsPanel } from '../wedding/WeddingShareSettingsPanel';
import { WeddingGuestbookPanel } from '../wedding/WeddingGuestbookPanel';
import { useI18n } from '../../lib/i18n';
import { createShareTranslator } from '../../lib/shareI18n';
import { ShareExperienceModal } from '../sharing/ShareExperienceModal';
import { ShareManagementPanel } from '../sharing/ShareManagementPanel';
import { useOverlayBack } from '../../lib/overlayHistory';
import { usePinchZoom } from '../../lib/usePinchZoom';

const EXPERIENCE_TIMEZONES = [
  'Europe/Bucharest',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Asia/Tokyo',
  'Australia/Sydney',
  'UTC',
];

interface ExperienceWorkspaceViewProps {
  experienceId: string;
  isAuthenticated?: boolean;
  currentUserId?: string | null;
  onBack: () => void;
  onWorkspaceChanged?: () => Promise<void> | void;
  onPreviewGuestPage?: (sharePath: string) => void;
}

type StudioSubTab = 'memories' | 'chapters' | 'guest-sharing' | 'sharing' | 'settings';

function formatCountdown(targetIso?: string | null): string {
  if (!targetIso) return 'Locked until future reveal date';
  const diff = new Date(targetIso).getTime() - Date.now();
  if (Number.isNaN(diff)) return targetIso.slice(0, 10);
  if (diff <= 0) return 'Ready to open now!';
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (days > 0) return `${days}d ${hours}h ${mins}m remaining`;
  return `${hours}h ${mins}m remaining`;
}

function getDaysDeltaText(eventDate?: string | null): string | null {
  if (!eventDate) return null;
  const target = new Date(`${eventDate.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(target)) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.round((target - todayUtc) / 86400000);
  if (diffDays === 0) return 'Happening today';
  if (diffDays > 0) return `${diffDays} day${diffDays === 1 ? '' : 's'} until milestone`;
  const past = Math.abs(diffDays);
  return `${past} day${past === 1 ? '' : 's'} since milestone`;
}

export function ExperienceWorkspaceView({
  experienceId,
  currentUserId = null,
  onBack,
  onWorkspaceChanged,
  onPreviewGuestPage,
}: ExperienceWorkspaceViewProps) {
  const { notify, confirm } = useToast();
  const { language } = useI18n();
  const st = createShareTranslator(language);
  const [socialShareOpen, setSocialShareOpen] = useState(false);
  const [detail, setDetail] = useState<ExperienceDetailResponse | null>(null);
  const [weddingGuestContributions, setWeddingGuestContributions] = useState<
    WeddingGuestContributionRecord[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<StudioSubTab>('memories');

  // Baby's First Year / Chapters state
  const [selectedChapterId, setSelectedChapterId] = useState<string>('all');
  const [editingChapter, setEditingChapter] = useState<ExperienceChapterRecord | null>(null);
  const [chTitle, setChTitle] = useState('');
  const [chSubtitle, setChSubtitle] = useState('');
  const [chDesc, setChDesc] = useState('');
  const [chDate, setChDate] = useState('');
  const [chWeight, setChWeight] = useState('');
  const [chHeight, setChHeight] = useState('');
  const [chFirsts, setChFirsts] = useState('');
  const [chFavMoment, setChFavMoment] = useState('');
  const [savingChapter, setSavingChapter] = useState(false);

  // Entry composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [entryType, setEntryType] = useState<ExperienceEntryType>('story');
  const [entryChapterId, setEntryChapterId] = useState<string>('');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryCaption, setEntryCaption] = useState('');
  const [entryBody, setEntryBody] = useState('');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entryLocation, setEntryLocation] = useState('');
  const [entryCategories, setEntryCategories] = useState('');
  const [entryPeopleTags, setEntryPeopleTags] = useState('');
  const [entryPhotoUrl, setEntryPhotoUrl] = useState<string | null>(null);
  const [entryAudioUrl, setEntryAudioUrl] = useState<string | null>(null);
  const [entryVideoUrl, setEntryVideoUrl] = useState<string | null>(null);
  const [entryMediaItems, setEntryMediaItems] = useState<MediaAttachmentItem[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingEntry, setSavingEntry] = useState(false);

  // Saved Media Clips state
  const [mediaAssets, setMediaAssets] = useState<MediaAssetRecord[]>([]);
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [assetTitleDraft, setAssetTitleDraft] = useState('');
  const [assetDescDraft, setAssetDescDraft] = useState('');
  const [savingAsset, setSavingAsset] = useState(false);

  // Entry editing
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editBody, setEditBody] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Time Capsule sealing / countdown
  const [sealDateInput, setSealDateInput] = useState(() =>
    new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 16)
  );
  const [capsuleBusy, setCapsuleBusy] = useState(false);
  const [, setTick] = useState(0);

  // Sharing & QR code
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'viewer' | 'editor'>('viewer');
  const [inviteMaxUses, setInviteMaxUses] = useState<string>('10');
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);

  // Settings form
  const [setTitle, setSetTitle] = useState('');
  const [setSubtitle, setSetSubtitle] = useState('');
  const [setDesc, setSetDesc] = useState('');
  const [setEventDate, setSetEventDate] = useState('');
  const [setTimezone, setSetTimezone] = useState('UTC');
  const [setAccessMode, setSetAccessMode] = useState<AccessMode>('invite');
  const [setThemeId, setSetThemeId] = useState<ThemeId>('elegant-christmas');
  const [setTitleFont, setSetTitleFont] = useState<FontChoice>('cormorant');
  const [setTitleColor, setSetTitleColor] = useState('#2E2420');
  const [setAccentColor, setSetAccentColor] = useState('#8F1238');
  const [setContrib, setSetContrib] = useState<ContributionSettings>({
    publishPolicy: 'editors',
    requireViewerApproval: true,
    commentsEnabled: true,
    reactionsEnabled: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Modals & favorites
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [expFavorited, setExpFavorited] = useState(false);
  const [lightboxEntryId, setLightboxEntryId] = useState<string | null>(null);
  const expZoom = usePinchZoom();
  useOverlayBack('experience-entry-lightbox', Boolean(lightboxEntryId), () => setLightboxEntryId(null));

  useEffect(() => {
    expZoom.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightboxEntryId]);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchExperienceDetail(experienceId);
      setDetail(res);
      setSetTitle(res.experience.title);
      setSetSubtitle(res.experience.subtitle || '');
      setSetDesc(res.experience.description || '');
      setSetEventDate(toDateInputValue(res.experience.event_date));
      setSetTimezone(res.experience.timezone || 'UTC');
      setSetAccessMode(res.experience.access_mode);
      setSetThemeId(res.experience.theme_id);
      const themeDefaults = getThemePreset(res.experience.theme_id).defaults.typography_settings;
      const customTypo = res.experience.design_config?.typography_settings as
        | Partial<TypographySettings>
        | undefined;
      setSetTitleFont(customTypo?.titleFont || themeDefaults.titleFont);
      setSetTitleColor(customTypo?.titleColor || themeDefaults.titleColor);
      setSetAccentColor(customTypo?.accentColor || themeDefaults.accentColor);
      setSetContrib(res.experience.contribution_settings);
      if (res.experience.capsule_open_at) {
        setSealDateInput(String(res.experience.capsule_open_at).slice(0, 16));
      }
      if (res.chapters.length > 0) {
        setSelectedChapterId((prev) =>
          prev === 'all' || res.chapters.some((c) => c.id === prev) ? prev : 'all'
        );
        setEntryChapterId((prev) =>
          prev && res.chapters.some((c) => c.id === prev) ? prev : res.chapters[0].id
        );
      } else {
        setSelectedChapterId('all');
      }
      const capsulePreOpen =
        res.experience.experience_type === 'time_capsule' &&
        (res.is_capsule_locked || res.experience.capsule_status === 'available');
      if (!capsulePreOpen) {
        void fetchResourceMediaAssets('experience', experienceId)
          .then((mediaRes) => setMediaAssets(mediaRes.assets || []))
          .catch(() => setMediaAssets([]));
      } else {
        setMediaAssets([]);
      }
      if (res.experience.experience_type === 'wedding') {
        void fetchWeddingGuestContributions(experienceId, { status: 'approved', sort: 'oldest' })
          .then((guestRes) => setWeddingGuestContributions(guestRes.contributions || []))
          .catch(() => setWeddingGuestContributions([]));
      } else {
        setWeddingGuestContributions([]);
      }
      void recordRecentlyOpened({
        resource_type: 'experience',
        resource_id: res.experience.id,
        title: res.experience.title,
        subtitle: res.experience.experience_type.replace(/_/g, ' '),
      }).catch(() => {});
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [experienceId]);

  const refreshWeddingGuestContributions = useCallback(() => {
    if (detail?.experience.experience_type !== 'wedding') return;
    void fetchWeddingGuestContributions(experienceId, { status: 'approved', sort: 'oldest' })
      .then((guestRes) => setWeddingGuestContributions(guestRes.contributions || []))
      .catch(() => {});
  }, [detail?.experience.experience_type, experienceId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!detail?.is_capsule_locked) return;
    const t = window.setInterval(() => setTick((n) => n + 1), 30000);
    return () => window.clearInterval(t);
  }, [detail?.is_capsule_locked]);

  const activeChapter = useMemo(() => {
    if (!detail) return null;
    if (selectedChapterId && selectedChapterId !== 'all') {
      return detail.chapters.find((c) => c.id === selectedChapterId) || detail.chapters[0] || null;
    }
    return detail.chapters[0] || null;
  }, [detail, selectedChapterId]);

  useEffect(() => {
    if (!activeChapter) {
      setEditingChapter(null);
      return;
    }
    setEditingChapter(activeChapter);
    setChTitle(activeChapter.title);
    setChSubtitle(activeChapter.subtitle || '');
    setChDesc(activeChapter.description || '');
    setChDate(toDateInputValue(activeChapter.milestone_date));
    setChWeight(activeChapter.measurements?.weight || '');
    setChHeight(activeChapter.measurements?.height || '');
    setChFirsts(activeChapter.measurements?.firsts || '');
    setChFavMoment(activeChapter.measurements?.favorite_moment || '');
  }, [activeChapter]);

  const approvedEntries = useMemo(() => {
    if (!detail) return [];
    return detail.entries.filter((e) => e.approval_status === 'approved');
  }, [detail]);

  const pendingEntries = useMemo(() => {
    if (!detail) return [];
    return detail.entries.filter((e) => e.approval_status === 'pending');
  }, [detail]);

  const visibleEntries = useMemo(() => {
    if (!detail) return [];
    if (
      (detail.experience.experience_type === 'baby_first_year' || detail.chapters.length > 0) &&
      selectedChapterId &&
      selectedChapterId !== 'all'
    ) {
      return approvedEntries.filter((e) => e.chapter_id === selectedChapterId);
    }
    return approvedEntries;
  }, [approvedEntries, detail, selectedChapterId]);

  const approvedWeddingGuestContributions = useMemo(() => {
    if (detail?.experience.experience_type !== 'wedding') return [];
    return weddingGuestContributions.filter((c) => c.approval_status === 'approved' && !c.is_hidden);
  }, [detail?.experience.experience_type, weddingGuestContributions]);

  const slideshowItems: SlideshowSlideItem[] = useMemo(() => {
    const entrySlides: SlideshowSlideItem[] = approvedEntries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      caption: entry.caption || entry.body,
      date: entry.entry_date,
      imageUrl: entry.photo_url || entry.thumbnail_url || null,
    }));
    const guestSlides: SlideshowSlideItem[] = approvedWeddingGuestContributions.flatMap((c) =>
      c.photos
        .filter((p) => Boolean(p.signed_url))
        .map((p) => ({
          id: `guest-photo-${p.id}`,
          title: p.caption || c.guest_name || 'Wedding Guest Photo',
          caption: c.message || `Shared by ${c.guest_name || 'Wedding Guest'}`,
          date: String(c.created_at || '').slice(0, 10),
          imageUrl: p.signed_url || null,
        }))
    );
    return [...entrySlides, ...guestSlides];
  }, [approvedEntries, approvedWeddingGuestContributions]);

  const aiOrganizeItems = useMemo(() => {
    return approvedEntries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      description: entry.caption || entry.body || '',
      date: entry.entry_date,
    }));
  }, [approvedEntries]);

  if (loading && !detail) {
    return (
      <div className="app-card p-12 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
        Loading experience keepsake studio...
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="app-card p-10 text-center space-y-4">
        <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
          Unable to open experience
        </h2>
        <p className="text-sm" style={{ color: 'var(--app-muted)' }}>
          {error || 'Experience not found or access denied.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="app-btn-secondary min-h-[40px] px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Workspace</span>
        </button>
      </div>
    );
  }

  const { experience, chapters, members, resource_role, can_edit_content, is_capsule_locked } = detail;
  const isOwner = resource_role === 'owner';
  const isBabyBook = experience.experience_type === 'baby_first_year';
  const isCapsule = experience.experience_type === 'time_capsule';
  const isWedding = experience.experience_type === 'wedding';
  const preset = getThemePreset(experience.theme_id);
  const deltaText = getDaysDeltaText(experience.event_date);

  const handleToggleFavExperience = async () => {
    try {
      const res = await toggleFavorite({
        resource_type: 'experience',
        resource_id: experience.id,
        title_snapshot: experience.title,
        subtitle_snapshot: experience.experience_type.replace(/_/g, ' '),
        preview_url: experience.cover_url || null,
      });
      setExpFavorited(res.favorited);
      notify(res.favorited ? 'Added to Favorites.' : 'Removed from Favorites.', 'info');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleToggleFavEntry = async (entry: ExperienceEntryRecord) => {
    try {
      const res = await toggleFavorite({
        resource_type: 'experience',
        resource_id: experience.id,
        entry_id: entry.id,
        title_snapshot: entry.title,
        subtitle_snapshot: entry.caption || entry.entry_date,
        preview_url: entry.photo_url || null,
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              entries: prev.entries.map((e) =>
                e.id === entry.id ? { ...e, is_favorited: res.favorited } : e
              ),
            }
          : prev
      );
      notify(res.favorited ? 'Saved entry to Favorites.' : 'Removed from Favorites.', 'info');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleUploadPhoto = async (file?: File) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const res = await uploadMediaAsset(file, {
        resourceType: 'experience',
        resourceId: experience.id,
        expectedKind: 'image',
        title: entryTitle.trim() || file.name,
      });
      if (res.asset.signed_url) {
        setEntryPhotoUrl(res.asset.signed_url);
        setEntryMediaItems((prev) => [
          ...prev,
          {
            id: res.asset.id,
            media_kind: 'image',
            signed_url: res.asset.signed_url,
            thumbnail_url: res.asset.thumbnail_url || res.asset.signed_url,
            title: res.asset.title,
          },
        ]);
        if (entryType === 'story') setEntryType('photo');
      }
      notify('Photograph attached.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryTitle.trim()) {
      notify('Please give this memory a title.', 'error');
      return;
    }
    setSavingEntry(true);
    try {
      const fallbackChapterId =
        entryChapterId || (selectedChapterId !== 'all' ? selectedChapterId : '') || null;
      await createExperienceEntry(experience.id, {
        chapter_id: fallbackChapterId,
        entry_type: entryType,
        title: entryTitle.trim(),
        caption: entryCaption.trim(),
        body: entryBody.trim(),
        entry_date: entryDate,
        location: entryLocation.trim(),
        categories: entryCategories
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        people_tags: entryPeopleTags
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        photo_url: entryPhotoUrl,
        audio_url: entryAudioUrl,
        video_url: entryVideoUrl,
        media_items: entryMediaItems,
      });
      notify(
        can_edit_content
          ? 'Memory saved to experience.'
          : 'Submitted! Waiting for owner approval.',
        'success'
      );
      setComposerOpen(false);
      setEntryTitle('');
      setEntryCaption('');
      setEntryBody('');
      setEntryLocation('');
      setEntryCategories('');
      setEntryPeopleTags('');
      setEntryPhotoUrl(null);
      setEntryAudioUrl(null);
      setEntryVideoUrl(null);
      setEntryMediaItems([]);
      await loadDetail();
      await onWorkspaceChanged?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleSaveEntryEdit = async (entryId: string) => {
    setSavingEdit(true);
    try {
      await updateExperienceEntry(experience.id, entryId, {
        title: editTitle.trim(),
        caption: editCaption.trim(),
        body: editBody.trim(),
      });
      setEditingEntryId(null);
      notify('Memory updated.', 'success');
      await loadDetail();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEntry = async (entry: ExperienceEntryRecord) => {
    const ok = await confirm({
      title: `Delete "${entry.title}"?`,
      description: 'This removes the entry permanently from this experience.',
      confirmLabel: 'Delete Entry',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteExperienceEntry(experience.id, entry.id);
      notify('Entry deleted.', 'success');
      await loadDetail();
      await onWorkspaceChanged?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleSaveChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChapter) return;
    setSavingChapter(true);
    try {
      const measurements: BabyMeasurement = {
        weight: chWeight.trim() || undefined,
        height: chHeight.trim() || undefined,
        firsts: chFirsts.trim() || undefined,
        favorite_moment: chFavMoment.trim() || undefined,
      };
      await updateExperienceChapter(experience.id, editingChapter.id, {
        title: chTitle.trim(),
        subtitle: chSubtitle.trim(),
        description: chDesc.trim(),
        milestone_date: chDate || null,
        measurements,
      });
      notify('Chapter updated.', 'success');
      await loadDetail();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingChapter(false);
    }
  };

  const handleMoveChapter = async (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= chapters.length) return;
    const next = [...chapters];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    try {
      await reorderExperienceChapters(
        experience.id,
        next.map((c) => c.id)
      );
      notify('Chapter order updated.', 'success');
      await loadDetail();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleSealCapsule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sealDateInput) {
      notify('Choose the unlock date and time first.', 'error');
      return;
    }
    const ok = await confirm({
      title: 'Seal this Time Capsule?',
      description:
        'Once sealed until a future date, contents stay hidden from every member until the reveal date arrives.',
      confirmLabel: 'Seal Capsule',
    });
    if (!ok) return;
    setCapsuleBusy(true);
    try {
      await sealTimeCapsule(experience.id, new Date(sealDateInput).toISOString());
      notify('Time Capsule sealed securely.', 'success');
      await loadDetail();
      await onWorkspaceChanged?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCapsuleBusy(false);
    }
  };

  const handleOpenCapsule = async () => {
    setCapsuleBusy(true);
    try {
      await openTimeCapsule(experience.id);
      notify('Time Capsule opened! Your sealed memories are now revealed.', 'success');
      await loadDetail();
      await onWorkspaceChanged?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCapsuleBusy(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingInvite(true);
    try {
      const res = await createFamilyInvitation(
        {
          invited_name: inviteName.trim() || 'Family & Friends',
          invited_email: inviteEmail.trim(),
          invited_role: inviteRole,
          max_uses: inviteMaxUses === 'unlimited' ? null : Number(inviteMaxUses),
          resource_type: 'experience',
        },
        undefined,
        undefined,
        experience.id
      );
      const url = `${window.location.origin}/invite/${encodeURIComponent(res.rawToken)}`;
      setGeneratedInviteUrl(url);
      setInviteName('');
      setInviteEmail('');
      const qr = await fetchQrCodeDataUrl(url).catch(() => null);
      if (qr?.dataUrl) setQrDataUrl(qr.dataUrl);
      notify('Invitation link & QR code ready.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const themeDefaults = getThemePreset(setThemeId).defaults.typography_settings;
      const existingTypo = (experience.design_config?.typography_settings || {}) as Partial<TypographySettings>;
      await updateExperience(experience.id, {
        title: setTitle.trim(),
        subtitle: setSubtitle.trim(),
        description: setDesc.trim(),
        event_date: setEventDate || null,
        timezone: setTimezone,
        access_mode: setAccessMode,
        theme_id: setThemeId,
        design_config: {
          ...(experience.design_config || {}),
          typography_settings: {
            ...themeDefaults,
            ...existingTypo,
            titleFont: setTitleFont,
            titleColor: setTitleColor,
            accentColor: setAccentColor,
          },
        },
        contribution_settings: setContrib,
      });
      notify('Experience settings saved.', 'success');
      await loadDetail();
      await onWorkspaceChanged?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveAssetMetadata = async (assetId: string) => {
    setSavingAsset(true);
    try {
      const res = await updateMediaAsset(assetId, {
        title: assetTitleDraft.trim(),
        description: assetDescDraft.trim(),
      });
      setMediaAssets((prev) => prev.map((a) => (a.id === assetId ? res.asset : a)));
      setEditingAssetId(null);
      notify('Media clip updated.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingAsset(false);
    }
  };

  const handleDeleteAsset = async (asset: MediaAssetRecord) => {
    const ok = await confirm({
      title: `Delete "${asset.title || 'Media Clip'}"?`,
      description: 'This permanently deletes the media clip from private storage.',
      confirmLabel: 'Delete Clip',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteMediaAsset(asset.id);
      setMediaAssets((prev) => prev.filter((a) => a.id !== asset.id));
      notify('Media clip deleted.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteExperience = async () => {
    const ok = await confirm({
      title: `Delete "${experience.title}" permanently?`,
      description: 'All chapters, entries, media attachments, and member permissions will be deleted.',
      confirmLabel: 'Delete Permanently',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteExperience(experience.id);
      notify('Experience deleted.', 'success');
      await onWorkspaceChanged?.();
      onBack();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const canSubmitContribution =
    can_edit_content || experience.contribution_settings.publishPolicy === 'all_members';

  return (
    <div className="space-y-6">
      {/* Top Studio Header */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface)' }}
      >
        <div
          className="px-4 sm:px-6 py-5 sm:py-6 border-b"
          style={{
            borderColor: 'var(--app-border)',
            background: `linear-gradient(135deg, ${preset.swatches[0]}28 0%, ${preset.swatches[1]}22 100%)`,
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="min-h-[44px] -ml-1 px-1 text-xs font-medium inline-flex items-center gap-1.5 hover:underline"
                style={{ color: 'var(--app-primary)' }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Workspace</span>
              </button>
              <div
                className="flex flex-wrap items-center gap-2 text-xs font-medium capitalize"
                style={{
                  color:
                    (experience.design_config?.typography_settings as Partial<TypographySettings> | undefined)
                      ?.accentColor || 'var(--app-primary)',
                }}
              >
                <span>{experience.experience_type.replace(/_/g, ' ')}</span>
                <span>·</span>
                <span>Role: {resource_role}</span>
                {deltaText && (
                  <>
                    <span>·</span>
                    <span className="tabular-nums">{deltaText}</span>
                  </>
                )}
              </div>
              <h1
                className="font-serif-display text-3xl sm:text-4xl font-medium"
                style={{
                  color:
                    (experience.design_config?.typography_settings as Partial<TypographySettings> | undefined)
                      ?.titleColor || 'var(--app-text)',
                  fontFamily: (experience.design_config?.typography_settings as Partial<TypographySettings> | undefined)
                    ?.titleFont
                    ? FONT_FAMILY_MAP[
                        (experience.design_config?.typography_settings as Partial<TypographySettings>).titleFont!
                      ]
                    : undefined,
                }}
              >
                {experience.title}
              </h1>
              {(experience.subtitle || experience.description) && (
                <p className="text-sm max-w-2xl" style={{ color: 'var(--app-muted)' }}>
                  {experience.subtitle || experience.description}
                </p>
              )}
            </div>

            <div className="app-btn-row w-full lg:w-auto self-start lg:self-auto">
              {can_edit_content && (
                <button
                  type="button"
                  onClick={() => setSocialShareOpen(true)}
                  className="app-btn-secondary min-h-[44px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                  <span>{st('share.buttonExperience')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleToggleFavExperience()}
                className="app-btn-secondary min-h-[44px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
              >
                <Heart className={`w-3.5 h-3.5 ${expFavorited ? 'fill-current text-rose-600' : ''}`} />
                <span>{expFavorited ? 'Favorited' : 'Favorite'}</span>
              </button>
              {!is_capsule_locked && (
                <>
                  <button
                    type="button"
                    onClick={() => setSlideshowOpen(true)}
                    disabled={slideshowItems.length === 0}
                    className="app-btn-secondary min-h-[44px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-45"
                  >
                    <Play className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    <span>Slideshow</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfOpen(true)}
                    className="app-btn-secondary min-h-[44px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    <span>PDF Book</span>
                  </button>
                </>
              )}
              {!is_capsule_locked && canSubmitContribution && (
                <button
                  type="button"
                  onClick={() => {
                    setSubTab('memories');
                    setComposerOpen(true);
                  }}
                  className="app-btn-primary min-h-[44px] px-4 py-1.5 text-xs font-medium flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Add Keepsake</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Sub-navigation bar (horizontally scrollable below md so tabs never crowd on 320px) */}
        <div
          className="app-scroll-row px-4 sm:px-6 py-2.5 flex items-center gap-2 flex-nowrap md:flex-wrap"
          style={{ backgroundColor: 'var(--app-surface)' }}
        >
          {(
            [
              { id: 'memories', label: isCapsule ? 'Vault & Letters' : 'Memories & Stories' },
              ...(chapters.length > 0 || isBabyBook
                ? [{ id: 'chapters', label: isBabyBook ? "Baby's Monthly Log" : 'Chapters' }]
                : []),
              ...(isWedding && can_edit_content
                ? [{ id: 'guest-sharing', label: 'Guest Photo Sharing' }]
                : []),
              ...(isOwner ? [{ id: 'sharing', label: 'Sharing & Members' }] : []),
              ...(isOwner ? [{ id: 'settings', label: 'Settings' }] : []),
            ] as Array<{ id: StudioSubTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className="min-h-[44px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
              style={
                subTab === t.id
                  ? { backgroundColor: 'var(--app-primary-soft)', color: 'var(--app-primary)' }
                  : { color: 'var(--app-muted)' }
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TIME CAPSULE BANNER & CEREMONY */}
      {isCapsule && (
        <div
          className="app-card p-6 space-y-4"
          style={{ backgroundColor: 'var(--app-surface-tint)' }}
        >
          {is_capsule_locked ? (
            <div className="text-center py-8 space-y-4 max-w-xl mx-auto">
              <div
                className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center border"
                style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-primary)', color: 'var(--app-primary)' }}
              >
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                  Sealed Digital Time Capsule
                </p>
                <h2 className="font-serif-display text-3xl" style={{ color: 'var(--app-text)' }}>
                  Vault Locked Until {experience.capsule_open_at?.slice(0, 10) || 'Scheduled Date'}
                </h2>
                <p className="text-sm font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
                  {formatCountdown(experience.capsule_open_at)}
                </p>
                <p className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  Timezone: {experience.timezone || 'UTC'}
                  {isOwner ? ` · ${members.length + 1} participant${members.length === 0 ? '' : 's'}` : ''}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  All letters, photos, and voice recordings inside this capsule remain cryptographically hidden on the server until the opening date arrives.
                </p>
              </div>
            </div>
          ) : experience.capsule_status === 'available' ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-success)' }}>
                  Scheduled Reveal Date Reached
                </p>
                <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                  Your Time Capsule Is Ready to Open
                </h2>
                <p className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  Click below for the ceremonial opening to unseal every letter and voice wish ({experience.timezone || 'UTC'}
                  {isOwner ? ` · ${members.length + 1} participant${members.length === 0 ? '' : 's'}` : ''}).
                </p>
              </div>
              {can_edit_content && (
                <button
                  type="button"
                  disabled={capsuleBusy}
                  onClick={() => void handleOpenCapsule()}
                  className="app-btn-primary min-h-[46px] px-6 py-2.5 text-sm font-medium flex items-center gap-2 shrink-0 whitespace-nowrap"
                >
                  <Unlock className="w-4 h-4" />
                  <span>{capsuleBusy ? 'Opening...' : 'Open Time Capsule'}</span>
                </button>
              )}
            </div>
          ) : experience.capsule_status === 'opened' ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold" style={{ color: 'var(--app-success)' }}>
                  Ceremonially Opened Keepsake
                </p>
                <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  Unsealed on {experience.capsule_opened_at?.slice(0, 10) || 'today'} ({experience.timezone || 'UTC'}) · Preserved permanently
                  {isOwner ? ` · ${members.length + 1} participant${members.length === 0 ? '' : 's'}` : ''}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSealCapsule(e)} className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold" style={{ color: 'var(--app-primary)' }}>
                  Draft Mode — Gathering Letters &amp; Media
                </p>
                <p className="text-xs max-w-xl" style={{ color: 'var(--app-muted)' }}>
                  Add your letters, voice notes, and photographs below. When everyone is finished contributing, seal the capsule until your chosen reveal date.
                </p>
                <p className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  Vault Timezone: {experience.timezone || 'UTC'}
                  {isOwner ? ` · ${members.length + 1} participant${members.length === 0 ? '' : 's'}` : ''}
                </p>
              </div>
              {isOwner && (
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-2.5 w-full lg:w-auto">
                  <div className="flex flex-col gap-0.5 w-full sm:w-auto">
                    <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      Unlock Date &amp; Time ({experience.timezone || 'UTC'})
                    </span>
                    <input
                      type="datetime-local"
                      value={sealDateInput}
                      onChange={(e) => setSealDateInput(e.target.value)}
                      className="app-input w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={capsuleBusy}
                    className="app-btn-primary w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 sm:self-end"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{capsuleBusy ? 'Sealing...' : 'Seal Time Capsule'}</span>
                  </button>
                </div>
              )}
            </form>
          )}

          {Array.isArray(detail.auditLogs) && detail.auditLogs.length > 0 && (
            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--app-border)' }}>
              <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                <Clock className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                <span>Capsule Vault History</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {detail.auditLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border px-3 py-2 text-xs flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface)' }}
                  >
                    <span className="capitalize truncate" style={{ color: 'var(--app-text)' }}>
                      {log.action.replace(/_/g, ' ')}
                    </span>
                    <span className="tabular-nums shrink-0" style={{ color: 'var(--app-muted)' }}>
                      {String(log.created_at || '').slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: MEMORIES & STORIES */}
      {subTab === 'memories' && !is_capsule_locked && (
        <div className="space-y-6">
          {/* Pending Approvals Queue for Owners */}
          {isOwner && pendingEntries.length > 0 && (
            <div className="app-card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--app-warning)' }} />
                <h2 className="font-serif-display text-xl" style={{ color: 'var(--app-text)' }}>
                  Pending Contributor Approvals ({pendingEntries.length})
                </h2>
              </div>
              <div className="space-y-2">
                {pendingEntries.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                  >
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                        {item.title}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                        By {item.author_name || 'Member'} · {item.caption || item.body.slice(0, 80)}
                      </p>
                    </div>
                    <div className="app-btn-row shrink-0">
                      <button
                        type="button"
                        onClick={() => void approveExperienceEntry(experience.id, item.id, 'approved').then(loadDetail)}
                        className="app-btn-primary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void approveExperienceEntry(experience.id, item.id, 'rejected').then(loadDetail)}
                        className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Baby's First Year Chapter Filter & 12-Month Milestones Strip */}
          {chapters.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedChapterId('all')}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                  style={
                    selectedChapterId === 'all'
                      ? { backgroundColor: 'var(--app-primary)', borderColor: 'var(--app-primary)', color: '#FFFFFF' }
                      : { backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)', color: 'var(--app-text)' }
                  }
                >
                  {isBabyBook ? 'All Months' : 'All Chapters'}
                </button>
                {chapters.map((ch) => {
                  const active = ch.id === selectedChapterId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSelectedChapterId(ch.id)}
                      className="min-h-[44px] px-3.5 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                      style={
                        active
                          ? { backgroundColor: 'var(--app-primary)', borderColor: 'var(--app-primary)', color: '#FFFFFF' }
                          : { backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)', color: 'var(--app-text)' }
                      }
                    >
                      {ch.title}
                    </button>
                  );
                })}
              </div>

              {isBabyBook && (
                <div className="app-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Baby className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                      <span className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                        12-Month Milestones &amp; Growth Log
                      </span>
                      <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                        · {chapters.filter((c) => Boolean(c.measurements?.weight || c.measurements?.height || c.measurements?.firsts || c.subtitle)).length}/{chapters.length} logged
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubTab('chapters')}
                      className="min-h-[44px] px-2 text-xs font-medium hover:underline whitespace-nowrap shrink-0"
                      style={{ color: 'var(--app-primary)' }}
                    >
                      Edit Monthly Log
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {chapters.map((ch) => {
                      const m = ch.measurements;
                      const summaryParts = [m?.weight, m?.height, m?.firsts].filter(Boolean);
                      const count = approvedEntries.filter((e) => e.chapter_id === ch.id).length;
                      const isLogged = summaryParts.length > 0 || Boolean(ch.subtitle) || count > 0;
                      const active = ch.id === selectedChapterId;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => setSelectedChapterId(ch.id)}
                          className="text-left rounded-xl border p-2.5 transition-colors"
                          style={{
                            borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                            backgroundColor: active ? 'var(--app-primary-soft)' : 'var(--app-background)',
                          }}
                        >
                          <p className="text-xs font-medium truncate" style={{ color: 'var(--app-text)' }}>
                            {ch.title}
                          </p>
                          <p className="text-[11px] truncate tabular-nums mt-0.5" style={{ color: 'var(--app-muted)' }}>
                            {summaryParts.length > 0
                              ? summaryParts.join(' · ')
                              : isLogged
                              ? `${count} memor${count === 1 ? 'y' : 'ies'}`
                              : 'Not logged'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Add Entry Composer */}
          {composerOpen && canSubmitContribution && (
            <form onSubmit={(e) => void handleCreateEntry(e)} className="app-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                  Add Keepsake Memory
                </h2>
                <button
                  type="button"
                  onClick={() => setAiModalOpen(true)}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1 text-xs font-medium flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                  <span>AI Writing Studio</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={entryTitle}
                    onChange={(e) => setEntryTitle(e.target.value)}
                    placeholder="e.g. First giggles in the sun"
                    className="app-input w-full min-h-[42px] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Type</label>
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as ExperienceEntryType)}
                    className="app-input w-full min-h-[42px] px-3.5 py-2 text-sm"
                  >
                    <option value="story">Story &amp; Tribute</option>
                    <option value="photo">Photograph</option>
                    <option value="audio">Voice Memory</option>
                    <option value="video">Video Clip</option>
                    <option value="letter">Keepsake Letter</option>
                    <option value="milestone">Milestone Note</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Date</label>
                  <input
                    type="date"
                    value={toDateInputValue(entryDate)}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="app-input w-full min-h-[42px] px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              {chapters.length > 0 && (
                <div>
                  <label className="block text-xs font-medium mb-1">Chapter</label>
                  <select
                    value={entryChapterId}
                    onChange={(e) => setEntryChapterId(e.target.value)}
                    className="app-input w-full min-h-[40px] px-3.5 py-1.5 text-sm"
                  >
                    {chapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={entryLocation}
                  onChange={(e) => setEntryLocation(e.target.value)}
                  placeholder="Location (optional)"
                  className="app-input min-h-[40px] px-3 py-1.5 text-sm"
                />
                <input
                  type="text"
                  value={entryCategories}
                  onChange={(e) => setEntryCategories(e.target.value)}
                  placeholder="Tags (comma-separated)"
                  className="app-input min-h-[40px] px-3 py-1.5 text-sm"
                />
                <input
                  type="text"
                  value={entryPeopleTags}
                  onChange={(e) => setEntryPeopleTags(e.target.value)}
                  placeholder="People tagged"
                  className="app-input min-h-[40px] px-3 py-1.5 text-sm"
                />
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  value={entryCaption}
                  onChange={(e) => setEntryCaption(e.target.value)}
                  placeholder="Short caption or Polaroid note"
                  className="app-input w-full min-h-[40px] px-3.5 py-1.5 text-sm"
                />
                <textarea
                  rows={3}
                  value={entryBody}
                  onChange={(e) => setEntryBody(e.target.value)}
                  placeholder="Write the full memory, letter, or reflection..."
                  className="app-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              {/* Photo attach + Voice + Video cards */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="app-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    <span>{uploadingPhoto ? 'Uploading photo...' : 'Attach Photograph'}</span>
                    <input
                      type="file"
                      accept="image/*,.heic,.heif,.avif,.webp"
                      className="hidden"
                      onChange={(e) => {
                        void handleUploadPhoto(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {entryPhotoUrl && (
                    <span className="text-xs font-medium" style={{ color: 'var(--app-success)' }}>
                      ✓ Photo attached
                    </span>
                  )}
                  {entryAudioUrl && (
                    <span className="text-xs font-medium" style={{ color: 'var(--app-success)' }}>
                      ✓ Voice attached
                    </span>
                  )}
                  {entryVideoUrl && (
                    <span className="text-xs font-medium" style={{ color: 'var(--app-success)' }}>
                      ✓ Video attached
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <VoiceRecorderCard
                    resourceType="experience"
                    resourceId={experience.id}
                    onUploaded={(asset) => {
                      if (asset.signed_url) {
                        setEntryAudioUrl(asset.signed_url);
                        setEntryMediaItems((prev) => [
                          ...prev,
                          {
                            id: asset.id,
                            media_kind: 'audio',
                            signed_url: asset.signed_url,
                            title: asset.title,
                            duration_seconds: asset.duration_seconds,
                          },
                        ]);
                      }
                    }}
                  />
                  <VideoMemoryCard
                    resourceType="experience"
                    resourceId={experience.id}
                    onUploaded={(asset) => {
                      if (asset.signed_url) {
                        setEntryVideoUrl(asset.signed_url);
                        setEntryMediaItems((prev) => [
                          ...prev,
                          {
                            id: asset.id,
                            media_kind: 'video',
                            signed_url: asset.signed_url,
                            title: asset.title,
                          },
                        ]);
                      }
                    }}
                  />
                </div>
              </div>

              <div className="app-btn-row app-mobile-stack sm:justify-end">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-4 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEntry || uploadingPhoto}
                  className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-5 py-1.5 text-xs font-medium disabled:opacity-50"
                >
                  {savingEntry ? 'Saving...' : 'Save Keepsake'}
                </button>
              </div>
            </form>
          )}

          {/* Entries Feed */}
          {visibleEntries.length === 0 ? (
            <div className="app-card p-6 sm:p-12 text-center space-y-3">
              <Sparkles className="w-9 h-9 mx-auto" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                {selectedChapterId !== 'all' && activeChapter
                  ? `No memories in ${activeChapter.title} yet`
                  : 'No memories added here yet'}
              </h2>
              <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--app-muted)' }}>
                {selectedChapterId !== 'all' && activeChapter
                  ? `Preserve photographs, growth highlights, or stories specifically for ${activeChapter.title}.`
                  : 'Start adding photographs, heartfelt letters, voice recordings, and video clips to preserve this experience forever.'}
              </p>
              <div className="app-btn-row app-mobile-stack items-center justify-center">
                {selectedChapterId !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedChapterId('all')}
                    className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium sm:whitespace-nowrap"
                  >
                    View All {isBabyBook ? 'Months' : 'Chapters'}
                  </button>
                )}
                {canSubmitContribution && (
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedChapterId !== 'all') {
                        setEntryChapterId(selectedChapterId);
                      }
                      setComposerOpen(true);
                    }}
                    className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-5 py-2 text-xs font-medium sm:whitespace-nowrap"
                  >
                    {selectedChapterId !== 'all' && activeChapter
                      ? `Add Keepsake to ${activeChapter.title}`
                      : 'Add First Keepsake'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {visibleEntries.map((entry) => {
                const canModify =
                  can_edit_content || (Boolean(currentUserId) && entry.author_user_id === currentUserId);
                const isEditingThis = editingEntryId === entry.id;
                const metaParts = [
                  entry.entry_date,
                  entry.location,
                  ...(entry.people_tags || []),
                  ...(entry.categories || []),
                ].filter(Boolean);

                return (
                  <article key={entry.id} className="app-card overflow-hidden flex flex-col">
                    {entry.photo_url && (
                      <button
                        type="button"
                        onClick={() => setLightboxEntryId(entry.id)}
                        aria-label={`View photo: ${entry.title}`}
                        className="group block w-full aspect-[16/10] bg-black/5 overflow-hidden border-b focus-visible:outline-none focus-visible:ring-2"
                        style={{ borderColor: 'var(--app-border)' }}
                      >
                        <ResponsivePicture
                          variants={entry.variants}
                          photoUrl={entry.photo_url}
                          thumbnailUrl={entry.thumbnail_url}
                          imageWidth={entry.image_width}
                          imageHeight={entry.image_height}
                          context="grid"
                          loading="lazy"
                          alt={entry.title}
                          className="block w-full h-full"
                          imgClassName="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      </button>
                    )}

                    <div className="p-4 sm:p-5 space-y-3 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium capitalize" style={{ color: 'var(--app-primary)' }}>
                            {entry.entry_type} {entry.author_name ? `· ${entry.author_name}` : ''}
                          </p>
                          <h3 className="font-serif-display text-2xl font-medium break-words" style={{ color: 'var(--app-text)' }}>
                            {entry.title}
                          </h3>
                          {metaParts.length > 0 && (
                            <p className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--app-muted)' }}>
                              {metaParts.join(' · ')}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleToggleFavEntry(entry)}
                            aria-label="Favorite entry"
                            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5"
                            style={{ color: entry.is_favorited ? '#E11D48' : 'var(--app-muted)' }}
                          >
                            <Heart className={`w-4 h-4 ${entry.is_favorited ? 'fill-current' : ''}`} />
                          </button>
                          {canModify && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEntryId(entry.id);
                                  setEditTitle(entry.title);
                                  setEditCaption(entry.caption || '');
                                  setEditBody(entry.body || '');
                                }}
                                aria-label="Edit entry"
                                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5"
                                style={{ color: 'var(--app-muted)' }}
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteEntry(entry)}
                                aria-label="Delete entry"
                                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:text-rose-600 hover:bg-rose-50"
                                style={{ color: 'var(--app-muted)' }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {isEditingThis ? (
                        <div className="space-y-2 pt-1">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="app-input w-full min-h-[38px] px-3 py-1.5 text-sm"
                          />
                          <input
                            type="text"
                            value={editCaption}
                            onChange={(e) => setEditCaption(e.target.value)}
                            placeholder="Caption"
                            className="app-input w-full min-h-[38px] px-3 py-1.5 text-sm"
                          />
                          <textarea
                            rows={3}
                            value={editBody}
                            onChange={(e) => setEditBody(e.target.value)}
                            className="app-input w-full px-3 py-1.5 text-sm"
                          />
                          <div className="app-btn-row">
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => void handleSaveEntryEdit(entry.id)}
                              className="app-btn-primary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingEntryId(null)}
                              className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {entry.caption && (
                            <p className="font-handwritten text-xl" style={{ color: 'var(--app-primary)' }}>
                              {entry.caption}
                            </p>
                          )}
                          {entry.body && (
                            <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--app-text)' }}>
                              {entry.body}
                            </p>
                          )}
                        </>
                      )}

                      {entry.audio_url && (
                        <audio controls src={entry.audio_url} className="w-full h-10" />
                      )}
                      {entry.video_url && (
                        <video
                          controls
                          playsInline
                          preload="metadata"
                          src={entry.video_url}
                          className="w-full max-h-64 rounded-xl bg-black"
                        />
                      )}

                      {experience.contribution_settings.commentsEnabled && (
                        <CommentsReactionsPanel
                          resourceType="experience"
                          resourceId={experience.id}
                          entryId={entry.id}
                          canComment
                          canModerate={isOwner}
                          currentUserId={currentUserId}
                          compact
                        />
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Saved Media Clips Manager */}
          {mediaAssets.length > 0 && (
            <div className="app-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif-display text-xl" style={{ color: 'var(--app-text)' }}>
                  Attached Media Clips ({mediaAssets.length})
                </h3>
                <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
                  Private encrypted clips
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {mediaAssets.map((asset) => {
                  const canManageAsset =
                    can_edit_content || (Boolean(currentUserId) && asset.owner_user_id === currentUserId);
                  const isEditingAsset = editingAssetId === asset.id;
                  return (
                    <div
                      key={asset.id}
                      className="rounded-xl border p-3.5 space-y-2.5"
                      style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium capitalize flex items-center gap-1.5" style={{ color: 'var(--app-primary)' }}>
                            {asset.media_kind === 'audio' ? (
                              <Mic className="w-3.5 h-3.5" />
                            ) : asset.media_kind === 'video' ? (
                              <Film className="w-3.5 h-3.5" />
                            ) : (
                              <ImagePlus className="w-3.5 h-3.5" />
                            )}
                            <span>{asset.media_kind}</span>
                            {asset.duration_seconds ? (
                              <span className="tabular-nums">· {Math.round(asset.duration_seconds)}s</span>
                            ) : null}
                          </p>
                          <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                            {asset.title || 'Untitled Clip'}
                          </p>
                          {asset.description && (
                            <p className="text-xs line-clamp-2" style={{ color: 'var(--app-muted)' }}>
                              {asset.description}
                            </p>
                          )}
                        </div>
                        {canManageAsset && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label="Edit clip details"
                              onClick={() => {
                                setEditingAssetId(asset.id);
                                setAssetTitleDraft(asset.title || '');
                                setAssetDescDraft(asset.description || '');
                              }}
                              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg"
                              style={{ color: 'var(--app-muted)' }}
                            >
                              <Edit3 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Delete clip"
                              onClick={() => void handleDeleteAsset(asset)}
                              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg hover:text-rose-600"
                              style={{ color: 'var(--app-muted)' }}
                            >
                              <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {asset.signed_url && asset.media_kind === 'audio' && (
                        <audio controls src={asset.signed_url} className="w-full h-9" />
                      )}
                      {asset.signed_url && asset.media_kind === 'video' && (
                        <video
                          controls
                          playsInline
                          preload="metadata"
                          src={asset.signed_url}
                          className="w-full max-h-40 rounded-lg bg-black"
                        />
                      )}
                      {asset.signed_url && asset.media_kind === 'image' && (
                        <img
                          src={asset.signed_url}
                          alt={asset.title || 'Attached photograph'}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-28 object-cover rounded-lg"
                        />
                      )}

                      {isEditingAsset && (
                        <div className="space-y-2 pt-1 border-t" style={{ borderColor: 'var(--app-border)' }}>
                          <input
                            type="text"
                            value={assetTitleDraft}
                            onChange={(e) => setAssetTitleDraft(e.target.value)}
                            placeholder="Clip title"
                            className="app-input w-full min-h-[44px] sm:min-h-[36px] px-3 py-1 text-base sm:text-xs"
                          />
                          <input
                            type="text"
                            value={assetDescDraft}
                            onChange={(e) => setAssetDescDraft(e.target.value)}
                            placeholder="Clip description (optional)"
                            className="app-input w-full min-h-[44px] sm:min-h-[36px] px-3 py-1 text-base sm:text-xs"
                          />
                          <div className="app-btn-row">
                            <button
                              type="button"
                              disabled={savingAsset}
                              onClick={() => void handleSaveAssetMetadata(asset.id)}
                              className="app-btn-primary min-h-[44px] sm:min-h-[32px] px-3 py-1 text-xs font-medium"
                            >
                              {savingAsset ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAssetId(null)}
                              className="app-btn-secondary min-h-[44px] sm:min-h-[32px] px-3 py-1 text-xs font-medium"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Experience-wide Guestbook / Tribute Thread */}
          {isWedding ? (
            <WeddingGuestbookPanel
              experienceId={experience.id}
              canModerate={can_edit_content}
              commentsEnabled={experience.contribution_settings.commentsEnabled}
              currentUserId={currentUserId}
              onContributionsChanged={refreshWeddingGuestContributions}
            />
          ) : (
            experience.contribution_settings.commentsEnabled && (
              <div className="app-card p-5 space-y-2">
                <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                  Family Wishes &amp; Guestbook
                </h3>
                <CommentsReactionsPanel
                  resourceType="experience"
                  resourceId={experience.id}
                  canComment
                  canModerate={isOwner}
                  currentUserId={currentUserId}
                />
              </div>
            )
          )}
        </div>
      )}

      {/* SUB-TAB: WEDDING GUEST PHOTO SHARING (OWNER & EDITOR) */}
      {subTab === 'guest-sharing' && isWedding && can_edit_content && !is_capsule_locked && (
        <WeddingShareSettingsPanel
          experienceId={experience.id}
          weddingTitle={experience.title}
          weddingDate={experience.event_date || null}
          onPreviewGuestPage={onPreviewGuestPage}
        />
      )}

      {/* SUB-TAB: CHAPTERS & BABY'S FIRST YEAR LOG */}
      {subTab === 'chapters' && !is_capsule_locked && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 app-card p-4 space-y-2">
            <div className="flex items-center gap-2 px-1 pb-2 border-b" style={{ borderColor: 'var(--app-border)' }}>
              {isBabyBook ? (
                <Baby className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
              ) : (
                <CalendarHeart className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
              )}
              <h2 className="font-serif-display text-xl" style={{ color: 'var(--app-text)' }}>
                {isBabyBook ? '12 Monthly Chapters' : 'Experience Chapters'}
              </h2>
            </div>

            {chapters.map((ch, idx) => {
              const selected = activeChapter?.id === ch.id;
              return (
                <div
                  key={ch.id}
                  className="rounded-xl border p-3 flex items-center justify-between gap-2 transition-colors"
                  style={{
                    borderColor: selected ? 'var(--app-primary)' : 'var(--app-border)',
                    backgroundColor: selected ? 'var(--app-primary-soft)' : 'var(--app-background)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedChapterId(ch.id)}
                    className="flex-1 min-h-[44px] text-left min-w-0"
                  >
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {ch.title}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                      {ch.subtitle || ch.milestone_date || 'Tap to edit details'}
                    </p>
                  </button>
                  {can_edit_content && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleMoveChapter(idx, -1)}
                        aria-label="Move chapter up"
                        className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg border disabled:opacity-35"
                        style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === chapters.length - 1}
                        onClick={() => void handleMoveChapter(idx, 1)}
                        aria-label="Move chapter down"
                        className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg border disabled:opacity-35"
                        style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {editingChapter ? (
              <form onSubmit={(e) => void handleSaveChapter(e)} className="app-card p-6 space-y-4">
                <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                  {editingChapter.title}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Chapter Title</label>
                    <input
                      type="text"
                      disabled={!can_edit_content}
                      value={chTitle}
                      onChange={(e) => setChTitle(e.target.value)}
                      className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Milestone Date</label>
                    <input
                      type="date"
                      disabled={!can_edit_content}
                      value={toDateInputValue(chDate)}
                      onChange={(e) => setChDate(e.target.value)}
                      className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Subtitle</label>
                  <input
                    type="text"
                    disabled={!can_edit_content}
                    value={chSubtitle}
                    onChange={(e) => setChSubtitle(e.target.value)}
                    placeholder="Highlight of this chapter"
                    className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Chapter Story &amp; Reflections</label>
                  <textarea
                    rows={3}
                    disabled={!can_edit_content}
                    value={chDesc}
                    onChange={(e) => setChDesc(e.target.value)}
                    className="app-input w-full px-3 py-2 text-sm"
                  />
                </div>

                {isBabyBook && (
                  <div
                    className="p-4 rounded-xl border space-y-3"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--app-primary)' }}>
                      <Scale className="w-3.5 h-3.5" />
                      <span>Monthly Growth &amp; Firsts Log</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        disabled={!can_edit_content}
                        value={chWeight}
                        onChange={(e) => setChWeight(e.target.value)}
                        placeholder="Weight (e.g. 6.4 kg / 14 lbs)"
                        className="app-input min-h-[38px] px-3 py-1.5 text-sm"
                      />
                      <input
                        type="text"
                        disabled={!can_edit_content}
                        value={chHeight}
                        onChange={(e) => setChHeight(e.target.value)}
                        placeholder="Length / Height (e.g. 64 cm)"
                        className="app-input min-h-[38px] px-3 py-1.5 text-sm"
                      />
                      <input
                        type="text"
                        disabled={!can_edit_content}
                        value={chFirsts}
                        onChange={(e) => setChFirsts(e.target.value)}
                        placeholder="Firsts (e.g. Rolled over, smiled at puppy)"
                        className="app-input min-h-[38px] px-3 py-1.5 text-sm"
                      />
                      <input
                        type="text"
                        disabled={!can_edit_content}
                        value={chFavMoment}
                        onChange={(e) => setChFavMoment(e.target.value)}
                        placeholder="Favorite memory this month"
                        className="app-input min-h-[38px] px-3 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                )}

                {can_edit_content && (
                  <button
                    type="submit"
                    disabled={savingChapter}
                    className="app-btn-primary min-h-[40px] px-5 py-2 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{savingChapter ? 'Saving...' : 'Save Chapter Details'}</span>
                  </button>
                )}
              </form>
            ) : null}
          </div>
        </div>
      )}

      {/* SUB-TAB: SHARING & MEMBERS */}
      {subTab === 'sharing' && isOwner && (
        <div className="space-y-6">
          <div className="app-card p-6">
            <ShareManagementPanel
              resourceType="experience"
              resourceId={experience.id}
              onCreateNewLink={() => setSocialShareOpen(true)}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 app-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <MailPlus className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Invite Family &amp; Contributors
              </h2>
            </div>
            <form onSubmit={(e) => void handleCreateInvite(e)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Recipient name"
                  className="app-input min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                />
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="app-input min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'viewer' | 'editor')}
                  className="app-input min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </select>
                <select
                  value={inviteMaxUses}
                  onChange={(e) => setInviteMaxUses(e.target.value)}
                  className="app-input min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                >
                  <option value="1">1 use</option>
                  <option value="10">10 uses</option>
                  <option value="unlimited">Unlimited uses</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={creatingInvite}
                className="app-btn-primary w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium"
              >
                {creatingInvite ? 'Creating...' : 'Generate Invitation Link & QR'}
              </button>
            </form>

            {generatedInviteUrl && (
              <div
                className="rounded-xl border p-4 space-y-3"
                style={{ borderColor: 'var(--app-primary)', backgroundColor: 'var(--app-background)' }}
              >
                <p className="text-xs break-all select-all" style={{ color: 'var(--app-text)' }}>
                  {generatedInviteUrl}
                </p>
                <div className="app-btn-row">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(generatedInviteUrl);
                      notify('Invitation link copied.', 'success');
                    }}
                    className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </button>
                  {qrDataUrl && (
                    <a
                      href={qrDataUrl}
                      download="experience-invite-qr.png"
                      className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1 text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download QR PNG</span>
                    </a>
                  )}
                </div>
                {qrDataUrl && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <img
                      src={qrDataUrl}
                      alt="Invitation QR Code"
                      className="w-28 h-28 rounded-lg border bg-white p-1 shrink-0"
                    />
                    <span className="text-xs flex items-center gap-1.5 min-w-0" style={{ color: 'var(--app-muted)' }}>
                      <QrCode className="w-4 h-4 shrink-0" />
                      <span>Scan at celebrations or print inside greeting cards</span>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 app-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Members ({members.length})
              </h2>
            </div>
            {members.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--app-muted)' }}>
                No collaborators have accepted an invitation yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                        {m.member_name || m.member_email}
                      </p>
                      <p className="text-xs capitalize" style={{ color: 'var(--app-muted)' }}>
                        {m.resource_role} · {m.access_status}
                      </p>
                    </div>
                    <div className="app-btn-row">
                      <select
                        value={m.resource_role}
                        onChange={(e) =>
                          void updateExperienceMemberPermissions(experience.id, m.id, {
                            resource_role: e.target.value as 'viewer' | 'editor',
                          }).then(loadDetail)
                        }
                        className="app-input min-h-[44px] sm:min-h-[34px] px-2.5 py-1 text-base sm:text-xs"
                      >
                        <option value="viewer">Viewer</option>
                        <option value="editor">Editor</option>
                      </select>
                      {m.access_status === 'active' && (
                        <button
                          type="button"
                          onClick={() => void revokeExperienceMember(experience.id, m.id).then(loadDetail)}
                          className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-2.5 py-1 text-xs"
                        >
                          Revoke
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void removeExperienceMember(experience.id, m.id).then(loadDetail)}
                        className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg border hover:text-rose-600"
                        style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                        aria-label="Remove member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {/* SUB-TAB: SETTINGS */}
      {subTab === 'settings' && isOwner && (
        <form onSubmit={(e) => void handleSaveSettings(e)} className="app-card p-4 sm:p-6 space-y-6 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--app-border)' }}>
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Experience Settings &amp; Theme
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void handleDeleteExperience()}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-medium shrink-0"
            >
              Delete Experience
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Title</label>
              <input
                type="text"
                required
                value={setTitle}
                onChange={(e) => setSetTitle(e.target.value)}
                className="app-input w-full min-h-[42px] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Special Date</label>
              <input
                type="date"
                value={toDateInputValue(setEventDate)}
                onChange={(e) => setSetEventDate(e.target.value)}
                className="app-input w-full min-h-[42px] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Subtitle</label>
              <input
                type="text"
                value={setSubtitle}
                onChange={(e) => setSetSubtitle(e.target.value)}
                className="app-input w-full min-h-[42px] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Access Mode</label>
              <select
                value={setAccessMode}
                onChange={(e) => setSetAccessMode(e.target.value as AccessMode)}
                className="app-input w-full min-h-[42px] px-3.5 py-2 text-sm"
              >
                <option value="invite">Invitation Only</option>
                <option value="public">Private Link Enabled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Timezone</label>
              <select
                value={setTimezone}
                onChange={(e) => setSetTimezone(e.target.value)}
                className="app-input w-full min-h-[42px] px-3.5 py-2 text-sm"
              >
                {!EXPERIENCE_TIMEZONES.includes(setTimezone) && (
                  <option value={setTimezone}>{setTimezone}</option>
                )}
                {EXPERIENCE_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={2}
              value={setDesc}
              onChange={(e) => setSetDesc(e.target.value)}
              className="app-input w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Who Can Contribute</label>
              <select
                value={setContrib.publishPolicy}
                onChange={(e) =>
                  setSetContrib((prev) => ({
                    ...prev,
                    publishPolicy: e.target.value as ContributionSettings['publishPolicy'],
                  }))
                }
                className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
              >
                <option value="owner_only">Owner Only</option>
                <option value="editors">Owner &amp; Editors</option>
                <option value="all_members">All Invited Members</option>
              </select>
            </div>
            <div className="flex flex-col justify-center gap-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={setContrib.requireViewerApproval}
                  onChange={(e) =>
                    setSetContrib((prev) => ({ ...prev, requireViewerApproval: e.target.checked }))
                  }
                />
                <span>Require owner approval for viewer contributions</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={setContrib.commentsEnabled}
                  onChange={(e) =>
                    setSetContrib((prev) => ({ ...prev, commentsEnabled: e.target.checked }))
                  }
                />
                <span>Enable family comments &amp; reactions</span>
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
              Visual Theme Preset
            </p>
            <ThemeGalleryGrid
              selectedThemeId={setThemeId}
              onSelectTheme={(id) => {
                setSetThemeId(id);
                const defaults = getThemePreset(id).defaults.typography_settings;
                setSetTitleFont(defaults.titleFont);
                setSetTitleColor(defaults.titleColor);
                setSetAccentColor(defaults.accentColor);
              }}
              compact
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div>
                <label className="block text-xs font-medium mb-1">Title Typography</label>
                <select
                  value={setTitleFont}
                  onChange={(e) => setSetTitleFont(e.target.value as FontChoice)}
                  className="app-input w-full min-h-[40px] px-3 py-1.5 text-sm"
                >
                  {(Object.keys(FONT_LABELS) as FontChoice[]).map((fontKey) => (
                    <option key={fontKey} value={fontKey}>
                      {FONT_LABELS[fontKey]}
                    </option>
                  ))}
                </select>
              </div>
              <label className="text-xs font-medium flex flex-col gap-1">
                <span>Title Ink Override</span>
                <input
                  type="color"
                  value={setTitleColor}
                  onChange={(e) => setSetTitleColor(e.target.value)}
                  className="h-10 w-full rounded border cursor-pointer"
                />
              </label>
              <label className="text-xs font-medium flex flex-col gap-1">
                <span>Accent Color Override</span>
                <input
                  type="color"
                  value={setAccentColor}
                  onChange={(e) => setSetAccentColor(e.target.value)}
                  className="h-10 w-full rounded border cursor-pointer"
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="app-btn-primary min-h-[42px] px-6 py-2 text-xs font-medium"
          >
            {savingSettings ? 'Saving Settings...' : 'Save Settings'}
          </button>
        </form>
      )}

      {/* AI Writing Studio */}
      <AiMemoryStudioModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        initialTitle={entryTitle}
        initialNotes={entryBody || entryCaption}
        contextType={experience.experience_type.replace(/_/g, ' ')}
        items={aiOrganizeItems}
        onApplyCategories={(cats) => {
          setEntryCategories(cats.join(', '));
          setComposerOpen(true);
        }}
        onApplyText={(text, target) => {
          if (target === 'title') setEntryTitle(text);
          else if (target === 'caption') setEntryCaption(text);
          else setEntryBody(text);
        }}
      />

      {/* PDF Export Modal */}
      {!is_capsule_locked && (
        <PdfBookExportModal
          open={pdfOpen}
          resourceType="experience"
          resourceId={experience.id}
          experienceType={experience.experience_type}
          defaultTitle={experience.title}
          defaultSubtitle={experience.subtitle || experience.description}
          isWedding={isWedding}
          approvedGuestContributions={approvedWeddingGuestContributions}
          onClose={() => setPdfOpen(false)}
        />
      )}

      {/* Slideshow Modal */}
      {!is_capsule_locked && (
        <SlideshowPlayerModal
          open={slideshowOpen}
          title={experience.title}
          items={slideshowItems}
          onOpenPdfExport={() => setPdfOpen(true)}
          onClose={() => setSlideshowOpen(false)}
        />
      )}

      <ShareExperienceModal
        open={socialShareOpen}
        onClose={() => setSocialShareOpen(false)}
        resourceType="experience"
        resourceId={experience.id}
        experienceSubtype={experience.experience_type}
        title={experience.title}
        subtitle={experience.subtitle || experience.description}
        coverPhotoUrl={
          !is_capsule_locked
            ? detail.entries.find((e) => (e.approval_status || 'approved') === 'approved' && e.photo_url)?.photo_url ||
              approvedWeddingGuestContributions.find((g) => g.photos?.[0]?.signed_url || g.photos?.[0]?.thumbnail_url)
                ?.photos?.[0]?.signed_url ||
              approvedWeddingGuestContributions.find((g) => g.photos?.[0]?.thumbnail_url)?.photos?.[0]?.thumbnail_url ||
              null
            : null
        }
        videoUrl={
          !is_capsule_locked
            ? detail.entries.find((e) => (e.approval_status || 'approved') === 'approved' && e.video_url)?.video_url || null
            : null
        }
        isCapsuleLocked={is_capsule_locked}
        capsuleOpenAt={experience.capsule_open_at || null}
        itemCount={
          detail.entries.filter((e) => (e.approval_status || 'approved') === 'approved').length +
          approvedWeddingGuestContributions.length
        }
        chapterCount={chapters.length}
      />

      {/* Fullscreen Photo Lightbox for Experience Entries */}
      {(() => {
        const photoEntries = visibleEntries.filter((e) => Boolean(e.photo_url || e.thumbnail_url));
        const activeIdx = lightboxEntryId ? photoEntries.findIndex((e) => e.id === lightboxEntryId) : -1;
        const activePhotoEntry = activeIdx >= 0 ? photoEntries[activeIdx] : null;
        if (!activePhotoEntry) return null;

        return (
          <div
            data-testid="experience-photo-lightbox"
            className="fixed inset-0 z-50 bg-black/95 flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={activePhotoEntry.title}
            onClick={() => setLightboxEntryId(null)}
          >
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 pt-safe py-2 bg-black/60 text-white border-b border-white/10" onClick={(e) => e.stopPropagation()}>
              <span className="text-xs font-medium truncate">
                {photoEntries.length > 1 ? `${activeIdx + 1} / ${photoEntries.length}` : activePhotoEntry.entry_type}
              </span>
              <div className="flex items-center gap-1">
                {expZoom.isZoomed && (
                  <button
                    type="button"
                    onClick={() => expZoom.reset()}
                    className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-white/90 hover:bg-white/10"
                  >
                    Reset Zoom
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxEntryId(null)}
                  aria-label="Close photo viewer"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-white hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              className="relative flex-1 min-h-0 flex items-center justify-center p-2 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
              onTouchStart={expZoom.handlers.onTouchStart}
              onTouchMove={expZoom.handlers.onTouchMove}
              onTouchEnd={expZoom.handlers.onTouchEnd}
              onDoubleClick={() => expZoom.toggleDoubleTap()}
            >
              <div style={expZoom.transformStyle} className="w-full h-full flex items-center justify-center">
                <ResponsivePicture
                  variants={activePhotoEntry.variants}
                  photoUrl={activePhotoEntry.photo_url}
                  thumbnailUrl={activePhotoEntry.thumbnail_url}
                  imageWidth={activePhotoEntry.image_width}
                  imageHeight={activePhotoEntry.image_height}
                  context="fullscreen"
                  alt={activePhotoEntry.title}
                  className="w-full h-full flex items-center justify-center"
                  imgClassName="max-h-full max-w-full object-contain select-none"
                />
              </div>

              {photoEntries.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxEntryId(
                        photoEntries[(activeIdx - 1 + photoEntries.length) % photoEntries.length].id
                      )
                    }
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxEntryId(photoEntries[(activeIdx + 1) % photoEntries.length].id)
                    }
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pt-12 pb-4 pb-safe"
                style={{
                  background:
                    'linear-gradient(to top, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.5) 60%, rgba(0,0,0,0) 100%)',
                }}
              >
                <p className="font-serif-display text-xl text-white break-words">
                  {activePhotoEntry.title}
                </p>
                {(activePhotoEntry.entry_date || activePhotoEntry.location || activePhotoEntry.caption) && (
                  <p className="text-xs text-white/80 mt-0.5 break-words">
                    {[activePhotoEntry.entry_date, activePhotoEntry.location, activePhotoEntry.caption]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
