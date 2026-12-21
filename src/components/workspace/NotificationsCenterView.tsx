import { useEffect, useState } from 'react';
import { Bell, BellRing, CheckCheck, Clock, ExternalLink, Send, Settings2 } from 'lucide-react';
import type {
  NotificationPreferences,
  NotificationRecord,
  ResourceType,
} from '../../types/calendar';
import {
  fetchNotifications,
  getLocalIsoDate,
  markNotificationsRead,
  sendTestDailyReminder,
  updateNotificationPreferences,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { formatLocalizedDate, getMobileCopy } from '../../lib/mobileI18n';
import { getWebPushCapability, type WebPushCapability } from '../../lib/pwaPush';
import { useToast } from '../ToastContext';

type LegacyBooleanPrefKey =
  | 'invites'
  | 'comments'
  | 'contributions'
  | 'unlocks'
  | 'milestones'
  | 'capsules'
  | 'email_digest';

type ReminderBooleanPrefKey =
  | 'daily_reminder_enabled'
  | 'daily_reminder_email'
  | 'weekly_recap_enabled'
  | 'weekly_recap_email';

const REMINDER_HOURS = Array.from({ length: 16 }, (_, idx) => idx + 7);

function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

interface NotificationsCenterViewProps {
  onOpenResource?: (resourceType: ResourceType, resourceId: string) => void;
  onUnreadCountChange?: (count: number) => void;
}

export function NotificationsCenterView({
  onOpenResource,
  onUnreadCountChange,
}: NotificationsCenterViewProps) {
  const { language } = useI18n();
  const copy = getMobileCopy(language).notifications;
  const { notify } = useToast();
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [pushCap, setPushCap] = useState<WebPushCapability>(() => getWebPushCapability());
  const [requestingPush, setRequestingPush] = useState(false);
  const [sendingTestReminder, setSendingTestReminder] = useState(false);

  const prefItems: Array<{ key: LegacyBooleanPrefKey; label: string }> = [
    { key: 'invites', label: copy.prefLabels.invites },
    { key: 'comments', label: copy.prefLabels.comments },
    { key: 'contributions', label: copy.prefLabels.contributions },
    { key: 'unlocks', label: copy.prefLabels.unlocks },
    { key: 'milestones', label: copy.prefLabels.milestones },
    { key: 'capsules', label: copy.prefLabels.capsules },
    { key: 'email_digest', label: copy.prefLabels.email_digest },
  ];

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchNotifications();
      setNotifications(res.notifications || []);
      setPrefs(res.preferences || null);
      onUnreadCountChange?.(res.unreadCount || 0);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    setPushCap(getWebPushCapability());
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      onUnreadCountChange?.(0);
      notify(copy.allCaughtUp, 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleMarkOneRead = async (n: NotificationRecord) => {
    if (!n.is_read) {
      try {
        await markNotificationsRead([n.id]);
        const nextList = notifications.map((item) =>
          item.id === n.id ? { ...item, is_read: true } : item
        );
        setNotifications(nextList);
        onUnreadCountChange?.(nextList.filter((item) => !item.is_read).length);
      } catch {
        // ignore
      }
    }
    if (n.resource_type && n.resource_id && onOpenResource) {
      onOpenResource(n.resource_type, n.resource_id);
    }
  };

  const handleTogglePref = async (key: LegacyBooleanPrefKey | ReminderBooleanPrefKey) => {
    if (!prefs) return;
    const nextVal = !Boolean(prefs[key]);
    const browserTz = detectBrowserTimezone();
    const payload: Partial<NotificationPreferences> = { [key]: nextVal };
    if (key.startsWith('daily_reminder_') || key.startsWith('weekly_recap_')) {
      payload.reminder_timezone = prefs.reminder_timezone || browserTz;
    }
    setPrefs({ ...prefs, ...payload });
    setSavingPrefs(true);
    try {
      const res = await updateNotificationPreferences(payload);
      setPrefs(res.preferences);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleReminderHourChange = async (hour: number) => {
    if (!prefs) return;
    const tz = detectBrowserTimezone();
    const payload: Partial<NotificationPreferences> = {
      daily_reminder_hour: hour,
      reminder_timezone: tz,
    };
    setPrefs({ ...prefs, ...payload });
    setSavingPrefs(true);
    try {
      const res = await updateNotificationPreferences(payload);
      setPrefs(res.preferences);
      notify(`Daily reminder set for ${String(hour).padStart(2, '0')}:00 (${tz}).`, 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSendTestReminder = async () => {
    if (sendingTestReminder) return;
    setSendingTestReminder(true);
    try {
      const res = await sendTestDailyReminder(getLocalIsoDate());
      notify(res.delivery.message, res.delivery.emailSent ? 'success' : 'info');
      await load();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSendingTestReminder(false);
    }
  };

  const handleRequestDevicePermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window) || requestingPush) return;
    setRequestingPush(true);
    try {
      await Notification.requestPermission();
      setPushCap(getWebPushCapability());
    } catch {
      setPushCap(getWebPushCapability());
    } finally {
      setRequestingPush(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const pushStatusText =
    !pushCap.supported || pushCap.permission === 'unsupported'
      ? copy.pushStatusUnsupported
      : pushCap.permission === 'granted'
      ? copy.pushStatusGranted
      : pushCap.permission === 'denied'
      ? copy.pushStatusDenied
      : copy.pushStatusOff;

  const pushDescription =
    !pushCap.supported || pushCap.permission === 'unsupported'
      ? copy.pushUnsupportedBody
      : pushCap.permission === 'granted'
      ? copy.pushGrantedBody
      : pushCap.permission === 'denied'
      ? copy.pushDeniedBody
      : copy.pushReadyBody;

  return (
    <div className="space-y-6 max-w-5xl">
      <div
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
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

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <span>
              {copy.markAllRead} ({unreadCount}{' '}
              {unreadCount === 1 ? copy.unreadSingular : copy.unreadPlural})
            </span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 app-card overflow-hidden">
          <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--app-border)' }}>
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                {copy.title}
              </h2>
            </div>
            <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
              {copy.duplicateNote}
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
              ...
            </div>
          ) : notifications.length === 0 ? (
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
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void handleMarkOneRead(n)}
                  className="w-full text-left px-5 py-4 flex items-start justify-between gap-3 hover:opacity-90 transition-opacity"
                  style={{
                    borderColor: 'var(--app-border)',
                    backgroundColor: n.is_read ? 'transparent' : 'var(--app-surface-tint)',
                  }}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full mt-2 shrink-0"
                      style={{
                        backgroundColor: n.is_read ? 'transparent' : 'var(--app-primary)',
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                        {n.title}
                      </p>
                      <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                        {n.body}
                      </p>
                      <p className="text-[11px] tabular-nums mt-1" style={{ color: 'var(--app-muted)' }}>
                        {formatLocalizedDate(n.created_at, language)}
                      </p>
                    </div>
                  </div>
                  {n.resource_type && n.resource_id && (
                    <ExternalLink className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--app-primary)' }} />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5 self-start">
          {/* User-Initiated Device Notification Permission Card */}
          <section
            data-testid="device-notifications-card"
            className="app-card p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--app-border)' }}>
              <div className="flex items-center gap-2 min-w-0">
                <BellRing className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                <h2 className="font-serif-display text-xl truncate" style={{ color: 'var(--app-text)' }}>
                  {copy.pushTitle}
                </h2>
              </div>
              <span className="text-xs font-medium shrink-0" style={{ color: 'var(--app-primary)' }}>
                {pushStatusText}
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {pushDescription}
            </p>
            {!pushCap.configuredServerEndpoint && (
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                {copy.pushNoVapidNote}
              </p>
            )}
            {pushCap.supported && pushCap.permission === 'default' && (
              <button
                type="button"
                disabled={requestingPush}
                onClick={() => void handleRequestDevicePermission()}
                className="app-btn-secondary min-h-[44px] w-full px-4 py-2 text-xs font-medium"
              >
                {copy.pushEnableBtn}
              </button>
            )}
          </section>

          {/* Daily Reminder & Weekly Recap Schedule Card */}
          <section
            data-testid="daily-reminder-settings-card"
            className="app-card p-5 space-y-4"
          >
            <div
              className="flex items-center justify-between gap-2 pb-2 border-b"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                <div className="min-w-0">
                  <h2 className="font-serif-display text-xl truncate" style={{ color: 'var(--app-text)' }}>
                    Daily Reminder &amp; Weekly Recap
                  </h2>
                  <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    Keep your family memory rhythm gentle and consistent
                  </p>
                </div>
              </div>
            </div>

            {prefs ? (
              <div className="space-y-3">
                <label
                  className="flex items-center justify-between gap-3 text-xs cursor-pointer min-h-[44px]"
                  style={{ color: 'var(--app-text)' }}
                >
                  <span className="leading-relaxed">Daily in-app memory reminder</span>
                  <input
                    type="checkbox"
                    data-testid="pref-daily-reminder-enabled"
                    checked={prefs.daily_reminder_enabled !== false}
                    onChange={() => void handleTogglePref('daily_reminder_enabled')}
                    style={{ accentColor: 'var(--app-primary)' }}
                  />
                </label>

                <label
                  className="flex items-center justify-between gap-3 text-xs cursor-pointer min-h-[44px]"
                  style={{ color: 'var(--app-text)' }}
                >
                  <span className="leading-relaxed">Send daily reminder by email</span>
                  <input
                    type="checkbox"
                    data-testid="pref-daily-reminder-email"
                    checked={Boolean(prefs.daily_reminder_email)}
                    onChange={() => void handleTogglePref('daily_reminder_email')}
                    style={{ accentColor: 'var(--app-primary)' }}
                  />
                </label>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
                  <label
                    htmlFor="daily-reminder-hour-select"
                    className="text-xs font-medium"
                    style={{ color: 'var(--app-text)' }}
                  >
                    Reminder time
                  </label>
                  <select
                    id="daily-reminder-hour-select"
                    data-testid="pref-daily-reminder-hour"
                    value={typeof prefs.daily_reminder_hour === 'number' ? prefs.daily_reminder_hour : 19}
                    onChange={(e) => void handleReminderHourChange(Number(e.target.value))}
                    className="min-h-[44px] rounded-xl border px-3 text-xs tabular-nums"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: 'var(--app-border)',
                      color: 'var(--app-text)',
                    }}
                  >
                    {REMINDER_HOURS.map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>

                <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                  Timezone: {prefs.reminder_timezone || detectBrowserTimezone()}
                </p>

                <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--app-border)' }}>
                  <label
                    className="flex items-center justify-between gap-3 text-xs cursor-pointer min-h-[44px]"
                    style={{ color: 'var(--app-text)' }}
                  >
                    <span className="leading-relaxed">Weekly family recap digest</span>
                    <input
                      type="checkbox"
                      data-testid="pref-weekly-recap-enabled"
                      checked={prefs.weekly_recap_enabled !== false}
                      onChange={() => void handleTogglePref('weekly_recap_enabled')}
                      style={{ accentColor: 'var(--app-primary)' }}
                    />
                  </label>
                  <label
                    className="flex items-center justify-between gap-3 text-xs cursor-pointer min-h-[44px]"
                    style={{ color: 'var(--app-text)' }}
                  >
                    <span className="leading-relaxed">Email me weekly family recaps</span>
                    <input
                      type="checkbox"
                      data-testid="pref-weekly-recap-email"
                      checked={Boolean(prefs.weekly_recap_email)}
                      onChange={() => void handleTogglePref('weekly_recap_email')}
                      style={{ accentColor: 'var(--app-primary)' }}
                    />
                  </label>
                </div>

                <button
                  type="button"
                  data-testid="send-test-reminder-btn"
                  disabled={sendingTestReminder}
                  onClick={() => void handleSendTestReminder()}
                  className="app-btn-secondary min-h-[44px] w-full px-4 py-2 text-xs font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                  <span>{sendingTestReminder ? 'Sending...' : 'Send test reminder'}</span>
                </button>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                Loading reminder settings...
              </p>
            )}
          </section>

          <div className="app-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--app-border)' }}>
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                <div>
                  <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                    {copy.preferencesTitle}
                  </h2>
                  <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    {copy.preferencesSubtitle}
                  </p>
                </div>
              </div>
              {savingPrefs && (
                <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                  ...
                </span>
              )}
            </div>

            {prefs && (
              <div className="space-y-3">
                {prefItems.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-3 text-xs cursor-pointer min-h-[44px]"
                    style={{ color: 'var(--app-text)' }}
                  >
                    <span className="leading-relaxed">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs[item.key])}
                      onChange={() => void handleTogglePref(item.key)}
                      style={{ accentColor: 'var(--app-primary)' }}
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
