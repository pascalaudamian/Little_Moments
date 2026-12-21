import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Ban,
  BookOpen,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Film,
  GripVertical,
  ImagePlus,
  Images,
  Layers,
  LayoutGrid,
  Link2,
  Mic,
  Palette,
  Play,
  RotateCcw,
  Send,
  Settings,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  AccessMode,
  ContributionSettings,
  FamilyInvitationRecord,
  MediaAssetRecord,
  MediaAttachmentItem,
  MemoryWallDetailResponse,
  MemoryWallEntryRecord,
  MemoryWallLayout,
  MemoryWallMemberRecord,
  MemoryWallRecord,
  ScrapbookSettings,
  ThemeId,
} from '../../types/calendar';
import {
  approveMemoryWallEntry,
  createFamilyInvitation,
  deleteMemoryWall,
  deleteMemoryWallBackground,
  deleteMemoryWallEntry,
  fetchFamilyInvitations,
  fetchMemoryWallDetail,
  fetchMemoryWallMembers,
  fetchQrCodeDataUrl,
  removeMemoryWallMember,
  reorderMemoryWallEntries,
  resendFamilyInvitation,
  revokeFamilyInvitation,
  revokeMemoryWallMember,
  transferMemoryWallOwnership,
  updateMemoryWall,
  updateMemoryWallEntry,
  updateMemoryWallMemberPermissions,
  uploadMediaAsset,
  uploadMemoryWallBackground,
  uploadMemoryWallEntry,
} from '../../lib/api';
import { buildDefaultThemeConfig, FONT_LABELS, mergeThemeConfig } from '../../lib/themes';
import { toDateInputValue } from '../../lib/date';
import { useI18n } from '../../lib/i18n';
import { createShareTranslator } from '../../lib/shareI18n';
import { getMobileCopy } from '../../lib/mobileI18n';
import { ShareExperienceModal } from '../sharing/ShareExperienceModal';
import { ShareManagementPanel } from '../sharing/ShareManagementPanel';
import { useToast } from '../ToastContext';
import { ThemeGalleryGrid } from '../admin/ThemeGalleryGrid';
import { ThemeBackgroundLayer } from '../ThemeBackgroundLayer';
import { ThemeEffectsCanvas } from '../ThemeEffectsCanvas';
import { VoiceRecorderCard } from './VoiceRecorderCard';
import { VideoMemoryCard } from './VideoMemoryCard';
import { AiMemoryStudioModal } from './AiMemoryStudioModal';
import { PdfBookExportModal } from './PdfBookExportModal';
import { SlideshowPlayerModal } from './SlideshowPlayerModal';
import { CommentsReactionsPanel } from './CommentsReactionsPanel';

export type MemoryWallStudioSection = 'entries' | 'design' | 'sharing' | 'settings';

interface MemoryWallStudioProps {
  wallId: string;
  initialSection?: MemoryWallStudioSection;
  onBack: () => void;
  onOpenViewer: (wallId: string) => void;
  onDeleted: () => Promise<void> | void;
  onWorkspaceChanged: () => Promise<void> | void;
}

export function MemoryWallStudio({
  wallId,
  initialSection = 'entries',
  onBack,
  onOpenViewer,
  onDeleted,
  onWorkspaceChanged,
}: MemoryWallStudioProps) {
  const { notify, confirm } = useToast();
  const { language } = useI18n();
  const st = createShareTranslator(language);
  const mobileCopy = getMobileCopy(language);
  const captureCopy = mobileCopy.capture;
  const viewerCopy = mobileCopy.viewer;
  const [socialShareOpen, setSocialShareOpen] = useState(false);
  const [section, setSection] = useState<MemoryWallStudioSection>(initialSection);
  const [detail, setDetail] = useState<MemoryWallDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Entry creation & editing state (supports multi-photo batch upload + reorder)
  const [entryPhotoQueue, setEntryPhotoQueue] = useState<
    Array<{ id: string; file: File; previewUrl: string; baseName: string }>
  >([]);
  const [batchSaveMode, setBatchSaveMode] = useState<'grouped' | 'separate'>('grouped');
  const [queueDragIdx, setQueueDragIdx] = useState<number | null>(null);
  const [queueDragOverIdx, setQueueDragOverIdx] = useState<number | null>(null);
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);
  const [entryTitle, setEntryTitle] = useState('');
  const [entryCaption, setEntryCaption] = useState('');
  const [entryDescription, setEntryDescription] = useState('');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entryLocation, setEntryLocation] = useState('');
  const [entryCategories, setEntryCategories] = useState('');
  const [entryPeople, setEntryPeople] = useState('');
  const [entryAudioUrl, setEntryAudioUrl] = useState<string | null>(null);
  const [entryVideoUrl, setEntryVideoUrl] = useState<string | null>(null);
  const [entryExtraPhotos, setEntryExtraPhotos] = useState<MediaAttachmentItem[]>([]);
  const [uploadingExtraPhotos, setUploadingExtraPhotos] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [uploadingEntry, setUploadingEntry] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const extraPhotosInputRef = useRef<HTMLInputElement | null>(null);
  const queueUrlsRef = useRef<Set<string>>(new Set());

  // Entry drag-and-drop & mobile arrow reordering
  const [reorderMode, setReorderMode] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [dragEntryId, setDragEntryId] = useState<string | null>(null);
  const [dragOverEntryId, setDragOverEntryId] = useState<string | null>(null);
  const reorderSeqRef = useRef(0);

  const [editingEntry, setEditingEntry] = useState<MemoryWallEntryRecord | null>(null);
  const [savingEntryEdit, setSavingEntryEdit] = useState(false);

  // Design & Background state
  const [designDraft, setDesignDraft] = useState<Partial<MemoryWallRecord>>({});
  const [savingDesign, setSavingDesign] = useState(false);
  const [uploadingBg, setUploadingBg] = useState<'desktop' | 'mobile' | null>(null);
  const desktopBgRef = useRef<HTMLInputElement | null>(null);
  const mobileBgRef = useRef<HTMLInputElement | null>(null);

  // Sharing & Collaborators state
  const [invitations, setInvitations] = useState<FamilyInvitationRecord[]>([]);
  const [members, setMembers] = useState<MemoryWallMemberRecord[]>([]);
  const [invitedName, setInvitedName] = useState('');
  const [invitedEmail, setInvitedEmail] = useState('');
  const [invitedRole, setInvitedRole] = useState<'viewer' | 'editor'>('viewer');
  const [expiresInDays, setExpiresInDays] = useState<number>(30);
  const [maxUsesOption, setMaxUsesOption] = useState<string>('10');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [latestInviteUrl, setLatestInviteUrl] = useState<string | null>(null);
  const [latestInviteQr, setLatestInviteQr] = useState<string | null>(null);
  const [sessionInviteUrls, setSessionInviteUrls] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [transferTarget, setTransferTarget] = useState('');
  const [transferring, setTransferring] = useState(false);

  // Settings state
  const [wallTitle, setWallTitle] = useState('');
  const [wallDescription, setWallDescription] = useState('');
  const [wallLayout, setWallLayout] = useState<MemoryWallLayout>('masonry');
  const [wallAccessMode, setWallAccessMode] = useState<AccessMode>('invite');
  const [contributionSettings, setContributionSettings] = useState<ContributionSettings>({
    publishPolicy: 'editors',
    requireViewerApproval: true,
    commentsEnabled: true,
    reactionsEnabled: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection, wallId]);

  const loadWall = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMemoryWallDetail(wallId);
      setDetail(res);
      setWallTitle(res.wall.title);
      setWallDescription(res.wall.description || '');
      setWallLayout(res.wall.layout_style);
      setWallAccessMode(res.wall.access_mode);
      setContributionSettings({
        publishPolicy: res.wall.contribution_settings?.publishPolicy || 'editors',
        requireViewerApproval: res.wall.contribution_settings?.requireViewerApproval ?? true,
        commentsEnabled: res.wall.contribution_settings?.commentsEnabled ?? true,
        reactionsEnabled: res.wall.contribution_settings?.reactionsEnabled ?? true,
      });
      setDesignDraft({
        theme_id: res.wall.theme_id,
        layout_style: res.wall.layout_style,
        background_type: res.wall.background_type,
        background_color: res.wall.background_color,
        use_same_background_on_mobile: res.wall.use_same_background_on_mobile,
        background_effects: res.wall.background_effects,
        typography_settings: res.wall.typography_settings,
        tile_settings: res.wall.tile_settings,
        custom_design_settings: res.wall.custom_design_settings,
        scrapbook_settings: res.wall.scrapbook_settings || {
          paperStyle: 'warm-ivory',
          showStickers: true,
          showDatesOnPolaroid: true,
          columns: 3,
          handwritingFont: 'caveat',
        },
      });

      if (res.resource_role === 'owner') {
        const [invRes, memRes] = await Promise.all([
          fetchFamilyInvitations(undefined, wallId).catch(() => ({ invitations: [] })),
          fetchMemoryWallMembers(wallId).catch(() => ({ members: [] })),
        ]);
        setInvitations(invRes.invitations || []);
        setMembers(memRes.members || []);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [wallId]);

  useEffect(() => {
    void loadWall();
  }, [loadWall]);

  const wall = detail?.wall;
  const isOwner = detail?.resource_role === 'owner';
  const canEdit = Boolean(detail?.can_edit_content);
  const canCustomize = Boolean(detail?.can_customize_theme);

  useEffect(() => {
    const urls = queueUrlsRef.current;
    return () => {
      for (const u of urls) URL.revokeObjectURL(u);
      urls.clear();
    };
  }, []);

  const handleSelectEntryPhotos = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const valid: Array<{ id: string; file: File; previewUrl: string; baseName: string }> = [];
    for (const file of Array.from(files)) {
      if (file.size > 20 * 1024 * 1024) {
        notify(`"${file.name}" exceeds 20 MB and was skipped.`, 'error');
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      queueUrlsRef.current.add(previewUrl);
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl,
        baseName: file.name.replace(/\.[^.]+$/, ''),
      });
    }
    if (valid.length === 0) return;
    setEntryPhotoQueue((prev) => {
      const combined = [...prev, ...valid];
      if (combined.length > 15) {
        notify('Up to 15 photos can be queued per batch.', 'info');
        for (const extra of combined.slice(15)) {
          URL.revokeObjectURL(extra.previewUrl);
          queueUrlsRef.current.delete(extra.previewUrl);
        }
        return combined.slice(0, 15);
      }
      return combined;
    });
    if (!entryTitle.trim() && valid[0]?.baseName) {
      setEntryTitle(valid[0].baseName);
    }
  };

  const removeQueuedEntryPhoto = (id: string) => {
    setEntryPhotoQueue((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        queueUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const moveQueuedEntryPhoto = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    setEntryPhotoQueue((prev) => {
      if (fromIdx >= prev.length || toIdx >= prev.length) return prev;
      const next = prev.slice();
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleExtraPhotosSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingExtraPhotos(true);
    try {
      const added: MediaAttachmentItem[] = [];
      for (const file of Array.from(files).slice(0, 8)) {
        if (file.size > 20 * 1024 * 1024) {
          notify(`"${file.name}" exceeds 20 MB and was skipped.`, 'error');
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
          image_width: asset.image_width ?? null,
          image_height: asset.image_height ?? null,
          variants: asset.variants ?? null,
          title: asset.title,
        });
      }
      if (added.length > 0) {
        setEntryExtraPhotos((prev) => [...prev, ...added]);
        notify(`Attached ${added.length} additional photo${added.length > 1 ? 's' : ''}.`, 'success');
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploadingExtraPhotos(false);
    }
  };

  const persistEntryOrder = async (nextEntries: MemoryWallEntryRecord[]) => {
    if (!detail) return;
    const previousEntries = detail.entries;
    const seq = ++reorderSeqRef.current;
    setDetail((prev) => (prev ? { ...prev, entries: nextEntries } : prev));
    setSavingOrder(true);
    try {
      const res = await reorderMemoryWallEntries(
        wallId,
        nextEntries.map((e) => e.id)
      );
      if (seq === reorderSeqRef.current) {
        setDetail((prev) => (prev ? { ...prev, entries: res.entries } : prev));
        notify(viewerCopy.orderSaved, 'success');
        await onWorkspaceChanged();
      }
    } catch (err) {
      if (seq === reorderSeqRef.current) {
        setDetail((prev) => (prev ? { ...prev, entries: previousEntries } : prev));
        notify((err as Error).message, 'error');
      }
    } finally {
      if (seq === reorderSeqRef.current) {
        setSavingOrder(false);
      }
    }
  };

  const moveEntryById = (fromId: string, toId: string) => {
    if (!detail || fromId === toId) return;
    const list = detail.entries.slice();
    const fromIdx = list.findIndex((e) => e.id === fromId);
    const toIdx = list.findIndex((e) => e.id === toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    void persistEntryOrder(list);
  };

  const moveEntryByOffset = (entryId: string, delta: number) => {
    if (!detail) return;
    const list = detail.entries.slice();
    const fromIdx = list.findIndex((e) => e.id === entryId);
    const toIdx = fromIdx + delta;
    if (fromIdx < 0 || toIdx < 0 || toIdx >= list.length) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    void persistEntryOrder(list);
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      entryPhotoQueue.length === 0 &&
      entryExtraPhotos.length === 0 &&
      !entryTitle.trim() &&
      !entryCaption.trim() &&
      !entryDescription.trim() &&
      !entryAudioUrl &&
      !entryVideoUrl
    ) {
      notify('Please select media or enter a memory story.', 'error');
      return;
    }

    const categoriesList = entryCategories
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const peopleList = entryPeople
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setUploadingEntry(true);
    setUploadPercent(5);
    setUploadStatusText(null);
    let savedInBatch = 0;
    const totalQueued = entryPhotoQueue.length;
    const isSeparateBatch = totalQueued > 1 && batchSaveMode === 'separate';

    try {
      if (isSeparateBatch) {
        const snapshot = entryPhotoQueue.slice();
        for (let idx = 0; idx < snapshot.length; idx++) {
          const item = snapshot[idx];
          setUploadStatusText(
            captureCopy.uploadingItemProgress
              .replace('{current}', String(idx + 1))
              .replace('{total}', String(snapshot.length))
          );
          const itemTitle = entryTitle.trim()
            ? `${entryTitle.trim()} (${idx + 1}/${snapshot.length})`
            : item.baseName || `Memory ${idx + 1}`;
          await uploadMemoryWallEntry(
            wallId,
            item.file,
            {
              title: itemTitle,
              caption: entryCaption.trim(),
              description: entryDescription.trim(),
              entry_date: entryDate || null,
              location: entryLocation.trim(),
              categories: categoriesList,
              people_tags: peopleList,
              media_items: idx === 0 ? entryExtraPhotos : [],
              audio_url: idx === 0 ? entryAudioUrl : null,
              video_url: idx === 0 ? entryVideoUrl : null,
            },
            (pct) => {
              const overall = Math.round(((idx + pct / 100) / snapshot.length) * 100);
              setUploadPercent(Math.max(5, Math.min(99, overall)));
            }
          );
          savedInBatch++;
          removeQueuedEntryPhoto(item.id);
        }
      } else {
        const primaryItem = entryPhotoQueue[0] || null;
        const extraQueued = entryPhotoQueue.slice(1);
        const totalSteps = Math.max(1, entryPhotoQueue.length);
        const uploadedQueuedExtras: MediaAttachmentItem[] = [];

        for (let i = 0; i < extraQueued.length; i++) {
          const item = extraQueued[i];
          setUploadStatusText(
            captureCopy.uploadingItemProgress
              .replace('{current}', String(i + 2))
              .replace('{total}', String(totalSteps))
          );
          const res = await uploadMediaAsset(
            item.file,
            {
              resourceType: 'memory_wall',
              resourceId: wallId,
              expectedKind: 'image',
              title: item.baseName || `Photo ${i + 2}`,
            },
            (pct) => {
              const overall = Math.round((((i + 1) + pct / 100) / totalSteps) * 100);
              setUploadPercent(Math.max(10, Math.min(99, overall)));
            }
          );
          const asset = res.asset as MediaAssetRecord & { storage_path?: string };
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
          setUploadStatusText(
            captureCopy.uploadingItemProgress
              .replace('{current}', '1')
              .replace('{total}', String(totalSteps))
          );
        }

        await uploadMemoryWallEntry(
          wallId,
          primaryItem ? primaryItem.file : null,
          {
            title: entryTitle.trim(),
            caption: entryCaption.trim(),
            description: entryDescription.trim(),
            entry_date: entryDate || null,
            location: entryLocation.trim(),
            categories: categoriesList,
            people_tags: peopleList,
            media_items: [...uploadedQueuedExtras, ...entryExtraPhotos],
            audio_url: entryAudioUrl,
            video_url: entryVideoUrl,
          },
          (pct) => {
            const overall =
              extraQueued.length > 0
                ? Math.round(((extraQueued.length + pct / 100) / totalSteps) * 100)
                : pct;
            setUploadPercent(overall);
          }
        );

        for (const q of entryPhotoQueue) {
          URL.revokeObjectURL(q.previewUrl);
          queueUrlsRef.current.delete(q.previewUrl);
        }
        setEntryPhotoQueue([]);
      }

      setBatchSaveMode('grouped');
      setEntryExtraPhotos([]);
      setEntryTitle('');
      setEntryCaption('');
      setEntryDescription('');
      setEntryLocation('');
      setEntryCategories('');
      setEntryPeople('');
      setEntryAudioUrl(null);
      setEntryVideoUrl(null);
      setShowVoice(false);
      setShowVideo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (extraPhotosInputRef.current) extraPhotosInputRef.current.value = '';
      notify(isSeparateBatch ? `${savedInBatch} memories added to the wall.` : 'Memory added to the wall.', 'success');
      await Promise.all([loadWall(), onWorkspaceChanged()]);
    } catch (err) {
      if (isSeparateBatch && savedInBatch > 0) {
        notify(
          captureCopy.partialBatchError
            .replace('{saved}', String(savedInBatch))
            .replace('{remaining}', String(Math.max(0, totalQueued - savedInBatch))),
          'error'
        );
        await Promise.all([loadWall(), onWorkspaceChanged()]);
      } else {
        notify((err as Error).message, 'error');
      }
    } finally {
      setUploadingEntry(false);
      setUploadPercent(0);
      setUploadStatusText(null);
    }
  };

  const handleSaveEntryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setSavingEntryEdit(true);
    try {
      await updateMemoryWallEntry(wallId, editingEntry.id, {
        title: editingEntry.title,
        caption: editingEntry.caption,
        description: editingEntry.description,
        entry_date: editingEntry.entry_date,
        location: editingEntry.location,
        categories: editingEntry.categories,
        people_tags: editingEntry.people_tags,
      });
      setEditingEntry(null);
      notify('Memory entry updated.', 'success');
      await loadWall();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingEntryEdit(false);
    }
  };

  const handleApprovalDecision = async (
    entryId: string,
    decision: 'approved' | 'rejected'
  ) => {
    try {
      await approveMemoryWallEntry(wallId, entryId, decision);
      notify(decision === 'approved' ? 'Memory approved.' : 'Submission rejected.', 'success');
      await Promise.all([loadWall(), onWorkspaceChanged()]);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteEntry = async (entry: MemoryWallEntryRecord) => {
    const ok = await confirm({
      title: `Delete "${entry.title || 'this memory'}"?`,
      description: 'This permanently removes this entry and its stored photo from the Memory Wall.',
      confirmLabel: 'Delete Memory',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteMemoryWallEntry(wallId, entry.id);
      notify('Memory removed.', 'success');
      await Promise.all([loadWall(), onWorkspaceChanged()]);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleApplyPreset = (themeId: ThemeId) => {
    const presetDefaults = buildDefaultThemeConfig(themeId, wallId);
    setDesignDraft((prev) => ({
      ...prev,
      theme_id: themeId,
      background_type: presetDefaults.background_type,
      background_color: presetDefaults.background_color,
      background_effects: presetDefaults.background_effects,
      typography_settings: presetDefaults.typography_settings,
      tile_settings: presetDefaults.tile_settings,
      custom_design_settings: presetDefaults.custom_design_settings,
    }));
  };

  const handleSaveDesign = async () => {
    setSavingDesign(true);
    try {
      await updateMemoryWall(wallId, designDraft);
      notify('Memory Wall theme and design saved.', 'success');
      await Promise.all([loadWall(), onWorkspaceChanged()]);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingDesign(false);
    }
  };

  const handleBgUpload = async (file: File | undefined, device: 'desktop' | 'mobile') => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      notify('Background image must be 20 MB or smaller.', 'error');
      return;
    }
    setUploadingBg(device);
    try {
      const res = await uploadMemoryWallBackground(wallId, file, device);
      setDesignDraft((prev) => ({
        ...prev,
        background_type: 'image',
        use_same_background_on_mobile: res.memoryWall.use_same_background_on_mobile,
      }));
      notify(`${device === 'desktop' ? 'Desktop' : 'Mobile'} background uploaded.`, 'success');
      await loadWall();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploadingBg(null);
    }
  };

  const handleBgDelete = async (device: 'desktop' | 'mobile') => {
    try {
      await deleteMemoryWallBackground(wallId, device);
      notify(`Removed ${device} custom background.`, 'success');
      await loadWall();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingInvite(true);
    try {
      const maxUses = maxUsesOption === 'unlimited' ? null : Number(maxUsesOption);
      const res = await createFamilyInvitation(
        {
          invited_name: invitedName.trim() || 'Family & Friends',
          invited_email: invitedEmail.trim(),
          expires_in_days: expiresInDays > 0 ? expiresInDays : null,
          max_uses: maxUses,
          resource_type: 'memory_wall',
          invited_role: invitedRole,
        },
        undefined,
        wallId
      );
      const url = `${window.location.origin}/invite/${encodeURIComponent(res.rawToken)}`;
      setLatestInviteUrl(url);
      setLatestInviteQr(null);
      void fetchQrCodeDataUrl(url)
        .then((qr) => setLatestInviteQr(qr.dataUrl))
        .catch(() => {});
      setSessionInviteUrls((prev) => ({ ...prev, [res.invitation.id]: url }));
      setInvitations((prev) => [res.invitation, ...prev]);
      setInvitedName('');
      setInvitedEmail('');
      notify('Memory Wall invitation link created.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleCopyInvite = async (inv: FamilyInvitationRecord) => {
    const existing = sessionInviteUrls[inv.id];
    if (existing) {
      await navigator.clipboard?.writeText(existing);
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId(null), 2000);
      notify('Invitation link copied.', 'success');
      return;
    }
    const ok = await confirm({
      title: `Generate a new link for "${inv.invited_name}"?`,
      description:
        'For security, the original link is only stored as a one-way hash and cannot be re-copied after refreshing. Creating a new link will replace and invalidate the old link sent earlier.',
      confirmLabel: 'Create & Copy New Link',
      destructive: true,
    });
    if (!ok) return;
    try {
      const res = await resendFamilyInvitation(inv.id, undefined, wallId);
      const url = `${window.location.origin}/invite/${encodeURIComponent(res.rawToken)}`;
      setLatestInviteUrl(url);
      setSessionInviteUrls((prev) => ({ ...prev, [inv.id]: url }));
      setInvitations((prev) => prev.map((i) => (i.id === inv.id ? res.invitation : i)));
      await navigator.clipboard?.writeText(url);
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId(null), 2000);
      notify('New invitation link generated and copied (previous link replaced).', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleRevokeInvite = async (inv: FamilyInvitationRecord) => {
    const ok = await confirm({
      title: `Revoke invitation for "${inv.invited_name}"?`,
      description: 'This link will stop working immediately.',
      confirmLabel: 'Revoke Link',
      destructive: true,
    });
    if (!ok) return;
    try {
      await revokeFamilyInvitation(inv.id, undefined, wallId);
      setInvitations((prev) =>
        prev.map((x) => (x.id === inv.id ? { ...x, status: 'revoked' } : x))
      );
      notify('Invitation revoked.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleMemberRole = async (member: MemoryWallMemberRecord, nextRole: 'viewer' | 'editor') => {
    try {
      await updateMemoryWallMemberPermissions(wallId, member.id, {
        resource_role: nextRole,
        can_upload_photos: nextRole === 'editor',
        can_customize_theme: nextRole === 'viewer' ? false : member.can_customize_theme,
      });
      setMembers((prev) =>
        prev.map((m) =>
          m.id === member.id
            ? {
                ...m,
                resource_role: nextRole,
                can_upload_photos: nextRole === 'editor',
                can_customize_theme: nextRole === 'viewer' ? false : m.can_customize_theme,
              }
            : m
        )
      );
      notify(`Updated collaborator role to ${nextRole}.`, 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleMemberThemeToggle = async (member: MemoryWallMemberRecord, nextVal: boolean) => {
    try {
      await updateMemoryWallMemberPermissions(wallId, member.id, {
        can_customize_theme: nextVal,
      });
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, can_customize_theme: nextVal } : m))
      );
      notify('Collaborator permissions updated.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleRevokeMember = async (member: MemoryWallMemberRecord) => {
    try {
      await revokeMemoryWallMember(wallId, member.id);
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, access_status: 'revoked' } : m))
      );
      notify('Collaborator access revoked.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleRemoveMember = async (member: MemoryWallMemberRecord) => {
    try {
      await removeMemoryWallMember(wallId, member.id);
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      notify('Collaborator removed.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleTransferOwnership = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget.trim()) {
      notify('Enter the recipient user email or user ID.', 'error');
      return;
    }
    const ok = await confirm({
      title: `Transfer ownership of "${wall?.title}"?`,
      description: `Ownership will move to ${transferTarget.trim()}. You will remain an Editor on this Memory Wall.`,
      confirmLabel: 'Transfer Ownership',
      destructive: true,
    });
    if (!ok) return;

    setTransferring(true);
    try {
      await transferMemoryWallOwnership(wallId, transferTarget.trim());
      setTransferTarget('');
      notify('Ownership transferred successfully.', 'success');
      await Promise.all([loadWall(), onWorkspaceChanged()]);
      setSection('entries');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setTransferring(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallTitle.trim()) {
      notify('Memory Wall title cannot be empty.', 'error');
      return;
    }
    setSavingSettings(true);
    try {
      await updateMemoryWall(wallId, {
        title: wallTitle.trim(),
        description: wallDescription.trim(),
        layout_style: wallLayout,
        access_mode: wallAccessMode,
        contribution_settings: contributionSettings,
      });
      notify('Memory Wall settings saved.', 'success');
      await Promise.all([loadWall(), onWorkspaceChanged()]);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!wall) return;
    try {
      await updateMemoryWall(wallId, { is_archived: !wall.is_archived });
      notify(wall.is_archived ? 'Memory Wall restored.' : 'Memory Wall archived.', 'success');
      await Promise.all([loadWall(), onWorkspaceChanged()]);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteWall = async () => {
    if (!wall) return;
    const ok = await confirm({
      title: `Delete "${wall.title}" permanently?`,
      description: 'All photographs, captions, invitations, and settings for this Memory Wall will be permanently erased.',
      confirmLabel: 'Delete Forever',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteMemoryWall(wallId);
      notify(`Deleted "${wall.title}".`, 'success');
      await onDeleted();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="app-card p-10 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
        Loading Memory Wall Studio...
      </div>
    );
  }

  if (error || !detail || !wall) {
    return (
      <div className="app-card p-10 text-center space-y-4">
        <p className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
          Unable to Open Memory Wall
        </p>
        <p className="text-sm" style={{ color: 'var(--app-muted)' }}>
          {error || 'You may not have access to this Memory Wall.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="app-btn-secondary min-h-[40px] px-4 py-2 text-xs font-medium inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to My Memory Walls</span>
        </button>
      </div>
    );
  }

  const previewTheme = mergeThemeConfig(
    {
      ...wall,
      ...designDraft,
      theme_id: (designDraft.theme_id || wall.theme_id) as ThemeId,
      calendar_id: wall.id,
    },
    wall.id
  );

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div
        className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-80"
            style={{ color: 'var(--app-primary)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Memory Walls</span>
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
              {wall.title}
            </h1>
            <span
              className="text-xs font-medium px-2.5 py-0.5 rounded-md border capitalize"
              style={{
                borderColor: 'var(--app-border)',
                backgroundColor: 'var(--app-primary-soft)',
                color: 'var(--app-primary)',
              }}
            >
              {detail.resource_role || 'viewer'}
            </span>
            {wall.is_archived && (
              <span
                className="text-xs font-medium px-2.5 py-0.5 rounded-md border"
                style={{ borderColor: 'var(--app-warning)', color: 'var(--app-warning)' }}
              >
                Archived
              </span>
            )}
          </div>
          {wall.description && (
            <p className="text-sm max-w-2xl" style={{ color: 'var(--app-muted)' }}>
              {wall.description}
            </p>
          )}
        </div>

        <div className="app-btn-row w-full md:w-auto self-start md:self-auto">
          {(isOwner || canEdit) && (
            <button
              type="button"
              onClick={() => setSocialShareOpen(true)}
              className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
              <span>{st('share.buttonExperience')}</span>
            </button>
          )}
          {detail.entries.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setSlideshowOpen(true)}
                className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                <span>Slideshow</span>
              </button>
              <button
                type="button"
                onClick={() => setPdfOpen(true)}
                className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                <span>Export PDF Book</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onOpenViewer(wall.id)}
            className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium inline-flex items-center gap-2"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open Viewer</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div
        className="app-scroll-row md:flex-wrap gap-1.5 p-1.5 rounded-2xl border w-full md:w-fit"
        style={{ backgroundColor: 'var(--app-surface-tint)', borderColor: 'var(--app-border)' }}
      >
        <button
          type="button"
          onClick={() => setSection('entries')}
          className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 text-xs font-medium rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0"
          style={
            section === 'entries'
              ? { backgroundColor: 'var(--app-surface)', color: 'var(--app-text)' }
              : { color: 'var(--app-muted)' }
          }
        >
          <Images className="w-3.5 h-3.5" />
          <span>Memories ({detail.entries.length})</span>
        </button>

        {canCustomize && (
          <button
            type="button"
            onClick={() => setSection('design')}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 text-xs font-medium rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0"
            style={
              section === 'design'
                ? { backgroundColor: 'var(--app-surface)', color: 'var(--app-text)' }
                : { color: 'var(--app-muted)' }
            }
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Design &amp; Backgrounds</span>
          </button>
        )}

        {isOwner && (
          <>
            <button
              type="button"
              onClick={() => setSection('sharing')}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 text-xs font-medium rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0"
              style={
                section === 'sharing'
                  ? { backgroundColor: 'var(--app-surface)', color: 'var(--app-text)' }
                  : { color: 'var(--app-muted)' }
              }
            >
              <Users className="w-3.5 h-3.5" />
              <span>Sharing &amp; Collaborators</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('settings')}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 text-xs font-medium rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0"
              style={
                section === 'settings'
                  ? { backgroundColor: 'var(--app-surface)', color: 'var(--app-text)' }
                  : { color: 'var(--app-muted)' }
              }
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
          </>
        )}
      </div>

      {/* SECTION 1: MEMORIES & ENTRIES */}
      {section === 'entries' && (
        <div className="space-y-6">
          {canEdit && (
            <form onSubmit={handleAddEntry} className="app-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                  Add a Memory
                </h2>
                <div className="app-btn-row">
                  <button
                    type="button"
                    onClick={() => setAiOpen(true)}
                    className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    <span>AI Writing Help</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVoice((v) => !v)}
                    className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Mic className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    <span>Voice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVideo((v) => !v)}
                    className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Film className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    <span>Video</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Memory Title
                  </label>
                  <input
                    type="text"
                    value={entryTitle}
                    onChange={(e) => setEntryTitle(e.target.value)}
                    placeholder="e.g. First Snowfall Together"
                    className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Memory Date
                  </label>
                  <input
                    type="date"
                    value={toDateInputValue(entryDate)}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="studio-entry-photo"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--app-text)' }}
                  >
                    Photographs (multi-select, up to 20 MB each)
                  </label>
                  <input
                    id="studio-entry-photo"
                    name="photo"
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.gif,.bmp,.tif,.tiff"
                    onChange={(e) => {
                      handleSelectEntryPhotos(e.target.files);
                      e.target.value = '';
                    }}
                    className="app-input w-full max-w-full min-w-0 overflow-hidden min-h-[44px] sm:min-h-[42px] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Caption
                  </label>
                  <input
                    type="text"
                    value={entryCaption}
                    onChange={(e) => setEntryCaption(e.target.value)}
                    placeholder="Short Polaroid caption"
                    className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-base sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Story / Description
                  </label>
                  <input
                    type="text"
                    value={entryDescription}
                    onChange={(e) => setEntryDescription(e.target.value)}
                    placeholder="Full memory note or message for family"
                    className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Location (Optional)
                  </label>
                  <input
                    type="text"
                    value={entryLocation}
                    onChange={(e) => setEntryLocation(e.target.value)}
                    placeholder="e.g. Lake Tahoe"
                    className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Categories (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={entryCategories}
                    onChange={(e) => setEntryCategories(e.target.value)}
                    placeholder="Holiday, Family Trip"
                    className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-base sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    People Tagged (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={entryPeople}
                    onChange={(e) => setEntryPeople(e.target.value)}
                    placeholder="Mom, Dad, Baby Clara"
                    className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-base sm:text-sm"
                  />
                </div>
              </div>

              {entryPhotoQueue.length > 0 && (
                <div
                  data-testid="studio-photo-queue"
                  className="rounded-2xl border p-3.5 space-y-3"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--app-text)' }}>
                      {captureCopy.photosQueuedCount.replace('{n}', String(entryPhotoQueue.length))}
                    </span>
                    {entryPhotoQueue.length > 1 && (
                      <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        {captureCopy.reorderHint}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                    {entryPhotoQueue.map((item, idx) => {
                      const isDragging = queueDragIdx === idx;
                      const isDropTarget = queueDragOverIdx === idx && queueDragIdx !== null && queueDragIdx !== idx;
                      return (
                        <div
                          key={item.id}
                          data-testid={`studio-queue-item-${idx}`}
                          draggable={!uploadingEntry && entryPhotoQueue.length > 1}
                          onDragStart={(e) => {
                            setQueueDragIdx(idx);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', String(idx));
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (queueDragOverIdx !== idx) setQueueDragOverIdx(idx);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const src = queueDragIdx ?? Number(e.dataTransfer.getData('text/plain'));
                            if (!Number.isNaN(src) && src !== idx) moveQueuedEntryPhoto(src, idx);
                            setQueueDragIdx(null);
                            setQueueDragOverIdx(null);
                          }}
                          onDragEnd={() => {
                            setQueueDragIdx(null);
                            setQueueDragOverIdx(null);
                          }}
                          className={`rounded-xl border overflow-hidden flex flex-col ${
                            isDragging ? 'opacity-60' : ''
                          } ${isDropTarget ? 'ring-2' : ''}`}
                          style={{
                            borderColor: isDropTarget ? 'var(--app-primary)' : 'var(--app-border)',
                            backgroundColor: 'var(--app-surface)',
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
                              style={{ backgroundColor: idx === 0 ? 'var(--app-primary)' : 'rgba(20,20,20,0.72)' }}
                            >
                              {idx === 0 && batchSaveMode === 'grouped' ? `#1 · ${captureCopy.coverBadge}` : `#${idx + 1}`}
                            </span>
                            {entryPhotoQueue.length > 1 && (
                              <span
                                aria-hidden="true"
                                className="hidden sm:flex absolute top-1 right-1 w-6 h-6 rounded-md bg-black/55 text-white items-center justify-center cursor-grab"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                          <div className="p-1.5 flex items-center justify-between gap-1">
                            {entryPhotoQueue.length > 1 ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={uploadingEntry || idx === 0}
                                  data-testid={`studio-move-earlier-${idx}`}
                                  aria-label={captureCopy.moveEarlier}
                                  onClick={() => moveQueuedEntryPhoto(idx, idx - 1)}
                                  className="min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                                  style={{ borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
                                >
                                  <ArrowLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={uploadingEntry || idx === entryPhotoQueue.length - 1}
                                  data-testid={`studio-move-later-${idx}`}
                                  aria-label={captureCopy.moveLater}
                                  onClick={() => moveQueuedEntryPhoto(idx, idx + 1)}
                                  className="min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                                  style={{ borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
                                >
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] truncate px-1" style={{ color: 'var(--app-muted)' }}>
                                {item.baseName}
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={uploadingEntry}
                              data-testid={`studio-remove-${idx}`}
                              aria-label={captureCopy.removeFile}
                              onClick={() => removeQueuedEntryPhoto(item.id)}
                              className="min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] rounded-lg border flex items-center justify-center hover:bg-rose-50 hover:text-rose-700 shrink-0"
                              style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {entryPhotoQueue.length > 1 && (
                    <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--app-border)' }}>
                      <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                        {captureCopy.batchModeLabel}
                      </p>
                      <div role="radiogroup" aria-label={captureCopy.batchModeLabel} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={batchSaveMode === 'grouped'}
                          data-testid="studio-batch-mode-grouped"
                          onClick={() => setBatchSaveMode('grouped')}
                          className="min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-start gap-2.5"
                          style={{
                            borderColor: batchSaveMode === 'grouped' ? 'var(--app-primary)' : 'var(--app-border)',
                            backgroundColor: batchSaveMode === 'grouped' ? 'var(--app-surface-tint)' : 'var(--app-surface)',
                          }}
                        >
                          <Layers className="w-4 h-4 mt-0.5 shrink-0" style={{ color: batchSaveMode === 'grouped' ? 'var(--app-primary)' : 'var(--app-muted)' }} />
                          <span>
                            <span className="block text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                              {captureCopy.batchModeGrouped}
                            </span>
                            <span className="block text-[11px]" style={{ color: 'var(--app-muted)' }}>
                              {captureCopy.batchModeGroupedHint.replace('{n}', String(entryPhotoQueue.length))}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={batchSaveMode === 'separate'}
                          data-testid="studio-batch-mode-separate"
                          onClick={() => setBatchSaveMode('separate')}
                          className="min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-start gap-2.5"
                          style={{
                            borderColor: batchSaveMode === 'separate' ? 'var(--app-primary)' : 'var(--app-border)',
                            backgroundColor: batchSaveMode === 'separate' ? 'var(--app-surface-tint)' : 'var(--app-surface)',
                          }}
                        >
                          <LayoutGrid className="w-4 h-4 mt-0.5 shrink-0" style={{ color: batchSaveMode === 'separate' ? 'var(--app-primary)' : 'var(--app-muted)' }} />
                          <span>
                            <span className="block text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                              {captureCopy.batchModeSeparate}
                            </span>
                            <span className="block text-[11px]" style={{ color: 'var(--app-muted)' }}>
                              {captureCopy.batchModeSeparateHint.replace('{n}', String(entryPhotoQueue.length))}
                            </span>
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                    Additional Photographs ({entryExtraPhotos.length})
                  </span>
                  <div>
                    <input
                      ref={extraPhotosInputRef}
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
                      disabled={uploadingExtraPhotos}
                      onClick={() => extraPhotosInputRef.current?.click()}
                      className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <ImagePlus className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                      <span>{uploadingExtraPhotos ? 'Uploading...' : 'Add Extra Photos'}</span>
                    </button>
                  </div>
                </div>
                {entryExtraPhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {entryExtraPhotos.map((item) => (
                      <div
                        key={item.id}
                        className="relative w-16 h-16 rounded-lg overflow-hidden border"
                        style={{ borderColor: 'var(--app-border)' }}
                      >
                        <img
                          src={item.thumbnail_url || item.signed_url || ''}
                          alt={item.title || 'Attached photo'}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setEntryExtraPhotos((prev) => prev.filter((p) => p.id !== item.id))}
                          aria-label="Remove attached photo"
                          className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(entryAudioUrl || entryVideoUrl || showVoice || showVideo) && (
                <div className="space-y-3">
                  {entryAudioUrl && (
                    <div className="flex items-center gap-3">
                      <audio controls src={entryAudioUrl} className="flex-1 h-9" />
                      <button
                        type="button"
                        onClick={() => setEntryAudioUrl(null)}
                        className="text-xs text-rose-600"
                      >
                        Remove Voice
                      </button>
                    </div>
                  )}
                  {entryVideoUrl && (
                    <div className="space-y-1">
                      <video controls playsInline src={entryVideoUrl} className="w-full max-h-48 rounded-lg bg-black" />
                      <button
                        type="button"
                        onClick={() => setEntryVideoUrl(null)}
                        className="text-xs text-rose-600"
                      >
                        Remove Video
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {showVoice && (
                      <VoiceRecorderCard
                        resourceType="memory_wall"
                        resourceId={wallId}
                        onUploaded={(asset) => {
                          setEntryAudioUrl(asset.signed_url || null);
                          setShowVoice(false);
                        }}
                      />
                    )}
                    {showVideo && (
                      <VideoMemoryCard
                        resourceType="memory_wall"
                        resourceId={wallId}
                        onUploaded={(asset) => {
                          setEntryVideoUrl(asset.signed_url || null);
                          setShowVideo(false);
                        }}
                      />
                    )}
                  </div>
                </div>
              )}

              {uploadingEntry && (
                <div className="space-y-1">
                  <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--app-border)' }}>
                    <div
                      className="h-full transition-all"
                      style={{ width: `${uploadPercent}%`, backgroundColor: 'var(--app-primary)' }}
                    />
                  </div>
                  <p className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                    {uploadStatusText || `Uploading memory (${uploadPercent}%)...`}
                  </p>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={uploadingEntry}
                  className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-5 py-2 text-xs font-medium flex items-center gap-2 disabled:opacity-60"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>
                    {uploadingEntry
                      ? captureCopy.saving
                      : entryPhotoQueue.length > 1 && batchSaveMode === 'separate'
                      ? `Add ${entryPhotoQueue.length} Memories`
                      : 'Add to Memory Wall'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* Pending Approvals Queue */}
          {(isOwner || canEdit) &&
            detail.entries.some((e) => e.approval_status === 'pending') && (
              <div className="app-card p-5 space-y-3" style={{ borderColor: 'var(--app-primary)' }}>
                <h3 className="font-serif-display text-xl" style={{ color: 'var(--app-text)' }}>
                  Pending Family Contributions
                </h3>
                <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
                  {detail.entries
                    .filter((e) => e.approval_status === 'pending')
                    .map((pending) => (
                      <div
                        key={pending.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                            {pending.title || 'Untitled Submission'}
                          </p>
                          <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                            Submitted by {pending.author_name || 'Family Member'} · {pending.entry_date}
                          </p>
                        </div>
                        <div className="app-btn-row">
                          <button
                            type="button"
                            onClick={() => void handleApprovalDecision(pending.id, 'approved')}
                            className="app-btn-primary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleApprovalDecision(pending.id, 'rejected')}
                            className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

          {/* Edit Modal / Inline Form */}
          {editingEntry && (
            <form
              onSubmit={handleSaveEntryEdit}
              className="app-card p-5 sm:p-6 space-y-4"
              style={{ borderColor: 'var(--app-primary)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                  Edit Memory
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="min-h-[44px] sm:min-h-0 px-2 sm:px-0 text-xs font-medium"
                  style={{ color: 'var(--app-muted)' }}
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={editingEntry.title}
                  onChange={(e) => setEditingEntry({ ...editingEntry, title: e.target.value })}
                  placeholder="Title"
                  className="app-input min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm"
                />
                <input
                  type="text"
                  value={editingEntry.caption}
                  onChange={(e) => setEditingEntry({ ...editingEntry, caption: e.target.value })}
                  placeholder="Caption"
                  className="app-input min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm"
                />
                <input
                  type="date"
                  value={toDateInputValue(editingEntry.entry_date)}
                  onChange={(e) => setEditingEntry({ ...editingEntry, entry_date: e.target.value })}
                  className="app-input min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm"
                />
              </div>
              <textarea
                rows={2}
                value={editingEntry.description}
                onChange={(e) => setEditingEntry({ ...editingEntry, description: e.target.value })}
                placeholder="Description"
                className="app-input w-full px-3 py-2 text-base sm:text-sm"
              />
              <div className="app-btn-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-4 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEntryEdit}
                  className="app-btn-primary min-h-[44px] sm:min-h-[38px] px-4 py-1.5 text-xs font-medium"
                >
                  {savingEntryEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}

          {/* Entries List & Drag-and-Drop Reorder Toolbar */}
          {detail.entries.length === 0 ? (
            <div className="app-card p-12 text-center space-y-2">
              <Images className="w-8 h-8 mx-auto" style={{ color: 'var(--app-primary)' }} />
              <p className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                No memories added yet
              </p>
              <p className="text-sm" style={{ color: 'var(--app-muted)' }}>
                {canEdit
                  ? 'Upload your first photograph and story above to begin filling this Memory Wall.'
                  : 'Memories added by the owner or editors will appear here.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {canEdit && detail.entries.length > 1 && (
                <div
                  className="app-card px-4 py-3 flex flex-wrap items-center justify-between gap-2.5"
                  style={{ borderColor: reorderMode ? 'var(--app-primary)' : 'var(--app-border)' }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                      {viewerCopy.sortCustom} · {detail.entries.length} memories
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      {savingOrder ? viewerCopy.savingOrder : viewerCopy.dragToReorderHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="studio-reorder-toggle"
                    onClick={() => setReorderMode((v) => !v)}
                    className={`${reorderMode ? 'app-btn-primary' : 'app-btn-secondary'} min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 shrink-0`}
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    <span>{reorderMode ? viewerCopy.doneArranging : viewerCopy.arrangeOrder}</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {detail.entries.map((entry, idx) => {
                  const isDragging = dragEntryId === entry.id;
                  const isDropTarget = dragOverEntryId === entry.id && dragEntryId !== null && dragEntryId !== entry.id;
                  const allowDrag = canEdit && detail.entries.length > 1;
                  return (
                    <div
                      key={entry.id}
                      data-testid={`studio-entry-card-${entry.id}`}
                      draggable={allowDrag}
                      onDragStart={(e) => {
                        if (!allowDrag) return;
                        setDragEntryId(entry.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', entry.id);
                      }}
                      onDragOver={(e) => {
                        if (!allowDrag) return;
                        e.preventDefault();
                        if (dragOverEntryId !== entry.id) setDragOverEntryId(entry.id);
                      }}
                      onDrop={(e) => {
                        if (!allowDrag) return;
                        e.preventDefault();
                        const srcId = dragEntryId || e.dataTransfer.getData('text/plain');
                        if (srcId && srcId !== entry.id) {
                          moveEntryById(srcId, entry.id);
                        }
                        setDragEntryId(null);
                        setDragOverEntryId(null);
                      }}
                      onDragEnd={() => {
                        setDragEntryId(null);
                        setDragOverEntryId(null);
                      }}
                      className={`app-card overflow-hidden flex flex-col justify-between transition-all ${
                        isDragging ? 'opacity-60 scale-[0.98]' : ''
                      } ${isDropTarget ? 'ring-2' : ''}`}
                      style={{
                        borderColor: isDropTarget ? 'var(--app-primary)' : undefined,
                      }}
                    >
                      <div>
                        {(entry.thumbnail_url || entry.photo_url) && (
                          <div
                            className="relative aspect-[4/3] border-b overflow-hidden"
                            style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                          >
                            <img
                              src={entry.thumbnail_url || entry.photo_url || ''}
                              alt={entry.title || entry.caption || 'Memory'}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                            {allowDrag && (reorderMode || (entry.sort_order ?? 0) > 0) && (
                              <span
                                className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/65 text-white text-[11px] font-medium tabular-nums inline-flex items-center gap-1"
                              >
                                <GripVertical className="w-3 h-3" />
                                #{idx + 1}
                              </span>
                            )}
                            {(entry.media_items?.filter((m) => m.media_kind === 'image').length || 0) > 0 && (
                              <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/65 text-white text-[11px] font-medium tabular-nums">
                                +{entry.media_items?.filter((m) => m.media_kind === 'image').length} more
                              </span>
                            )}
                          </div>
                        )}
                        <div className="p-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-serif-display text-xl truncate" style={{ color: 'var(--app-text)' }}>
                              {entry.title || 'Untitled Memory'}
                            </p>
                            <span className="text-[11px] tabular-nums shrink-0" style={{ color: 'var(--app-muted)' }}>
                              {entry.entry_date}
                            </span>
                          </div>
                          {entry.caption && (
                            <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                              {entry.caption}
                            </p>
                          )}
                          {entry.description && (
                            <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                              {entry.description}
                            </p>
                          )}
                        </div>
                      </div>
                      {canEdit && (
                        <div
                          className="px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-2"
                          style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                        >
                          {reorderMode && detail.entries.length > 1 ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                data-testid={`studio-move-up-${idx}`}
                                aria-label={viewerCopy.moveUp}
                                onClick={() => moveEntryByOffset(entry.id, -1)}
                                className="app-btn-secondary min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] px-2 flex items-center justify-center disabled:opacity-35"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === detail.entries.length - 1}
                                data-testid={`studio-move-down-${idx}`}
                                aria-label={viewerCopy.moveDown}
                                onClick={() => moveEntryByOffset(entry.id, 1)}
                                className="app-btn-secondary min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] px-2 flex items-center justify-center disabled:opacity-35"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                              #{idx + 1}
                            </span>
                          )}
                          <div className="app-btn-row justify-end">
                            <button
                              type="button"
                              onClick={() => setEditingEntry(entry)}
                              className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteEntry(entry)}
                              className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-xl border hover:border-rose-300 hover:bg-rose-50 text-xs hover:text-rose-700 flex items-center gap-1"
                              style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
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

          {wall.contribution_settings?.commentsEnabled !== false && (
            <div className="app-card p-5 sm:p-6">
              <h3 className="font-serif-display text-2xl mb-2" style={{ color: 'var(--app-text)' }}>
                Wall Guestbook &amp; Reactions
              </h3>
              <CommentsReactionsPanel
                resourceType="memory_wall"
                resourceId={wallId}
                canComment
                canModerate={isOwner}
              />
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: DESIGN & CUSTOM BACKGROUNDS */}
      {section === 'design' && canCustomize && (
        <div className="space-y-6">
          {/* Live Contained Preview */}
          <div
            className="relative rounded-3xl border overflow-hidden min-h-[220px] p-6 sm:p-8 flex flex-col justify-center"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <ThemeBackgroundLayer theme={previewTheme} contained />
            <ThemeEffectsCanvas
              effects={previewTheme.background_effects}
              accentColor={previewTheme.typography_settings?.accentColor}
              isDark={Boolean(previewTheme.custom_design_settings?.isDark)}
              contained
            />
            <div className="relative z-20 max-w-xl space-y-2">
              <span
                className="inline-block text-[11px] font-medium px-2.5 py-0.5 rounded-md border"
                style={{
                  backgroundColor: previewTheme.tile_settings.cardBg,
                  borderColor: previewTheme.tile_settings.borderColor,
                  color: previewTheme.typography_settings.accentColor,
                }}
              >
                Live Wall Preview · {designDraft.layout_style || wall.layout_style} layout
              </span>
              <h2
                className="font-serif-display text-3xl sm:text-4xl font-medium"
                style={{ color: previewTheme.typography_settings.titleColor }}
              >
                {wall.title}
              </h2>
              {wall.description && (
                <p className="text-sm" style={{ color: previewTheme.typography_settings.subtitleColor }}>
                  {wall.description}
                </p>
              )}
            </div>
          </div>

          {/* Preset Themes */}
          <div className="app-card p-6 space-y-4">
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Theme Presets
            </h2>
            <ThemeGalleryGrid
              selectedThemeId={(designDraft.theme_id || wall.theme_id) as ThemeId}
              onSelectTheme={handleApplyPreset}
              compact
            />
          </div>

          {/* Layout, Typography, Background Color & Custom Background Uploads */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="app-card p-6 space-y-4">
              <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Layout, Fonts &amp; Colors
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Wall Layout
                  </label>
                  <select
                    value={designDraft.layout_style || wall.layout_style}
                    onChange={(e) =>
                      setDesignDraft((p) => ({ ...p, layout_style: e.target.value as MemoryWallLayout }))
                    }
                    className="app-input w-full min-h-[42px] px-3 py-2 text-sm"
                  >
                    <option value="masonry">Masonry Collage</option>
                    <option value="grid">Balanced Grid</option>
                    <option value="timeline">Chronological Timeline</option>
                    <option value="scrapbook">Vintage Polaroid Scrapbook</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Heading Font
                  </label>
                  <select
                    value={previewTheme.typography_settings.titleFont}
                    onChange={(e) =>
                      setDesignDraft((p) => ({
                        ...p,
                        typography_settings: {
                          ...previewTheme.typography_settings,
                          titleFont: e.target.value as keyof typeof FONT_LABELS,
                        },
                      }))
                    }
                    className="app-input w-full min-h-[42px] px-3 py-2 text-sm"
                  >
                    {Object.entries(FONT_LABELS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Background Color
                  </label>
                  <input
                    type="color"
                    value={previewTheme.background_color}
                    onChange={(e) =>
                      setDesignDraft((p) => ({
                        ...p,
                        background_type: p.background_type === 'image' ? 'image' : 'solid',
                        background_color: e.target.value,
                      }))
                    }
                    className="w-full h-11 rounded-xl border p-1 cursor-pointer"
                    style={{ borderColor: 'var(--app-border)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Accent Color
                  </label>
                  <input
                    type="color"
                    value={previewTheme.typography_settings.accentColor}
                    onChange={(e) =>
                      setDesignDraft((p) => ({
                        ...p,
                        typography_settings: {
                          ...previewTheme.typography_settings,
                          accentColor: e.target.value,
                        },
                      }))
                    }
                    className="w-full h-11 rounded-xl border p-1 cursor-pointer"
                    style={{ borderColor: 'var(--app-border)' }}
                  />
                </div>
              </div>

              {(designDraft.layout_style || wall.layout_style) === 'scrapbook' && (
                <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--app-border)' }}>
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-muted)' }}>
                    Scrapbook Paper &amp; Polaroid Style
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={designDraft.scrapbook_settings?.paperStyle || 'warm-ivory'}
                      onChange={(e) =>
                        setDesignDraft((p) => ({
                          ...p,
                          scrapbook_settings: {
                            paperStyle: e.target.value as ScrapbookSettings['paperStyle'],
                            showStickers: p.scrapbook_settings?.showStickers ?? true,
                            showDatesOnPolaroid: p.scrapbook_settings?.showDatesOnPolaroid ?? true,
                            columns: p.scrapbook_settings?.columns ?? 3,
                            handwritingFont: p.scrapbook_settings?.handwritingFont ?? 'caveat',
                          },
                        }))
                      }
                      className="app-input min-h-[38px] px-3 py-1.5 text-xs"
                    >
                      <option value="warm-ivory">Warm Ivory Paper</option>
                      <option value="linen">Textured Linen</option>
                      <option value="vintage-parchment">Vintage Parchment</option>
                      <option value="blush-cream">Blush Cream</option>
                      <option value="midnight-ink">Midnight Ink</option>
                    </select>
                    <select
                      value={designDraft.scrapbook_settings?.handwritingFont || 'caveat'}
                      onChange={(e) =>
                        setDesignDraft((p) => ({
                          ...p,
                          scrapbook_settings: {
                            paperStyle: p.scrapbook_settings?.paperStyle ?? 'warm-ivory',
                            showStickers: p.scrapbook_settings?.showStickers ?? true,
                            showDatesOnPolaroid: p.scrapbook_settings?.showDatesOnPolaroid ?? true,
                            columns: p.scrapbook_settings?.columns ?? 3,
                            handwritingFont: e.target.value as ScrapbookSettings['handwritingFont'],
                          },
                        }))
                      }
                      className="app-input min-h-[38px] px-3 py-1.5 text-xs"
                    >
                      <option value="caveat">Handwritten Script</option>
                      <option value="cormorant">Editorial Serif</option>
                      <option value="fraunces">Warm Display Serif</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs" style={{ color: 'var(--app-text)' }}>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={designDraft.scrapbook_settings?.showStickers ?? true}
                        onChange={(e) =>
                          setDesignDraft((p) => ({
                            ...p,
                            scrapbook_settings: {
                              paperStyle: p.scrapbook_settings?.paperStyle ?? 'warm-ivory',
                              showStickers: e.target.checked,
                              showDatesOnPolaroid: p.scrapbook_settings?.showDatesOnPolaroid ?? true,
                              columns: p.scrapbook_settings?.columns ?? 3,
                              handwritingFont: p.scrapbook_settings?.handwritingFont ?? 'caveat',
                            },
                          }))
                        }
                      />
                      <span>Taped Polaroid Corners</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={designDraft.scrapbook_settings?.showDatesOnPolaroid ?? true}
                        onChange={(e) =>
                          setDesignDraft((p) => ({
                            ...p,
                            scrapbook_settings: {
                              paperStyle: p.scrapbook_settings?.paperStyle ?? 'warm-ivory',
                              showStickers: p.scrapbook_settings?.showStickers ?? true,
                              showDatesOnPolaroid: e.target.checked,
                              columns: p.scrapbook_settings?.columns ?? 3,
                              handwritingFont: p.scrapbook_settings?.handwritingFont ?? 'caveat',
                            },
                          }))
                        }
                      />
                      <span>Show Dates on Cards</span>
                    </label>
                  </div>
                </div>
              )}

              <label
                className="flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
              >
                <span className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                  Enable Ambient Snow / Sparkle Effects
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(previewTheme.background_effects.enabled)}
                  onChange={(e) =>
                    setDesignDraft((p) => ({
                      ...p,
                      background_effects: {
                        ...previewTheme.background_effects,
                        enabled: e.target.checked,
                      },
                    }))
                  }
                  className="w-4 h-4"
                  style={{ accentColor: 'var(--app-primary)' }}
                />
              </label>
            </div>

            <div className="app-card p-6 space-y-4">
              <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Custom Desktop &amp; Mobile Backgrounds
              </h3>
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                Upload optional custom background images independently for desktop and mobile viewports (JPG, PNG, WEBP, AVIF up to 20 MB).
              </p>

              <div className="space-y-3">
                <div
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  <div>
                    <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                      Desktop Background
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      {wall.has_desktop_image ? 'Custom image uploaded' : 'Using theme background'}
                    </p>
                  </div>
                  <div className="app-btn-row">
                    <input
                      ref={desktopBgRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.gif,.bmp,.tif,.tiff"
                      className="hidden"
                      onChange={(e) => void handleBgUpload(e.target.files?.[0], 'desktop')}
                    />
                    <button
                      type="button"
                      disabled={uploadingBg === 'desktop'}
                      onClick={() => desktopBgRef.current?.click()}
                      className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingBg === 'desktop' ? 'Uploading...' : 'Upload Desktop'}</span>
                    </button>
                    {wall.has_desktop_image && (
                      <button
                        type="button"
                        onClick={() => void handleBgDelete('desktop')}
                        className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs"
                        style={{ borderColor: 'var(--app-border)', color: 'var(--app-error)' }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  <div>
                    <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                      Mobile Background
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      {wall.has_mobile_image ? 'Dedicated mobile image active' : 'Inherits desktop background'}
                    </p>
                  </div>
                  <div className="app-btn-row">
                    <input
                      ref={mobileBgRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.gif,.bmp,.tif,.tiff"
                      className="hidden"
                      onChange={(e) => void handleBgUpload(e.target.files?.[0], 'mobile')}
                    />
                    <button
                      type="button"
                      disabled={uploadingBg === 'mobile'}
                      onClick={() => mobileBgRef.current?.click()}
                      className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingBg === 'mobile' ? 'Uploading...' : 'Upload Mobile'}</span>
                    </button>
                    {wall.has_mobile_image && (
                      <button
                        type="button"
                        onClick={() => void handleBgDelete('mobile')}
                        className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs"
                        style={{ borderColor: 'var(--app-border)', color: 'var(--app-error)' }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="app-btn-row app-mobile-stack sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setDesignDraft({
                  theme_id: wall.theme_id,
                  layout_style: wall.layout_style,
                  background_type: wall.background_type,
                  background_color: wall.background_color,
                  use_same_background_on_mobile: wall.use_same_background_on_mobile,
                  background_effects: wall.background_effects,
                  typography_settings: wall.typography_settings,
                  tile_settings: wall.tile_settings,
                  custom_design_settings: wall.custom_design_settings,
                  scrapbook_settings: wall.scrapbook_settings || {
                    paperStyle: 'warm-ivory',
                    showStickers: true,
                    showDatesOnPolaroid: true,
                    columns: 3,
                    handwritingFont: 'caveat',
                  },
                });
                notify('Discarded unsaved design edits.', 'info');
              }}
              className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>Discard Unsaved Changes</span>
            </button>
            <button
              type="button"
              onClick={() => handleApplyPreset(wall.theme_id)}
              className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Draft to Preset</span>
            </button>
            <button
              type="button"
              disabled={savingDesign}
              onClick={() => void handleSaveDesign()}
              className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-5 py-2 text-xs font-medium flex items-center gap-1.5 disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{savingDesign ? 'Saving Design...' : 'Save Wall Design'}</span>
            </button>
          </div>
        </div>
      )}

      {/* SECTION 3: SHARING, INVITATIONS, COLLABORATORS & OWNERSHIP TRANSFER */}
      {section === 'sharing' && isOwner && (
        <div className="space-y-6">
          <div className="app-card p-6 space-y-4">
            <ShareManagementPanel
              resourceType="memory_wall"
              resourceId={wallId}
              onCreateNewLink={() => setSocialShareOpen(true)}
            />
          </div>

          {/* Create Invite */}
          <form onSubmit={handleCreateInvite} className="app-card p-6 space-y-4">
            <div>
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Invite Collaborators &amp; Viewers
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--app-muted)' }}>
                Grant Viewer (read-only) or Editor (can add &amp; edit memories) access specifically for this Memory Wall.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                value={invitedName}
                onChange={(e) => setInvitedName(e.target.value)}
                placeholder="Recipient Name (Optional)"
                className="app-input min-h-[42px] px-3 py-2 text-sm"
              />
              <input
                type="email"
                value={invitedEmail}
                onChange={(e) => setInvitedEmail(e.target.value)}
                placeholder="Email (Optional)"
                className="app-input min-h-[42px] px-3 py-2 text-sm"
              />
              <select
                value={invitedRole}
                onChange={(e) => setInvitedRole(e.target.value as 'viewer' | 'editor')}
                className="app-input min-h-[42px] px-3 py-2 text-sm"
              >
                <option value="viewer">Viewer (View Only)</option>
                <option value="editor">Editor (Can Upload &amp; Edit)</option>
              </select>
              <select
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(Number(e.target.value))}
                className="app-input min-h-[42px] px-3 py-2 text-sm"
              >
                <option value={7}>Expires in 7 days</option>
                <option value={30}>Expires in 30 days</option>
                <option value={90}>Expires in 90 days</option>
                <option value={0}>No expiration</option>
              </select>
              <select
                value={maxUsesOption}
                onChange={(e) => setMaxUsesOption(e.target.value)}
                className="app-input min-h-[42px] px-3 py-2 text-sm"
              >
                <option value="1">1 use</option>
                <option value="10">Up to 10 uses</option>
                <option value="25">Up to 25 uses</option>
                <option value="unlimited">Unlimited uses</option>
              </select>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingInvite}
                className="app-btn-primary min-h-[42px] px-5 py-2 text-xs font-medium flex items-center gap-2 disabled:opacity-60"
              >
                <Link2 className="w-4 h-4" />
                <span>{creatingInvite ? 'Generating...' : 'Generate Invitation Link'}</span>
              </button>
            </div>

            {latestInviteUrl && (
              <div
                className="rounded-xl border p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                style={{ borderColor: 'var(--app-primary)', backgroundColor: 'var(--app-background)' }}
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                    Invitation URL Ready
                  </p>
                  <p className="text-xs break-all select-all" style={{ color: 'var(--app-text)' }}>
                    {latestInviteUrl}
                  </p>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(latestInviteUrl);
                          notify('Invitation URL copied.', 'success');
                        }}
                        className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy URL</span>
                      </button>
                </div>
                {latestInviteQr && (
                  <img
                    src={latestInviteQr}
                    alt="Memory Wall QR Invite"
                    referrerPolicy="no-referrer"
                    className="w-24 h-24 rounded-lg border bg-white p-1 shrink-0"
                    style={{ borderColor: 'var(--app-border)' }}
                  />
                )}
              </div>
            )}
          </form>

          {/* Invitations History */}
          <div className="app-card overflow-hidden">
            <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
              <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Memory Wall Invitations ({invitations.length})
              </h3>
            </div>
            {invitations.length === 0 ? (
              <div className="p-8 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
                No invitations generated for this Memory Wall yet.
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
                {invitations.map((inv) => {
                  const isUnlimited = inv.max_uses === null || inv.max_uses === undefined;
                  return (
                    <div
                      key={inv.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      style={{ borderColor: 'var(--app-border)' }}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                            {inv.invited_name}
                          </span>
                          <span
                            className="text-[11px] px-2 py-0.5 rounded-md border capitalize"
                            style={{ borderColor: 'var(--app-border)', color: 'var(--app-primary)' }}
                          >
                            {inv.invited_role || 'viewer'}
                          </span>
                          <span className="text-xs capitalize" style={{ color: 'var(--app-muted)' }}>
                            · {inv.status}
                          </span>
                        </div>
                        <p className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                          Uses: {inv.use_count} / {isUnlimited ? 'Unlimited' : inv.max_uses} · Token {inv.token_prefix}…
                        </p>
                      </div>
                      <div className="app-btn-row">
                        {inv.status !== 'revoked' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleCopyInvite(inv)}
                              className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1"
                            >
                              {copiedId === inv.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedId === inv.id ? 'Copied' : 'Copy Link'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRevokeInvite(inv)}
                              className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-xl border text-xs flex items-center gap-1"
                              style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                            >
                              <Ban className="w-3 h-3" />
                              <span>Revoke</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Collaborators List */}
          <div className="app-card overflow-hidden">
            <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
              <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Collaborators &amp; Permissions ({members.length})
              </h3>
            </div>
            {members.length === 0 ? (
              <div className="p-8 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
                No collaborators have accepted an invitation yet.
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                        {m.member_name || m.account_name || 'Guest'} ·{' '}
                        <span
                          className="text-xs capitalize"
                          style={{
                            color: m.access_status === 'active' ? 'var(--app-success)' : 'var(--app-error)',
                          }}
                        >
                          {m.access_status}
                        </span>
                      </p>
                      <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                        {m.member_email || 'Guest session'} · Joined {String(m.created_at || '').slice(0, 10)}
                      </p>
                    </div>
                    <div className="app-btn-row">
                      {m.resource_role !== 'owner' && (
                        <>
                          <select
                            value={m.resource_role === 'editor' ? 'editor' : 'viewer'}
                            onChange={(e) =>
                              void handleMemberRole(m, e.target.value as 'viewer' | 'editor')
                            }
                            className="app-input min-h-[44px] sm:min-h-[36px] px-2.5 py-1 text-base sm:text-xs"
                          >
                            <option value="viewer">Viewer (Read Only)</option>
                            <option value="editor">Editor (Can Upload &amp; Edit)</option>
                          </select>
                          {m.resource_role === 'editor' && (
                            <label
                              className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-xl border text-xs flex items-center gap-1.5 cursor-pointer"
                              style={{ borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(m.can_customize_theme)}
                                onChange={(e) => void handleMemberThemeToggle(m, e.target.checked)}
                              />
                              <span>Theme Access</span>
                            </label>
                          )}
                          {m.access_status === 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeMember(m)}
                              className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1 text-xs"
                            >
                              Revoke
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleRemoveMember(m)}
                            className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-xl border text-xs"
                            style={{ borderColor: 'var(--app-border)', color: 'var(--app-error)' }}
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ownership Transfer */}
          <form onSubmit={handleTransferOwnership} className="app-card p-6 space-y-3">
            <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Transfer Ownership
            </h3>
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Transfer full ownership of this Memory Wall to another registered user by email address or user ID. You will stay as an Editor.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={transferTarget}
                onChange={(e) => setTransferTarget(e.target.value)}
                placeholder="Recipient account email or user ID"
                className="app-input flex-1 min-h-[42px] px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={transferring}
                className="app-btn-secondary min-h-[42px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                <span>{transferring ? 'Transferring...' : 'Transfer Ownership'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 4: SETTINGS & LIFECYCLE */}
      {section === 'settings' && isOwner && (
        <div className="space-y-6 max-w-3xl">
          <form onSubmit={handleSaveSettings} className="app-card p-6 space-y-4">
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Memory Wall Settings
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                  Title
                </label>
                <input
                  type="text"
                  value={wallTitle}
                  onChange={(e) => setWallTitle(e.target.value)}
                  className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                  Description
                </label>
                <textarea
                  rows={3}
                  value={wallDescription}
                  onChange={(e) => setWallDescription(e.target.value)}
                  className="app-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Default Layout
                  </label>
                  <select
                    value={wallLayout}
                    onChange={(e) => setWallLayout(e.target.value as MemoryWallLayout)}
                    className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
                  >
                    <option value="masonry">Masonry Collage</option>
                    <option value="grid">Balanced Grid</option>
                    <option value="timeline">Chronological Timeline</option>
                    <option value="scrapbook">Vintage Polaroid Scrapbook</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                    Privacy Mode
                  </label>
                  <select
                    value={wallAccessMode}
                    onChange={(e) => setWallAccessMode(e.target.value as AccessMode)}
                    className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
                  >
                    <option value="invite">Private (Invited Only)</option>
                    <option value="public">Public Viewer Link</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t space-y-3" style={{ borderColor: 'var(--app-border)' }}>
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-muted)' }}>
                  Family Contribution &amp; Approval Policy
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={contributionSettings.publishPolicy}
                    onChange={(e) =>
                      setContributionSettings((prev) => ({
                        ...prev,
                        publishPolicy: e.target.value as ContributionSettings['publishPolicy'],
                      }))
                    }
                    className="app-input min-h-[42px] px-3.5 py-2 text-sm"
                  >
                    <option value="owner_only">Owner Uploads Only</option>
                    <option value="editors">Owner &amp; Editors</option>
                    <option value="all_members">All Invited Family Members</option>
                  </select>
                  <label className="flex items-center gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--app-text)' }}>
                    <input
                      type="checkbox"
                      checked={contributionSettings.requireViewerApproval}
                      onChange={(e) =>
                        setContributionSettings((prev) => ({
                          ...prev,
                          requireViewerApproval: e.target.checked,
                        }))
                      }
                    />
                    <span>Require Owner Approval for Viewer Submissions</span>
                  </label>
                </div>
                <label className="flex items-center gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--app-text)' }}>
                  <input
                    type="checkbox"
                    checked={contributionSettings.commentsEnabled}
                    onChange={(e) =>
                      setContributionSettings((prev) => ({
                        ...prev,
                        commentsEnabled: e.target.checked,
                      }))
                    }
                  />
                  <span>Enable Family Comments &amp; Reactions</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="app-btn-primary min-h-[42px] px-5 py-2 text-xs font-medium flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </form>

          <div className="app-card p-6 space-y-4">
            <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Lifecycle Management
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleArchiveToggle()}
                className="app-btn-secondary min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-2"
              >
                {wall.is_archived ? (
                  <>
                    <ArchiveRestore className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                    <span>Restore From Archive</span>
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4" style={{ color: 'var(--app-muted)' }} />
                    <span>Archive Memory Wall</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleDeleteWall()}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 text-xs font-medium flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Memory Wall Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <AiMemoryStudioModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        initialTask="story"
        initialTitle={entryTitle}
        initialNotes={entryDescription || entryCaption}
        contextType={`Memory Wall: ${wall.title}`}
        onApplyText={(text, target) => {
          if (target === 'title') setEntryTitle(text);
          else if (target === 'caption') setEntryCaption(text);
          else setEntryDescription(text);
        }}
      />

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
        items={detail.entries.map((e) => ({
          id: e.id,
          title: e.title || 'Cherished Memory',
          caption: e.caption || e.description,
          date: e.entry_date,
          imageUrl: e.photo_url || e.thumbnail_url,
        }))}
        onOpenPdfExport={() => setPdfOpen(true)}
        onClose={() => setSlideshowOpen(false)}
      />

      <ShareExperienceModal
        open={socialShareOpen}
        onClose={() => setSocialShareOpen(false)}
        resourceType="memory_wall"
        resourceId={wallId}
        experienceSubtype="memory_wall"
        title={wall.title}
        subtitle={wall.description}
        coverPhotoUrl={detail.entries.find((e) => e.photo_url)?.photo_url || null}
        videoUrl={detail.entries.find((e) => e.video_url)?.video_url || null}
        itemCount={detail.entries.filter((e) => (e.approval_status || 'approved') === 'approved').length}
      />
    </div>
  );
}
