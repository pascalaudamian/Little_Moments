import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CalendarHeart,
  CalendarPlus,
  Camera,
  Clock,
  ExternalLink,
  HardDrive,
  ImagePlus,
  Images,
  Layers,
  Lock,
  Mic,
  Paintbrush,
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
  FamilyEventRecord,
  MemoryWallSummary,
  ResourceType,
  UserProfile,
  WorkspaceMemoryHighlightItem,
} from '../../types/calendar';
import type { AdminTab } from '../admin/AdminSidebar';
import { getThemePreset } from '../../lib/themes';
import { useI18n } from '../../lib/i18n';
import { formatLocalizedDate, getMobileCopy } from '../../lib/mobileI18n';
import { formatStorageBytes, getStorageStatusPresentation } from '../../lib/storageFormat';
import { PWAInstallButton } from '../PWAInstallButton';
import { OneMemoryADayCard } from './OneMemoryADayCard';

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
  activeCalendarSettings: CalendarSettings | null;
  activeCalendarStats: DashboardStats | null;
  onCreateNewMemory: () => void;
  onExploreExperiences: () => void;
  onCreateCalendar: () => void;
  onCreateMemoryWall: () => void;
  onQuickCapture?: (mode: 'photo' | 'camera' | 'video' | 'voice' | 'note', fromDailyPrompt?: boolean) => void;
  onCreateTimeCapsule?: () => void;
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
  activeCalendarSettings,
  activeCalendarStats,
  onCreateNewMemory,
  onExploreExperiences,
  onCreateCalendar,
  onCreateMemoryWall,
  onQuickCapture,
  onCreateTimeCapsule,
  onNavigateTab,
  onSelectCalendar,
  onOpenCalendarViewer,
  onManageMemoryWall,
  onOpenMemoryWallViewer,
  onOpenExperience,
}: WorkspaceOverviewProps) {
  const { language } = useI18n();
  const dashCopy = getMobileCopy(language).dashboard;
  const milestonesCount = ownedExperiences.filter((e) => e.experience_type !== 'time_capsule').length;
  const capsulesCount = ownedExperiences.filter((e) => e.experience_type === 'time_capsule').length;
  const totalShared = sharedCalendars.length + sharedMemoryWalls.length + sharedExperiences.length;

  const allCalendarsPreview = [...ownedCalendars, ...sharedCalendars].slice(0, 3);
  const allWallsPreview = [...ownedMemoryWalls, ...sharedMemoryWalls].slice(0, 3);
  const allExperiencesPreview = [...ownedExperiences, ...sharedExperiences].slice(0, 4);

  const greetingName = user.full_name?.trim() || user.email?.split('@')[0] || '';
  const greetingText = greetingName
    ? `${getTimeGreeting(dashCopy)}, ${greetingName}`
    : getTimeGreeting(dashCopy);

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

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header & Prominent Create / Explore Actions */}
      <div
        className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
            Personal Family Workspace · {user.full_name || user.email}
          </p>
          <h1
            className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium"
            style={{ color: 'var(--app-text)' }}
          >
            {greetingText}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
            {dashCopy.emotionalSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <PWAInstallButton variant="workspace-header" />
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigateTab('brand-studio')}
              className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center gap-2"
            >
              <Paintbrush className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
              <span>Brand Studio</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExploreExperiences}
            className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center gap-2"
          >
            <Layers className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <span>Explore Experiences</span>
          </button>
          <button
            type="button"
            onClick={onCreateNewMemory}
            className="app-btn-primary min-h-[44px] px-5 py-2 text-xs font-medium flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>Create New Memory</span>
          </button>
        </div>
      </div>

      {/* Dismissible Authenticated Workspace Install Banner */}
      <PWAInstallButton variant="workspace-banner" />

      {/* One Memory a Day (Phase C) */}
      <OneMemoryADayCard
        externalStatus={dailyMemoryStatus}
        onStatusUpdated={onDailyStatusUpdated}
        onLaunchCapture={(mode) => {
          if (onQuickCapture) onQuickCapture(mode, true);
          else onCreateNewMemory();
        }}
      />

      {/* Quick Actions Strip (Mobile-friendly 44px touch targets) */}
      <section aria-label={dashCopy.quickActionsTitle} className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-muted)' }}>
            {dashCopy.quickActionsTitle}
          </h2>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => (onQuickCapture ? onQuickCapture('photo') : onCreateNewMemory())}
            className="app-btn-primary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{dashCopy.addMemory}</span>
          </button>
          <button
            type="button"
            onClick={() => (onQuickCapture ? onQuickCapture('camera') : onCreateNewMemory())}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Camera className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{dashCopy.uploadPhoto}</span>
          </button>
          <button
            type="button"
            onClick={() => (onQuickCapture ? onQuickCapture('voice') : onCreateNewMemory())}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Mic className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{dashCopy.recordVoiceMemory}</span>
          </button>
          <button
            type="button"
            onClick={onCreateMemoryWall}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <ImagePlus className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{dashCopy.createMemoryWall}</span>
          </button>
          <button
            type="button"
            onClick={() => (onCreateTimeCapsule ? onCreateTimeCapsule() : onExploreExperiences())}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>{dashCopy.createTimeCapsule}</span>
          </button>
        </div>
      </section>

      {/* Today's Memory ("On This Day") & Recent Memories Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          data-testid="todays-memory-card"
          className="lg:col-span-5 app-card p-5 space-y-3"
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
                        ? `1 ${dashCopy.yearsAgoSingular}`
                        : `${mem.years_ago || 1} ${dashCopy.yearsAgoPlural}`}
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
          className="lg:col-span-7 app-card p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              {dashCopy.recentMemoriesTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('favorites')}
              className="text-xs font-medium min-h-[36px] px-1"
              style={{ color: 'var(--app-primary)' }}
            >
              {dashCopy.viewAll} →
            </button>
          </div>

          {recentMemories.length === 0 ? (
            <p className="text-xs py-4" style={{ color: 'var(--app-muted)' }}>
              {dashCopy.recentMemoriesEmpty}
            </p>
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

      {/* Workspace Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('my-calendars')}
          className="app-card p-4 sm:p-5 text-left transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Advent Calendars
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
              Memory Walls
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
              Time Capsules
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

      {/* Quick Action Strip & Plan Entitlement Overview */}
      <div
        className="app-card px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--app-surface-tint)' }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCreateCalendar}
            className="app-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
          >
            <CalendarPlus className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>New Advent Calendar</span>
          </button>
          <button
            type="button"
            onClick={onCreateMemoryWall}
            className="app-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
          >
            <ImagePlus className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>New Memory Wall</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('templates')}
            className="app-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>Browse Templates</span>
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
                className="flex items-center gap-2.5 text-left hover:opacity-80 transition-opacity"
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
                    className="font-medium hover:underline whitespace-nowrap"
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

      {/* Family Calendar & Continue Your Stories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 app-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-2xl flex items-center gap-2" style={{ color: 'var(--app-text)' }}>
              <CalendarHeart className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
              <span>{dashCopy.familyCalendarTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('family-moments')}
              className="text-xs font-medium min-h-[36px] px-1"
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
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              {dashCopy.continueStoriesTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('favorites')}
              className="text-xs font-medium min-h-[36px] px-1"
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
          <div className="flex flex-wrap items-center gap-2.5">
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

      {/* Milestones, Baby's First Year & Time Capsules Row */}
      {allExperiencesPreview.length > 0 && (
        <div className="app-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Milestones, Baby Books &amp; Time Capsules
              </h2>
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                Life chapters, voice letters, and sealed keepsake vaults
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('my-milestones')}
              className="text-xs font-medium"
              style={{ color: 'var(--app-primary)' }}
            >
              {dashCopy.viewAll} →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allExperiencesPreview.map((exp) => (
              <div
                key={exp.id}
                className="rounded-xl border p-4 flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium capitalize" style={{ color: 'var(--app-primary)' }}>
                    {exp.experience_type.replace(/_/g, ' ')} · {exp.resource_role}
                    {exp.is_capsule_locked ? ' · Sealed' : ''}
                  </p>
                  <p className="text-sm font-medium truncate mt-0.5" style={{ color: 'var(--app-text)' }}>
                    {exp.title}
                  </p>
                  <p className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                    {exp.chapters_count} chapters · {exp.entries_count} memories
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenExperience(exp.id)}
                  className="app-btn-primary min-h-[40px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 shrink-0"
                >
                  {exp.is_capsule_locked && <Lock className="w-3 h-3" />}
                  <span>Open</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Calendars & Memory Walls Dual Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 app-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Advent Calendars
              </h2>
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                Personal and shared December countdowns
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('my-calendars')}
              className="text-xs font-medium shrink-0"
              style={{ color: 'var(--app-primary)' }}
            >
              {dashCopy.viewAll} →
            </button>
          </div>

          {allCalendarsPreview.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-7 text-center space-y-3"
              style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
            >
              <CalendarDays className="w-7 h-7 mx-auto" style={{ color: 'var(--app-primary)' }} />
              <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--app-muted)' }}>
                Create a 24-day Advent Calendar with multi-photo doors, voice notes, quizzes, and family surprises.
              </p>
              <button
                type="button"
                onClick={onCreateCalendar}
                className="app-btn-primary min-h-[40px] px-4 py-1.5 text-xs font-medium"
              >
                Create Advent Calendar
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {allCalendarsPreview.map((cal) => {
                const preset = getThemePreset(cal.theme_id);
                return (
                  <div
                    key={cal.id}
                    className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-lg border shrink-0 flex items-center justify-center overflow-hidden"
                        style={{
                          borderColor: 'var(--app-border)',
                          background: `linear-gradient(135deg, ${preset.swatches[0]}, ${preset.swatches[1]})`,
                        }}
                      >
                        {cal.cover_url ? (
                          <img src={cal.cover_url} alt={cal.calendar_title} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                        ) : (
                          <CalendarDays className="w-4 h-4" style={{ color: preset.swatches[2] }} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                          {cal.calendar_title}
                        </p>
                        <p className="text-xs truncate tabular-nums" style={{ color: 'var(--app-muted)' }}>
                          {cal.calendar_year} · {cal.photos_count ?? 0} photos · {cal.resource_role}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenCalendarViewer(cal.id)}
                        className="app-btn-secondary min-h-[38px] px-3 py-1 text-xs font-medium"
                      >
                        View
                      </button>
                      {cal.can_edit_content && (
                        <button
                          type="button"
                          onClick={() => onSelectCalendar(cal.id, 'calendar')}
                          className="app-btn-primary min-h-[38px] px-3 py-1 text-xs font-medium"
                        >
                          Manage
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 app-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Memory Walls
              </h2>
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                Gallery, Timeline &amp; Scrapbook boards
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('my-memory-walls')}
              className="text-xs font-medium shrink-0"
              style={{ color: 'var(--app-primary)' }}
            >
              {dashCopy.viewAll} →
            </button>
          </div>

          {allWallsPreview.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-7 text-center space-y-3"
              style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
            >
              <Images className="w-7 h-7 mx-auto" style={{ color: 'var(--app-primary)' }} />
              <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--app-muted)' }}>
                Collect year-round family memories across Gallery, Timeline, and Scrapbook layouts.
              </p>
              <button
                type="button"
                onClick={onCreateMemoryWall}
                className="app-btn-primary min-h-[40px] px-4 py-1.5 text-xs font-medium"
              >
                Create Memory Wall
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {allWallsPreview.map((wall) => {
                const preset = getThemePreset(wall.theme_id);
                return (
                  <div
                    key={wall.id}
                    className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                    style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-lg border shrink-0 flex items-center justify-center overflow-hidden"
                        style={{
                          borderColor: 'var(--app-border)',
                          background: `linear-gradient(135deg, ${preset.swatches[0]}, ${preset.swatches[1]})`,
                        }}
                      >
                        {wall.cover_url ? (
                          <img src={wall.cover_url} alt={wall.title} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                        ) : (
                          <Images className="w-4 h-4" style={{ color: preset.swatches[2] }} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                          {wall.title}
                        </p>
                        <p className="text-xs truncate tabular-nums" style={{ color: 'var(--app-muted)' }}>
                          {wall.entries_count} memories · {wall.layout_style} · {wall.resource_role}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenMemoryWallViewer(wall.id)}
                        className="app-btn-secondary min-h-[38px] px-3 py-1 text-xs font-medium"
                      >
                        View
                      </button>
                      {(wall.is_owner || wall.can_upload_photos || wall.can_customize_theme) && (
                        <button
                          type="button"
                          onClick={() => onManageMemoryWall(wall.id)}
                          className="app-btn-primary min-h-[38px] px-3 py-1 text-xs font-medium"
                        >
                          Manage
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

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
    </div>
  );
}
