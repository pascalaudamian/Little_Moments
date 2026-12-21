import type {
  AccessMode,
  ActivityLogRecord,
  AuthStatusResponse,
  BabyMeasurement,
  BrandBannerAdminResponse,
  BrandBannerConfig,
  BrandBannerId,
  BrandIdentityPublicResponse,
  BrandLogoAdminResponse,
  BrandLogoConfig,
  BrandLogoId,
  CalendarContentBlock,
  CalendarDayAdmin,
  CalendarMemberRecord,
  CalendarSettings,
  CalendarSummary,
  CalendarThemeConfig,
  ContributionSettings,
  DailyMemoryStatus,
  FamilyRecapResponse,
  ReminderDeliveryResult,
  DashboardStats,
  DayStatus,
  EntitlementSnapshot,
  ExperienceChapterRecord,
  ExperienceDetailResponse,
  ExperienceEntryRecord,
  ExperienceEntryType,
  ExperienceMemberRecord,
  ExperienceRecord,
  ExperienceSummary,
  ExperienceType,
  FamilyEventRecord,
  FamilyInvitationRecord,
  FavoriteRecord,
  GlobalAppearanceConfig,
  GlobalAppearanceHistoryRecord,
  GlobalThemeId,
  InvitationPreviewResponse,
  MediaAssetRecord,
  MediaAttachmentItem,
  MemoryWallDetailResponse,
  MemoryWallEntryRecord,
  MemoryWallLayout,
  MemoryWallMemberRecord,
  MemoryWallRecord,
  MemoryWallSummary,
  NotificationPreferences,
  NotificationRecord,
  PdfBookDraftRecord,
  PdfBookExportOptions,
  PdfBookPageOverride,
  PdfBookStudioDraftResponse,
  PdfCoverCropConfig,
  PlatformTemplate,
  PublicCalendarResponse,
  ResourceCommentRecord,
  ResourceReactionSummary,
  ResourceType,
  ScrapbookSettings,
  SearchResultItem,
  TemplateCategory,
  ThemeId,
  UserProfile,
  AdminStorageOverview,
  AdminStorageUserRow,
  StorageReconciliationReport,
  StorageUsageBreakdown,
  StorageUsageSnapshot,
  WeddingAllowedImageFormat,
  WeddingGuestContributionRecord,
  WeddingGuestModerationStats,
  WeddingGuestSharePublicInfo,
  WeddingGuestShareSettings,
  WeddingQrPaperFormat,
  WeddingShareTemplateId,
  WorkspaceOverviewResponse,
  SocialShareVisibility,
  SocialShareManagementDto,
  SocialSharePreviewMetadata,
  PublicSocialShareResponse,
} from '../types/calendar';

import {
  clearAllClientQueryCaches,
  getScopedCachedQuery,
  invalidateClientQueryPrefix,
  setClientQueryCacheScope,
} from './queryCache';
import { getPwaStrings } from './pwaI18n';
import type { SupportedLanguage } from './i18n';

let adminTokenInMemory: string | null = null;
let familyTokenInMemory: string | null = null;

export function setAdminToken(token: string | null): void {
  if (token !== adminTokenInMemory) {
    clearAllClientQueryCaches();
  }
  adminTokenInMemory = token;
}

export function getAdminToken(): string | null {
  return adminTokenInMemory;
}

export function setFamilyToken(token: string | null): void {
  if (token !== familyTokenInMemory) {
    invalidateClientQueryPrefix('workspace:');
    invalidateClientQueryPrefix('calendars:');
  }
  familyTokenInMemory = token;
}

export function getFamilyToken(): string | null {
  return familyTokenInMemory;
}

export { clearAllClientQueryCaches, invalidateClientQueryPrefix, setClientQueryCacheScope };

function withCalendarId(path: string, calendarId?: string): string {
  if (!calendarId) return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}calendarId=${encodeURIComponent(calendarId)}`;
}

function withResourceQuery(
  path: string,
  calendarId?: string,
  memoryWallId?: string,
  experienceId?: string
): string {
  const params: string[] = [];
  if (calendarId) params.push(`calendarId=${encodeURIComponent(calendarId)}`);
  if (memoryWallId) params.push(`memoryWallId=${encodeURIComponent(memoryWallId)}`);
  if (experienceId) params.push(`experienceId=${encodeURIComponent(experienceId)}`);
  if (params.length === 0) return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}${params.join('&')}`;
}

export interface ApiQuotaDetails {
  code?: string;
  usedBytes?: number;
  quotaBytes?: number;
  requestedBytes?: number;
  availableBytes?: number;
}

export type ApiRequestError = Error & {
  status?: number;
  code?: string;
  quotaDetails?: ApiQuotaDetails;
};

function buildApiError(
  status: number,
  parsed: Record<string, unknown>,
  fallbackMessage: string
): ApiRequestError {
  const message =
    typeof parsed.error === 'string' && parsed.error.trim()
      ? parsed.error
      : fallbackMessage;
  const err = new Error(message) as ApiRequestError;
  err.status = status;
  if (typeof parsed.code === 'string') {
    err.code = parsed.code;
  }
  if (parsed.code === 'STORAGE_QUOTA_EXCEEDED' || status === 413) {
    err.quotaDetails = {
      code: typeof parsed.code === 'string' ? parsed.code : 'STORAGE_QUOTA_EXCEEDED',
      usedBytes: typeof parsed.usedBytes === 'number' ? parsed.usedBytes : undefined,
      quotaBytes: typeof parsed.quotaBytes === 'number' ? parsed.quotaBytes : undefined,
      requestedBytes: typeof parsed.requestedBytes === 'number' ? parsed.requestedBytes : undefined,
      availableBytes: typeof parsed.availableBytes === 'number' ? parsed.availableBytes : undefined,
    };
  }
  return err;
}

export function assertOnlineBeforeUpload(): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    let lang: SupportedLanguage = 'en';
    try {
      const saved = (localStorage.getItem('lm_ui_language_v1') || '').toLowerCase();
      if (saved === 'ro' || saved === 'es' || saved === 'fr' || saved === 'en') {
        lang = saved;
      }
    } catch {
      // ignore storage errors
    }
    throw buildApiError(
      0,
      { code: 'OFFLINE_UPLOAD_BLOCKED' },
      getPwaStrings(lang).offlineUploadError
    );
  }
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (adminTokenInMemory) {
    headers.set('Authorization', `Bearer ${adminTokenInMemory}`);
  }
  if (familyTokenInMemory) {
    headers.set('X-Family-Token', familyTokenInMemory);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as T & Record<string, unknown>;
  if (!res.ok) {
    throw buildApiError(res.status, data, `Request failed (${res.status})`);
  }
  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    if (url.startsWith('/api/admin/global-appearance')) {
      invalidateClientQueryPrefix('global-appearance', 'public');
    } else if (!url.startsWith('/api/privacy/consent')) {
      invalidateMutationCaches();
    }
  }
  return data;
}

function invalidateMutationCaches(): void {
  invalidateClientQueryPrefix('workspace:');
  invalidateClientQueryPrefix('calendars:');
  invalidateClientQueryPrefix('adminOverview:');
  invalidateClientQueryPrefix('storage:');
  invalidateClientQueryPrefix('entitlements:');
  invalidateClientQueryPrefix('templates:');
  invalidateClientQueryPrefix('recentlyOpened:');
}

// -----------------------------------------------------------------------------
// Private Calendar & Invitation Access APIs
// -----------------------------------------------------------------------------
export function fetchPublicCalendar(calendarId?: string): Promise<PublicCalendarResponse> {
  return apiFetch<PublicCalendarResponse>(withCalendarId('/api/public/calendar', calendarId));
}

export function fetchInvitationPreview(token: string): Promise<InvitationPreviewResponse> {
  return apiFetch<InvitationPreviewResponse>(`/api/invite/${encodeURIComponent(token)}`);
}

export async function acceptInvitationToken(
  token: string,
  displayName?: string
): Promise<{
  ok: boolean;
  token: string;
  resourceType?: ResourceType;
  calendarId: string | null;
  memoryWallId?: string | null;
  experienceId?: string | null;
  invitedName: string;
  invitedRole?: 'viewer' | 'editor';
}> {
  const res = await apiFetch<{
    ok: boolean;
    token: string;
    resourceType?: ResourceType;
    calendarId: string | null;
    memoryWallId?: string | null;
    experienceId?: string | null;
    invitedName: string;
    invitedRole?: 'viewer' | 'editor';
  }>(`/api/invite/${encodeURIComponent(token)}/accept`, {
    method: 'POST',
    body: JSON.stringify({ displayName: displayName ?? '' }),
  });
  setFamilyToken(res.token);
  return res;
}

export async function unlockWithFamilyPassword(
  password: string,
  calendarId?: string
): Promise<string> {
  const res = await apiFetch<{ token: string }>('/api/family/unlock', {
    method: 'POST',
    body: JSON.stringify({ password, calendarId }),
  });
  setFamilyToken(res.token);
  return res.token;
}

export async function verifyFamilyInvite(inviteToken: string): Promise<string> {
  const res = await apiFetch<{ token: string }>('/api/family/verify-invite', {
    method: 'POST',
    body: JSON.stringify({ inviteToken }),
  });
  setFamilyToken(res.token);
  return res.token;
}

// -----------------------------------------------------------------------------
// Personal Workspace, Multi-Calendar Lifecycle & Ownership Transfer
// -----------------------------------------------------------------------------
export function getLocalIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fetchWorkspaceOverview(localDate = getLocalIsoDate()): Promise<WorkspaceOverviewResponse> {
  return getScopedCachedQuery(
    `workspace:overview:${localDate}`,
    () => apiFetch(`/api/workspace?localDate=${encodeURIComponent(localDate)}`),
    { ttlMs: 10_000 }
  );
}

export function fetchCalendars(): Promise<{ calendars: CalendarSummary[] }> {
  return getScopedCachedQuery('calendars:list', () => apiFetch('/api/calendars'), {
    ttlMs: 10_000,
  });
}

export function createCalendar(payload: {
  calendar_title: string;
  baby_name?: string;
  description?: string;
  calendar_year?: number;
  start_date?: string;
  end_date?: string;
  timezone?: string;
  total_days?: number;
  hero_title?: string;
  hero_subtitle?: string;
  theme_id?: ThemeId;
}): Promise<{ calendar: CalendarSettings; theme: CalendarThemeConfig }> {
  return apiFetch('/api/calendars', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCalendarLifecycle(
  calendarId: string,
  payload: { calendar_title?: string; description?: string; is_archived?: boolean }
): Promise<{ calendar: CalendarSettings }> {
  return apiFetch(`/api/calendars/${encodeURIComponent(calendarId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteCalendar(calendarId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/calendars/${encodeURIComponent(calendarId)}`, {
    method: 'DELETE',
  });
}

export function transferCalendarOwnership(
  calendarId: string,
  targetIdentifier: string
): Promise<{ calendar: CalendarSettings }> {
  return apiFetch(`/api/calendars/${encodeURIComponent(calendarId)}/transfer-ownership`, {
    method: 'POST',
    body: JSON.stringify({ targetIdentifier }),
  });
}

export function duplicateCalendar(
  calendarId: string,
  newTitle?: string
): Promise<{ calendar: CalendarSettings; theme: CalendarThemeConfig }> {
  return apiFetch(`/api/calendars/${encodeURIComponent(calendarId)}/duplicate`, {
    method: 'POST',
    body: JSON.stringify({ title: newTitle }),
  });
}

// -----------------------------------------------------------------------------
// Standalone Multi-Tenant Memory Walls APIs
// -----------------------------------------------------------------------------
export function fetchMemoryWalls(): Promise<{
  owned: MemoryWallSummary[];
  shared: MemoryWallSummary[];
}> {
  return apiFetch('/api/memory-walls');
}

export function createMemoryWall(payload: {
  title: string;
  description?: string;
  theme_id?: ThemeId;
  layout_style?: MemoryWallLayout;
  access_mode?: AccessMode;
}): Promise<{ memoryWall: MemoryWallRecord }> {
  return apiFetch('/api/memory-walls', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchMemoryWallDetail(wallId: string): Promise<MemoryWallDetailResponse> {
  return apiFetch(`/api/memory-walls/${encodeURIComponent(wallId)}`);
}

export function updateMemoryWall(
  wallId: string,
  payload: Partial<MemoryWallRecord>
): Promise<{ memoryWall: MemoryWallRecord }> {
  return apiFetch(`/api/memory-walls/${encodeURIComponent(wallId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteMemoryWall(wallId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/memory-walls/${encodeURIComponent(wallId)}`, {
    method: 'DELETE',
  });
}

export function transferMemoryWallOwnership(
  wallId: string,
  targetIdentifier: string
): Promise<{ memoryWall: MemoryWallRecord }> {
  return apiFetch(`/api/memory-walls/${encodeURIComponent(wallId)}/transfer-ownership`, {
    method: 'POST',
    body: JSON.stringify({ targetIdentifier }),
  });
}

export function duplicateMemoryWall(
  wallId: string,
  newTitle?: string
): Promise<{ memoryWall: MemoryWallRecord }> {
  return apiFetch(`/api/memory-walls/${encodeURIComponent(wallId)}/duplicate`, {
    method: 'POST',
    body: JSON.stringify({ title: newTitle }),
  });
}

export function uploadMemoryWallEntry(
  wallId: string,
  file: File | null,
  metadata: {
    title?: string;
    caption?: string;
    description?: string;
    entry_date?: string | null;
    location?: string;
    categories?: string[];
    people_tags?: string[];
    audio_url?: string | null;
    video_url?: string | null;
    media_items?: MediaAttachmentItem[];
  },
  onProgress?: (percent: number) => void
): Promise<{ entry: MemoryWallEntryRecord }> {
  assertOnlineBeforeUpload();
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    if (file) formData.append('photo', file);
    if (metadata.title !== undefined) formData.append('title', metadata.title);
    if (metadata.caption !== undefined) formData.append('caption', metadata.caption);
    if (metadata.description !== undefined) formData.append('description', metadata.description);
    if (metadata.entry_date) formData.append('entry_date', metadata.entry_date);
    if (metadata.location !== undefined) formData.append('location', metadata.location);
    if (metadata.categories) formData.append('categories', JSON.stringify(metadata.categories));
    if (metadata.people_tags) formData.append('people_tags', JSON.stringify(metadata.people_tags));
    if (metadata.audio_url) formData.append('audio_url', metadata.audio_url);
    if (metadata.video_url) formData.append('video_url', metadata.video_url);
    if (metadata.media_items) formData.append('media_items', JSON.stringify(metadata.media_items));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/memory-walls/${encodeURIComponent(wallId)}/entries`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    if (adminTokenInMemory) {
      xhr.setRequestHeader('Authorization', `Bearer ${adminTokenInMemory}`);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          invalidateMutationCaches();
          onProgress?.(100);
          resolve(parsed);
        } else {
          reject(buildApiError(xhr.status, parsed, 'Failed to upload memory'));
        }
      } catch {
        reject(new Error('Unexpected server response during memory upload'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during memory upload'));
    xhr.send(formData);
  });
}

export function updateMemoryWallEntry(
  wallId: string,
  entryId: string,
  payload: {
    title?: string;
    caption?: string;
    description?: string;
    entry_date?: string | null;
    location?: string;
    categories?: string[];
    people_tags?: string[];
    audio_url?: string | null;
    video_url?: string | null;
    media_items?: MediaAttachmentItem[];
  }
): Promise<{ entry: MemoryWallEntryRecord }> {
  return apiFetch(
    `/api/memory-walls/${encodeURIComponent(wallId)}/entries/${encodeURIComponent(entryId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function reorderMemoryWallEntries(
  wallId: string,
  orderedEntryIds: string[]
): Promise<{ entries: MemoryWallEntryRecord[] }> {
  const res = await apiFetch<{ entries: MemoryWallEntryRecord[] }>(
    `/api/memory-walls/${encodeURIComponent(wallId)}/entries/reorder`,
    {
      method: 'PUT',
      body: JSON.stringify({ orderedEntryIds }),
    }
  );
  invalidateMutationCaches();
  return res;
}

export function approveMemoryWallEntry(
  wallId: string,
  entryId: string,
  decision: 'approved' | 'rejected'
): Promise<{ entry: MemoryWallEntryRecord }> {
  return apiFetch(
    `/api/memory-walls/${encodeURIComponent(wallId)}/entries/${encodeURIComponent(entryId)}/approve`,
    {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }
  );
}

export function deleteMemoryWallEntry(
  wallId: string,
  entryId: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/memory-walls/${encodeURIComponent(wallId)}/entries/${encodeURIComponent(entryId)}`,
    {
      method: 'DELETE',
    }
  );
}

export function uploadMemoryWallBackground(
  wallId: string,
  file: File,
  device: 'desktop' | 'mobile',
  onProgress?: (percent: number) => void
): Promise<{ memoryWall: MemoryWallRecord }> {
  assertOnlineBeforeUpload();
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('image', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/memory-walls/${encodeURIComponent(wallId)}/background?device=${device}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    if (adminTokenInMemory) {
      xhr.setRequestHeader('Authorization', `Bearer ${adminTokenInMemory}`);
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          invalidateMutationCaches();
          onProgress?.(100);
          resolve(parsed);
        } else {
          reject(buildApiError(xhr.status, parsed, 'Background upload failed'));
        }
      } catch {
        reject(new Error('Unexpected server response during background upload'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during background upload'));
    xhr.send(formData);
  });
}

export function deleteMemoryWallBackground(
  wallId: string,
  device: 'desktop' | 'mobile'
): Promise<{ memoryWall: MemoryWallRecord }> {
  return apiFetch(
    `/api/memory-walls/${encodeURIComponent(wallId)}/background?device=${device}`,
    { method: 'DELETE' }
  );
}

export function fetchMemoryWallMembers(
  wallId: string
): Promise<{ members: MemoryWallMemberRecord[] }> {
  return apiFetch(`/api/memory-walls/${encodeURIComponent(wallId)}/members`);
}

export function updateMemoryWallMemberPermissions(
  wallId: string,
  memberId: string,
  payload: {
    resource_role?: 'editor' | 'viewer';
    can_upload_photos?: boolean;
    can_customize_theme?: boolean;
  }
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/memory-walls/${encodeURIComponent(wallId)}/members/${encodeURIComponent(memberId)}/permissions`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function revokeMemoryWallMember(
  wallId: string,
  memberId: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/memory-walls/${encodeURIComponent(wallId)}/members/${encodeURIComponent(memberId)}/revoke`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

export function removeMemoryWallMember(
  wallId: string,
  memberId: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/memory-walls/${encodeURIComponent(wallId)}/members/${encodeURIComponent(memberId)}`,
    { method: 'DELETE' }
  );
}

// -----------------------------------------------------------------------------
// Authentication & Account APIs
// -----------------------------------------------------------------------------
export function fetchAuthStatus(): Promise<AuthStatusResponse> {
  return apiFetch<AuthStatusResponse>('/api/auth/status');
}

export async function setupInitialAdmin(
  email: string,
  password: string,
  fullName?: string
): Promise<{ token: string; user: UserProfile }> {
  const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ email, password, fullName }),
  });
  setAdminToken(res.token);
  return res;
}

export async function signUpFamilyAccount(payload: {
  fullName: string;
  email: string;
  password: string;
  acceptedTerms: boolean;
  inviteToken?: string;
  deferInviteAccept?: boolean;
}): Promise<{
  token: string | null;
  user: UserProfile;
  requiresEmailVerification: boolean;
  linkedToCalendar: boolean;
}> {
  const res = await apiFetch<{
    token: string | null;
    user: UserProfile;
    requiresEmailVerification: boolean;
    linkedToCalendar: boolean;
  }>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res.token) setAdminToken(res.token);
  return res;
}

export async function syncSupabaseSessionCookie(
  accessToken: string,
  rememberMe = true
): Promise<{ token: string; user: UserProfile }> {
  const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/session', {
    method: 'POST',
    body: JSON.stringify({ accessToken, rememberMe }),
  });
  setAdminToken(res.token);
  return res;
}

export async function loginAdmin(
  email: string,
  password: string,
  rememberMe = true
): Promise<{ token: string; user: UserProfile }> {
  const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, rememberMe }),
  });
  setAdminToken(res.token);
  return res;
}

export async function logoutAdmin(): Promise<void> {
  try {
    await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  } finally {
    adminTokenInMemory = null;
    familyTokenInMemory = null;
    setClientQueryCacheScope('anon');
    clearAllClientQueryCaches();
  }
}

export async function resetAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; token?: string }> {
  const res = await apiFetch<{ ok: boolean; token?: string }>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (res.token) {
    setAdminToken(res.token);
  }
  return res;
}

export function requestPasswordRecovery(email: string): Promise<{ ok: boolean; message: string }> {
  return apiFetch<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function submitPasswordRecovery(
  token: string,
  newPassword: string
): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/auth/recover-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  });
}

export function fetchAccountDetails(): Promise<{
  user: UserProfile;
  hasCalendarAccess: boolean;
  calendarTitle: string;
  sessionInfo: { cookieProtected: boolean; csrfProtected: boolean; timezone: string };
}> {
  return apiFetch('/api/account');
}

export async function updateAccountProfile(payload: {
  full_name?: string;
  email?: string;
}): Promise<{ user: UserProfile; token: string }> {
  const res = await apiFetch<{ user: UserProfile; token: string }>('/api/account', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  if (res.token) setAdminToken(res.token);
  return res;
}

// -----------------------------------------------------------------------------
// Admin Management APIs
// -----------------------------------------------------------------------------
export function fetchAdminOverview(calendarId?: string): Promise<{
  noCalendar?: boolean;
  stats: DashboardStats | null;
  settings: CalendarSettings | null;
  days: CalendarDayAdmin[];
  recentActivity: ActivityLogRecord[];
  theme?: CalendarThemeConfig | null;
  canCustomizeTheme?: boolean;
  serverToday: string;
}> {
  return getScopedCachedQuery(
    `adminOverview:${calendarId || 'default'}`,
    () => apiFetch(withCalendarId('/api/admin/overview', calendarId)),
    { ttlMs: 8_000 }
  );
}

export function updateAdminDay(
  dayNumber: number,
  payload: {
    photo_title?: string;
    message?: string;
    caption?: string;
    scheduled_date?: string;
    status?: DayStatus;
    content_blocks?: CalendarContentBlock[];
    media_items?: MediaAttachmentItem[];
    activity_prompt?: string;
    quiz_question?: string;
    quiz_options?: string[];
    quiz_answer?: string;
    surprise_note?: string;
    external_link?: string;
    audio_url?: string | null;
    video_url?: string | null;
  },
  calendarId?: string
): Promise<{ day: CalendarDayAdmin }> {
  return apiFetch(withCalendarId(`/api/admin/days/${dayNumber}`, calendarId), {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function reorderCalendarDays(
  orderedDayNumbers: number[],
  calendarId?: string
): Promise<{ days: CalendarDayAdmin[] }> {
  return apiFetch(withCalendarId('/api/admin/days/reorder', calendarId), {
    method: 'PUT',
    body: JSON.stringify({ orderedDayNumbers }),
  });
}

export function deleteAdminDayPhoto(
  dayNumber: number,
  calendarId?: string
): Promise<{ day: CalendarDayAdmin }> {
  return apiFetch(withCalendarId(`/api/admin/days/${dayNumber}/photo`, calendarId), {
    method: 'DELETE',
  });
}

export function resetAdminDay(
  dayNumber: number,
  calendarId?: string
): Promise<{ day: CalendarDayAdmin }> {
  return apiFetch(withCalendarId(`/api/admin/days/${dayNumber}`, calendarId), {
    method: 'DELETE',
  });
}

export function uploadAdminDayPhoto(
  dayNumber: number,
  file: File,
  metadata: {
    photo_title?: string;
    message?: string;
    caption?: string;
    status?: DayStatus;
    allowDuplicate?: boolean;
  },
  onProgress?: (percent: number) => void,
  calendarId?: string
): Promise<{ day: CalendarDayAdmin; duplicateOfDay: number | null }> {
  assertOnlineBeforeUpload();
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('photo', file);
    if (metadata.photo_title !== undefined) formData.append('photo_title', metadata.photo_title);
    if (metadata.message !== undefined) formData.append('message', metadata.message);
    if (metadata.caption !== undefined) formData.append('caption', metadata.caption);
    if (metadata.status !== undefined) formData.append('status', metadata.status);
    if (metadata.allowDuplicate) formData.append('allowDuplicate', 'true');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', withCalendarId(`/api/admin/days/${dayNumber}/photo`, calendarId));
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    if (adminTokenInMemory) {
      xhr.setRequestHeader('Authorization', `Bearer ${adminTokenInMemory}`);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          invalidateMutationCaches();
          onProgress?.(100);
          resolve(parsed);
        } else {
          reject(buildApiError(xhr.status, parsed, 'Upload failed'));
        }
      } catch {
        reject(new Error('Unexpected server response during upload'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during photo upload'));
    xhr.send(formData);
  });
}

export function updateAdminSettings(
  payload: {
    baby_name?: string;
    calendar_title?: string;
    calendar_year?: number;
    start_date?: string;
    end_date?: string;
    timezone?: string;
    total_days?: number;
    hero_title?: string;
    hero_subtitle?: string;
    countdown_visible?: boolean;
    music_enabled?: boolean;
    snow_enabled?: boolean;
    sound_effects_enabled?: boolean;
    confetti_enabled?: boolean;
    is_draft?: boolean;
    contribution_settings?: ContributionSettings;
    background_audio_url?: string | null;
    public_calendar_enabled?: boolean;
    access_mode?: AccessMode;
    new_family_password?: string;
  },
  calendarId?: string
): Promise<{ settings: CalendarSettings }> {
  return apiFetch(withCalendarId('/api/admin/settings', calendarId), {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function uploadCalendarBackgroundAudio(
  calendarId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ settings: CalendarSettings; asset: MediaAssetRecord }> {
  assertOnlineBeforeUpload();
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('audio', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/admin/calendars/${encodeURIComponent(calendarId)}/audio`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    if (adminTokenInMemory) {
      xhr.setRequestHeader('Authorization', `Bearer ${adminTokenInMemory}`);
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          invalidateMutationCaches();
          onProgress?.(100);
          resolve(parsed);
        } else {
          reject(buildApiError(xhr.status, parsed, 'Failed to upload calendar audio'));
        }
      } catch {
        reject(new Error('Unexpected server response during audio upload'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during audio upload'));
    xhr.send(formData);
  });
}

// -----------------------------------------------------------------------------
// Theme & Custom Background Builder APIs
// -----------------------------------------------------------------------------
export function fetchAdminTheme(
  calendarId?: string
): Promise<{ theme: CalendarThemeConfig; canCustomize: boolean }> {
  return apiFetch(withCalendarId('/api/admin/theme', calendarId));
}

export function updateAdminTheme(
  payload: Partial<CalendarThemeConfig>,
  calendarId?: string
): Promise<{ theme: CalendarThemeConfig }> {
  return apiFetch(withCalendarId('/api/admin/theme', calendarId), {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function resetAdminTheme(
  themeId?: ThemeId,
  calendarId?: string
): Promise<{ theme: CalendarThemeConfig }> {
  return apiFetch(withCalendarId('/api/admin/theme/reset', calendarId), {
    method: 'POST',
    body: JSON.stringify({ theme_id: themeId }),
  });
}

export function uploadThemeBackground(
  file: File,
  device: 'desktop' | 'mobile',
  calendarId?: string,
  onProgress?: (percent: number) => void
): Promise<{ theme: CalendarThemeConfig }> {
  assertOnlineBeforeUpload();
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('image', file);

    const url = withCalendarId(`/api/admin/theme/background?device=${device}`, calendarId);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    if (adminTokenInMemory) {
      xhr.setRequestHeader('Authorization', `Bearer ${adminTokenInMemory}`);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          invalidateMutationCaches();
          onProgress?.(100);
          resolve(parsed);
        } else {
          reject(buildApiError(xhr.status, parsed, 'Background upload failed'));
        }
      } catch {
        reject(new Error('Unexpected server response during background upload'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during background upload'));
    xhr.send(formData);
  });
}

export function deleteThemeBackground(
  device: 'desktop' | 'mobile',
  calendarId?: string
): Promise<{ theme: CalendarThemeConfig }> {
  return apiFetch(withCalendarId(`/api/admin/theme/background?device=${device}`, calendarId), {
    method: 'DELETE',
  });
}

// Family Invitations Management (Calendars, Memory Walls & Experiences)
export function fetchFamilyInvitations(
  calendarId?: string,
  memoryWallId?: string,
  experienceId?: string
): Promise<{ invitations: FamilyInvitationRecord[] }> {
  return apiFetch(withResourceQuery('/api/admin/invitations', calendarId, memoryWallId, experienceId));
}

export function createFamilyInvitation(
  payload: {
    invited_name?: string;
    invited_email?: string;
    expires_in_days?: number | null;
    max_uses?: number | null;
    resource_type?: ResourceType;
    invited_role?: 'viewer' | 'editor';
  },
  calendarId?: string,
  memoryWallId?: string,
  experienceId?: string
): Promise<{ invitation: FamilyInvitationRecord; rawToken: string }> {
  return apiFetch(withResourceQuery('/api/admin/invitations', calendarId, memoryWallId, experienceId), {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      ...(experienceId
        ? { experienceId, resource_type: 'experience' }
        : memoryWallId
        ? { memoryWallId, resource_type: 'memory_wall' }
        : {}),
    }),
  });
}

export function resendFamilyInvitation(
  id: string,
  calendarId?: string,
  memoryWallId?: string,
  experienceId?: string
): Promise<{ invitation: FamilyInvitationRecord; rawToken: string }> {
  return apiFetch(
    withResourceQuery(
      `/api/admin/invitations/${encodeURIComponent(id)}/resend`,
      calendarId,
      memoryWallId,
      experienceId
    ),
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

export function revokeFamilyInvitation(
  id: string,
  calendarId?: string,
  memoryWallId?: string,
  experienceId?: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    withResourceQuery(
      `/api/admin/invitations/${encodeURIComponent(id)}/revoke`,
      calendarId,
      memoryWallId,
      experienceId
    ),
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

// Family Members Management
export function fetchCalendarMembers(
  calendarId?: string
): Promise<{ members: CalendarMemberRecord[] }> {
  return apiFetch(withCalendarId('/api/admin/members', calendarId));
}

export function revokeCalendarMember(
  id: string,
  calendarId?: string
): Promise<{ ok: boolean }> {
  return apiFetch(withCalendarId(`/api/admin/members/${encodeURIComponent(id)}/revoke`, calendarId), {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function updateCalendarMemberRole(
  id: string,
  role: 'parent' | 'editor' | 'family_member',
  calendarId?: string
): Promise<{ ok: boolean }> {
  return apiFetch(withCalendarId(`/api/admin/members/${encodeURIComponent(id)}/role`, calendarId), {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export function updateCalendarMemberPermissions(
  id: string,
  payload: {
    role?: 'parent' | 'editor' | 'family_member';
    resource_role?: 'editor' | 'viewer';
    can_customize_theme?: boolean;
    can_edit_content?: boolean;
  },
  calendarId?: string
): Promise<{ ok: boolean }> {
  return apiFetch(withCalendarId(`/api/admin/members/${encodeURIComponent(id)}/permissions`, calendarId), {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function removeCalendarMember(
  id: string,
  calendarId?: string
): Promise<{ ok: boolean }> {
  return apiFetch(withCalendarId(`/api/admin/members/${encodeURIComponent(id)}`, calendarId), {
    method: 'DELETE',
  });
}

// -----------------------------------------------------------------------------
// Global Appearance & Brand Studio APIs
// -----------------------------------------------------------------------------
export function fetchGlobalAppearance(): Promise<{
  appearance: GlobalAppearanceConfig;
  hasPrevious: boolean;
}> {
  return getScopedCachedQuery(
    'global-appearance',
    () => apiFetch('/api/global-appearance'),
    { ttlMs: 60_000, scope: 'public' }
  );
}

export function fetchAdminGlobalAppearance(): Promise<{
  appearance: GlobalAppearanceConfig;
  history: GlobalAppearanceHistoryRecord[];
  hasPrevious: boolean;
}> {
  return apiFetch('/api/admin/global-appearance');
}

export function updateAdminGlobalAppearance(
  payload: Partial<GlobalAppearanceConfig>
): Promise<{
  appearance: GlobalAppearanceConfig;
  history: GlobalAppearanceHistoryRecord[];
  hasPrevious: boolean;
}> {
  return apiFetch('/api/admin/global-appearance', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function applyGlobalAppearanceTheme(themeId: GlobalThemeId): Promise<{
  appearance: GlobalAppearanceConfig;
  history: GlobalAppearanceHistoryRecord[];
  hasPrevious: boolean;
}> {
  return apiFetch('/api/admin/global-appearance/apply-theme', {
    method: 'POST',
    body: JSON.stringify({ theme_id: themeId }),
  });
}

export function restorePreviousGlobalAppearance(): Promise<{
  appearance: GlobalAppearanceConfig;
  history: GlobalAppearanceHistoryRecord[];
  hasPrevious: boolean;
}> {
  return apiFetch('/api/admin/global-appearance/restore-previous', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function resetGlobalAppearance(
  scope: 'theme' | 'all',
  themeId?: GlobalThemeId
): Promise<{
  appearance: GlobalAppearanceConfig;
  history: GlobalAppearanceHistoryRecord[];
  hasPrevious: boolean;
}> {
  return apiFetch('/api/admin/global-appearance/reset', {
    method: 'POST',
    body: JSON.stringify({ scope, theme_id: themeId }),
  });
}

// -----------------------------------------------------------------------------
// Strictly Independent Brand Banners & Logo Collection Studio APIs
// -----------------------------------------------------------------------------
export function fetchPublicBrandIdentity(): Promise<BrandIdentityPublicResponse> {
  return getScopedCachedQuery(
    'brand-identity',
    () => apiFetch('/api/brand-identity'),
    { ttlMs: 60_000, scope: 'public' }
  );
}

export function fetchAdminBrandBanner(): Promise<BrandBannerAdminResponse> {
  return apiFetch('/api/admin/brand/banner');
}

export async function publishAdminBrandBanner(
  payload: Partial<BrandBannerConfig>
): Promise<BrandBannerAdminResponse> {
  const res = await apiFetch<BrandBannerAdminResponse>('/api/admin/brand/banner/publish', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateClientQueryPrefix('brand-identity');
  return res;
}

export async function restorePreviousBrandBanner(): Promise<BrandBannerAdminResponse> {
  const res = await apiFetch<BrandBannerAdminResponse>('/api/admin/brand/banner/restore-previous', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  invalidateClientQueryPrefix('brand-identity');
  return res;
}

export async function resetAdminBrandBanner(
  bannerId?: BrandBannerId
): Promise<BrandBannerAdminResponse> {
  const res = await apiFetch<BrandBannerAdminResponse>('/api/admin/brand/banner/reset', {
    method: 'POST',
    body: JSON.stringify({ banner_id: bannerId }),
  });
  invalidateClientQueryPrefix('brand-identity');
  return res;
}

export function fetchAdminBrandLogo(): Promise<BrandLogoAdminResponse> {
  return apiFetch('/api/admin/brand/logo');
}

export async function publishAdminBrandLogo(
  payload: Partial<BrandLogoConfig>
): Promise<BrandLogoAdminResponse> {
  const res = await apiFetch<BrandLogoAdminResponse>('/api/admin/brand/logo/publish', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateClientQueryPrefix('brand-identity');
  return res;
}

export async function restorePreviousBrandLogo(): Promise<BrandLogoAdminResponse> {
  const res = await apiFetch<BrandLogoAdminResponse>('/api/admin/brand/logo/restore-previous', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  invalidateClientQueryPrefix('brand-identity');
  return res;
}

export async function resetAdminBrandLogo(
  logoId?: BrandLogoId
): Promise<BrandLogoAdminResponse> {
  const res = await apiFetch<BrandLogoAdminResponse>('/api/admin/brand/logo/reset', {
    method: 'POST',
    body: JSON.stringify({ logo_id: logoId }),
  });
  invalidateClientQueryPrefix('brand-identity');
  return res;
}

// -----------------------------------------------------------------------------
// Phase 1-6: Experiences (Baby's First Year, Milestones, Time Capsules, Custom)
// -----------------------------------------------------------------------------
export function fetchExperiences(): Promise<{
  owned: ExperienceSummary[];
  shared: ExperienceSummary[];
}> {
  return apiFetch('/api/experiences');
}

export function createExperience(payload: {
  experience_type: Exclude<ExperienceType, 'calendar' | 'memory_wall'>;
  title: string;
  subtitle?: string;
  description?: string;
  event_date?: string | null;
  timezone?: string;
  theme_id?: ThemeId;
  template_id?: string | null;
  access_mode?: AccessMode;
  capsule_open_at?: string | null;
  design_config?: Partial<CalendarThemeConfig>;
}): Promise<ExperienceDetailResponse> {
  return apiFetch('/api/experiences', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchExperienceDetail(id: string): Promise<ExperienceDetailResponse> {
  return apiFetch(`/api/experiences/${encodeURIComponent(id)}`);
}

export function updateExperience(
  id: string,
  payload: Partial<ExperienceRecord>
): Promise<{ experience: ExperienceRecord }> {
  return apiFetch(`/api/experiences/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteExperience(id: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/experiences/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function duplicateExperience(
  id: string,
  newTitle?: string
): Promise<ExperienceDetailResponse> {
  return apiFetch(`/api/experiences/${encodeURIComponent(id)}/duplicate`, {
    method: 'POST',
    body: JSON.stringify({ title: newTitle }),
  });
}

export function reorderExperienceChapters(
  id: string,
  chapterIds: string[]
): Promise<{ chapters: ExperienceChapterRecord[] }> {
  return apiFetch(`/api/experiences/${encodeURIComponent(id)}/chapters/reorder`, {
    method: 'PUT',
    body: JSON.stringify({ chapterIds }),
  });
}

export function updateExperienceChapter(
  experienceId: string,
  chapterId: string,
  payload: {
    title?: string;
    subtitle?: string;
    description?: string;
    milestone_date?: string | null;
    measurements?: BabyMeasurement;
    is_visible?: boolean;
  }
): Promise<{ chapter: ExperienceChapterRecord }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/chapters/${encodeURIComponent(chapterId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function createExperienceEntry(
  experienceId: string,
  payload: {
    chapter_id?: string | null;
    entry_type?: ExperienceEntryType;
    title: string;
    body?: string;
    caption?: string;
    entry_date?: string;
    location?: string;
    categories?: string[];
    people_tags?: string[];
    media_asset_id?: string | null;
    photo_url?: string | null;
    audio_url?: string | null;
    video_url?: string | null;
    media_items?: MediaAttachmentItem[];
  }
): Promise<{ entry: ExperienceEntryRecord }> {
  return apiFetch(`/api/experiences/${encodeURIComponent(experienceId)}/entries`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateExperienceEntry(
  experienceId: string,
  entryId: string,
  payload: Partial<ExperienceEntryRecord>
): Promise<{ entry: ExperienceEntryRecord }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/entries/${encodeURIComponent(entryId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function approveExperienceEntry(
  experienceId: string,
  entryId: string,
  decision: 'approved' | 'rejected'
): Promise<{ entry: ExperienceEntryRecord }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/entries/${encodeURIComponent(entryId)}/approve`,
    {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }
  );
}

export function deleteExperienceEntry(
  experienceId: string,
  entryId: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/entries/${encodeURIComponent(entryId)}`,
    {
      method: 'DELETE',
    }
  );
}

export function sealTimeCapsule(
  experienceId: string,
  capsuleOpenAt: string
): Promise<ExperienceDetailResponse> {
  return apiFetch(`/api/experiences/${encodeURIComponent(experienceId)}/capsule/seal`, {
    method: 'POST',
    body: JSON.stringify({ capsule_open_at: capsuleOpenAt }),
  });
}

export function openTimeCapsule(experienceId: string): Promise<ExperienceDetailResponse> {
  return apiFetch(`/api/experiences/${encodeURIComponent(experienceId)}/capsule/open`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function fetchExperienceMembers(
  experienceId: string
): Promise<{ members: ExperienceMemberRecord[] }> {
  return apiFetch(`/api/experiences/${encodeURIComponent(experienceId)}/members`);
}

export function updateExperienceMemberPermissions(
  experienceId: string,
  memberId: string,
  payload: {
    resource_role?: 'editor' | 'viewer';
    can_edit_content?: boolean;
    can_customize_theme?: boolean;
  }
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/members/${encodeURIComponent(memberId)}/permissions`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function revokeExperienceMember(
  experienceId: string,
  memberId: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/members/${encodeURIComponent(memberId)}/revoke`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

export function removeExperienceMember(
  experienceId: string,
  memberId: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/members/${encodeURIComponent(memberId)}`,
    {
      method: 'DELETE',
    }
  );
}

// -----------------------------------------------------------------------------
// Private Media Assets (Images, Voice Recordings, Video Uploads)
// -----------------------------------------------------------------------------
export async function uploadMediaAsset(
  file: File | Blob,
  params: {
    resourceType: ResourceType;
    resourceId: string;
    expectedKind: 'image' | 'audio' | 'video';
    title?: string;
    description?: string;
    durationSeconds?: number | null;
    filename?: string;
  },
  onProgress?: (percent: number) => void
): Promise<{ asset: MediaAssetRecord }> {
  assertOnlineBeforeUpload();
  const filename =
    params.filename ||
    (file instanceof File ? file.name : `recording-${Date.now()}.${params.expectedKind === 'audio' ? 'webm' : 'mp4'}`);

  // Use direct signed upload when Supabase direct presign is available for audio/video
  if (params.expectedKind === 'audio' || params.expectedKind === 'video') {
    try {
      const ext = (filename.split('.').pop() || (params.expectedKind === 'audio' ? 'webm' : 'mp4')).toLowerCase();
      const presign = await apiFetch<{
        directUpload: boolean;
        signedUrl?: string;
        storagePath?: string;
        reservationId?: string;
      }>('/api/media/presign-upload', {
        method: 'POST',
        body: JSON.stringify({
          resourceType: params.resourceType,
          resourceId: params.resourceId,
          mediaKind: params.expectedKind,
          extension: ext,
          sizeBytes: file.size,
        }),
      });

      if (presign.directUpload && presign.signedUrl && presign.storagePath) {
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', presign.signedUrl!);
          xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable && onProgress) {
              onProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 95)));
            }
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else reject(new Error('Direct storage upload failed'));
          };
          xhr.onerror = () => reject(new Error('Network error during direct upload'));
          xhr.send(file);
        });
        const completed = await apiFetch<{ asset: MediaAssetRecord }>('/api/media/complete-upload', {
          method: 'POST',
          body: JSON.stringify({
            storagePath: presign.storagePath,
            reservationId: presign.reservationId,
            resourceType: params.resourceType,
            resourceId: params.resourceId,
            mediaKind: params.expectedKind,
            mimeType: file.type || 'application/octet-stream',
            originalName: filename,
            sizeBytes: file.size,
            durationSeconds: params.durationSeconds ?? null,
            title: params.title || '',
            description: params.description || '',
          }),
        });
        onProgress?.(100);
        return completed;
      }
    } catch (err) {
      const apiErr = err as ApiRequestError;
      if (apiErr?.status === 413 || apiErr?.code === 'STORAGE_QUOTA_EXCEEDED') {
        throw apiErr;
      }
      // Fall back transparently to multipart backend upload
    }
  }

  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file, filename);
    formData.append('resourceType', params.resourceType);
    formData.append('resourceId', params.resourceId);
    formData.append('expectedKind', params.expectedKind);
    if (params.title) formData.append('title', params.title);
    if (params.description) formData.append('description', params.description);
    if (params.durationSeconds !== undefined && params.durationSeconds !== null) {
      formData.append('durationSeconds', String(params.durationSeconds));
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/media/upload');
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    if (adminTokenInMemory) {
      xhr.setRequestHeader('Authorization', `Bearer ${adminTokenInMemory}`);
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          invalidateMutationCaches();
          onProgress?.(100);
          resolve(parsed);
        } else {
          reject(buildApiError(xhr.status, parsed, 'Media upload failed'));
        }
      } catch {
        reject(new Error('Unexpected server response during media upload'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during media upload'));
    xhr.send(formData);
  });
}

export function fetchResourceMediaAssets(
  resourceType: ResourceType,
  resourceId: string
): Promise<{ assets: MediaAssetRecord[] }> {
  const qs = new URLSearchParams({ resourceType, resourceId });
  return apiFetch(`/api/media/assets?${qs.toString()}`);
}

export function updateMediaAsset(
  assetId: string,
  payload: { title?: string; description?: string }
): Promise<{ asset: MediaAssetRecord }> {
  return apiFetch(`/api/media/asset/${encodeURIComponent(assetId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteMediaAsset(assetId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/media/asset/${encodeURIComponent(assetId)}`, {
    method: 'DELETE',
  });
}

// -----------------------------------------------------------------------------
// Templates, Favorites, Permission-Gated Search & Recently Opened
// -----------------------------------------------------------------------------
export function fetchTemplates(): Promise<{ templates: PlatformTemplate[] }> {
  return getScopedCachedQuery('templates:list', () => apiFetch('/api/templates'), {
    ttlMs: 30_000,
  });
}

export function createCustomTemplate(payload: {
  name: string;
  category: TemplateCategory;
  description?: string;
  theme_id?: ThemeId;
  supported_types?: ExperienceType[];
  design_config?: Record<string, unknown>;
  preview_image?: string;
}): Promise<{ template: PlatformTemplate }> {
  return apiFetch('/api/templates', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchFavorites(): Promise<{ favorites: FavoriteRecord[] }> {
  return apiFetch('/api/favorites');
}

export function toggleFavorite(payload: {
  resource_type: ResourceType;
  resource_id: string;
  entry_id?: string | null;
  title_snapshot: string;
  subtitle_snapshot?: string;
  preview_url?: string | null;
}): Promise<{ favorited: boolean }> {
  return apiFetch('/api/favorites', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function searchMemories(params: {
  q?: string;
  resourceType?: ResourceType | 'all';
  category?: string;
  from?: string;
  to?: string;
  sort?: 'newest' | 'oldest' | 'title';
}): Promise<{ results: SearchResultItem[] }> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.resourceType) qs.set('resourceType', params.resourceType);
  if (params.category) qs.set('category', params.category);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.sort) qs.set('sort', params.sort);
  return apiFetch(`/api/search?${qs.toString()}`);
}

export function fetchRecentlyOpened(): Promise<{
  items: Array<{
    resource_type: ResourceType;
    resource_id: string;
    title: string;
    subtitle?: string;
    opened_at: string;
  }>;
}> {
  return getScopedCachedQuery('recentlyOpened:list', () => apiFetch('/api/recently-opened'), {
    ttlMs: 15_000,
  });
}

export function recordRecentlyOpened(payload: {
  resource_type: ResourceType;
  resource_id: string;
  title: string;
  subtitle?: string;
}): Promise<{ items: unknown[] }> {
  return apiFetch('/api/recently-opened', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// -----------------------------------------------------------------------------
// Collaboration: Comments, Reactions & Approval Queue
// -----------------------------------------------------------------------------
export function fetchCollaborationComments(
  resourceType: ResourceType,
  resourceId: string,
  entryId?: string | null
): Promise<{
  comments: ResourceCommentRecord[];
  reactions: ResourceReactionSummary[];
}> {
  const qs = new URLSearchParams({ resourceType, resourceId });
  if (entryId) qs.set('entryId', entryId);
  return apiFetch(`/api/collaboration/comments?${qs.toString()}`);
}

export function addCollaborationComment(payload: {
  resource_type: ResourceType;
  resource_id: string;
  entry_id?: string | null;
  body: string;
}): Promise<{ comment: ResourceCommentRecord }> {
  return apiFetch('/api/collaboration/comments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteCollaborationComment(commentId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/collaboration/comments/${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
  });
}

export function toggleCollaborationReaction(payload: {
  resource_type: ResourceType;
  resource_id: string;
  entry_id?: string | null;
  reaction_type: string;
}): Promise<{ reactions: ResourceReactionSummary[] }> {
  return apiFetch('/api/collaboration/reactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchPendingApprovals(): Promise<{
  items: Array<{
    resource_type: 'memory_wall' | 'experience';
    resource_id: string;
    resource_title: string;
    entry_id: string;
    title: string;
    author_name: string;
    created_at: string;
  }>;
}> {
  return apiFetch('/api/collaboration/approvals');
}

// -----------------------------------------------------------------------------
// Family Moments Calendar & Notifications
// -----------------------------------------------------------------------------
export function fetchFamilyEvents(): Promise<{ events: FamilyEventRecord[] }> {
  return apiFetch('/api/family-events');
}

export function createFamilyEvent(payload: {
  title: string;
  event_type?: FamilyEventRecord['event_type'];
  event_date: string;
  recurring_yearly?: boolean;
  notes?: string;
  shared_with_user_ids?: string[];
  linked_resource_type?: ResourceType | null;
  linked_resource_id?: string | null;
  reminder_enabled?: boolean;
}): Promise<{ event: FamilyEventRecord }> {
  return apiFetch('/api/family-events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateFamilyEvent(
  eventId: string,
  payload: Partial<FamilyEventRecord>
): Promise<{ event: FamilyEventRecord }> {
  return apiFetch(`/api/family-events/${encodeURIComponent(eventId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteFamilyEvent(eventId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/family-events/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
  });
}

export function fetchNotifications(): Promise<{
  notifications: NotificationRecord[];
  unreadCount: number;
  preferences: NotificationPreferences;
}> {
  return apiFetch('/api/notifications');
}

export function markNotificationsRead(ids?: string[]): Promise<{ ok: boolean }> {
  return apiFetch('/api/notifications/read', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

export function fetchNotificationPreferences(): Promise<{ preferences: NotificationPreferences }> {
  return apiFetch('/api/notifications/preferences');
}

export function updateNotificationPreferences(
  payload: Partial<NotificationPreferences>
): Promise<{ preferences: NotificationPreferences }> {
  return apiFetch('/api/notifications/preferences', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

// -----------------------------------------------------------------------------
// One Memory a Day APIs
// -----------------------------------------------------------------------------
export function fetchDailyMemoryStatus(localDate = getLocalIsoDate()): Promise<{ status: DailyMemoryStatus }> {
  return apiFetch(`/api/daily-memory/status?localDate=${encodeURIComponent(localDate)}`);
}

export async function dismissDailyMemory(localDate = getLocalIsoDate()): Promise<{ status: DailyMemoryStatus }> {
  const res = await apiFetch<{ status: DailyMemoryStatus }>('/api/daily-memory/dismiss', {
    method: 'POST',
    body: JSON.stringify({ localDate }),
  });
  invalidateClientQueryPrefix('workspace:overview');
  return res;
}

export async function completeDailyMemory(payload: {
  localDate?: string;
  resourceType?: ResourceType | null;
  resourceId?: string | null;
  entryId?: string | null;
}): Promise<{ status: DailyMemoryStatus }> {
  const localDate = payload.localDate || getLocalIsoDate();
  const res = await apiFetch<{ status: DailyMemoryStatus }>('/api/daily-memory/complete', {
    method: 'POST',
    body: JSON.stringify({ ...payload, localDate }),
  });
  invalidateClientQueryPrefix('workspace:overview');
  return res;
}

export function fetchFamilyRecap(
  localDate = getLocalIsoDate(),
  days: 7 | 30 = 7
): Promise<{ recap: FamilyRecapResponse }> {
  return apiFetch(
    `/api/family-recap?localDate=${encodeURIComponent(localDate)}&days=${encodeURIComponent(String(days))}`
  );
}

export function sendFamilyRecapEmail(
  localDate = getLocalIsoDate(),
  days: 7 | 30 = 7
): Promise<{ recap: FamilyRecapResponse; delivery: ReminderDeliveryResult }> {
  return apiFetch('/api/family-recap/send-email', {
    method: 'POST',
    body: JSON.stringify({ localDate, days }),
  });
}

export function checkDailyMemoryReminder(
  localDate = getLocalIsoDate()
): Promise<{ delivery: ReminderDeliveryResult }> {
  return apiFetch('/api/daily-memory/reminders/check', {
    method: 'POST',
    body: JSON.stringify({ localDate }),
  });
}

export function sendTestDailyReminder(
  localDate = getLocalIsoDate()
): Promise<{ delivery: ReminderDeliveryResult }> {
  return apiFetch('/api/daily-memory/reminders/send-test', {
    method: 'POST',
    body: JSON.stringify({ localDate }),
  });
}

// -----------------------------------------------------------------------------
// AI Studio, PDF Memory Book Export, QR Code, Entitlements & Referrals
// -----------------------------------------------------------------------------
export function fetchAiStatus(): Promise<{ aiAvailable: boolean }> {
  return apiFetch('/api/ai/status');
}

export function requestAiAssist(payload: {
  task: 'caption' | 'story' | 'album_titles' | 'book_chapter' | 'smart_organize';
  notes?: string;
  title?: string;
  contextType?: string;
  items?: Array<{ id: string; title: string; description: string; date: string }>;
}): Promise<{
  aiAvailable: boolean;
  suggestions: string[];
  structured?: Record<string, unknown>;
  message?: string;
}> {
  return apiFetch('/api/ai/assist', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchPdfBookDraft(
  resourceType: ResourceType,
  resourceId: string,
  fetchOptions?: { signal?: AbortSignal }
): Promise<PdfBookStudioDraftResponse> {
  const qs = new URLSearchParams({
    resourceType,
    resourceId,
  });
  return apiFetch(`/api/exports/pdf/draft?${qs.toString()}`, {
    signal: fetchOptions?.signal,
  });
}

export async function savePdfBookDraft(payload: {
  resourceType: ResourceType;
  resourceId: string;
  templateId: string;
  coverTitle: string;
  coverSubtitle: string;
  dedicationText: string;
  coverPhotoKey: string | null;
  coverCrop: PdfCoverCropConfig;
  pageSize: 'a4' | 'letter' | 'square';
  orientation: 'portrait' | 'landscape';
  fontChoice: string;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  photoLayout: 'single' | 'editorial' | 'grid';
  includeCaptions: boolean;
  includeDates: boolean;
  includePageNumbers: boolean;
  orderMode: 'chronological' | 'reverse';
  includeGuestContributions: boolean;
  selectedGuestContributionIds: string[];
  pageOverrides: PdfBookPageOverride[];
}): Promise<{ draft: PdfBookDraftRecord }> {
  return apiFetch('/api/exports/pdf/draft', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function exportMemoryBookPdf(
  options: PdfBookExportOptions & { includeDates?: boolean },
  fetchOptions?: { signal?: AbortSignal }
): Promise<Blob> {
  const headers = new Headers({
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  });
  if (adminTokenInMemory) {
    headers.set('Authorization', `Bearer ${adminTokenInMemory}`);
  }
  if (familyTokenInMemory) {
    headers.set('X-Family-Token', familyTokenInMemory);
  }
  const res = await fetch('/api/exports/pdf', {
    method: 'POST',
    headers,
    credentials: 'include',
    signal: fetchOptions?.signal,
    body: JSON.stringify(options),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to export PDF memory book.');
  }
  return res.blob();
}

export function fetchQrCodeDataUrl(shareUrl: string): Promise<{ dataUrl: string }> {
  return apiFetch(`/api/qr-code?url=${encodeURIComponent(shareUrl)}`);
}

export function fetchEntitlements(): Promise<{ entitlements: EntitlementSnapshot }> {
  return getScopedCachedQuery('entitlements:me', () => apiFetch('/api/entitlements'), {
    ttlMs: 30_000,
  });
}

export function fetchReferrals(): Promise<{ referral_code: string; total_claims: number }> {
  return apiFetch('/api/referrals');
}

export function claimReferralCode(code: string): Promise<{ ok: boolean }> {
  return apiFetch('/api/referrals/claim', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

// -----------------------------------------------------------------------------
// Wedding QR Photo Sharing, Print Card Designer & Guestbook Moderation
// -----------------------------------------------------------------------------
export function fetchWeddingShareSettings(
  experienceId: string
): Promise<{ settings: WeddingGuestShareSettings }> {
  return apiFetch(`/api/experiences/${encodeURIComponent(experienceId)}/wedding-share`);
}

export function updateWeddingShareSettings(
  experienceId: string,
  payload: Partial<{
    enabled: boolean;
    closes_at: string | null;
    max_file_size_mb: number;
    allowed_formats: WeddingAllowedImageFormat[];
    allow_messages: boolean;
    allow_anonymous: boolean;
    require_approval: boolean;
    show_couple_names: boolean;
    show_wedding_date: boolean;
    show_cover_photo: boolean;
    couple_names_display: string;
    welcome_message: string;
    qr_template: WeddingShareTemplateId;
    qr_paper_format: WeddingQrPaperFormat;
    remove_cover_photo: boolean;
  }>
): Promise<{ settings: WeddingGuestShareSettings }> {
  return apiFetch(`/api/experiences/${encodeURIComponent(experienceId)}/wedding-share`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function generateWeddingShareToken(
  experienceId: string
): Promise<{ settings: WeddingGuestShareSettings; rawToken: string }> {
  return apiFetch(`/api/experiences/${encodeURIComponent(experienceId)}/wedding-share/token`, {
    method: 'POST',
  });
}

export function revokeWeddingShareToken(
  experienceId: string
): Promise<{ settings: WeddingGuestShareSettings }> {
  return apiFetch(`/api/experiences/${encodeURIComponent(experienceId)}/wedding-share/token`, {
    method: 'DELETE',
  });
}

export async function uploadWeddingShareCover(
  experienceId: string,
  file: File
): Promise<{ settings: WeddingGuestShareSettings }> {
  assertOnlineBeforeUpload();
  const formData = new FormData();
  formData.append('file', file, file.name || 'wedding-cover.jpg');
  const headers = new Headers({
    'X-Requested-With': 'XMLHttpRequest',
  });
  if (adminTokenInMemory) {
    headers.set('Authorization', `Bearer ${adminTokenInMemory}`);
  }
  const res = await fetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/wedding-share/cover`,
    {
      method: 'POST',
      headers,
      credentials: 'include',
      body: formData,
    }
  );
  const data = (await res.json().catch(() => ({}))) as {
    settings?: WeddingGuestShareSettings;
    error?: string;
    code?: string;
  } & Record<string, unknown>;
  if (!res.ok || !data.settings) {
    throw buildApiError(res.status, data, 'Failed to upload cover photograph.');
  }
  return { settings: data.settings };
}

export async function downloadWeddingQrCard(
  experienceId: string,
  params: {
    template: WeddingShareTemplateId;
    format: WeddingQrPaperFormat;
    output: 'qr-png' | 'card-png' | 'card-pdf';
  }
): Promise<Blob> {
  const qs = new URLSearchParams({
    template: params.template,
    format: params.format,
    output: params.output,
    origin: window.location.origin,
  });
  const headers = new Headers({
    'X-Requested-With': 'XMLHttpRequest',
  });
  if (adminTokenInMemory) {
    headers.set('Authorization', `Bearer ${adminTokenInMemory}`);
  }
  const res = await fetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/wedding-share/qr-card?${qs.toString()}`,
    {
      method: 'GET',
      headers,
      credentials: 'include',
    }
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to generate QR download.');
  }
  return res.blob();
}

export function fetchWeddingGuestContributions(
  experienceId: string,
  params: {
    status?: 'all' | 'approved' | 'pending' | 'rejected' | 'hidden' | 'featured';
    search?: string;
    sort?: 'newest' | 'oldest';
  } = {}
): Promise<{
  contributions: WeddingGuestContributionRecord[];
  stats: WeddingGuestModerationStats;
  canModerate: boolean;
}> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.search) qs.set('search', params.search);
  if (params.sort) qs.set('sort', params.sort);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/wedding-guest/contributions${suffix}`
  );
}

export function moderateWeddingGuestContribution(
  experienceId: string,
  contribId: string,
  payload: {
    action?: 'approve' | 'reject' | 'hide' | 'unhide' | 'feature' | 'unfeature' | 'edit';
    guest_name?: string;
    message?: string;
    moderation_note?: string;
  }
): Promise<{ contribution: WeddingGuestContributionRecord }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/wedding-guest/contributions/${encodeURIComponent(contribId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function bulkApproveWeddingGuestContributions(
  experienceId: string,
  contributionIds?: string[]
): Promise<{ approvedCount: number }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/wedding-guest/contributions/bulk-approve`,
    {
      method: 'POST',
      body: JSON.stringify({ contributionIds }),
    }
  );
}

export function deleteWeddingGuestContribution(
  experienceId: string,
  contribId: string
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/experiences/${encodeURIComponent(experienceId)}/wedding-guest/contributions/${encodeURIComponent(contribId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function fetchPublicWeddingShare(
  token: string
): Promise<{ info: WeddingGuestSharePublicInfo }> {
  const res = await fetch(`/api/public/wedding-share/${encodeURIComponent(token)}`, {
    method: 'GET',
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as {
    info?: WeddingGuestSharePublicInfo;
    error?: string;
  };
  if (data.info) {
    return { info: data.info };
  }
  throw new Error(data.error || 'Unable to load wedding sharing page.');
}

export function submitPublicWeddingGuestContribution(
  token: string,
  formData: FormData,
  onProgress?: (percent: number) => void
): Promise<{
  ok: boolean;
  contributionId: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  uploadedPhotoCount: number;
  message: string;
}> {
  assertOnlineBeforeUpload();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/public/wedding-share/${encodeURIComponent(token)}/contributions`);
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(98, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve(parsed);
        } else {
          reject(
            buildApiError(
              xhr.status,
              parsed,
              'Upload failed. Please check your photos and try again.'
            )
          );
        }
      } catch {
        reject(new Error('Unexpected server response during upload.'));
      }
    };
    xhr.onerror = () => reject(new Error('Network connection error during upload.'));
    xhr.send(formData);
  });
}

// -----------------------------------------------------------------------------
// Storage Usage Counter & Admin Quota Governance APIs
// -----------------------------------------------------------------------------
export function fetchUserStorageUsage(): Promise<{ usage: StorageUsageSnapshot }> {
  return getScopedCachedQuery('storage:usage', () => apiFetch('/api/storage/usage'), {
    ttlMs: 15_000,
  });
}

export function fetchUserStorageBreakdown(): Promise<{ breakdown: StorageUsageBreakdown }> {
  return apiFetch('/api/storage/usage/breakdown');
}

export function fetchAdminStorageOverview(): Promise<{ overview: AdminStorageOverview }> {
  return apiFetch('/api/admin/storage/overview');
}

export function fetchAdminStorageUsers(params?: {
  filter?: 'all' | 'near_quota' | 'over_quota' | 'active';
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ users: AdminStorageUserRow[]; total: number }> {
  const qs = new URLSearchParams();
  if (params?.filter) qs.set('filter', params.filter);
  if (params?.search) qs.set('search', params.search);
  if (params?.limit !== undefined) qs.set('limit', String(params.limit));
  if (params?.offset !== undefined) qs.set('offset', String(params.offset));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch(`/api/admin/storage/users${suffix}`);
}

export function triggerAdminStorageReconcile(params?: {
  dryRun?: boolean;
  verifyStorage?: boolean;
  backfillFromInventory?: boolean;
}): Promise<{ report: StorageReconciliationReport }> {
  return apiFetch('/api/admin/storage/reconcile', {
    method: 'POST',
    body: JSON.stringify({
      dryRun: params?.dryRun ?? true,
      verifyStorage: params?.verifyStorage ?? true,
      backfillFromInventory: params?.backfillFromInventory ?? true,
    }),
  });
}

// -----------------------------------------------------------------------------
// Social Sharing System APIs
// -----------------------------------------------------------------------------
export function fetchResourceShares(
  resourceType: ResourceType,
  resourceId: string
): Promise<{ shares: SocialShareManagementDto[] }> {
  const qs = new URLSearchParams({ resourceType, resourceId });
  return apiFetch(`/api/shares?${qs.toString()}`);
}

export function createResourceShare(input: {
  resource_type: ResourceType;
  resource_id: string;
  visibility?: SocialShareVisibility;
  password?: string | null;
  expires_at?: string | null;
  custom_message?: string;
  preferred_locale?: 'en' | 'ro' | 'es' | 'fr' | null;
  show_creator_name?: boolean;
  show_cover_photo?: boolean;
  include_comments?: boolean;
  allow_media_download?: boolean;
  allowed_platforms?: string[];
}): Promise<{ share: SocialShareManagementDto; rawToken: string }> {
  return apiFetch('/api/shares', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateResourceShare(
  shareId: string,
  updates: {
    visibility?: SocialShareVisibility;
    password?: string | null;
    clear_password?: boolean;
    expires_at?: string | null;
    custom_message?: string;
    preferred_locale?: 'en' | 'ro' | 'es' | 'fr' | null;
    show_creator_name?: boolean;
    show_cover_photo?: boolean;
    include_comments?: boolean;
    allow_media_download?: boolean;
    allowed_platforms?: string[];
  }
): Promise<{ share: SocialShareManagementDto }> {
  return apiFetch(`/api/shares/${encodeURIComponent(shareId)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export function fetchShareCrawlerPreview(
  shareId: string,
  lang?: 'en' | 'ro' | 'es' | 'fr' | null
): Promise<{ share: SocialShareManagementDto; preview: SocialSharePreviewMetadata }> {
  const suffix = lang ? `?lang=${encodeURIComponent(lang)}` : '';
  return apiFetch(`/api/shares/${encodeURIComponent(shareId)}/preview${suffix}`);
}

export function refreshShareCrawlerPreview(
  shareId: string,
  lang?: 'en' | 'ro' | 'es' | 'fr' | null
): Promise<{ share: SocialShareManagementDto; preview: SocialSharePreviewMetadata }> {
  const suffix = lang ? `?lang=${encodeURIComponent(lang)}` : '';
  return apiFetch(`/api/shares/${encodeURIComponent(shareId)}/refresh-preview${suffix}`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function revokeResourceShare(shareId: string): Promise<{ share: SocialShareManagementDto }> {
  return apiFetch(`/api/shares/${encodeURIComponent(shareId)}/revoke`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function fetchPublicSocialShare(
  token: string,
  options?: { unlockToken?: string | null; skipCount?: boolean }
): Promise<{ httpStatus: number; data: PublicSocialShareResponse }> {
  const headers = new Headers();
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (adminTokenInMemory) {
    headers.set('Authorization', `Bearer ${adminTokenInMemory}`);
  }
  if (familyTokenInMemory) {
    headers.set('X-Family-Token', familyTokenInMemory);
  }
  if (options?.unlockToken) {
    headers.set('X-Share-Unlock', options.unlockToken);
  }
  const suffix = options?.skipCount ? '?skipCount=1' : '';
  const res = await fetch(`/api/public/share/${encodeURIComponent(token)}${suffix}`, {
    method: 'GET',
    headers,
    credentials: 'include',
  });
  const data = (await res.json().catch(() => ({
    status: res.status === 404 ? 'not_found' : 'revoked',
    error: 'Unable to load shared keepsake.',
  }))) as PublicSocialShareResponse;
  return { httpStatus: res.status, data };
}

export async function verifyPublicSharePassword(
  token: string,
  password: string
): Promise<{ ok: boolean; unlockToken?: string; reason?: string; error?: string }> {
  const res = await fetch(
    `/api/public/share/${encodeURIComponent(token)}/verify-password`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      credentials: 'include',
      body: JSON.stringify({ password }),
    }
  );
  const parsed = (await res.json().catch(() => ({ ok: false }))) as {
    ok?: boolean;
    unlockToken?: string;
    reason?: string;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && parsed.ok),
    unlockToken: parsed.unlockToken,
    reason: parsed.reason,
    error: parsed.error,
  };
}





