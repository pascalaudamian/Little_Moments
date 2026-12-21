import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Film,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  Share2,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  createResourceShare,
  fetchResourceShares,
  fetchShareCrawlerPreview,
  refreshShareCrawlerPreview,
  updateResourceShare,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useOverlayBack } from '../../lib/overlayHistory';
import {
  EXPORT_CARD_PRESETS,
  renderShareCardBlob,
  triggerBlobDownload,
  type ExportCardPresetId,
} from '../../lib/shareAssetExport';
import { createShareTranslator } from '../../lib/shareI18n';
import {
  SOCIAL_DESTINATIONS,
  buildComposeText,
  buildDestinationShareUrl,
  copyTextSafely,
  isWebShareSupported,
  triggerNativeWebShare,
} from '../../lib/socialDestinations';
import type {
  ResourceType,
  SocialShareManagementDto,
  SocialSharePreviewMetadata,
  SocialShareVisibility,
} from '../../types/calendar';
import { useToast } from '../ToastContext';
import { ShareManagementPanel } from './ShareManagementPanel';
import { SocialPlatformIcon, type SocialPlatformIconId } from './SocialPlatformIcons';

export interface ShareExperienceModalProps {
  open: boolean;
  onClose: () => void;
  resourceType: ResourceType;
  resourceId: string;
  experienceSubtype: string;
  title: string;
  subtitle?: string;
  coverPhotoUrl?: string | null;
  videoUrl?: string | null;
  creatorDisplayName?: string | null;
  isCapsuleLocked?: boolean;
  capsuleOpenAt?: string | null;
  itemCount?: number;
  chapterCount?: number;
  onSwitchToInviteShare?: () => void;
}

type ModalTab = 'share' | 'privacy' | 'preview' | 'links';

export function ShareExperienceModal({
  open,
  onClose,
  resourceType,
  resourceId,
  experienceSubtype,
  title,
  subtitle = '',
  coverPhotoUrl = null,
  videoUrl = null,
  creatorDisplayName = null,
  isCapsuleLocked = false,
  capsuleOpenAt = null,
  itemCount = 0,
  chapterCount = 0,
  onSwitchToInviteShare,
}: ShareExperienceModalProps) {
  useOverlayBack('share-experience-modal', open, onClose);
  const { language } = useI18n();
  const st = useMemo(() => createShareTranslator(language), [language]);
  const { notify } = useToast();

  const [activeTab, setActiveTab] = useState<ModalTab>('share');
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeShare, setActiveShare] = useState<SocialShareManagementDto | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedGuided, setCopiedGuided] = useState(false);
  const [guidedPlatform, setGuidedPlatform] = useState<'instagram' | 'tiktok' | 'messenger' | null>(
    null
  );
  const [exportingPreset, setExportingPreset] = useState<ExportCardPresetId | null>(null);

  // Editable form state synced with activeShare
  const [customMessage, setCustomMessage] = useState('');
  const [visibility, setVisibility] = useState<SocialShareVisibility>('link');
  const [preferredLocale, setPreferredLocale] = useState<'auto' | 'en' | 'ro' | 'es' | 'fr'>('auto');
  const [passwordInput, setPasswordInput] = useState('');
  const [expirationPreset, setExpirationPreset] = useState<'never' | '7d' | '30d' | '90d'>('never');
  const [showCreatorName, setShowCreatorName] = useState(false);
  const [showCoverPhoto, setShowCoverPhoto] = useState(true);
  const [includeComments, setIncludeComments] = useState(false);
  const [allowMediaDownload, setAllowMediaDownload] = useState(false);
  const [serverPreview, setServerPreview] = useState<SocialSharePreviewMetadata | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [refreshingPreview, setRefreshingPreview] = useState(false);

  const subtypeLabel = st(`share.subtype.${experienceSubtype}`) || experienceSubtype;

  const syncFormFromShare = useCallback((share: SocialShareManagementDto) => {
    setActiveShare(share);
    setCustomMessage(share.custom_message || '');
    setVisibility(share.visibility);
    setPreferredLocale(share.preferred_locale || 'auto');
    setShowCreatorName(Boolean(share.show_creator_name));
    setShowCoverPhoto(share.show_cover_photo !== false);
    setIncludeComments(Boolean(share.include_comments));
    setAllowMediaDownload(Boolean(share.allow_media_download));
    setPasswordInput('');
    if (!share.expires_at) {
      setExpirationPreset('never');
    } else {
      const diffDays = (new Date(share.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      if (diffDays <= 10) setExpirationPreset('7d');
      else if (diffDays <= 45) setExpirationPreset('30d');
      else setExpirationPreset('90d');
    }
  }, []);

  const computeExpiresAt = (preset: 'never' | '7d' | '30d' | '90d'): string | null => {
    if (preset === 'never') return null;
    const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90;
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  };

  const handleCreateShareLink = useCallback(
    async (explicitCreate = false) => {
      if (!resourceId) return;
      setCreating(true);
      try {
        const res = await createResourceShare({
          resource_type: resourceType,
          resource_id: resourceId,
          visibility: explicitCreate ? visibility : 'link',
          custom_message: explicitCreate ? customMessage : '',
          preferred_locale:
            explicitCreate && preferredLocale !== 'auto' ? preferredLocale : null,
          show_creator_name: explicitCreate ? showCreatorName : false,
          show_cover_photo: explicitCreate ? showCoverPhoto : true,
          include_comments: explicitCreate ? includeComments : false,
          allow_media_download: explicitCreate ? allowMediaDownload : false,
          expires_at: explicitCreate ? computeExpiresAt(expirationPreset) : null,
          password: explicitCreate && passwordInput.trim() ? passwordInput.trim() : null,
        });
        syncFormFromShare(res.share);
        setServerPreview(null);
        if (explicitCreate) {
          notify(st('share.copied'), 'success');
          if (res.share.share_path) {
            void copyTextSafely(`${window.location.origin}${res.share.share_path}`);
          }
        }
      } catch (err) {
        notify((err as Error).message, 'error');
      } finally {
        setCreating(false);
      }
    },
    [
      allowMediaDownload,
      customMessage,
      expirationPreset,
      includeComments,
      notify,
      passwordInput,
      preferredLocale,
      resourceId,
      resourceType,
      showCoverPhoto,
      showCreatorName,
      st,
      syncFormFromShare,
      visibility,
    ]
  );

  useEffect(() => {
    if (!open || !resourceId) return;
    setActiveTab('share');
    setGuidedPlatform(null);
    let cancelled = false;

    const init = async () => {
      setLoading(true);
      try {
        const res = await fetchResourceShares(resourceType, resourceId);
        if (cancelled) return;
        const firstActive = res.shares.find((s) => s.status === 'active' && s.share_path);
        if (firstActive) {
          syncFormFromShare(firstActive);
        } else {
          const created = await createResourceShare({
            resource_type: resourceType,
            resource_id: resourceId,
            visibility: 'link',
            show_creator_name: false,
            show_cover_photo: true,
            include_comments: false,
            allow_media_download: false,
          });
          if (!cancelled) {
            syncFormFromShare(created.share);
          }
        }
      } catch (err) {
        if (!cancelled) {
          notify((err as Error).message, 'error');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [open, resourceType, resourceId, syncFormFromShare, notify]);

  const fullShareUrl = useMemo(() => {
    if (!activeShare?.share_path || typeof window === 'undefined') return '';
    return `${window.location.origin}${activeShare.share_path}`;
  }, [activeShare]);

  const ogImageAbsoluteUrl = useMemo(() => {
    if (!activeShare?.share_path || typeof window === 'undefined') return null;
    const rawToken = activeShare.share_path.replace(/^\/share\//, '');
    return `${window.location.origin}/api/public/share/${rawToken}/og-image`;
  }, [activeShare]);

  useEffect(() => {
    if (!open || activeTab !== 'preview' || !activeShare?.id) return;
    let cancelled = false;
    setLoadingPreview(true);
    const previewLang = preferredLocale === 'auto' ? language : preferredLocale;
    fetchShareCrawlerPreview(activeShare.id, previewLang)
      .then((res) => {
        if (!cancelled) {
          setServerPreview(res.preview);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setServerPreview(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingPreview(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, activeTab, activeShare?.id, activeShare?.updated_at, preferredLocale, language]);

  const handleRefreshPreview = async () => {
    if (!activeShare) return;
    setRefreshingPreview(true);
    try {
      const previewLang = preferredLocale === 'auto' ? language : preferredLocale;
      const res = await refreshShareCrawlerPreview(activeShare.id, previewLang);
      syncFormFromShare(res.share);
      setServerPreview(res.preview);
      notify(st('share.socialPreviewRefreshed'), 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setRefreshingPreview(false);
    }
  };

  const handleSaveSettings = async (overrideMessage?: string) => {
    if (!activeShare) return;
    setSaving(true);
    try {
      const res = await updateResourceShare(activeShare.id, {
        visibility,
        custom_message: overrideMessage ?? customMessage,
        preferred_locale: preferredLocale === 'auto' ? null : preferredLocale,
        show_creator_name: showCreatorName,
        show_cover_photo: showCoverPhoto,
        include_comments: includeComments,
        allow_media_download: allowMediaDownload,
        expires_at: computeExpiresAt(expirationPreset),
        ...(passwordInput.trim() ? { password: passwordInput.trim() } : {}),
      });
      syncFormFromShare(res.share);
      setServerPreview(null);
      notify(st('share.settingsSaved'), 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleClearPassword = async () => {
    if (!activeShare) return;
    setSaving(true);
    try {
      const res = await updateResourceShare(activeShare.id, { clear_password: true });
      syncFormFromShare(res.share);
      notify(st('share.settingsSaved'), 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!fullShareUrl) return;
    const ok = await copyTextSafely(fullShareUrl);
    if (ok) {
      setCopiedLink(true);
      notify(st('share.copied'), 'success');
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleDestinationClick = async (platform: SocialPlatformIconId) => {
    if (!fullShareUrl) return;
    if (activeShare && customMessage !== activeShare.custom_message) {
      void updateResourceShare(activeShare.id, { custom_message: customMessage })
        .then((res) => setActiveShare(res.share))
        .catch(() => {});
    }

    if (platform === 'instagram' || platform === 'tiktok') {
      setGuidedPlatform(platform);
      return;
    }

    if (platform === 'messenger') {
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      if (!isMobile) {
        setGuidedPlatform('messenger');
        return;
      }
    }

    const url = buildDestinationShareUrl(platform, {
      url: fullShareUrl,
      title,
      message: customMessage,
      ogImageUrl: showCoverPhoto ? ogImageAbsoluteUrl : null,
    });
    if (!url) return;

    if (platform === 'email') {
      window.location.href = url;
      return;
    }

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleNativeShare = async () => {
    if (!fullShareUrl) return;
    let exportFile: File | null = null;
    try {
      const card = await renderShareCardBlob({
        presetId: 'square_1_1',
        title,
        categoryLabel: subtypeLabel,
        message: customMessage,
        coverPhotoUrl: showCoverPhoto && !isCapsuleLocked ? coverPhotoUrl : null,
        creatorName: showCreatorName ? creatorDisplayName : null,
      });
      exportFile = new File([card.blob], card.filename, { type: card.mimeType });
    } catch {
      exportFile = null;
    }

    const result = await triggerNativeWebShare({
      title,
      text: customMessage || `${title} · STORYNORA`,
      url: fullShareUrl,
      file: exportFile,
    });

    if (result === 'shared') {
      notify(st('share.nativeShareSuccess'), 'success');
    } else if (result === 'unsupported') {
      await handleCopyShareUrl();
    }
  };

  const handleExportCard = async (presetId: ExportCardPresetId) => {
    setExportingPreset(presetId);
    try {
      const rendered = await renderShareCardBlob({
        presetId,
        title,
        categoryLabel: subtypeLabel,
        message: customMessage,
        coverPhotoUrl: showCoverPhoto && !isCapsuleLocked ? coverPhotoUrl : null,
        creatorName: showCreatorName ? creatorDisplayName : null,
      });
      triggerBlobDownload(rendered.blob, rendered.filename);
      notify(st('share.exportReady'), 'success');
    } catch (err) {
      notify((err as Error).message || 'Export failed.', 'error');
    } finally {
      setExportingPreset(null);
    }
  };

  const handleCopyGuidedCompose = async () => {
    if (!fullShareUrl) return;
    const text = buildComposeText(title, customMessage, fullShareUrl);
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedGuided(true);
      notify(st('share.guidedCopiedText'), 'success');
      window.setTimeout(() => setCopiedGuided(false), 2200);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#23191B]/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-experience-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full sm:max-w-4xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#DFCBBF] bg-[#FBF5EE] text-[#3B2C2A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-4 sm:px-7 py-4 sm:py-5 border-b border-[#E8D8CC] bg-[#FFFDF9]/90">
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#7D243B]">
              {st('share.modalEyebrow')}
            </div>
            <h2
              id="share-experience-modal-title"
              className="font-serif text-xl sm:text-2xl font-semibold text-[#362725]"
            >
              {st('share.modalTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#715B55] max-w-2xl">
              {st('share.modalSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={st('share.close')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-full border border-[#E2D0C3] bg-[#FBF5EE] text-[#66504B] hover:bg-[#F2E5DC] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="app-scroll-row px-4 sm:px-7 pt-2 border-b border-[#E8D8CC] bg-[#FAF3EB]">
          {(
            [
              ['share', st('share.tabDestinations'), Share2],
              ['privacy', st('share.tabPrivacy'), Shield],
              ['preview', st('share.tabPreview'), Eye],
              ['links', st('share.tabLinks'), Lock],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#7D243B] text-[#7D243B]'
                    : 'border-transparent text-[#735E58] hover:text-[#3B2C2A]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-7 py-5 space-y-6">
          {/* Experience Summary Card */}
          <div className="rounded-2xl border border-[#E5D4C7] bg-[#FFFDF9] p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-20 h-20 rounded-xl border border-[#E3D1C4] bg-[#F4E8DE] overflow-hidden shrink-0 flex items-center justify-center">
              {showCoverPhoto && coverPhotoUrl && !isCapsuleLocked ? (
                <img
                  src={coverPhotoUrl}
                  alt={title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Sparkles className="w-7 h-7 text-[#9B7242]" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#9A6F3E]">
                {subtypeLabel}
              </div>
              <div className="font-serif text-lg sm:text-xl font-semibold text-[#362725] truncate">
                {title}
              </div>
              {subtitle && (
                <div className="text-xs text-[#705B55] line-clamp-1">{subtitle}</div>
              )}
              <div className="text-xs text-[#7F6963] flex flex-wrap items-center gap-2 pt-0.5">
                {isCapsuleLocked ? (
                  <span className="text-[#7D243B] font-medium">
                    {st('share.previewLockedCapsule')}
                  </span>
                ) : (
                  <span>
                    {st('share.publicMomentsCount', { count: itemCount })}
                    {chapterCount > 0 ? ` · ${st('share.publicChaptersCount', { count: chapterCount })}` : ''}
                  </span>
                )}
              </div>
            </div>
            {fullShareUrl && (
              <a
                href={fullShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-2 rounded-xl border border-[#D8C4B4] bg-[#FBF5EE] text-xs font-medium text-[#543F3A] hover:bg-[#F3E7DC] transition-colors shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{st('share.tabPreview')}</span>
              </a>
            )}
          </div>

          {activeTab === 'share' && (
            <div className="space-y-6">
              {resourceType === 'calendar' && onSwitchToInviteShare && (
                <div className="rounded-2xl border border-[#DFC4B1] bg-[#FAF0E6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-semibold text-[#7D243B]">
                      Private Family Invitation Link Recommended
                    </p>
                    <p className="text-xs text-[#644E48]">
                      Send an invitation link (/invite/…) so family members first see the &ldquo;You&apos;re Invited!&rdquo; page and then open the full interactive Advent Calendar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onSwitchToInviteShare}
                    className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl bg-[#7D243B] text-[#FFFDF9] text-xs font-medium hover:bg-[#651B2E] transition-colors whitespace-nowrap shrink-0"
                  >
                    Create Invite Link
                  </button>
                </div>
              )}

              {/* Protected Link & Copy Bar */}
              <div className="rounded-2xl border border-[#E5D4C7] bg-[#FFFDF9] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E5751]">
                    {st('share.linkBoxLabel')}
                  </label>
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void handleCreateShareLink(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7D243B] hover:text-[#5F182B]"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${creating ? 'animate-spin' : ''}`} />
                    <span>{st('share.regenerateLink')}</span>
                  </button>
                </div>

                {loading || creating ? (
                  <div className="rounded-xl border border-[#E7D8CB] bg-[#FAF4ED] px-4 py-3 text-sm text-[#7A635D]">
                    {st('share.generatingLink')}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      readOnly
                      value={fullShareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      aria-label={st('share.linkBoxLabel')}
                      className="min-w-0 flex-1 min-h-[44px] rounded-xl border border-[#DFCEBF] bg-[#FAF4ED] px-3.5 py-2.5 text-base sm:text-sm font-mono text-[#4A3834] focus:outline-none focus:border-[#B99162]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyShareUrl()}
                        disabled={!fullShareUrl}
                        className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#7D243B] text-[#FFFDF9] text-sm font-medium hover:bg-[#651B2E] disabled:opacity-50 transition-colors"
                      >
                        {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedLink ? st('share.copied') : st('share.copyLink')}</span>
                      </button>

                      {isWebShareSupported() && (
                        <button
                          type="button"
                          onClick={() => void handleNativeShare()}
                          disabled={!fullShareUrl}
                          title={st('share.nativeShareHint')}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#C79F6E] bg-[#FAF1E4] text-[#5D4122] text-sm font-medium hover:bg-[#F2E3CE] transition-colors"
                        >
                          <SocialPlatformIcon platform="native_share" className="w-4 h-4" />
                          <span className="hidden sm:inline">{st('share.dest.native_share')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Editable Message */}
                <div className="pt-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="share-custom-message"
                      className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E5751]"
                    >
                      {st('share.messageLabel')}
                    </label>
                    {activeShare && customMessage !== activeShare.custom_message && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveSettings()}
                        className="text-xs font-medium text-[#7D243B] hover:underline"
                      >
                        {saving ? st('share.savingSettings') : st('share.saveSettings')}
                      </button>
                    )}
                  </div>
                  <textarea
                    id="share-custom-message"
                    rows={2}
                    maxLength={600}
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder={st('share.messagePlaceholder')}
                    className="w-full rounded-xl border border-[#E1D0C2] bg-[#FFFDF9] px-3.5 py-2.5 text-base sm:text-sm text-[#3B2C2A] placeholder:text-[#9D8781] focus:outline-none focus:border-[#B99162]"
                  />
                </div>
              </div>

              {/* Social Destinations Grid */}
              <div className="space-y-3">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#362725]">
                    {st('share.destinationsHeading')}
                  </h3>
                  <p className="text-xs text-[#715B55]">{st('share.destinationsSubheading')}</p>
                </div>

                <div className="grid grid-cols-2 min-[480px]:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {SOCIAL_DESTINATIONS.map((dest) => (
                    <button
                      key={dest.id}
                      type="button"
                      disabled={!fullShareUrl}
                      onClick={() => void handleDestinationClick(dest.id)}
                      className="group rounded-2xl border border-[#E5D4C7] bg-[#FFFDF9] hover:border-[#B99162] hover:shadow-sm p-3 text-left transition-all flex flex-col gap-2 disabled:opacity-50"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center ${dest.accentClass}`}
                        >
                          <SocialPlatformIcon platform={dest.id} className="w-4 h-4" />
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-[#362725] group-hover:text-[#7D243B] transition-colors">
                          {st(`share.dest.${dest.id}`)}
                        </div>
                        <div className="text-[11px] text-[#836C66] leading-tight mt-0.5">
                          {dest.support === 'guided'
                            ? st('share.mode.guided')
                            : st('share.mode.direct')}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Guided Social Flow Drawer (Instagram / TikTok / Desktop Messenger) */}
                {guidedPlatform && (
                  <div className="rounded-2xl border border-[#D4B99B] bg-[#FAF2E8] p-4 sm:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-lg bg-[#FFFDF9] border border-[#DFCBB5] flex items-center justify-center text-[#7D243B]">
                          <SocialPlatformIcon platform={guidedPlatform} className="w-4 h-4" />
                        </span>
                        <div>
                          <h4 className="font-serif text-base font-semibold text-[#362725]">
                            {st('share.guidedTitle')} · {st(`share.dest.${guidedPlatform}`)}
                          </h4>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGuidedPlatform(null)}
                        aria-label={st('share.close')}
                        className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] flex items-center justify-center p-1 rounded-lg text-[#755F59] hover:bg-[#EFE0CE] shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs sm:text-sm text-[#5A4540] leading-relaxed">
                      {guidedPlatform === 'instagram'
                        ? st('share.guidedInstagramDesc')
                        : guidedPlatform === 'tiktok'
                        ? st('share.guidedTiktokDesc')
                        : st('share.guidedMessengerDesc')}
                    </p>

                    <div className="app-btn-row pt-1">
                      <button
                        type="button"
                        onClick={() => void handleCopyGuidedCompose()}
                        className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl bg-[#7D243B] text-[#FFFDF9] text-xs font-medium hover:bg-[#651B2E]"
                      >
                        {copiedGuided ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedGuided ? st('share.guidedCopiedText') : st('share.guidedCopyText')}
                        </span>
                      </button>

                      {(guidedPlatform === 'instagram' || guidedPlatform === 'tiktok') && (
                        <button
                          type="button"
                          disabled={exportingPreset !== null}
                          onClick={() => void handleExportCard('story_9_16')}
                          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl border border-[#C8B09A] bg-[#FFFDF9] text-[#4C3833] text-xs font-medium hover:bg-[#F5E9DB]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{st('share.guidedDownloadStory')}</span>
                        </button>
                      )}

                      {guidedPlatform === 'instagram' && (
                        <button
                          type="button"
                          disabled={exportingPreset !== null}
                          onClick={() => void handleExportCard('square_1_1')}
                          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl border border-[#C8B09A] bg-[#FFFDF9] text-[#4C3833] text-xs font-medium hover:bg-[#F5E9DB]"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>{st('share.guidedDownloadSquare')}</span>
                        </button>
                      )}

                      {guidedPlatform === 'tiktok' &&
                        videoUrl &&
                        /^(\/|https?:\/\/)/i.test(videoUrl) && (
                        <a
                          href={videoUrl}
                          download
                          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl border border-[#C8B09A] bg-[#FFFDF9] text-[#4C3833] text-xs font-medium hover:bg-[#F5E9DB]"
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>{st('share.guidedVideoClip')}</span>
                        </a>
                      )}

                      <a
                        href={
                          buildDestinationShareUrl(guidedPlatform, {
                            url: fullShareUrl,
                            title,
                            message: customMessage,
                          }) || '#'
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl border border-[#C8B09A] bg-[#FFFDF9] text-[#4C3833] text-xs font-medium hover:bg-[#F5E9DB]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{st('share.guidedOpenApp')}</span>
                      </a>
                    </div>

                    {guidedPlatform === 'tiktok' && !videoUrl && (
                      <p className="text-[11px] text-[#7D6660]">{st('share.guidedNoVideo')}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Branded Visual Asset Export Strip */}
              <div className="space-y-3 pt-1">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#362725]">
                    {st('share.exportsHeading')}
                  </h3>
                  <p className="text-xs text-[#715B55]">{st('share.exportsSubheading')}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(
                    [
                      ['story_9_16', st('share.exportStory'), st('share.exportStorySize')],
                      ['square_1_1', st('share.exportSquare'), st('share.exportSquareSize')],
                      ['landscape_16_9', st('share.exportLandscape'), st('share.exportLandscapeSize')],
                      ['pinterest_2_3', st('share.exportPinterest'), st('share.exportPinterestSize')],
                    ] as Array<[ExportCardPresetId, string, string]>
                  ).map(([presetId, label, dims]) => {
                    const isBusy = exportingPreset === presetId;
                    const preset = EXPORT_CARD_PRESETS[presetId];
                    return (
                      <button
                        key={presetId}
                        type="button"
                        disabled={exportingPreset !== null}
                        onClick={() => void handleExportCard(presetId)}
                        className="min-h-[56px] rounded-2xl border border-[#E5D4C7] bg-[#FFFDF9] hover:border-[#B99162] p-3.5 text-left transition-all flex items-center justify-between gap-3 disabled:opacity-60"
                      >
                        <div>
                          <div className="text-xs font-semibold text-[#362725]">{label}</div>
                          <div className="text-[11px] text-[#836C66] mt-0.5">
                            {isBusy ? st('share.exportGenerating') : `${dims} · ${preset.width}×${preset.height}`}
                          </div>
                        </div>
                        <Download className="w-4 h-4 text-[#7D243B] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#E5D4C7] bg-[#FFFDF9] p-5 space-y-5">
                <h3 className="font-serif text-lg font-semibold text-[#362725]">
                  {st('share.privacyHeading')}
                </h3>

                {/* Visibility Selection */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E5751]">
                    {st('share.visibilityLabel')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        ['link', st('share.visLinkTitle'), st('share.visLinkDesc')],
                        ['invite_only', st('share.visInviteTitle'), st('share.visInviteDesc')],
                      ] as const
                    ).map(([val, tLabel, tDesc]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setVisibility(val)}
                        className={`rounded-2xl border p-4 text-left transition-all ${
                          visibility === val
                            ? 'border-[#7D243B] bg-[#FDF6F7]'
                            : 'border-[#E5D4C7] bg-[#FAF4ED] hover:border-[#CBB5A5]'
                        }`}
                      >
                        <div className="text-sm font-semibold text-[#362725]">{tLabel}</div>
                        <div className="text-xs text-[#705B55] mt-1">{tDesc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Passphrase & Expiration */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="share-password-input"
                      className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E5751]"
                    >
                      {st('share.passwordLabel')}
                    </label>
                    <input
                      id="share-password-input"
                      type="password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={
                        activeShare?.has_password
                          ? st('share.passwordSetHint')
                          : st('share.passwordPlaceholder')
                      }
                      className="w-full min-h-[44px] rounded-xl border border-[#E1D0C2] bg-[#FAF4ED] px-3.5 py-2.5 text-base sm:text-sm text-[#3B2C2A] focus:outline-none focus:border-[#B99162]"
                    />
                    {activeShare?.has_password && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleClearPassword()}
                        className="min-h-[36px] text-xs font-medium text-[#7D243B] hover:underline"
                      >
                        {st('share.passwordClear')}
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="share-expiration-select"
                      className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E5751]"
                    >
                      {st('share.expiresLabel')}
                    </label>
                    <select
                      id="share-expiration-select"
                      value={expirationPreset}
                      onChange={(e) =>
                        setExpirationPreset(e.target.value as 'never' | '7d' | '30d' | '90d')
                      }
                      className="w-full min-h-[44px] rounded-xl border border-[#E1D0C2] bg-[#FAF4ED] px-3.5 py-2.5 text-base sm:text-sm text-[#3B2C2A] focus:outline-none focus:border-[#B99162]"
                    >
                      <option value="never">{st('share.expNever')}</option>
                      <option value="7d">{st('share.exp7d')}</option>
                      <option value="30d">{st('share.exp30d')}</option>
                      <option value="90d">{st('share.exp90d')}</option>
                    </select>
                  </div>
                </div>

                {/* Social Preview Language Selector */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="share-preview-locale-select"
                    className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E5751]"
                  >
                    {st('share.previewLocaleLabel')}
                  </label>
                  <select
                    id="share-preview-locale-select"
                    data-testid="share-preview-locale-select"
                    value={preferredLocale}
                    onChange={(e) =>
                      setPreferredLocale(e.target.value as 'auto' | 'en' | 'ro' | 'es' | 'fr')
                    }
                    className="w-full sm:max-w-xs min-h-[44px] rounded-xl border border-[#E1D0C2] bg-[#FAF4ED] px-3.5 py-2.5 text-base sm:text-sm text-[#3B2C2A] focus:outline-none focus:border-[#B99162]"
                  >
                    <option value="auto">{st('share.previewLocaleAuto')}</option>
                    <option value="en">English (EN)</option>
                    <option value="ro">Română (RO)</option>
                    <option value="es">Español (ES)</option>
                    <option value="fr">Français (FR)</option>
                  </select>
                  <p className="text-[11px] text-[#7A635D] leading-relaxed">
                    {st('share.previewLocaleHint')}
                  </p>
                </div>

                {/* Boolean Privacy Checkboxes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {(
                    [
                      [showCreatorName, setShowCreatorName, st('share.toggleCreatorName')],
                      [showCoverPhoto, setShowCoverPhoto, st('share.toggleCoverPhoto')],
                      [includeComments, setIncludeComments, st('share.toggleComments')],
                      [allowMediaDownload, setAllowMediaDownload, st('share.toggleDownload')],
                    ] as Array<[boolean, (v: boolean) => void, string]>
                  ).map(([checked, setter, label]) => (
                    <label
                      key={label}
                      className="flex items-center gap-3 rounded-xl border border-[#E7D7CB] bg-[#FCF8F3] px-3.5 py-3 text-sm text-[#42322F] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setter(e.target.checked)}
                        className="rounded border-[#C8B2A2] text-[#7D243B] focus:ring-[#7D243B]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={saving || !activeShare}
                    onClick={() => void handleSaveSettings()}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7D243B] text-[#FFFDF9] text-sm font-medium hover:bg-[#651B2E] disabled:opacity-50 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    <span>{saving ? st('share.savingSettings') : st('share.saveSettings')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="space-y-5">
              {/* Server-Computed Social Link Preview Card */}
              <div
                data-testid="social-link-preview-card"
                className="rounded-2xl border border-[#DFCBBF] bg-[#FFFDF9] p-4 sm:p-5 space-y-4 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <h4 className="font-serif text-lg font-semibold text-[#362725]">
                      {st('share.socialPreviewHeading')}
                    </h4>
                    <p className="text-xs text-[#715B55]">{st('share.socialPreviewHint')}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {serverPreview && (
                      <span className="inline-flex items-center rounded-lg border border-[#E1D0C2] bg-[#FAF4ED] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6E5751]">
                        {serverPreview.locale.toUpperCase()} · {st('share.socialPreviewDims')}
                      </span>
                    )}
                    <button
                      type="button"
                      data-testid="refresh-social-preview-btn"
                      disabled={refreshingPreview || loadingPreview || !activeShare}
                      onClick={() => void handleRefreshPreview()}
                      className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C8B09A] bg-[#FBF5EE] text-xs font-medium text-[#543F3A] hover:bg-[#F2E5DA] disabled:opacity-50 transition-colors"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${refreshingPreview ? 'animate-spin' : ''}`}
                      />
                      <span>
                        {refreshingPreview
                          ? st('share.socialPreviewRefreshing')
                          : st('share.socialPreviewRefresh')}
                      </span>
                    </button>
                  </div>
                </div>

                {loadingPreview ? (
                  <div className="rounded-xl border border-[#E7D8CB] bg-[#FAF4ED] px-4 py-8 text-center text-xs text-[#7A635D]">
                    {st('share.socialPreviewLoading')}
                  </div>
                ) : serverPreview ? (
                  <div className="space-y-3">
                    {serverPreview.isProtectedOrUnavailable && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-[#DFC8B4] bg-[#FAF2E7] px-3.5 py-2.5 text-xs text-[#6E4D28]">
                        <Shield className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{st('share.socialPreviewProtectedNote')}</span>
                      </div>
                    )}

                    <div className="max-w-xl overflow-hidden rounded-2xl border border-[#DECBBF] bg-[#F7F1EB]">
                      <div className="relative aspect-[1200/630] bg-[#EFE3D7] overflow-hidden">
                        <img
                          src={serverPreview.ogImageUrl}
                          alt={serverPreview.ogImageAlt}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3.5 sm:p-4 bg-[#FFFDF9] border-t border-[#E8D8CC] space-y-1">
                        <div className="text-[11px] uppercase tracking-[0.1em] font-semibold text-[#8A6D5E] truncate">
                          {(() => {
                            try {
                              return new URL(serverPreview.canonicalUrl).host;
                            } catch {
                              return 'STORYNORA';
                            }
                          })()}
                        </div>
                        <div className="font-serif text-base sm:text-lg font-semibold text-[#362725] leading-snug line-clamp-2">
                          {serverPreview.title}
                        </div>
                        <p className="text-xs text-[#6E5A55] leading-relaxed line-clamp-2">
                          {serverPreview.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                      <p className="text-[11px] text-[#7A635D] leading-relaxed">
                        {st('share.socialPreviewMetaNote')}
                      </p>
                      <a
                        href={serverPreview.metaDebuggerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-xl border border-[#D8C4B4] bg-[#FBF5EE] text-xs font-medium text-[#7D243B] hover:bg-[#F3E7DC] transition-colors shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{st('share.socialPreviewMetaDebugger')}</span>
                      </a>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="rounded-xl border border-[#E5D4C7] bg-[#FFFDF9] px-4 py-3 text-xs text-[#6B5650]">
                {st('share.previewHint')}
              </div>

              <div className="rounded-3xl border border-[#DFCBBF] bg-[#FFFDF9] p-6 sm:p-8 text-center space-y-5 shadow-sm">
                <div className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#7D243B]">
                  {st('share.publicBrandTag')}
                </div>

                {showCoverPhoto && coverPhotoUrl && !isCapsuleLocked && (
                  <div className="max-w-md mx-auto rounded-2xl overflow-hidden border border-[#E5D4C7] aspect-[16/10]">
                    <img src={coverPhotoUrl} alt={title} className="w-full h-full object-cover" />
                  </div>
                )}

                <div className="space-y-2 max-w-xl mx-auto">
                  <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9A6F3E]">
                    {subtypeLabel}
                  </div>
                  <h4 className="font-serif text-2xl sm:text-3xl font-semibold text-[#362725]">
                    {title}
                  </h4>
                  {showCreatorName && creatorDisplayName && (
                    <div className="text-xs text-[#7B655F]">
                      {st('share.publicCreatedBy', { name: creatorDisplayName })}
                    </div>
                  )}
                  {customMessage.trim() && (
                    <blockquote className="rounded-2xl border border-[#ECE0D7] bg-[#FBF5EE] px-4 py-3 text-sm italic text-[#54403C]">
                      “{customMessage.trim()}”
                    </blockquote>
                  )}
                </div>

                {isCapsuleLocked ? (
                  <div className="max-w-md mx-auto rounded-2xl border border-[#DFC8B4] bg-[#FAF2E7] p-4 text-xs text-[#6E4D28]">
                    <Lock className="w-5 h-5 mx-auto mb-1.5" />
                    <div className="font-semibold">{st('share.publicSealedTitle')}</div>
                    {capsuleOpenAt && (
                      <div className="mt-1">
                        {st('share.publicOpensOn', {
                          date: new Date(capsuleOpenAt).toLocaleDateString(),
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap justify-center gap-3 text-xs text-[#6F5A54]">
                    <span>{st('share.publicMomentsCount', { count: itemCount })}</span>
                    {includeComments && <span>· {st('share.publicCommentsHeading')}</span>}
                    {allowMediaDownload && <span>· {st('share.publicDownloadMedia')}</span>}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'links' && (
            <ShareManagementPanel
              resourceType={resourceType}
              resourceId={resourceId}
              selectedShareId={activeShare?.id || null}
              onSelectShare={(share) => syncFormFromShare(share)}
              onCreateNewLink={() => void handleCreateShareLink(true)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
