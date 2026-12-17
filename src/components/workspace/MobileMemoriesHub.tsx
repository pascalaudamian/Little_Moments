import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock,
  ExternalLink,
  Heart,
  Images,
  Layers,
  Lock,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  CalendarSummary,
  ExperienceSummary,
  MemoryWallSummary,
} from '../../types/calendar';
import type { AdminTab } from '../admin/AdminSidebar';
import { useI18n } from '../../lib/i18n';
import { getMobileCopy } from '../../lib/mobileI18n';
import { getThemePreset } from '../../lib/themes';

type HubFilter = 'all' | 'calendars' | 'walls' | 'milestones' | 'capsules' | 'shared';

interface MobileMemoriesHubProps {
  ownedCalendars: CalendarSummary[];
  sharedCalendars: CalendarSummary[];
  ownedMemoryWalls: MemoryWallSummary[];
  sharedMemoryWalls: MemoryWallSummary[];
  ownedExperiences: ExperienceSummary[];
  sharedExperiences: ExperienceSummary[];
  onSelectCalendar: (calendarId: string, targetTab?: AdminTab) => void;
  onOpenCalendarViewer: (calendarId: string) => void;
  onManageMemoryWall: (wallId: string) => void;
  onOpenMemoryWallViewer: (wallId: string) => void;
  onOpenExperience: (experienceId: string) => void;
  onNavigateTab: (tab: AdminTab) => void;
  onExploreExperiences: () => void;
}

export function MobileMemoriesHub({
  ownedCalendars,
  sharedCalendars,
  ownedMemoryWalls,
  sharedMemoryWalls,
  ownedExperiences,
  sharedExperiences,
  onSelectCalendar,
  onOpenCalendarViewer,
  onManageMemoryWall,
  onOpenMemoryWallViewer,
  onOpenExperience,
  onNavigateTab,
  onExploreExperiences,
}: MobileMemoriesHubProps) {
  const { language } = useI18n();
  const copy = getMobileCopy(language).hub;
  const [filter, setFilter] = useState<HubFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesQuery = (parts: Array<string | null | undefined>) => {
    if (!normalizedQuery) return true;
    return parts.some((p) => Boolean(p && p.toLowerCase().includes(normalizedQuery)));
  };

  const allCalendars = useMemo(
    () => [...ownedCalendars, ...sharedCalendars],
    [ownedCalendars, sharedCalendars]
  );
  const allWalls = useMemo(
    () => [...ownedMemoryWalls, ...sharedMemoryWalls],
    [ownedMemoryWalls, sharedMemoryWalls]
  );
  const allMilestones = useMemo(
    () => [...ownedExperiences, ...sharedExperiences].filter((e) => e.experience_type !== 'time_capsule'),
    [ownedExperiences, sharedExperiences]
  );
  const allCapsules = useMemo(
    () => [...ownedExperiences, ...sharedExperiences].filter((e) => e.experience_type === 'time_capsule'),
    [ownedExperiences, sharedExperiences]
  );

  const visibleCalendars = useMemo(() => {
    const base =
      filter === 'all' || filter === 'calendars'
        ? allCalendars
        : filter === 'shared'
          ? sharedCalendars
          : [];
    return base.filter((c) => matchesQuery([c.calendar_title, String(c.calendar_year), c.baby_name]));
  }, [allCalendars, filter, sharedCalendars, normalizedQuery]);

  const visibleWalls = useMemo(() => {
    const base =
      filter === 'all' || filter === 'walls'
        ? allWalls
        : filter === 'shared'
          ? sharedMemoryWalls
          : [];
    return base.filter((w) => matchesQuery([w.title, w.description, w.layout_style]));
  }, [allWalls, filter, sharedMemoryWalls, normalizedQuery]);

  const visibleMilestones = useMemo(() => {
    const base =
      filter === 'all' || filter === 'milestones'
        ? allMilestones
        : filter === 'shared'
          ? sharedExperiences.filter((e) => e.experience_type !== 'time_capsule')
          : [];
    return base.filter((e) => matchesQuery([e.title, e.subtitle, e.experience_type]));
  }, [allMilestones, filter, sharedExperiences, normalizedQuery]);

  const visibleCapsules = useMemo(() => {
    const base =
      filter === 'all' || filter === 'capsules'
        ? allCapsules
        : filter === 'shared'
          ? sharedExperiences.filter((e) => e.experience_type === 'time_capsule')
          : [];
    return base.filter((c) => matchesQuery([c.title, c.subtitle, c.capsule_status]));
  }, [allCapsules, filter, sharedExperiences, normalizedQuery]);

  const totalVisible =
    visibleCalendars.length +
    visibleWalls.length +
    visibleMilestones.length +
    visibleCapsules.length;

  const filterItems: Array<{ id: HubFilter; label: string }> = [
    { id: 'all', label: copy.tabAll },
    { id: 'calendars', label: copy.tabCalendars },
    { id: 'walls', label: copy.tabWalls },
    { id: 'milestones', label: copy.tabMilestones },
    { id: 'capsules', label: copy.tabCapsules },
    { id: 'shared', label: copy.tabShared },
  ];

  return (
    <div className="space-y-6">
      <div
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
            {copy.title}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
            {copy.subtitle}
          </p>
        </div>

        <div className="app-btn-row">
          <button
            type="button"
            onClick={() => onNavigateTab('favorites')}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
          >
            <Search className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <Heart className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>{copy.openFavoritesSearch}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('templates')}
            className="app-btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>{copy.exploreTemplates}</span>
          </button>
        </div>
      </div>

      {/* Inline Instant Filter Bar */}
      <div className="relative">
        <Search
          className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--app-muted)' }}
          aria-hidden="true"
        />
        <input
          type="search"
          data-testid="memories-hub-search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={copy.searchPlaceholder}
          aria-label={copy.searchPlaceholder}
          className="app-input w-full min-h-[44px] pl-10 pr-12 py-2 text-base sm:text-sm"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear filter"
            className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg"
            style={{ color: 'var(--app-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Horizontal Filter Tabs (clean underlined/button strip, no pill badges on counts) */}
      <div
        className="app-scroll-row pb-1 border-b"
        style={{ borderColor: 'var(--app-border)' }}
        role="tablist"
        aria-label={copy.title}
      >
        {filterItems.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className="min-h-[44px] px-3.5 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors shrink-0"
              style={{
                borderColor: active ? 'var(--app-primary)' : 'transparent',
                color: active ? 'var(--app-primary)' : 'var(--app-muted)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {totalVisible === 0 ? (
        <div
          className="app-card p-8 text-center space-y-3"
          style={{ backgroundColor: 'var(--app-surface)' }}
        >
          <Sparkles className="w-7 h-7 mx-auto" style={{ color: 'var(--app-primary)' }} />
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            {copy.emptyTitle}
          </h2>
          <p className="text-xs max-w-sm mx-auto leading-relaxed" style={{ color: 'var(--app-muted)' }}>
            {copy.emptyBody}
          </p>
          <button
            type="button"
            onClick={onExploreExperiences}
            className="app-btn-primary min-h-[44px] px-5 py-2 text-xs font-medium inline-flex items-center gap-2"
          >
            <Layers className="w-4 h-4" />
            <span>{copy.exploreTemplates}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleCalendars.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-display text-2xl flex items-center gap-2" style={{ color: 'var(--app-text)' }}>
                  <CalendarDays className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
                  <span>{copy.tabCalendars}</span>
                </h2>
                <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {visibleCalendars.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleCalendars.map((cal) => {
                  const preset = getThemePreset(cal.theme_id);
                  return (
                    <div
                      key={cal.id}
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
                            <img src={cal.cover_url} alt={cal.calendar_title} loading="lazy" className="w-full h-full object-cover" />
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
                          aria-label={`View ${cal.calendar_title}`}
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
              </div>
            </section>
          )}

          {visibleWalls.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-display text-2xl flex items-center gap-2" style={{ color: 'var(--app-text)' }}>
                  <Images className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
                  <span>{copy.tabWalls}</span>
                </h2>
                <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {visibleWalls.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleWalls.map((wall) => {
                  const preset = getThemePreset(wall.theme_id);
                  return (
                    <div
                      key={wall.id}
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
                            <img src={wall.cover_url} alt={wall.title} loading="lazy" className="w-full h-full object-cover" />
                          ) : (
                            <Images className="w-5 h-5" style={{ color: preset.swatches[2] }} />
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
                      <div className="app-btn-row w-full min-[420px]:w-auto shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenMemoryWallViewer(wall.id)}
                          aria-label={`Open ${wall.title}`}
                          className="app-btn-secondary flex-1 min-[420px]:flex-initial min-h-[44px] px-3 py-1.5 text-xs font-medium"
                        >
                          View
                        </button>
                        {(wall.is_owner || wall.can_upload_photos || wall.can_customize_theme) && (
                          <button
                            type="button"
                            onClick={() => onManageMemoryWall(wall.id)}
                            className="app-btn-primary flex-1 min-[420px]:flex-initial min-h-[44px] px-3 py-1.5 text-xs font-medium"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {visibleMilestones.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-display text-2xl flex items-center gap-2" style={{ color: 'var(--app-text)' }}>
                  <Sparkles className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
                  <span>{copy.tabMilestones}</span>
                </h2>
                <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {visibleMilestones.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleMilestones.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => onOpenExperience(exp.id)}
                    className="app-card p-4 text-left flex items-center justify-between gap-3 min-h-[72px] hover:opacity-90 transition-opacity"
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
                        <p className="text-xs font-medium capitalize truncate" style={{ color: 'var(--app-primary)' }}>
                          {exp.experience_type.replace(/_/g, ' ')} · {exp.resource_role}
                        </p>
                        <p className="text-sm font-medium truncate mt-0.5" style={{ color: 'var(--app-text)' }}>
                          {exp.title}
                        </p>
                        <p className="text-xs tabular-nums truncate" style={{ color: 'var(--app-muted)' }}>
                          {exp.chapters_count} chapters · {exp.entries_count} memories
                        </p>
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {visibleCapsules.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-display text-2xl flex items-center gap-2" style={{ color: 'var(--app-text)' }}>
                  <Clock className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
                  <span>{copy.tabCapsules}</span>
                </h2>
                <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {visibleCapsules.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleCapsules.map((cap) => (
                  <button
                    key={cap.id}
                    type="button"
                    onClick={() => onOpenExperience(cap.id)}
                    className="app-card p-4 text-left flex items-center justify-between gap-3 min-h-[72px] hover:opacity-90 transition-opacity"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-xl border shrink-0 flex items-center justify-center overflow-hidden"
                        style={{
                          borderColor: 'var(--app-border)',
                          backgroundColor: 'var(--app-surface-tint)',
                        }}
                      >
                        {cap.cover_url ? (
                          <img
                            src={cap.cover_url}
                            alt={cap.title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : cap.is_capsule_locked ? (
                          <Lock className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
                        ) : (
                          <Clock className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium capitalize flex items-center gap-1 truncate" style={{ color: 'var(--app-primary)' }}>
                          {cap.is_capsule_locked && <Lock className="w-3 h-3 shrink-0" />}
                          <span>{cap.capsule_status}</span>
                          <span>·</span>
                          <span>{cap.resource_role}</span>
                        </p>
                        <p className="text-sm font-medium truncate mt-0.5" style={{ color: 'var(--app-text)' }}>
                          {cap.title}
                        </p>
                        {cap.capsule_open_at && (
                          <p className="text-xs tabular-nums truncate" style={{ color: 'var(--app-muted)' }}>
                            {String(cap.capsule_open_at).slice(0, 10)}
                          </p>
                        )}
                      </div>
                    </div>
                    {!cap.is_owner ? (
                      <Users className="w-4 h-4 shrink-0" style={{ color: 'var(--app-muted)' }} />
                    ) : (
                      <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
