import { useEffect, useState, type CSSProperties } from 'react';
import { Menu, Play, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { CalendarThemeConfig, UserRole } from '../types/calendar';
import { FONT_FAMILY_MAP, getButtonRadiusPx } from '../lib/themes';
import { BrandMark } from './BrandMark';
import { BRAND } from '../lib/brand';
import { useI18n } from '../lib/i18n';
import { getLandingCopy } from '../lib/landingI18n';
import { getLandingV2Copy } from '../lib/landingV2I18n';
import { LanguageDropdown } from './LanguageDropdown';
import { AccessibilityTrigger } from './AccessibilityMenu';
import { useOptionalGlobalAppearance } from './GlobalAppearanceContext';
import { PWAInstallButton } from './PWAInstallButton';

export type AppRoute =
  | 'home'
  | 'calendar'
  | 'memories'
  | 'demo-advent'
  | 'demo-memory-wall'
  | 'demo-baby'
  | 'demo-time-capsule'
  | 'demo-weddings'
  | 'demo-birthdays'
  | 'workspace'
  | 'memory-wall'
  | 'experience'
  | 'admin'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'reset-password'
  | 'invite'
  | 'wedding-share'
  | 'social-share';

interface HeaderProps {
  title: string;
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  musicEnabled: boolean;
  isMusicPlaying: boolean;
  onToggleMusic: () => void;
  isAuthenticated: boolean;
  userRole?: UserRole | null;
  onLogout?: () => void;
  theme?: CalendarThemeConfig;
}

export function Header({
  title,
  activeRoute,
  onNavigate,
  musicEnabled,
  isMusicPlaying,
  onToggleMusic,
  isAuthenticated,
  onLogout,
  theme,
}: HeaderProps) {
  const { language, t } = useI18n();
  const appearanceCtx = useOptionalGlobalAppearance();
  const compactMobileLogo = Boolean(appearanceCtx?.effectiveLogo?.compact_mobile);
  const landingCopy = getLandingCopy(language);
  const v2Copy = getLandingV2Copy(language);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNav = (route: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  const handleExploreLifeExperiences = () => {
    setMobileMenuOpen(false);
    if (activeRoute === 'home') {
      document.getElementById('experiences')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onNavigate('demo-baby');
    }
  };

  const handleAnchorJump = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (activeRoute === 'home') {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onNavigate('home');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
    }
  };

  const isWorkspaceActive = activeRoute === 'admin' || activeRoute === 'workspace';
  const isLifeDemoActive =
    activeRoute === 'demo-baby' ||
    activeRoute === 'demo-time-capsule' ||
    activeRoute === 'demo-weddings' ||
    activeRoute === 'demo-birthdays';
  const hasCustomTheme = Boolean(theme);
  const isDark = Boolean(theme?.custom_design_settings?.isDark);
  const headerStyle = theme?.custom_design_settings?.headerStyle || 'frosted';

  const titleFont = hasCustomTheme
    ? FONT_FAMILY_MAP[theme?.typography_settings?.titleFont || 'cormorant']
    : 'var(--app-heading-font)';
  const titleColor = hasCustomTheme
    ? theme?.typography_settings?.titleColor || '#51483F'
    : 'var(--app-text)';
  const subtitleColor = hasCustomTheme
    ? theme?.typography_settings?.subtitleColor || '#7B7065'
    : 'var(--app-muted)';
  const accentColor = hasCustomTheme
    ? theme?.typography_settings?.accentColor || '#B99162'
    : 'var(--app-primary)';
  const accentFgColor = hasCustomTheme
    ? isDark
      ? '#0E1F1A'
      : '#FFFFFF'
    : 'var(--app-primary-fg)';
  const underlineColor = hasCustomTheme
    ? accentColor
    : 'var(--app-primary)';
  const borderColor = hasCustomTheme
    ? theme?.tile_settings?.borderColor || '#E8DED0'
    : scrolled
    ? 'var(--app-border)'
    : 'color-mix(in srgb, var(--app-border) 55%, transparent)';
  const cardBg = hasCustomTheme
    ? theme?.tile_settings?.cardBg || '#FFFFFF'
    : 'var(--app-surface)';
  const buttonRadius = hasCustomTheme
    ? getButtonRadiusPx(theme?.tile_settings?.buttonStyle || 'rounded')
    : 'var(--app-btn-radius, 12px)';

  const headerBg =
    headerStyle === 'minimal' && hasCustomTheme
      ? 'transparent'
      : !hasCustomTheme
      ? scrolled
        ? 'var(--app-nav-bg)'
        : 'color-mix(in srgb, var(--app-background) 86%, transparent)'
      : headerStyle === 'solid'
      ? isDark
        ? '#0E1F1A'
        : theme?.background_color || '#FAF8F3'
      : isDark
      ? 'rgba(14, 31, 26, 0.85)'
      : 'rgba(250, 248, 243, 0.88)';

  const adventNavTarget: AppRoute = hasCustomTheme ? 'calendar' : 'demo-advent';
  const wallNavTarget: AppRoute = hasCustomTheme ? 'memories' : 'demo-memory-wall';
  const isAdventActive = activeRoute === 'calendar' || activeRoute === 'demo-advent';
  const isWallActive = activeRoute === 'memories' || activeRoute === 'demo-memory-wall';

  return (
    <header
      className={`sticky top-0 z-30 transition-all duration-200 ${
        headerStyle === 'frosted' || !hasCustomTheme ? 'backdrop-blur-md' : ''
      } ${headerStyle === 'minimal' && hasCustomTheme ? '' : 'border-b'}`}
      style={{
        backgroundColor: headerBg,
        borderColor: headerStyle === 'minimal' && hasCustomTheme ? 'transparent' : borderColor,
        boxShadow: !hasCustomTheme && scrolled ? '0 10px 26px -20px rgba(64, 49, 47, 0.25)' : 'none',
        paddingTop: 'env(safe-area-inset-top, 0px)',
      }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
        {/* Zone 1: Clean single-line STORYNORA Brand Wordmark or custom calendar title */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label={hasCustomTheme ? title || BRAND.name : `${BRAND.name} Home`}
          className="min-h-[44px] min-w-[44px] max-w-full inline-flex items-center transition-opacity hover:opacity-90 shrink text-left focus-visible:outline-none focus-visible:ring-2 rounded-lg py-1 overflow-hidden"
          style={{
            fontFamily: titleFont,
            color: titleColor,
          }}
        >
          {hasCustomTheme ? (
            <span className="text-lg sm:text-2xl font-medium tracking-tight truncate block max-w-full">
              {title || BRAND.name}
            </span>
          ) : compactMobileLogo ? (
            <>
              <span className="sm:hidden inline-flex items-center">
                <BrandMark variant="icon" tone="dark" size="sm" allowStacked={false} />
              </span>
              <span className="hidden sm:inline-flex items-center">
                <BrandMark variant="wordmark" tone="dark" size="md" allowStacked={false} />
              </span>
            </>
          ) : (
            <BrandMark variant="wordmark" tone="dark" size="md" allowStacked={false} />
          )}
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-4 xl:gap-5 text-[13px] font-medium"
        >
          <button
            type="button"
            onClick={() => handleNav('home')}
            aria-current={activeRoute === 'home' ? 'page' : undefined}
            className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
            style={{
              color: activeRoute === 'home' ? titleColor : subtitleColor,
              borderColor: activeRoute === 'home' ? underlineColor : 'transparent',
            }}
          >
            {t('nav.home')}
          </button>
          {(hasCustomTheme || !isAuthenticated) && (
            <>
              <button
                type="button"
                onClick={() => handleNav(adventNavTarget)}
                aria-current={isAdventActive ? 'page' : undefined}
                className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
                style={{
                  color: isAdventActive ? titleColor : subtitleColor,
                  borderColor: isAdventActive ? underlineColor : 'transparent',
                }}
              >
                {t('nav.publicAdvent')}
              </button>
              <button
                type="button"
                onClick={() => handleNav(wallNavTarget)}
                aria-current={isWallActive ? 'page' : undefined}
                className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
                style={{
                  color: isWallActive ? titleColor : subtitleColor,
                  borderColor: isWallActive ? underlineColor : 'transparent',
                }}
              >
                {t('nav.publicWalls')}
              </button>
            </>
          )}
          {!hasCustomTheme && !isAuthenticated && (
            <>
              <button
                type="button"
                onClick={handleExploreLifeExperiences}
                aria-current={isLifeDemoActive ? 'page' : undefined}
                className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
                style={{
                  color: isLifeDemoActive ? titleColor : subtitleColor,
                  borderColor: isLifeDemoActive ? underlineColor : 'transparent',
                }}
              >
                {t('nav.lifeExperiences')}
              </button>
              <button
                type="button"
                onClick={() => handleAnchorJump('themes')}
                className="py-1 whitespace-nowrap shrink-0 transition-colors border-b border-transparent hover:opacity-80"
                style={{ color: subtitleColor }}
              >
                {v2Copy.nav.themes}
              </button>
            </>
          )}
          {isAuthenticated && !hasCustomTheme && (
            <button
              type="button"
              onClick={() => handleNav('workspace')}
              aria-current={isWorkspaceActive ? 'page' : undefined}
              className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
              style={{
                color: isWorkspaceActive ? titleColor : subtitleColor,
                borderColor: isWorkspaceActive ? underlineColor : 'transparent',
              }}
            >
              {t('nav.myWorkspace')}
            </button>
          )}
          {!isAuthenticated && (
            <button
              type="button"
              onClick={() => handleNav('login')}
              aria-current={activeRoute === 'login' ? 'page' : undefined}
              className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
              style={{
                color: activeRoute === 'login' ? titleColor : subtitleColor,
                borderColor: activeRoute === 'login' ? underlineColor : 'transparent',
              }}
            >
              {t('nav.signIn')}
            </button>
          )}
        </nav>

        {/* Zone 3: Top Language Dropdown, Accessibility Navigation, Smart Primary Action + Mobile Drawer Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-2">
            <LanguageDropdown id="header-language-select" theme={theme} />
            <AccessibilityTrigger theme={theme} compact />
          </div>

          {!hasCustomTheme && <PWAInstallButton variant="nav" />}

          {hasCustomTheme ? (
            musicEnabled && (
              <button
                type="button"
                onClick={onToggleMusic}
                aria-label={isMusicPlaying ? 'Pause holiday music' : 'Play holiday music'}
                className="min-h-[44px] min-w-[44px] md:min-h-[40px] px-2.5 md:px-3 py-2 text-xs font-medium border transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                style={{
                  borderRadius: buttonRadius,
                  backgroundColor: isMusicPlaying ? accentColor : cardBg,
                  color: isMusicPlaying ? (isDark ? '#0E1F1A' : '#FFFFFF') : titleColor,
                  borderColor: isMusicPlaying ? accentColor : borderColor,
                }}
              >
                {isMusicPlaying ? (
                  <Volume2 className="w-4 h-4 shrink-0" />
                ) : (
                  <VolumeX className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                )}
                <span className="hidden md:inline">
                  {isMusicPlaying ? 'Pause Lullaby' : 'Play Lullaby'}
                </span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => handleNav(isAuthenticated ? 'home' : 'signup')}
              className="hidden sm:inline-flex min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium transition-all duration-150 items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-95 active:scale-[0.98]"
              style={{
                borderRadius: buttonRadius,
                backgroundColor: accentColor,
                color: accentFgColor,
              }}
            >
              {isAuthenticated ? (
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Play className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isAuthenticated
                  ? t('nav.backToHome')
                  : landingCopy.header.createStory}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="mobile-menu-toggle lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl shrink-0 border"
            style={
              {
                color: titleColor,
                backgroundColor: hasCustomTheme ? cardBg : 'transparent',
                borderColor: hasCustomTheme ? borderColor : 'transparent',
                borderRadius: hasCustomTheme ? buttonRadius : undefined,
                '--menu-ring-color': accentColor,
              } as CSSProperties
            }
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden border-t px-4 py-3 flex flex-col gap-1.5 max-h-[calc(100dvh-4rem-env(safe-area-inset-top,0px))] overflow-y-auto"
          style={{
            backgroundColor: !hasCustomTheme
              ? 'var(--app-background)'
              : isDark
              ? '#0E1F1A'
              : theme?.background_color || '#FAF8F3',
            borderColor,
          }}
        >
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium transition-colors"
            style={{
              backgroundColor: activeRoute === 'home' ? cardBg : 'transparent',
              color: activeRoute === 'home' ? titleColor : subtitleColor,
              border:
                activeRoute === 'home' ? `1px solid ${borderColor}` : '1px solid transparent',
            }}
          >
            {t('nav.home')}
          </button>
          {(hasCustomTheme || !isAuthenticated) && (
            <>
              <button
                type="button"
                onClick={() => handleNav(adventNavTarget)}
                className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium transition-colors"
                style={{
                  backgroundColor: isAdventActive ? cardBg : 'transparent',
                  color: isAdventActive ? titleColor : subtitleColor,
                  border: isAdventActive ? `1px solid ${borderColor}` : '1px solid transparent',
                }}
              >
                {t('nav.publicAdvent')}
              </button>
              <button
                type="button"
                onClick={() => handleNav(wallNavTarget)}
                className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium transition-colors"
                style={{
                  backgroundColor: isWallActive ? cardBg : 'transparent',
                  color: isWallActive ? titleColor : subtitleColor,
                  border: isWallActive ? `1px solid ${borderColor}` : '1px solid transparent',
                }}
              >
                {t('nav.publicWalls')}
              </button>
            </>
          )}
          {!hasCustomTheme && !isAuthenticated && (
            <>
              <button
                type="button"
                onClick={handleExploreLifeExperiences}
                className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium transition-colors"
                style={{
                  backgroundColor: isLifeDemoActive ? cardBg : 'transparent',
                  color: isLifeDemoActive ? titleColor : subtitleColor,
                }}
              >
                {t('nav.lifeExperiences')}
              </button>
              <button
                type="button"
                onClick={() => handleAnchorJump('themes')}
                className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium transition-colors"
                style={{ color: subtitleColor }}
              >
                {v2Copy.nav.themes}
              </button>
            </>
          )}
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => handleNav('workspace')}
                className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium transition-colors"
                style={{
                  backgroundColor: isWorkspaceActive ? cardBg : 'transparent',
                  color: isWorkspaceActive ? titleColor : subtitleColor,
                  border: isWorkspaceActive
                    ? `1px solid ${borderColor}`
                    : '1px solid transparent',
                }}
              >
                {t('nav.myWorkspace')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout?.();
                }}
                className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium"
                style={{ color: subtitleColor }}
              >
                {t('nav.signOut')}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium"
              style={{ color: subtitleColor }}
            >
              {t('nav.signIn')}
            </button>
          )}

          {!hasCustomTheme && (
            <button
              type="button"
              onClick={() =>
                handleNav(isAuthenticated ? 'home' : 'signup')
              }
              className="sm:hidden min-h-[44px] px-3.5 py-2 text-sm font-medium inline-flex items-center justify-center gap-2 mt-1"
              style={{
                borderRadius: buttonRadius,
                backgroundColor: accentColor,
                color: accentFgColor,
              }}
            >
              {isAuthenticated ? (
                <Sparkles className="w-4 h-4 shrink-0" />
              ) : (
                <Play className="w-4 h-4 shrink-0" />
              )}
              <span>
                {isAuthenticated
                  ? t('nav.backToHome')
                  : landingCopy.header.createStory}
              </span>
            </button>
          )}

          <PWAInstallButton
            variant="drawer"
            onActionComplete={() => setMobileMenuOpen(false)}
          />

          <div className="pt-2 mt-1 border-t flex flex-col gap-2" style={{ borderColor }}>
            <LanguageDropdown id="drawer-language-select" theme={theme} fullWidth />
            <AccessibilityTrigger theme={theme} fullWidth />
          </div>
        </div>
      )}
    </header>
  );
}
