import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  Printer,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  WeddingAllowedImageFormat,
  WeddingGuestShareSettings,
  WeddingQrPaperFormat,
  WeddingShareTemplateId,
} from '../../types/calendar';
import {
  downloadWeddingQrCard,
  fetchQrCodeDataUrl,
  fetchWeddingShareSettings,
  generateWeddingShareToken,
  revokeWeddingShareToken,
  updateWeddingShareSettings,
  uploadWeddingShareCover,
} from '../../lib/api';
import { useToast } from '../ToastContext';

const FORMAT_OPTIONS: Array<{ id: WeddingAllowedImageFormat; label: string }> = [
  { id: 'jpeg', label: 'JPEG' },
  { id: 'png', label: 'PNG' },
  { id: 'webp', label: 'WEBP' },
  { id: 'heic', label: 'HEIC/HEIF' },
  { id: 'avif', label: 'AVIF' },
  { id: 'gif', label: 'GIF' },
  { id: 'bmp', label: 'BMP' },
  { id: 'tiff', label: 'TIFF' },
];

const TEMPLATE_CARDS: Array<{
  id: WeddingShareTemplateId;
  name: string;
  desc: string;
  bg: string;
  border: string;
  titleColor: string;
  accent: string;
  bandBg?: string;
}> = [
  {
    id: 'minimal-elegant',
    name: 'Template A — Minimal Elegant',
    desc: 'Warm archival ivory with fine champagne gold borders',
    bg: '#FBF8F3',
    border: '#C4A477',
    titleColor: '#2E2420',
    accent: '#9E7D4F',
  },
  {
    id: 'romantic',
    name: 'Template B — Romantic',
    desc: 'Soft blush parchment with burgundy heirloom framing',
    bg: '#FDF7F6',
    border: '#7D243B',
    titleColor: '#4A1826',
    accent: '#7D243B',
  },
  {
    id: 'modern-celebration',
    name: 'Template C — Modern Celebration',
    desc: 'Deep espresso editorial header with champagne crest',
    bg: '#FAF7F2',
    border: '#2C2220',
    titleColor: '#FAF7F2',
    accent: '#C4A477',
    bandBg: '#2C2220',
  },
];

interface WeddingShareSettingsPanelProps {
  experienceId: string;
  weddingTitle: string;
  weddingDate: string | null;
  onPreviewGuestPage?: (sharePath: string) => void;
}

export function WeddingShareSettingsPanel({
  experienceId,
  weddingTitle,
  weddingDate,
  onPreviewGuestPage,
}: WeddingShareSettingsPanelProps) {
  const { notify, confirm } = useToast();

  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<WeddingGuestShareSettings | null>(null);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [rotatingToken, setRotatingToken] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [downloadingOutput, setDownloadingOutput] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Editable form state
  const [enabled, setEnabled] = useState(false);
  const [closesAt, setClosesAt] = useState('');
  const [maxMb, setMaxMb] = useState(15);
  const [allowedFormats, setAllowedFormats] = useState<WeddingAllowedImageFormat[]>([
    'jpeg',
    'png',
    'webp',
    'heic',
    'avif',
  ]);
  const [allowMessages, setAllowMessages] = useState(true);
  const [allowAnonymous, setAllowAnonymous] = useState(true);
  const [requireApproval, setRequireApproval] = useState(true);
  const [showCoupleNames, setShowCoupleNames] = useState(true);
  const [showWeddingDate, setShowWeddingDate] = useState(true);
  const [showCoverPhoto, setShowCoverPhoto] = useState(true);
  const [coupleNamesDisplay, setCoupleNamesDisplay] = useState(weddingTitle);
  const [welcomeMessage, setWelcomeMessage] = useState(
    'Your photos and wishes help us remember every beautiful moment of this special day.'
  );
  const [qrTemplate, setQrTemplate] = useState<WeddingShareTemplateId>('minimal-elegant');
  const [qrFormat, setQrFormat] = useState<WeddingQrPaperFormat>('a4');

  const syncFromSettings = (s: WeddingGuestShareSettings) => {
    setSettings(s);
    setEnabled(s.enabled);
    setClosesAt(s.closes_at ? s.closes_at.slice(0, 16) : '');
    setMaxMb(s.max_file_size_mb);
    setAllowedFormats(s.allowed_formats);
    setAllowMessages(s.allow_messages);
    setAllowAnonymous(s.allow_anonymous);
    setRequireApproval(s.require_approval);
    setShowCoupleNames(s.show_couple_names);
    setShowWeddingDate(s.show_wedding_date);
    setShowCoverPhoto(s.show_cover_photo);
    setCoupleNamesDisplay(s.couple_names_display || weddingTitle);
    setWelcomeMessage(s.welcome_message);
    setQrTemplate(s.qr_template);
    setQrFormat(s.qr_paper_format);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchWeddingShareSettings(experienceId)
      .then((res) => {
        if (active) syncFromSettings(res.settings);
      })
      .catch((err) => {
        if (active) notify((err as Error).message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [experienceId]);

  const fullShareUrl =
    settings?.share_path && typeof window !== 'undefined'
      ? `${window.location.origin}${settings.share_path}`
      : '';

  useEffect(() => {
    if (!fullShareUrl) {
      setQrPreviewUrl(null);
      return;
    }
    let active = true;
    fetchQrCodeDataUrl(fullShareUrl)
      .then((r) => {
        if (active) setQrPreviewUrl(r.dataUrl);
      })
      .catch(() => {
        if (active) setQrPreviewUrl(null);
      });
    return () => {
      active = false;
    };
  }, [fullShareUrl]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (allowedFormats.length === 0) {
      notify('Select at least one allowed image format.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await updateWeddingShareSettings(experienceId, {
        enabled,
        closes_at: closesAt ? new Date(closesAt).toISOString() : null,
        max_file_size_mb: maxMb,
        allowed_formats: allowedFormats,
        allow_messages: allowMessages,
        allow_anonymous: allowAnonymous,
        require_approval: requireApproval,
        show_couple_names: showCoupleNames,
        show_wedding_date: showWeddingDate,
        show_cover_photo: showCoverPhoto,
        couple_names_display: coupleNamesDisplay.trim(),
        welcome_message: welcomeMessage.trim(),
        qr_template: qrTemplate,
        qr_paper_format: qrFormat,
      });
      syncFromSettings(res.settings);
      notify('Guest photo sharing settings saved.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateToken = async (isRegenerate: boolean) => {
    if (isRegenerate) {
      const ok = await confirm({
        title: 'Regenerate Wedding QR Code?',
        description:
          'Previously printed QR codes will immediately stop working and a brand-new secure link will be created.',
        confirmLabel: 'Regenerate Link',
        destructive: true,
      });
      if (!ok) return;
    }
    setRotatingToken(true);
    try {
      const res = await generateWeddingShareToken(experienceId);
      syncFromSettings(res.settings);
      notify(isRegenerate ? 'New QR sharing link generated.' : 'Wedding QR link ready.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setRotatingToken(false);
    }
  };

  const handleRevokeToken = async () => {
    const ok = await confirm({
      title: 'Revoke Guest Sharing Link?',
      description:
        'Guests will no longer be able to scan or upload photos with the existing QR link until you generate a new one.',
      confirmLabel: 'Revoke Link',
      destructive: true,
    });
    if (!ok) return;
    setRotatingToken(true);
    try {
      const res = await revokeWeddingShareToken(experienceId);
      syncFromSettings(res.settings);
      notify('Guest sharing link revoked.', 'info');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setRotatingToken(false);
    }
  };

  const handleUploadCover = async (file?: File) => {
    if (!file) return;
    setUploadingCover(true);
    try {
      const res = await uploadWeddingShareCover(experienceId, file);
      syncFromSettings(res.settings);
      notify('Guest welcome cover photo updated.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleRemoveCover = async () => {
    setUploadingCover(true);
    try {
      const res = await updateWeddingShareSettings(experienceId, { remove_cover_photo: true });
      syncFromSettings(res.settings);
      notify('Cover photo removed.', 'info');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleDownload = async (output: 'qr-png' | 'card-png' | 'card-pdf') => {
    setDownloadingOutput(output);
    try {
      const blob = await downloadWeddingQrCard(experienceId, {
        template: qrTemplate,
        format: qrFormat,
        output,
      });
      const ext = output === 'card-pdf' ? 'pdf' : 'png';
      const suffix = output === 'qr-png' ? 'qr-code' : `qr-${qrFormat}`;
      const slug = (coupleNamesDisplay || weddingTitle || 'wedding')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug || 'wedding'}-${suffix}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      notify(
        output === 'qr-png'
          ? 'QR code PNG downloaded.'
          : output === 'card-pdf'
          ? 'Print-ready QR card PDF downloaded.'
          : 'Print-ready QR card PNG downloaded.',
        'success'
      );
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setDownloadingOutput(null);
    }
  };

  const toggleFormat = (fmt: WeddingAllowedImageFormat) => {
    setAllowedFormats((prev) =>
      prev.includes(fmt) ? prev.filter((x) => x !== fmt) : [...prev, fmt]
    );
  };

  const activeTemplateMeta =
    TEMPLATE_CARDS.find((t) => t.id === qrTemplate) || TEMPLATE_CARDS[0];

  if (loading) {
    return (
      <div className="app-card p-10 flex items-center justify-center gap-2 text-sm" style={{ color: 'var(--app-muted)' }}>
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading Guest Photo Sharing settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Link & QR Control Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 app-card p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                  Guest Photo Sharing (QR)
                </h2>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                Guests scan a unique, cryptographically secure QR code on reception tables to upload photos and wishes straight into your Family Wishes &amp; Guestbook.
              </p>
            </div>
            <label
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer shrink-0"
              style={{
                borderColor: enabled ? 'var(--app-primary)' : 'var(--app-border)',
                backgroundColor: enabled ? 'var(--app-primary-soft)' : 'var(--app-background)',
                color: 'var(--app-text)',
              }}
            >
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                style={{ accentColor: 'var(--app-primary)' }}
              />
              <span>{enabled ? 'Guest Sharing Enabled' : 'Sharing Paused'}</span>
            </label>
          </div>

          {/* Token & URL Controls */}
          {settings?.has_token && fullShareUrl ? (
            <div
              className="rounded-xl border p-4 space-y-3"
              style={{ borderColor: 'var(--app-primary)', backgroundColor: 'var(--app-background)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                  Active Event QR Upload Link
                </span>
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  Token ID: {settings.token_prefix || 'qr'}...
                </span>
              </div>
              <p className="text-xs break-all select-all font-mono" style={{ color: 'var(--app-text)' }}>
                {fullShareUrl}
              </p>
              <div className="app-btn-row">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(fullShareUrl);
                    setCopied(true);
                    notify('Guest upload link copied.', 'success');
                    window.setTimeout(() => setCopied(false), 2000);
                  }}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Guest URL'}</span>
                </button>
                {onPreviewGuestPage && settings.share_path && (
                  <button
                    type="button"
                    onClick={() => onPreviewGuestPage(settings.share_path!)}
                    className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Preview Guest Page</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={rotatingToken}
                  onClick={() => void handleGenerateToken(true)}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerate QR</span>
                </button>
                <button
                  type="button"
                  disabled={rotatingToken}
                  onClick={() => void handleRevokeToken()}
                  className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Revoke Link</span>
                </button>
              </div>
            </div>
          ) : (
            <div
              className="rounded-xl border p-5 text-center space-y-3"
              style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
            >
              <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                {settings?.token_revoked_at
                  ? 'Previous QR sharing link was revoked.'
                  : 'No active Guest QR link generated yet.'}
              </p>
              <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--app-muted)' }}>
                Generate a unique event QR token so wedding guests can upload photos and personal wishes without seeing internal IDs or other private albums.
              </p>
              <button
                type="button"
                disabled={rotatingToken}
                onClick={() => void handleGenerateToken(false)}
                className="app-btn-primary min-h-[42px] px-5 py-2 text-xs font-medium inline-flex items-center gap-2"
              >
                <QrCode className="w-4 h-4" />
                <span>{rotatingToken ? 'Generating...' : 'Generate Unique Wedding QR Code'}</span>
              </button>
            </div>
          )}

          {/* Settings Form */}
          <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-5 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Couple Display Name</label>
                <input
                  type="text"
                  value={coupleNamesDisplay}
                  onChange={(e) => setCoupleNamesDisplay(e.target.value)}
                  placeholder="e.g. Clara & Lucas"
                  className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Optional Upload Closing Date</label>
                <input
                  type="datetime-local"
                  value={closesAt}
                  onChange={(e) => setClosesAt(e.target.value)}
                  className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Guest Welcome Message</label>
              <textarea
                rows={2}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                className="app-input w-full px-3 py-2 text-base sm:text-sm"
              />
            </div>

            {/* Cover Photo for Guest Page */}
            <div
              className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
            >
              <div className="flex items-center gap-3">
                {settings?.cover_photo_url ? (
                  <img
                    src={settings.cover_photo_url}
                    alt="Wedding guest page cover"
                    className="w-16 h-12 rounded-lg object-cover border"
                    style={{ borderColor: 'var(--app-border)' }}
                  />
                ) : (
                  <div
                    className="w-16 h-12 rounded-lg border flex items-center justify-center"
                    style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                  >
                    <ImagePlus className="w-4 h-4" />
                  </div>
                )}
                <div>
                  <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                    Guest Welcome Cover Photograph
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    Shown on /wedding-share page only when enabled below
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{uploadingCover ? 'Uploading...' : 'Upload Cover'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingCover}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleUploadCover(f);
                    }}
                    className="sr-only"
                  />
                </label>
                {settings?.cover_photo_url && (
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => void handleRemoveCover()}
                    aria-label="Remove cover photo"
                    className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl border flex items-center justify-center hover:text-rose-700"
                    style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Maximum File Size ({maxMb} MB)
                </label>
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={maxMb}
                  onChange={(e) => setMaxMb(Number(e.target.value))}
                  className="w-full"
                  style={{ accentColor: 'var(--app-primary)' }}
                />
                <div className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  <span>1 MB</span>
                  <span>20 MB max</span>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium mb-1.5">Allowed Image Formats</span>
                <div className="flex flex-wrap gap-1.5">
                  {FORMAT_OPTIONS.map((fmt) => {
                    const checked = allowedFormats.includes(fmt.id);
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => toggleFormat(fmt.id)}
                        className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors"
                        style={
                          checked
                            ? {
                                backgroundColor: 'var(--app-primary-soft)',
                                borderColor: 'var(--app-primary)',
                                color: 'var(--app-primary)',
                              }
                            : {
                                backgroundColor: 'var(--app-surface)',
                                borderColor: 'var(--app-border)',
                                color: 'var(--app-muted)',
                              }
                        }
                      >
                        {fmt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  style={{ accentColor: 'var(--app-primary)' }}
                />
                <span>Require owner/editor approval before publishing</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowMessages}
                  onChange={(e) => setAllowMessages(e.target.checked)}
                  style={{ accentColor: 'var(--app-primary)' }}
                />
                <span>Allow guests to include wishes &amp; notes</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAnonymous}
                  onChange={(e) => setAllowAnonymous(e.target.checked)}
                  style={{ accentColor: 'var(--app-primary)' }}
                />
                <span>Allow anonymous guest submissions</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCoupleNames}
                  onChange={(e) => setShowCoupleNames(e.target.checked)}
                  style={{ accentColor: 'var(--app-primary)' }}
                />
                <span>Show couple&apos;s names on public guest page</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showWeddingDate}
                  onChange={(e) => setShowWeddingDate(e.target.checked)}
                  style={{ accentColor: 'var(--app-primary)' }}
                />
                <span>Show wedding date on public guest page</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCoverPhoto}
                  onChange={(e) => setShowCoverPhoto(e.target.checked)}
                  style={{ accentColor: 'var(--app-primary)' }}
                />
                <span>Show cover photograph on public guest page</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="app-btn-primary w-full sm:w-auto justify-center min-h-[44px] sm:min-h-[42px] px-6 py-2 text-xs font-medium inline-flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving Settings...' : 'Save Guest Sharing Settings'}</span>
            </button>
          </form>
        </div>

        {/* Right Column: Print-Ready QR Card Designer */}
        <div className="lg:col-span-5 app-card p-4 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b" style={{ borderColor: 'var(--app-border)' }}>
            <Printer className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              Print-Ready QR Card Studio
            </h3>
          </div>

          <div className="space-y-3">
            <span className="block text-xs font-medium">Card Template</span>
            <div className="space-y-2">
              {TEMPLATE_CARDS.map((tpl) => {
                const active = qrTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setQrTemplate(tpl.id)}
                    className="w-full text-left rounded-xl border p-3 transition-colors"
                    style={{
                      borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                      backgroundColor: active ? 'var(--app-primary-soft)' : 'var(--app-background)',
                    }}
                  >
                    <p className="text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                      {tpl.name}
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--app-muted)' }}>
                      {tpl.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium mb-1.5">Print Paper Size</span>
            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
              {(
                [
                  { id: 'a4', label: 'A4 Poster (Print)' },
                  { id: 'table-card', label: '5×7 Table Card' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQrFormat(opt.id)}
                  className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium"
                  style={
                    qrFormat === opt.id
                      ? {
                          backgroundColor: 'var(--app-primary)',
                          borderColor: 'var(--app-primary)',
                          color: '#FFFFFF',
                        }
                      : {
                          backgroundColor: 'var(--app-surface)',
                          borderColor: 'var(--app-border)',
                          color: 'var(--app-text)',
                        }
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Print Card Preview */}
          <div
            className="rounded-2xl border overflow-hidden shadow-sm mx-auto w-full max-w-[300px]"
            style={{
              backgroundColor: activeTemplateMeta.bg,
              borderColor: activeTemplateMeta.border,
              borderWidth: '2px',
            }}
          >
            {activeTemplateMeta.bandBg && (
              <div
                className="px-4 py-4 text-center"
                style={{ backgroundColor: activeTemplateMeta.bandBg }}
              >
                <p className="text-[9px] uppercase tracking-[0.2em]" style={{ color: activeTemplateMeta.accent }}>
                  Capture the Celebration
                </p>
                <p
                  className="font-serif-display text-xl mt-1"
                  style={{ color: activeTemplateMeta.titleColor }}
                >
                  {coupleNamesDisplay || weddingTitle}
                </p>
                {weddingDate && (
                  <p className="text-[10px] mt-0.5" style={{ color: '#E5D3B8' }}>
                    {weddingDate}
                  </p>
                )}
              </div>
            )}

            <div className="p-5 text-center space-y-3">
              {!activeTemplateMeta.bandBg && (
                <div>
                  <p className="text-[9px] uppercase tracking-[0.2em]" style={{ color: activeTemplateMeta.accent }}>
                    {qrTemplate === 'romantic'
                      ? 'With Love From Every Guest'
                      : 'Share the Love · Capture the Moments'}
                  </p>
                  <p
                    className="font-serif-display text-2xl mt-1"
                    style={{ color: activeTemplateMeta.titleColor }}
                  >
                    {coupleNamesDisplay || weddingTitle}
                  </p>
                  {weddingDate && (
                    <p className="text-[11px]" style={{ color: '#6D6057' }}>
                      {weddingDate}
                    </p>
                  )}
                </div>
              )}

              {/* High-contrast unobstructed QR Box */}
              <div
                className="mx-auto w-36 h-36 bg-white rounded-xl border p-2.5 flex items-center justify-center"
                style={{ borderColor: activeTemplateMeta.border }}
              >
                {qrPreviewUrl ? (
                  <img
                    src={qrPreviewUrl}
                    alt="Wedding Guest Share QR Code"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center space-y-1" style={{ color: '#8A7B72' }}>
                    <QrCode className="w-8 h-8 mx-auto opacity-50" />
                    <span className="text-[10px] block">Generate QR link to preview</span>
                  </div>
                )}
              </div>

              <p
                className="font-serif-display text-sm font-semibold"
                style={{
                  color:
                    qrTemplate === 'modern-celebration'
                      ? '#2E2420'
                      : activeTemplateMeta.titleColor,
                }}
              >
                Scan to Share Photos &amp; Wishes
              </p>
              <p className="text-[10px] leading-relaxed" style={{ color: '#6D6057' }}>
                {welcomeMessage}
              </p>
              <p className="text-[8px] tracking-[0.2em] pt-1" style={{ color: activeTemplateMeta.accent }}>
                {qrFormat === 'table-card' ? '5×7 TABLE CARD' : 'A4 PRINT FORMAT'}
              </p>
            </div>
          </div>

          {/* Download Buttons */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={Boolean(downloadingOutput) || !settings?.has_token}
              onClick={() => void handleDownload('card-png')}
              className="app-btn-primary w-full min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 disabled:opacity-45"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloadingOutput === 'card-png'
                  ? 'Rendering Print PNG...'
                  : 'Download Print-Ready QR Card (PNG)'}
              </span>
            </button>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(downloadingOutput) || !settings?.has_token}
                onClick={() => void handleDownload('card-pdf')}
                className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-45"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {downloadingOutput === 'card-pdf' ? 'Rendering...' : 'Print Card PDF'}
                </span>
              </button>
              <button
                type="button"
                disabled={Boolean(downloadingOutput) || !settings?.has_token}
                onClick={() => void handleDownload('qr-png')}
                className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-45"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>
                  {downloadingOutput === 'qr-png' ? 'Rendering...' : 'Standard QR PNG'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
