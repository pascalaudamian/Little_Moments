import { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { BRAND } from '../lib/brand';

interface PWAInstallButtonProps {
  canInstallApp?: boolean;
  onInstallApp?: () => Promise<void> | void;
  className?: string;
}

export function PWAInstallButton({
  canInstallApp = false,
  onInstallApp,
  className = '',
}: PWAInstallButtonProps) {
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);
    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));
  }, []);

  if (isInstalled) return null;

  if (canInstallApp && onInstallApp) {
    return (
      <button
        type="button"
        onClick={() => void onInstallApp()}
        className={`app-btn-secondary min-h-[42px] px-4 py-2 text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
        <span>Install {BRAND.shortName}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`app-btn-secondary min-h-[42px] px-4 py-2 text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="app-surface w-full max-w-sm p-6 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                  Install {BRAND.shortName}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center"
                  style={{ color: 'var(--app-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                1. Tap the <strong style={{ color: 'var(--app-text)' }}>Share</strong> button in Safari.
                <br />
                2. Scroll down and tap{' '}
                <strong style={{ color: 'var(--app-text)' }}>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="app-btn-primary w-full min-h-[42px] text-xs font-medium"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator({ isOnline }: { isOnline: boolean }) {
  if (isOnline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium shadow-lg"
      style={{
        backgroundColor: '#40312F',
        color: '#FBF5EE',
        borderColor: '#B99162',
      }}
    >
      <WifiOff className="w-3.5 h-3.5 text-[#E9D5C5]" />
      <span>Offline Mode — Reconnect to sync family updates</span>
    </div>
  );
}
