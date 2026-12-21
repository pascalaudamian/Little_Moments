import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Menu, Share2, SlidersHorizontal } from 'lucide-react';
import type {
  ActivityLogRecord,
  AuthStatusResponse,
  BackgroundEffectsSettings,
  CalendarDayAdmin,
  CalendarSettings,
  CalendarSummary,
  CalendarThemeConfig,
  DailyMemoryStatus,
  DashboardStats,
  ExperienceType,
  PlatformTemplate,
  PublicCalendarDay,
  PublicCalendarResponse,
  ResourceType,
  WorkspaceOverviewResponse,
} from './types/calendar';
import {
  clearAllClientQueryCaches,
  deleteAdminDayPhoto,
  fetchAdminOverview,
  fetchAuthStatus,
  fetchCalendars,
  fetchPublicCalendar,
  fetchRecentlyOpened,
  fetchWorkspaceOverview,
  logoutAdmin,
  resetAdminDay,
  setAdminToken,
  setClientQueryCacheScope,
  syncSupabaseSessionCookie,
  unlockWithFamilyPassword,
} from './lib/api';
import { ensureSupabaseClient, getSupabaseClient } from './lib/supabase';
import { musicBox } from './lib/audio';
import { I18nProvider } from './lib/i18n';
import { AccessibilityProvider, useAccessibility } from './lib/accessibility';
import {
  FONT_FAMILY_MAP,
  buildDefaultThemeConfig,
  mergeThemeConfig,
} from './lib/themes';
import { ToastProvider, useToast } from './components/ToastContext';
import { OverlayHistoryProvider, useOverlayHistoryNavigation } from './lib/overlayHistory';
import { GlobalAppearanceProvider } from './components/GlobalAppearanceContext';
import { Header, type AppRoute } from './components/Header';
import { AccessibilityDialog, AccessibilityTrigger, SkipLinksBar } from './components/AccessibilityMenu';
import { LanguageDropdown } from './components/LanguageDropdown';
import { PlatformLandingPage } from './components/PlatformLandingPage';
import type { AuthPageMode } from './components/LoginPage';
import type { AdminTab } from './components/admin/AdminSidebar';
import type { MemoryWallStudioSection } from './components/workspace/MemoryWallStudio';
import type { SlideshowSlideItem } from './components/workspace/SlideshowPlayerModal';
import { DEMO_EXPERIENCE_LIST, type DemoRouteKey } from './data/demoExperiences';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PWAProvider, usePWA } from './components/PWAContext';
import { useI18n } from './lib/i18n';
import { getPwaStrings } from './lib/pwaI18n';
import { BRAND, formatBrandedTitle } from './lib/brand';
import { CookieConsentManager } from './components/CookieConsentManager';
import { AppErrorBoundary } from './components/AppErrorBoundary';

const ThemeBackgroundLayer = lazy(() => import('./components/ThemeBackgroundLayer').then((m) => ({ default: m.ThemeBackgroundLayer })));
const ThemeEffectsCanvas = lazy(() => import('./components/ThemeEffectsCanvas').then((m) => ({ default: m.ThemeEffectsCanvas })));
const HeroSection = lazy(() => import('./components/HeroSection').then((m) => ({ default: m.HeroSection })));
const FamilyAccessGate = lazy(() => import('./components/FamilyAccessGate').then((m) => ({ default: m.FamilyAccessGate })));
const LoginPage = lazy(() => import('./components/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignUpPage = lazy(() => import('./components/SignUpPage').then((m) => ({ default: m.SignUpPage })));
const InvitationLandingPage = lazy(() => import('./components/InvitationLandingPage').then((m) => ({ default: m.InvitationLandingPage })));
const AccessDeniedPage = lazy(() => import('./components/AccessDeniedPage').then((m) => ({ default: m.AccessDeniedPage })));
const AdminSidebar = lazy(() => import('./components/admin/AdminSidebar').then((m) => ({ default: m.AdminSidebar })));

const AdventCalendar = lazy(() => import('./components/AdventCalendar').then((m) => ({ default: m.AdventCalendar })));
const PhotoModal = lazy(() => import('./components/PhotoModal').then((m) => ({ default: m.PhotoModal })));
const PhotoGallery = lazy(() => import('./components/PhotoGallery').then((m) => ({ default: m.PhotoGallery })));
const MemoryWallStudio = lazy(() => import('./components/workspace/MemoryWallStudio').then((m) => ({ default: m.MemoryWallStudio })));
const PdfBookExportModal = lazy(() => import('./components/workspace/PdfBookExportModal').then((m) => ({ default: m.PdfBookExportModal })));
const DemoExperienceShell = lazy(() => import('./components/demo/DemoExperienceShell').then((m) => ({ default: m.DemoExperienceShell })));
const AdventCalendarDemo = lazy(() => import('./components/demo/AdventCalendarDemo').then((m) => ({ default: m.AdventCalendarDemo })));
const MemoryWallDemo = lazy(() => import('./components/demo/MemoryWallDemo').then((m) => ({ default: m.MemoryWallDemo })));
const BabysFirstYearDemo = lazy(() => import('./components/demo/BabysFirstYearDemo').then((m) => ({ default: m.BabysFirstYearDemo })));
const TimeCapsuleDemo = lazy(() => import('./components/demo/TimeCapsuleDemo').then((m) => ({ default: m.TimeCapsuleDemo })));
const WeddingsPregnancyDemo = lazy(() => import('./components/demo/WeddingsPregnancyDemo').then((m) => ({ default: m.WeddingsPregnancyDemo })));
const BirthdaysAnniversariesDemo = lazy(() => import('./components/demo/BirthdaysAnniversariesDemo').then((m) => ({ default: m.BirthdaysAnniversariesDemo })));
const WeddingGuestSharePage = lazy(() => import('./components/wedding/WeddingGuestSharePage').then((m) => ({ default: m.WeddingGuestSharePage })));
const PublicSharePage = lazy(() => import('./components/sharing/PublicSharePage').then((m) => ({ default: m.PublicSharePage })));
const CalendarManager = lazy(() => import('./components/admin/CalendarManager').then((m) => ({ default: m.CalendarManager })));
const DailyContentEditor = lazy(() => import('./components/admin/DailyContentEditor').then((m) => ({ default: m.DailyContentEditor })));
const PhotoUploader = lazy(() => import('./components/admin/PhotoUploader').then((m) => ({ default: m.PhotoUploader })));
const AdminGalleryView = lazy(() => import('./components/admin/AdminGalleryView').then((m) => ({ default: m.AdminGalleryView })));
const MessagesManager = lazy(() => import('./components/admin/MessagesManager').then((m) => ({ default: m.MessagesManager })));
const DesignThemesPanel = lazy(() => import('./components/admin/DesignThemesPanel').then((m) => ({ default: m.DesignThemesPanel })));
const AppearanceBrandStudioPanel = lazy(() => import('./components/admin/AppearanceBrandStudioPanel').then((m) => ({ default: m.AppearanceBrandStudioPanel })));
const AdminStorageDashboard = lazy(() => import('./components/admin/AdminStorageDashboard').then((m) => ({ default: m.AdminStorageDashboard })));
const SettingsPanel = lazy(() => import('./components/admin/SettingsPanel').then((m) => ({ default: m.SettingsPanel })));
const FamilyInvitationsManager = lazy(() => import('./components/admin/FamilyInvitationsManager').then((m) => ({ default: m.FamilyInvitationsManager })));
const FamilyMembersManager = lazy(() => import('./components/admin/FamilyMembersManager').then((m) => ({ default: m.FamilyMembersManager })));
const AccountSettingsPanel = lazy(() => import('./components/admin/AccountSettingsPanel').then((m) => ({ default: m.AccountSettingsPanel })));
const ShareCalendarModal = lazy(() => import('./components/admin/ShareCalendarModal').then((m) => ({ default: m.ShareCalendarModal })));
const CreateCalendarModal = lazy(() => import('./components/admin/CreateCalendarModal').then((m) => ({ default: m.CreateCalendarModal })));
const CreateMemoryWallModal = lazy(() => import('./components/workspace/CreateMemoryWallModal').then((m) => ({ default: m.CreateMemoryWallModal })));
const WorkspaceOverview = lazy(() => import('./components/workspace/WorkspaceOverview').then((m) => ({ default: m.WorkspaceOverview })));
const WorkspaceResourcesView = lazy(() => import('./components/workspace/WorkspaceResourcesView').then((m) => ({ default: m.WorkspaceResourcesView })));
const MemoryWallViewerPage = lazy(() => import('./components/workspace/MemoryWallViewerPage').then((m) => ({ default: m.MemoryWallViewerPage })));
const ExperienceSelectorModal = lazy(() => import('./components/workspace/ExperienceSelectorModal').then((m) => ({ default: m.ExperienceSelectorModal })));
const ExperienceWorkspaceView = lazy(() => import('./components/workspace/ExperienceWorkspaceView').then((m) => ({ default: m.ExperienceWorkspaceView })));
const TemplatesGalleryView = lazy(() => import('./components/workspace/TemplatesGalleryView').then((m) => ({ default: m.TemplatesGalleryView })));
const FavoritesSearchView = lazy(() => import('./components/workspace/FavoritesSearchView').then((m) => ({ default: m.FavoritesSearchView })));
const FamilyMomentsCalendarView = lazy(() => import('./components/workspace/FamilyMomentsCalendarView').then((m) => ({ default: m.FamilyMomentsCalendarView })));
const NotificationsCenterView = lazy(() => import('./components/workspace/NotificationsCenterView').then((m) => ({ default: m.NotificationsCenterView })));
const SlideshowPlayerModal = lazy(() => import('./components/workspace/SlideshowPlayerModal').then((m) => ({ default: m.SlideshowPlayerModal })));
const MobileBottomNav = lazy(() => import('./components/workspace/MobileBottomNav').then((m) => ({ default: m.MobileBottomNav })));
const MobileMemoriesHub = lazy(() => import('./components/workspace/MobileMemoriesHub').then((m) => ({ default: m.MobileMemoriesHub })));
const MobileFamilyHub = lazy(() => import('./components/workspace/MobileFamilyHub').then((m) => ({ default: m.MobileFamilyHub })));
const MobileMoreHub = lazy(() => import('./components/workspace/MobileMoreHub').then((m) => ({ default: m.MobileMoreHub })));
const QuickMemoryCaptureModal = lazy(() => import('./components/workspace/QuickMemoryCaptureModal').then((m) => ({ default: m.QuickMemoryCaptureModal })));

const OPENED_STORAGE_KEY = 'lm_opened_doors_v1';
const CALENDAR_STORAGE_KEY = 'lm_selected_calendar_id';
const LAST_USER_STORAGE_KEY = 'lm_last_auth_user_id';
const PENDING_INVITE_STORAGE_KEY = 'lm_pending_invite_token';
const DEFAULT_DOCUMENT_TITLE = BRAND.seo.defaultTitle;

function getStoredPendingInviteToken(): string | null {
  try {
    const val = sessionStorage.getItem(PENDING_INVITE_STORAGE_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function setStoredPendingInviteToken(token: string | null): void {
  try {
    if (token && token.trim()) {
      sessionStorage.setItem(PENDING_INVITE_STORAGE_KEY, token.trim());
    } else {
      sessionStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

interface ParsedLocation {
  route: AppRoute;
  adminTab: AdminTab;
  inviteToken: string | null;
  memoryWallId: string | null;
  experienceId: string | null;
  weddingShareToken: string | null;
  socialShareToken?: string | null;
  calendarId?: string | null;
}

const ADMIN_PATH_TO_TAB: Record<string, AdminTab> = {
  '': 'overview',
  overview: 'overview',
  'mobile-memories': 'mobile-memories',
  memories: 'mobile-memories',
  'mobile-family': 'mobile-family',
  'family-hub': 'mobile-family',
  'mobile-more': 'mobile-more',
  more: 'mobile-more',
  'my-calendars': 'my-calendars',
  'my-memory-walls': 'my-memory-walls',
  'my-milestones': 'my-milestones',
  'my-capsules': 'my-capsules',
  shared: 'shared',
  favorites: 'favorites',
  templates: 'templates',
  'family-moments': 'family-moments',
  notifications: 'notifications',
  experience: 'experience-studio',
  'experience-studio': 'experience-studio',
  'memory-wall': 'memory-wall-studio',
  'memory-wall-studio': 'memory-wall-studio',
  calendar: 'calendar',
  photos: 'photos',
  messages: 'messages',
  design: 'design',
  'brand-studio': 'brand-studio',
  appearance: 'brand-studio',
  'global-themes': 'brand-studio',
  'admin-storage': 'admin-storage',
  storage: 'admin-storage',
  invitations: 'invitations',
  family: 'family',
  gallery: 'gallery',
  settings: 'settings',
  account: 'account',
};

function getInitialCalendarId(): string {
  try {
    const urlCal = new URLSearchParams(window.location.search).get('calendarId');
    if (urlCal && urlCal.trim()) return urlCal.trim();
    return localStorage.getItem(CALENDAR_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function parseRoute(pathname: string, search = ''): ParsedLocation {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const queryCalId = search ? new URLSearchParams(search).get('calendarId')?.trim() || null : null;
  if (clean === '/login') {
    return { route: 'login', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean === '/signup') {
    return { route: 'signup', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean === '/forgot-password') {
    return { route: 'forgot-password', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean === '/reset-password') {
    return { route: 'reset-password', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean.startsWith('/wedding-share/')) {
    const tokenPart = clean.slice('/wedding-share/'.length).split('/')[0] || '';
    return {
      route: 'wedding-share',
      adminTab: 'overview',
      inviteToken: null,
      memoryWallId: null,
      experienceId: null,
      weddingShareToken: tokenPart ? decodeURIComponent(tokenPart) : null,
      socialShareToken: null,
    };
  }
  if (clean.startsWith('/share/')) {
    const tokenPart = clean.slice('/share/'.length).split('/')[0] || '';
    return {
      route: 'social-share',
      adminTab: 'overview',
      inviteToken: null,
      memoryWallId: null,
      experienceId: null,
      weddingShareToken: null,
      socialShareToken: tokenPart ? decodeURIComponent(tokenPart) : null,
    };
  }
  if (clean.startsWith('/invite/')) {
    const tokenPart = clean.slice('/invite/'.length).split('/')[0] || '';
    return {
      route: 'invite',
      adminTab: 'overview',
      inviteToken: tokenPart ? decodeURIComponent(tokenPart) : null,
      memoryWallId: null,
      experienceId: null,
      weddingShareToken: null,
    };
  }
  if (clean.startsWith('/memory-wall/')) {
    const wallPart = clean.slice('/memory-wall/'.length).split('/')[0] || '';
    return {
      route: 'memory-wall',
      adminTab: 'overview',
      inviteToken: null,
      memoryWallId: wallPart ? decodeURIComponent(wallPart) : null,
      experienceId: null,
      weddingShareToken: null,
    };
  }
  if (clean.startsWith('/experience/')) {
    const expPart = clean.slice('/experience/'.length).split('/')[0] || '';
    return {
      route: 'experience',
      adminTab: 'overview',
      inviteToken: null,
      memoryWallId: null,
      experienceId: expPart ? decodeURIComponent(expPart) : null,
      weddingShareToken: null,
    };
  }
  if (clean === '/workspace' || clean.startsWith('/workspace/')) {
    const parts = clean.slice('/workspace'.length).replace(/^\/+/, '').split('/').filter(Boolean);
    const sub = parts[0] || '';
    const tab = ADMIN_PATH_TO_TAB[sub] || 'overview';
    const memoryWallId =
      (sub === 'memory-wall' || sub === 'memory-wall-studio') && parts[1]
        ? decodeURIComponent(parts[1])
        : null;
    const experienceId =
      (sub === 'experience' || sub === 'experience-studio') && parts[1]
        ? decodeURIComponent(parts[1])
        : null;
    return { route: 'workspace', adminTab: tab, inviteToken: null, memoryWallId, experienceId, weddingShareToken: null };
  }
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    const parts = clean.slice('/admin'.length).replace(/^\/+/, '').split('/').filter(Boolean);
    const sub = parts[0] || '';
    const tab = ADMIN_PATH_TO_TAB[sub] || 'overview';
    const memoryWallId =
      (sub === 'memory-wall' || sub === 'memory-wall-studio') && parts[1]
        ? decodeURIComponent(parts[1])
        : null;
    const experienceId =
      (sub === 'experience' || sub === 'experience-studio') && parts[1]
        ? decodeURIComponent(parts[1])
        : null;
    return { route: 'admin', adminTab: tab, inviteToken: null, memoryWallId, experienceId, weddingShareToken: null };
  }
  if (clean === '/demo' || clean === '/demo/advent-calendar') {
    return { route: 'demo-advent', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean === '/demo/memory-wall') {
    return { route: 'demo-memory-wall', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean === '/demo/babys-first-year') {
    return { route: 'demo-baby', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean === '/demo/time-capsule') {
    return { route: 'demo-time-capsule', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean === '/demo/weddings-pregnancy') {
    return { route: 'demo-weddings', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean === '/demo/birthdays-anniversaries') {
    return { route: 'demo-birthdays', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null };
  }
  if (clean === '/memories' || clean.startsWith('/memories/') || clean === '/gallery') {
    return {
      route: 'memories',
      adminTab: 'overview',
      inviteToken: null,
      memoryWallId: null,
      experienceId: null,
      weddingShareToken: null,
      calendarId: queryCalId,
    };
  }
  if (clean === '/calendar' || clean.startsWith('/calendar/')) {
    const pathCalPart = clean.startsWith('/calendar/')
      ? clean.slice('/calendar/'.length).split('/')[0] || ''
      : '';
    const resolvedCalId =
      queryCalId || (pathCalPart ? decodeURIComponent(pathCalPart) : null);
    return {
      route: 'calendar',
      adminTab: 'overview',
      inviteToken: null,
      memoryWallId: null,
      experienceId: null,
      weddingShareToken: null,
      calendarId: resolvedCalId,
    };
  }
  return { route: 'home', adminTab: 'overview', inviteToken: null, memoryWallId: null, experienceId: null, weddingShareToken: null, calendarId: queryCalId };
}

function buildPathForRoute(
  route: AppRoute,
  adminTab: AdminTab = 'overview',
  calendarId?: string,
  inviteToken?: string | null,
  memoryWallId?: string | null,
  experienceId?: string | null,
  weddingShareToken?: string | null
): string {
  let base = '/';
  if (route === 'wedding-share' && weddingShareToken && weddingShareToken.trim()) {
    return `/wedding-share/${encodeURIComponent(weddingShareToken.trim())}`;
  }
  if (route === 'social-share') {
    const existing =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/share/')
        ? window.location.pathname
        : '/';
    return existing;
  }
  if (route === 'invite' && inviteToken && inviteToken.trim()) {
    return `/invite/${encodeURIComponent(inviteToken.trim())}`;
  }
  if (route === 'memory-wall' && memoryWallId && memoryWallId.trim()) {
    return `/memory-wall/${encodeURIComponent(memoryWallId.trim())}`;
  }
  if (route === 'experience' && experienceId && experienceId.trim()) {
    return `/experience/${encodeURIComponent(experienceId.trim())}`;
  }
  if (route === 'login') base = '/login';
  else if (route === 'signup') base = '/signup';
  else if (route === 'forgot-password') base = '/forgot-password';
  else if (route === 'reset-password') base = '/reset-password';
  else if (route === 'demo-advent') base = '/demo/advent-calendar';
  else if (route === 'demo-memory-wall') base = '/demo/memory-wall';
  else if (route === 'demo-baby') base = '/demo/babys-first-year';
  else if (route === 'demo-time-capsule') base = '/demo/time-capsule';
  else if (route === 'demo-weddings') base = '/demo/weddings-pregnancy';
  else if (route === 'demo-birthdays') base = '/demo/birthdays-anniversaries';
  else if (route === 'memories') base = '/memories';
  else if (route === 'calendar') base = '/calendar';
  else if (route === 'workspace' || route === 'admin') {
    const prefix = route === 'workspace' ? '/workspace' : '/admin';
    if (adminTab === 'memory-wall-studio' && memoryWallId) {
      base = `${prefix}/memory-wall/${encodeURIComponent(memoryWallId)}`;
    } else if (adminTab === 'experience-studio' && experienceId) {
      base = `${prefix}/experience/${encodeURIComponent(experienceId)}`;
    } else {
      base = adminTab === 'overview' ? prefix : `${prefix}/${adminTab}`;
    }
  }

  const isAuthRoute =
    route === 'login' ||
    route === 'signup' ||
    route === 'forgot-password' ||
    route === 'reset-password';

  if (isAuthRoute && inviteToken && inviteToken.trim()) {
    return `${base}?inviteToken=${encodeURIComponent(inviteToken.trim())}`;
  }

  const preserveCal =
    calendarId &&
    calendarId.trim().length > 0 &&
    (route === 'calendar' ||
      route === 'memories' ||
      route === 'admin' ||
      route === 'workspace');

  if (preserveCal) {
    return `${base}?calendarId=${encodeURIComponent(calendarId.trim())}`;
  }
  return base;
}

function AppContent() {
  const { notify, confirm } = useToast();
  const { effectiveReducedMotion } = useAccessibility();
  const { pushRouteHistory, setRoutePopStateHandler } = useOverlayHistoryNavigation();

  const initialLoc = useMemo(
    () => parseRoute(window.location.pathname, window.location.search),
    []
  );
  const [route, setRoute] = useState<AppRoute>(initialLoc.route);
  const [adminTab, setAdminTab] = useState<AdminTab>(initialLoc.adminTab);
  const [inviteToken, setInviteToken] = useState<string | null>(initialLoc.inviteToken);
  const [selectedMemoryWallId, setSelectedMemoryWallId] = useState<string | null>(
    initialLoc.memoryWallId
  );
  const [selectedExperienceId, setSelectedExperienceId] = useState<string | null>(
    initialLoc.experienceId
  );
  const [weddingShareToken, setWeddingShareToken] = useState<string | null>(
    initialLoc.weddingShareToken
  );
  const [socialShareToken, setSocialShareToken] = useState<string | null>(
    initialLoc.socialShareToken || null
  );
  const [memoryWallStudioSection, setMemoryWallStudioSection] =
    useState<MemoryWallStudioSection>('entries');
  const [pendingInviteToken, setPendingInviteToken] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('inviteToken') || params.get('invite');
    const resolved = initialLoc.inviteToken || (fromQuery && fromQuery.trim()) || getStoredPendingInviteToken();
    if (resolved) {
      setStoredPendingInviteToken(resolved);
    }
    return resolved || null;
  });
  const [selectedCalendarId, setSelectedCalendarId] = useState<string>(
    () => initialLoc.calendarId || getInitialCalendarId()
  );

  const [publicData, setPublicData] = useState<PublicCalendarResponse | null>(null);
  const [publicLoading, setPublicLoading] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);

  // Modal & Music state
  const [selectedDay, setSelectedDay] = useState<PublicCalendarDay | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [openedDoors, setOpenedDoors] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(OPENED_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as number[]) : [];
    } catch {
      return [];
    }
  });

  // Auth, Workspace, Multi-Calendar & Admin state
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [intendedAdminTab, setIntendedAdminTab] = useState<AdminTab>(initialLoc.adminTab);
  const [adminMobileOpen, setAdminMobileOpen] = useState(false);
  const [mobileToolbarOpen, setMobileToolbarOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareCalendarTarget, setShareCalendarTarget] = useState<{
    id: string;
    title: string;
    babyName: string;
  } | null>(null);
  const [createCalendarModalOpen, setCreateCalendarModalOpen] = useState(false);
  const [createMemoryWallModalOpen, setCreateMemoryWallModalOpen] = useState(false);
  const [experienceSelectorOpen, setExperienceSelectorOpen] = useState(false);
  const [preselectedTemplate, setPreselectedTemplate] = useState<PlatformTemplate | null>(null);
  const [preselectedExperienceType, setPreselectedExperienceType] = useState<ExperienceType | null>(null);
  const [calendarPdfOpen, setCalendarPdfOpen] = useState(false);
  const [calendarSlideshowOpen, setCalendarSlideshowOpen] = useState(false);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [quickCaptureMode, setQuickCaptureMode] = useState<'photo' | 'camera' | 'video' | 'voice' | 'note'>('photo');
  const [quickCaptureMarkDaily, setQuickCaptureMarkDaily] = useState(false);
  const [dailyMemoryStatusOverride, setDailyMemoryStatusOverride] = useState<DailyMemoryStatus | null>(null);
  const [unreadNotificationsOverride, setUnreadNotificationsOverride] = useState<number | null>(null);
  const [recentlyOpened, setRecentlyOpened] = useState<
    Array<{
      resource_type: ResourceType;
      resource_id: string;
      title: string;
      subtitle?: string;
      opened_at: string;
    }>
  >([]);
  const { isOnline } = usePWA();
  const { language } = useI18n();
  const pwaCopy = getPwaStrings(language);

  const [workspaceData, setWorkspaceData] = useState<WorkspaceOverviewResponse | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [calendars, setCalendars] = useState<CalendarSummary[]>([]);
  const [adminStats, setAdminStats] = useState<DashboardStats | null>(null);
  const [adminSettings, setAdminSettings] = useState<CalendarSettings | null>(null);
  const [adminDays, setAdminDays] = useState<CalendarDayAdmin[]>([]);
  const [adminActivity, setAdminActivity] = useState<ActivityLogRecord[]>([]);
  const [adminTheme, setAdminTheme] = useState<CalendarThemeConfig | null>(null);
  const [adminCanCustomizeTheme, setAdminCanCustomizeTheme] = useState<boolean>(true);
  const [adminServerToday, setAdminServerToday] = useState<string>('');
  const [editingDay, setEditingDay] = useState<CalendarDayAdmin | null>(null);
  const [designDirty, setDesignDirty] = useState(false);

  const persistSelectedCalendarId = useCallback((calId: string) => {
    setSelectedCalendarId(calId);
    try {
      if (calId) {
        localStorage.setItem(CALENDAR_STORAGE_KEY, calId);
      } else {
        localStorage.removeItem(CALENDAR_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const confirmDiscardDesignIfDirty = useCallback(async (): Promise<boolean> => {
    if (!designDirty) return true;
    const ok = await confirm({
      title: 'Discard unsaved theme changes?',
      description:
        'You have unsaved customizations in Design & Themes. Leaving now will discard your unapplied changes.',
      confirmLabel: 'Discard Changes',
      destructive: true,
    });
    if (ok) {
      setDesignDirty(false);
    }
    return ok;
  }, [confirm, designDirty]);

  const savePendingInvite = useCallback((token: string | null) => {
    const clean = token && token.trim() ? token.trim() : null;
    setPendingInviteToken(clean);
    setStoredPendingInviteToken(clean);
  }, []);

  const navigate = useCallback(
    async (
      nextRoute: AppRoute,
      nextAdminTab: AdminTab = 'overview',
      calendarIdOverride?: string,
      inviteTokenOverride?: string | null,
      memoryWallIdOverride?: string | null,
      experienceIdOverride?: string | null,
      weddingShareTokenOverride?: string | null
    ) => {
      const isStudioRoute =
        route === 'admin' ||
        route === 'workspace' ||
        (route === 'home' && Boolean(authStatus?.authenticated && authStatus?.user));
      const isNextStudioRoute =
        nextRoute === 'admin' ||
        nextRoute === 'workspace' ||
        (nextRoute === 'home' && Boolean(authStatus?.authenticated && authStatus?.user));
      if (
        isStudioRoute &&
        adminTab === 'design' &&
        (!isNextStudioRoute || nextAdminTab !== 'design')
      ) {
        const proceed = await confirmDiscardDesignIfDirty();
        if (!proceed) return;
      }

      const calForUrl =
        calendarIdOverride !== undefined ? calendarIdOverride : selectedCalendarId;
      const effectiveInvite =
        inviteTokenOverride !== undefined ? inviteTokenOverride : pendingInviteToken;
      const effectiveWall =
        memoryWallIdOverride !== undefined ? memoryWallIdOverride : selectedMemoryWallId;
      const effectiveExp =
        experienceIdOverride !== undefined ? experienceIdOverride : selectedExperienceId;
      const effectiveWeddingToken =
        weddingShareTokenOverride !== undefined ? weddingShareTokenOverride : weddingShareToken;

      if (nextRoute === 'invite' && effectiveInvite) {
        setInviteToken(effectiveInvite);
        savePendingInvite(effectiveInvite);
      }
      if (memoryWallIdOverride !== undefined) {
        setSelectedMemoryWallId(memoryWallIdOverride);
      }
      if (experienceIdOverride !== undefined) {
        setSelectedExperienceId(experienceIdOverride);
      }
      if (weddingShareTokenOverride !== undefined) {
        setWeddingShareToken(weddingShareTokenOverride);
      }
      setRoute(nextRoute);
      if (isNextStudioRoute || nextRoute === 'home') {
        setAdminTab(nextRoute === 'home' ? 'overview' : nextAdminTab);
        setEditingDay(null);
      }
      const targetPath = buildPathForRoute(
        nextRoute,
        nextAdminTab,
        calForUrl,
        effectiveInvite,
        effectiveWall,
        effectiveExp,
        effectiveWeddingToken
      );
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetPath) {
        pushRouteHistory(targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [
      adminTab,
      authStatus,
      confirmDiscardDesignIfDirty,
      pendingInviteToken,
      pushRouteHistory,
      route,
      savePendingInvite,
      selectedCalendarId,
      selectedExperienceId,
      selectedMemoryWallId,
      weddingShareToken,
    ]
  );

  const selectAdminTab = useCallback(
    async (
      tab: AdminTab,
      wallIdOverride?: string | null,
      experienceIdOverride?: string | null
    ) => {
      if (adminTab === 'design' && tab !== 'design') {
        const proceed = await confirmDiscardDesignIfDirty();
        if (!proceed) return;
      }
      if (wallIdOverride !== undefined) {
        setSelectedMemoryWallId(wallIdOverride);
      }
      if (experienceIdOverride !== undefined) {
        setSelectedExperienceId(experienceIdOverride);
      }
      setEditingDay(null);
      setAdminTab(tab);

      if (tab === 'overview') {
        setRoute('home');
        const currentFull = `${window.location.pathname}${window.location.search}`;
        if (currentFull !== '/') {
          pushRouteHistory('/');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const studioRoute: AppRoute = route === 'admin' ? 'admin' : 'workspace';
      if (route === 'home') {
        setRoute('workspace');
      }
      const targetPath = buildPathForRoute(
        studioRoute,
        tab,
        selectedCalendarId,
        null,
        wallIdOverride !== undefined ? wallIdOverride : selectedMemoryWallId,
        experienceIdOverride !== undefined ? experienceIdOverride : selectedExperienceId
      );
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetPath) {
        pushRouteHistory(targetPath);
      }
    },
    [
      adminTab,
      confirmDiscardDesignIfDirty,
      pushRouteHistory,
      route,
      selectedCalendarId,
      selectedExperienceId,
      selectedMemoryWallId,
    ]
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRoute(window.location.pathname, window.location.search);
      const params = new URLSearchParams(window.location.search);
      const urlCal = parsed.calendarId ?? params.get('calendarId');
      const queryInvite = params.get('inviteToken') || params.get('invite');
      setRoute(parsed.route);
      setAdminTab(parsed.adminTab);
      setInviteToken(parsed.inviteToken);
      setSelectedMemoryWallId(parsed.memoryWallId);
      setSelectedExperienceId(parsed.experienceId);
      setWeddingShareToken(parsed.weddingShareToken);
      setSocialShareToken(parsed.socialShareToken || null);
      if (parsed.inviteToken || queryInvite) {
        savePendingInvite(parsed.inviteToken || queryInvite);
      }
      if (urlCal) {
        persistSelectedCalendarId(urlCal);
      }
    };
    setRoutePopStateHandler(onPopState);
    return () => setRoutePopStateHandler(null);
  }, [persistSelectedCalendarId, savePendingInvite, setRoutePopStateHandler]);

  const loadPublic = useCallback(
    async (calendarIdOverride?: string) => {
      const calId =
        calendarIdOverride !== undefined
          ? calendarIdOverride || undefined
          : selectedCalendarId || undefined;
      setPublicLoading(true);
      setPublicError(null);
      try {
        let data: PublicCalendarResponse;
        try {
          data = await fetchPublicCalendar(calId);
        } catch (err) {
          const msg = (err as Error).message || '';
          if (calendarIdOverride === undefined && selectedCalendarId && msg === 'Calendar not found.') {
            persistSelectedCalendarId('');
            data = await fetchPublicCalendar(undefined);
          } else {
            throw err;
          }
        }
        setPublicData(data);
        if (!data.requires_access && !selectedCalendarId && data.calendar?.id) {
          persistSelectedCalendarId(data.calendar.id);
        }
      } catch (err) {
        setPublicError((err as Error).message);
      } finally {
        setPublicLoading(false);
      }
    },
    [persistSelectedCalendarId, selectedCalendarId]
  );

  const loadWorkspaceOnly = useCallback(async () => {
    try {
      setWorkspaceError(null);
      const [ws, listRes, recentRes] = await Promise.all([
        fetchWorkspaceOverview(),
        fetchCalendars().catch(() => ({ calendars: [] as CalendarSummary[] })),
        fetchRecentlyOpened().catch(() => ({ items: [] })),
      ]);
      setWorkspaceData(ws);
      setCalendars(listRes.calendars || []);
      setRecentlyOpened(recentRes.items || []);
      if (typeof ws.unreadNotificationsCount === 'number') {
        setUnreadNotificationsOverride(ws.unreadNotificationsCount);
      }
    } catch (err) {
      setWorkspaceError((err as Error).message || 'Unable to load workspace data.');
    }
  }, []);

  const loadAdminOverview = useCallback(
    async (calendarIdOverride?: string) => {
      const calId =
        calendarIdOverride !== undefined
          ? calendarIdOverride || undefined
          : selectedCalendarId || undefined;
      try {
        setWorkspaceError(null);
        let wsFetchFailed: string | null = null;
        const [overviewResult, listRes, ws, recentRes] = await Promise.all([
          fetchAdminOverview(calId).catch(async (err) => {
            if (calendarIdOverride === undefined && selectedCalendarId) {
              persistSelectedCalendarId('');
              return fetchAdminOverview(undefined);
            }
            throw err;
          }),
          fetchCalendars().catch(() => ({ calendars: [] as CalendarSummary[] })),
          fetchWorkspaceOverview().catch((err) => {
            wsFetchFailed = (err as Error).message || 'Unable to load your personal workspace.';
            return null;
          }),
          fetchRecentlyOpened().catch(() => ({ items: [] })),
        ]);
        const overview = overviewResult;
        if (ws) {
          setWorkspaceData(ws);
          if (typeof ws.unreadNotificationsCount === 'number') {
            setUnreadNotificationsOverride(ws.unreadNotificationsCount);
          }
        } else if (wsFetchFailed) {
          setWorkspaceError(wsFetchFailed);
        }
        setRecentlyOpened(recentRes.items || []);
        setCalendars(listRes.calendars || []);

        if (overview.noCalendar || !overview.settings) {
          setAdminStats(null);
          setAdminSettings(null);
          setAdminDays([]);
          setAdminTheme(null);
          setAdminActivity(overview.recentActivity || []);
          setAdminServerToday(overview.serverToday);
          if (selectedCalendarId && (!listRes.calendars || !listRes.calendars.some((c) => c.id === selectedCalendarId))) {
            persistSelectedCalendarId(listRes.calendars?.[0]?.id || '');
          }
          return;
        }

        setAdminStats(overview.stats);
        setAdminSettings(overview.settings);
        setAdminDays(overview.days);
        setAdminActivity(overview.recentActivity || []);
        setAdminTheme(
          overview.theme
            ? mergeThemeConfig(overview.theme, overview.settings.id)
            : buildDefaultThemeConfig('elegant-christmas', overview.settings.id)
        );
        setAdminCanCustomizeTheme(overview.canCustomizeTheme ?? true);
        setAdminServerToday(overview.serverToday);
        if ((!selectedCalendarId || calendarIdOverride === '') && overview.settings?.id) {
          persistSelectedCalendarId(overview.settings.id);
        }
      } catch (err) {
        const msg = (err as Error).message || 'Unable to load workspace overview.';
        setWorkspaceError(msg);
        notify(msg, 'error');
      }
    },
    [notify, persistSelectedCalendarId, selectedCalendarId]
  );

  const handleSelectCalendar = useCallback(
    async (nextCalendarId: string, nextTabOverride?: AdminTab) => {
      const isSame = nextCalendarId === selectedCalendarId;
      if (!nextCalendarId || (isSame && !nextTabOverride)) return;
      if (!isSame) {
        const proceed = await confirmDiscardDesignIfDirty();
        if (!proceed) return;
      }

      const targetTab = nextTabOverride || adminTab;
      setEditingDay(null);
      if (nextTabOverride) setAdminTab(nextTabOverride);
      persistSelectedCalendarId(nextCalendarId);
      const studioRoute: AppRoute = route === 'admin' ? 'admin' : 'workspace';
      const nextRouteForSelect: AppRoute =
        route === 'home' && targetTab !== 'overview' ? 'workspace' : route;
      if (nextRouteForSelect !== route) {
        setRoute(nextRouteForSelect);
      }
      const nextUrl = buildPathForRoute(
        nextRouteForSelect === 'admin' || nextRouteForSelect === 'workspace'
          ? studioRoute
          : nextRouteForSelect,
        targetTab,
        nextCalendarId
      );
      if (nextRouteForSelect !== route) {
        pushRouteHistory(nextUrl);
      } else {
        window.history.replaceState({}, '', nextUrl);
      }
      await Promise.all([loadAdminOverview(nextCalendarId), loadPublic(nextCalendarId)]);
    },
    [
      adminTab,
      confirmDiscardDesignIfDirty,
      loadAdminOverview,
      loadPublic,
      persistSelectedCalendarId,
      pushRouteHistory,
      route,
      selectedCalendarId,
    ]
  );

  const checkAuthAndInit = useCallback(
    async (calendarIdOverride?: string) => {
      setAuthChecking(true);
      setAuthError(null);
      try {
        const sb = await ensureSupabaseClient();
        let sbAccessToken: string | null = null;
        if (sb) {
          const { data } = await sb.auth.getSession();
          sbAccessToken = data.session?.access_token || null;
          if (sbAccessToken) {
            setAdminToken(sbAccessToken);
          }
        }

        let status = await fetchAuthStatus();
        if (status.authError) {
          setAuthError(status.authError);
        }

        // If browser Supabase session exists but HTTP-only cookie is missing or expired, sync cookie
        if (sbAccessToken && (!status.authenticated || !status.hasAuthCookie)) {
          try {
            const synced = await syncSupabaseSessionCookie(sbAccessToken, true);
            status = {
              ...status,
              authenticated: true,
              hasAuthCookie: true,
              hasFamilyAccess: true,
              user: synced.user,
              authError: undefined,
            };
            setAuthError(null);
          } catch (syncErr) {
            if (!status.authenticated) {
              setAuthError((syncErr as Error).message);
            }
          }
        }

        setAuthStatus(status);
        const urlCal = new URLSearchParams(window.location.search).get('calendarId')?.trim() || '';

        if (status.authenticated && status.user) {
          setClientQueryCacheScope(status.user.id);
          let prevUserId: string | null = null;
          try {
            prevUserId = localStorage.getItem(LAST_USER_STORAGE_KEY);
            localStorage.setItem(LAST_USER_STORAGE_KEY, status.user.id);
          } catch {
            // ignore storage errors
          }

          let effectiveCal = calendarIdOverride !== undefined ? calendarIdOverride : urlCal;
          if (prevUserId && prevUserId !== status.user.id) {
            clearAllClientQueryCaches();
            // Clear all private state before loading the next account.
            setPublicData(null);
            setSelectedDay(null);
            setOpenedDoors([]);
            setWorkspaceData(null);
            setWorkspaceError(null);
            setDailyMemoryStatusOverride(null);
            setCalendars([]);
            setAdminStats(null);
            setAdminSettings(null);
            setAdminDays([]);
            setAdminActivity([]);
            setAdminTheme(null);
            setAdminCanCustomizeTheme(true);
            setRecentlyOpened([]);
            setUnreadNotificationsOverride(null);
            setSelectedMemoryWallId(null);
            setSelectedExperienceId(null);
            setEditingDay(null);
            setDesignDirty(false);
            setShareModalOpen(false);
            setCreateCalendarModalOpen(false);
            setCreateMemoryWallModalOpen(false);
            setExperienceSelectorOpen(false);
            setPreselectedExperienceType(null);
            setCalendarPdfOpen(false);
            setCalendarSlideshowOpen(false);
            try {
              localStorage.removeItem(OPENED_STORAGE_KEY);
            } catch {
              // ignore
            }
            if (!effectiveCal) {
              persistSelectedCalendarId('');
            }
          } else if (calendarIdOverride === undefined && !effectiveCal) {
            effectiveCal = selectedCalendarId || '';
          }

          await loadAdminOverview(effectiveCal);
          if (route === 'calendar' || route === 'memories') {
            await loadPublic(effectiveCal || undefined);
          } else {
            setPublicLoading(false);
          }
        } else {
          setClientQueryCacheScope('anon');
          const effectiveGuestCal =
            calendarIdOverride !== undefined
              ? calendarIdOverride
              : urlCal ||
                status.guestViewer?.calendarId ||
                (status.hasFamilyAccess ? selectedCalendarId : '');
          if (!effectiveGuestCal && !status.hasFamilyAccess) {
            setPublicData(null);
            setSelectedDay(null);
            setOpenedDoors([]);
            try {
              localStorage.removeItem(LAST_USER_STORAGE_KEY);
              localStorage.removeItem(OPENED_STORAGE_KEY);
            } catch {
              // ignore
            }
            persistSelectedCalendarId('');
          } else {
            try {
              localStorage.removeItem(LAST_USER_STORAGE_KEY);
            } catch {
              // ignore
            }
            if (effectiveGuestCal) {
              persistSelectedCalendarId(effectiveGuestCal);
            }
          }
          if (route === 'calendar' || route === 'memories') {
            await loadPublic(effectiveGuestCal || undefined);
          } else {
            setPublicLoading(false);
          }
        }
        return status;
      } catch (err) {
        setAuthError((err as Error).message || 'Unable to verify authentication session.');
        return null;
      } finally {
        setAuthChecking(false);
      }
    },
    [loadAdminOverview, loadPublic, persistSelectedCalendarId, route, selectedCalendarId]
  );

  // Route legacy ?invite= query links to the authenticated InvitationLandingPage
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteQuery = params.get('invite');
    if (inviteQuery && inviteQuery.trim()) {
      const cleanToken = inviteQuery.trim();
      savePendingInvite(cleanToken);
      setInviteToken(cleanToken);
      setRoute('invite');
      window.history.replaceState({}, '', `/invite/${encodeURIComponent(cleanToken)}`);
    } else if (initialLoc.inviteToken) {
      savePendingInvite(initialLoc.inviteToken);
    }
    void checkAuthAndInit();
    // Run initial session & route bootstrap once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to Supabase auth token refreshes, sign-outs, and password recovery links
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    void ensureSupabaseClient().then((sb) => {
      if (!active || !sb) return;
      const { data } = sb.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          void navigate('reset-password');
          return;
        }
        if (event === 'TOKEN_REFRESHED' && session?.access_token) {
          void syncSupabaseSessionCookie(session.access_token, true)
            .then(() => fetchAuthStatus())
            .then((status) => {
              if (active) {
                setAuthStatus(status);
                setAuthError(status.authError || null);
              }
            })
            .catch(() => {});
        } else if (event === 'SIGNED_OUT') {
          setAdminToken(null);
        }
      });
      unsubscribe = () => data.subscription.unsubscribe();
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [navigate]);

  // Loop-free authentication & workspace redirects
  useEffect(() => {
    if (authChecking || authError) return;

    if ((route === 'login' || route === 'signup') && authStatus?.authenticated && authStatus.user) {
      const queryInvite = new URLSearchParams(window.location.search).get('inviteToken');
      const activePendingInvite =
        pendingInviteToken || queryInvite || getStoredPendingInviteToken();
      if (activePendingInvite) {
        setInviteToken(activePendingInvite);
        setRoute('invite');
        const targetInvitePath = `/invite/${encodeURIComponent(activePendingInvite)}`;
        if (window.location.pathname !== targetInvitePath) {
          window.history.replaceState({}, '', targetInvitePath);
        }
        return;
      }

      const targetTab = intendedAdminTab || 'overview';
      setAdminTab(targetTab);
      const nextRouteAfterAuth: AppRoute = targetTab === 'overview' ? 'home' : 'workspace';
      setRoute(nextRouteAfterAuth);
      const targetPath =
        nextRouteAfterAuth === 'home'
          ? '/'
          : buildPathForRoute('workspace', targetTab, selectedCalendarId);
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetPath) {
        window.history.replaceState({}, '', targetPath);
      }
      return;
    }

    if ((route === 'admin' || route === 'workspace') && (!authStatus?.authenticated || !authStatus.user)) {
      setIntendedAdminTab(adminTab);
      setRoute('login');
      if (window.location.pathname !== '/login') {
        window.history.replaceState({}, '', '/login');
      }
    }
  }, [
    adminTab,
    authChecking,
    authError,
    authStatus,
    intendedAdminTab,
    pendingInviteToken,
    route,
    selectedCalendarId,
  ]);

  const markDoorOpened = (dayNumber: number) => {
    setOpenedDoors((prev) => {
      if (prev.includes(dayNumber)) return prev;
      const next = [...prev, dayNumber];
      try {
        localStorage.setItem(OPENED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleSelectPublicDay = (day: PublicCalendarDay) => {
    if (!day.is_unlocked) {
      notify(`Door ${day.day_number} opens on ${day.scheduled_date}.`, 'info');
      return;
    }
    if (!day.is_available) {
      notify(`Today's memory for Day ${day.day_number} is still being wrapped.`, 'info');
      return;
    }
    markDoorOpened(day.day_number);
    setSelectedDay(day);
  };

  const availableDays = useMemo(
    () => (publicData?.days || []).filter((d) => d.is_available),
    [publicData]
  );

  const todayAvailableDay = useMemo(
    () => availableDays.find((d) => d.is_today) || null,
    [availableDays]
  );

  const handleToggleMusic = () => {
    const next = musicBox.toggle();
    setIsMusicPlaying(next);
  };

  // Refresh public calendar view when switching into /calendar or /memories
  useEffect(() => {
    if (route === 'calendar' || route === 'memories') {
      void loadPublic(selectedCalendarId || undefined);
    }
  }, [loadPublic, route, selectedCalendarId]);

  // Keep HTML document title, OpenGraph, canonical & FAQ JSON-LD strictly scoped to public pages
  useEffect(() => {
    const demoMeta = DEMO_EXPERIENCE_LIST.find((item) => item.route === route);
    const metaDesc = document.querySelector('meta[name="description"]');
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const ogDesc = document.querySelector('meta[property="og:description"]');
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    const twitterDesc = document.querySelector('meta[name="twitter:description"]');
    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const faqScriptId = 'storynora-public-faq-jsonld';
    const existingFaqScript = document.getElementById(faqScriptId);

    const syncSeoMeta = (nextTitle: string, nextDesc: string, canonicalPath?: string) => {
      document.title = nextTitle;
      metaDesc?.setAttribute('content', nextDesc);
      ogTitle?.setAttribute('content', nextTitle);
      ogDesc?.setAttribute('content', nextDesc);
      twitterTitle?.setAttribute('content', nextTitle);
      twitterDesc?.setAttribute('content', nextDesc);
      if (canonicalPath) {
        if (!canonicalLink) {
          canonicalLink = document.createElement('link');
          canonicalLink.rel = 'canonical';
          document.head.appendChild(canonicalLink);
        }
        canonicalLink.href = `${window.location.origin}${canonicalPath}`;
      }
    };

    if (demoMeta) {
      existingFaqScript?.remove();
      syncSeoMeta(
        formatBrandedTitle(`${demoMeta.title} · Interactive Demo`),
        `Explore the interactive ${BRAND.name} ${demoMeta.title} demo: ${demoMeta.description}`,
        demoMeta.path
      );
      return;
    }

    const isAuthorizedCal =
      (route === 'calendar' || route === 'memories') &&
      Boolean(publicData && !publicData.requires_access && publicData.calendar?.calendar_title);
    const isAuthedUser = Boolean(authStatus?.authenticated && authStatus?.user);
    if (isAuthorizedCal && publicData?.calendar?.calendar_title) {
      existingFaqScript?.remove();
      canonicalLink?.remove();
      document.title = formatBrandedTitle(publicData.calendar.calendar_title);
    } else if (route === 'home' && isAuthedUser) {
      existingFaqScript?.remove();
      canonicalLink?.remove();
      document.title = formatBrandedTitle('Home');
    } else if (route === 'home') {
      syncSeoMeta(DEFAULT_DOCUMENT_TITLE, BRAND.seo.defaultDescription, '/');
      if (!existingFaqScript) {
        const script = document.createElement('script');
        script.id = faqScriptId;
        script.type = 'application/ld+json';
        script.text = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'What makes STORYNORA different from social media or cloud folders?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'STORYNORA turns family photos, voice wishes, and stories into private interactive experiences and printable PDF keepsake books.',
              },
            },
            {
              '@type': 'Question',
              name: 'Does STORYNORA compress or shrink our original family photographs?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'No. Original uploaded photographs are preserved at full uploaded resolution in private storage with separate viewing variants.',
              },
            },
            {
              '@type': 'Question',
              name: 'If I invite someone to one Advent Calendar or Memory Wall, can they see my other albums?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Never. Permissions and invitations are strictly scoped to the individual shared resource.',
              },
            },
          ],
        });
        document.head.appendChild(script);
      }
    } else if (route !== 'memory-wall' && route !== 'experience') {
      existingFaqScript?.remove();
      canonicalLink?.remove();
      document.title = DEFAULT_DOCUMENT_TITLE;
    }
  }, [authStatus, publicData, route]);

  // Sync optional calendar custom background audio into MusicBox
  useEffect(() => {
    const isAuthorizedCal =
      (route === 'calendar' || route === 'memories') &&
      Boolean(publicData && !publicData.requires_access && publicData.calendar?.id);
    musicBox.setCustomTrackUrl(
      isAuthorizedCal ? publicData?.calendar?.background_audio_url || null : null
    );
  }, [publicData, route]);

  const handleLogout = async () => {
    savePendingInvite(null);
    clearAllClientQueryCaches();
    try {
      navigator.serviceWorker?.controller?.postMessage({ type: 'CLEAR_PRIVATE_CACHES' });
    } catch {
      // ignore SW messaging errors
    }
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut();
    await logoutAdmin();
    persistSelectedCalendarId('');
    setSelectedExperienceId(null);
    setSelectedMemoryWallId(null);
    setRecentlyOpened([]);
    setUnreadNotificationsOverride(null);
    setOpenedDoors([]);
    setPublicData(null);
    setPublicError(null);
    setSelectedDay(null);
    try {
      localStorage.removeItem(OPENED_STORAGE_KEY);
      localStorage.removeItem(LAST_USER_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setAuthStatus((prev) =>
      prev ? { ...prev, authenticated: false, user: null } : null
    );
    setAdminStats(null);
    setAdminSettings(null);
    setAdminDays([]);
    setCalendars([]);
    setWorkspaceData(null);
    setWorkspaceError(null);
    setDailyMemoryStatusOverride(null);
    setPreselectedExperienceType(null);
    setAdminTheme(null);
    setDesignDirty(false);
    setIntendedAdminTab('overview');
    notify('Signed out.', 'info');
    await navigate('login', 'overview', '', null, null, null);
  };

  const handlePostAuthRedirect = async () => {
    const urlCal = new URLSearchParams(window.location.search).get('calendarId')?.trim() || '';
    await checkAuthAndInit(urlCal || '');
    const queryInvite = new URLSearchParams(window.location.search).get('inviteToken');
    const activePendingInvite =
      pendingInviteToken || queryInvite || getStoredPendingInviteToken();
    if (activePendingInvite) {
      savePendingInvite(activePendingInvite);
      await navigate('invite', 'overview', undefined, activePendingInvite);
      return;
    }

    if (intendedAdminTab && intendedAdminTab !== 'overview') {
      await navigate('workspace', intendedAdminTab);
    } else {
      await navigate('home', 'overview');
    }
  };

  const activeStudioCalendarId =
    selectedCalendarId || adminSettings?.id || calendars[0]?.id || '';

  const handleAdminDeleteDay = async (day: CalendarDayAdmin) => {
    const ok = await confirm({
      title: `Reset Day ${day.day_number}?`,
      description:
        'This deletes the uploaded photograph and clears the daily message for this door.',
      confirmLabel: 'Delete Content',
      destructive: true,
    });
    if (!ok) return;
    try {
      await resetAdminDay(day.day_number, activeStudioCalendarId || undefined);
      await loadAdminOverview(activeStudioCalendarId || undefined);
      await loadPublic(activeStudioCalendarId || undefined);
      notify(`Day ${day.day_number} cleared.`, 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleAdminDeletePhoto = async (day: CalendarDayAdmin) => {
    const ok = await confirm({
      title: `Delete Photo from Day ${day.day_number}?`,
      description: 'This removes the stored image file permanently.',
      confirmLabel: 'Delete Photo',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteAdminDayPhoto(day.day_number, activeStudioCalendarId || undefined);
      await loadAdminOverview(activeStudioCalendarId || undefined);
      await loadPublic(activeStudioCalendarId || undefined);
      notify(`Day ${day.day_number} photograph removed.`, 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const renderView = () => {
  // ---------------------------------------------------------------------------
  // Public Wedding Guest Photo Sharing (/wedding-share/:token)
  // ---------------------------------------------------------------------------
  if (route === 'wedding-share' && weddingShareToken) {
    return (
      <WeddingGuestSharePage
        token={weddingShareToken}
        onNavigateHome={() => void navigate('home', 'overview', undefined, null, null, null, null)}
      />
    );
  }

  // ---------------------------------------------------------------------------
  // Public Social & Family Keepsake Sharing (/share/:token)
  // ---------------------------------------------------------------------------
  if (route === 'social-share' && socialShareToken) {
    return (
      <PublicSharePage
        token={socialShareToken}
        onNavigateHome={() => void navigate('home', 'overview', undefined, null, null, null, null)}
        onNavigateSignIn={() => void navigate('login')}
        onNavigateSignup={() => void navigate('signup')}
      />
    );
  }

  // ---------------------------------------------------------------------------
  // Standalone Memory Wall Viewer (/memory-wall/:id) & Experience (/experience/:id)
  // ---------------------------------------------------------------------------
  if (route === 'memory-wall' && selectedMemoryWallId) {
    return (
      <MemoryWallViewerPage
        wallId={selectedMemoryWallId}
        isAuthenticated={Boolean(authStatus?.authenticated && authStatus?.user)}
        onBackWorkspace={() => {
          if (authStatus?.authenticated && authStatus?.user) {
            void navigate('workspace', 'my-memory-walls');
          } else {
            void navigate('home');
          }
        }}
        onManageWall={(wallId) => {
          setMemoryWallStudioSection('entries');
          void navigate('workspace', 'memory-wall-studio', undefined, null, wallId);
        }}
        onNavigateLogin={() => void navigate('login')}
        onNavigateSignUp={() => void navigate('signup')}
      />
    );
  }

  if (route === 'experience' && selectedExperienceId) {
    return (
      <div
        className="min-h-screen p-4 sm:p-8"
        style={{ backgroundColor: 'var(--app-background)', color: 'var(--app-text)' }}
      >
        <div className="max-w-6xl mx-auto space-y-4">
          <div className="flex items-center justify-end gap-2">
            <LanguageDropdown id="experience-language-select" compactOnMobile />
            <AccessibilityTrigger compact />
          </div>
          <main id="main-content" tabIndex={-1} className="focus:outline-none">
            <ExperienceWorkspaceView
              experienceId={selectedExperienceId}
              isAuthenticated={Boolean(authStatus?.authenticated && authStatus?.user)}
              currentUserId={authStatus?.user?.id || null}
              onBack={() => {
                if (authStatus?.authenticated && authStatus?.user) {
                  void navigate('workspace', 'my-milestones');
                } else {
                  void navigate('home');
                }
              }}
              onWorkspaceChanged={loadWorkspaceOnly}
              onPreviewGuestPage={(sharePath) => {
                const tokenPart = sharePath.replace(/^\/wedding-share\//, '').split('/')[0] || '';
                if (tokenPart) {
                  void navigate('wedding-share', 'overview', undefined, null, null, null, decodeURIComponent(tokenPart));
                }
              }}
            />
          </main>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Invitation Landing Route (/invite/:token)
  // ---------------------------------------------------------------------------
  if (route === 'invite') {
    const activeToken = inviteToken || pendingInviteToken || '';
    const goInviteAuth = async (target: 'login' | 'signup') => {
      if (activeToken) {
        savePendingInvite(activeToken);
      }
      if (authStatus?.authenticated) {
        const sb = getSupabaseClient();
        if (sb) await sb.auth.signOut().catch(() => null);
        await logoutAdmin().catch(() => null);
        setAuthStatus((prev) =>
          prev ? { ...prev, authenticated: false, user: null } : null
        );
      }
      await navigate(target, 'overview', undefined, activeToken || null);
    };

    return (
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center px-4" style={{ backgroundColor: 'var(--app-background)' }}><p className="font-serif-display text-2xl" style={{ color: 'var(--app-muted)' }}>Loading...</p></div>}>
        <InvitationLandingPage
          token={activeToken}
          authChecking={authChecking}
          isAuthenticated={Boolean(authStatus?.authenticated && authStatus?.user)}
          user={authStatus?.user || null}
          onAccepted={async (accepted) => {
            savePendingInvite(null);
            setInviteToken(null);
            if (accepted.resourceType === 'memory_wall' && accepted.memoryWallId) {
              await checkAuthAndInit();
              await navigate('memory-wall', 'overview', undefined, null, accepted.memoryWallId);
              return;
            }
            if (accepted.resourceType === 'experience' && accepted.experienceId) {
              await checkAuthAndInit();
              await navigate('workspace', 'experience-studio', undefined, null, null, accepted.experienceId);
              return;
            }
            const targetId = accepted.calendarId || selectedCalendarId || undefined;
            if (accepted.calendarId) {
              persistSelectedCalendarId(accepted.calendarId);
            }
            await checkAuthAndInit(targetId);
            await loadPublic(targetId);
            await navigate('calendar', 'overview', targetId, null);
          }}
          onNavigateLogin={() => void goInviteAuth('login')}
          onNavigateSignUp={() => void goInviteAuth('signup')}
        />
      </Suspense>
    );
  }

  // ---------------------------------------------------------------------------
  // Authentication Routes (/login, /forgot-password, /reset-password, /signup)
  // ---------------------------------------------------------------------------
  if (
    route === 'login' ||
    route === 'forgot-password' ||
    route === 'reset-password'
  ) {
    if (authChecking && route === 'login') {
      return (
        <div
          className="min-h-screen flex items-center justify-center px-4"
          style={{ backgroundColor: 'var(--app-background)' }}
        >
          <p className="font-serif-display text-2xl" style={{ color: 'var(--app-muted)' }}>
            Checking session...
          </p>
        </div>
      );
    }
    const authMode: AuthPageMode =
      route === 'forgot-password'
        ? 'forgot'
        : route === 'reset-password'
        ? 'reset'
        : 'login';
    return (
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center px-4" style={{ backgroundColor: 'var(--app-background)' }}><p className="font-serif-display text-2xl" style={{ color: 'var(--app-muted)' }}>Loading...</p></div>}>
        <LoginPage
          mode={authMode}
          needsSetup={Boolean(authStatus?.needsSetup)}
          supabaseConfigured={Boolean(authStatus?.supabaseConfigured)}
          hasPendingInvite={Boolean(pendingInviteToken)}
          onAuthenticated={handlePostAuthRedirect}
          onNavigateSignUp={() => void navigate('signup')}
          onNavigateMode={(nextMode) => {
            if (nextMode === 'forgot') void navigate('forgot-password');
            else if (nextMode === 'reset') void navigate('reset-password');
            else void navigate('login');
          }}
          onBackHome={() => {
            savePendingInvite(null);
            void navigate('home', 'overview', undefined, null);
          }}
        />
      </Suspense>
    );
  }

  if (route === 'signup') {
    const queryInvite =
      new URLSearchParams(window.location.search).get('inviteToken') ||
      new URLSearchParams(window.location.search).get('invite') ||
      undefined;
    const effectiveSignUpInvite =
      queryInvite || pendingInviteToken || getStoredPendingInviteToken() || undefined;
    return (
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center px-4" style={{ backgroundColor: 'var(--app-background)' }}><p className="font-serif-display text-2xl" style={{ color: 'var(--app-muted)' }}>Loading...</p></div>}>
        <SignUpPage
          inviteToken={effectiveSignUpInvite}
          onRegistered={async ({ requiresEmailVerification }) => {
            if (!requiresEmailVerification) {
              await handlePostAuthRedirect();
            }
          }}
          onNavigateLogin={() => void navigate('login')}
          onBackHome={() => {
            savePendingInvite(null);
            void navigate('home', 'overview', undefined, null);
          }}
        />
      </Suspense>
    );
  }

  // ---------------------------------------------------------------------------
  // Root Auth Loading / Error Guard (Prevent Public Marketing Flash on /)
  // ---------------------------------------------------------------------------
  const isAuthenticatedSession = Boolean(authStatus?.authenticated && authStatus?.user);

  if (route === 'home' && authChecking) {
    return (
      <div
        data-testid="home-auth-loading"
        className="min-h-screen flex items-center justify-center px-4"
        style={{ backgroundColor: 'var(--app-background)' }}
        role="status"
        aria-live="polite"
      >
        <div className="text-center space-y-2">
          <p className="font-serif-display text-2xl sm:text-3xl" style={{ color: 'var(--app-text)' }}>
            STORYNORA
          </p>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--app-muted)' }}>
            Loading…
          </p>
        </div>
      </div>
    );
  }

  if (route === 'home' && authError && !isAuthenticatedSession) {
    return (
      <div
        data-testid="home-auth-error"
        className="min-h-screen flex items-center justify-center px-4"
        style={{ backgroundColor: 'var(--app-background)' }}
      >
        <div className="max-w-md w-full app-surface p-8 text-center">
          <h1 className="font-serif-display text-3xl" style={{ color: 'var(--app-text)' }}>
            Unable to Verify Session
          </h1>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
            {authError}
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => void checkAuthAndInit()}
              className="app-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-medium"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                void navigate('login');
              }}
              className="app-btn-secondary min-h-[44px] px-5 py-2.5 text-sm font-medium"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Personalized Authenticated Home (/), Workspace & Studio Routes (/workspace/*, /admin/*)
  // ---------------------------------------------------------------------------
  if (route === 'admin' || route === 'workspace' || (route === 'home' && isAuthenticatedSession)) {
    if (authChecking) {
      return (
        <div
          className="min-h-screen flex items-center justify-center"
          style={{ backgroundColor: 'var(--app-background)' }}
        >
          <p className="font-serif-display text-2xl" style={{ color: 'var(--app-muted)' }}>
            Loading Personal Workspace...
          </p>
        </div>
      );
    }

    if (authError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center px-4"
          style={{ backgroundColor: 'var(--app-background)' }}
        >
          <div className="max-w-md w-full app-surface p-8 text-center">
            <h1 className="font-serif-display text-3xl" style={{ color: 'var(--app-text)' }}>
              Unable to Verify Session
            </h1>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {authError}
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={() => void checkAuthAndInit()}
                className="app-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-medium"
              >
                Retry Verification
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  void navigate('login');
                }}
                className="app-btn-secondary min-h-[44px] px-5 py-2.5 text-sm font-medium"
              >
                Go to Sign In
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (!authStatus?.authenticated || !authStatus.user) {
      return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center px-4" style={{ backgroundColor: 'var(--app-background)' }}><p className="font-serif-display text-2xl" style={{ color: 'var(--app-muted)' }}>Loading...</p></div>}>
          <LoginPage
            mode="login"
            needsSetup={Boolean(authStatus?.needsSetup)}
            supabaseConfigured={Boolean(authStatus?.supabaseConfigured)}
            onAuthenticated={handlePostAuthRedirect}
            onNavigateSignUp={() => void navigate('signup')}
            onNavigateMode={(nextMode) => {
              if (nextMode === 'forgot') void navigate('forgot-password');
              else if (nextMode === 'reset') void navigate('reset-password');
              else void navigate('login');
            }}
            onBackHome={() => void navigate('home')}
          />
        </Suspense>
      );
    }

    const activeSummary = calendars.find((c) => c.id === activeStudioCalendarId);
    const hasActiveCalendar = Boolean(activeStudioCalendarId && activeSummary && adminSettings);
    const isPlatformAdmin = authStatus.user.role === 'admin';
    const isCalendarAdmin = Boolean(activeSummary?.is_owner);
    const canEditContent = Boolean(activeSummary?.is_owner || activeSummary?.can_edit_content);
    const canCustomizeTheme = Boolean(
      activeSummary?.is_owner || adminCanCustomizeTheme || activeSummary?.can_customize_theme
    );

    const ownedCalendars = workspaceData?.ownedCalendars || calendars.filter((c) => c.is_owner);
    const sharedCalendars = workspaceData?.sharedCalendars || calendars.filter((c) => !c.is_owner);
    const ownedMemoryWalls = workspaceData?.ownedMemoryWalls || [];
    const sharedMemoryWalls = workspaceData?.sharedMemoryWalls || [];
    const ownedExperiences = workspaceData?.ownedExperiences || [];
    const sharedExperiences = workspaceData?.sharedExperiences || [];
    const hasOwnedResources =
      ownedCalendars.length > 0 || ownedMemoryWalls.length > 0 || ownedExperiences.length > 0;
    const unreadCount = unreadNotificationsOverride ?? workspaceData?.unreadNotificationsCount ?? 0;

    const handleOpenResource = (resourceType: ResourceType, resourceId: string) => {
      if (resourceType === 'calendar') {
        void handleSelectCalendar(resourceId, 'calendar');
      } else if (resourceType === 'memory_wall') {
        setMemoryWallStudioSection('entries');
        void selectAdminTab('memory-wall-studio', resourceId);
      } else {
        void selectAdminTab('experience-studio', undefined, resourceId);
      }
    };

    const calendarSlideshowItems: SlideshowSlideItem[] = adminDays
      .filter((d) => d.photo_url || d.message || d.photo_title)
      .map((d) => ({
        id: d.id,
        title: d.photo_title || `Day ${d.day_number}`,
        caption: d.message || d.caption || '',
        date: d.scheduled_date,
        imageUrl: d.photo_url || null,
      }));

    const isAllowedTab = (tab: AdminTab): boolean => {
      if (
        tab === 'overview' ||
        tab === 'mobile-memories' ||
        tab === 'mobile-family' ||
        tab === 'mobile-more' ||
        tab === 'my-calendars' ||
        tab === 'my-memory-walls' ||
        tab === 'my-milestones' ||
        tab === 'my-capsules' ||
        tab === 'shared' ||
        tab === 'favorites' ||
        tab === 'templates' ||
        tab === 'family-moments' ||
        tab === 'notifications' ||
        tab === 'account'
      ) {
        return true;
      }
      if (tab === 'memory-wall-studio') return Boolean(selectedMemoryWallId);
      if (tab === 'experience-studio') return Boolean(selectedExperienceId);
      if (tab === 'brand-studio' || tab === 'admin-storage') return isPlatformAdmin;
      if (tab === 'invitations') return hasOwnedResources || isCalendarAdmin;
      if (!hasActiveCalendar) return false;
      if (tab === 'calendar' || tab === 'gallery') return true;
      if (tab === 'photos' || tab === 'messages') return canEditContent;
      if (tab === 'design') return canCustomizeTheme || isCalendarAdmin;
      if (tab === 'family' || tab === 'settings') return isCalendarAdmin;
      return false;
    };

    const effectiveTab: AdminTab =
      route === 'home' ? 'overview' : isAllowedTab(adminTab) ? adminTab : 'overview';

    return (
      <div
        className="min-h-screen flex flex-col lg:flex-row"
        style={{ backgroundColor: 'var(--app-background)', color: 'var(--app-text)' }}
      >
        <Suspense fallback={<aside className="hidden lg:block w-64 shrink-0" />}>
          <AdminSidebar
            activeTab={effectiveTab}
            user={authStatus.user}
            mobileOpen={adminMobileOpen}
            calendars={calendars}
            selectedCalendarId={activeStudioCalendarId}
            hasOwnedResources={hasOwnedResources}
            canCustomizeTheme={canCustomizeTheme}
            canCreateCalendar
            unreadNotificationsCount={unreadCount}
            onSelectCalendar={(calId) => void handleSelectCalendar(calId, 'calendar')}
            onOpenCreateMemory={() => {
              setPreselectedTemplate(null);
              setExperienceSelectorOpen(true);
            }}
            onOpenCreateCalendar={() => {
              setPreselectedTemplate(null);
              setCreateCalendarModalOpen(true);
            }}
            onOpenCreateMemoryWall={() => {
              setPreselectedTemplate(null);
              setCreateMemoryWallModalOpen(true);
            }}
            onCloseMobile={() => setAdminMobileOpen(false)}
            onSelectTab={(tab) => void selectAdminTab(tab)}
            onOpenShareModal={() => setShareModalOpen(true)}
            onViewCalendar={() => {
              void loadPublic(activeStudioCalendarId || undefined);
              void navigate('calendar', 'overview', activeStudioCalendarId || undefined);
            }}
            onLogout={handleLogout}
          />
        </Suspense>

        <div className="flex-1 min-w-0 flex flex-col">
          {/* Mobile Workspace Header */}
          <div
            data-testid="workspace-mobile-header"
            className="lg:hidden sticky top-0 z-30 min-h-14 backdrop-blur-md border-b px-2.5 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-2 sm:gap-x-2"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setAdminMobileOpen(true)}
              aria-label="Open workspace navigation"
              className="order-1 min-h-[44px] min-w-[44px] -ml-1.5 sm:ml-0 flex items-center justify-center shrink-0 rounded-xl"
              style={{ color: 'var(--app-text)' }}
            >
              <Menu className="w-5 h-5" />
            </button>
            <span
              data-testid="workspace-mobile-title"
              className="order-2 flex-1 min-w-[70px] min-[360px]:min-w-[84px] font-serif-display text-base sm:text-xl font-medium truncate"
              style={{ color: 'var(--app-text)' }}
            >
              {adminSettings?.calendar_title || 'My Workspace'}
            </span>
            <div className="order-3 min-[360px]:order-4 flex items-center shrink-0">
              {isCalendarAdmin && hasActiveCalendar ? (
                <button
                  type="button"
                  onClick={() => setShareModalOpen(true)}
                  aria-label="Share My Advent Calendar"
                  className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-2.5 sm:px-3 text-xs font-medium flex items-center gap-1.5 shrink-0"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Share</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void selectAdminTab('overview')}
                  className="text-xs font-medium min-h-[44px] px-2 shrink-0 whitespace-nowrap"
                  style={{ color: 'var(--app-primary)' }}
                >
                  Workspace
                </button>
              )}
            </div>
            <button
              type="button"
              data-testid="workspace-mobile-toolbar-toggle"
              onClick={() => setMobileToolbarOpen((prev) => !prev)}
              aria-expanded={mobileToolbarOpen}
              aria-controls="workspace-mobile-toolbar-drawer"
              aria-label={mobileToolbarOpen ? 'Hide workspace tools' : 'Show workspace tools'}
              className="order-4 min-[360px]:hidden min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center shrink-0 transition-colors"
              style={{
                borderColor: 'var(--app-border)',
                backgroundColor: mobileToolbarOpen ? 'rgba(185, 145, 98, 0.14)' : 'transparent',
                color: 'var(--app-text)',
              }}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            <div
              id="workspace-mobile-toolbar-drawer"
              data-testid="workspace-mobile-toolbar"
              className={`order-5 min-[360px]:order-3 ${
                mobileToolbarOpen ? 'flex' : 'hidden'
              } min-[360px]:flex w-full min-[360px]:w-auto flex-wrap items-center justify-end gap-1 sm:gap-1.5 pt-1.5 pb-0.5 border-t min-[360px]:border-t-0 min-[360px]:pt-0 min-[360px]:pb-0 shrink-0`}
              style={{ borderColor: 'var(--app-border)' }}
            >
              <LanguageDropdown id="workspace-mobile-language-select" compactOnMobile />
              <AccessibilityTrigger compact />
              <div className="hidden sm:flex items-center">
                <PWAInstallButton variant="workspace-header" />
              </div>
            </div>
          </div>

          <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-8 lg:p-10 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-10 max-w-7xl w-full mx-auto focus:outline-none">
            {!isOnline && (
              <div
                className="mb-4 px-4 py-2.5 rounded-xl border text-xs font-medium"
                style={{
                  backgroundColor: 'rgba(143, 18, 56, 0.08)',
                  borderColor: 'var(--app-border)',
                  color: 'var(--app-text)',
                }}
              >
                {pwaCopy.offlineBanner}
              </div>
            )}
            {editingDay && canEditContent ? (
              <DailyContentEditor
                calendarId={activeStudioCalendarId}
                day={editingDay}
                onBack={() => setEditingDay(null)}
                onSaved={async () => {
                  await loadAdminOverview(activeStudioCalendarId);
                  await loadPublic(activeStudioCalendarId);
                }}
              />
            ) : effectiveTab === 'overview' ? (
              <WorkspaceOverview
                user={authStatus.user}
                ownedCalendars={ownedCalendars}
                sharedCalendars={sharedCalendars}
                ownedMemoryWalls={ownedMemoryWalls}
                sharedMemoryWalls={sharedMemoryWalls}
                ownedExperiences={ownedExperiences}
                sharedExperiences={sharedExperiences}
                upcomingEvents={workspaceData?.upcomingEvents || []}
                todaysMemories={workspaceData?.todaysMemories || []}
                recentMemories={workspaceData?.recentMemories || []}
                dailyMemoryStatus={dailyMemoryStatusOverride}
                onDailyStatusUpdated={setDailyMemoryStatusOverride}
                recentlyOpened={recentlyOpened}
                entitlements={workspaceData?.entitlements || null}
                recentActivity={workspaceData?.recentActivity || adminActivity}
                unreadNotificationsCount={unreadCount}
                workspaceError={workspaceError}
                onRetryWorkspace={() =>
                  void Promise.all([
                    loadWorkspaceOnly(),
                    loadAdminOverview(activeStudioCalendarId || ''),
                  ])
                }
                activeCalendarSettings={adminSettings}
                activeCalendarStats={adminStats}
                onCreateNewMemory={() => {
                  setPreselectedTemplate(null);
                  setPreselectedExperienceType(null);
                  setExperienceSelectorOpen(true);
                }}
                onExploreExperiences={() => {
                  setPreselectedTemplate(null);
                  setPreselectedExperienceType(null);
                  setExperienceSelectorOpen(true);
                }}
                onCreateCalendar={() => {
                  setPreselectedTemplate(null);
                  setPreselectedExperienceType(null);
                  setCreateCalendarModalOpen(true);
                }}
                onCreateMemoryWall={() => {
                  setPreselectedTemplate(null);
                  setPreselectedExperienceType(null);
                  setCreateMemoryWallModalOpen(true);
                }}
                onQuickCapture={(mode, fromDaily) => {
                  setQuickCaptureMode(mode);
                  setQuickCaptureMarkDaily(Boolean(fromDaily));
                  setQuickCaptureOpen(true);
                }}
                onCreateTimeCapsule={() => {
                  setPreselectedTemplate(null);
                  setPreselectedExperienceType('time_capsule');
                  setExperienceSelectorOpen(true);
                }}
                onCreateByCategory={(expType) => {
                  setPreselectedTemplate(null);
                  if (expType === 'calendar') {
                    setPreselectedExperienceType(null);
                    setCreateCalendarModalOpen(true);
                  } else if (expType === 'memory_wall') {
                    setPreselectedExperienceType(null);
                    setCreateMemoryWallModalOpen(true);
                  } else {
                    setPreselectedExperienceType(expType);
                    setExperienceSelectorOpen(true);
                  }
                }}
                onExploreDemo={(demoRoute) => void navigate(demoRoute)}
                onNavigateTab={(tab) => void selectAdminTab(tab)}
                onSelectCalendar={(calId, tab) => void handleSelectCalendar(calId, tab)}
                onOpenCalendarViewer={(calId) => {
                  persistSelectedCalendarId(calId);
                  void loadPublic(calId);
                  void navigate('calendar', 'overview', calId);
                }}
                onManageMemoryWall={(wallId) => {
                  setMemoryWallStudioSection('entries');
                  void selectAdminTab('memory-wall-studio', wallId);
                }}
                onOpenMemoryWallViewer={(wallId) =>
                  void navigate('memory-wall', 'overview', undefined, null, wallId)
                }
                onOpenExperience={(expId) => void selectAdminTab('experience-studio', undefined, expId)}
              />
            ) : effectiveTab === 'mobile-memories' ? (
              <MobileMemoriesHub
                ownedCalendars={ownedCalendars}
                sharedCalendars={sharedCalendars}
                ownedMemoryWalls={ownedMemoryWalls}
                sharedMemoryWalls={sharedMemoryWalls}
                ownedExperiences={ownedExperiences}
                sharedExperiences={sharedExperiences}
                onSelectCalendar={(calId, tab) => void handleSelectCalendar(calId, tab)}
                onOpenCalendarViewer={(calId) => {
                  persistSelectedCalendarId(calId);
                  void loadPublic(calId);
                  void navigate('calendar', 'overview', calId);
                }}
                onManageMemoryWall={(wallId) => {
                  setMemoryWallStudioSection('entries');
                  void selectAdminTab('memory-wall-studio', wallId);
                }}
                onOpenMemoryWallViewer={(wallId) =>
                  void navigate('memory-wall', 'overview', undefined, null, wallId)
                }
                onOpenExperience={(expId) => void selectAdminTab('experience-studio', undefined, expId)}
                onNavigateTab={(tab) => void selectAdminTab(tab)}
                onExploreExperiences={() => {
                  setPreselectedTemplate(null);
                  setExperienceSelectorOpen(true);
                }}
              />
            ) : effectiveTab === 'mobile-family' ? (
              <MobileFamilyHub
                ownedCalendars={ownedCalendars}
                sharedCalendars={sharedCalendars}
                ownedMemoryWalls={ownedMemoryWalls}
                sharedMemoryWalls={sharedMemoryWalls}
                ownedExperiences={ownedExperiences}
                sharedExperiences={sharedExperiences}
                activeCalendarId={activeStudioCalendarId}
                activeCalendarTitle={adminSettings?.calendar_title}
                babyName={adminSettings?.baby_name}
                isCalendarAdmin={isCalendarAdmin}
                hasOwnedResources={hasOwnedResources}
                unreadNotificationsCount={unreadCount}
                onUnreadCountChange={setUnreadNotificationsOverride}
                onSelectCalendar={(calId, tab) => void handleSelectCalendar(calId, tab)}
                onOpenCalendarViewer={(calId) => {
                  persistSelectedCalendarId(calId);
                  void loadPublic(calId);
                  void navigate('calendar', 'overview', calId);
                }}
                onOpenMemoryWallViewer={(wallId) =>
                  void navigate('memory-wall', 'overview', undefined, null, wallId)
                }
                onOpenExperience={(expId) => void selectAdminTab('experience-studio', undefined, expId)}
                onOpenResource={handleOpenResource}
                onInvitationsChanged={() => void loadAdminOverview(activeStudioCalendarId || '')}
              />
            ) : effectiveTab === 'mobile-more' ? (
              <MobileMoreHub
                user={authStatus.user}
                entitlements={workspaceData?.entitlements || null}
                onNavigateTab={(tab) => void selectAdminTab(tab)}
                onLogout={() => void handleLogout()}
              />
            ) : effectiveTab === 'my-calendars' ||
              effectiveTab === 'my-memory-walls' ||
              effectiveTab === 'my-milestones' ||
              effectiveTab === 'my-capsules' ||
              effectiveTab === 'shared' ? (
              <WorkspaceResourcesView
                mode={effectiveTab}
                ownedCalendars={ownedCalendars}
                sharedCalendars={sharedCalendars}
                ownedMemoryWalls={ownedMemoryWalls}
                sharedMemoryWalls={sharedMemoryWalls}
                ownedExperiences={ownedExperiences}
                sharedExperiences={sharedExperiences}
                onCreateCalendar={() => {
                  setPreselectedTemplate(null);
                  setCreateCalendarModalOpen(true);
                }}
                onCreateMemoryWall={() => {
                  setPreselectedTemplate(null);
                  setCreateMemoryWallModalOpen(true);
                }}
                onCreateExperience={() => {
                  setPreselectedTemplate(null);
                  setExperienceSelectorOpen(true);
                }}
                onOpenCalendarViewer={(calId) => {
                  persistSelectedCalendarId(calId);
                  void loadPublic(calId);
                  void navigate('calendar', 'overview', calId);
                }}
                onSelectCalendar={(calId, tab) => void handleSelectCalendar(calId, tab)}
                onShareCalendar={(cal) => {
                  setShareCalendarTarget({
                    id: cal.id,
                    title: cal.calendar_title,
                    babyName: cal.baby_name || '',
                  });
                  setShareModalOpen(true);
                }}
                onOpenMemoryWallViewer={(wallId) =>
                  void navigate('memory-wall', 'overview', undefined, null, wallId)
                }
                onManageMemoryWall={(wallId, sec = 'entries') => {
                  setMemoryWallStudioSection(sec);
                  void selectAdminTab('memory-wall-studio', wallId);
                }}
                onOpenExperience={(expId) => void selectAdminTab('experience-studio', undefined, expId)}
                onRefreshWorkspace={async () => {
                  await Promise.all([loadWorkspaceOnly(), loadAdminOverview(activeStudioCalendarId || '')]);
                }}
              />
            ) : effectiveTab === 'experience-studio' && selectedExperienceId ? (
              <ExperienceWorkspaceView
                experienceId={selectedExperienceId}
                isAuthenticated
                currentUserId={authStatus.user.id}
                onBack={() => void selectAdminTab('my-milestones', undefined, null)}
                onWorkspaceChanged={loadWorkspaceOnly}
                onPreviewGuestPage={(sharePath) => {
                  const tokenPart = sharePath.replace(/^\/wedding-share\//, '').split('/')[0] || '';
                  if (tokenPart) {
                    void navigate('wedding-share', 'overview', undefined, null, null, null, decodeURIComponent(tokenPart));
                  }
                }}
              />
            ) : effectiveTab === 'memory-wall-studio' && selectedMemoryWallId ? (
              <MemoryWallStudio
                wallId={selectedMemoryWallId}
                initialSection={memoryWallStudioSection}
                onBack={() => void selectAdminTab('my-memory-walls')}
                onOpenViewer={(wallId) =>
                  void navigate('memory-wall', 'overview', undefined, null, wallId)
                }
                onDeleted={async () => {
                  setSelectedMemoryWallId(null);
                  await loadWorkspaceOnly();
                  await selectAdminTab('my-memory-walls', null);
                }}
                onWorkspaceChanged={loadWorkspaceOnly}
              />
            ) : effectiveTab === 'templates' ? (
              <TemplatesGalleryView
                onUseTemplate={(tpl) => {
                  setPreselectedTemplate(tpl);
                  setExperienceSelectorOpen(true);
                }}
              />
            ) : effectiveTab === 'favorites' ? (
              <FavoritesSearchView onOpenResource={handleOpenResource} />
            ) : effectiveTab === 'family-moments' ? (
              <FamilyMomentsCalendarView
                ownedCalendars={ownedCalendars}
                ownedMemoryWalls={ownedMemoryWalls}
                ownedExperiences={ownedExperiences}
                allExperiences={[...ownedExperiences, ...sharedExperiences]}
                onOpenResource={handleOpenResource}
              />
            ) : effectiveTab === 'notifications' ? (
              <NotificationsCenterView
                onOpenResource={handleOpenResource}
                onUnreadCountChange={setUnreadNotificationsOverride}
              />
            ) : effectiveTab === 'calendar' ? (
              <CalendarManager
                calendarId={activeStudioCalendarId}
                calendarTitle={adminSettings?.calendar_title || 'Advent Calendar'}
                canEdit={canEditContent}
                isOwner={isCalendarAdmin}
                days={adminDays}
                onEditDay={(day) => {
                  if (canEditContent) setEditingDay(day);
                  else notify('Viewer access cannot edit days.', 'info');
                }}
                onDeleteDay={async (day) => {
                  if (!isCalendarAdmin) {
                    notify('Only the calendar owner can reset days.', 'error');
                    return;
                  }
                  await handleAdminDeleteDay(day);
                }}
                onReordered={(reordered) => {
                  setAdminDays(reordered);
                  void loadPublic(activeStudioCalendarId);
                }}
                onDuplicated={async (newCal) => {
                  await handleSelectCalendar(newCal.id, 'calendar');
                }}
                onOpenLivePreview={() => {
                  void loadPublic(activeStudioCalendarId || undefined);
                  void navigate('calendar', 'overview', activeStudioCalendarId || undefined);
                }}
                onOpenPdfExport={() => setCalendarPdfOpen(true)}
                onOpenSlideshow={() => setCalendarSlideshowOpen(true)}
                onOpenShareModal={() => {
                  setShareCalendarTarget(null);
                  setShareModalOpen(true);
                }}
              />
            ) : effectiveTab === 'photos' && canEditContent ? (
              <PhotoUploader
                calendarId={activeStudioCalendarId}
                days={adminDays}
                onUploaded={async () => {
                  await loadAdminOverview(activeStudioCalendarId);
                  await loadPublic(activeStudioCalendarId);
                }}
              />
            ) : effectiveTab === 'gallery' ? (
              <AdminGalleryView
                days={adminDays}
                onEditDay={(day) => {
                  if (canEditContent) setEditingDay(day);
                }}
                onDeletePhoto={async (day) => {
                  if (!isCalendarAdmin) {
                    notify('Only the calendar owner can delete photos.', 'error');
                    return;
                  }
                  await handleAdminDeletePhoto(day);
                }}
                onGoToUpload={() => void selectAdminTab(canEditContent ? 'photos' : 'calendar')}
              />
            ) : effectiveTab === 'messages' && canEditContent ? (
              <MessagesManager
                calendarId={activeStudioCalendarId}
                days={adminDays}
                onDayUpdated={async () => {
                  await loadAdminOverview(activeStudioCalendarId);
                  await loadPublic(activeStudioCalendarId);
                }}
              />
            ) : effectiveTab === 'design' && adminSettings ? (
              <DesignThemesPanel
                calendarId={activeStudioCalendarId}
                settings={adminSettings}
                savedTheme={
                  adminTheme ||
                  buildDefaultThemeConfig('elegant-christmas', activeStudioCalendarId)
                }
                canCustomize={canCustomizeTheme}
                onDirtyChange={setDesignDirty}
                onThemeSaved={async (updated) => {
                  setAdminTheme(updated);
                  setDesignDirty(false);
                  await loadAdminOverview(activeStudioCalendarId);
                  await loadPublic(activeStudioCalendarId);
                }}
              />
            ) : effectiveTab === 'brand-studio' && isPlatformAdmin ? (
              <AppearanceBrandStudioPanel />
            ) : effectiveTab === 'admin-storage' && isPlatformAdmin ? (
              <AdminStorageDashboard />
            ) : effectiveTab === 'invitations' && (hasOwnedResources || isCalendarAdmin) ? (
              <FamilyInvitationsManager
                calendarId={isCalendarAdmin ? activeStudioCalendarId : undefined}
                calendarTitle={adminSettings?.calendar_title}
                babyName={adminSettings?.baby_name}
                ownedCalendars={ownedCalendars}
                ownedMemoryWalls={ownedMemoryWalls}
                onChanged={() => void loadAdminOverview(activeStudioCalendarId || '')}
              />
            ) : effectiveTab === 'family' && isCalendarAdmin && hasActiveCalendar ? (
              <FamilyMembersManager
                calendarId={activeStudioCalendarId}
                isOwner={isCalendarAdmin}
                onChanged={() => void loadAdminOverview(activeStudioCalendarId)}
                onOwnershipTransferred={async () => {
                  await loadAdminOverview('');
                  await selectAdminTab('my-calendars');
                }}
                onGoToInvitations={() => void selectAdminTab('invitations')}
              />
            ) : effectiveTab === 'settings' && isCalendarAdmin && adminSettings ? (
              <SettingsPanel
                calendarId={activeStudioCalendarId}
                settings={adminSettings}
                isOwner={isCalendarAdmin}
                onSettingsSaved={async (updated) => {
                  setAdminSettings(updated);
                  await loadAdminOverview(activeStudioCalendarId);
                  await loadPublic(activeStudioCalendarId);
                }}
                onCalendarDeleted={async () => {
                  persistSelectedCalendarId('');
                  await loadAdminOverview('');
                  await selectAdminTab('my-calendars');
                }}
                onOpenDesignThemes={() => void selectAdminTab('design')}
                onOpenInvitations={() => void selectAdminTab('invitations')}
                onOpenAccountSettings={() => void selectAdminTab('account')}
              />
            ) : effectiveTab === 'account' ? (
              <AccountSettingsPanel
                user={authStatus.user}
                onUserUpdated={(updatedUser) => {
                  setAuthStatus((prev) =>
                    prev ? { ...prev, user: updatedUser } : prev
                  );
                }}
                onLogout={handleLogout}
              />
            ) : (
              <div className="py-12 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
                Loading workspace...
              </div>
            )}
          </main>
        </div>

        <ShareCalendarModal
          open={shareModalOpen}
          calendarId={shareCalendarTarget?.id || activeStudioCalendarId}
          calendarTitle={shareCalendarTarget?.title || adminSettings?.calendar_title || `${BRAND.name} Keepsake`}
          babyName={shareCalendarTarget?.babyName ?? adminSettings?.baby_name ?? ''}
          onClose={() => {
            setShareModalOpen(false);
            setShareCalendarTarget(null);
          }}
          onInvitationCreated={() => void loadAdminOverview(shareCalendarTarget?.id || activeStudioCalendarId)}
        />

        <CreateCalendarModal
          open={createCalendarModalOpen}
          initialTemplate={preselectedTemplate}
          onClose={() => {
            setCreateCalendarModalOpen(false);
            setPreselectedTemplate(null);
          }}
          onCreated={async (created) => {
            setDesignDirty(false);
            setEditingDay(null);
            setPreselectedTemplate(null);
            persistSelectedCalendarId(created.calendar.id);
            const studioRoute: AppRoute = route === 'admin' ? 'admin' : 'workspace';
            const nextUrl = buildPathForRoute(studioRoute, 'design', created.calendar.id);
            pushRouteHistory(nextUrl);
            setRoute(studioRoute);
            setAdminTab('design');
            await Promise.all([
              loadAdminOverview(created.calendar.id),
              loadPublic(created.calendar.id),
            ]);
          }}
        />

        <CreateMemoryWallModal
          open={createMemoryWallModalOpen}
          initialTemplate={preselectedTemplate}
          onClose={() => {
            setCreateMemoryWallModalOpen(false);
            setPreselectedTemplate(null);
          }}
          onCreated={async (createdWall) => {
            setMemoryWallStudioSection('entries');
            setPreselectedTemplate(null);
            await loadWorkspaceOnly();
            await selectAdminTab('memory-wall-studio', createdWall.id);
          }}
        />

        <ExperienceSelectorModal
          open={experienceSelectorOpen}
          preselectedTemplate={preselectedTemplate}
          initialExperienceType={preselectedExperienceType}
          onClose={() => {
            setExperienceSelectorOpen(false);
            setPreselectedTemplate(null);
            setPreselectedExperienceType(null);
          }}
          onStartCalendar={(tpl) => {
            setExperienceSelectorOpen(false);
            setPreselectedExperienceType(null);
            setPreselectedTemplate(tpl || null);
            setCreateCalendarModalOpen(true);
          }}
          onStartMemoryWall={(tpl) => {
            setExperienceSelectorOpen(false);
            setPreselectedExperienceType(null);
            setPreselectedTemplate(tpl || null);
            setCreateMemoryWallModalOpen(true);
          }}
          onCreatedExperience={async (detail) => {
            setExperienceSelectorOpen(false);
            setPreselectedTemplate(null);
            setPreselectedExperienceType(null);
            await loadWorkspaceOnly();
            await selectAdminTab('experience-studio', undefined, detail.experience.id);
          }}
        />

        {hasActiveCalendar && (
          <>
            <PdfBookExportModal
              open={calendarPdfOpen}
              resourceType="calendar"
              resourceId={activeStudioCalendarId}
              defaultTitle={adminSettings?.calendar_title || 'Advent Calendar'}
              defaultSubtitle={adminSettings?.baby_name || ''}
              onClose={() => setCalendarPdfOpen(false)}
            />
            <SlideshowPlayerModal
              open={calendarSlideshowOpen}
              title={adminSettings?.calendar_title || 'Advent Calendar'}
              items={calendarSlideshowItems}
              backgroundAudioUrl={adminSettings?.background_audio_url || null}
              onOpenPdfExport={() => {
                setCalendarSlideshowOpen(false);
                setCalendarPdfOpen(true);
              }}
              onClose={() => setCalendarSlideshowOpen(false)}
            />
          </>
        )}

        <Suspense fallback={null}>
          <QuickMemoryCaptureModal
            open={quickCaptureOpen}
            initialMode={quickCaptureMode}
            markDailyPromptOnSave={quickCaptureMarkDaily}
            calendars={[...ownedCalendars, ...sharedCalendars]}
            memoryWalls={[...ownedMemoryWalls, ...sharedMemoryWalls]}
            experiences={[...ownedExperiences, ...sharedExperiences]}
            onClose={() => {
              setQuickCaptureOpen(false);
              setQuickCaptureMarkDaily(false);
            }}
            onCreateMemoryWall={() => {
              setPreselectedTemplate(null);
              setCreateMemoryWallModalOpen(true);
            }}
            onSaved={async () => {
              if (quickCaptureMarkDaily) {
                setDailyMemoryStatusOverride(null);
              }
              await Promise.all([
                loadWorkspaceOnly(),
                loadAdminOverview(activeStudioCalendarId || ''),
                loadPublic(activeStudioCalendarId || undefined),
              ]);
            }}
          />
        </Suspense>

        <Suspense fallback={null}>
          <MobileBottomNav
            activeTab={effectiveTab}
            unreadNotificationsCount={unreadCount}
            hidden={
              adminMobileOpen ||
              quickCaptureOpen ||
              shareModalOpen ||
              createCalendarModalOpen ||
              createMemoryWallModalOpen ||
              experienceSelectorOpen ||
              calendarPdfOpen ||
              calendarSlideshowOpen ||
              Boolean(editingDay)
            }
            onSelectTab={(tab) => void selectAdminTab(tab)}
            onOpenQuickCapture={(mode = 'photo') => {
              setQuickCaptureMode(mode);
              setQuickCaptureMarkDaily(false);
              setQuickCaptureOpen(true);
            }}
            onCreateCalendar={() => {
              setPreselectedTemplate(null);
              setCreateCalendarModalOpen(true);
            }}
            onCreateMemoryWall={() => {
              setPreselectedTemplate(null);
              setCreateMemoryWallModalOpen(true);
            }}
            onExploreExperiences={() => {
              setPreselectedTemplate(null);
              setExperienceSelectorOpen(true);
            }}
          />
        </Suspense>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Generic Platform Landing (/), Interactive Demos (/demo/*) & Authorized Views
  // ---------------------------------------------------------------------------
  const isHomeRoute = route === 'home';
  const isDemoRoute = route.startsWith('demo-');
  const activeDemoRoute = (isDemoRoute ? route : 'demo-advent') as DemoRouteKey;
  const isAuthorizedCalendarView =
    !isHomeRoute &&
    !isDemoRoute &&
    Boolean(publicData && !publicData.requires_access && publicData.calendar?.id);

  const calendarMeta = isAuthorizedCalendarView ? publicData?.calendar : undefined;
  const activePublicTheme = isAuthorizedCalendarView ? publicData?.theme : undefined;
  const isDarkTheme = Boolean(activePublicTheme?.custom_design_settings?.isDark);
  const titleFontFamily = activePublicTheme
    ? FONT_FAMILY_MAP[activePublicTheme.typography_settings?.titleFont || 'cormorant']
    : 'var(--app-heading-font)';
  const bodyFontFamily = activePublicTheme
    ? FONT_FAMILY_MAP[activePublicTheme.typography_settings?.bodyFont || 'plus-jakarta']
    : 'var(--app-body-font)';

  const fallbackSnow = isAuthorizedCalendarView ? Boolean(calendarMeta?.snow_enabled ?? true) : false;
  const effectiveEffects: BackgroundEffectsSettings = activePublicTheme?.background_effects
    ? activePublicTheme.background_effects
    : {
        enabled: fallbackSnow,
        snow: fallbackSnow,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'none',
        patternOpacity: 0,
      };

  const renderDemoContent = (demoKey: DemoRouteKey) => {
    switch (demoKey) {
      case 'demo-advent':
        return <AdventCalendarDemo />;
      case 'demo-memory-wall':
        return <MemoryWallDemo />;
      case 'demo-baby':
        return <BabysFirstYearDemo />;
      case 'demo-time-capsule':
        return <TimeCapsuleDemo />;
      case 'demo-weddings':
        return <WeddingsPregnancyDemo />;
      case 'demo-birthdays':
        return <BirthdaysAnniversariesDemo />;
      default:
        return <AdventCalendarDemo />;
    }
  };

  return (
    <div
      className={`${isAuthorizedCalendarView ? 'calendar-scope ' : ''}min-h-screen flex flex-col relative overflow-x-hidden`}
      style={
        {
          fontFamily: bodyFontFamily,
          backgroundColor: activePublicTheme?.background_color || 'var(--app-background)',
          color: activePublicTheme?.typography_settings?.titleColor || 'var(--app-text)',
          '--calendar-heading-font': titleFontFamily,
          '--calendar-body-font': bodyFontFamily,
        } as CSSProperties
      }
    >
      {isAuthorizedCalendarView && (
        <Suspense fallback={null}>
          <ThemeBackgroundLayer theme={activePublicTheme} />
          <ThemeEffectsCanvas
            effects={effectiveEffects}
            accentColor={activePublicTheme?.typography_settings?.accentColor || '#C4A477'}
            isDark={isDarkTheme}
          />
        </Suspense>
      )}

      <Header
        title={
          isAuthorizedCalendarView
            ? calendarMeta?.calendar_title || BRAND.name
            : BRAND.name
        }
        activeRoute={route}
        onNavigate={(next) => void navigate(next)}
        musicEnabled={isAuthorizedCalendarView ? Boolean(calendarMeta?.music_enabled ?? true) : true}
        isMusicPlaying={isMusicPlaying}
        onToggleMusic={handleToggleMusic}
        isAuthenticated={Boolean(authStatus?.authenticated)}
        userRole={authStatus?.user?.role || null}
        onLogout={handleLogout}
        theme={activePublicTheme}
      />

      <main id="main-content" tabIndex={-1} className="flex-1 relative z-20 focus:outline-none">
          <Suspense fallback={<div className="min-h-[40vh] flex items-center justify-center px-4" role="status" aria-live="polite"><span className="text-sm" style={{ color: 'var(--app-muted)' }}>Loading experience…</span></div>}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {isHomeRoute ? (
                <PlatformLandingPage
                  isAuthenticated={Boolean(authStatus?.authenticated && authStatus?.user)}
                  onSignIn={() => void navigate('login')}
                  onSignUp={() => void navigate('signup')}
                  onOpenWorkspace={() => void navigate('workspace', 'overview')}
                  onOpenDemo={(demoRoute) => void navigate(demoRoute)}
                />
              ) : isDemoRoute ? (
                <DemoExperienceShell
                  currentRoute={activeDemoRoute}
                  isAuthenticated={isAuthenticatedSession}
                  onNavigateDemo={(nextDemo) => void navigate(nextDemo)}
                  onBackToExperiences={() => {
                    const targetAnchor = isAuthenticatedSession
                      ? 'discover-life-experiences'
                      : 'experiences';
                    void navigate('home').then(() => {
                      window.setTimeout(() => {
                        document
                          .getElementById(targetAnchor)
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }, 160);
                    });
                  }}
                  onSignUp={() => void navigate('signup')}
                  onOpenWorkspace={() => void navigate('home', 'overview')}
                  onCreateFromDemo={(demoRoute) => {
                    setPreselectedTemplate(null);
                    if (demoRoute === 'demo-advent') {
                      setPreselectedExperienceType(null);
                      void navigate('home', 'overview').then(() => setCreateCalendarModalOpen(true));
                    } else if (demoRoute === 'demo-memory-wall') {
                      setPreselectedExperienceType(null);
                      void navigate('home', 'overview').then(() => setCreateMemoryWallModalOpen(true));
                    } else {
                      const mapped: ExperienceType =
                        demoRoute === 'demo-baby'
                          ? 'baby_first_year'
                          : demoRoute === 'demo-time-capsule'
                          ? 'time_capsule'
                          : demoRoute === 'demo-weddings'
                          ? 'wedding'
                          : 'birthday';
                      setPreselectedExperienceType(mapped);
                      void navigate('home', 'overview').then(() => setExperienceSelectorOpen(true));
                    }
                  }}
                >
                  {renderDemoContent(activeDemoRoute)}
                </DemoExperienceShell>
              ) : publicError ? (
          <div className="max-w-lg mx-auto my-16 px-4 text-center">
            <div className="app-surface p-8 backdrop-blur-md">
              <h1 className="font-serif-display text-3xl" style={{ color: 'var(--app-text)' }}>
                Unable to Load Calendar
              </h1>
              <p className="mt-2 text-sm" style={{ color: 'var(--app-muted)' }}>
                {publicError}
              </p>
              <button
                type="button"
                onClick={() => void loadPublic()}
                className="app-btn-primary mt-5 min-h-[44px] px-5 py-2 text-sm font-medium"
              >
                Try Again
              </button>
            </div>
          </div>
        ) : publicLoading && !publicData ? (
          <div className="min-h-[65vh] flex items-center justify-center px-4">
            <p className="font-serif-display text-2xl" style={{ color: 'var(--app-muted)' }}>
              Loading...
            </p>
          </div>
        ) : !isAuthorizedCalendarView ? (
          publicData?.requires_access &&
          publicData.access_mode === 'password' &&
          Boolean(publicData.calendar?.id || selectedCalendarId) ? (
            <FamilyAccessGate
              calendarTitle="Private Advent Calendar"
              babyName=""
              accessMode={publicData.access_mode}
              publicEnabled={publicData.public_calendar_enabled}
              accessReason={publicData.access_reason}
              onUnlockPassword={async (pw) => {
                const targetId = publicData.calendar?.id || selectedCalendarId;
                await unlockWithFamilyPassword(pw, targetId || undefined);
                await loadPublic(targetId || undefined);
              }}
              onGoToLogin={() => void navigate('login')}
              onGoToSignUp={() => void navigate('signup')}
            />
          ) : (
            <AccessDeniedPage
              variant="calendar"
              reason={
                publicData?.access_reason ||
                (authStatus?.authenticated ? 'no_calendar' : 'invite_required')
              }
              isAuthenticated={Boolean(authStatus?.authenticated && authStatus?.user)}
              onNavigateLogin={() =>
                authStatus?.authenticated
                  ? void navigate('workspace', 'overview')
                  : void navigate('login')
              }
              onNavigateSignUp={() => void navigate('signup')}
              onBackHome={() => void navigate('home')}
            />
          )
        ) : route === 'memories' ? (
          <PhotoGallery
            days={publicData?.days || []}
            babyName={calendarMeta?.baby_name}
            loading={publicLoading}
            theme={activePublicTheme}
            onOpenMemory={(day) => setSelectedDay(day)}
            onBackToCalendar={() => void navigate('calendar')}
          />
        ) : (
          <>
            <HeroSection
              babyName={calendarMeta?.baby_name || ''}
              calendarYear={calendarMeta?.calendar_year || 2026}
              heroTitle={calendarMeta?.hero_title || 'A Little Surprise Every Day'}
              heroSubtitle={
                calendarMeta?.hero_subtitle ||
                '24 days. 24 little memories. One beautiful story.'
              }
              timezone={calendarMeta?.timezone || 'Europe/Bucharest'}
              countdownVisible={Boolean(calendarMeta?.countdown_visible ?? true)}
              todayAvailableNumber={todayAvailableDay?.day_number || null}
              theme={activePublicTheme}
              onOpenToday={() =>
                todayAvailableDay && handleSelectPublicDay(todayAvailableDay)
              }
              onExploreCalendar={() => {
                document
                  .getElementById('advent-grid')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

              <AdventCalendar
                days={publicData?.days || []}
                openedDayNumbers={openedDoors}
                loading={publicLoading}
                theme={activePublicTheme}
                onSelectDay={handleSelectPublicDay}
              />
            </>
            )}
          </motion.div>
          </AnimatePresence>
          </Suspense>
      </main>

      {!isHomeRoute && !isDemoRoute && (
        <footer
          className="relative z-20 border-t backdrop-blur-md py-6 px-4 sm:px-6 transition-colors"
          style={{
            borderColor: activePublicTheme?.tile_settings?.borderColor || 'var(--app-border)',
            backgroundColor: activePublicTheme
              ? isDarkTheme
                ? 'rgba(13, 30, 24, 0.86)'
                : 'rgba(250, 248, 243, 0.88)'
              : 'var(--app-surface-tint)',
          }}
        >
          <div
            className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs pb-14 sm:pb-0 sm:pr-36"
            style={{
              color:
                activePublicTheme?.typography_settings?.subtitleColor || 'var(--app-muted)',
            }}
          >
            <p>
              {isAuthorizedCalendarView
                ? `${calendarMeta?.calendar_title || BRAND.name} · ${calendarMeta?.calendar_year || 2026}`
                : `${BRAND.name} · ${BRAND.tagline}`}
            </p>
            <div className="flex items-center gap-4">
              {isAuthorizedCalendarView ? (
                <button
                  type="button"
                  onClick={() => void navigate('memories')}
                  className="hover:opacity-80 transition-opacity"
                >
                  Our Little Memories
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void navigate('home')}
                  className="hover:opacity-80 transition-opacity"
                >
                  Home
                </button>
              )}
              <span aria-hidden="true">·</span>
              {authStatus?.authenticated ? (
                <button
                  type="button"
                  onClick={() => void navigate('workspace')}
                  className="hover:opacity-80 transition-opacity"
                >
                  My Workspace
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void navigate('login')}
                  className="hover:opacity-80 transition-opacity"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        </footer>
      )}

      {isAuthorizedCalendarView && (
        <PhotoModal
          calendarId={calendarMeta?.id}
          day={selectedDay}
          availableDays={availableDays}
          babyName={calendarMeta?.baby_name}
          soundEffectsEnabled={calendarMeta?.sound_effects_enabled ?? true}
          confettiEnabled={calendarMeta?.confetti_enabled ?? true}
          commentsEnabled
          canComment={Boolean(authStatus?.authenticated || authStatus?.guestViewer)}
          currentUserId={authStatus?.user?.id || null}
          currentGuestMemberId={authStatus?.guestViewer?.memberId || null}
          guestDisplayName={
            !authStatus?.authenticated ? authStatus?.guestViewer?.memberName || null : null
          }
          theme={activePublicTheme}
          onClose={() => setSelectedDay(null)}
          onNavigateDay={(d) => {
            markDoorOpened(d.day_number);
            setSelectedDay(d);
          }}
        />
      )}
      <OfflineIndicator isOnline={isOnline} />
    </div>
  );
  };

  return (
    <>
      <SkipLinksBar />
      <MotionConfig reducedMotion={effectiveReducedMotion ? 'always' : 'user'}>
        {renderView()}
      </MotionConfig>
      <AccessibilityDialog
        activeRoute={route}
        onNavigate={(next) => void navigate(next)}
        isAuthenticated={Boolean(authStatus?.authenticated && authStatus?.user)}
      />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <I18nProvider>
        <AccessibilityProvider>
          <OverlayHistoryProvider>
            <GlobalAppearanceProvider>
              <PWAProvider>
                <AppErrorBoundary>
                  <Suspense fallback={<div className="min-h-screen flex items-center justify-center px-4" role="status" aria-live="polite"><span className="text-sm" style={{ color: 'var(--app-muted)' }}>Loading STORYNORA…</span></div>}>
                    <AppContent />
                  </Suspense>
                </AppErrorBoundary>
                <CookieConsentManager />
              </PWAProvider>
            </GlobalAppearanceProvider>
          </OverlayHistoryProvider>
        </AccessibilityProvider>
      </I18nProvider>
    </ToastProvider>
  );
}
