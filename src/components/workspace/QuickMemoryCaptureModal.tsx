import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Camera,
  Check,
  FileText,
  Film,
  ImagePlus,
  Mic,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  CalendarSummary,
  ExperienceSummary,
  MediaAssetRecord,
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
}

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
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [voiceAsset, setVoiceAsset] = useState<MediaAssetRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  useOverlayBack('quick-memory-capture', open, () => {
    if (!submitting) onClose();
  });

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setTitle('');
    setNote('');
    setEntryDate(getLocalIsoDate());
    setImageFile(null);
    setVideoFile(null);
    setVoiceAsset(null);
    setProgress(null);
    if (!selectedDestKey && destinations.length > 0) {
      setSelectedDestKey(destinations[0].key);
    } else if (selectedDestKey && !destinations.some((d) => d.key === selectedDestKey)) {
      setSelectedDestKey(destinations[0]?.key || '');
    }
  }, [open, initialMode, destinations, selectedDestKey]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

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

  const handleSelectImageFile = (file?: File) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      notify('Please choose an image up to 20 MB.', 'error');
      return;
    }
    setImageFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleSelectVideoFile = (file?: File) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      notify('Video exceeds the 20 MB limit.', 'error');
      return;
    }
    setVideoFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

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
    const hasMedia = Boolean(imageFile || videoFile || voiceAsset);
    if (!hasMedia && !cleanTitle && !cleanNote) {
      notify(copy.validationContent, 'error');
      return;
    }

    setSubmitting(true);
    setProgress(imageFile || videoFile ? 5 : null);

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

      let savedEntryId: string | null = null;
      let pendingApproval = false;

      if (selectedDestination.resourceType === 'memory_wall') {
        const res = await uploadMemoryWallEntry(
          selectedDestination.resourceId,
          imageFile,
          {
            title: cleanTitle || voiceAsset?.title || 'Family Memory',
            caption: cleanNote.slice(0, 140),
            description: cleanNote,
            entry_date: entryDate,
            audio_url: voiceAsset?.signed_url || null,
            video_url: uploadedVideoUrl,
          },
          imageFile ? (pct) => setProgress(pct) : undefined
        );
        savedEntryId = res.entry.id;
        pendingApproval = res.entry.approval_status === 'pending';
      } else if (selectedDestination.resourceType === 'experience') {
        let uploadedImageUrl: string | null = null;
        let uploadedImageId: string | null = null;
        if (imageFile) {
          const imgRes = await uploadMediaAsset(
            imageFile,
            {
              resourceType: 'experience',
              resourceId: selectedDestination.resourceId,
              expectedKind: 'image',
              title: cleanTitle || imageFile.name.replace(/\.[^.]+$/, ''),
            },
            (pct) => setProgress(pct)
          );
          uploadedImageUrl = imgRes.asset.signed_url || null;
          uploadedImageId = imgRes.asset.id;
        }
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
          audio_url: voiceAsset?.signed_url || null,
          video_url: uploadedVideoUrl,
        });
        savedEntryId = res.entry.id;
        pendingApproval = res.entry.approval_status === 'pending';
      } else {
        if (imageFile) {
          const res = await uploadAdminDayPhoto(
            dayNumber,
            imageFile,
            {
              photo_title: cleanTitle || `Day ${dayNumber}`,
              message: cleanNote,
              caption: cleanNote.slice(0, 140),
              status: 'published',
            },
            (pct) => setProgress(pct),
            selectedDestination.resourceId
          );
          savedEntryId = res.day.id;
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
      notify((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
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
                        {Array.from({ length: 24 }, (_, idx) => idx + 1).map((d) => (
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

                  {/* Media Capture Area */}
                  {(mode === 'photo' || mode === 'camera') && (
                    <div className="space-y-2">
                      <input
                        ref={galleryInputRef}
                        type="file"
                        accept="image/*,.heic,.heif,.avif,.webp"
                        onChange={(e) => {
                          handleSelectImageFile(e.target.files?.[0]);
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
                          handleSelectImageFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                      {imagePreviewUrl ? (
                        <div className="relative rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--app-border)' }}>
                          <img src={imagePreviewUrl} alt={title || 'Selected preview'} className="w-full max-h-56 object-contain bg-black/5" />
                          <button
                            type="button"
                            onClick={() => setImageFile(null)}
                            className="m-2 app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium"
                          >
                            {copy.removeFile}
                          </button>
                        </div>
                      ) : (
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
                            <span>{copy.chooseGalleryBtn}</span>
                          </button>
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
                        <span>{copy.uploading}</span>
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
