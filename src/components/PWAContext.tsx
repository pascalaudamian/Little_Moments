import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getWebPushCapability, type WebPushCapability } from '../lib/pwaPush';
import { PWAUpdatePrompt } from './PWAUpdatePrompt';

const PWAInstallGuideModal = lazy(() =>
  import('./PWAInstallGuideModal').then((m) => ({ default: m.PWAInstallGuideModal }))
);

export interface DeferredInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PwaPlatform = 'ios' | 'android' | 'desktop';
export type PwaGuideMode = 'ios' | 'desktop' | 'android' | null;

function guideModeForPlatform(platform: PwaPlatform): Exclude<PwaGuideMode, null> {
  if (platform === 'ios') return 'ios';
  if (platform === 'android') return 'android';
  return 'desktop';
}

export interface PlatformDetectionResult {
  platform: PwaPlatform;
  isSafariIOS: boolean;
}

const BANNER_DISMISSED_STORAGE_KEY = 'sn_pwa_ws_banner_dismissed_v1';

export function detectPlatformInfo(userAgent: string, maxTouchPoints = 0): PlatformDetectionResult {
  const ua = userAgent || '';
  const isIPhoneOrIPad =
    /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  if (isIPhoneOrIPad) {
    const isThirdPartyIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
    const isSafariEngine = /Safari/i.test(ua);
    return {
      platform: 'ios',
      isSafariIOS: isSafariEngine && !isThirdPartyIosBrowser,
    };
  }
  if (/Android/i.test(ua)) {
    return {
      platform: 'android',
      isSafariIOS: false,
    };
  }
  return {
    platform: 'desktop',
    isSafariIOS: false,
  };
}

export function isStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  const matchStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return matchStandalone || iosStandalone;
}

interface PWAContextValue {
  isInstalled: boolean;
  isOnline: boolean;
  platform: PwaPlatform;
  isSafariIOS: boolean;
  canPromptNatively: boolean;
  guideMode: PwaGuideMode;
  openGuide: (mode?: Exclude<PwaGuideMode, null>) => void;
  closeGuide: () => void;
  triggerInstall: () => Promise<'accepted' | 'dismissed' | 'guide'>;
  isWorkspaceBannerDismissed: boolean;
  dismissWorkspaceBanner: () => void;
  updateAvailable: boolean;
  isApplyingUpdate: boolean;
  hasActiveBusyOperation: boolean;
  beginBusyOperation: () => () => void;
  applyAppUpdate: () => boolean;
  dismissUpdatePrompt: () => void;
  pushCapability: WebPushCapability;
}

const PWAContext = createContext<PWAContextValue>({
  isInstalled: false,
  isOnline: true,
  platform: 'desktop',
  isSafariIOS: false,
  canPromptNatively: false,
  guideMode: null,
  openGuide: () => {},
  closeGuide: () => {},
  triggerInstall: async () => 'guide',
  isWorkspaceBannerDismissed: false,
  dismissWorkspaceBanner: () => {},
  updateAvailable: false,
  isApplyingUpdate: false,
  hasActiveBusyOperation: false,
  beginBusyOperation: () => () => {},
  applyAppUpdate: () => false,
  dismissUpdatePrompt: () => {},
  pushCapability: {
    supported: false,
    permission: 'unsupported',
    hasServiceWorker: false,
    hasPushManager: false,
    configuredServerEndpoint: false,
  },
});

export function PWAProvider({ children }: { children: ReactNode }) {
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isStandaloneDisplayMode());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [deferredPrompt, setDeferredPrompt] = useState<DeferredInstallPromptEvent | null>(null);
  const [guideMode, setGuideMode] = useState<PwaGuideMode>(null);
  const [isWorkspaceBannerDismissed, setIsWorkspaceBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BANNER_DISMISSED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const [busyCount, setBusyCount] = useState(0);
  const userRequestedUpdateRef = useRef(false);

  const platformInfo = useMemo(() => {
    if (typeof navigator === 'undefined') {
      return { platform: 'desktop' as PwaPlatform, isSafariIOS: false };
    }
    return detectPlatformInfo(navigator.userAgent, navigator.maxTouchPoints || 0);
  }, []);

  const pushCapability = useMemo(() => getWebPushCapability(), []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as DeferredInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setGuideMode(null);
    };

    const displayMediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplayModeChange = () => {
      if (isStandaloneDisplayMode()) {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    displayMediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      displayMediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !import.meta.env.PROD) {
      return;
    }

    let cancelled = false;
    let currentRegistration: ServiceWorkerRegistration | null = null;
    let onUpdateFound: (() => void) | null = null;

    const handleControllerChange = () => {
      if (!userRequestedUpdateRef.current) return;
      userRequestedUpdateRef.current = false;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    const registerWorker = async () => {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        if (cancelled) return;
        currentRegistration = reg;

        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
          setUpdateDismissed(false);
        }

        onUpdateFound = () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (cancelled) return;
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(reg.waiting || installing);
              setUpdateDismissed(false);
            }
          });
        };

        reg.addEventListener('updatefound', onUpdateFound);
      } catch {
        // Ignore service worker registration errors silently on unsupported hosts
      }
    };

    if (document.readyState === 'complete') {
      void registerWorker();
    } else {
      window.addEventListener('load', () => void registerWorker(), { once: true });
    }

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      if (currentRegistration && onUpdateFound) {
        currentRegistration.removeEventListener('updatefound', onUpdateFound);
      }
    };
  }, []);

  const openGuide = useCallback(
    (mode?: Exclude<PwaGuideMode, null>) => {
      setGuideMode(mode || guideModeForPlatform(platformInfo.platform));
    },
    [platformInfo.platform]
  );

  const closeGuide = useCallback(() => {
    setGuideMode(null);
  }, []);

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'guide'> => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        setDeferredPrompt(null);
        if (choice.outcome === 'accepted') {
          setIsInstalled(true);
          return 'accepted';
        }
        return 'dismissed';
      } catch {
        setDeferredPrompt(null);
      }
    }
    setGuideMode(guideModeForPlatform(platformInfo.platform));
    return 'guide';
  }, [deferredPrompt, platformInfo.platform]);

  const dismissWorkspaceBanner = useCallback(() => {
    setIsWorkspaceBannerDismissed(true);
    try {
      localStorage.setItem(BANNER_DISMISSED_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const beginBusyOperation = useCallback(() => {
    setBusyCount((prev) => prev + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setBusyCount((prev) => Math.max(0, prev - 1));
    };
  }, []);

  const applyAppUpdate = useCallback((): boolean => {
    if (!waitingWorker || busyCount > 0) {
      return false;
    }
    userRequestedUpdateRef.current = true;
    setIsApplyingUpdate(true);
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    return true;
  }, [waitingWorker, busyCount]);

  const dismissUpdatePrompt = useCallback(() => {
    setUpdateDismissed(true);
  }, []);

  const value = useMemo<PWAContextValue>(
    () => ({
      isInstalled,
      isOnline,
      platform: platformInfo.platform,
      isSafariIOS: platformInfo.isSafariIOS,
      canPromptNatively: Boolean(deferredPrompt),
      guideMode,
      openGuide,
      closeGuide,
      triggerInstall,
      isWorkspaceBannerDismissed,
      dismissWorkspaceBanner,
      updateAvailable: Boolean(waitingWorker) && !updateDismissed,
      isApplyingUpdate,
      hasActiveBusyOperation: busyCount > 0,
      beginBusyOperation,
      applyAppUpdate,
      dismissUpdatePrompt,
      pushCapability,
    }),
    [
      isInstalled,
      isOnline,
      platformInfo.platform,
      platformInfo.isSafariIOS,
      deferredPrompt,
      guideMode,
      openGuide,
      closeGuide,
      triggerInstall,
      isWorkspaceBannerDismissed,
      dismissWorkspaceBanner,
      waitingWorker,
      updateDismissed,
      isApplyingUpdate,
      busyCount,
      beginBusyOperation,
      applyAppUpdate,
      dismissUpdatePrompt,
      pushCapability,
    ]
  );

  return (
    <PWAContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>{guideMode ? <PWAInstallGuideModal /> : null}</Suspense>
      <PWAUpdatePrompt />
    </PWAContext.Provider>
  );
}

export function usePWA(): PWAContextValue {
  return useContext(PWAContext);
}
