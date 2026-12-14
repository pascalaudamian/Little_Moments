import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { BRAND } from '../lib/brand';
import { useI18n } from '../lib/i18n';
import { getPwaStrings } from '../lib/pwaI18n';
import { usePWA } from './PWAContext';

export type PWAInstallButtonVariant =
  | 'nav'
  | 'hero'
  | 'drawer'
  | 'workspace-header'
  | 'workspace-banner';

interface PWAInstallButtonProps {
  variant?: PWAInstallButtonVariant;
  className?: string;
  compactOnMobile?: boolean;
  onActionComplete?: () => void;
}

export function PWAInstallButton({
  variant = 'workspace-header',
  className = '',
  compactOnMobile = false,
  onActionComplete,
}: PWAInstallButtonProps) {
  const {
    isInstalled,
    platform,
    isWorkspaceBannerDismissed,
    dismissWorkspaceBanner,
    triggerInstall,
  } = usePWA();
  const { language } = useI18n();
  const copy = getPwaStrings(language);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    await triggerInstall();
    onActionComplete?.();
  };

  if (variant === 'workspace-banner') {
    if (isWorkspaceBannerDismissed) return null;
    return (
      <section
        aria-label={copy.workspaceBannerTitle}
        className={`app-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${className}`}
        style={{
          borderColor: 'rgba(185, 145, 98, 0.45)',
          background:
            'linear-gradient(135deg, rgba(251, 245, 238, 0.96) 0%, rgba(255, 255, 255, 0.98) 100%)',
        }}
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'rgba(125, 36, 59, 0.1)',
              color: BRAND.palette.burgundy,
            }}
            aria-hidden="true"
          >
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold" style={{ color: 'var(--app-text)' }}>
              {copy.workspaceBannerTitle}
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--app-muted)' }}>
              {copy.workspaceBannerSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className="app-btn-primary min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{copy.workspaceBannerAction}</span>
          </button>
          <button
            type="button"
            onClick={dismissWorkspaceBanner}
            aria-label={copy.workspaceBannerDismiss}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors hover:bg-black/5"
            style={{ color: 'var(--app-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </section>
    );
  }

  if (variant === 'nav') {
    return (
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-label={copy.navButton}
        title={copy.navButton}
        className={`hidden md:inline-flex min-h-[40px] px-3 py-2 text-xs font-medium border rounded-xl items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:bg-white ${className}`}
        style={{
          borderColor: 'rgba(185, 145, 98, 0.5)',
          backgroundColor: 'rgba(255, 255, 255, 0.78)',
          color: BRAND.palette.charcoal,
        }}
      >
        <Download className="w-3.5 h-3.5 shrink-0" style={{ color: BRAND.palette.burgundy }} />
        <span>{copy.navButtonCompact}</span>
      </button>
    );
  }

  if (variant === 'drawer') {
    return (
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors hover:bg-white ${className}`}
        style={{
          borderColor: 'rgba(185, 145, 98, 0.48)',
          backgroundColor: 'rgba(255, 255, 255, 0.9)',
          color: BRAND.palette.charcoal,
        }}
      >
        <Download className="w-4 h-4 shrink-0" style={{ color: BRAND.palette.burgundy }} />
        <span>{copy.navButton}</span>
      </button>
    );
  }

  if (variant === 'hero') {
    return (
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        className={`min-h-[48px] px-5 py-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 hover:bg-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${className}`}
        style={{
          borderColor: 'rgba(125, 36, 59, 0.28)',
          backgroundColor: 'rgba(255, 255, 255, 0.85)',
          color: BRAND.palette.burgundy,
        }}
      >
        {platform === 'ios' ? (
          <Smartphone className="w-4 h-4 shrink-0" />
        ) : (
          <Download className="w-4 h-4 shrink-0" />
        )}
        <span>{copy.heroButton}</span>
      </button>
    );
  }

  // Default: workspace-header
  return (
    <button
      type="button"
      onClick={() => void handleInstallClick()}
      aria-label={copy.workspaceHeaderButton}
      title={copy.workspaceHeaderButton}
      className={`app-btn-secondary min-h-[42px] px-3 sm:px-3.5 py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${className}`}
    >
      {platform === 'ios' ? (
        <Smartphone className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
      ) : (
        <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
      )}
      <span className={compactOnMobile ? 'hidden sm:inline' : ''}>
        {copy.workspaceHeaderButton}
      </span>
    </button>
  );
}

export function OfflineIndicator({ isOnline }: { isOnline: boolean }) {
  const { language } = useI18n();
  const copy = getPwaStrings(language);

  if (isOnline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        backgroundColor: '#40312F',
        color: '#FBF5EE',
        borderColor: '#B99162',
        bottom: 'max(1rem, env(safe-area-inset-bottom))',
      }}
      className="fixed left-4 right-4 sm:right-auto z-50 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#E9D5C5]" />
      <span>{copy.offlineBanner}</span>
    </div>
  );
}
