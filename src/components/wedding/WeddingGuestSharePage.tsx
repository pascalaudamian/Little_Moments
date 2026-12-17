import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Heart,
  ImagePlus,
  Loader2,
  MessageSquareHeart,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  AlertCircle,
} from 'lucide-react';
import type { WeddingGuestSharePublicInfo } from '../../types/calendar';
import {
  fetchPublicWeddingShare,
  submitPublicWeddingGuestContribution,
} from '../../lib/api';
import { BrandMark } from '../BrandMark';
import { GoldenMemoryThread } from '../brand/GoldenMemoryThread';
import { BRAND } from '../../lib/brand';
import { LanguageDropdown } from '../LanguageDropdown';
import { AccessibilityTrigger } from '../AccessibilityMenu';

interface QueuedGuestPhoto {
  id: string;
  file: File;
  previewUrl: string;
  caption: string;
  status: 'ready' | 'uploading' | 'uploaded' | 'error';
  errorMsg?: string;
}

interface WeddingGuestSharePageProps {
  token: string;
  onNavigateHome: () => void;
}

export function WeddingGuestSharePage({ token, onNavigateHome }: WeddingGuestSharePageProps) {
  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState<WeddingGuestSharePublicInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [photos, setPhotos] = useState<QueuedGuestPhoto[]>([]);
  const [guestName, setGuestName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [wishMessage, setWishMessage] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    message: string;
    uploadedPhotoCount: number;
    approvalStatus: string;
    hasMessage: boolean;
  } | null>(null);

  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const wishSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    fetchPublicWeddingShare(token)
      .then((res) => {
        if (!active) return;
        setInfo(res.info);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError((err as Error).message || 'This wedding sharing link is unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
    // Only cleanup on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addSelectedFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const maxMb = info?.max_file_size_mb || 15;
    const maxBytes = maxMb * 1024 * 1024;
    const next: QueuedGuestPhoto[] = [];

    for (const file of Array.from(fileList)) {
      if (photos.length + next.length >= 12) break;
      const oversized = file.size > maxBytes;
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        caption: '',
        status: oversized ? 'error' : 'ready',
        errorMsg: oversized ? `Exceeds ${maxMb} MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB)` : undefined,
      });
    }
    setPhotos((prev) => [...prev, ...next]);
    setSubmitError(null);
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const updatePhotoCaption = (id: string, caption: string) => {
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, caption } : p)));
  };

  const submitBatch = async (targetPhotos: QueuedGuestPhoto[], includeWish: boolean) => {
    if (!info?.active) return;
    setSubmitError(null);

    if (!consentAccepted) {
      setSubmitError('Please confirm permission to share these photos and wishes with the couple.');
      return;
    }

    const readyPhotos = targetPhotos.filter((p) => p.status !== 'error' && p.status !== 'uploaded');
    const cleanWish = info.allow_messages ? wishMessage.trim() : '';

    if (readyPhotos.length === 0 && (!includeWish || !cleanWish)) {
      const hasErrors = targetPhotos.some((p) => p.status === 'error');
      setSubmitError(
        hasErrors
          ? 'Please remove oversized/invalid files or write a wedding wish before submitting.'
          : 'Please add at least one photograph or write a wedding wish.'
      );
      return;
    }

    if (!isAnonymous && !info.allow_anonymous && !guestName.trim()) {
      setSubmitError('Please enter your name so the couple knows who shared this moment.');
      return;
    }

    setSubmitting(true);
    setUploadProgress(5);
    const readyIds = new Set(readyPhotos.map((p) => p.id));
    setPhotos((prev) =>
      prev.map((p) => (readyIds.has(p.id) ? { ...p, status: 'uploading', errorMsg: undefined } : p))
    );

    try {
      const formData = new FormData();
      formData.append('guestName', isAnonymous ? '' : guestName.trim());
      formData.append('isAnonymous', String(isAnonymous));
      formData.append('message', includeWish ? cleanWish : '');
      formData.append('consentAccepted', 'true');
      formData.append(
        'captions',
        JSON.stringify(readyPhotos.map((p) => p.caption.trim()))
      );
      for (const item of readyPhotos) {
        formData.append('photos', item.file, item.file.name || 'wedding-photo.jpg');
      }

      const res = await submitPublicWeddingGuestContribution(token, formData, (pct) => {
        setUploadProgress(pct);
      });

      setPhotos((prev) =>
        prev.map((p) => (readyIds.has(p.id) ? { ...p, status: 'uploaded', errorMsg: undefined } : p))
      );
      setConfirmation({
        message: res.message,
        uploadedPhotoCount: res.uploadedPhotoCount,
        approvalStatus: res.approvalStatus,
        hasMessage: Boolean(includeWish && cleanWish),
      });
    } catch (err) {
      const errMsg = (err as Error).message || 'Upload failed. Please try again.';
      setSubmitError(errMsg);
      setPhotos((prev) =>
        prev.map((p) =>
          readyIds.has(p.id)
            ? { ...p, status: 'error', errorMsg: 'Failed to upload — tap Retry below' }
            : p
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const retryFailedPhoto = async (photo: QueuedGuestPhoto) => {
    const maxBytes = (info?.max_file_size_mb || 15) * 1024 * 1024;
    if (photo.file.size > maxBytes) {
      setSubmitError(`"${photo.file.name}" exceeds the ${info?.max_file_size_mb || 15} MB limit.`);
      return;
    }
    const resetPhoto: QueuedGuestPhoto = { ...photo, status: 'ready', errorMsg: undefined };
    setPhotos((prev) => prev.map((p) => (p.id === photo.id ? resetPhoto : p)));
    await submitBatch([resetPhoto], false);
  };

  const resetForMore = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPhotos([]);
    setWishMessage('');
    setUploadProgress(0);
    setSubmitError(null);
    setConfirmation(null);
  };

  if (loading) {
    return (
      <div
        className="min-h-[100dvh] flex flex-col items-center justify-center p-6 text-center"
        style={{ backgroundColor: '#FBF7F1', color: '#403632' }}
      >
        <Loader2 className="w-7 h-7 animate-spin mb-3" style={{ color: '#7D243B' }} />
        <p className="font-serif-display text-2xl">Opening Wedding Guestbook...</p>
      </div>
    );
  }

  if (loadError || !info || !info.active) {
    const status = info?.status || 'not_found';
    const title =
      status === 'expired'
        ? 'Guest Photo Uploads Have Closed'
        : status === 'revoked'
        ? 'Sharing Link Revoked'
        : status === 'disabled'
        ? 'Guest Photo Sharing Is Paused'
        : 'Wedding Sharing Link Unavailable';
    const detailText =
      status === 'expired'
        ? 'The upload window for this wedding celebration has ended. Thank you for celebrating together!'
        : status === 'revoked'
        ? 'The couple has refreshed or revoked this QR link. Please scan the newest card at the reception.'
        : status === 'disabled'
        ? 'The couple has temporarily paused guest uploads for this event.'
        : loadError || 'This link may be expired or incorrect. Please check the QR code and try again.';

    return (
      <div
        className="min-h-[100dvh] flex items-center justify-center p-5"
        style={{ backgroundColor: '#FBF7F1', color: '#403632' }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-8 text-center space-y-4 shadow-sm"
          style={{ backgroundColor: '#FFFFFF', borderColor: 'rgba(216, 184, 173, 0.6)' }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'rgba(125, 36, 59, 0.08)', color: '#7D243B' }}
          >
            <Heart className="w-6 h-6" />
          </div>
          <h1 className="font-serif-display text-3xl font-medium">{title}</h1>
          <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
            {detailText}
          </p>
          <button
            type="button"
            onClick={onNavigateHome}
            className="min-h-[44px] px-5 py-2 rounded-xl border text-xs font-medium"
            style={{
              backgroundColor: BRAND.palette.ivory,
              borderColor: 'rgba(185, 145, 98, 0.55)',
              color: BRAND.palette.charcoal,
            }}
          >
            Visit STORYNORA
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-[100dvh] pb-24 sm:pb-12"
      style={{ backgroundColor: BRAND.palette.ivory, color: BRAND.palette.charcoal }}
    >
      {/* Warm Ivory Header Bar */}
      <header
        className="border-b px-4 py-3 flex items-center justify-between gap-3"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
          borderColor: 'rgba(185, 145, 98, 0.35)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark variant="compact" tone="burgundy" size="sm" allowStacked={false} />
          <span className="hidden sm:inline text-xs truncate" style={{ color: BRAND.palette.muted }}>
            Private Wedding Guestbook
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <LanguageDropdown id="wedding-share-language-select" compactOnMobile />
          <AccessibilityTrigger compact />
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="max-w-xl mx-auto px-4 pt-6 space-y-6 focus:outline-none">
        {/* Wedding Welcome Card */}
        <section
          className="rounded-2xl border overflow-hidden shadow-sm"
          style={{ backgroundColor: '#FFFFFF', borderColor: 'rgba(216, 184, 173, 0.55)' }}
        >
          {info.cover_photo_url && (
            <div className="aspect-[16/9] w-full overflow-hidden bg-black/5">
              <img
                src={info.cover_photo_url}
                alt={info.couple_names || 'Wedding Celebration'}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-6 text-center space-y-3">
            {(info.couple_names || info.wedding_date) && (
              <p className="text-xs font-medium uppercase tracking-widest" style={{ color: '#9E7D4F' }}>
                {[info.couple_names, info.wedding_date].filter(Boolean).join(' · ')}
              </p>
            )}
            <h1 className="font-serif-display text-3xl sm:text-4xl font-medium leading-tight">
              Share the Love. Capture the Moments.
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
              {info.welcome_message ||
                'Your photos and wishes help us remember every beautiful moment of this special day.'}
            </p>

            <GoldenMemoryThread variant="divider" opacity={0.55} className="my-2" />

            {/* Primary Mobile Quick CTAs */}
            <div className="pt-2 grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => libraryInputRef.current?.click()}
                className="min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-medium text-white flex items-center justify-center gap-2"
                style={{ backgroundColor: '#7D243B' }}
              >
                <Upload className="w-4 h-4" />
                <span>Upload Photos</span>
              </button>
              {info.allow_messages && (
                <button
                  type="button"
                  onClick={() =>
                    wishSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border text-sm font-medium flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: '#FBF7F1',
                    borderColor: 'rgba(216, 184, 173, 0.75)',
                    color: '#403632',
                  }}
                >
                  <MessageSquareHeart className="w-4 h-4" style={{ color: '#7D243B' }} />
                  <span>Leave a Wish</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {confirmation ? (
          <section
            className="rounded-2xl border p-7 text-center space-y-4 shadow-sm"
            style={{ backgroundColor: '#FFFFFF', borderColor: 'rgba(216, 184, 173, 0.6)' }}
          >
            <div
              className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center"
              style={{ backgroundColor: 'rgba(46, 125, 50, 0.1)', color: '#2E7D32' }}
            >
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="font-serif-display text-3xl font-medium">Thank You for Sharing!</h2>
            <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
              {confirmation.message}
            </p>
            <p className="text-xs tabular-nums" style={{ color: '#9E7D4F' }}>
              {confirmation.uploadedPhotoCount} photo{confirmation.uploadedPhotoCount === 1 ? '' : 's'} uploaded
              {confirmation.hasMessage ? ' · Personal wish saved' : ''}
            </p>
            <button
              type="button"
              onClick={resetForMore}
              className="min-h-[46px] px-6 py-2.5 rounded-xl text-sm font-medium text-white inline-flex items-center gap-2"
              style={{ backgroundColor: '#7D243B' }}
            >
              <ImagePlus className="w-4 h-4" />
              <span>Share More Photos &amp; Wishes</span>
            </button>
          </section>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitBatch(photos, true);
            }}
            className="space-y-5"
          >
            {/* Photo Selector */}
            <section
              className="rounded-2xl border p-5 space-y-4 shadow-sm"
              style={{ backgroundColor: '#FFFFFF', borderColor: 'rgba(216, 184, 173, 0.55)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif-display text-2xl font-medium">Wedding Photographs</h2>
                  <p className="text-xs mt-0.5 tabular-nums" style={{ color: '#6B5E58' }}>
                    Up to 12 photos · Max {info.max_file_size_mb} MB each ·{' '}
                    {info.allowed_formats.map((f) => f.toUpperCase()).join(', ')}
                  </p>
                </div>
                <span className="text-xs font-medium tabular-nums" style={{ color: '#7D243B' }}>
                  {photos.length}/12
                </span>
              </div>

              <input
                ref={libraryInputRef}
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => {
                  addSelectedFiles(e.target.files);
                  e.target.value = '';
                }}
                className="sr-only"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  addSelectedFiles(e.target.files);
                  e.target.value = '';
                }}
                className="sr-only"
              />

              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => libraryInputRef.current?.click()}
                  className="min-h-[48px] px-3 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: '#FBF7F1',
                    borderColor: 'rgba(216, 184, 173, 0.8)',
                    color: '#403632',
                  }}
                >
                  <ImagePlus className="w-4 h-4" style={{ color: '#7D243B' }} />
                  <span>Photo Library</span>
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[48px] px-3 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: '#FBF7F1',
                    borderColor: 'rgba(216, 184, 173, 0.8)',
                    color: '#403632',
                  }}
                >
                  <Camera className="w-4 h-4" style={{ color: '#7D243B' }} />
                  <span>Take Photo</span>
                </button>
              </div>

              {photos.length > 0 && (
                <div className="space-y-3 pt-1">
                  {photos.map((photo, index) => (
                    <div
                      key={photo.id}
                      className="rounded-xl border p-3 flex gap-3 items-start"
                      style={{
                        backgroundColor: '#FBF7F1',
                        borderColor:
                          photo.status === 'error'
                            ? '#D93848'
                            : photo.status === 'uploaded'
                            ? '#2E7D32'
                            : 'rgba(216, 184, 173, 0.6)',
                      }}
                    >
                      <img
                        src={photo.previewUrl}
                        alt={`Selected wedding photo ${index + 1}`}
                        className="w-16 h-16 min-[380px]:w-20 min-[380px]:h-20 rounded-lg object-cover shrink-0 bg-black/5"
                      />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-medium truncate">
                            {photo.file.name || `Photo ${index + 1}`}
                          </p>
                          <button
                            type="button"
                            onClick={() => removePhoto(photo.id)}
                            aria-label="Remove photo"
                            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg flex items-center justify-center hover:text-rose-700 shrink-0"
                            style={{ color: '#6B5E58' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={photo.caption}
                          disabled={photo.status === 'uploaded' || submitting}
                          onChange={(e) => updatePhotoCaption(photo.id, e.target.value)}
                          placeholder="Optional caption (e.g. First dance!)"
                          className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg border text-base sm:text-xs bg-white"
                          style={{ borderColor: 'rgba(216, 184, 173, 0.7)' }}
                        />
                        {photo.status === 'error' && (
                          <div className="flex items-center justify-between gap-2 text-xs text-rose-700">
                            <span className="flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{photo.errorMsg || 'Failed to upload'}</span>
                            </span>
                            {!photo.errorMsg?.includes('MB limit') && (
                              <button
                                type="button"
                                onClick={() => void retryFailedPhoto(photo)}
                                className="inline-flex items-center gap-1 font-medium underline shrink-0"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Retry</span>
                              </button>
                            )}
                          </div>
                        )}
                        {photo.status === 'uploaded' && (
                          <p className="text-xs text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Uploaded</span>
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Guest Name & Personal Wish */}
            <section
              ref={wishSectionRef}
              className="rounded-2xl border p-5 space-y-4 shadow-sm"
              style={{ backgroundColor: '#FFFFFF', borderColor: 'rgba(216, 184, 173, 0.55)' }}
            >
              <h2 className="font-serif-display text-2xl font-medium">
                Your Name &amp; Wedding Wish
              </h2>

              {info.allow_anonymous && (
                <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    style={{ accentColor: '#7D243B' }}
                  />
                  <span>Share anonymously as &ldquo;Wedding Guest&rdquo;</span>
                </label>
              )}

              {!isAnonymous && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Your Name {info.allow_anonymous ? '(Optional)' : '*'}
                  </label>
                  <input
                    type="text"
                    required={!info.allow_anonymous}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g. Aunt Elena & Uncle Marco"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-base sm:text-sm"
                      style={{
                        backgroundColor: '#FBF7F1',
                        borderColor: 'rgba(216, 184, 173, 0.7)',
                      }}
                    />
                  </div>
                )}

                {info.allow_messages && (
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Personal Wish for the Couple (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={wishMessage}
                      onChange={(e) => setWishMessage(e.target.value)}
                      placeholder="Wishing you a lifetime of laughter, sunlit mornings, and joy..."
                      className="w-full px-3.5 py-2.5 rounded-xl border text-base sm:text-sm"
                    style={{
                      backgroundColor: '#FBF7F1',
                      borderColor: 'rgba(216, 184, 173, 0.7)',
                    }}
                  />
                </div>
              )}

              <label
                className="flex items-start gap-2.5 p-3 rounded-xl border text-xs leading-relaxed cursor-pointer"
                style={{
                  backgroundColor: '#FBF7F1',
                  borderColor: 'rgba(216, 184, 173, 0.55)',
                  color: '#5B4E48',
                }}
              >
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 shrink-0"
                  style={{ accentColor: '#7D243B' }}
                />
                <span>
                  <strong className="font-medium" style={{ color: '#403632' }}>
                    Private Guestbook Consent:
                  </strong>{' '}
                  I confirm I have permission to share these photos and wishes with the couple for their private Wedding Keepsake.
                </span>
              </label>

              {submitting && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span>Uploading keepsakes...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden bg-black/10">
                    <div
                      className="h-full transition-all duration-200"
                      style={{ width: `${uploadProgress}%`, backgroundColor: '#7D243B' }}
                    />
                  </div>
                </div>
              )}

              {submitError && (
                <div
                  className="rounded-xl border p-3 text-xs flex items-start gap-2"
                  style={{
                    backgroundColor: 'rgba(217, 56, 72, 0.06)',
                    borderColor: 'rgba(217, 56, 72, 0.35)',
                    color: '#9F1D2C',
                  }}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-medium text-white flex items-center justify-center gap-2 disabled:opacity-55"
                style={{ backgroundColor: '#7D243B' }}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sharing With the Couple...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Send Photos &amp; Wishes</span>
                  </>
                )}
              </button>
            </section>
          </form>
        )}
      </main>
    </div>
  );
}
