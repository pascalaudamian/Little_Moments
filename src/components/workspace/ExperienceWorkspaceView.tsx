import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Baby,
  BookOpen,
  CalendarHeart,
  Check,
  Clock,
  Copy,
  Download,
  Edit3,
  Heart,
  ImagePlus,
  Lock,
  MailPlus,
  Play,
  QrCode,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import type {
  AccessMode,
  BabyMeasurement,
  ContributionSettings,
  ExperienceChapterRecord,
  ExperienceDetailResponse,
  ExperienceEntryRecord,
  ExperienceEntryType,
  MediaAttachmentItem,
  ThemeId,
} from '../../types/calendar';
import {
  approveExperienceEntry,
  createExperienceEntry,
  createFamilyInvitation,
  deleteExperience,
  deleteExperienceEntry,
  fetchExperienceDetail,
  fetchQrCodeDataUrl,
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
  uploadMediaAsset,
} from '../../lib/api';
import { getThemePreset } from '../../lib/themes';
import { useToast } from '../ToastContext';
import { AiMemoryStudioModal } from './AiMemoryStudioModal';
import { CommentsReactionsPanel } from './CommentsReactionsPanel';
import { PdfBookExportModal } from './PdfBookExportModal';
import { SlideshowPlayerModal, type SlideshowSlideItem } from './SlideshowPlayerModal';
import { VideoMemoryCard } from './VideoMemoryCard';
import { VoiceRecorderCard } from './VoiceRecorderCard';
import { ThemeGalleryGrid } from '../admin/ThemeGalleryGrid';

interface ExperienceWorkspaceViewProps {
  experienceId: string;
  isAuthenticated?: boolean;
  currentUserId?: string | null;
  onBack: () => void;
  onWorkspaceChanged?: () => Promise<void> | void;
}

type StudioSubTab = 'memories' | 'chapters' | 'sharing' | 'settings';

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
}: ExperienceWorkspaceViewProps) {
  const { notify, confirm } = useToast();
  const [detail, setDetail] = useState<ExperienceDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<StudioSubTab>('memories');

  // Baby's First Year / Chapters state
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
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
  const [setAccessMode, setSetAccessMode] = useState<AccessMode>('invite');
  const [setThemeId, setSetThemeId] = useState<ThemeId>('elegant-christmas');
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

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchExperienceDetail(experienceId);
      setDetail(res);
      setSetTitle(res.experience.title);
      setSetSubtitle(res.experience.subtitle || '');
      setSetDesc(res.experience.description || '');
      setSetEventDate(res.experience.event_date ? res.experience.event_date.slice(0, 10) : '');
      setSetAccessMode(res.experience.access_mode);
      setSetThemeId(res.experience.theme_id);
      setSetContrib(res.experience.contribution_settings);
      if (res.experience.capsule_open_at) {
        setSealDateInput(res.experience.capsule_open_at.slice(0, 16));
      }
      if (res.chapters.length > 0) {
        setSelectedChapterId((prev) =>
          prev && res.chapters.some((c) => c.id === prev) ? prev : res.chapters[0].id
        );
        setEntryChapterId((prev) =>
          prev && res.chapters.some((c) => c.id === prev) ? prev : res.chapters[0].id
        );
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
    return detail.chapters.find((c) => c.id === selectedChapterId) || detail.chapters[0] || null;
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
    setChDate(activeChapter.milestone_date ? activeChapter.milestone_date.slice(0, 10) : '');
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
    if (detail.experience.experience_type === 'baby_first_year' && selectedChapterId) {
      const chMatches = approvedEntries.filter((e) => e.chapter_id === selectedChapterId);
      if (chMatches.length > 0) return chMatches;
    }
    return approvedEntries;
  }, [approvedEntries, detail, selectedChapterId]);

  const slideshowItems: SlideshowSlideItem[] = useMemo(() => {
    return approvedEntries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      caption: entry.caption || entry.body,
      date: entry.entry_date,
      imageUrl: entry.photo_url || entry.thumbnail_url || null,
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
      await createExperienceEntry(experience.id, {
        chapter_id: entryChapterId || selectedChapterId || null,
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
      await updateExperience(experience.id, {
        title: setTitle.trim(),
        subtitle: setSubtitle.trim(),
        description: setDesc.trim(),
        event_date: setEventDate || null,
        access_mode: setAccessMode,
        theme_id: setThemeId,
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
          className="px-6 py-6 border-b"
          style={{
            borderColor: 'var(--app-border)',
            background: `linear-gradient(135deg, ${preset.swatches[0]}28 0%, ${preset.swatches[1]}22 100%)`,
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={onBack}
                className="text-xs font-medium inline-flex items-center gap-1.5 hover:underline"
                style={{ color: 'var(--app-primary)' }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Workspace</span>
              </button>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium capitalize" style={{ color: 'var(--app-primary)' }}>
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
              <h1 className="font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
                {experience.title}
              </h1>
              {(experience.subtitle || experience.description) && (
                <p className="text-sm max-w-2xl" style={{ color: 'var(--app-muted)' }}>
                  {experience.subtitle || experience.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => void handleToggleFavExperience()}
                className="app-btn-secondary min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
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
                    className="app-btn-secondary min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-45"
                  >
                    <Play className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    <span>Slideshow</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfOpen(true)}
                    className="app-btn-secondary min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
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
                  className="app-btn-primary min-h-[38px] px-4 py-1.5 text-xs font-medium flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Add Keepsake</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Sub-navigation bar */}
        <div className="px-6 py-2.5 flex flex-wrap items-center gap-2" style={{ backgroundColor: 'var(--app-surface)' }}>
          {(
            [
              { id: 'memories', label: isCapsule ? 'Vault & Letters' : 'Memories & Stories' },
              ...(chapters.length > 0 || isBabyBook
                ? [{ id: 'chapters', label: isBabyBook ? "Baby's Monthly Log" : 'Chapters' }]
                : []),
              ...(isOwner ? [{ id: 'sharing', label: 'Sharing & Members' }] : []),
              ...(isOwner ? [{ id: 'settings', label: 'Settings' }] : []),
            ] as Array<{ id: StudioSubTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className="min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors"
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
                <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                  Click below for the ceremonial opening to unseal every letter and voice wish.
                </p>
              </div>
              {can_edit_content && (
                <button
                  type="button"
                  disabled={capsuleBusy}
                  onClick={() => void handleOpenCapsule()}
                  className="app-btn-primary min-h-[46px] px-6 py-2.5 text-sm font-medium flex items-center gap-2 shrink-0"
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
                  Unsealed on {experience.capsule_opened_at?.slice(0, 10) || 'today'} · Preserved permanently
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
              </div>
              {isOwner && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="datetime-local"
                    value={sealDateInput}
                    onChange={(e) => setSealDateInput(e.target.value)}
                    className="app-input min-h-[40px] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={capsuleBusy}
                    className="app-btn-primary min-h-[40px] px-4 py-1.5 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{capsuleBusy ? 'Sealing...' : 'Seal Time Capsule'}</span>
                  </button>
                </div>
              )}
            </form>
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
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void approveExperienceEntry(experience.id, item.id, 'approved').then(loadDetail)}
                        className="app-btn-primary min-h-[34px] px-3 py-1 text-xs font-medium"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void approveExperienceEntry(experience.id, item.id, 'rejected').then(loadDetail)}
                        className="app-btn-secondary min-h-[34px] px-3 py-1 text-xs font-medium"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Baby's First Year Chapter Strip */}
          {isBabyBook && chapters.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {chapters.map((ch) => {
                const active = ch.id === selectedChapterId;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChapterId(ch.id)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors"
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
          )}

          {/* Add Entry Composer */}
          {composerOpen && canSubmitContribution && (
            <form onSubmit={(e) => void handleCreateEntry(e)} className="app-card p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                  Add Keepsake Memory
                </h2>
                <button
                  type="button"
                  onClick={() => setAiModalOpen(true)}
                  className="app-btn-secondary min-h-[36px] px-3 py-1 text-xs font-medium flex items-center gap-1.5"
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
                    value={entryDate}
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

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="app-btn-secondary min-h-[40px] px-4 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEntry || uploadingPhoto}
                  className="app-btn-primary min-h-[40px] px-5 py-1.5 text-xs font-medium disabled:opacity-50"
                >
                  {savingEntry ? 'Saving...' : 'Save Keepsake'}
                </button>
              </div>
            </form>
          )}

          {/* Entries Feed */}
          {visibleEntries.length === 0 ? (
            <div className="app-card p-12 text-center space-y-3">
              <Sparkles className="w-9 h-9 mx-auto" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                No memories added here yet
              </h2>
              <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--app-muted)' }}>
                Start adding photographs, heartfelt letters, voice recordings, and video clips to preserve this experience forever.
              </p>
              {canSubmitContribution && (
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="app-btn-primary min-h-[42px] px-5 py-2 text-xs font-medium"
                >
                  Add First Keepsake
                </button>
              )}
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
                      <div className="aspect-[16/10] bg-black/5 overflow-hidden border-b" style={{ borderColor: 'var(--app-border)' }}>
                        <img
                          src={entry.photo_url}
                          alt={entry.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="p-5 space-y-3 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium capitalize" style={{ color: 'var(--app-primary)' }}>
                            {entry.entry_type} {entry.author_name ? `· ${entry.author_name}` : ''}
                          </p>
                          <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                            {entry.title}
                          </h3>
                          {metaParts.length > 0 && (
                            <p className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--app-muted)' }}>
                              {metaParts.join(' · ')}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleToggleFavEntry(entry)}
                            aria-label="Favorite entry"
                            className="p-2 rounded-lg"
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
                                className="p-2 rounded-lg"
                                style={{ color: 'var(--app-muted)' }}
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteEntry(entry)}
                                aria-label="Delete entry"
                                className="p-2 rounded-lg hover:text-rose-600"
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
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => void handleSaveEntryEdit(entry.id)}
                              className="app-btn-primary min-h-[34px] px-3 py-1 text-xs font-medium"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingEntryId(null)}
                              className="app-btn-secondary min-h-[34px] px-3 py-1 text-xs font-medium"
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

          {/* Experience-wide Guestbook / Tribute Thread */}
          {experience.contribution_settings.commentsEnabled && (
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
          )}
        </div>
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
                    className="flex-1 text-left min-w-0"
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
                        className="p-1.5 rounded-lg border disabled:opacity-35"
                        style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === chapters.length - 1}
                        onClick={() => void handleMoveChapter(idx, 1)}
                        aria-label="Move chapter down"
                        className="p-1.5 rounded-lg border disabled:opacity-35"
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
                      value={chDate}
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
                  className="app-input min-h-[40px] px-3 py-1.5 text-sm"
                />
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="app-input min-h-[40px] px-3 py-1.5 text-sm"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'viewer' | 'editor')}
                  className="app-input min-h-[40px] px-3 py-1.5 text-sm"
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </select>
                <select
                  value={inviteMaxUses}
                  onChange={(e) => setInviteMaxUses(e.target.value)}
                  className="app-input min-h-[40px] px-3 py-1.5 text-sm"
                >
                  <option value="1">1 use</option>
                  <option value="10">10 uses</option>
                  <option value="unlimited">Unlimited uses</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={creatingInvite}
                className="app-btn-primary min-h-[40px] px-4 py-2 text-xs font-medium"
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
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(generatedInviteUrl);
                      notify('Invitation link copied.', 'success');
                    }}
                    className="app-btn-secondary min-h-[36px] px-3 py-1 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </button>
                  {qrDataUrl && (
                    <a
                      href={qrDataUrl}
                      download="experience-invite-qr.png"
                      className="app-btn-secondary min-h-[36px] px-3 py-1 text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download QR PNG</span>
                    </a>
                  )}
                </div>
                {qrDataUrl && (
                  <div className="pt-2 flex items-center gap-3">
                    <img
                      src={qrDataUrl}
                      alt="Invitation QR Code"
                      className="w-28 h-28 rounded-lg border bg-white p-1"
                    />
                    <span className="text-xs flex items-center gap-1.5" style={{ color: 'var(--app-muted)' }}>
                      <QrCode className="w-4 h-4" />
                      Scan at celebrations or print inside greeting cards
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
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                        {m.member_name || m.member_email}
                      </p>
                      <p className="text-xs capitalize" style={{ color: 'var(--app-muted)' }}>
                        {m.resource_role} · {m.access_status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={m.resource_role}
                        onChange={(e) =>
                          void updateExperienceMemberPermissions(experience.id, m.id, {
                            resource_role: e.target.value as 'viewer' | 'editor',
                          }).then(loadDetail)
                        }
                        className="app-input min-h-[34px] px-2.5 py-1 text-xs"
                      >
                        <option value="viewer">Viewer</option>
                        <option value="editor">Editor</option>
                      </select>
                      {m.access_status === 'active' && (
                        <button
                          type="button"
                          onClick={() => void revokeExperienceMember(experience.id, m.id).then(loadDetail)}
                          className="app-btn-secondary min-h-[34px] px-2.5 py-1 text-xs"
                        >
                          Revoke
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void removeExperienceMember(experience.id, m.id).then(loadDetail)}
                        className="p-1.5 rounded-lg border hover:text-rose-600"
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
      )}

      {/* SUB-TAB: SETTINGS */}
      {subTab === 'settings' && isOwner && (
        <form onSubmit={(e) => void handleSaveSettings(e)} className="app-card p-6 space-y-6 max-w-4xl">
          <div className="flex items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--app-border)' }}>
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Experience Settings &amp; Theme
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void handleDeleteExperience()}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-medium"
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
                value={setEventDate}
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

          <div className="space-y-2">
            <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
              Visual Theme Preset
            </p>
            <ThemeGalleryGrid
              selectedThemeId={setThemeId}
              onSelectTheme={setSetThemeId}
              compact
            />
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
          defaultTitle={experience.title}
          defaultSubtitle={experience.subtitle || experience.description}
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
    </div>
  );
}
