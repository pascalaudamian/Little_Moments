import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Check,
  Eye,
  MailPlus,
  Music,
  Palette,
  Trash2,
  Upload,
  UserCog,
} from 'lucide-react';
import type { AccessMode, CalendarSettings, ContributionSettings } from '../../types/calendar';
import {
  deleteCalendar,
  updateAdminSettings,
  updateCalendarLifecycle,
  uploadCalendarBackgroundAudio,
} from '../../lib/api';
import { toDateInputValue } from '../../lib/date';
import { useToast } from '../ToastContext';

interface SettingsPanelProps {
  calendarId: string;
  settings: CalendarSettings;
  isOwner?: boolean;
  onSettingsSaved: (updated: CalendarSettings) => void;
  onCalendarDeleted?: () => Promise<void> | void;
  onOpenDesignThemes?: () => void;
  onOpenInvitations?: () => void;
  onOpenAccountSettings?: () => void;
}

const TIMEZONE_OPTIONS = [
  'Europe/Bucharest',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Asia/Tokyo',
  'Australia/Sydney',
  'UTC',
];

function buildFormState(settings: CalendarSettings) {
  return {
    baby_name: settings.baby_name || '',
    calendar_title: settings.calendar_title || 'STORYNORA Calendar',
    calendar_year: settings.calendar_year || 2026,
    start_date: toDateInputValue(settings.start_date, '2026-12-01'),
    end_date: toDateInputValue(settings.end_date, '2026-12-24'),
    timezone: settings.timezone || 'Europe/Bucharest',
    total_days: settings.total_days || 24,
    hero_title: settings.hero_title || 'A Little Surprise Every Day',
    hero_subtitle:
      settings.hero_subtitle || '24 days. 24 little memories. One beautiful story.',
    countdown_visible: settings.countdown_visible,
    music_enabled: settings.music_enabled,
    snow_enabled: settings.snow_enabled,
    sound_effects_enabled: settings.sound_effects_enabled ?? true,
    confetti_enabled: settings.confetti_enabled ?? true,
    is_draft: Boolean(settings.is_draft),
    public_calendar_enabled: settings.public_calendar_enabled,
    access_mode: settings.access_mode as AccessMode,
    new_family_password: '',
    contribution_settings: {
      publishPolicy: settings.contribution_settings?.publishPolicy || 'editors',
      requireViewerApproval: settings.contribution_settings?.requireViewerApproval ?? true,
      commentsEnabled: settings.contribution_settings?.commentsEnabled ?? true,
      reactionsEnabled: settings.contribution_settings?.reactionsEnabled ?? true,
    } as ContributionSettings,
  };
}

export function SettingsPanel({
  calendarId,
  settings,
  isOwner = true,
  onSettingsSaved,
  onCalendarDeleted,
  onOpenDesignThemes,
  onOpenInvitations,
  onOpenAccountSettings,
}: SettingsPanelProps) {
  const { notify, confirm } = useToast();
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState(() => buildFormState(settings));
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);

  useEffect(() => {
    setForm(buildFormState(settings));
  }, [calendarId, settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      form.access_mode === 'password' &&
      !settings.has_family_password &&
      !form.new_family_password.trim()
    ) {
      notify('Please set a family passphrase before enabling password protection.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await updateAdminSettings(
        {
          baby_name: form.baby_name,
          calendar_title: form.calendar_title,
          calendar_year: Number(form.calendar_year),
          start_date: form.start_date,
          end_date: form.end_date,
          timezone: form.timezone,
          total_days: Number(form.total_days),
          hero_title: form.hero_title,
          hero_subtitle: form.hero_subtitle,
          countdown_visible: form.countdown_visible,
          music_enabled: form.music_enabled,
          snow_enabled: form.snow_enabled,
          sound_effects_enabled: form.sound_effects_enabled,
          confetti_enabled: form.confetti_enabled,
          is_draft: form.is_draft,
          contribution_settings: form.contribution_settings,
          public_calendar_enabled: form.public_calendar_enabled,
          access_mode: form.access_mode,
          new_family_password: form.new_family_password.trim() || undefined,
        },
        calendarId
      );
      setForm((prev) => ({ ...prev, new_family_password: '' }));
      onSettingsSaved(res.settings);
      notify('Calendar settings saved.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAudioUpload = async (file?: File) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      notify('Background audio must be 20 MB or smaller.', 'error');
      return;
    }
    setUploadingAudio(true);
    setAudioProgress(0);
    try {
      const res = await uploadCalendarBackgroundAudio(calendarId, file, (pct) =>
        setAudioProgress(pct)
      );
      onSettingsSaved(res.settings);
      notify('Custom background music uploaded.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploadingAudio(false);
      setAudioProgress(0);
    }
  };

  const handleClearBackgroundAudio = async () => {
    setSaving(true);
    try {
      const res = await updateAdminSettings({ background_audio_url: null }, calendarId);
      onSettingsSaved(res.settings);
      notify('Custom background track removed.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async () => {
    const nextArchived = !settings.is_archived;
    setLifecycleBusy(true);
    try {
      const res = await updateCalendarLifecycle(calendarId, { is_archived: nextArchived });
      onSettingsSaved(res.calendar);
      notify(
        nextArchived ? 'Advent Calendar archived.' : 'Advent Calendar restored.',
        'success'
      );
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLifecycleBusy(false);
    }
  };

  const handleDeleteCalendar = async () => {
    const ok = await confirm({
      title: `Delete "${settings.calendar_title}" permanently?`,
      description:
        'This deletes all days, uploaded photographs, custom themes, invitations, and member links for this Advent Calendar. This action cannot be undone.',
      confirmLabel: 'Delete Calendar Forever',
      destructive: true,
    });
    if (!ok) return;
    setLifecycleBusy(true);
    try {
      await deleteCalendar(calendarId);
      notify(`Deleted "${settings.calendar_title}".`, 'success');
      await onCalendarDeleted?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLifecycleBusy(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
          <h1
            className="font-serif-display text-3xl sm:text-4xl font-medium"
            style={{ color: 'var(--app-text)' }}
          >
            Calendar Settings &amp; Privacy
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
            Personalize your calendar, celebratory sound effects, collaboration policy, and privacy controls.
          </p>
        </div>

        <div className="app-btn-row self-start sm:self-auto">
          {onOpenDesignThemes && (
            <button
              type="button"
              onClick={onOpenDesignThemes}
              className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-2"
            >
              <Palette className="w-4 h-4" />
              <span>Design &amp; Themes</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-2"
          >
            <Eye className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <span>{showPreview ? 'Hide Live Preview' : 'Preview Changes'}</span>
          </button>
        </div>
      </div>

      {/* Live Preview Panel before saving */}
      {showPreview && (
        <div
          className="border rounded-3xl p-6 sm:p-8"
          style={{
            backgroundColor: 'var(--app-background)',
            borderColor: 'var(--app-primary)',
          }}
        >
          <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
            Hero Preview · December {form.calendar_year} · {form.timezone}
            {form.is_draft ? ' · Draft Mode' : ''}
          </p>
          {form.baby_name && (
            <p
              className="mt-2 font-handwritten text-2xl"
              style={{ color: 'var(--app-primary)' }}
            >
              For {form.baby_name}
            </p>
          )}
          <h2 className="mt-1 font-serif-display text-3xl sm:text-4xl" style={{ color: 'var(--app-text)' }}>
            {form.hero_title}
          </h2>
          <p className="mt-2 text-sm" style={{ color: 'var(--app-muted)' }}>
            {form.hero_subtitle}
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs" style={{ color: 'var(--app-muted)' }}>
            <span>Countdown: {form.countdown_visible ? 'Visible' : 'Hidden'}</span>
            <span>·</span>
            <span>Music: {form.music_enabled ? 'Available' : 'Disabled'}</span>
            <span>·</span>
            <span>SFX: {form.sound_effects_enabled ? 'On' : 'Off'}</span>
            <span>·</span>
            <span>Confetti: {form.confetti_enabled ? 'On' : 'Off'}</span>
            <span>·</span>
            <span>Access: {form.access_mode}</span>
          </div>
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* General & Identity */}
        <div className="app-card p-6 space-y-4">
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            Calendar Identity &amp; Schedule
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Baby&apos;s Name (Optional)
              </label>
              <input
                type="text"
                value={form.baby_name}
                onChange={(e) => setForm({ ...form, baby_name: e.target.value })}
                placeholder="e.g. Clara"
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Calendar Title
              </label>
              <input
                type="text"
                value={form.calendar_title}
                onChange={(e) => setForm({ ...form, calendar_title: e.target.value })}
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
                value={form.calendar_year}
                onChange={(e) => setForm({ ...form, calendar_year: Number(e.target.value) })}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Timezone
              </label>
              <select
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Start Date
              </label>
              <input
                type="date"
                value={toDateInputValue(form.start_date)}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                End Date
              </label>
              <input
                type="date"
                value={toDateInputValue(form.end_date)}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Number of Calendar Days
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={form.total_days}
                onChange={(e) => setForm({ ...form, total_days: Number(e.target.value) })}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="pt-2 space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Hero Title
              </label>
              <input
                type="text"
                value={form.hero_title}
                onChange={(e) => setForm({ ...form, hero_title: e.target.value })}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Hero Subtitle
              </label>
              <input
                type="text"
                value={form.hero_subtitle}
                onChange={(e) => setForm({ ...form, hero_subtitle: e.target.value })}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>
          </div>
        </div>

        {/* Experience Toggles + Custom Audio */}
        <div className="app-card p-6 space-y-4">
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            Atmosphere, Audio &amp; Celebrations
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              { key: 'countdown_visible', label: 'Show Countdown Timer' },
              { key: 'music_enabled', label: 'Enable Background Music Toggle' },
              { key: 'snow_enabled', label: 'Enable Ambient Snow Animation' },
              { key: 'sound_effects_enabled', label: 'Door Reveal Chime Sound Effect' },
              { key: 'confetti_enabled', label: 'Door Reveal Confetti Celebration' },
              { key: 'is_draft', label: 'Draft Mode (Owner Preview Only)' },
              { key: 'public_calendar_enabled', label: 'Calendar Live for Invited Visitors' },
            ].map((toggle) => (
              <label
                key={toggle.key}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer min-h-[48px]"
                style={{
                  backgroundColor: 'var(--app-background)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <span className="text-base sm:text-sm" style={{ color: 'var(--app-text)' }}>
                  {toggle.label}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(form[toggle.key as keyof typeof form])}
                  onChange={(e) =>
                    setForm({ ...form, [toggle.key]: e.target.checked })
                  }
                  className="w-4 h-4"
                  style={{ accentColor: 'var(--app-primary)' }}
                />
              </label>
            ))}
          </div>

          {/* Custom Background Audio Upload */}
          <div
            className="rounded-xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--app-text)' }}>
                  <Music className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                  <span>Custom Calendar Background Track</span>
                </p>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--app-muted)' }}>
                  {settings.background_audio_url
                    ? 'Custom family song or recording is attached and loops gently when music is enabled.'
                    : 'No custom track uploaded — uses the built-in gentle music-box lullaby.'}
                </p>
              </div>
              <div className="app-btn-row">
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
                  className="hidden"
                  onChange={(e) => {
                    void handleAudioUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingAudio}
                  onClick={() => audioInputRef.current?.click()}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                  <span>{uploadingAudio ? `Uploading ${audioProgress}%` : 'Upload Audio'}</span>
                </button>
                {settings.background_audio_url && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleClearBackgroundAudio()}
                    className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs"
                    style={{ borderColor: 'var(--app-border)', color: 'var(--app-error)' }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            {settings.background_audio_url && (
              <audio controls src={settings.background_audio_url} className="w-full h-9" />
            )}
          </div>
        </div>

        {/* Contribution & Comments Policy */}
        <div className="app-card p-6 space-y-4">
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            Family Comments &amp; Collaboration Policy
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Who Can Edit Calendar Days
              </label>
              <select
                value={form.contribution_settings.publishPolicy}
                onChange={(e) =>
                  setForm({
                    ...form,
                    contribution_settings: {
                      ...form.contribution_settings,
                      publishPolicy: e.target.value as ContributionSettings['publishPolicy'],
                    },
                  })
                }
                className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-base sm:text-sm"
              >
                <option value="owner_only">Owner Only</option>
                <option value="editors">Owner &amp; Invited Editors</option>
                <option value="all_members">All Members</option>
              </select>
            </div>

            <label
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer min-h-[48px] self-end"
              style={{
                backgroundColor: 'var(--app-background)',
                borderColor: 'var(--app-border)',
              }}
            >
              <span className="text-sm" style={{ color: 'var(--app-text)' }}>
                Allow Family Comments &amp; Reactions on Unlocked Doors
              </span>
              <input
                type="checkbox"
                checked={form.contribution_settings.commentsEnabled}
                onChange={(e) =>
                  setForm({
                    ...form,
                    contribution_settings: {
                      ...form.contribution_settings,
                      commentsEnabled: e.target.checked,
                    },
                  })
                }
                className="w-4 h-4"
                style={{ accentColor: 'var(--app-primary)' }}
              />
            </label>
          </div>
        </div>

        {/* Family Access & Privacy */}
        <div className="app-card p-6 space-y-5">
          <div>
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Family Access &amp; Privacy Mode
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--app-muted)' }}>
              Future photographs remain strictly inaccessible in all modes until their scheduled date arrives.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                id: 'invite' as AccessMode,
                title: 'Private Invitation Link (Recommended)',
                desc: 'Only guests with an active invitation link or approved family account can view the calendar.',
              },
              {
                id: 'password' as AccessMode,
                title: 'Family Passphrase + Invitations',
                desc: 'Guests may enter via a shared family passphrase or personal invitation link.',
              },
            ].map((opt) => {
              const selected =
                form.access_mode === opt.id || (opt.id === 'invite' && form.access_mode === 'public');
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setForm({ ...form, access_mode: opt.id })}
                  className="p-4 rounded-xl border text-left transition-colors"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--app-primary-soft)',
                          borderColor: 'var(--app-primary)',
                        }
                      : {
                          backgroundColor: 'var(--app-surface)',
                          borderColor: 'var(--app-border)',
                        }
                  }
                >
                  <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                    {opt.title}
                  </p>
                  <p className="mt-1 text-xs leading-snug" style={{ color: 'var(--app-muted)' }}>
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>

          {form.access_mode === 'password' && (
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                {settings.has_family_password
                  ? 'Update Family Passphrase (leave blank to keep existing)'
                  : 'Set Family Passphrase'}
              </label>
              <input
                type="password"
                value={form.new_family_password}
                onChange={(e) => setForm({ ...form, new_family_password: e.target.value })}
                placeholder="Enter shared family passphrase"
                className="app-input w-full max-w-md min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="app-btn-primary w-full sm:w-auto min-h-[46px] px-6 py-2.5 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Dedicated Workspace Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="app-card p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2" style={{ color: 'var(--app-primary)' }}>
              <MailPlus className="w-4 h-4" />
              <span className="text-xs font-medium">Private Sharing</span>
            </div>
            <h2 className="mt-1 font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Family Invitations
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              Generate personal invitation links, share via WhatsApp, Email, or QR code, and revoke access anytime.
            </p>
          </div>
          {onOpenInvitations && (
            <button
              type="button"
              onClick={onOpenInvitations}
              className="app-btn-secondary self-start min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center gap-2"
            >
              <span>Manage Invitations</span>
              <ArrowRight className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            </button>
          )}
        </div>

        <div className="app-card p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2" style={{ color: 'var(--app-primary)' }}>
              <UserCog className="w-4 h-4" />
              <span className="text-xs font-medium">Security &amp; Profile</span>
            </div>
            <h2 className="mt-1 font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Account Settings
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              Update your name, email address, password, language preference, and referrals.
            </p>
          </div>
          {onOpenAccountSettings && (
            <button
              type="button"
              onClick={onOpenAccountSettings}
              className="app-btn-secondary self-start min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center gap-2"
            >
              <span>Open Account Settings</span>
              <ArrowRight className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            </button>
          )}
        </div>
      </div>

      {isOwner && (
        <div className="app-card p-6 space-y-4">
          <div>
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Calendar Lifecycle
            </h2>
            <p className="mt-1 text-xs" style={{ color: 'var(--app-muted)' }}>
              Archive this calendar to hide it from your active list while preserving photos, or permanently delete it.
            </p>
          </div>
          <div className="app-btn-row">
            <button
              type="button"
              disabled={lifecycleBusy}
              onClick={() => void handleToggleArchive()}
              className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-2 disabled:opacity-50"
            >
              {settings.is_archived ? (
                <>
                  <ArchiveRestore className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                  <span>Restore From Archive</span>
                </>
              ) : (
                <>
                  <Archive className="w-4 h-4" style={{ color: 'var(--app-muted)' }} />
                  <span>Archive Calendar</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={lifecycleBusy}
              onClick={() => void handleDeleteCalendar()}
              className="min-h-[44px] sm:min-h-[42px] px-4 py-2 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 text-xs font-medium flex items-center gap-2 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Calendar Permanently</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
