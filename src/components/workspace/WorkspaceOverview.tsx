import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Baby,
  Bell,
  Cake,
  CalendarDays,
  CalendarHeart,
  CalendarPlus,
  Camera,
  Clock,
  ExternalLink,
  HardDrive,
  Heart,
  ImagePlus,
  Images,
  Layers,
  Lock,
  Mic,
  Paintbrush,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  ActivityLogRecord,
  CalendarSettings,
  CalendarSummary,
  DailyMemoryStatus,
  DashboardStats,
  EntitlementSnapshot,
  ExperienceSummary,
  ExperienceType,
  FamilyEventRecord,
  MemoryWallSummary,
  ResourceType,
  UserProfile,
  WorkspaceMemoryHighlightItem,
} from '../../types/calendar';
import type { AdminTab } from '../admin/AdminSidebar';
import type { DemoRouteKey } from '../../data/demoExperiences';
import { getThemePreset } from '../../lib/themes';
import { useI18n } from '../../lib/i18n';
import { formatLocalizedDate, getMobileCopy } from '../../lib/mobileI18n';
import { formatStorageBytes, getStorageStatusPresentation } from '../../lib/storageFormat';
import { PWAInstallButton } from '../PWAInstallButton';
import { OneMemoryADayCard } from './OneMemoryADayCard';
import { FamilyRecapCard } from './FamilyRecapCard';
import { DiscoverLifeExperiencesSection } from './DiscoverLifeExperiencesSection';

type ExperienceCategoryKey =
  | 'all'
  | 'advent'
  | 'memory_wall'
  | 'baby_first_year'
  | 'time_capsule'
  | 'wedding_pregnancy'
  | 'birthday_anniversary';

interface NormalizedPersonalResource {
  id: string;
  resourceType: ResourceType;
  category: Exclude<ExperienceCategoryKey, 'all'>;
  title: string;
  subtitle: string;
  coverUrl: string | null;
  themeId: CalendarSummary['theme_id'];
  dateStr: string;
  isOwner: boolean;
  roleLabel: string;
  statusLabel: string;
  canManage: boolean;
  isSealed: boolean;
  onView: () => void;
  onManage?: () => void;
}

interface WorkspaceOverviewProps {
  user: UserProfile;
  ownedCalendars: CalendarSummary[];
  sharedCalendars: CalendarSummary[];
  ownedMemoryWalls: MemoryWallSummary[];
  sharedMemoryWalls: MemoryWallSummary[];
  ownedExperiences?: ExperienceSummary[];
  sharedExperiences?: ExperienceSummary[];
  upcomingEvents?: FamilyEventRecord[];
  todaysMemories?: WorkspaceMemoryHighlightItem[];
  recentMemories?: WorkspaceMemoryHighlightItem[];
  dailyMemoryStatus?: DailyMemoryStatus | null;
  onDailyStatusUpdated?: (status: DailyMemoryStatus) => void;
  recentlyOpened?: Array<{
    resource_type: ResourceType;
    resource_id: string;
    title: string;
    subtitle?: string;
    opened_at: string;
  }>;
  entitlements?: EntitlementSnapshot | null;
  recentActivity: ActivityLogRecord[];
  unreadNotificationsCount?: number;
  workspaceError?: string | null;
  onRetryWorkspace?: () => void;
  activeCalendarSettings: CalendarSettings | null;
  activeCalendarStats: DashboardStats | null;
  onCreateNewMemory: () => void;
  onExploreExperiences: () => void;
  onCreateCalendar: () => void;
  onCreateMemoryWall: () => void;
  onQuickCapture?: (mode: 'photo' | 'camera' | 'video' | 'voice' | 'note', fromDailyPrompt?: boolean) => void;
  onCreateTimeCapsule?: () => void;
  onCreateByCategory?: (type: ExperienceType) => void;
  onExploreDemo?: (demoRoute: DemoRouteKey) => void;
  onNavigateTab: (tab: AdminTab) => void;
  onSelectCalendar: (calendarId: string, targetTab?: AdminTab) => void;
  onOpenCalendarViewer: (calendarId: string) => void;
  onManageMemoryWall: (wallId: string) => void;
  onOpenMemoryWallViewer: (wallId: string) => void;
  onOpenExperience: (experienceId: string) => void;
}

function formatWorkspaceActivity(action: string, details: Record<string, unknown>): string {
  if (action === 'calendar_created') return `Created Advent Calendar "${String(details.title || '')}"`;
  if (action === 'memory_wall_created') return `Created Memory Wall "${String(details.title || '')}"`;
  if (action === 'experience_created') return `Created "${String(details.title || 'New Experience')}"`;
  if (action === 'experience_entry_created') return `Added keepsake "${String(details.title || 'Entry')}"`;
  if (action === 'time_capsule_sealed') return `Sealed Time Capsule "${String(details.title || '')}"`;
  if (action === 'time_capsule_opened') return `Opened Time Capsule "${String(details.title || '')}"`;
  if (action === 'memory_wall_entry_created') return `Added memory "${String(details.title || 'Photo')}"`;
  if (action === 'photo_uploaded') return `Uploaded photograph for Day ${details.dayNumber ?? ''}`;
  if (action === 'day_updated') return `Updated Day ${details.dayNumber ?? ''}`;
  if (action === 'invitation_created') return `Created invitation for ${String(details.invitedName || 'Family')}`;
  if (action === 'invitation_accepted') return `${String(details.invitedName || 'Guest')} accepted an invitation`;
  if (action === 'theme_updated') return `Updated theme design (${String(details.themeId || '')})`;
  return action.replace(/_/g, ' ');
}

function getTimeGreeting(copy: ReturnType<typeof getMobileCopy>['dashboard']): string {
  const hour = new Date().getHours();
  if (hour < 12) return copy.greetingMorning;
  if (hour < 18) return copy.greetingAfternoon;
  return copy.greetingEvening;
}

function getUserInitials(name?: string, email?: string): string {
  const source = (name || email || 'SN').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function mapDemoRouteToExperienceType(demoRoute: DemoRouteKey): ExperienceType {
  switch (demoRoute) {
    case 'demo-advent':
      return 'calendar';
    case 'demo-memory-wall':
      return 'memory_wall';
    case 'demo-baby':
      return 'baby_first_year';
    case 'demo-time-capsule':
      return 'time_capsule';
    case 'demo-weddings':
      return 'wedding';
    case 'demo-birthdays':
      return 'birthday';
  }
}

export function WorkspaceOverview({
  user,
  ownedCalendars,
  sharedCalendars,
  ownedMemoryWalls,
  sharedMemoryWalls,
  ownedExperiences = [],
  sharedExperiences = [],
  upcomingEvents = [],
  todaysMemories = [],
  recentMemories = [],
  dailyMemoryStatus,
  onDailyStatusUpdated,
  recentlyOpened = [],
  entitlements,
  recentActivity,
  unreadNotificationsCount = 0,
  workspaceError = null,
  onRetryWorkspace,
  activeCalendarSettings,
  activeCalendarStats,
  onCreateNewMemory,
  onExploreExperiences,
  onCreateCalendar,
  onCreateMemoryWall,
  onQuickCapture,
  onCreateTimeCapsule,
  onCreateByCategory,
  onExploreDemo,
  onNavigateTab,
  onSelectCalendar,
  onOpenCalendarViewer,
  onManageMemoryWall,
  onOpenMemoryWallViewer,
  onOpenExperience,
}: WorkspaceOverviewProps) {
  const { language } = useI18n();
  const mobileCopy = getMobileCopy(language);
  const dashCopy = mobileCopy.dashboard;
  const homeCopy = mobileCopy.home;

  const [selectedCategory, setSelectedCategory] = useState<ExperienceCategoryKey>('all');

  const milestonesCount = ownedExperiences.filter((e) => e.experience_type !== 'time_capsule').length;
  const capsulesCount = ownedExperiences.filter((e) => e.experience_type === 'time_capsule').length;
  const totalShared = sharedCalendars.length + sharedMemoryWalls.length + sharedExperiences.length;
  const totalOwned = ownedCalendars.length + ownedMemoryWalls.length + ownedExperiences.length;
  const totalResources = totalOwned + totalShared;

  const greetingName = user.full_name?.trim() || user.email?.split('@')[0] || '';
  const greetingText = greetingName
    ? `${getTimeGreeting(dashCopy)}, ${greetingName}`
    : getTimeGreeting(dashCopy);

  const roleLabelFor = (isOwner: boolean, resourceRole: string, canEdit: boolean): string => {
    if (isOwner || resourceRole === 'owner') return homeCopy.roleOwner;
    if (resourceRole === 'editor' || canEdit) return homeCopy.roleEditor;
    return homeCopy.roleViewer;
  };

  const categoryConfigs: Array<{
    key: Exclude<ExperienceCategoryKey, 'all'>;
    label: string;
    icon: typeof CalendarDays;
    createType: ExperienceType;
  }> = useMemo(
    () => [
      { key: 'advent', label: homeCopy.catAdvent, icon: CalendarDays, createType: 'calendar' },
      { key: 'memory_wall', label: homeCopy.catWalls, icon: Images, createType: 'memory_wall' },
      { key: 'baby_first_year', label: homeCopy.catBaby, icon: Baby, createType: 'baby_first_year' },
      { key: 'time_capsule', label: homeCopy.catCapsules, icon: Clock, createType: 'time_capsule' },
      { key: 'wedding_pregnancy', label: homeCopy.catWeddings, icon: Heart, createType: 'wedding' },
      { key: 'birthday_anniversary', label: homeCopy.catBirthdays, icon: Cake, createType: 'birthday' },
    ],
    [homeCopy]
  );

  const normalizedResources = useMemo<NormalizedPersonalResource[]>(() => {
    const items: NormalizedPersonalResource[] = [];

    for (const cal of [...ownedCalendars, ...sharedCalendars]) {
      const canManage = Boolean(cal.is_owner || cal.can_edit_content || cal.can_customize_theme);
      items.push({
        id: `cal-${cal.id}`,
        resourceType: 'calendar',
        category: 'advent',
        title: cal.calendar_title,
        subtitle: `${cal.calendar_year} · ${cal.photos_count ?? 0} ${dashCopy.mediaPhoto.toLowerCase()}`,
        coverUrl: cal.cover_url || null,
        themeId: cal.theme_id,
        dateStr: cal.updated_at || cal.created_at || '',
        isOwner: cal.is_owner,
        roleLabel: roleLabelFor(cal.is_owner, cal.resource_role, cal.can_edit_content),
        statusLabel: cal.is_archived ? homeCopy.statusArchived : homeCopy.statusActive,
        canManage,
        isSealed: false,
        onView: () => onOpenCalendarViewer(cal.id),
        onManage: canManage ? () => onSelectCalendar(cal.id, 'calendar') : undefined,
      });
    }

    for (const wall of [...ownedMemoryWalls, ...sharedMemoryWalls]) {
      const canManage = Boolean(wall.is_owner || wall.can_upload_photos || wall.can_customize_theme);
      items.push({
        id: `wall-${wall.id}`,
        resourceType: 'memory_wall',
        category: 'memory_wall',
        title: wall.title,
        subtitle: `${wall.entries_count} memories · ${wall.layout_style}`,
        coverUrl: wall.cover_url || null,
        themeId: wall.theme_id,
        dateStr: wall.updated_at || wall.created_at || '',
        isOwner: wall.is_owner,
        roleLabel: roleLabelFor(wall.is_owner, wall.resource_role, wall.can_upload_photos),
        statusLabel: wall.is_archived ? homeCopy.statusArchived : homeCopy.statusActive,
        canManage,
        isSealed: false,
        onView: () => onOpenMemoryWallViewer(wall.id),
        onManage: canManage ? () => onManageMemoryWall(wall.id) : undefined,
      });
    }

    for (const exp of [...ownedExperiences, ...sharedExperiences]) {
      let category: Exclude<ExperienceCategoryKey, 'all'> = 'birthday_anniversary';
      if (exp.experience_type === 'baby_first_year') category = 'baby_first_year';
      else if (exp.experience_type === 'time_capsule') category = 'time_capsule';
      else if (exp.experience_type === 'wedding' || exp.experience_type === 'pregnancy') {
        category = 'wedding_pregnancy';
      }

      const canManage = Boolean(exp.is_owner || exp.can_edit_content || exp.can_customize_theme);
      let statusLabel = homeCopy.statusActive;
      if (exp.experience_type === 'time_capsule') {
        statusLabel = exp.is_capsule_locked || exp.capsule_status === 'sealed'
          ? homeCopy.statusSealed
          : exp.capsule_status === 'opened'
          ? homeCopy.statusOpened
          : homeCopy.statusActive;
      } else if (exp.is_archived) {
        statusLabel = homeCopy.statusArchived;
      }

      items.push({
        id: `exp-${exp.id}`,
        resourceType: 'experience',
        category,
        title: exp.title,
        subtitle: `${exp.chapters_count} chapters · ${exp.entries_count} memories`,
        coverUrl: exp.cover_url || null,
        themeId: exp.theme_id,
        dateStr: exp.event_date || exp.updated_at || exp.created_at || '',
        isOwner: exp.is_owner,
        roleLabel: roleLabelFor(exp.is_owner, exp.resource_role, exp.can_edit_content),
        statusLabel,
        canManage,
        isSealed: Boolean(exp.is_capsule_locked),
        onView: () => onOpenExperience(exp.id),
        onManage: canManage ? () => onOpenExperience(exp.id) : undefined,
      });
    }

    return items.sort((a, b) => String(b.dateStr || '').localeCompare(String(a.dateStr || '')));
  }, [
    ownedCalendars,
    sharedCalendars,
    ownedMemoryWalls,
    sharedMemoryWalls,
    ownedExperiences,
    sharedExperiences,
    dashCopy.mediaPhoto,
    homeCopy,
    onOpenCalendarViewer,
    onSelectCalendar,
    onOpenMemoryWallViewer,
    onManageMemoryWall,
    onOpenExperience,
  ]);

  const handleCreateCategoryTarget = (type: ExperienceType) => {
    if (type === 'calendar') {
      onCreateCalendar();
    } else if (type === 'memory_wall') {
      onCreateMemoryWall();
    } else if (onCreateByCategory) {
      onCreateByCategory(type);
    } else if (type === 'time_capsule' && onCreateTimeCapsule) {
      onCreateTimeCapsule();
    } else {
      onExploreExperiences();
    }
  };

  const openHighlightItem = (item: WorkspaceMemoryHighlightItem) => {
    if (item.resource_type === 'calendar') {
      onOpenCalendarViewer(item.resource_id);
    } else if (item.resource_type === 'memory_wall') {
      onOpenMemoryWallViewer(item.resource_id);
    } else {
      onOpenExperience(item.resource_id);
    }
  };

  const mediaKindLabel = (kind: WorkspaceMemoryHighlightItem['media_kind']) => {
    if (kind === 'image') return dashCopy.mediaPhoto;
    if (kind === 'audio') return dashCopy.mediaAudio;
    if (kind === 'video') return dashCopy.mediaVideo;
    return dashCopy.mediaStory;
  };

  const visibleCategories =
    selectedCategory === 'all'
      ? categoryConfigs
      : categoryConfigs.filter((c) => c.key === selectedCategory);

  return (
    <div className="space-y-6 sm:space-y-8" data-testid="authenticated-homepage">
      {/* 1. Personalized Welcome Header */}
      <header
        data-testid="authenticated-home-hero"
        className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full font-serif-display text-lg sm:text-xl font-medium flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: 'var(--app-primary-soft)',
              color: 'var(--app-primary)',
              borderColor: 'var(--app-border)',
            }}
            aria-hidden="true"
          >
            {getUserInitials(user.full_name, user.email)}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium truncate" style={{ color: 'var(--app-primary)' }}>
              {homeCopy.heroEyebrow} · {greetingText}
            </p>
            <h1
              className="mt-0.5 font-serif-display text-3xl sm:text-4xl font-medium tracking-tight"
              style={{ color: 'var(--app-text)' }}
            >
              {homeCopy.heroTitle}
            </h1>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {homeCopy.heroSubtitle}
            </p>
          </div>
        </div>

        <div className="app-btn-row w-full lg:w-auto self-start lg:self-auto">
          <PWAInstallButton variant="workspace-header" className="hidden sm:inline-flex" />
          <button
            type="button"
            onClick={() => onNavigateTab('notifications')}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Bell className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} aria-hidden="true" />
            <span>{homeCopy.notificationsShortcut}</span>
            {unreadNotificationsCount > 0 && (
              <span className="font-semibold tabular-nums" style={{ color: 'var(--app-primary)' }}>
                ({unreadNotificationsCount})
              </span>
            )}
          </button>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigateTab('brand-studio')}
              className="hidden lg:flex app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium items-center gap-2"
            >
              <Paintbrush className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
              <span>Brand Studio</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              document.getElementById('discover-life-experiences')?.scrollIntoView({ behavior: 'smooth' })
            }
            className="hidden sm:flex app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium items-center gap-2"
          >
            <Layers className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <span>{homeCopy.discoverTitle}</span>
          </button>
          <button
            type="button"
            onClick={() => (onQuickCapture ? onQuickCapture('photo') : onCreateNewMemory())}
            className="app-btn-primary min-h-[44px] px-5 py-2 text-xs font-medium flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{homeCopy.captureMemoryBtn}</span>
          </button>
        </div>
      </header>

      {/* Safe Workspace Fetch Error State (Never falls back to demo data) */}
      {workspaceError && (
        <div
          role="alert"
          data-testid="authenticated-home-error"
          className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--app-surface)',
            borderColor: 'var(--app-primary)',
          }}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--app-primary)' }} />
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--app-text)' }}>
                {homeCopy.errorTitle}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                {workspaceError || homeCopy.errorBody}
              </p>
            </div>
          </div>
          {onRetryWorkspace && (
            <button
              type="button"
              onClick={onRetryWorkspace}
              className="app-btn-primary min-h-[44px] px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{homeCopy.retryBtn}</span>
            </button>
          )}
        </div>
      )}

      {/* Dismissible Authenticated Workspace Install Banner */}
      <PWAInstallButton variant="workspace-banner" />

      {/* Warm Onboarding Card for Newly Registered Accounts with Zero Personal Records */}
      {totalResources === 0 && !workspaceError && (
        <section
          data-testid="authenticated-home-empty-onboarding"
          className="app-card p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5"
          style={{ backgroundColor: 'var(--app-surface-tint)' }}
        >
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
              {homeCopy.welcomeEmptyTitle}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {homeCopy.welcomeEmptyBody}
            </p>
          </div>
          <div className="app-btn-row app-mobile-stack w-full md:w-auto shrink-0">
            <button
              type="button"
              onClick={onCreateCalendar}
              className="app-btn-primary min-h-[44px] px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <CalendarPlus className="w-4 h-4 shrink-0" />
              <span>{homeCopy.createAdventBtn}</span>
            </button>
            <button
              type="button"
              onClick={onCreateMemoryWall}
              className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <ImagePlus className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <span>{homeCopy.createWallBtn}</span>
            </button>
            <button
              type="button"
              onClick={onExploreExperiences}
              className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <span>{homeCopy.createExperienceBtn}</span>
            </button>
          </div>
        </section>
      )}

      {/* 2. Quick Actions Strip (44px+ touch targets) */}
      <section aria-label={dashCopy.quickActionsTitle} data-testid="authenticated-quick-actions" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-muted)' }}>
            {dashCopy.quickActionsTitle}
          </h2>
        </div>
        <div className="app-scroll-row pb-1">
          <button
            type="button"
            onClick={() => (onQuickCapture ? onQuickCapture('photo') : onCreateNewMemory())}
            className="app-btn-primary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{homeCopy.captureMemoryBtn}</span>
          </button>
          <button
            type="button"
            onClick={onCreateCalendar}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <CalendarPlus className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{homeCopy.createAdventBtn}</span>
          </button>
          <button
            type="button"
            onClick={onCreateMemoryWall}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <ImagePlus className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{homeCopy.createWallBtn}</span>
          </button>
          <button
            type="button"
            onClick={onExploreExperiences}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{homeCopy.createExperienceBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateCategoryTarget('time_capsule')}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{homeCopy.createCapsuleBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => (onQuickCapture ? onQuickCapture('camera') : onCreateNewMemory())}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Camera className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{homeCopy.uploadPhotoBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => (onQuickCapture ? onQuickCapture('voice') : onCreateNewMemory())}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Mic className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{homeCopy.recordVoiceBtn}</span>
          </button>
        </div>
      </section>

      {/* 3. One Memory a Day Prompt */}
      <OneMemoryADayCard
        externalStatus={dailyMemoryStatus}
        onStatusUpdated={onDailyStatusUpdated}
        onLaunchCapture={(mode) => {
          if (onQuickCapture) onQuickCapture(mode, true);
          else onCreateNewMemory();
        }}
      />

      {/* 3b. Family Recap Card (7-day / 30-day unlocked highlights & stats) */}
      <FamilyRecapCard
        dailyMemoryStatus={dailyMemoryStatus}
        onOpenCalendarViewer={onOpenCalendarViewer}
        onOpenMemoryWallViewer={onOpenMemoryWallViewer}
        onOpenExperience={onOpenExperience}
        onOpenReminderSettings={() => onNavigateTab('notifications')}
      />

      {/* 4. My Experiences — Real User Creations & Shared Keepsakes Grouped Across All 6 Categories */}
      <section
        data-testid="my-experiences-section"
        aria-labelledby="my-experiences-heading"
        className="app-card p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h2 id="my-experiences-heading" className="font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
              {homeCopy.myExperiencesHeading}
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--app-muted)' }}>
              {homeCopy.myExperiencesSubtitle}
            </p>
          </div>
          <div className="app-scroll-row pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs font-medium rounded-xl border whitespace-nowrap shrink-0 transition-colors"
              style={{
                backgroundColor: selectedCategory === 'all' ? 'var(--app-primary)' : 'var(--app-background)',
                color: selectedCategory === 'all' ? 'var(--app-primary-fg)' : 'var(--app-text)',
                borderColor: selectedCategory === 'all' ? 'var(--app-primary)' : 'var(--app-border)',
              }}
            >
              {homeCopy.catAll} ({normalizedResources.length})
            </button>
            {categoryConfigs.map((cat) => {
              const count = normalizedResources.filter((r) => r.category === cat.key).length;
              const active = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setSelectedCategory(cat.key)}
                  className="min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs font-medium rounded-xl border whitespace-nowrap shrink-0 transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--app-primary)' : 'var(--app-background)',
                    color: active ? 'var(--app-primary-fg)' : 'var(--app-text)',
                    borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                  }}
                >
                  {cat.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-5">
          {visibleCategories.map((cat) => {
            const Icon = cat.icon;
            const catItems = normalizedResources.filter((r) => r.category === cat.key);
            return (
              <div
                key={cat.key}
                data-testid={`my-category-${cat.key}`}
                className="space-y-2.5 pt-3 border-t first:border-t-0 first:pt-0"
                style={{ borderColor: 'var(--app-border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} aria-hidden="true" />
                    <h3 className="font-serif-display text-xl font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {cat.label}
                    </h3>
                    <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                      ({catItems.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCreateCategoryTarget(cat.createType)}
                    className="min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1 rounded-xl border shrink-0 transition-colors hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: 'var(--app-border)',
                      color: 'var(--app-primary)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{homeCopy.createCta}</span>
                  </button>
                </div>

                {catItems.length === 0 ? (
                  <div
                    className="rounded-xl border border-dashed px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                  >
                    <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                      {homeCopy.emptyCategoryPrompt.replace('{category}', cat.label)}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCreateCategoryTarget(cat.createType)}
                      className="min-h-[44px] sm:min-h-0 inline-flex items-center text-xs font-medium hover:underline"
                      style={{ color: 'var(--app-primary)' }}
                    >
                      {homeCopy.createCta} {cat.label} →
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {catItems.map((item) => {
                      const preset = getThemePreset(item.themeId);
                      return (
                        <article
                          key={item.id}
                          data-testid="my-experience-card"
                          className="rounded-xl border p-3.5 flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-3"
                          style={{
                            borderColor: 'var(--app-border)',
                            backgroundColor: 'var(--app-background)',
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-12 h-12 rounded-xl border shrink-0 flex items-center justify-center overflow-hidden"
                              style={{
                                borderColor: 'var(--app-border)',
                                background: `linear-gradient(135deg, ${preset.swatches[0]}, ${preset.swatches[1]})`,
                              }}
                            >
                              {item.coverUrl ? (
                                <img
                                  src={item.coverUrl}
                                  alt={item.title}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Icon className="w-4 h-4" style={{ color: preset.swatches[2] }} />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium truncate" style={{ color: 'var(--app-primary)' }}>
                                {item.roleLabel} · {item.statusLabel}
                              </p>
                              <h4 className="text-sm font-medium truncate mt-0.5" style={{ color: 'var(--app-text)' }}>
                                {item.title}
                              </h4>
                              <p className="text-xs truncate tabular-nums" style={{ color: 'var(--app-muted)' }}>
                                {item.subtitle}
                                {item.dateStr ? ` · ${formatLocalizedDate(item.dateStr, language)}` : ''}
                              </p>
                            </div>
                          </div>
                          <div className="app-btn-row w-full min-[420px]:w-auto shrink-0">
                            <button
                              type="button"
                              onClick={item.onView}
                              className="app-btn-secondary flex-1 min-[420px]:flex-initial min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs font-medium inline-flex items-center justify-center gap-1"
                            >
                              {item.isSealed && <Lock className="w-3 h-3" aria-hidden="true" />}
                              <span>{item.resourceType === 'experience' ? homeCopy.actionOpen : homeCopy.actionView}</span>
                            </button>
                            {item.canManage && item.onManage && item.resourceType !== 'experience' && (
                              <button
                                type="button"
                                onClick={item.onManage}
                                className="app-btn-primary flex-1 min-[420px]:flex-initial min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs font-medium"
                              >
                                {homeCopy.actionManage}
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Recent Memories & Today's Memory ("On This Day") */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <section
          data-testid="todays-memory-card"
          className="lg:col-span-5 app-card p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              {dashCopy.todaysMemoryTitle}
            </h2>
            <span className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
              {dashCopy.onThisDay}
            </span>
          </div>

          {todaysMemories.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-5 text-center space-y-2"
              style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
            >
              <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                {dashCopy.todaysMemoryEmptyTitle}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                {dashCopy.todaysMemoryEmptyBody}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {todaysMemories.slice(0, 3).map((mem) => (
                <button
                  key={mem.id}
                  type="button"
                  onClick={() => openHighlightItem(mem)}
                  className="w-full rounded-xl border p-3 text-left flex items-center gap-3 hover:opacity-90 transition-opacity"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  {mem.preview_url && (
                    <img
                      src={mem.preview_url}
                      alt={mem.title}
                      loading="lazy"
                      className="w-14 h-14 rounded-lg object-cover shrink-0 border"
                      style={{ borderColor: 'var(--app-border)' }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium tabular-nums" style={{ color: 'var(--app-primary)' }}>
                      {mem.years_ago === 1
                        ? dashCopy.yearsAgoSingular
                        : dashCopy.yearsAgoPlural.replace('{n}', String(mem.years_ago || 1))}
                      {' · '}
                      {formatLocalizedDate(mem.entry_date, language)}
                    </p>
                    <p className="text-sm font-medium truncate mt-0.5" style={{ color: 'var(--app-text)' }}>
                      {mem.title}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                      {mem.resource_title}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                </button>
              ))}
            </div>
          )}
        </section>

        <section
          data-testid="recent-memories-feed"
          className="lg:col-span-7 app-card p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              {dashCopy.recentMemoriesTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('favorites')}
              className="text-xs font-medium min-h-[44px] px-1 inline-flex items-center"
              style={{ color: 'var(--app-primary)' }}
            >
              {dashCopy.viewAll} →
            </button>
          </div>

          {recentMemories.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-5 text-center space-y-3"
              style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
            >
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                {dashCopy.recentMemoriesEmpty}
              </p>
              <button
                type="button"
                onClick={() => (onQuickCapture ? onQuickCapture('photo') : onCreateNewMemory())}
                className="app-btn-primary min-h-[40px] px-4 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{homeCopy.recentMemoriesEmptyCta}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
              {recentMemories.slice(0, 5).map((mem) => (
                <button
                  key={mem.id}
                  type="button"
                  onClick={() => openHighlightItem(mem)}
                  className="w-full py-2.5 text-left flex items-center gap-3 hover:opacity-85 transition-opacity"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  {mem.preview_url ? (
                    <img
                      src={mem.preview_url}
                      alt={mem.title}
                      loading="lazy"
                      className="w-11 h-11 rounded-lg object-cover shrink-0 border"
                      style={{ borderColor: 'var(--app-border)' }}
                    />
                  ) : (
                    <div
                      className="w-11 h-11 rounded-lg border shrink-0 flex items-center justify-center"
                      style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                    >
                      <Images className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {mem.title}
                    </p>
                    <p className="text-xs truncate tabular-nums" style={{ color: 'var(--app-muted)' }}>
                      {mem.resource_title} · {mediaKindLabel(mem.media_kind)} · {formatLocalizedDate(mem.entry_date, language)}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0" style={{ color: 'var(--app-muted)' }} />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 6. Workspace Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('my-calendars')}
          className="app-card p-4 sm:p-5 text-left transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
              {homeCopy.catAdvent}
            </span>
            <CalendarDays className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          </div>
          <p className="mt-2 font-serif-display text-3xl font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
            {ownedCalendars.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('my-memory-walls')}
          className="app-card p-4 sm:p-5 text-left transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
              {homeCopy.catWalls}
            </span>
            <Images className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          </div>
          <p className="mt-2 font-serif-display text-3xl font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
            {ownedMemoryWalls.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('my-milestones')}
          className="app-card p-4 sm:p-5 text-left transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Milestones &amp; Baby
            </span>
            <Sparkles className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          </div>
          <p className="mt-2 font-serif-display text-3xl font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
            {milestonesCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('my-capsules')}
          className="app-card p-4 sm:p-5 text-left transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
              {homeCopy.catCapsules}
            </span>
            <Clock className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          </div>
          <p className="mt-2 font-serif-display text-3xl font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
            {capsulesCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('shared')}
          className="app-card p-4 sm:p-5 text-left transition-transform hover:-translate-y-0.5 col-span-2 lg:col-span-1"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Shared With Me
            </span>
            <Users className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          </div>
          <p className="mt-2 font-serif-display text-3xl font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
            {totalShared}
          </p>
        </button>
      </div>

      {/* Storage & Templates Strip */}
      <div
        className="app-card px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--app-surface-tint)' }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateTab('templates')}
            className="app-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>Browse Templates</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('notifications')}
            className="app-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
          >
            <Bell className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>
              {unreadNotificationsCount > 0
                ? homeCopy.unreadAlertsLabel.replace('{n}', String(unreadNotificationsCount))
                : homeCopy.allCaughtUpLabel}
            </span>
          </button>
        </div>

        {entitlements && (() => {
          const used = Math.max(0, entitlements.storage_used_bytes || 0);
          const limit = Math.max(1, entitlements.storage_limit_bytes || 1_073_741_824);
          const pct = Math.min(100, Math.round((used / limit) * 1000) / 10);
          const level =
            pct >= 100 ? 'exceeded' : pct >= 90 ? 'critical' : pct >= 75 ? 'warning' : 'normal';
          const status = getStorageStatusPresentation(level, Math.max(0, limit - used));
          return (
            <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
              <button
                type="button"
                onClick={() => onNavigateTab('account')}
                className="min-h-[44px] sm:min-h-0 py-1.5 flex items-center gap-2.5 text-left hover:opacity-80 transition-opacity"
                title="View detailed storage breakdown"
              >
                <HardDrive className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium" style={{ color: 'var(--app-text)' }}>
                      {formatStorageBytes(used)} / {formatStorageBytes(limit)}
                    </span>
                    {level !== 'normal' && (
                      <span
                        className="inline-flex items-center gap-1 font-medium"
                        style={{ color: status.textColor }}
                      >
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{status.label}</span>
                      </span>
                    )}
                  </div>
                  <div className="mt-1 w-32 h-1.5 rounded-full overflow-hidden bg-black/10">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, pct)}%`,
                        backgroundColor: status.barColor,
                      }}
                    />
                  </div>
                </div>
              </button>
              <span aria-hidden="true">·</span>
              <span>
                PDF Exports {entitlements.exports_this_month}/{entitlements.exports_limit_month}
              </span>
              {user.role === 'admin' && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('admin-storage')}
                    className="font-medium min-h-[44px] sm:min-h-0 inline-flex items-center hover:underline whitespace-nowrap"
                    style={{ color: 'var(--app-primary)' }}
                  >
                    Admin Quotas →
                  </button>
                </>
              )}
            </div>
          );
        })()}
      </div>

      {/* 7. Family Calendar, Continue Your Stories & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 app-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif-display text-2xl flex items-center gap-2" style={{ color: 'var(--app-text)' }}>
              <CalendarHeart className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
              <span>{dashCopy.familyCalendarTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('family-moments')}
              className="text-xs font-medium min-h-[44px] sm:min-h-[36px] px-1 inline-flex items-center"
              style={{ color: 'var(--app-primary)' }}
            >
              {dashCopy.openCalendar} →
            </button>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="text-xs py-3" style={{ color: 'var(--app-muted)' }}>
              Add birthdays, anniversaries, and family celebrations to see reminders here.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
              {upcomingEvents.slice(0, 4).map((ev) => (
                <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3" style={{ borderColor: 'var(--app-border)' }}>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {ev.title}
                    </p>
                    <p className="text-xs capitalize" style={{ color: 'var(--app-muted)' }}>
                      {ev.event_type.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <span className="text-xs font-medium tabular-nums shrink-0" style={{ color: 'var(--app-primary)' }}>
                    {formatLocalizedDate(ev.event_date, language)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 app-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              {dashCopy.continueStoriesTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('favorites')}
              className="text-xs font-medium min-h-[44px] sm:min-h-[36px] px-1 inline-flex items-center"
              style={{ color: 'var(--app-primary)' }}
            >
              Search &amp; Favorites →
            </button>
          </div>
          {recentlyOpened.length === 0 ? (
            <p className="text-xs py-3" style={{ color: 'var(--app-muted)' }}>
              Open any Advent Calendar, Memory Wall, or Milestone to see quick shortcuts here.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
              {recentlyOpened.slice(0, 4).map((item) => (
                <button
                  key={`${item.resource_type}-${item.resource_id}`}
                  type="button"
                  onClick={() => {
                    if (item.resource_type === 'calendar') onSelectCalendar(item.resource_id, 'calendar');
                    else if (item.resource_type === 'memory_wall') onOpenMemoryWallViewer(item.resource_id);
                    else onOpenExperience(item.resource_id);
                  }}
                  className="w-full py-2.5 text-left flex items-center justify-between gap-3 hover:opacity-80"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {item.title}
                    </p>
                    <p className="text-xs capitalize truncate" style={{ color: 'var(--app-muted)' }}>
                      {item.subtitle || item.resource_type.replace('_', ' ')}
                    </p>
                  </div>
                  <span className="text-xs shrink-0" style={{ color: 'var(--app-primary)' }}>
                    {dashCopy.openMemory} →
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Active Selected Calendar Highlight Banner */}
      {activeCalendarSettings && activeCalendarStats && (
        <div
          className="app-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
          style={{ backgroundColor: 'var(--app-surface-tint)' }}
        >
          <div className="space-y-1">
            <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
              Active Advent Calendar
            </p>
            <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              {activeCalendarSettings.calendar_title} ({activeCalendarSettings.calendar_year})
            </h2>
            <p className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
              {activeCalendarStats.uploadedPhotos} photos · {activeCalendarStats.publishedDays} published ·{' '}
              {activeCalendarStats.completionPercent}% complete
            </p>
          </div>
          <div className="app-btn-row app-mobile-stack w-full md:w-auto">
            <button
              type="button"
              onClick={() => onOpenCalendarViewer(activeCalendarSettings.id)}
              className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
              <span>Open Viewer</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('calendar')}
              className="app-btn-primary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center gap-1.5"
            >
              <span>Manage Doors &amp; Blocks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Recent Workspace Activity */}
      <div className="app-card p-5 sm:p-6 space-y-3">
        <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
          Recent Workspace Activity
        </h2>
        {recentActivity.length === 0 ? (
          <p className="py-4 text-xs" style={{ color: 'var(--app-muted)' }}>
            Activity will appear here as you create experiences, upload media, and invite loved ones.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
            {recentActivity.slice(0, 8).map((act) => (
              <div
                key={act.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                style={{ borderColor: 'var(--app-border)' }}
              >
                <p className="text-xs" style={{ color: 'var(--app-text)' }}>
                  {formatWorkspaceActivity(act.action, act.details)}
                </p>
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {String(act.created_at || '').slice(0, 16).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 8. Discover Life Experiences — Strictly Isolated Example Showcase */}
      <DiscoverLifeExperiencesSection
        onExploreDemo={(demoRoute) => {
          if (onExploreDemo) {
            onExploreDemo(demoRoute);
          }
        }}
        onCreateOwn={(demoRoute) => {
          handleCreateCategoryTarget(mapDemoRouteToExperienceType(demoRoute));
        }}
      />
    </div>
  );
}
