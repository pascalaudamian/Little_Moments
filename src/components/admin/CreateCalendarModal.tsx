import React, { useEffect, useState } from 'react';
import { CalendarPlus, X } from 'lucide-react';
import type {
  CalendarSettings,
  CalendarThemeConfig,
  PlatformTemplate,
  ThemeId,
} from '../../types/calendar';
import { createCalendar } from '../../lib/api';
import { toDateInputValue } from '../../lib/date';
import { DEFAULT_NEUTRAL_THEME_ID } from '../../lib/themes';
import { useToast } from '../ToastContext';
import { ThemeGalleryGrid } from './ThemeGalleryGrid';
import { useOverlayBack } from '../../lib/overlayHistory';

interface CreateCalendarModalProps {
  open: boolean;
  initialTemplate?: PlatformTemplate | null;
  onClose: () => void;
  onCreated: (result: { calendar: CalendarSettings; theme: CalendarThemeConfig }) => void;
}

export function CreateCalendarModal({
  open,
  initialTemplate = null,
  onClose,
  onCreated,
}: CreateCalendarModalProps) {
  const { notify } = useToast();
  const [calendarTitle, setCalendarTitle] = useState('');
  const [babyName, setBabyName] = useState('');
  const [description, setDescription] = useState('');
  const [calendarYear, setCalendarYear] = useState(2026);
  const [startDate, setStartDate] = useState('2026-12-01');
  const [totalDays, setTotalDays] = useState(24);
  const [timezone, setTimezone] = useState('Europe/Bucharest');
  const [selectedThemeId, setSelectedThemeId] = useState<ThemeId>(DEFAULT_NEUTRAL_THEME_ID);
  const [creating, setCreating] = useState(false);

  useOverlayBack('create-calendar-modal', open, onClose);

  useEffect(() => {
    if (!open || !initialTemplate) return;
    if (initialTemplate.theme_id) setSelectedThemeId(initialTemplate.theme_id);
    if (initialTemplate.name) setCalendarTitle(initialTemplate.name);
    if (initialTemplate.description) setDescription(initialTemplate.description);
  }, [open, initialTemplate]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calendarTitle.trim()) {
      notify('Please enter a title for your new Advent Calendar.', 'error');
      return;
    }

    setCreating(true);
    try {
      const res = await createCalendar({
        calendar_title: calendarTitle.trim(),
        baby_name: babyName.trim(),
        description: description.trim(),
        calendar_year: Number(calendarYear),
        start_date: startDate,
        total_days: Number(totalDays),
        timezone,
        theme_id: selectedThemeId,
      });
      notify(`Created "${res.calendar.calendar_title}".`, 'success');
      setCalendarTitle('');
      setBabyName('');
      setDescription('');
      onCreated(res);
      onClose();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="app-surface w-full max-w-4xl shadow-2xl overflow-hidden my-auto sm:my-6 flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 sm:px-6 py-4 sm:py-5 border-b flex items-center justify-between gap-3 sm:gap-4 shrink-0"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="min-w-0">
            <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
              Personal Workspace
            </p>
            <h2
              className="mt-0.5 font-serif-display text-2xl sm:text-3xl font-medium"
              style={{ color: 'var(--app-text)' }}
            >
              Create New Advent Calendar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] shrink-0 rounded-xl flex items-center justify-center"
            style={{ color: 'var(--app-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Calendar Title *
              </label>
              <input
                type="text"
                value={calendarTitle}
                onChange={(e) => setCalendarTitle(e.target.value)}
                placeholder="e.g. Leo's Winter Memories"
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Child / Family Name (Optional)
              </label>
              <input
                type="text"
                value={babyName}
                onChange={(e) => setBabyName(e.target.value)}
                placeholder="e.g. Leo"
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Description (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. 24 daily moments from our baby's first winter"
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Calendar Year
              </label>
              <input
                type="number"
                min={2020}
                max={2100}
                value={calendarYear}
                onChange={(e) => setCalendarYear(Number(e.target.value))}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Start Date &amp; Days
              </label>
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
                <input
                  type="date"
                  value={toDateInputValue(startDate, '2026-12-01')}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={totalDays}
                  onChange={(e) => setTotalDays(Number(e.target.value))}
                  className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Timezone
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              >
                <option value="Europe/Bucharest">Europe/Bucharest</option>
                <option value="Europe/London">Europe/London</option>
                <option value="Europe/Paris">Europe/Paris</option>
                <option value="Europe/Berlin">Europe/Berlin</option>
                <option value="America/New_York">America/New_York</option>
                <option value="America/Los_Angeles">America/Los_Angeles</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Choose Initial Calendar Theme
              </h3>
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                Every calendar keeps its own theme, background, and styling independently.
              </p>
            </div>
            <ThemeGalleryGrid
              selectedThemeId={selectedThemeId}
              onSelectTheme={setSelectedThemeId}
              compact
            />
          </div>

          <div
            className="pt-4 border-t app-btn-row app-mobile-stack sm:justify-end"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="app-btn-secondary min-h-[44px] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="app-btn-primary min-h-[44px] px-6 py-2.5 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <CalendarPlus className="w-4 h-4 shrink-0" />
              <span>{creating ? 'Creating Calendar...' : 'Create Calendar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
