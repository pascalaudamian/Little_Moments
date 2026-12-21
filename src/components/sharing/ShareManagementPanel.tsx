import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Lock,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  fetchResourceShares,
  revokeResourceShare,
  updateResourceShare,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { createShareTranslator } from '../../lib/shareI18n';
import { copyTextSafely } from '../../lib/socialDestinations';
import type { ResourceType, SocialShareManagementDto } from '../../types/calendar';
import { useToast } from '../ToastContext';

interface ShareManagementPanelProps {
  resourceType: ResourceType;
  resourceId: string;
  selectedShareId?: string | null;
  onSelectShare?: (share: SocialShareManagementDto) => void;
  onSharesLoaded?: (shares: SocialShareManagementDto[]) => void;
  onCreateNewLink?: () => void;
  compact?: boolean;
}

export function ShareManagementPanel({
  resourceType,
  resourceId,
  selectedShareId,
  onSelectShare,
  onSharesLoaded,
  onCreateNewLink,
  compact = false,
}: ShareManagementPanelProps) {
  const { language } = useI18n();
  const st = useMemo(() => createShareTranslator(language), [language]);
  const { notify, confirm } = useToast();

  const [shares, setShares] = useState<SocialShareManagementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadShares = useCallback(async () => {
    if (!resourceId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchResourceShares(resourceType, resourceId);
      setShares(res.shares);
      onSharesLoaded?.(res.shares);
    } catch (err) {
      setError((err as Error).message || 'Unable to load share links.');
    } finally {
      setLoading(false);
    }
  }, [resourceType, resourceId, onSharesLoaded]);

  useEffect(() => {
    void loadShares();
  }, [loadShares]);

  const handleCopy = async (share: SocialShareManagementDto) => {
    if (!share.share_path) return;
    const fullUrl = `${window.location.origin}${share.share_path}`;
    const ok = await copyTextSafely(fullUrl);
    if (ok) {
      setCopiedId(share.id);
      notify(st('share.copied'), 'success');
      window.setTimeout(() => setCopiedId((prev) => (prev === share.id ? null : prev)), 2200);
    }
  };

  const handleToggleFlag = async (
    share: SocialShareManagementDto,
    field: 'show_creator_name' | 'show_cover_photo' | 'include_comments' | 'allow_media_download'
  ) => {
    if (share.status !== 'active') return;
    setBusyId(share.id);
    try {
      const res = await updateResourceShare(share.id, {
        [field]: !share[field],
      });
      setShares((prev) => prev.map((s) => (s.id === share.id ? res.share : s)));
      if (selectedShareId === share.id) {
        onSelectShare?.(res.share);
      }
      notify(st('share.settingsSaved'), 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (share: SocialShareManagementDto) => {
    const approved = await confirm({
      title: st('share.revokeBtn'),
      description: st('share.revokeConfirm'),
      confirmLabel: st('share.revokeBtn'),
      cancelLabel: st('common.cancel'),
      destructive: true,
    });
    if (!approved) return;

    setBusyId(share.id);
    try {
      const res = await revokeResourceShare(share.id);
      setShares((prev) => prev.map((s) => (s.id === share.id ? res.share : s)));
      if (selectedShareId === share.id) {
        onSelectShare?.(res.share);
      }
      notify(st('share.statusRevoked'), 'info');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs uppercase tracking-[0.14em] text-[#7D243B] font-semibold">
          {st('share.tabLinks')} ({shares.length})
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadShares()}
            aria-label="Refresh share links"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] px-2.5 py-1.5 rounded-lg border border-[#D8C5B8] bg-[#FFFDF9] text-xs font-medium text-[#5A4540] hover:bg-[#F6EDE5] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {onCreateNewLink && (
            <button
              type="button"
              onClick={onCreateNewLink}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg bg-[#7D243B] text-[#FFFDF9] text-xs font-medium hover:bg-[#651B2E] transition-colors"
            >
              {st('share.regenerateLink')}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#DFB6BE] bg-[#FDF2F4] px-3.5 py-2.5 text-xs text-[#7D243B] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#E5D4C8] bg-[#FCF8F3] p-5 text-center text-sm text-[#7A635D]">
          {st('share.manageLoading')}
        </div>
      ) : shares.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D9C5B8] bg-[#FCF8F3] p-6 text-center text-sm text-[#7A635D]">
          {st('share.manageEmpty')}
        </div>
      ) : (
        <div className="space-y-2.5">
          {shares.map((share) => {
            const isSelected = selectedShareId === share.id;
            const isActive = share.status === 'active';
            const statusTone =
              share.status === 'active'
                ? 'text-[#1D6B48] bg-[#E8F6EE] border-[#BEE2CD]'
                : share.status === 'expired'
                ? 'text-[#9A5B13] bg-[#FDF4E7] border-[#EBD1AC]'
                : 'text-[#7D243B] bg-[#FCEEEF] border-[#EAC4CA]';

            return (
              <div
                key={share.id}
                className={`rounded-2xl border transition-colors p-3.5 sm:p-4 ${
                  isSelected
                    ? 'border-[#B99162] bg-[#FFFDF9] shadow-sm'
                    : 'border-[#E6D5C8] bg-[#FCF8F3]/90 hover:border-[#D3BCAC]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border font-medium ${statusTone}`}
                      >
                        {share.status === 'active'
                          ? st('share.statusActive')
                          : share.status === 'expired'
                          ? st('share.statusExpired')
                          : st('share.statusRevoked')}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#E3D2C4] bg-[#FBF5EE] text-[#5C4640]">
                        {share.visibility === 'invite_only'
                          ? st('share.visInviteTitle')
                          : st('share.visLinkTitle')}
                      </span>
                      {share.has_password && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#DEC9B4] bg-[#FAF1E6] text-[#7D582C]">
                          <Lock className="w-3 h-3" />
                          {st('share.passProtectedBadge')}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[#7A635D]">
                        <Eye className="w-3.5 h-3.5" />
                        {st('share.viewsCount', { count: share.view_count })}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5751]">
                      <span className="font-mono text-[11px] text-[#8B726A]">
                        #{share.token_prefix}…
                      </span>
                      {share.expires_at && (
                        <span>
                          ·{' '}
                          {st('share.expiresOn', {
                            date: new Date(share.expires_at).toLocaleDateString(),
                          })}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="app-btn-row">
                    {isActive && share.share_path && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleCopy(share)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg border border-[#D4BFA8] bg-[#FFFDF9] text-xs font-medium text-[#4F3B36] hover:bg-[#F5EBE2] transition-colors"
                        >
                          {copiedId === share.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#1D6B48]" />
                              {st('share.copied')}
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              {st('share.copyLink')}
                            </>
                          )}
                        </button>
                        <a
                          href={share.share_path}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open share link"
                          className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] px-2.5 py-1.5 rounded-lg border border-[#D4BFA8] bg-[#FFFDF9] text-xs font-medium text-[#4F3B36] hover:bg-[#F5EBE2] transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </>
                    )}
                    {isActive && onSelectShare && !isSelected && (
                      <button
                        type="button"
                        onClick={() => onSelectShare(share)}
                        className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg border border-[#B99162] bg-[#FAF2E7] text-xs font-medium text-[#6C4B24] hover:bg-[#F2E4D1] transition-colors"
                      >
                        Edit
                      </button>
                    )}
                    {isActive && (
                      <button
                        type="button"
                        disabled={busyId === share.id}
                        onClick={() => void handleRevoke(share)}
                        className="inline-flex items-center justify-center gap-1 min-h-[44px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg border border-[#DFB6BE] bg-[#FDF2F4] text-xs font-medium text-[#7D243B] hover:bg-[#F9E3E7] disabled:opacity-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {busyId === share.id ? st('share.revoking') : st('share.revokeBtn')}
                      </button>
                    )}
                  </div>
                </div>

                {!compact && isActive && (
                  <div className="mt-3 pt-3 border-t border-[#ECE0D7] flex flex-wrap gap-3 text-xs text-[#5E4943]">
                    {(
                      [
                        ['show_creator_name', st('share.toggleCreatorName')],
                        ['show_cover_photo', st('share.toggleCoverPhoto')],
                        ['include_comments', st('share.toggleComments')],
                        ['allow_media_download', st('share.toggleDownload')],
                      ] as const
                    ).map(([field, label]) => (
                      <label
                        key={field}
                        className="inline-flex items-center gap-1.5 min-h-[40px] cursor-pointer select-none"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(share[field])}
                          disabled={busyId === share.id}
                          onChange={() => void handleToggleFlag(share, field)}
                          className="rounded border-[#C8B2A2] text-[#7D243B] focus:ring-[#7D243B]"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
