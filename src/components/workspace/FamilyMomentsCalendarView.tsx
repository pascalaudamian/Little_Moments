import React, { useEffect, useState } from 'react';
import { Bell, CalendarHeart, ExternalLink, Plus, RefreshCw, Trash2 } from 'lucide-react';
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
import { useToast } from '../ToastContext';

interface FamilyMomentsCalendarViewProps {
  ownedCalendars?: CalendarSummary[];
  ownedMemoryWalls?: MemoryWallSummary[];
  ownedExperiences?: ExperienceSummary[];
  onOpenResource?: (resourceType: ResourceType, resourceId: string) => void;
}

const EVENT_TYPE_OPTIONS: Array<{ id: FamilyEventRecord['event_type']; label: string }> = [
  { id: 'birthday', label: 'Birthday' },
  { id: 'anniversary', label: 'Anniversary' },
  { id: 'milestone', label: 'Milestone' },
  { id: 'family_event', label: 'Family Gathering' },
  { id: 'time_capsule', label: 'Time Capsule Open Date' },
  { id: 'holiday', label: 'Holiday Tradition' },
];

export function FamilyMomentsCalendarView({
  ownedCalendars = [],
  ownedMemoryWalls = [],
  ownedExperiences = [],
  onOpenResource,
}: FamilyMomentsCalendarViewProps) {
  const { notify } = useToast();
  const [events, setEvents] = useState<FamilyEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<FamilyEventRecord['event_type']>('birthday');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recurringYearly, setRecurringYearly] = useState(true);
  const [notes, setNotes] = useState('');
  const [linkedValue, setLinkedValue] = useState('');
  const [creating, setCreating] = useState(false);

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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const [linkedType, linkedId] = linkedValue ? (linkedValue.split(':') as [ResourceType, string]) : [null, null];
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
      notify('Special family date added.', 'success');
      setTitle('');
      setNotes('');
      setLinkedValue('');
      await load();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCreating(false);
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
    try {
      await deleteFamilyEvent(ev.id);
      setEvents((prev) => prev.filter((x) => x.id !== ev.id));
      notify('Event removed.', 'info');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const sorted = [...events].sort((a, b) => a.event_date.localeCompare(b.event_date));

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="pb-5 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
          Year-Round Keepsake Schedule
        </p>
        <h1 className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
          Family Moments Calendar
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
          Track birthdays, anniversaries, Time Capsule reveal dates, and family gatherings—optionally linked directly to your keepsake spaces.
        </p>
      </div>

      <form onSubmit={(e) => void handleCreate(e)} className="app-card p-6 space-y-4">
        <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
          Add Upcoming Special Date
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Grandma's 70th Birthday"
            className="app-input min-h-[42px] px-3.5 py-2 text-sm"
          />
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value as FamilyEventRecord['event_type'])}
            className="app-input min-h-[42px] px-3 py-2 text-sm"
          >
            {EVENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <input
            type="date"
            required
            value={toDateInputValue(eventDate)}
            onChange={(e) => setEventDate(e.target.value)}
            className="app-input min-h-[42px] px-3 py-2 text-sm"
          />
          <select
            value={linkedValue}
            onChange={(e) => setLinkedValue(e.target.value)}
            className="app-input min-h-[42px] px-3 py-2 text-sm"
          >
            <option value="">Link to Experience (Optional)</option>
            {ownedCalendars.map((c) => (
              <option key={c.id} value={`calendar:${c.id}`}>
                Calendar: {c.calendar_title}
              </option>
            ))}
            {ownedMemoryWalls.map((w) => (
              <option key={w.id} value={`memory_wall:${w.id}`}>
                Wall: {w.title}
              </option>
            ))}
            {ownedExperiences.map((ex) => (
              <option key={ex.id} value={`experience:${ex.id}`}>
                {ex.experience_type.replace(/_/g, ' ')}: {ex.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 flex-1">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional gift or celebration note..."
              className="app-input flex-1 min-w-[200px] min-h-[40px] px-3.5 py-1.5 text-sm"
            />
            <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--app-text)' }}>
              <input
                type="checkbox"
                checked={recurringYearly}
                onChange={(e) => setRecurringYearly(e.target.checked)}
              />
              <span>Repeats every year</span>
            </label>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="app-btn-primary min-h-[42px] px-5 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{creating ? 'Saving...' : 'Save Special Date'}</span>
          </button>
        </div>
      </form>

      <div className="app-card overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center gap-2" style={{ borderColor: 'var(--app-border)' }}>
          <CalendarHeart className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            Family Dates Timeline ({sorted.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
            Loading family dates...
          </div>
        ) : sorted.length === 0 ? (
          <div className="p-10 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
            No special dates saved yet. Add your first birthday, anniversary, or family tradition above.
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
                      {ev.event_date}
                    </span>
                    <span className="text-xs capitalize" style={{ color: 'var(--app-muted)' }}>
                      · {ev.event_type.replace(/_/g, ' ')}
                    </span>
                    {ev.recurring_yearly && (
                      <span className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--app-muted)' }}>
                        · <RefreshCw className="w-3 h-3" /> Annual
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

                <div className="flex items-center gap-2 shrink-0">
                  {ev.linked_resource_type && ev.linked_resource_id && onOpenResource && (
                    <button
                      type="button"
                      onClick={() => onOpenResource(ev.linked_resource_type!, ev.linked_resource_id!)}
                      className="app-btn-secondary min-h-[36px] px-3 py-1 text-xs font-medium flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                      <span>Open Keepsake</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleToggleReminder(ev)}
                    className="app-btn-secondary min-h-[36px] px-3 py-1 text-xs font-medium flex items-center gap-1.5"
                    style={{ color: ev.reminder_enabled ? 'var(--app-primary)' : 'var(--app-muted)' }}
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>{ev.reminder_enabled ? 'Reminder On' : 'Muted'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(ev)}
                    aria-label={`Delete ${ev.title}`}
                    className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center hover:text-rose-600"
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
