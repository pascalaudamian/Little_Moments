import { useEffect, useRef } from 'react';
import {
  Accessibility,
  Compass,
  Contrast,
  Focus,
  PauseCircle,
  RotateCcw,
  Type,
  ZoomIn,
  X,
} from 'lucide-react';
import { useAccessibility, type AccessibilityPreferences } from '../lib/accessibility';
import { useI18n } from '../lib/i18n';
import { BRAND } from '../lib/brand';
import type { CalendarThemeConfig } from '../types/calendar';
import type { AppRoute } from './Header';

export function SkipLinksBar() {
  const { jumpToMain, setMenuOpen } = useAccessibility();
  const { t } = useI18n();

  return (
    <div className="skip-links-container" role="region" aria-label="Quick accessibility links">
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          jumpToMain();
        }}
        className="skip-link"
      >
        {t('a11y.skipToMain')}
      </a>
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        className="skip-link"
      >
        {t('a11y.skipToNav')}
      </button>
    </div>
  );
}

interface AccessibilityTriggerProps {
  theme?: CalendarThemeConfig;
  compact?: boolean;
  fullWidth?: boolean;
}

export function AccessibilityTrigger({
  theme,
  compact = false,
  fullWidth = false,
}: AccessibilityTriggerProps) {
  const { menuOpen, setMenuOpen, activeCount } = useAccessibility();
  const { t } = useI18n();

  const hasCustomTheme = Boolean(theme);
  const isDark = Boolean(theme?.custom_design_settings?.isDark);
  const iconColor = hasCustomTheme
    ? theme?.typography_settings?.accentColor || BRAND.palette.gold
    : 'var(--app-primary)';
  const textColor = hasCustomTheme
    ? theme?.typography_settings?.titleColor || (isDark ? '#F5EFE2' : BRAND.palette.charcoal)
    : 'var(--app-text)';
  const borderColor = hasCustomTheme
    ? theme?.tile_settings?.borderColor || 'rgba(185, 145, 98, 0.45)'
    : 'var(--app-border)';
  const bgColor = hasCustomTheme
    ? theme?.tile_settings?.cardBg || (isDark ? '#122821' : '#FFFFFF')
    : 'var(--app-surface)';
  const activeBgColor = hasCustomTheme
    ? isDark
      ? '#19352C'
      : 'rgba(125, 36, 59, 0.08)'
    : 'var(--app-primary-soft)';

  return (
    <button
      type="button"
      onClick={() => setMenuOpen(!menuOpen)}
      aria-label={t('a11y.menuAria')}
      aria-haspopup="dialog"
      aria-expanded={menuOpen}
      title={t('a11y.panelTitle')}
      className={`min-h-[44px] sm:min-h-[38px] rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 whitespace-nowrap shrink-0 ${
        compact ? 'min-w-[44px] w-auto px-2.5 sm:px-3' : 'px-3.5'
      } ${fullWidth ? 'w-full justify-start min-h-[44px]' : ''}`}
      style={{
        backgroundColor: activeCount > 0 ? activeBgColor : bgColor,
        borderColor: activeCount > 0 ? iconColor : borderColor,
        color: textColor,
      }}
    >
      <Accessibility className="w-4 h-4 shrink-0" style={{ color: iconColor }} aria-hidden="true" />
      <span className={compact ? 'hidden sm:inline' : ''}>
        {t('a11y.menuButton')}
      </span>
      {activeCount > 0 && (
        <span className="tabular-nums font-semibold" style={{ color: iconColor }}>
          ({activeCount})
        </span>
      )}
    </button>
  );
}

interface LandmarkSection {
  id: string;
  label: string;
}

interface AccessibilityDialogProps {
  activeRoute: AppRoute;
  onNavigate?: (route: AppRoute) => void;
  isAuthenticated?: boolean;
}

export function AccessibilityDialog({
  activeRoute,
  onNavigate,
  isAuthenticated = false,
}: AccessibilityDialogProps) {
  const {
    preferences,
    systemReducedMotion,
    activeCount,
    menuOpen,
    setMenuOpen,
    togglePreference,
    resetPreferences,
    jumpToElement,
    jumpToMain,
    announce,
  } = useAccessibility();
  const { t } = useI18n();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, setMenuOpen]);

  if (!menuOpen) return null;

  const sectionLandmarks: LandmarkSection[] = [];
  if (activeRoute === 'home' && !isAuthenticated) {
    sectionLandmarks.push(
      { id: 'experiences', label: t('a11y.jumpExperiences') },
      { id: 'how-it-works', label: t('a11y.jumpHow') },
      { id: 'story', label: t('a11y.jumpStory') },
      { id: 'privacy', label: t('a11y.jumpPrivacy') }
    );
  } else if (activeRoute === 'home' && isAuthenticated) {
    sectionLandmarks.push({ id: 'discover-life-experiences', label: t('nav.discoverExperiences') });
  } else if (activeRoute === 'calendar') {
    sectionLandmarks.push({ id: 'advent-grid', label: t('a11y.jumpDoors') });
  }

  const comfortControls: Array<{
    key: keyof AccessibilityPreferences;
    icon: typeof PauseCircle;
    title: string;
    description: string;
    extraNote?: string;
  }> = [
    {
      key: 'reducedMotion',
      icon: PauseCircle,
      title: t('a11y.reduceMotionTitle'),
      description: t('a11y.reduceMotionDesc'),
      extraNote: systemReducedMotion ? 'OS Reduced Motion active' : undefined,
    },
    {
      key: 'highContrast',
      icon: Contrast,
      title: t('a11y.highContrastTitle'),
      description: t('a11y.highContrastDesc'),
    },
    {
      key: 'largeText',
      icon: ZoomIn,
      title: t('a11y.largeTextTitle'),
      description: t('a11y.largeTextDesc'),
    },
    {
      key: 'readableFont',
      icon: Type,
      title: t('a11y.readableFontTitle'),
      description: t('a11y.readableFontDesc'),
    },
    {
      key: 'strongFocus',
      icon: Focus,
      title: t('a11y.strongFocusTitle'),
      description: t('a11y.strongFocusDesc'),
    },
  ];

  const handleJump = (elementId: string, label: string) => {
    setMenuOpen(false);
    window.requestAnimationFrame(() => {
      jumpToElement(elementId, `Jumped to ${label}`);
    });
  };

  const handleRouteJump = (route: AppRoute, label: string) => {
    setMenuOpen(false);
    onNavigate?.(route);
    announce(`Navigated to ${label}`);
  };

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/50 flex items-center justify-center p-4"
      onClick={() => setMenuOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-dialog-title"
    >
      <div
        className="app-surface w-full max-w-xl max-h-[88dvh] overflow-y-auto p-4 sm:p-7 space-y-5 sm:space-y-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--app-surface)',
          color: 'var(--app-text)',
          borderColor: 'var(--app-border)',
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
              <Accessibility className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('a11y.menuButton')}</span>
            </div>
            <h2 id="a11y-dialog-title" className="mt-1 font-serif-display text-2xl sm:text-3xl font-medium">
              {t('a11y.panelTitle')}
            </h2>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {t('a11y.panelSubtitle')}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label={t('a11y.closePanel')}
            className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center shrink-0 transition-colors"
            style={{
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-border)',
              color: 'var(--app-text)',
            }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section 1: Direct Assistive Navigation (One-Tap Landmarks & Pages) */}
        <section aria-labelledby="a11y-quick-nav-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} aria-hidden="true" />
            <h3 id="a11y-quick-nav-heading" className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-text)' }}>
              {t('a11y.quickNavHeading')}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                window.requestAnimationFrame(() => jumpToMain());
              }}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-colors"
              style={{
                backgroundColor: 'var(--app-background)',
                borderColor: 'var(--app-border)',
                color: 'var(--app-text)',
              }}
            >
              {t('a11y.jumpMain')}
            </button>

            {sectionLandmarks.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleJump(sec.id, sec.label)}
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--app-background)',
                  borderColor: 'var(--app-border)',
                  color: 'var(--app-text)',
                }}
              >
                {sec.label}
              </button>
            ))}

            {onNavigate && (
              <>
                <button
                  type="button"
                  onClick={() => handleRouteJump('home', t('nav.home'))}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-colors"
                  style={{
                    backgroundColor: activeRoute === 'home' ? 'var(--app-primary-soft)' : 'var(--app-background)',
                    borderColor: activeRoute === 'home' ? 'var(--app-primary)' : 'var(--app-border)',
                    color: 'var(--app-text)',
                  }}
                >
                  {t('nav.home')}
                </button>
                {!isAuthenticated && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRouteJump('demo-advent', t('nav.publicAdvent'))}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: activeRoute === 'demo-advent' ? 'var(--app-primary-soft)' : 'var(--app-background)',
                        borderColor: activeRoute === 'demo-advent' ? 'var(--app-primary)' : 'var(--app-border)',
                        color: 'var(--app-text)',
                      }}
                    >
                      {t('nav.publicAdvent')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRouteJump('demo-memory-wall', t('nav.publicWalls'))}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: activeRoute === 'demo-memory-wall' ? 'var(--app-primary-soft)' : 'var(--app-background)',
                        borderColor: activeRoute === 'demo-memory-wall' ? 'var(--app-primary)' : 'var(--app-border)',
                        color: 'var(--app-text)',
                      }}
                    >
                      {t('nav.publicWalls')}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleRouteJump(
                      isAuthenticated ? 'workspace' : 'login',
                      isAuthenticated ? t('nav.myWorkspace') : t('nav.signIn')
                    )
                  }
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-colors"
                  style={{
                    backgroundColor:
                      activeRoute === 'workspace' || activeRoute === 'login'
                        ? 'var(--app-primary-soft)'
                        : 'var(--app-background)',
                    borderColor:
                      activeRoute === 'workspace' || activeRoute === 'login'
                        ? 'var(--app-primary)'
                        : 'var(--app-border)',
                    color: 'var(--app-text)',
                  }}
                >
                  {isAuthenticated ? t('nav.myWorkspace') : t('nav.signIn')}
                </button>
              </>
            )}
          </div>
        </section>

        {/* Section 2: Medical & Sensory Comfort Switches */}
        <section aria-labelledby="a11y-comfort-heading" className="space-y-3">
          <h3 id="a11y-comfort-heading" className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-text)' }}>
            {t('a11y.comfortHeading')}
          </h3>

          <div className="space-y-2.5">
            {comfortControls.map((ctrl) => {
              const Icon = ctrl.icon;
              const checked = preferences[ctrl.key];
              return (
                <button
                  key={ctrl.key}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() => {
                    togglePreference(ctrl.key);
                    announce(`${ctrl.title} ${!checked ? 'enabled' : 'disabled'}`);
                  }}
                  className="w-full min-h-[56px] p-3.5 rounded-xl border text-left flex items-center justify-between gap-4 transition-colors"
                  style={{
                    backgroundColor: checked ? 'var(--app-primary-soft)' : 'var(--app-background)',
                    borderColor: checked ? 'var(--app-primary)' : 'var(--app-border)',
                  }}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Icon
                      className="w-5 h-5 shrink-0 mt-0.5"
                      style={{ color: checked ? 'var(--app-primary)' : 'var(--app-muted)' }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                        {ctrl.title}
                      </p>
                      <p className="text-xs leading-relaxed mt-0.5" style={{ color: 'var(--app-muted)' }}>
                        {ctrl.description}
                        {ctrl.extraNote ? ` (${ctrl.extraNote})` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
                    style={{
                      backgroundColor: checked ? 'var(--app-primary)' : 'var(--app-border)',
                      justifyContent: checked ? 'flex-end' : 'flex-start',
                    }}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Footer actions */}
        <div className="pt-3 border-t app-btn-row app-mobile-stack justify-between gap-2.5 sm:gap-3" style={{ borderColor: 'var(--app-border)' }}>
          <button
            type="button"
            disabled={activeCount === 0}
            onClick={() => {
              resetPreferences();
              announce('Accessibility settings reset to default');
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
            style={{
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-border)',
              color: 'var(--app-text)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('a11y.resetAll')}</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="app-btn-primary min-h-[44px] px-5 py-2 text-xs font-medium"
          >
            {t('a11y.closePanel')}
          </button>
        </div>
      </div>
    </div>
  );
}
