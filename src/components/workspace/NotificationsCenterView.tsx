import { useEffect, useState } from 'react';
import { Bell, CheckCheck, ExternalLink, Settings2 } from 'lucide-react';
import type {
  NotificationPreferences,
  NotificationRecord,
  ResourceType,
} from '../../types/calendar';
import {
  fetchNotifications,
  markNotificationsRead,
  updateNotificationPreferences,
} from '../../lib/api';
import { useToast } from '../ToastContext';

interface NotificationsCenterViewProps {
  onOpenResource?: (resourceType: ResourceType, resourceId: string) => void;
  onUnreadCountChange?: (count: number) => void;
}

const PREF_LABELS: Array<{ key: keyof Omit<NotificationPreferences, 'user_id'>; label: string }> = [
  { key: 'invites', label: 'Private family invitations & acceptances' },
  { key: 'comments', label: 'New comments & reactions on memories' },
  { key: 'contributions', label: 'New photos, stories & approval requests' },
  { key: 'unlocks', label: 'Advent door unlocks' },
  { key: 'milestones', label: 'Upcoming milestone & birthday reminders' },
  { key: 'capsules', label: 'Time Capsule ready-to-open reveals' },
  { key: 'email_digest', label: 'Weekly family summary digest preference' },
];

export function NotificationsCenterView({
  onOpenResource,
  onUnreadCountChange,
}: NotificationsCenterViewProps) {
  const { notify } = useToast();
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);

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
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      onUnreadCountChange?.(0);
      notify('All notifications marked as read.', 'success');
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

  const handleTogglePref = async (key: keyof Omit<NotificationPreferences, 'user_id'>) => {
    if (!prefs) return;
    const nextVal = !prefs[key];
    setPrefs({ ...prefs, [key]: nextVal });
    setSavingPrefs(true);
    try {
      const res = await updateNotificationPreferences({ [key]: nextVal });
      setPrefs(res.preferences);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6 max-w-5xl">
      <div
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
            Activity &amp; Alerts
          </p>
          <h1 className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
            Notification Center
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
            Invitations, contributor uploads, family notes, and Time Capsule reveal alerts.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            className="app-btn-secondary min-h-[40px] px-4 py-2 text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <span>Mark All Read ({unreadCount})</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 app-card overflow-hidden">
          <div className="px-5 py-4 border-b flex items-center gap-2" style={{ borderColor: 'var(--app-border)' }}>
            <Bell className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Recent Notifications
            </h2>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-10 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
              You&apos;re all caught up. Alerts for new comments, invitations, and Time Capsules will appear here.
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
                        {String(n.created_at || '').slice(0, 16).replace('T', ' ')}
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

        <div className="lg:col-span-5 app-card p-5 space-y-4 self-start">
          <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--app-border)' }}>
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Preferences
              </h2>
            </div>
            {savingPrefs && (
              <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                Saving...
              </span>
            )}
          </div>

          {prefs && (
            <div className="space-y-3">
              {PREF_LABELS.map((item) => (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-3 text-xs cursor-pointer"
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
  );
}
