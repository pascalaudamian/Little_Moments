import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export interface AccessibilityPreferences {
  reducedMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
  readableFont: boolean;
  strongFocus: boolean;
}

const DEFAULT_PREFERENCES: AccessibilityPreferences = {
  reducedMotion: false,
  highContrast: false,
  largeText: false,
  readableFont: false,
  strongFocus: false,
};

const STORAGE_KEY = 'storynora_accessibility_v1';

export interface AccessibilityContextValue {
  preferences: AccessibilityPreferences;
  systemReducedMotion: boolean;
  effectiveReducedMotion: boolean;
  activeCount: number;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  togglePreference: (key: keyof AccessibilityPreferences) => void;
  setPreference: (key: keyof AccessibilityPreferences, value: boolean) => void;
  resetPreferences: () => void;
  jumpToElement: (elementId: string, announcement?: string) => boolean;
  jumpToMain: () => void;
  announce: (message: string) => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue>({
  preferences: DEFAULT_PREFERENCES,
  systemReducedMotion: false,
  effectiveReducedMotion: false,
  activeCount: 0,
  menuOpen: false,
  setMenuOpen: () => {},
  togglePreference: () => {},
  setPreference: () => {},
  resetPreferences: () => {},
  jumpToElement: () => false,
  jumpToMain: () => {},
  announce: () => {},
});

function loadStoredPreferences(): AccessibilityPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPreferences>;
    return {
      reducedMotion: Boolean(parsed.reducedMotion),
      highContrast: Boolean(parsed.highContrast),
      largeText: Boolean(parsed.largeText),
      readableFont: Boolean(parsed.readableFont),
      strongFocus: Boolean(parsed.strongFocus),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<AccessibilityPreferences>(loadStoredPreferences);
  const [menuOpen, setMenuOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [systemReducedMotion, setSystemReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setSystemReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // ignore storage quota errors
    }

    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.toggle('a11y-reduced-motion', preferences.reducedMotion);
    root.classList.toggle('a11y-high-contrast', preferences.highContrast);
    root.classList.toggle('a11y-large-text', preferences.largeText);
    root.classList.toggle('a11y-readable-font', preferences.readableFont);
    root.classList.toggle('a11y-strong-focus', preferences.strongFocus);
  }, [preferences]);

  const announce = useCallback((message: string) => {
    setAnnouncement('');
    window.requestAnimationFrame(() => {
      setAnnouncement(message);
    });
  }, []);

  const setPreference = useCallback(
    (key: keyof AccessibilityPreferences, value: boolean) => {
      setPreferences((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const togglePreference = useCallback(
    (key: keyof AccessibilityPreferences) => {
      setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    []
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
  }, []);

  const effectiveReducedMotion = preferences.reducedMotion || systemReducedMotion;

  const jumpToElement = useCallback(
    (elementId: string, label?: string): boolean => {
      if (typeof document === 'undefined') return false;
      const el = document.getElementById(elementId);
      if (!el) return false;

      el.scrollIntoView({
        behavior: effectiveReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });

      const hadTabIndex = el.hasAttribute('tabindex');
      if (!hadTabIndex) {
        el.setAttribute('tabindex', '-1');
      }
      el.focus({ preventScroll: true });

      if (label) {
        announce(label);
      }
      return true;
    },
    [announce, effectiveReducedMotion]
  );

  const jumpToMain = useCallback(() => {
    if (!jumpToElement('main-content', 'Moved focus to main content')) {
      const main = document.querySelector('main');
      if (main instanceof HTMLElement) {
        if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
        main.scrollIntoView({ behavior: effectiveReducedMotion ? 'auto' : 'smooth', block: 'start' });
        main.focus({ preventScroll: true });
        announce('Moved focus to main content');
      }
    }
  }, [announce, effectiveReducedMotion, jumpToElement]);

  const activeCount = useMemo(
    () => Object.values(preferences).filter(Boolean).length,
    [preferences]
  );

  const value = useMemo<AccessibilityContextValue>(
    () => ({
      preferences,
      systemReducedMotion,
      effectiveReducedMotion,
      activeCount,
      menuOpen,
      setMenuOpen,
      togglePreference,
      setPreference,
      resetPreferences,
      jumpToElement,
      jumpToMain,
      announce,
    }),
    [
      preferences,
      systemReducedMotion,
      effectiveReducedMotion,
      activeCount,
      menuOpen,
      togglePreference,
      setPreference,
      resetPreferences,
      jumpToElement,
      jumpToMain,
      announce,
    ]
  );

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </div>
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility(): AccessibilityContextValue {
  return useContext(AccessibilityContext);
}
