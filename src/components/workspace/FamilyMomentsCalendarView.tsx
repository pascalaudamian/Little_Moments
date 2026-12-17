import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CalendarHeart, Clock, ExternalLink, Lock, Pencil, Plus, RefreshCw, Trash2, Unlock } from 'lucide-react';
import type {
  CalendarSummary,
  ExperienceSummary,
  FamilyEventRecord,
  MemoryWallSummary,
  ResourceType,
} from '../../types/calendar';
import {
  createFamilyEvent,
  deleteFamilyEvent,
  fetchFamilyEvents,
  updateFamilyEvent,
} from '../../lib/api';
import { toDateInputValue } from '../../lib/date';
import { useI18n } from '../../lib/i18n';
import { formatLocalizedDate, getMobileCopy } from '../../lib/mobileI18n';
import { useToast } from '../ToastContext';

interface FamilyMomentsCalendarViewProps {
  ownedCalendars?: CalendarSummary[];
  ownedMemoryWalls?: MemoryWallSummary[];
  ownedExperiences?: ExperienceSummary[];
  allExperiences?: ExperienceSummary[];
  onOpenResource?: (resourceType: ResourceType, resourceId: string) => void;
}

export function FamilyMomentsCalendarView({
  ownedCalendars = [],
  ownedMemoryWalls = [],
  ownedExperiences = [],
  allExperiences = [],
  onOpenResource,
}: FamilyMomentsCalendarViewProps) {
  const { language } = useI18n();
  const copy = getMobileCopy(language).calendar;
  const { notify, confirm } = useToast();

  const [events, setEvents] = useState<FamilyEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<FamilyEventRecord['event_type']>('birthday');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recurringYearly, setRecurringYearly] = useState(true);
  const [notes, setNotes] = useState('');
  const [linkedValue, setLinkedValue] = useState('');
  const [saving, setSaving] = useState(false);

  const eventTypeOptions: Array<{ id: FamilyEventRecord['event_type']; label: string }> = [
    { id: 'birthday', label: copy.types.birthday },
    { id: 'anniversary', label: copy.types.anniversary },
    { id: 'milestone', label: copy.types.milestone },
    { id: 'family_event', label: copy.types.family_event },
    { id: 'time_capsule', label: copy.types.time_capsule },
    { id: 'holiday', label: copy.types.holiday },
  ];

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchFamilyEvents();
      setEvents(res.events || []);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setEventType('birthday');
    setEventDate(new Date().toISOString().slice(0, 10));
    setRecurringYearly(true);
    setNotes('');
    setLinkedValue('');
  };

  const handleStartEdit = (ev: FamilyEventRecord) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setEventType(ev.event_type);
    setEventDate(toDateInputValue(ev.event_date));
    setRecurringYearly(Boolean(ev.recurring_yearly));
    setNotes(ev.notes || '');
    setLinkedValue(
      ev.linked_resource_type && ev.linked_resource_id
        ? `${ev.linked_resource_type}:${ev.linked_resource_id}`
        : ''
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const [linkedType, linkedId] = linkedValue
        ? (linkedValue.split(':') as [ResourceType, string])
        : [null, null];

      if (editingId) {
        const res = await updateFamilyEvent(editingId, {
          title: title.trim(),
          event_type: eventType,
          event_date: eventDate,
          recurring_yearly: recurringYearly,
          notes: notes.trim(),
          linked_resource_type: linkedType,
          linked_resource_id: linkedId,
        });
        setEvents((prev) => prev.map((item) => (item.id === editingId ? res.event : item)));
        notify(copy.updateEventBtn, 'success');
        resetForm();
      } else {
        await createFamilyEvent({
          title: title.trim(),
          event_type: eventType,
          event_date: eventDate,
          recurring_yearly: recurringYearly,
          notes: notes.trim(),
          linked_resource_type: linkedType,
          linked_resource_id: linkedId,
          reminder_enabled: true,
        });
        notify(copy.saveEventBtn, 'success');
        resetForm();
        await load();
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleReminder = async (ev: FamilyEventRecord) => {
    try {
      await updateFamilyEvent(ev.id, { reminder_enabled: !ev.reminder_enabled });
      setEvents((prev) =>
        prev.map((x) => (x.id === ev.id ? { ...x, reminder_enabled: !ev.reminder_enabled } : x))
      );
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDelete = async (ev: FamilyEventRecord) => {
    const ok = await confirm({
      title: copy.deleteTitle,
      description: copy.deleteDesc,
      confirmLabel: copy.deleteBtn,
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteFamilyEvent(ev.id);
      if (editingId === ev.id) resetForm();
      setEvents((prev) => prev.filter((x) => x.id !== ev.id));
      notify(copy.deleteBtn, 'info');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  // Safe Time Capsule reveal schedule: strictly reveals title, date, and sealed/ready status only.
  const capsuleSchedules = useMemo(() => {
    const seen = new Set<string>();
    const list: ExperienceSummary[] = [];
    for (const exp of [...ownedExperiences, ...allExperiences]) {
      if (seen.has(exp.id)) continue;
      seen.add(exp.id);
      if (exp.experience_type === 'time_capsule' && exp.capsule_open_at) {
        list.push(exp);
      }
    }
    return list.sort((a, b) =>
      String(a.capsule_open_at || '').localeCompare(String(b.capsule_open_at || ''))
    );
  }, [allExperiences, ownedExperiences]);

  const sorted = [...events].sort((a, b) => a.event_date.localeCompare(b.event_date));

  const formatTypeLabel = (type: FamilyEventRecord['event_type']) => {
    return copy.types[type] || type.replace(/_/g, ' ');
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="pb-5 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
          {copy.eyebrow}
        </p>
        <h1 className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
          {copy.title}
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
          {copy.subtitle}
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="app-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            {editingId ? copy.editEventHeading : copy.newEventHeading}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium underline min-h-[44px] sm:min-h-0 px-2 inline-flex items-center"
              style={{ color: 'var(--app-primary)' }}
            >
              {copy.cancelBtn}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--app-muted)' }}>
              {copy.titleLabel}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={copy.titlePlaceholder}
              className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--app-muted)' }}>
              {copy.typeLabel}
            </label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as FamilyEventRecord['event_type'])}
              className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-sm"
            >
              {eventTypeOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--app-muted)' }}>
              {copy.dateLabel}
            </label>
            <input
              type="date"
              required
              value={toDateInputValue(eventDate)}
              onChange={(e) => setEventDate(e.target.value)}
              className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--app-muted)' }}>
              {copy.linkedLabel}
            </label>
            <select
              value={linkedValue}
              onChange={(e) => setLinkedValue(e.target.value)}
              className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-sm"
            >
              <option value="">{copy.noLink}</option>
              {ownedCalendars.map((c) => (
                <option key={c.id} value={`calendar:${c.id}`}>
                  {c.calendar_title}
                </option>
              ))}
              {ownedMemoryWalls.map((w) => (
                <option key={w.id} value={`memory_wall:${w.id}`}>
                  {w.title}
                </option>
              ))}
              {ownedExperiences.map((ex) => (
                <option key={ex.id} value={`experience:${ex.id}`}>
                  {ex.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 flex-1 min-w-0">
            <div className="min-w-0 flex-1 w-full sm:w-auto sm:min-w-[200px]">
              <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--app-muted)' }}>
                {copy.notesLabel}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={copy.notesPlaceholder}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer min-h-[44px]" style={{ color: 'var(--app-text)' }}>
              <input
                type="checkbox"
                checked={recurringYearly}
                onChange={(e) => setRecurringYearly(e.target.checked)}
                style={{ accentColor: 'var(--app-primary)' }}
              />
              <span>{copy.recurringYearly}</span>
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="app-btn-primary min-h-[44px] px-5 py-2 text-xs font-medium flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? '...' : editingId ? copy.updateEventBtn : copy.saveEventBtn}</span>
          </button>
        </div>
      </form>

      {/* Safe Time Capsule Reveal Dates */}
      {capsuleSchedules.length > 0 && (
        <section className="app-card p-5 space-y-3" data-testid="capsule-reveal-dates">
          <div>
            <h2 className="font-serif-display text-2xl flex items-center gap-2" style={{ color: 'var(--app-text)' }}>
              <Clock className="w-5 h-5" style={{ color: 'var(--app-primary)' }} />
              <span>{copy.upcomingCapsulesHeading}</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
              {copy.upcomingCapsulesNote}
            </p>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
            {capsuleSchedules.map((cap) => (
              <div
                key={cap.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{ borderColor: 'var(--app-border)' }}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                    {cap.title}
                  </p>
                  <p className="text-xs flex items-center gap-1.5 tabular-nums" style={{ color: 'var(--app-muted)' }}>
                    {cap.is_capsule_locked ? (
                      <>
                        <Lock className="w-3 h-3 shrink-0" style={{ color: 'var(--app-primary)' }} />
                        <span>{copy.capsuleSealedLabel}</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3 h-3 shrink-0" style={{ color: '#15803D' }} />
                        <span>{copy.capsuleReadyLabel}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      {copy.capsuleRevealPrefix}: {formatLocalizedDate(cap.capsule_open_at, language)}
                    </span>
                  </p>
                </div>
                {onOpenResource && (
                  <button
                    type="button"
                    onClick={() => onOpenResource('experience', cap.id)}
                    className="app-btn-secondary min-h-[44px] px-3.5 py-1.5 text-xs font-medium self-start sm:self-auto shrink-0"
                  >
                    {copy.openCapsuleBtn}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Family Dates Timeline */}
      <div className="app-card overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center gap-2" style={{ borderColor: 'var(--app-border)' }}>
          <CalendarHeart className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            {copy.eventsHeading} ({sorted.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
            ...
          </div>
        ) : sorted.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
              {copy.emptyTitle}
            </p>
            <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--app-muted)' }}>
              {copy.emptyBody}
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
            {sorted.map((ev) => (
              <div
                key={ev.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ borderColor: 'var(--app-border)' }}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--app-primary)' }}>
                      {formatLocalizedDate(ev.event_date, language)}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
                      · {formatTypeLabel(ev.event_type)}
                    </span>
                    {ev.recurring_yearly && (
                      <span className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--app-muted)' }}>
                        · <RefreshCw className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                  <p className="text-base font-medium" style={{ color: 'var(--app-text)' }}>
                    {ev.title}
                  </p>
                  {ev.notes && (
                    <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                      {ev.notes}
                    </p>
                  )}
                </div>

                <div className="app-btn-row w-full sm:w-auto shrink-0">
                  {ev.linked_resource_type && ev.linked_resource_id && onOpenResource && (
                    <button
                      type="button"
                      onClick={() => onOpenResource(ev.linked_resource_type!, ev.linked_resource_id!)}
                      className="app-btn-secondary min-h-[44px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                      <span>{copy.openLinked}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleToggleReminder(ev)}
                    aria-label={ev.title}
                    className="app-btn-secondary min-h-[44px] min-w-[44px] px-3 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5"
                    style={{ color: ev.reminder_enabled ? 'var(--app-primary)' : 'var(--app-muted)' }}
                  >
                    <Bell className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartEdit(ev)}
                    aria-label={`${copy.editBtn} ${ev.title}`}
                    className="app-btn-secondary min-h-[44px] min-w-[44px] px-2.5 flex items-center justify-center"
                  >
                    <Pencil className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(ev)}
                    aria-label={`${copy.deleteBtn} ${ev.title}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center hover:text-rose-600"
                    style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
