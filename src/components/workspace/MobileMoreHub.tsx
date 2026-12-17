import {
  AlertTriangle,
  ChevronRight,
  Download,
  HardDrive,
  LogOut,
  Paintbrush,
  ShieldCheck,
  Smartphone,
  UserCog,
} from 'lucide-react';
import type { EntitlementSnapshot, UserProfile } from '../../types/calendar';
import type { AdminTab } from '../admin/AdminSidebar';
import { useI18n } from '../../lib/i18n';
import { getMobileCopy } from '../../lib/mobileI18n';
import { openCookieSettings } from '../../lib/privacyConsent';
import { formatStorageBytes, getStorageStatusPresentation } from '../../lib/storageFormat';
import { AccessibilityTrigger } from '../AccessibilityMenu';
import { LanguageDropdown } from '../LanguageDropdown';
import { usePWA } from '../PWAContext';

interface MobileMoreHubProps {
  user: UserProfile;
  entitlements?: EntitlementSnapshot | null;
  onNavigateTab: (tab: AdminTab) => void;
  onLogout: () => void;
}

function getInitials(name?: string, email?: string): string {
  const source = (name || email || 'SN').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function MobileMoreHub({
  user,
  entitlements,
  onNavigateTab,
  onLogout,
}: MobileMoreHubProps) {
  const { language } = useI18n();
  const copy = getMobileCopy(language).moreHub;
  const { isInstalled, openGuide } = usePWA();
  const isPlatformAdmin = user.role === 'admin';

  const used = Math.max(0, entitlements?.storage_used_bytes || 0);
  const limit = Math.max(1, entitlements?.storage_limit_bytes || 1_073_741_824);
  const pct = Math.min(100, Math.round((used / limit) * 1000) / 10);
  const level =
    pct >= 100 ? 'exceeded' : pct >= 90 ? 'critical' : pct >= 75 ? 'warning' : 'normal';
  const storageStatus = getStorageStatusPresentation(level, Math.max(0, limit - used));

  return (
    <div data-testid="mobile-more-hub" className="space-y-5 max-w-2xl mx-auto">
      <div className="pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <h1
          className="font-serif-display text-3xl sm:text-4xl font-medium"
          style={{ color: 'var(--app-text)' }}
        >
          {copy.title}
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
          {copy.subtitle}
        </p>
      </div>

      {/* Account Summary Card */}
      <button
        type="button"
        onClick={() => onNavigateTab('account')}
        className="w-full app-card p-4 flex items-center justify-between gap-3 text-left min-h-[68px]"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="w-12 h-12 rounded-full font-serif-display text-base font-medium flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: 'var(--app-primary-soft)',
              color: 'var(--app-primary)',
              borderColor: 'var(--app-border)',
            }}
          >
            {getInitials(user.full_name, user.email)}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
              {user.full_name || copy.accountCardTitle}
            </p>
            <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
              {user.email}
            </p>
            <p className="text-xs font-medium mt-0.5 flex items-center gap-1" style={{ color: 'var(--app-primary)' }}>
              <UserCog className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.accountCardAction}</span>
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--app-muted)' }} />
      </button>

      {/* Storage & Monthly Exports Meter */}
      {entitlements && (
        <div
          className="app-card p-4 space-y-3"
          style={{ backgroundColor: 'var(--app-surface)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <HardDrive className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <span className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                {copy.storageTitle}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab(isPlatformAdmin ? 'admin-storage' : 'account')}
              className="min-h-[44px] px-2 text-xs font-medium shrink-0"
              style={{ color: 'var(--app-primary)' }}
            >
              {copy.storageManage} →
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs tabular-nums">
              <span style={{ color: 'var(--app-text)' }}>
                {formatStorageBytes(used)} / {formatStorageBytes(limit)} ({pct}% {copy.storageUsedOf})
              </span>
              <span style={{ color: 'var(--app-muted)' }}>
                PDF {entitlements.exports_this_month}/{entitlements.exports_limit_month}
              </span>
            </div>
            <div className="w-full h-2 rounded-full overflow-hidden bg-black/10">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, pct)}%`,
                  backgroundColor: storageStatus.barColor,
                }}
              />
            </div>
            {level !== 'normal' && (
              <p
                className="text-xs font-medium flex items-center gap-1"
                style={{ color: storageStatus.textColor }}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{storageStatus.label}</span>
              </p>
            )}
          </div>
        </div>
      )}

      {/* Platform Admin Brand Studio */}
      {isPlatformAdmin && (
        <button
          type="button"
          onClick={() => onNavigateTab('brand-studio')}
          className="w-full app-card p-4 flex items-center justify-between gap-3 text-left min-h-[60px]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--app-primary-soft)', color: 'var(--app-primary)' }}
            >
              <Paintbrush className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                {copy.brandStudioTitle}
              </p>
              <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                {copy.brandStudioSubtitle}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--app-muted)' }} />
        </button>
      )}

      {/* Language, Accessibility & Privacy Controls */}
      <div className="app-card p-4 space-y-3">
        <div className="space-y-1.5">
          <p className="text-xs font-medium" style={{ color: 'var(--app-muted)' }}>
            {copy.languageLabel}
          </p>
          <LanguageDropdown id="mobile-more-language-select" fullWidth />
        </div>

        <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--app-border)' }}>
          <p className="text-xs font-medium" style={{ color: 'var(--app-muted)' }}>
            {copy.accessibilityTitle}
          </p>
          <AccessibilityTrigger fullWidth />
        </div>

        <div className="pt-2 border-t" style={{ borderColor: 'var(--app-border)' }}>
          <button
            type="button"
            onClick={() => openCookieSettings()}
            className="w-full min-h-[48px] py-2 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <div className="min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                  {copy.privacyCookiesTitle}
                </p>
                <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                  {copy.privacyCookiesSubtitle}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--app-muted)' }} />
          </button>
        </div>
      </div>

      {/* App Install & Signed Android TWA APK */}
      <div className="app-card divide-y overflow-hidden" style={{ borderColor: 'var(--app-border)' }}>
        {!isInstalled && (
          <button
            type="button"
            onClick={() => openGuide()}
            className="w-full p-4 flex items-center justify-between gap-3 text-left min-h-[60px]"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <div className="min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                  {copy.installPwaTitle}
                </p>
                <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                  {copy.installPwaSubtitle}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--app-muted)' }} />
          </button>
        )}

        <a
          href="/downloads/storynora-latest.apk"
          download="storynora-latest.apk"
          className="w-full p-4 flex items-center justify-between gap-3 text-left min-h-[60px]"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Download className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <div className="min-w-0">
              <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                {copy.androidApkTitle}
              </p>
              <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                {copy.androidApkSubtitle}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--app-muted)' }} />
        </a>
      </div>

      {/* Sign Out */}
      <button
        type="button"
        onClick={onLogout}
        className="w-full app-btn-secondary min-h-[48px] px-4 py-2.5 text-sm font-medium flex items-center justify-center gap-2"
      >
        <LogOut className="w-4 h-4 shrink-0" />
        <span>{copy.signOutBtn}</span>
      </button>
    </div>
  );
}
