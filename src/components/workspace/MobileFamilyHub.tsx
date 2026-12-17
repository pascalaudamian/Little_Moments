import { useState } from 'react';
import {
  Bell,
  CalendarDays,
  CalendarHeart,
  ExternalLink,
  Images,
  Lock,
  MailPlus,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  CalendarSummary,
  ExperienceSummary,
  MemoryWallSummary,
  ResourceType,
} from '../../types/calendar';
import type { AdminTab } from '../admin/AdminSidebar';
import { useI18n } from '../../lib/i18n';
import { getMobileCopy } from '../../lib/mobileI18n';
import { getThemePreset } from '../../lib/themes';
import { FamilyMomentsCalendarView } from './FamilyMomentsCalendarView';
import { NotificationsCenterView } from './NotificationsCenterView';
import { FamilyInvitationsManager } from '../admin/FamilyInvitationsManager';

type FamilySubTab = 'calendar' | 'notifications' | 'shared' | 'invitations';

interface MobileFamilyHubProps {
  ownedCalendars: CalendarSummary[];
  sharedCalendars: CalendarSummary[];
  ownedMemoryWalls: MemoryWallSummary[];
  sharedMemoryWalls: MemoryWallSummary[];
  ownedExperiences: ExperienceSummary[];
  sharedExperiences: ExperienceSummary[];
  activeCalendarId?: string;
  activeCalendarTitle?: string;
  babyName?: string;
  isCalendarAdmin: boolean;
  hasOwnedResources: boolean;
  unreadNotificationsCount: number;
  onUnreadCountChange: (count: number) => void;
  onSelectCalendar: (calendarId: string, targetTab?: AdminTab) => void;
  onOpenCalendarViewer: (calendarId: string) => void;
  onOpenMemoryWallViewer: (wallId: string) => void;
  onOpenExperience: (experienceId: string) => void;
  onOpenResource: (resourceType: ResourceType, resourceId: string) => void;
  onInvitationsChanged: () => void;
}

export function MobileFamilyHub({
  ownedCalendars,
  sharedCalendars,
  ownedMemoryWalls,
  sharedMemoryWalls,
  ownedExperiences,
  sharedExperiences,
  activeCalendarId,
  activeCalendarTitle,
  babyName,
  isCalendarAdmin,
  hasOwnedResources,
  unreadNotificationsCount,
  onUnreadCountChange,
  onSelectCalendar,
  onOpenCalendarViewer,
  onOpenMemoryWallViewer,
  onOpenExperience,
  onOpenResource,
  onInvitationsChanged,
}: MobileFamilyHubProps) {
  const { language } = useI18n();
  const copy = getMobileCopy(language).familyHub;
  const [subTab, setSubTab] = useState<FamilySubTab>('calendar');

  const canManageInvitations = hasOwnedResources || isCalendarAdmin;
  const totalShared =
    sharedCalendars.length + sharedMemoryWalls.length + sharedExperiences.length;

  const tabs: Array<{
    id: FamilySubTab;
    label: string;
    icon: typeof CalendarHeart;
    countText?: string;
  }> = [
    { id: 'calendar', label: copy.tabCalendar, icon: CalendarHeart },
    {
      id: 'notifications',
      label: copy.tabNotifications,
      icon: Bell,
      countText: unreadNotificationsCount > 0 ? String(unreadNotificationsCount) : undefined,
    },
    {
      id: 'shared',
      label: copy.tabShared,
      icon: Users,
      countText: totalShared > 0 ? String(totalShared) : undefined,
    },
    ...(canManageInvitations
      ? [{ id: 'invitations' as FamilySubTab, label: copy.tabInvitations, icon: MailPlus }]
      : []),
  ];

  return (
    <div data-testid="mobile-family-hub" className="space-y-5">
      <div className="pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <h1
          className="font-serif-display text-3xl sm:text-4xl font-medium"
          style={{ color: 'var(--app-text)' }}
        >
          {copy.title}
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
          {copy.subtitle}
        </p>
      </div>

      {/* Horizontal Segmented Navigation (44px targets, zero pill chains) */}
      <div
        className="app-scroll-row border-b"
        style={{ borderColor: 'var(--app-border)' }}
        role="tablist"
        aria-label={copy.title}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className="min-h-[44px] px-3.5 py-2 text-xs font-medium whitespace-nowrap border-b-2 inline-flex items-center gap-1.5 transition-colors shrink-0"
              style={{
                borderColor: active ? 'var(--app-primary)' : 'transparent',
                color: active ? 'var(--app-primary)' : 'var(--app-muted)',
              }}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.countText && (
                <span className="text-[11px] tabular-nums opacity-80">
                  ({tab.countText})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {subTab === 'calendar' && (
        <FamilyMomentsCalendarView
          ownedCalendars={ownedCalendars}
          ownedMemoryWalls={ownedMemoryWalls}
          ownedExperiences={ownedExperiences}
          allExperiences={[...ownedExperiences, ...sharedExperiences]}
          onOpenResource={onOpenResource}
        />
      )}

      {subTab === 'notifications' && (
        <NotificationsCenterView
          onOpenResource={onOpenResource}
          onUnreadCountChange={onUnreadCountChange}
        />
      )}

      {subTab === 'shared' && (
        <div className="space-y-4">
          {totalShared === 0 ? (
            <div
              className="app-card p-8 text-center space-y-2.5"
              style={{ backgroundColor: 'var(--app-surface)' }}
            >
              <Users className="w-7 h-7 mx-auto" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                {copy.sharedEmpty}
              </h2>
              <p className="text-xs max-w-sm mx-auto leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                {copy.sharedExploreHint}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sharedCalendars.map((cal) => {
                const preset = getThemePreset(cal.theme_id);
                return (
                  <div
                    key={`shared-cal-${cal.id}`}
                    className="app-card p-4 flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-xl border shrink-0 flex items-center justify-center overflow-hidden"
                        style={{
                          borderColor: 'var(--app-border)',
                          background: `linear-gradient(135deg, ${preset.swatches[0]}, ${preset.swatches[1]})`,
                        }}
                      >
                        {cal.cover_url ? (
                          <img
                            src={cal.cover_url}
                            alt={cal.calendar_title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <CalendarDays className="w-5 h-5" style={{ color: preset.swatches[2] }} />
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
                    <div className="app-btn-row w-full min-[420px]:w-auto shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenCalendarViewer(cal.id)}
                        className="app-btn-secondary flex-1 min-[420px]:flex-initial min-h-[44px] px-3 py-1.5 text-xs font-medium"
                      >
                        View
                      </button>
                      {cal.can_edit_content && (
                        <button
                          type="button"
                          onClick={() => onSelectCalendar(cal.id, 'calendar')}
                          className="app-btn-primary flex-1 min-[420px]:flex-initial min-h-[44px] px-3 py-1.5 text-xs font-medium"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {sharedMemoryWalls.map((wall) => {
                const preset = getThemePreset(wall.theme_id);
                return (
                  <div
                    key={`shared-wall-${wall.id}`}
                    className="app-card p-4 flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-xl border shrink-0 flex items-center justify-center overflow-hidden"
                        style={{
                          borderColor: 'var(--app-border)',
                          background: `linear-gradient(135deg, ${preset.swatches[0]}, ${preset.swatches[1]})`,
                        }}
                      >
                        {wall.cover_url ? (
                          <img
                            src={wall.cover_url}
                            alt={wall.title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Images className="w-5 h-5" style={{ color: preset.swatches[2] }} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                          {wall.title}
                        </p>
                        <p className="text-xs truncate tabular-nums" style={{ color: 'var(--app-muted)' }}>
                          {wall.entries_count} memories · {wall.resource_role}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenMemoryWallViewer(wall.id)}
                      className="app-btn-secondary w-full min-[420px]:w-auto min-h-[44px] px-3 py-1.5 text-xs font-medium shrink-0"
                    >
                      Open
                    </button>
                  </div>
                );
              })}

              {sharedExperiences.map((exp) => (
                <button
                  key={`shared-exp-${exp.id}`}
                  type="button"
                  onClick={() => onOpenExperience(exp.id)}
                  className="app-card p-4 text-left flex items-center justify-between gap-3 min-h-[68px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-12 h-12 rounded-xl border shrink-0 flex items-center justify-center overflow-hidden"
                      style={{
                        borderColor: 'var(--app-border)',
                        backgroundColor: 'var(--app-surface-tint)',
                      }}
                    >
                      {exp.cover_url ? (
                        <img
                          src={exp.cover_url}
                          alt={exp.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Sparkles className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                        {exp.title}
                      </p>
                      <p className="text-xs truncate capitalize" style={{ color: 'var(--app-muted)' }}>
                        {exp.experience_type.replace(/_/g, ' ')} · {exp.resource_role}
                      </p>
                    </div>
                  </div>
                  {exp.is_capsule_locked ? (
                    <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                  ) : (
                    <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'invitations' && canManageInvitations && (
        <FamilyInvitationsManager
          calendarId={isCalendarAdmin ? activeCalendarId : undefined}
          calendarTitle={activeCalendarTitle}
          babyName={babyName}
          ownedCalendars={ownedCalendars}
          ownedMemoryWalls={ownedMemoryWalls}
          onChanged={onInvitationsChanged}
        />
      )}
    </div>
  );
}
