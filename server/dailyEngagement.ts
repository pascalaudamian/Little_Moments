import type {
  DailyMemoryRhythmDay,
  FamilyRecapHighlight,
  FamilyRecapResponse,
  NotificationPreferences,
  ReminderDeliveryResult,
  UserProfile,
} from '../src/types/calendar.ts';
import { cleanEnv } from './env.ts';
import { isDateUnlocked } from './timezone.ts';
import { repository } from './store.ts';
import { platformStore } from './platformStore.ts';

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365] as const;

export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isoDateAddDays(isoDate: string, deltaDays: number): string {
  const parts = isoDate.split('-').map(Number);
  const utcMs = Date.UTC(parts[0], parts[1] - 1, parts[2]) + deltaDays * 86_400_000;
  return new Date(utcMs).toISOString().slice(0, 10);
}

export function isValidIsoDate(val?: string | null): val is string {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val.trim()));
}

export function isValidTimeZone(tz?: string | null): tz is string {
  if (!tz || typeof tz !== 'string') return false;
  const clean = tz.trim();
  if (!clean || clean.length > 64) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: clean });
    return true;
  } catch {
    return false;
  }
}

export function getCurrentHourInTimeZone(timeZone?: string | null, now = new Date()): number {
  const tz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      hour12: false,
      timeZone: tz,
    }).format(now);
    const parsed = Number(formatted);
    if (!Number.isFinite(parsed)) return now.getUTCHours();
    return parsed === 24 ? 0 : Math.min(23, Math.max(0, parsed));
  } catch {
    return now.getUTCHours();
  }
}

export interface StreakMetrics {
  streakCount: number;
  bestStreakCount: number;
  totalCompletedDays: number;
  nextMilestoneDays: number;
  daysUntilMilestone: number;
  last7Days: DailyMemoryRhythmDay[];
}

export function computeStreakMetrics(
  rows: Array<{ localDate: string; status: string }>,
  localDate: string
): StreakMetrics {
  const byDate = new Map<string, string>();
  const completedSet = new Set<string>();
  for (const row of rows) {
    const d = String(row.localDate || '').slice(0, 10);
    if (!isValidIsoDate(d)) continue;
    byDate.set(d, row.status);
    if (row.status === 'completed') {
      completedSet.add(d);
    }
  }

  // Current streak (counting back from today if completed, otherwise from yesterday)
  let streakCount = 0;
  let cursor = completedSet.has(localDate) ? localDate : isoDateAddDays(localDate, -1);
  for (let i = 0; i < 366; i++) {
    if (!completedSet.has(cursor)) break;
    streakCount += 1;
    cursor = isoDateAddDays(cursor, -1);
  }

  // Best consecutive streak across all recorded completed dates
  const sortedDates = Array.from(completedSet).sort();
  let bestStreakCount = 0;
  let run = 0;
  let prevDate = '';
  for (const d of sortedDates) {
    if (prevDate && isoDateAddDays(prevDate, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreakCount) bestStreakCount = run;
    prevDate = d;
  }

  // Next milestone target
  const nextMilestoneDays =
    STREAK_MILESTONES.find((m) => m > streakCount) ?? STREAK_MILESTONES[STREAK_MILESTONES.length - 1];
  const daysUntilMilestone = Math.max(0, nextMilestoneDays - streakCount);

  // Last 7 days rhythm ending on localDate
  const last7Days: DailyMemoryRhythmDay[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const date = isoDateAddDays(localDate, offset);
    const isToday = offset === 0;
    const raw = byDate.get(date);
    let status: DailyMemoryRhythmDay['status'];
    if (raw === 'completed') {
      status = 'completed';
    } else if (raw === 'dismissed') {
      status = 'dismissed';
    } else if (isToday) {
      status = 'pending';
    } else {
      status = 'missed';
    }
    last7Days.push({ date, status, isToday });
  }

  return {
    streakCount,
    bestStreakCount,
    totalCompletedDays: completedSet.size,
    nextMilestoneDays,
    daysUntilMilestone,
    last7Days,
  };
}

export function sanitizeNotificationPreferencesPatch(
  raw: unknown
): Partial<NotificationPreferences> {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const patch: Partial<NotificationPreferences> = {};

  const boolKeys: Array<keyof Omit<NotificationPreferences, 'user_id' | 'daily_reminder_hour' | 'reminder_timezone'>> = [
    'invites',
    'comments',
    'contributions',
    'unlocks',
    'milestones',
    'capsules',
    'email_digest',
    'daily_reminder_enabled',
    'daily_reminder_email',
    'weekly_recap_enabled',
    'weekly_recap_email',
  ];

  for (const key of boolKeys) {
    if (typeof input[key] === 'boolean') {
      patch[key] = input[key] as boolean;
    }
  }

  if (input.daily_reminder_hour !== undefined) {
    const hourNum = Number(input.daily_reminder_hour);
    if (!Number.isInteger(hourNum) || hourNum < 0 || hourNum > 23) {
      throw new Error('daily_reminder_hour must be a whole hour between 0 and 23.');
    }
    patch.daily_reminder_hour = hourNum;
  }

  if (input.reminder_timezone !== undefined) {
    if (typeof input.reminder_timezone !== 'string' || !isValidTimeZone(input.reminder_timezone)) {
      throw new Error('reminder_timezone must be a valid IANA timezone.');
    }
    patch.reminder_timezone = input.reminder_timezone.trim();
  }

  return patch;
}

export function isEmailDeliveryConfigured(): boolean {
  return Boolean(cleanEnv(process.env.RESEND_API_KEY) && cleanEnv(process.env.RESEND_FROM_EMAIL));
}

async function sendOptionalEmail(
  toEmail: string,
  subject: string,
  html: string,
  text: string
): Promise<{ sent: boolean; configured: boolean; reason?: string }> {
  const resendKey = cleanEnv(process.env.RESEND_API_KEY);
  const fromEmail = cleanEnv(process.env.RESEND_FROM_EMAIL);
  if (!resendKey || !fromEmail) {
    return {
      sent: false,
      configured: false,
      reason: 'Email delivery is not configured on this server; saved as an in-app notification instead.',
    };
  }
  if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
    return {
      sent: false,
      configured: true,
      reason: 'No valid email address is attached to this account.',
    };
  }
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject,
        html,
        text,
      }),
    });
    if (!resp.ok) {
      return {
        sent: false,
        configured: true,
        reason: 'Email provider rejected the message; in-app notification was still saved.',
      };
    }
    return { sent: true, configured: true };
  } catch {
    return {
      sent: false,
      configured: true,
      reason: 'Could not reach the email provider; in-app notification was still saved.',
    };
  }
}

export async function buildFamilyRecap(
  user: UserProfile,
  localDateInput?: string,
  requestedDays = 7
): Promise<FamilyRecapResponse> {
  const endDate = isValidIsoDate(localDateInput)
    ? localDateInput.trim()
    : new Date().toISOString().slice(0, 10);
  const rangeDays = requestedDays === 30 ? 30 : 7;
  const startDate = isoDateAddDays(endDate, -(rangeDays - 1));
  const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${endDate}T23:59:59.999Z`);

  const inWindow = (dateStr?: string | null): boolean => {
    if (!dateStr) return false;
    const raw = String(dateStr).trim();
    const dayPart = raw.slice(0, 10);
    if (isValidIsoDate(dayPart)) {
      return dayPart >= startDate && dayPart <= endDate;
    }
    const ms = Date.parse(raw);
    return Number.isFinite(ms) && ms >= startMs && ms <= endMs;
  };

  const dailyStatus = await platformStore.getDailyMemoryStatus(user.id, endDate);
  const activeDaySet = new Set<string>();
  const highlightCandidates: Array<FamilyRecapHighlight & { sortKey: string }> = [];

  let memoriesAdded = 0;
  let photosAdded = 0;
  let commentsAndReactions = 0;

  // Always scope the personal family recap to resources owned by or explicitly shared with this user
  // (never pull unrelated tenants' private albums even when the viewer holds a platform admin role).
  const personalUser: UserProfile = {
    ...user,
    role: user.role === 'admin' ? 'family_member' : user.role,
  };

  const [overview, userExps] = await Promise.all([
    repository.getWorkspaceOverview(personalUser),
    platformStore.listUserExperiences(personalUser),
  ]);

  // 1. Authorized Advent Calendars (exclude sealed future days for viewers)
  const allCalendars = [...overview.ownedCalendars, ...overview.sharedCalendars];
  for (const cal of allCalendars) {
    const canEdit = Boolean(cal.is_owner || cal.can_edit_content);
    const settings = await repository.getCalendarSettings(cal.id).catch(() => null);
    if (!settings) continue;
    const days = await repository.getAdminDays(settings.id).catch(() => []);
    for (const d of days) {
      const unlocked =
        canEdit ||
        (isDateUnlocked(d.scheduled_date, settings.timezone) &&
          (d.status === 'published' || d.status === 'scheduled'));
      if (!unlocked) continue;
      if (!d.photo_title && !d.message && !d.caption && !d.storage_path && !d.original_path) continue;
      const dateCandidate = String(d.updated_at || d.scheduled_date || '').slice(0, 10);
      if (!inWindow(dateCandidate) && !inWindow(d.scheduled_date)) continue;

      memoriesAdded += 1;
      const hasPhoto = Boolean(d.original_path || d.storage_path);
      if (hasPhoto) photosAdded += 1;
      activeDaySet.add(isValidIsoDate(dateCandidate) ? dateCandidate : d.scheduled_date);

      let thumb: string | null = null;
      if (hasPhoto) {
        const urls = await repository.getSignedUrlForDay(d, canEdit ? 'admin' : 'public').catch(() => null);
        thumb = urls?.thumbnail_url || urls?.photo_url || null;
      }

      highlightCandidates.push({
        id: `cal:${cal.id}:${d.day_number}`,
        title: d.photo_title || `Day ${d.day_number}`,
        subtitle: cal.calendar_title,
        resourceType: 'calendar',
        resourceId: cal.id,
        dateLabel: d.scheduled_date,
        thumbnailUrl: thumb,
        kind: hasPhoto ? 'photo' : 'story',
        sortKey: String(d.updated_at || d.scheduled_date || ''),
      });
    }
    const calEngagement = await platformStore.listComments(user, 'calendar', cal.id).catch(() => null);
    if (calEngagement) {
      for (const c of calEngagement.comments) {
        if (inWindow(c.created_at)) commentsAndReactions += 1;
      }
      for (const r of calEngagement.reactions) {
        commentsAndReactions += Number(r.count || 0);
      }
    }
  }

  // 2. Authorized Memory Walls
  const allWalls = [...overview.ownedMemoryWalls, ...overview.sharedMemoryWalls];
  for (const w of allWalls) {
    const detail = await repository.getMemoryWallDetail(w.id, user, false).catch(() => null);
    if (!detail) continue;
    for (const e of detail.entries) {
      const refDate = e.entry_date || e.created_at;
      if (!inWindow(e.created_at) && !inWindow(refDate)) continue;
      memoriesAdded += 1;
      const hasPhoto = Boolean(
        e.photo_url ||
          e.thumbnail_url ||
          (Array.isArray(e.media_items) && e.media_items.some((m) => m.media_kind === 'image'))
      );
      if (hasPhoto) photosAdded += 1;
      const dayKey = String(inWindow(refDate) ? refDate : e.created_at).slice(0, 10);
      if (isValidIsoDate(dayKey)) activeDaySet.add(dayKey);

      const firstMedia = Array.isArray(e.media_items)
        ? e.media_items.find((m) => m.media_kind === 'image' && (m.thumbnail_url || m.signed_url))
        : undefined;
      highlightCandidates.push({
        id: `wall:${w.id}:${e.id}`,
        title: e.title || 'Family Memory',
        subtitle: w.title,
        resourceType: 'memory_wall',
        resourceId: w.id,
        dateLabel: String(e.entry_date || e.created_at || '').slice(0, 10),
        thumbnailUrl: e.thumbnail_url || e.photo_url || firstMedia?.thumbnail_url || firstMedia?.signed_url || null,
        kind: hasPhoto ? 'photo' : 'story',
        sortKey: String(e.created_at || e.entry_date || ''),
      });
    }
    const wallEngagement = await platformStore.listComments(user, 'memory_wall', w.id).catch(() => null);
    if (wallEngagement) {
      for (const c of wallEngagement.comments) {
        if (inWindow(c.created_at)) commentsAndReactions += 1;
      }
      for (const r of wallEngagement.reactions) {
        commentsAndReactions += Number(r.count || 0);
      }
    }
  }

  // 3. Authorized Unlocked Experiences (strictly skip sealed Time Capsules!)
  const allExps = [...userExps.owned, ...userExps.shared];
  for (const exp of allExps) {
    if (exp.is_capsule_locked) continue;
    const detail = await platformStore.getExperienceDetail(exp.id, user, false).catch(() => null);
    if (!detail) continue;
    if (
      detail.experience.experience_type === 'time_capsule' &&
      detail.experience.capsule_status !== 'opened' &&
      detail.experience.capsule_status !== 'draft'
    ) {
      continue;
    }
    for (const e of detail.entries) {
      const refDate = e.entry_date || e.created_at;
      if (!inWindow(e.created_at) && !inWindow(refDate)) continue;
      memoriesAdded += 1;
      const hasPhoto = Boolean(
        e.photo_url ||
          e.thumbnail_url ||
          (Array.isArray(e.media_items) && e.media_items.some((m) => m.media_kind === 'image'))
      );
      if (hasPhoto) photosAdded += 1;
      const dayKey = String(inWindow(refDate) ? refDate : e.created_at).slice(0, 10);
      if (isValidIsoDate(dayKey)) activeDaySet.add(dayKey);

      const firstMedia = Array.isArray(e.media_items)
        ? e.media_items.find((m) => m.media_kind === 'image' && (m.thumbnail_url || m.signed_url))
        : undefined;
      highlightCandidates.push({
        id: `exp:${exp.id}:${e.id}`,
        title: e.title || 'Keepsake Moment',
        subtitle: exp.title,
        resourceType: 'experience',
        resourceId: exp.id,
        dateLabel: String(e.entry_date || e.created_at || '').slice(0, 10),
        thumbnailUrl: e.thumbnail_url || e.photo_url || firstMedia?.thumbnail_url || firstMedia?.signed_url || null,
        kind: e.entry_type === 'milestone' ? 'milestone' : hasPhoto ? 'photo' : 'story',
        sortKey: String(e.created_at || e.entry_date || ''),
      });
    }
    const expEngagement = await platformStore.listComments(user, 'experience', exp.id).catch(() => null);
    if (expEngagement) {
      for (const c of expEngagement.comments) {
        if (inWindow(c.created_at)) commentsAndReactions += 1;
      }
      for (const r of expEngagement.reactions) {
        commentsAndReactions += Number(r.count || 0);
      }
    }
  }

  // Also count completed daily check-ins inside window toward active days
  for (const d of dailyStatus.last7Days || []) {
    if (d.status === 'completed' && d.date >= startDate && d.date <= endDate) {
      activeDaySet.add(d.date);
    }
  }

  highlightCandidates.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  const highlights: FamilyRecapHighlight[] = highlightCandidates.slice(0, 5).map(({ sortKey: _s, ...rest }) => rest);

  return {
    rangeDays,
    startDate,
    endDate,
    memoriesAdded,
    photosAdded,
    commentsAndReactions,
    activeDaysCount: activeDaySet.size,
    currentStreak: dailyStatus.streakCount,
    bestStreak: dailyStatus.bestStreakCount ?? dailyStatus.streakCount,
    totalCompletedDays: dailyStatus.totalCompletedDays ?? 0,
    pendingPromptToday: dailyStatus.status === 'pending',
    highlights,
  };
}

export async function maybeNotifyStreakMilestone(
  userId: string,
  streakCount: number
): Promise<boolean> {
  if (!(STREAK_MILESTONES as readonly number[]).includes(streakCount)) {
    return false;
  }
  const prefs = await platformStore.getNotificationPreferences(userId);
  if (!prefs.milestones) return false;

  const title = `${streakCount}-day memory streak!`;
  const existing = await platformStore.listNotifications(userId);
  if (existing.notifications.some((n) => n.event_type === 'streak_milestone' && n.title === title)) {
    return false;
  }

  await platformStore.emitNotification(userId, {
    event_type: 'streak_milestone',
    title,
    body: `You captured a family moment for ${streakCount} days in a row. Every small story builds your keepsake.`,
  });
  return true;
}

export async function checkAndCreateDueDailyReminder(
  user: UserProfile,
  localDateInput?: string
): Promise<ReminderDeliveryResult> {
  const localDate = isValidIsoDate(localDateInput)
    ? localDateInput.trim()
    : new Date().toISOString().slice(0, 10);
  const prefs = await platformStore.getNotificationPreferences(user.id);
  const configured = isEmailDeliveryConfigured();

  if (prefs.daily_reminder_enabled === false) {
    return {
      inAppCreated: false,
      emailSent: false,
      emailConfigured: configured,
      channel: 'skipped',
      message: 'Daily reminders are turned off in your preferences.',
    };
  }

  const dailyStatus = await platformStore.getDailyMemoryStatus(user.id, localDate);
  if (dailyStatus.status !== 'pending') {
    return {
      inAppCreated: false,
      emailSent: false,
      emailConfigured: configured,
      channel: 'skipped',
      message: 'Today’s daily memory is already handled.',
    };
  }

  const reminderHour =
    typeof prefs.daily_reminder_hour === 'number' && prefs.daily_reminder_hour >= 0 && prefs.daily_reminder_hour <= 23
      ? prefs.daily_reminder_hour
      : 19;
  const currentHour = getCurrentHourInTimeZone(prefs.reminder_timezone);
  if (currentHour < reminderHour) {
    return {
      inAppCreated: false,
      emailSent: false,
      emailConfigured: configured,
      channel: 'skipped',
      message: `Next reminder is scheduled for ${String(reminderHour).padStart(2, '0')}:00.`,
    };
  }

  const title = `Daily memory reminder · ${localDate}`;
  const existing = await platformStore.listNotifications(user.id);
  const alreadySentToday = existing.notifications.some(
    (n) => n.event_type === 'daily_reminder' && n.title === title
  );
  if (alreadySentToday) {
    return {
      inAppCreated: false,
      emailSent: false,
      emailConfigured: configured,
      channel: 'skipped',
      message: 'Today’s reminder was already delivered.',
    };
  }

  const streakText =
    dailyStatus.streakCount > 0
      ? ` Keep your ${dailyStatus.streakCount}-day streak going!`
      : '';
  const body = `Take a minute to save one photo, note, or voice memory from today.${streakText}`;

  await platformStore.emitNotification(user.id, {
    event_type: 'daily_reminder',
    title,
    body,
  });

  let emailSent = false;
  let emailMessage = 'Daily reminder added to your notifications.';
  if (prefs.daily_reminder_email) {
    const safeName = escapeHtml(user.full_name || 'Friend');
    const safeBody = escapeHtml(body);
    const emailRes = await sendOptionalEmail(
      user.email,
      'Your daily STORYNORA memory reminder',
      `<div style="font-family:Georgia,serif;color:#40312F;max-width:520px;margin:0 auto;padding:24px;background:#FBF5EE;border-radius:16px;"><h2 style="margin:0 0 12px;color:#7D243B;">Hello ${safeName},</h2><p style="font-family:sans-serif;font-size:14px;line-height:1.6;">${safeBody}</p></div>`,
      `Hello ${user.full_name || 'Friend'},\n\n${body}`
    );
    emailSent = emailRes.sent;
    if (!emailRes.sent && emailRes.reason) {
      emailMessage = emailRes.reason;
    } else if (emailRes.sent) {
      emailMessage = 'Daily reminder sent in-app and to your email.';
    }
  }

  return {
    inAppCreated: true,
    emailSent,
    emailConfigured: configured,
    channel: emailSent ? 'in_app_and_email' : 'in_app_only',
    message: emailMessage,
  };
}

export async function sendTestDailyReminder(
  user: UserProfile,
  localDateInput?: string
): Promise<ReminderDeliveryResult> {
  const localDate = isValidIsoDate(localDateInput)
    ? localDateInput.trim()
    : new Date().toISOString().slice(0, 10);
  const prefs = await platformStore.getNotificationPreferences(user.id);
  const status = await platformStore.getDailyMemoryStatus(user.id, localDate);
  const configured = isEmailDeliveryConfigured();

  const streakSuffix =
    status.streakCount > 0 ? ` Current streak: ${status.streakCount} day${status.streakCount === 1 ? '' : 's'}.` : '';
  const title = `Test daily reminder · ${new Date().toISOString().slice(11, 19)} UTC`;
  const body = `Your daily memory reminder is active and ready.${streakSuffix}`;

  await platformStore.emitNotification(user.id, {
    event_type: 'daily_reminder',
    title,
    body,
  });

  if (!prefs.daily_reminder_email) {
    return {
      inAppCreated: true,
      emailSent: false,
      emailConfigured: configured,
      channel: 'in_app_only',
      message: 'Test reminder saved in your in-app notifications. Turn on email reminders to also receive it by email.',
    };
  }

  const emailRes = await sendOptionalEmail(
    user.email,
    'Test daily STORYNORA reminder',
    `<div style="font-family:Georgia,serif;color:#40312F;max-width:520px;margin:0 auto;padding:24px;background:#FBF5EE;border-radius:16px;"><h2 style="margin:0 0 12px;color:#7D243B;">Your reminders are working</h2><p style="font-family:sans-serif;font-size:14px;line-height:1.6;">${escapeHtml(body)}</p></div>`,
    body
  );

  return {
    inAppCreated: true,
    emailSent: emailRes.sent,
    emailConfigured: configured,
    channel: emailRes.sent ? 'in_app_and_email' : 'in_app_only',
    message: emailRes.sent
      ? 'Test reminder delivered both in-app and by email.'
      : emailRes.reason || 'Test reminder delivered in-app.',
  };
}

export async function sendFamilyRecapDigest(
  user: UserProfile,
  localDateInput?: string,
  rangeDays = 7
): Promise<{ recap: FamilyRecapResponse; delivery: ReminderDeliveryResult }> {
  const recap = await buildFamilyRecap(user, localDateInput, rangeDays);
  const configured = isEmailDeliveryConfigured();
  const title = `${recap.rangeDays}-day family recap · ${recap.memoriesAdded} ${recap.memoriesAdded === 1 ? 'memory' : 'memories'}`;
  const body = `${recap.memoriesAdded} saved · ${recap.photosAdded} photos · ${recap.commentsAndReactions} family reactions & notes · ${recap.currentStreak}-day streak.`;

  await platformStore.emitNotification(user.id, {
    event_type: 'family_recap',
    title,
    body,
  });

  const highlightLines = recap.highlights.map(
    (h) => `<li><strong>${escapeHtml(h.title)}</strong> — ${escapeHtml(h.subtitle)} (${escapeHtml(h.dateLabel)})</li>`
  );
  const html = `
    <div style="font-family:Georgia,serif;color:#40312F;max-width:560px;margin:0 auto;padding:24px;background:#FBF5EE;border-radius:16px;">
      <p style="font-family:sans-serif;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#7D243B;margin:0 0 6px;">STORYNORA Family Recap</p>
      <h2 style="margin:0 0 12px;color:#40312F;">Your last ${recap.rangeDays} days in memories</h2>
      <p style="font-family:sans-serif;font-size:14px;line-height:1.6;margin:0 0 16px;">${escapeHtml(body)}</p>
      ${highlightLines.length > 0 ? `<ul style="font-family:sans-serif;font-size:13px;line-height:1.7;padding-left:18px;margin:0;">${highlightLines.join('')}</ul>` : '<p style="font-family:sans-serif;font-size:13px;color:#6E5D59;">Add a photo, note, or voice memory today to kick off next week’s highlights.</p>'}
    </div>
  `;
  const text = `Your last ${recap.rangeDays} days in STORYNORA\n\n${body}\n\n${recap.highlights.map((h) => `- ${h.title} (${h.subtitle}, ${h.dateLabel})`).join('\n')}`;

  const emailRes = await sendOptionalEmail(
    user.email,
    `Your ${recap.rangeDays}-day STORYNORA family recap`,
    html,
    text
  );

  return {
    recap,
    delivery: {
      inAppCreated: true,
      emailSent: emailRes.sent,
      emailConfigured: configured,
      channel: emailRes.sent ? 'in_app_and_email' : 'in_app_only',
      message: emailRes.sent
        ? 'Your family recap was saved in-app and emailed to you.'
        : emailRes.reason || 'Your family recap was saved to your in-app notifications.',
    },
  };
}
