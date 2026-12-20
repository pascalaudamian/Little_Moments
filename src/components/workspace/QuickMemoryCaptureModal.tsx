import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  FileText,
  Film,
  GripVertical,
  ImagePlus,
  Layers,
  LayoutGrid,
  Mic,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  CalendarSummary,
  ExperienceSummary,
  MediaAssetRecord,
  MediaAttachmentItem,
  MemoryWallSummary,
  ResourceType,
} from '../../types/calendar';
import {
  completeDailyMemory,
  createExperienceEntry,
  fetchExperienceDetail,
  getLocalIsoDate,
  updateAdminDay,
  uploadAdminDayPhoto,
  uploadMediaAsset,
  uploadMemoryWallEntry,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { getMobileCopy } from '../../lib/mobileI18n';
import { useAccessibility } from '../../lib/accessibility';
import { useOverlayBack } from '../../lib/overlayHistory';
import { usePWA } from '../PWAContext';
import { useToast } from '../ToastContext';
import { VoiceRecorderCard } from './VoiceRecorderCard';

export type QuickCaptureMode = 'photo' | 'camera' | 'video' | 'voice' | 'note';

interface QueuedPhotoItem {
  id: string;
  file: File;
  previewUrl: string;
  baseName: string;
}

interface QuickMemoryCaptureModalProps {
  open: boolean;
  initialMode?: QuickCaptureMode;
  markDailyPromptOnSave?: boolean;
  calendars: CalendarSummary[];
  memoryWalls: MemoryWallSummary[];
  experiences: ExperienceSummary[];
  onClose: () => void;
  onCreateMemoryWall: () => void;
  onSaved: (result: {
    resourceType: ResourceType;
    resourceId: string;
    entryId?: string | null;
  }) => Promise<void> | void;
}

interface WritableDestination {
  key: string;
  resourceType: ResourceType;
  resourceId: string;
  label: string;
  kindLabel: string;
  daysCount?: number;
}

const MAX_BATCH_PHOTOS = 15;
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

export function QuickMemoryCaptureModal({
  open,
  initialMode = 'photo',
  markDailyPromptOnSave = false,
  calendars,
  memoryWalls,
  experiences,
  onClose,
  onCreateMemoryWall,
  onSaved,
}: QuickMemoryCaptureModalProps) {
  const { language } = useI18n();
  const copy = getMobileCopy(language).capture;
  const { isOnline } = usePWA();
  const { notify } = useToast();
  const prefersReducedMotion = useReducedMotion();
  const { effectiveReducedMotion } = useAccessibility();
  const skipMotion = Boolean(prefersReducedMotion || effectiveReducedMotion);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  const destinations = useMemo<WritableDestination[]>(() => {
    const list: WritableDestination[] = [];
    for (const w of memoryWalls) {
      if (w.is_owner || w.can_upload_photos || w.can_edit_content) {
        list.push({
          key: `memory_wall:${w.id}`,
          resourceType: 'memory_wall',
          resourceId: w.id,
          label: w.title,
          kindLabel: 'Memory Wall',
        });
      }
    }
    for (const exp of experiences) {
      if (exp.is_capsule_locked) continue;
      if (exp.is_owner || exp.can_edit_content) {
        list.push({
          key: `experience:${exp.id}`,
          resourceType: 'experience',
          resourceId: exp.id,
          label: exp.title,
          kindLabel: exp.experience_type.replace(/_/g, ' '),
        });
      }
    }
    for (const cal of calendars) {
      if (cal.is_owner || cal.can_edit_content) {
        list.push({
          key: `calendar:${cal.id}`,
          resourceType: 'calendar',
          resourceId: cal.id,
          label: cal.calendar_title,
          kindLabel: 'Advent Calendar',
          daysCount: cal.days_count || 24,
        });
      }
    }
    return list;
  }, [calendars, experiences, memoryWalls]);

  const [mode, setMode] = useState<QuickCaptureMode>(initialMode);
  const [selectedDestKey, setSelectedDestKey] = useState<string>('');
  const [dayNumber, setDayNumber] = useState<number>(1);
  const [chapterId, setChapterId] = useState<string>('');
  const [chapters, setChapters] = useState<Array<{ id: string; title: string }>>([]);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [entryDate, setEntryDate] = useState(() => getLocalIsoDate());
  const [photoQueue, setPhotoQueue] = useState<QueuedPhotoItem[]>([]);
  const [batchSaveMode, setBatchSaveMode] = useState<'grouped' | 'separate'>('grouped');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [voiceAsset, setVoiceAsset] = useState<MediaAssetRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);

  const revokeAllTrackedUrls = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      revokeAllTrackedUrls();
    };
  }, [revokeAllTrackedUrls]);

  useOverlayBack('quick-memory-capture', open, () => {
    if (!submitting) onClose();
  });

  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    setMode(initialMode);
    setTitle('');
    setNote('');
    setEntryDate(getLocalIsoDate());
    revokeAllTrackedUrls();
    setPhotoQueue([]);
    setBatchSaveMode('grouped');
    setDragIndex(null);
    setDragOverIndex(null);
    setVideoFile(null);
    setVoiceAsset(null);
    setProgress(null);
    setUploadStatusText(null);
  }, [open, initialMode, revokeAllTrackedUrls]);

  useEffect(() => {
    if (!open) return;
    if (destinations.length === 0) {
      if (selectedDestKey) setSelectedDestKey('');
      return;
    }
    if (!selectedDestKey || !destinations.some((d) => d.key === selectedDestKey)) {
      setSelectedDestKey(destinations[0].key);
    }
  }, [open, destinations, selectedDestKey]);

  const selectedDestination = useMemo(
    () => destinations.find((d) => d.key === selectedDestKey) || null,
    [destinations, selectedDestKey]
  );

  useEffect(() => {
    if (!open || !selectedDestination || selectedDestination.resourceType !== 'experience') {
      setChapters([]);
      setChapterId('');
      return;
    }
    let active = true;
    void fetchExperienceDetail(selectedDestination.resourceId)
      .then((res) => {
        if (!active) return;
        const chaps = (res.chapters || []).map((c) => ({ id: c.id, title: c.title }));
        setChapters(chaps);
        setChapterId(chaps[0]?.id || '');
      })
      .catch(() => {
        if (active) {
          setChapters([]);
          setChapterId('');
        }
      });
    return () => {
      active = false;
    };
  }, [open, selectedDestination]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  const handleSelectImageFiles = (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const incoming = Array.from(files);
    const valid: QueuedPhotoItem[] = [];
    for (const file of incoming) {
      if (file.size > MAX_PHOTO_BYTES) {
        notify(`"${file.name}" exceeds the 20 MB limit.`, 'error');
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(previewUrl);
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl,
        baseName: file.name.replace(/\.[^.]+$/, ''),
      });
    }
    if (valid.length === 0) return;

    setPhotoQueue((prev) => {
      const combined = [...prev, ...valid];
      if (combined.length > MAX_BATCH_PHOTOS) {
        notify(`Up to ${MAX_BATCH_PHOTOS} photos can be uploaded per batch.`, 'info');
        const extra = combined.slice(MAX_BATCH_PHOTOS);
        for (const item of extra) {
          URL.revokeObjectURL(item.previewUrl);
          objectUrlsRef.current.delete(item.previewUrl);
        }
        return combined.slice(0, MAX_BATCH_PHOTOS);
      }
      return combined;
    });

    if (!title.trim() && valid[0]?.baseName) {
      setTitle(valid[0].baseName);
    }
  };

  const removeQueuedPhoto = (id: string) => {
    setPhotoQueue((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        objectUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const moveQueuedPhoto = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    setPhotoQueue((prev) => {
      if (fromIdx >= prev.length || toIdx >= prev.length) return prev;
      const next = prev.slice();
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleSelectVideoFile = (file?: File) => {
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      notify('Video exceeds the 20 MB limit.', 'error');
      return;
    }
    setVideoFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const toAttachmentItem = (asset: MediaAssetRecord & { storage_path?: string }): MediaAttachmentItem => ({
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!isOnline) {
      notify(copy.offlineBlocked, 'error');
      return;
    }
    if (!selectedDestination) {
      notify(copy.validationDestination, 'error');
      return;
    }

    const cleanTitle = title.trim();
    const cleanNote = note.trim();
    const hasMedia = Boolean(photoQueue.length > 0 || videoFile || voiceAsset);
    if (!hasMedia && !cleanTitle && !cleanNote) {
      notify(copy.validationContent, 'error');
      return;
    }

    setSubmitting(true);
    setProgress(photoQueue.length > 0 || videoFile ? 5 : null);
    setUploadStatusText(null);

    let savedEntryId: string | null = null;
    let pendingApproval = false;
    let savedInSeparateBatch = 0;
    const totalPhotos = photoQueue.length;
    const isMultiSeparate = totalPhotos > 1 && batchSaveMode === 'separate';

    try {
      let uploadedVideoUrl: string | null = null;
      let uploadedVideoId: string | null = null;
      if (videoFile) {
        const videoRes = await uploadMediaAsset(
          videoFile,
          {
            resourceType: selectedDestination.resourceType,
            resourceId: selectedDestination.resourceId,
            expectedKind: 'video',
            title: cleanTitle || videoFile.name.replace(/\.[^.]+$/, ''),
            description: cleanNote,
          },
          (pct) => setProgress(pct)
        );
        uploadedVideoUrl = videoRes.asset.signed_url || null;
        uploadedVideoId = videoRes.asset.id;
      }

      if (isMultiSeparate) {
        const queueSnapshot = photoQueue.slice();
        const total = queueSnapshot.length;
        const maxCalendarDays = selectedDestination.daysCount || 24;

        for (let idx = 0; idx < total; idx++) {
          const item = queueSnapshot[idx];
          setUploadStatusText(
            copy.uploadingItemProgress
              .replace('{current}', String(idx + 1))
              .replace('{total}', String(total))
          );
          const itemTitle = cleanTitle ? `${cleanTitle} (${idx + 1}/${total})` : item.baseName || `Memory ${idx + 1}`;
          const computeBatchProgress = (itemPct: number) => {
            const overall = Math.round(((idx + itemPct / 100) / total) * 100);
            setProgress(Math.max(5, Math.min(99, overall)));
          };

          if (selectedDestination.resourceType === 'memory_wall') {
            const res = await uploadMemoryWallEntry(
              selectedDestination.resourceId,
              item.file,
              {
                title: itemTitle,
                caption: cleanNote.slice(0, 140),
                description: cleanNote,
                entry_date: entryDate,
                audio_url: idx === 0 ? voiceAsset?.signed_url || null : null,
                video_url: idx === 0 ? uploadedVideoUrl : null,
              },
              computeBatchProgress
            );
            if (!savedEntryId) savedEntryId = res.entry.id;
            if (res.entry.approval_status === 'pending') pendingApproval = true;
          } else if (selectedDestination.resourceType === 'experience') {
            const imgRes = await uploadMediaAsset(
              item.file,
              {
                resourceType: 'experience',
                resourceId: selectedDestination.resourceId,
                expectedKind: 'image',
                title: itemTitle,
              },
              computeBatchProgress
            );
            const res = await createExperienceEntry(selectedDestination.resourceId, {
              chapter_id: chapterId || null,
              entry_type: 'photo',
              title: itemTitle,
              body: cleanNote,
              caption: cleanNote.slice(0, 140),
              entry_date: entryDate,
              media_asset_id: imgRes.asset.id,
              photo_url: imgRes.asset.signed_url || null,
              audio_url: idx === 0 ? voiceAsset?.signed_url || null : null,
              video_url: idx === 0 ? uploadedVideoUrl : null,
            });
            if (!savedEntryId) savedEntryId = res.entry.id;
            if (res.entry.approval_status === 'pending') pendingApproval = true;
          } else {
            const targetDay = Math.min(maxCalendarDays, dayNumber + idx);
            const res = await uploadAdminDayPhoto(
              targetDay,
              item.file,
              {
                photo_title: itemTitle,
                message: cleanNote,
                caption: cleanNote.slice(0, 140),
                status: 'published',
              },
              computeBatchProgress,
              selectedDestination.resourceId
            );
            if (!savedEntryId) savedEntryId = res.day.id;
          }

          savedInSeparateBatch++;
          removeQueuedPhoto(item.id);
        }
      } else {
        const primaryItem = photoQueue[0] || null;
        const extraItems = photoQueue.slice(1);
        const totalSteps = Math.max(1, photoQueue.length);

        const uploadExtras = async (
          resourceType: ResourceType,
          resourceId: string
        ): Promise<MediaAttachmentItem[]> => {
          const attachments: MediaAttachmentItem[] = [];
          for (let i = 0; i < extraItems.length; i++) {
            const item = extraItems[i];
            setUploadStatusText(
              copy.uploadingItemProgress
                .replace('{current}', String(i + 2))
                .replace('{total}', String(totalSteps))
            );
            const assetRes = await uploadMediaAsset(
              item.file,
              {
                resourceType,
                resourceId,
                expectedKind: 'image',
                title: item.baseName || `Photo ${i + 2}`,
              },
              (pct) => {
                const overall = Math.round((((i + 1) + pct / 100) / totalSteps) * 100);
                setProgress(Math.max(10, Math.min(99, overall)));
              }
            );
            attachments.push(toAttachmentItem(assetRes.asset as MediaAssetRecord & { storage_path?: string }));
          }
          return attachments;
        };

        if (selectedDestination.resourceType === 'memory_wall') {
          const attachedMedia =
            extraItems.length > 0
              ? await uploadExtras('memory_wall', selectedDestination.resourceId)
              : [];
          if (primaryItem && totalSteps > 1) {
            setUploadStatusText(
              copy.uploadingItemProgress.replace('{current}', '1').replace('{total}', String(totalSteps))
            );
          }
          const res = await uploadMemoryWallEntry(
            selectedDestination.resourceId,
            primaryItem ? primaryItem.file : null,
            {
              title: cleanTitle || voiceAsset?.title || 'Family Memory',
              caption: cleanNote.slice(0, 140),
              description: cleanNote,
              entry_date: entryDate,
              media_items: attachedMedia,
              audio_url: voiceAsset?.signed_url || null,
              video_url: uploadedVideoUrl,
            },
            primaryItem
              ? (pct) => {
                  const base = extraItems.length > 0 ? Math.round(((extraItems.length + pct / 100) / totalSteps) * 100) : pct;
                  setProgress(base);
                }
              : undefined
          );
          savedEntryId = res.entry.id;
          pendingApproval = res.entry.approval_status === 'pending';
        } else if (selectedDestination.resourceType === 'experience') {
          let uploadedImageUrl: string | null = null;
          let uploadedImageId: string | null = null;
          if (primaryItem) {
            if (totalSteps > 1) {
              setUploadStatusText(
                copy.uploadingItemProgress.replace('{current}', '1').replace('{total}', String(totalSteps))
              );
            }
            const imgRes = await uploadMediaAsset(
              primaryItem.file,
              {
                resourceType: 'experience',
                resourceId: selectedDestination.resourceId,
                expectedKind: 'image',
                title: cleanTitle || primaryItem.baseName,
              },
              (pct) => setProgress(Math.round((pct / totalSteps)))
            );
            uploadedImageUrl = imgRes.asset.signed_url || null;
            uploadedImageId = imgRes.asset.id;
          }
          const attachedMedia =
            extraItems.length > 0
              ? await uploadExtras('experience', selectedDestination.resourceId)
              : [];

          const res = await createExperienceEntry(selectedDestination.resourceId, {
            chapter_id: chapterId || null,
            entry_type: uploadedImageUrl
              ? 'photo'
              : uploadedVideoUrl
              ? 'video'
              : voiceAsset
              ? 'audio'
              : 'story',
            title: cleanTitle || voiceAsset?.title || 'Family Memory',
            body: cleanNote,
            caption: cleanNote.slice(0, 140),
            entry_date: entryDate,
            media_asset_id: uploadedImageId || uploadedVideoId || voiceAsset?.id || null,
            photo_url: uploadedImageUrl,
            media_items: attachedMedia,
            audio_url: voiceAsset?.signed_url || null,
            video_url: uploadedVideoUrl,
          });
          savedEntryId = res.entry.id;
          pendingApproval = res.entry.approval_status === 'pending';
        } else {
          if (primaryItem) {
            const res = await uploadAdminDayPhoto(
              dayNumber,
              primaryItem.file,
              {
                photo_title: cleanTitle || `Day ${dayNumber}`,
                message: cleanNote,
                caption: cleanNote.slice(0, 140),
                status: 'published',
              },
              (pct) => setProgress(Math.round(pct / totalSteps)),
              selectedDestination.resourceId
            );
            savedEntryId = res.day.id;
            if (extraItems.length > 0) {
              const attachedMedia = await uploadExtras('calendar', selectedDestination.resourceId);
              await updateAdminDay(
                dayNumber,
                {
                  media_items: [...(res.day.media_items || []), ...attachedMedia],
                },
                selectedDestination.resourceId
              );
            }
          } else {
            const res = await updateAdminDay(
              dayNumber,
              {
                photo_title: cleanTitle || `Day ${dayNumber}`,
                message: cleanNote,
                caption: cleanNote.slice(0, 140),
                audio_url: voiceAsset?.signed_url || undefined,
                video_url: uploadedVideoUrl || undefined,
                status: 'published',
              },
              selectedDestination.resourceId
            );
            savedEntryId = res.day.id;
          }
        }
      }

      if (markDailyPromptOnSave) {
        await completeDailyMemory({
          localDate: entryDate,
          resourceType: selectedDestination.resourceType,
          resourceId: selectedDestination.resourceId,
          entryId: savedEntryId,
        }).catch(() => {});
      }

      notify(pendingApproval ? copy.savedPending : copy.savedSuccess, 'success');
      await onSaved({
        resourceType: selectedDestination.resourceType,
        resourceId: selectedDestination.resourceId,
        entryId: savedEntryId,
      });
      onClose();
    } catch (err) {
      if (isMultiSeparate && savedInSeparateBatch > 0) {
        const remaining = Math.max(0, totalPhotos - savedInSeparateBatch);
        notify(
          copy.partialBatchError
            .replace('{saved}', String(savedInSeparateBatch))
            .replace('{remaining}', String(remaining)),
          'error'
        );
      } else {
        notify((err as Error).message, 'error');
      }
    } finally {
      setSubmitting(false);
      setUploadStatusText(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="quick-capture-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => {
            if (!submitting) onClose();
          }}
          role="dialog"
          aria-modal="true"
          aria-label={copy.title}
        >
          <motion.div
            key="quick-capture-dialog"
            data-testid="quick-capture-modal"
            initial={skipMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
            animate={skipMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={skipMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
            transition={skipMotion ? { duration: 0.14 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden pb-safe"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
            }}
          >
            {/* Header */}
            <div
              className="px-4 sm:px-5 py-3.5 sm:py-4 border-b flex items-start justify-between gap-3 shrink-0"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <div className="min-w-0">
                <h2 className="font-serif-display text-xl sm:text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                  {copy.title}
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
                  {copy.subtitle}
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                aria-label="Close"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center shrink-0"
                style={{ color: 'var(--app-muted)' }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
              {!isOnline && (
                <div
                  className="rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium"
                  style={{
                    borderColor: 'var(--app-border)',
                    backgroundColor: 'rgba(143, 18, 56, 0.08)',
                    color: 'var(--app-text)',
                  }}
                >
                  <WifiOff className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                  <span>{copy.offlineBlocked}</span>
                </div>
              )}

              {/* Mode Selector */}
              <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-5 gap-1.5">
                {(
                  [
                    { id: 'photo', label: copy.tabPhoto, icon: ImagePlus },
                    { id: 'camera', label: copy.tabCamera, icon: Camera },
                    { id: 'video', label: copy.tabVideo, icon: Film },
                    { id: 'voice', label: copy.tabVoice, icon: Mic },
                    { id: 'note', label: copy.tabNote, icon: FileText },
                  ] as Array<{ id: QuickCaptureMode; label: string; icon: typeof Camera }>
                ).map((item) => {
                  const Icon = item.icon;
                  const active = mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMode(item.id)}
                      className="min-h-[48px] px-2 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors min-w-0"
                      style={{
                        borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                        backgroundColor: active ? 'var(--app-surface-tint)' : 'var(--app-background)',
                        color: active ? 'var(--app-primary)' : 'var(--app-text)',
                      }}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate max-w-full">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Destination */}
              {destinations.length === 0 ? (
                <div
                  className="rounded-xl border border-dashed p-4 text-center space-y-2.5"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {copy.destinationEmpty}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onCreateMemoryWall();
                    }}
                    className="app-btn-primary min-h-[44px] px-4 py-2 text-xs font-medium"
                  >
                    {copy.createWallFirst}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                      {copy.destinationLabel}
                    </label>
                    <select
                      value={selectedDestKey}
                      onChange={(e) => setSelectedDestKey(e.target.value)}
                      className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-sm"
                    >
                      {destinations.map((dest) => (
                        <option key={dest.key} value={dest.key}>
                          {dest.kindLabel}: {dest.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedDestination?.resourceType === 'calendar' && (
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                        {copy.calendarDayLabel}
                      </label>
                      <select
                        value={dayNumber}
                        onChange={(e) => setDayNumber(Number(e.target.value))}
                        className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-sm"
                      >
                        {Array.from({ length: selectedDestination.daysCount || 24 }, (_, idx) => idx + 1).map((d) => (
                          <option key={d} value={d}>
                            Day {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {selectedDestination?.resourceType === 'experience' && chapters.length > 0 && (
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                        {copy.chapterLabel}
                      </label>
                      <select
                        value={chapterId}
                        onChange={(e) => setChapterId(e.target.value)}
                        className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-sm"
                      >
                        {chapters.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            {ch.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Multi-photo Capture & Reorder Queue */}
                  {(mode === 'photo' || mode === 'camera') && (
                    <div className="space-y-3">
                      <input
                        ref={galleryInputRef}
                        data-testid="quick-capture-photo-input"
                        type="file"
                        multiple
                        accept="image/*,.heic,.heif,.avif,.webp"
                        onChange={(e) => {
                          handleSelectImageFiles(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                      <input
                        ref={cameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => {
                          handleSelectImageFiles(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => cameraInputRef.current?.click()}
                          className="app-btn-secondary min-h-[48px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
                        >
                          <Camera className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                          <span>{copy.takePhotoBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => galleryInputRef.current?.click()}
                          className="app-btn-secondary min-h-[48px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
                        >
                          <ImagePlus className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                          <span>{photoQueue.length > 0 ? copy.addMorePhotosBtn : copy.chooseGalleryBtn}</span>
                        </button>
                      </div>

                      {photoQueue.length > 0 && (
                        <div
                          data-testid="quick-capture-photo-queue"
                          className="rounded-2xl border p-3 space-y-3"
                          style={{
                            borderColor: 'var(--app-border)',
                            backgroundColor: 'var(--app-background)',
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--app-text)' }}>
                              {copy.photosQueuedCount.replace('{n}', String(photoQueue.length))}
                            </span>
                            {photoQueue.length > 1 && (
                              <span className="text-[11px] leading-snug" style={{ color: 'var(--app-muted)' }}>
                                {copy.reorderHint}
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {photoQueue.map((item, idx) => {
                              const isDragging = dragIndex === idx;
                              const isDropTarget = dragOverIndex === idx && dragIndex !== null && dragIndex !== idx;
                              return (
                                <div
                                  key={item.id}
                                  data-testid={`quick-capture-queue-item-${idx}`}
                                  draggable={!submitting && photoQueue.length > 1}
                                  onDragStart={(e) => {
                                    setDragIndex(idx);
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', String(idx));
                                  }}
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    if (dragOverIndex !== idx) setDragOverIndex(idx);
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    const srcIdx = dragIndex ?? Number(e.dataTransfer.getData('text/plain'));
                                    if (!Number.isNaN(srcIdx) && srcIdx !== idx) {
                                      moveQueuedPhoto(srcIdx, idx);
                                    }
                                    setDragIndex(null);
                                    setDragOverIndex(null);
                                  }}
                                  onDragEnd={() => {
                                    setDragIndex(null);
                                    setDragOverIndex(null);
                                  }}
                                  className={`rounded-xl border overflow-hidden flex flex-col transition-all ${
                                    isDragging ? 'opacity-60 scale-[0.98]' : ''
                                  } ${isDropTarget ? 'ring-2' : ''}`}
                                  style={{
                                    borderColor: isDropTarget ? 'var(--app-primary)' : 'var(--app-border)',
                                    backgroundColor: 'var(--app-surface)',
                                    boxShadow: isDropTarget ? '0 0 0 2px var(--app-primary)' : undefined,
                                  }}
                                >
                                  <div className="relative aspect-[4/3] bg-black/5 overflow-hidden">
                                    <img
                                      src={item.previewUrl}
                                      alt={item.baseName || `Photo ${idx + 1}`}
                                      className="w-full h-full object-cover select-none pointer-events-none"
                                    />
                                    <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                                      <span
                                        className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-white tabular-nums"
                                        style={{ backgroundColor: idx === 0 ? 'var(--app-primary)' : 'rgba(20,20,20,0.72)' }}
                                      >
                                        {idx === 0 && batchSaveMode === 'grouped' ? `#1 · ${copy.coverBadge}` : `#${idx + 1}`}
                                      </span>
                                    </div>
                                    {photoQueue.length > 1 && (
                                      <span
                                        aria-hidden="true"
                                        className="hidden sm:flex absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-black/55 text-white items-center justify-center cursor-grab"
                                      >
                                        <GripVertical className="w-3.5 h-3.5" />
                                      </span>
                                    )}
                                  </div>

                                  <div className="p-1.5 flex items-center justify-between gap-1">
                                    {photoQueue.length > 1 ? (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          disabled={submitting || idx === 0}
                                          data-testid={`quick-capture-move-earlier-${idx}`}
                                          aria-label={copy.moveEarlier}
                                          onClick={() => moveQueuedPhoto(idx, idx - 1)}
                                          className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                                          style={{ borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
                                        >
                                          <ArrowLeft className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={submitting || idx === photoQueue.length - 1}
                                          data-testid={`quick-capture-move-later-${idx}`}
                                          aria-label={copy.moveLater}
                                          onClick={() => moveQueuedPhoto(idx, idx + 1)}
                                          className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                                          style={{ borderColor: 'var(--app-border)', color: 'var(--app-text)' }}
                                        >
                                          <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-[11px] truncate px-1.5" style={{ color: 'var(--app-muted)' }}>
                                        {item.baseName}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      disabled={submitting}
                                      data-testid={`quick-capture-remove-${idx}`}
                                      aria-label={copy.removeFile}
                                      onClick={() => removeQueuedPhoto(item.id)}
                                      className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded-lg border flex items-center justify-center hover:bg-rose-50 hover:text-rose-700 shrink-0"
                                      style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {photoQueue.length > 1 && (
                            <div className="pt-1 space-y-2 border-t" style={{ borderColor: 'var(--app-border)' }}>
                              <p className="text-xs font-medium pt-1.5" style={{ color: 'var(--app-text)' }}>
                                {copy.batchModeLabel}
                              </p>
                              <div
                                role="radiogroup"
                                aria-label={copy.batchModeLabel}
                                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                              >
                                <button
                                  type="button"
                                  role="radio"
                                  aria-checked={batchSaveMode === 'grouped'}
                                  data-testid="quick-capture-batch-mode-grouped"
                                  onClick={() => setBatchSaveMode('grouped')}
                                  className="min-h-[54px] px-3 py-2 rounded-xl border text-left flex items-start gap-2.5 transition-colors"
                                  style={{
                                    borderColor: batchSaveMode === 'grouped' ? 'var(--app-primary)' : 'var(--app-border)',
                                    backgroundColor:
                                      batchSaveMode === 'grouped' ? 'var(--app-surface-tint)' : 'var(--app-surface)',
                                  }}
                                >
                                  <Layers
                                    className="w-4 h-4 mt-0.5 shrink-0"
                                    style={{
                                      color: batchSaveMode === 'grouped' ? 'var(--app-primary)' : 'var(--app-muted)',
                                    }}
                                  />
                                  <span className="min-w-0">
                                    <span className="block text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                                      {copy.batchModeGrouped}
                                    </span>
                                    <span className="block text-[11px] leading-snug" style={{ color: 'var(--app-muted)' }}>
                                      {copy.batchModeGroupedHint.replace('{n}', String(photoQueue.length))}
                                    </span>
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  role="radio"
                                  aria-checked={batchSaveMode === 'separate'}
                                  data-testid="quick-capture-batch-mode-separate"
                                  onClick={() => setBatchSaveMode('separate')}
                                  className="min-h-[54px] px-3 py-2 rounded-xl border text-left flex items-start gap-2.5 transition-colors"
                                  style={{
                                    borderColor: batchSaveMode === 'separate' ? 'var(--app-primary)' : 'var(--app-border)',
                                    backgroundColor:
                                      batchSaveMode === 'separate' ? 'var(--app-surface-tint)' : 'var(--app-surface)',
                                  }}
                                >
                                  <LayoutGrid
                                    className="w-4 h-4 mt-0.5 shrink-0"
                                    style={{
                                      color: batchSaveMode === 'separate' ? 'var(--app-primary)' : 'var(--app-muted)',
                                    }}
                                  />
                                  <span className="min-w-0">
                                    <span className="block text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                                      {copy.batchModeSeparate}
                                    </span>
                                    <span className="block text-[11px] leading-snug" style={{ color: 'var(--app-muted)' }}>
                                      {copy.batchModeSeparateHint.replace('{n}', String(photoQueue.length))}
                                    </span>
                                  </span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {mode === 'video' && (
                    <div className="space-y-2">
                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                        onChange={(e) => {
                          handleSelectVideoFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                      {videoFile ? (
                        <div
                          className="rounded-xl border px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                          style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                        >
                          <span className="truncate font-medium min-w-0" style={{ color: 'var(--app-text)' }}>
                            {copy.selectedFile}: {videoFile.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setVideoFile(null)}
                            className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 font-medium shrink-0"
                            style={{ color: 'var(--app-primary)' }}
                          >
                            {copy.removeFile}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => videoInputRef.current?.click()}
                          className="w-full app-btn-secondary min-h-[48px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
                        >
                          <Film className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                          <span>{copy.chooseVideoBtn}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {mode === 'voice' && selectedDestination && (
                    <div className="space-y-2">
                      {voiceAsset ? (
                        <div
                          className="rounded-xl border p-3 space-y-2"
                          style={{ borderColor: 'var(--app-primary)', backgroundColor: 'var(--app-background)' }}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                            <span className="flex items-center gap-1.5 min-w-0">
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{voiceAsset.title || 'Voice Note Ready'}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setVoiceAsset(null)}
                              className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 underline shrink-0"
                            >
                              {copy.removeFile}
                            </button>
                          </div>
                          {voiceAsset.signed_url && (
                            <audio controls src={voiceAsset.signed_url} className="w-full h-9" />
                          )}
                        </div>
                      ) : (
                        <>
                          <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                            {copy.voiceSaveFirstHint}
                          </p>
                          <VoiceRecorderCard
                            resourceType={selectedDestination.resourceType}
                            resourceId={selectedDestination.resourceId}
                            disabled={!isOnline}
                            onUploaded={(asset) => {
                              setVoiceAsset(asset);
                              if (!title.trim() && asset.title) {
                                setTitle(asset.title);
                              }
                            }}
                          />
                        </>
                      )}
                    </div>
                  )}

                  {/* Text Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                        {copy.memoryTitleLabel}
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={copy.memoryTitlePlaceholder}
                        className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                        {copy.dateLabel}
                      </label>
                      <input
                        type="date"
                        value={entryDate}
                        onChange={(e) => setEntryDate(e.target.value)}
                        className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                      {copy.noteLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={copy.notePlaceholder}
                      className="app-input w-full px-3.5 py-2.5 text-base sm:text-sm resize-y"
                    />
                  </div>

                  {progress !== null && submitting && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                        <span>{uploadStatusText || copy.uploading}</span>
                        <span>{progress}%</span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden bg-black/10">
                        <div
                          className="h-full transition-all"
                          style={{ width: `${progress}%`, backgroundColor: 'var(--app-primary)' }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {destinations.length > 0 && (
                <div className="pt-2 app-btn-row app-mobile-stack sm:justify-end">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onClose}
                    className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium"
                  >
                    {getMobileCopy(language).calendar.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !isOnline}
                    className="app-btn-primary min-h-[44px] px-5 py-2 text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{submitting ? copy.saving : copy.saveMemoryBtn}</span>
                  </button>
                </div>
              )}
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
