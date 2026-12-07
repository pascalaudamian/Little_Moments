import { useEffect, useState } from 'react';
import { Menu, Play, Volume2, VolumeX, X } from 'lucide-react';
import type { CalendarThemeConfig, UserRole } from '../types/calendar';
import { FONT_FAMILY_MAP, getButtonRadiusPx } from '../lib/themes';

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
  | 'wedding-share';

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

  const isWorkspaceActive = activeRoute === 'admin' || activeRoute === 'workspace';
  const isDemoRoute = activeRoute.startsWith('demo-');
  const hasCustomTheme = Boolean(theme);
  const isDark = Boolean(theme?.custom_design_settings?.isDark);
  const headerStyle = theme?.custom_design_settings?.headerStyle || 'frosted';

  const titleFont = hasCustomTheme
    ? FONT_FAMILY_MAP[theme?.typography_settings?.titleFont || 'cormorant']
    : '"Cormorant Garamond", Georgia, serif';
  const titleColor = hasCustomTheme
    ? theme?.typography_settings?.titleColor || '#51483F'
    : '#403632';
  const subtitleColor = hasCustomTheme
    ? theme?.typography_settings?.subtitleColor || '#7B7065'
    : '#6B5E58';
  const accentColor = hasCustomTheme
    ? theme?.typography_settings?.accentColor || '#C4A477'
    : '#7D243B';
  const borderColor = hasCustomTheme
    ? theme?.tile_settings?.borderColor || '#E8DED0'
    : scrolled
    ? 'rgba(216, 184, 173, 0.55)'
    : 'rgba(216, 184, 173, 0.35)';
  const cardBg = hasCustomTheme
    ? theme?.tile_settings?.cardBg || '#FFFFFF'
    : '#FFFFFF';
  const buttonRadius = hasCustomTheme
    ? getButtonRadiusPx(theme?.tile_settings?.buttonStyle || 'rounded')
    : '12px';

  const headerBg =
    headerStyle === 'minimal' && hasCustomTheme
      ? 'transparent'
      : !hasCustomTheme
      ? scrolled
        ? 'rgba(251, 247, 241, 0.94)'
        : 'rgba(251, 247, 241, 0.78)'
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
        boxShadow: !hasCustomTheme && scrolled ? '0 8px 24px -18px rgba(64, 54, 50, 0.22)' : 'none',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-xl sm:text-2xl font-medium tracking-tight transition-colors whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 rounded"
          style={{
            fontFamily: titleFont,
            color: titleColor,
          }}
        >
          {hasCustomTheme ? title || '24 Little Moments' : 'Little Moments'}
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
            style={{
              color: activeRoute === 'home' ? titleColor : subtitleColor,
              borderColor: activeRoute === 'home' ? accentColor : 'transparent',
            }}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNav(adventNavTarget)}
            className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
            style={{
              color: isAdventActive ? titleColor : subtitleColor,
              borderColor: isAdventActive ? accentColor : 'transparent',
            }}
          >
            Advent Calendars
          </button>
          <button
            type="button"
            onClick={() => handleNav(wallNavTarget)}
            className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
            style={{
              color: isWallActive ? titleColor : subtitleColor,
              borderColor: isWallActive ? accentColor : 'transparent',
            }}
          >
            Memory Walls
          </button>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => handleNav('workspace')}
              className="py-1 whitespace-nowrap shrink-0 transition-colors border-b"
              style={{
                color: isWorkspaceActive ? titleColor : subtitleColor,
                borderColor: isWorkspaceActive ? accentColor : 'transparent',
              }}
            >
              My Workspace
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="py-1 whitespace-nowrap shrink-0 transition-colors border-b border-transparent hover:opacity-80"
              style={{ color: subtitleColor }}
            >
              Sign In
            </button>
          )}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Drawer Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {hasCustomTheme ? (
            musicEnabled && (
              <button
                type="button"
                onClick={onToggleMusic}
                aria-label={isMusicPlaying ? 'Pause holiday music' : 'Play holiday music'}
                className="min-h-[40px] px-3.5 py-2 text-xs font-medium border transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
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
                <span className="hidden sm:inline">
                  {isMusicPlaying ? 'Pause Lullaby' : 'Play Lullaby'}
                </span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() =>
                handleNav(isDemoRoute ? (isAuthenticated ? 'workspace' : 'signup') : 'demo-advent')
              }
              className="min-h-[40px] px-4 py-2 text-xs font-medium text-white transition-all duration-150 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-95 active:scale-[0.98]"
              style={{
                borderRadius: buttonRadius,
                backgroundColor: accentColor,
              }}
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span>{isDemoRoute ? (isAuthenticated ? 'Open Workspace' : 'Create Account') : 'Play Demo'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors"
            style={{ color: titleColor }}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="md:hidden border-t px-4 py-3 flex flex-col gap-1"
          style={{
            backgroundColor: !hasCustomTheme
              ? '#FBF7F1'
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
            Home
          </button>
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
            Advent Calendars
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
            Memory Walls
          </button>
          {!hasCustomTheme && (
            <button
              type="button"
              onClick={() => handleNav('demo-baby')}
              className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium transition-colors"
              style={{
                backgroundColor:
                  activeRoute === 'demo-baby' ||
                  activeRoute === 'demo-time-capsule' ||
                  activeRoute === 'demo-weddings' ||
                  activeRoute === 'demo-birthdays'
                    ? cardBg
                    : 'transparent',
                color: subtitleColor,
              }}
            >
              All Interactive Demos
            </button>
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
                My Workspace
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
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="min-h-[44px] px-3 rounded-xl text-left text-sm font-medium"
              style={{ color: subtitleColor }}
            >
              Sign In
            </button>
          )}
        </div>
      )}
    </header>
  );
}

