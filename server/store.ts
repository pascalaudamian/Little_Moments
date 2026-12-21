import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AccessMode,
  ActivityLogRecord,
  BrandBannerConfig,
  BrandBannerHistoryRecord,
  BrandLogoConfig,
  BrandLogoHistoryRecord,
  CalendarContentBlock,
  CalendarDayAdmin,
  CalendarMemberRecord,
  CalendarSettings,
  CalendarSummary,
  CalendarThemeConfig,
  ContributionSettings,
  DashboardStats,
  DayStatus,
  FamilyInvitationRecord,
  GlobalAppearanceConfig,
  GlobalAppearanceHistoryRecord,
  GlobalColorTokens,
  GlobalThemeId,
  InvitationPreviewResponse,
  InvitationStatus,
  ImageVariantTier,
  MediaAttachmentItem,
  MemoryWallDetailResponse,
  MemoryWallEntryRecord,
  MemoryWallLayout,
  MemoryWallMemberRecord,
  MemoryWallRecord,
  MemoryWallSummary,
  ResourceRole,
  ResourceType,
  ScrapbookSettings,
  SignedImageVariantsMap,
  StoredImageVariantsMap,
  ThemeId,
  UserProfile,
  UserRole,
  WorkspaceOverviewResponse,
} from '../src/types/calendar.ts';
import {
  buildDefaultThemeConfig,
  getThemePreset,
  mergeThemeConfig,
} from '../src/lib/themes.ts';
import {
  DEFAULT_GLOBAL_THEME_ID,
  VALID_GLOBAL_THEME_IDS,
  buildDefaultGlobalAppearance,
  getGlobalThemeDefinition,
  isValidHexColor,
  mergeGlobalAppearance,
} from '../src/lib/globalThemes.ts';
import {
  SUPPORTED_IMAGE_MIME_TYPES,
  decodeImageToSharpMaster,
  getContentTypeFromPath,
  processUploadedImage,
} from './images.ts';
import { publicResponseCache } from './cache.ts';
import {
  hashSecret,
  sha256Hex,
  signBackgroundMediaUrl,
  signMediaAssetUrl,
  signMediaUrl,
  signMediaVariantUrl,
  signMemoryWallBgMediaUrl,
  signMemoryWallEntryMediaUrl,
  signMemoryWallVariantUrl,
  verifySecret,
  type BackgroundMediaVariant,
  type TokenPayload,
} from './security.ts';
import { computeScheduledDate, isDateUnlocked, normalizeTimezone } from './timezone.ts';
import {
  cleanEnv,
  isSupabaseApiConfigured,
  resolveActivePostgresConnectionString,
  resolvePersistentDataDir,
  resolveRuntimeStorageMode,
  resolveSupabaseAnonKey,
  resolveSupabaseServiceKey,
  resolveSupabaseUrl,
} from './env.ts';
import { createRailwayPgClient } from './pgBackend.ts';
import {
  commitStorageReservation,
  releaseStorageReservation,
  removeStoragePathsWithQuotaAccount,
  reserveStorageQuota,
  resolveResourceOwnerUserId,
  transferResourceStorageOwner,
  type StorageLedgerObjectInput,
} from './storageQuota.ts';

interface InternalUserRecord extends UserProfile {
  password_hash: string;
  created_at: string;
}

interface InternalCalendarRecord extends CalendarSettings {
  owner_id?: string | null;
  owner_user_id?: string | null;
  description?: string;
  background_audio_path?: string | null;
  is_archived?: boolean;
  family_password_hash: string | null;
  created_at: string;
}

interface InternalThemeRecord extends Omit<
  CalendarThemeConfig,
  | 'background_image_url'
  | 'background_fallback_url'
  | 'background_mobile_variant_url'
  | 'mobile_background_image_url'
  | 'mobile_background_fallback_url'
  | 'has_desktop_image'
  | 'has_mobile_image'
> {
  background_image_path: string | null;
  background_image_fallback_path: string | null;
  background_image_mobile_variant_path: string | null;
  mobile_background_image_path: string | null;
  mobile_background_image_fallback_path: string | null;
  updated_at: string;
}

interface InternalMemoryWallRecord extends Omit<
  MemoryWallRecord,
  | 'background_image_url'
  | 'background_fallback_url'
  | 'background_mobile_variant_url'
  | 'mobile_background_image_url'
  | 'mobile_background_fallback_url'
  | 'has_desktop_image'
  | 'has_mobile_image'
> {
  background_image_path: string | null;
  background_image_fallback_path: string | null;
  background_image_mobile_variant_path: string | null;
  mobile_background_image_path: string | null;
  mobile_background_image_fallback_path: string | null;
  owner_id?: string | null;
}

interface InternalInvitationRecord extends FamilyInvitationRecord {
  resource_type?: ResourceType;
  calendar_id?: string | null;
  memory_wall_id?: string | null;
  experience_id?: string | null;
  invited_role?: 'viewer' | 'editor';
  token_hash: string;
  created_by: string | null;
}

export interface LocalDatabase {
  admin: InternalUserRecord | null;
  users?: InternalUserRecord[];
  calendar: InternalCalendarRecord;
  calendars?: InternalCalendarRecord[];
  calendarSettings?: Record<string, InternalThemeRecord>;
  days: CalendarDayAdmin[];
  invites: Array<{
    id: string;
    calendar_id: string;
    label: string;
    token_hash: string;
    token_prefix: string;
    revoked: boolean;
    created_at: string;
    last_used_at: string | null;
  }>;
  familyInvitations?: InternalInvitationRecord[];
  members?: CalendarMemberRecord[];
  memoryWalls?: InternalMemoryWallRecord[];
  memoryWallEntries?: MemoryWallEntryRecord[];
  memoryWallMembers?: MemoryWallMemberRecord[];
  activityLogs?: ActivityLogRecord[];
  globalAppearance?: GlobalAppearanceConfig;
  globalAppearanceHistory?: GlobalAppearanceHistoryRecord[];
  brandBanner?: BrandBannerConfig;
  brandBannerHistory?: BrandBannerHistoryRecord[];
  brandLogo?: BrandLogoConfig;
  brandLogoHistory?: BrandLogoHistoryRecord[];
  experiences?: Array<Record<string, unknown>>;
  experienceChapters?: Array<Record<string, unknown>>;
  experienceEntries?: Array<Record<string, unknown>>;
  experienceMembers?: Array<Record<string, unknown>>;
  mediaAssets?: Array<Record<string, unknown>>;
  favorites?: Array<Record<string, unknown>>;
  comments?: Array<Record<string, unknown>>;
  reactions?: Array<Record<string, unknown>>;
  familyEvents?: Array<Record<string, unknown>>;
  weddingShareSettings?: Array<Record<string, unknown>>;
  weddingGuestContributions?: Array<Record<string, unknown>>;
  weddingGuestPhotos?: Array<Record<string, unknown>>;
  notifications?: Array<Record<string, unknown>>;
  notificationPreferences?: Record<string, Record<string, unknown>>;
  customTemplates?: Array<Record<string, unknown>>;
  entitlements?: Record<string, Record<string, unknown>>;
  referrals?: Array<Record<string, unknown>>;
  dailyMemoryCheckins?: Array<Record<string, unknown>>;
  recentlyOpened?: Record<string, Array<{
    resource_type: ResourceType;
    resource_id: string;
    title: string;
    subtitle?: string;
    opened_at: string;
  }>>;
  passwordResetTokens?: Array<{
    id: string;
    user_id: string;
    email: string;
    token_hash: string;
    expires_at: string;
    used_at: string | null;
    created_at: string;
  }>;
  userSessionControls?: Record<string, number>;
  revokedTokens?: Record<string, number>;
  userStorageUsage?: Record<string, Record<string, unknown>>;
  mediaStorageObjects?: Array<Record<string, unknown>>;
  storageUploadReservations?: Array<Record<string, unknown>>;
  storageReconciliationRuns?: Array<Record<string, unknown>>;
  socialShares?: Array<Record<string, unknown>>;
  pdfBookDrafts?: Array<Record<string, unknown>>;
}

const MAX_PASSWORD_LENGTH = 512;
const DUMMY_SCRYPT_HASH = hashSecret('little-moments-timing-guard');
const memoryUserMinIatMs = new Map<string, number>();
const memoryRevokedJtis = new Map<string, number>();

function pruneMemoryRevokedJtis(): void {
  if (memoryRevokedJtis.size <= 5000) return;
  const now = Date.now();
  for (const [jti, expMs] of memoryRevokedJtis.entries()) {
    if (expMs <= now) memoryRevokedJtis.delete(jti);
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuidString(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

function isInvalidUuidError(err: { message?: string; code?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return err.code === '22P02' || msg.includes('invalid input syntax for type uuid');
}

const DATA_DIR = resolvePersistentDataDir();
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function ensureLocalDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = resolveSupabaseUrl();
  const serviceKey = resolveSupabaseServiceKey();
  if (url && serviceKey) {
    try {
      return createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    } catch {
      return null;
    }
  }
  if (resolveActivePostgresConnectionString()) {
    return createRailwayPgClient() as unknown as SupabaseClient | null;
  }
  return null;
}

export async function ensurePrivateStorageBucket(sb: SupabaseClient, bucket: string): Promise<void> {
  const allowedMimeTypes = [
    ...SUPPORTED_IMAGE_MIME_TYPES,
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/webm',
    'audio/ogg',
    'audio/mp4',
    'audio/x-m4a',
    'audio/aac',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/ogg',
  ];
  const bucketOptions = {
    public: false,
    fileSizeLimit: 52428800, // 50 MB
    allowedMimeTypes,
  };
  const { data } = await sb.storage.getBucket(bucket);
  if (!data) {
    await sb.storage.createBucket(bucket, bucketOptions);
  } else {
    const existingMimes = new Set(Array.isArray(data.allowed_mime_types) ? data.allowed_mime_types : []);
    const missingMime = allowedMimeTypes.some((m) => !existingMimes.has(m));
    if ((data.file_size_limit || 0) < 52428800 || missingMime || data.public !== false) {
      await sb.storage.updateBucket(bucket, bucketOptions).catch(() => {});
    }
  }
}

export function isSupabaseBackendConfigured(): boolean {
  return getSupabaseAdminClient() !== null;
}

export function getStorageBucketName(): string {
  return cleanEnv(process.env.SUPABASE_STORAGE_BUCKET) || 'advent-photos';
}

function normalizeUserRole(rawRole: string | null | undefined): UserRole {
  if (
    rawRole === 'admin' ||
    rawRole === 'parent' ||
    rawRole === 'editor' ||
    rawRole === 'family_member'
  ) {
    return rawRole;
  }
  return 'family_member';
}

export function isMissingColumnError(err: { message?: string; code?: string } | null | undefined, col: string): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return err.code === '42703' || err.code === 'PGRST204' || msg.includes(col.toLowerCase());
}

function isMissingRelationError(err: { message?: string; code?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

async function fetchProfileRowById(
  sb: SupabaseClient,
  userId: string,
  fallbackFullName = ''
): Promise<UserProfile | null> {
  const res1 = await sb
    .from('profiles')
    .select('id, full_name, email, role, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (!res1.error) {
    if (!res1.data) return null;
    return {
      id: res1.data.id,
      full_name: res1.data.full_name || fallbackFullName || '',
      email: res1.data.email,
      role: normalizeUserRole(res1.data.role),
      created_at: res1.data.created_at,
    };
  }

  if (isMissingColumnError(res1.error, 'full_name')) {
    const res2 = await sb
      .from('profiles')
      .select('id, email, role, created_at')
      .eq('id', userId)
      .maybeSingle();
    if (res2.error) {
      throw new Error(`Failed to read profile record: ${res2.error.message}`);
    }
    if (!res2.data) return null;
    return {
      id: res2.data.id,
      full_name: fallbackFullName || '',
      email: res2.data.email,
      role: normalizeUserRole(res2.data.role),
      created_at: res2.data.created_at,
    };
  }

  throw new Error(`Failed to read profile record: ${res1.error.message}`);
}

async function upsertProfileSafely(
  sb: SupabaseClient,
  row: { id: string; full_name: string; email: string; role: UserRole },
  mode: 'insert' | 'upsert' = 'upsert'
): Promise<void> {
  const exec = (payload: Record<string, unknown>) =>
    mode === 'insert'
      ? sb.from('profiles').insert(payload)
      : sb.from('profiles').upsert(payload);

  const attempt1 = await exec(row);
  if (!attempt1.error) return;

  let payload: Record<string, unknown> = { ...row };
  if (isMissingColumnError(attempt1.error, 'full_name')) {
    payload = { id: row.id, email: row.email, role: row.role };
  }
  if (
    attempt1.error.message?.toLowerCase().includes('role') &&
    row.role === 'family_member'
  ) {
    payload = { ...payload, role: 'visitor' };
  }

  const attempt2 = await exec(payload);
  if (attempt2.error) {
    if (
      attempt2.error.message?.toLowerCase().includes('role') &&
      payload.role === 'family_member'
    ) {
      const attempt3 = await exec({ ...payload, role: 'visitor' });
      if (!attempt3.error) return;
      throw new Error(attempt3.error.message);
    }
    throw new Error(attempt2.error.message);
  }
}

function computeEffectiveInvitationStatus(inv: {
  status: string;
  revoked_at: string | null;
  expires_at: string | null;
  use_count: number;
  max_uses: number | null;
}): InvitationStatus {
  if (inv.revoked_at || inv.status === 'revoked') return 'revoked';
  if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) return 'expired';
  if (inv.status === 'accepted' || inv.use_count > 0) return 'accepted';
  return 'pending';
}

let localInviteQueue: Promise<void> = Promise.resolve();
function withLocalInviteLock<T>(task: () => Promise<T> | T): Promise<T> {
  const run = localInviteQueue.then(() => task());
  localInviteQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function buildInternalThemeFromDefaults(
  calendarId: string,
  themeId: ThemeId = 'elegant-christmas',
  ownerId: string | null = null
): InternalThemeRecord {
  const base = buildDefaultThemeConfig(themeId, calendarId, ownerId);
  return {
    id: crypto.randomUUID(),
    calendar_id: calendarId,
    owner_id: ownerId,
    theme_id: base.theme_id,
    background_type: base.background_type,
    background_preset_id: base.background_preset_id,
    use_same_background_on_mobile: base.use_same_background_on_mobile,
    background_color: base.background_color,
    gradient_settings: base.gradient_settings,
    background_position: base.background_position,
    background_overlay: base.background_overlay,
    background_effects: base.background_effects,
    typography_settings: base.typography_settings,
    tile_settings: base.tile_settings,
    custom_design_settings: base.custom_design_settings,
    background_image_path: null,
    background_image_fallback_path: null,
    background_image_mobile_variant_path: null,
    mobile_background_image_path: null,
    mobile_background_image_fallback_path: null,
    updated_at: new Date().toISOString(),
  };
}

function createInitialCalendarAndDays(overrides?: {
  calendar_title?: string;
  baby_name?: string;
  description?: string;
  calendar_year?: number;
  start_date?: string;
  end_date?: string;
  timezone?: string;
  total_days?: number;
  hero_title?: string;
  hero_subtitle?: string;
  owner_id?: string | null;
  theme_id?: ThemeId;
}): {
  calendar: InternalCalendarRecord;
  days: CalendarDayAdmin[];
  theme: InternalThemeRecord;
} {
  const now = new Date().toISOString();
  const calendarId = crypto.randomUUID();
  const startDate = overrides?.start_date || '2026-12-01';
  const totalDays = Math.min(31, Math.max(1, overrides?.total_days ?? 24));
  const themeId: ThemeId = overrides?.theme_id || 'elegant-christmas';
  const preset = getThemePreset(themeId);
  const calendar: InternalCalendarRecord = {
    id: calendarId,
    owner_id: overrides?.owner_id ?? null,
    owner_user_id: overrides?.owner_id ?? null,
    baby_name: overrides?.baby_name ?? '',
    calendar_title: overrides?.calendar_title || 'STORYNORA',
    description: overrides?.description ?? '',
    calendar_year: overrides?.calendar_year || 2026,
    start_date: startDate,
    end_date: overrides?.end_date || computeScheduledDate(startDate, totalDays),
    timezone: overrides?.timezone ? normalizeTimezone(overrides.timezone) : 'Europe/Bucharest',
    total_days: totalDays,
    hero_title: overrides?.hero_title || 'A Little Surprise Every Day',
    hero_subtitle:
      overrides?.hero_subtitle || '24 days. 24 little memories. One beautiful story.',
    countdown_visible: true,
    music_enabled: true,
    snow_enabled: preset.defaults.background_effects.snow,
    public_calendar_enabled: true,
    access_mode: 'invite',
    family_password_hash: null,
    is_active: true,
    is_archived: false,
    created_at: now,
    updated_at: now,
  };

  const days: CalendarDayAdmin[] = Array.from({ length: totalDays }, (_, idx) => {
    const dayNumber = idx + 1;
    return {
      id: crypto.randomUUID(),
      calendar_id: calendarId,
      day_number: dayNumber,
      scheduled_date: computeScheduledDate(startDate, dayNumber),
      storage_path: null,
      thumbnail_path: null,
      file_hash: null,
      photo_url: null,
      thumbnail_url: null,
      photo_title: '',
      message: '',
      caption: '',
      status: 'empty',
      published_at: null,
      created_at: now,
      updated_at: now,
    };
  });

  const theme = buildInternalThemeFromDefaults(
    calendarId,
    themeId,
    overrides?.owner_id ?? null
  );

  return { calendar, days, theme };
}

export function readLocalDb(): LocalDatabase {
  ensureLocalDirs();
  if (!fs.existsSync(DB_FILE)) {
    const { calendar, days, theme } = createInitialCalendarAndDays();
    const initial: LocalDatabase = {
      admin: null,
      users: [],
      calendar,
      calendars: [calendar],
      calendarSettings: { [calendar.id]: theme },
      days,
      invites: [],
      familyInvitations: [],
      members: [],
      memoryWalls: [],
      memoryWallEntries: [],
      memoryWallMembers: [],
      activityLogs: [],
    };
    writeLocalDb(initial);
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw) as LocalDatabase;
  const now = new Date().toISOString();
  let migrated = false;

  if (!Array.isArray(parsed.users)) {
    parsed.users = parsed.admin ? [{ ...parsed.admin }] : [];
    migrated = true;
  }
  if (parsed.admin) {
    if (!parsed.admin.role) {
      parsed.admin.role = 'admin';
      migrated = true;
    }
    if (parsed.admin.full_name === undefined) {
      parsed.admin.full_name = 'Calendar Administrator';
      migrated = true;
    }
    const adminExists = parsed.users.some(
      (u) => u.id === parsed.admin!.id || u.email.toLowerCase() === parsed.admin!.email.toLowerCase()
    );
    if (!adminExists) {
      parsed.users.push({ ...parsed.admin });
      migrated = true;
    }
  }

  if (!Array.isArray(parsed.calendars) || parsed.calendars.length === 0) {
    parsed.calendars = parsed.calendar
      ? [parsed.calendar]
      : [createInitialCalendarAndDays().calendar];
    migrated = true;
  } else if (
    parsed.calendar &&
    parsed.calendar.id &&
    !parsed.calendars.some((c) => c.id === parsed.calendar.id)
  ) {
    parsed.calendars = [parsed.calendar, ...parsed.calendars];
    migrated = true;
  }

  if (!parsed.calendar && parsed.calendars[0]) {
    parsed.calendar = parsed.calendars[0];
    migrated = true;
  }
  if (!parsed.calendarSettings || typeof parsed.calendarSettings !== 'object') {
    parsed.calendarSettings = {};
    migrated = true;
  }

  for (const cal of parsed.calendars) {
    if (!cal.id) {
      cal.id = crypto.randomUUID();
      migrated = true;
    }
    if (cal.owner_user_id === undefined) {
      cal.owner_user_id = cal.owner_id ?? null;
      migrated = true;
    }
    if (cal.owner_id === undefined) {
      cal.owner_id = cal.owner_user_id ?? null;
      migrated = true;
    }
    if (cal.description === undefined) {
      cal.description = '';
      migrated = true;
    }
    if (cal.is_archived === undefined) {
      cal.is_archived = false;
      migrated = true;
    }
    if (cal.is_active === undefined) {
      cal.is_active = true;
      migrated = true;
    }
    if (cal.public_calendar_enabled === undefined) {
      cal.public_calendar_enabled = true;
      migrated = true;
    }
    if (!cal.access_mode) {
      cal.access_mode = 'invite';
      migrated = true;
    }
    if (!cal.timezone) {
      cal.timezone = 'Europe/Bucharest';
      migrated = true;
    }
    if (!cal.total_days || cal.total_days < 1) {
      cal.total_days = 24;
      migrated = true;
    }
    if (!cal.start_date) {
      cal.start_date = `${cal.calendar_year || 2026}-12-01`;
      migrated = true;
    }
    if (!cal.end_date) {
      cal.end_date = computeScheduledDate(cal.start_date, cal.total_days);
      migrated = true;
    }
    if (!cal.created_at) {
      cal.created_at = now;
      migrated = true;
    }
    if (!cal.updated_at) {
      cal.updated_at = cal.created_at;
      migrated = true;
    }

    const existingTheme = parsed.calendarSettings[cal.id];
    if (!existingTheme) {
      parsed.calendarSettings[cal.id] = buildInternalThemeFromDefaults(
        cal.id,
        'elegant-christmas',
        cal.owner_user_id ?? cal.owner_id ?? null
      );
      migrated = true;
    } else {
      const defaults = buildInternalThemeFromDefaults(
        cal.id,
        getThemePreset(existingTheme.theme_id).id,
        existingTheme.owner_id ?? cal.owner_user_id ?? cal.owner_id ?? null
      );
      if (!existingTheme.tile_settings || !existingTheme.custom_design_settings) {
        parsed.calendarSettings[cal.id] = {
          ...defaults,
          ...existingTheme,
          calendar_id: cal.id,
          gradient_settings: { ...defaults.gradient_settings, ...(existingTheme.gradient_settings || {}) },
          background_position: { ...defaults.background_position, ...(existingTheme.background_position || {}) },
          background_overlay: { ...defaults.background_overlay, ...(existingTheme.background_overlay || {}) },
          background_effects: { ...defaults.background_effects, ...(existingTheme.background_effects || {}) },
          typography_settings: { ...defaults.typography_settings, ...(existingTheme.typography_settings || {}) },
          tile_settings: { ...defaults.tile_settings, ...(existingTheme.tile_settings || {}) },
          custom_design_settings: { ...defaults.custom_design_settings, ...(existingTheme.custom_design_settings || {}) },
        };
        migrated = true;
      }
    }
  }

  const primaryCalId = parsed.calendar?.id || parsed.calendars[0].id;
  if (!Array.isArray(parsed.days)) {
    parsed.days = [];
    migrated = true;
  }
  const calById = new Map(parsed.calendars.map((c) => [c.id, c]));
  for (const day of parsed.days) {
    if (!day.id) {
      day.id = crypto.randomUUID();
      migrated = true;
    }
    if (!day.calendar_id) {
      day.calendar_id = primaryCalId;
      migrated = true;
    }
    const ownerCal = calById.get(day.calendar_id) || parsed.calendars[0];
    if (!day.scheduled_date && ownerCal) {
      day.scheduled_date = computeScheduledDate(ownerCal.start_date, day.day_number || 1);
      migrated = true;
    }
    if (day.photo_title === undefined) {
      day.photo_title = '';
      migrated = true;
    }
    if (day.message === undefined) {
      day.message = '';
      migrated = true;
    }
    if (day.caption === undefined) {
      day.caption = '';
      migrated = true;
    }
    if (!day.status) {
      day.status = day.storage_path ? 'published' : 'empty';
      migrated = true;
    }
    if (!day.created_at) {
      day.created_at = ownerCal?.created_at || now;
      migrated = true;
    }
    if (!day.updated_at) {
      day.updated_at = day.created_at;
      migrated = true;
    }
  }

  // Only seed missing day grid if a legacy calendar has zero day records
  for (const cal of parsed.calendars) {
    const hasDays = parsed.days.some((d) => d.calendar_id === cal.id);
    if (!hasDays) {
      const total = Math.min(31, Math.max(1, cal.total_days || 24));
      for (let d = 1; d <= total; d++) {
        parsed.days.push({
          id: crypto.randomUUID(),
          calendar_id: cal.id,
          day_number: d,
          scheduled_date: computeScheduledDate(cal.start_date, d),
          storage_path: null,
          thumbnail_path: null,
          file_hash: null,
          photo_url: null,
          thumbnail_url: null,
          photo_title: '',
          message: '',
          caption: '',
          status: 'empty',
          published_at: null,
          created_at: cal.created_at || now,
          updated_at: now,
        });
      }
      migrated = true;
    }
  }

  if (!Array.isArray(parsed.invites)) {
    parsed.invites = [];
    migrated = true;
  }
  if (!Array.isArray(parsed.familyInvitations)) {
    parsed.familyInvitations = [];
    migrated = true;
  }

  // Non-destructively migrate legacy v1 `db.invites` into `db.familyInvitations`
  if (parsed.invites.length > 0) {
    for (const legacyInv of parsed.invites) {
      const alreadyMigrated = parsed.familyInvitations.some(
        (fi) => fi.id === legacyInv.id || fi.token_hash === legacyInv.token_hash
      );
      if (!alreadyMigrated && legacyInv.token_hash) {
        parsed.familyInvitations.push({
          id: legacyInv.id || crypto.randomUUID(),
          resource_type: 'calendar',
          calendar_id: legacyInv.calendar_id || primaryCalId,
          memory_wall_id: null,
          invited_role: 'viewer',
          invited_name: legacyInv.label || 'Family Invitation',
          invited_email: '',
          token_hash: legacyInv.token_hash,
          token_prefix: legacyInv.token_prefix || '',
          created_by: null,
          status: legacyInv.revoked
            ? 'revoked'
            : legacyInv.last_used_at
            ? 'accepted'
            : 'pending',
          expires_at: null,
          accepted_at: legacyInv.last_used_at || null,
          revoked_at: legacyInv.revoked ? legacyInv.created_at || now : null,
          max_uses: null,
          use_count: legacyInv.last_used_at ? 1 : 0,
          last_used_at: legacyInv.last_used_at || null,
          created_at: legacyInv.created_at || now,
        });
        migrated = true;
      }
    }
  }

  if (!Array.isArray(parsed.members)) {
    parsed.members = [];
    migrated = true;
  }
  for (const mem of parsed.members) {
    if (!mem.resource_role) {
      mem.resource_role = ['admin', 'parent', 'editor'].includes(mem.role)
        ? 'editor'
        : 'viewer';
      migrated = true;
    }
    if (mem.can_edit_content === undefined) {
      mem.can_edit_content = mem.resource_role === 'owner' || mem.resource_role === 'editor';
      migrated = true;
    }
    if (mem.can_customize_theme === undefined) {
      mem.can_customize_theme = false;
      migrated = true;
    }
  }

  if (!parsed.memoryWalls) {
    parsed.memoryWalls = [];
    migrated = true;
  }
  if (!parsed.memoryWallEntries) {
    parsed.memoryWallEntries = [];
    migrated = true;
  }
  if (!parsed.memoryWallMembers) {
    parsed.memoryWallMembers = [];
    migrated = true;
  }
  if (!parsed.activityLogs) {
    parsed.activityLogs = [];
    migrated = true;
  }
  if (!parsed.userStorageUsage || typeof parsed.userStorageUsage !== 'object') {
    parsed.userStorageUsage = {};
    migrated = true;
  }
  if (!Array.isArray(parsed.mediaStorageObjects)) {
    parsed.mediaStorageObjects = [];
    migrated = true;
  }
  if (!Array.isArray(parsed.storageUploadReservations)) {
    parsed.storageUploadReservations = [];
    migrated = true;
  }
  if (!Array.isArray(parsed.storageReconciliationRuns)) {
    parsed.storageReconciliationRuns = [];
    migrated = true;
  }

  if (migrated) {
    writeLocalDb(parsed);
  }
  return parsed;
}

export function writeLocalDb(db: LocalDatabase): void {
  ensureLocalDirs();
  if (db.calendars && db.calendars.length > 0) {
    db.calendar = db.calendars[0];
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  publicResponseCache.delete('public:global-appearance');
}

export function resolveSafeUploadPath(storagePath: string): string {
  ensureLocalDirs();
  if (!storagePath || storagePath.includes('\0')) {
    throw new Error('Invalid storage path');
  }
  const cleanRel = storagePath.replace(/^\/+/, '');
  const resolved = path.resolve(UPLOADS_DIR, cleanRel);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolved;
}

export function extractVariantPaths(variants?: StoredImageVariantsMap | null): string[] {
  if (!variants || typeof variants !== 'object') return [];
  const paths: string[] = [];
  for (const entry of Object.values(variants)) {
    if (!entry) continue;
    if (entry.avif_path) paths.push(entry.avif_path);
    if (entry.webp_path) paths.push(entry.webp_path);
    if (entry.fallback_path) paths.push(entry.fallback_path);
  }
  return paths;
}

async function processBackgroundImageBuffers(
  rawBuffer: Buffer,
  device: 'desktop' | 'mobile'
): Promise<{
  webpBuffer: Buffer;
  fallbackBuffer: Buffer;
  mobileVariantBuffer: Buffer | null;
}> {
  const masterBuffer = await decodeImageToSharpMaster(rawBuffer);
  const maxWidth = device === 'desktop' ? 1920 : 960;
  const maxHeight = device === 'desktop' ? 1280 : 1440;

  const webpBuffer = await sharp(masterBuffer)
    .resize({ width: maxWidth, height: maxHeight, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const fallbackBuffer = await sharp(masterBuffer)
    .resize({ width: maxWidth, height: maxHeight, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();

  let mobileVariantBuffer: Buffer | null = null;
  if (device === 'desktop') {
    mobileVariantBuffer = await sharp(masterBuffer)
      .resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  }

  return { webpBuffer, fallbackBuffer, mobileVariantBuffer };
}

export class CalendarRepository {
  // ---------------------------------------------------------------------------
  // Authentication & Profile Management (RBAC: admin | parent | family_member)
  // ---------------------------------------------------------------------------
  async getAdminAuthState(): Promise<{
    needsSetup: boolean;
    supabaseConfigured: boolean;
    envAdminConfigured: boolean;
  }> {
    const supabaseConfigured = isSupabaseApiConfigured();
    const envEmail = cleanEnv(process.env.ADMIN_EMAIL);
    const envPassword = cleanEnv(process.env.ADMIN_PASSWORD);
    const envAdminConfigured = Boolean(envEmail && envPassword);

    const sb = getSupabaseAdminClient();
    if (sb) {
      if (envAdminConfigured) {
        return { needsSetup: false, supabaseConfigured, envAdminConfigured: true };
      }
      const { count, error } = await sb
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin');
      const needsSetup = !error && (count ?? 0) === 0;
      return { needsSetup, supabaseConfigured, envAdminConfigured: false };
    }

    const db = readLocalDb();
    const hasAdmin =
      Boolean(db.admin) || Boolean(db.users?.some((u) => u.role === 'admin'));
    const needsSetup = !envAdminConfigured && !hasAdmin;
    return { needsSetup, supabaseConfigured: false, envAdminConfigured };
  }

  async claimInitialAdmin(
    email: string,
    password: string,
    fullName = 'Calendar Administrator'
  ): Promise<UserProfile> {
    const envEmail = cleanEnv(process.env.ADMIN_EMAIL);
    const envPassword = cleanEnv(process.env.ADMIN_PASSWORD);
    if (envEmail && envPassword) {
      throw new Error('Admin credentials are already configured via environment variables');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim() || 'Calendar Administrator';
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { count } = await sb
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin');
      if ((count ?? 0) > 0) {
        throw new Error('Initial administrator account has already been claimed');
      }
      const { data: created, error: createErr } = await sb.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: cleanName },
      });
      if (createErr || !created.user) {
        throw new Error(createErr?.message || 'Failed to create Supabase admin user');
      }
      await upsertProfileSafely(sb, {
        id: created.user.id,
        full_name: cleanName,
        email: normalizedEmail,
        role: 'admin',
      });
      const cal = await this.ensureSupabaseCalendarSeeded(sb);
      await this.logActivity(cal.id, created.user.id, 'admin_claimed', {
        email: normalizedEmail,
      });
      return {
        id: created.user.id,
        full_name: cleanName,
        email: normalizedEmail,
        role: 'admin',
      };
    }

    const db = readLocalDb();
    if (db.admin !== null || db.users?.some((u) => u.role === 'admin')) {
      throw new Error('Initial administrator account has already been claimed');
    }
    const admin: InternalUserRecord = {
      id: crypto.randomUUID(),
      full_name: cleanName,
      email: normalizedEmail,
      password_hash: hashSecret(password),
      role: 'admin',
      created_at: new Date().toISOString(),
    };
    db.admin = admin;
    db.users = [...(db.users || []), admin];
    writeLocalDb(db);
    return {
      id: admin.id,
      full_name: admin.full_name,
      email: admin.email,
      role: 'admin',
    };
  }

  /**
   * Public user registration (/signup):
   * SECURITY INVARIANT: Never creates 'admin' accounts. Always assigns 'family_member'.
   */
  async registerFamilyAccount(input: {
    fullName: string;
    email: string;
    password: string;
    inviteToken?: string;
    deferInviteAccept?: boolean;
  }): Promise<{
    user: UserProfile;
    requiresEmailVerification: boolean;
    linkedToCalendar: boolean;
  }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const cleanName = input.fullName.trim();
    const sb = getSupabaseAdminClient();

    if (sb) {
      // Check if an account already exists with this email
      const { data: existingProfile } = await sb
        .from('profiles')
        .select('id')
        .eq('email', normalizedEmail)
        .maybeSingle();
      if (existingProfile) {
        throw new Error('An account with this email address already exists.');
      }

      // Use Supabase Auth signUp when anon client settings support email confirmation,
      // falling back cleanly if signUp returns a user
      const url = resolveSupabaseUrl();
      const anonKey = resolveSupabaseAnonKey();

      let userId = '';
      let requiresEmailVerification = false;

      if (url && anonKey) {
        const publicClient = createClient(url, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: signUpData, error: signUpErr } = await publicClient.auth.signUp({
          email: normalizedEmail,
          password: input.password,
          options: {
            data: { full_name: cleanName },
          },
        });
        if (signUpErr) {
          throw new Error(signUpErr.message);
        }
        if (!signUpData.user) {
          throw new Error('Registration could not be completed. Please try again.');
        }
        userId = signUpData.user.id;
        // If identities array is empty in Supabase, email already exists
        if (Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
          throw new Error('An account with this email address already exists.');
        }
        requiresEmailVerification = !signUpData.session;
      } else {
        const { data: created, error: createErr } = await sb.auth.admin.createUser({
          email: normalizedEmail,
          password: input.password,
          email_confirm: true,
          user_metadata: { full_name: cleanName },
        });
        if (createErr || !created.user) {
          throw new Error(createErr?.message || 'Failed to register family account');
        }
        userId = created.user.id;
      }

      // Ensure profiles row exists with strict 'family_member' role (never admin)
      await upsertProfileSafely(sb, {
        id: userId,
        full_name: cleanName,
        email: normalizedEmail,
        role: 'family_member',
      });

      let linkedToCalendar = false;
      let linkedCalendarId: string | null = null;
      let linkedWallId: string | null = null;

      // When deferInviteAccept is true (came via /invite/:token), preserve the invitation
      // so the user returns to /invite/:token to enter their optional display name and accept once.
      if (!input.deferInviteAccept) {
        if (input.inviteToken) {
          try {
            const accepted = await this.acceptInvitation(input.inviteToken, {
              id: userId,
              full_name: cleanName,
              email: normalizedEmail,
              role: 'family_member',
            });
            linkedToCalendar = true;
            linkedCalendarId = accepted.calendarId;
            linkedWallId = accepted.memoryWallId;
          } catch {
            // ignore invalid optional invite token during signup
          }
        } else {
          const { data: invitedByEmail } = await sb
            .from('family_invitations')
            .select('id, resource_type, calendar_id, memory_wall_id, invited_role, status, expires_at, revoked_at, max_uses, use_count')
            .ilike('invited_email', normalizedEmail)
            .is('revoked_at', null)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          const currentUses = Number(invitedByEmail?.use_count || 0);
          const withinLimit =
            invitedByEmail &&
            (invitedByEmail.max_uses === null ||
              invitedByEmail.max_uses === undefined ||
              currentUses < invitedByEmail.max_uses);

          if (
            invitedByEmail &&
            withinLimit &&
            (!invitedByEmail.expires_at ||
              new Date(invitedByEmail.expires_at).getTime() > Date.now())
          ) {
            const nowTs = new Date().toISOString();
            const { data: claimed } = await sb
              .from('family_invitations')
              .update({
                status: 'accepted',
                accepted_at: nowTs,
                last_used_at: nowTs,
                use_count: currentUses + 1,
              })
              .eq('id', invitedByEmail.id)
              .eq('use_count', currentUses)
              .is('revoked_at', null)
              .select('id');

            if (claimed && claimed.length > 0) {
              const targetRole: 'viewer' | 'editor' =
                invitedByEmail.invited_role === 'editor' ? 'editor' : 'viewer';
              if (invitedByEmail.resource_type === 'memory_wall' && invitedByEmail.memory_wall_id) {
                await sb.from('memory_wall_members').insert({
                  memory_wall_id: invitedByEmail.memory_wall_id,
                  user_id: userId,
                  invitation_id: invitedByEmail.id,
                  member_name: cleanName || 'Family Member',
                  member_email: normalizedEmail,
                  resource_role: targetRole,
                  can_upload_photos: targetRole === 'editor',
                  can_customize_theme: false,
                  access_status: 'active',
                  last_access_at: nowTs,
                });
                linkedToCalendar = true;
                linkedWallId = invitedByEmail.memory_wall_id;
              } else if (invitedByEmail.calendar_id) {
                await sb.from('calendar_members').insert({
                  calendar_id: invitedByEmail.calendar_id,
                  user_id: userId,
                  invitation_id: invitedByEmail.id,
                  member_name: cleanName || 'Family Member',
                  member_email: normalizedEmail,
                  role: targetRole === 'editor' ? 'editor' : 'family_member',
                  resource_role: targetRole,
                  can_edit_content: targetRole === 'editor',
                  can_customize_theme: false,
                  access_status: 'active',
                  last_access_at: nowTs,
                });
                linkedToCalendar = true;
                linkedCalendarId = invitedByEmail.calendar_id;
              }
            }
          }
        }
      }

      await this.logActivity(
        linkedCalendarId,
        userId,
        'family_account_registered',
        {
          email: normalizedEmail,
          linkedToCalendar,
        },
        linkedWallId
      );

      return {
        user: {
          id: userId,
          full_name: cleanName,
          email: normalizedEmail,
          role: 'family_member',
        },
        requiresEmailVerification,
        linkedToCalendar,
      };
    }

    // Local fallback mode
    const db = readLocalDb();
    if (db.users?.some((u) => u.email === normalizedEmail)) {
      throw new Error('An account with this email address already exists.');
    }
    const newUser: InternalUserRecord = {
      id: crypto.randomUUID(),
      full_name: cleanName,
      email: normalizedEmail,
      password_hash: hashSecret(input.password),
      role: 'family_member',
      created_at: new Date().toISOString(),
    };
    db.users = [...(db.users || []), newUser];
    writeLocalDb(db);

    let linkedToCalendar = false;
    if (input.inviteToken && !input.deferInviteAccept) {
      try {
        await this.acceptInvitation(input.inviteToken, {
          id: newUser.id,
          full_name: newUser.full_name,
          email: newUser.email,
          role: 'family_member',
        });
        linkedToCalendar = true;
      } catch {
        // ignore invalid optional invite token
      }
    }

    return {
      user: {
        id: newUser.id,
        full_name: newUser.full_name,
        email: newUser.email,
        role: 'family_member',
      },
      requiresEmailVerification: false,
      linkedToCalendar,
    };
  }

  async verifyUserLogin(email: string, password: string): Promise<UserProfile | null> {
    if (!password || password.length > MAX_PASSWORD_LENGTH) {
      return null;
    }
    const normalizedEmail = email.trim().toLowerCase();

    const envEmail = cleanEnv(process.env.ADMIN_EMAIL).toLowerCase();
    const envPassword = cleanEnv(process.env.ADMIN_PASSWORD);
    if (envEmail && envPassword && normalizedEmail === envEmail) {
      if (password === envPassword) {
        return {
          id: 'env-admin',
          full_name: 'Calendar Administrator',
          email: envEmail,
          role: 'admin',
        };
      }
      return null;
    }

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (error || !data.user) {
        if (error?.message?.toLowerCase().includes('email not confirmed')) {
          throw new Error('Please confirm your email address before signing in.');
        }
        return null;
      }
      const fallbackName =
        typeof data.user.user_metadata?.full_name === 'string'
          ? data.user.user_metadata.full_name
          : '';
      const profile = await fetchProfileRowById(sb, data.user.id, fallbackName);

      if (!profile) {
        await upsertProfileSafely(
          sb,
          {
            id: data.user.id,
            full_name: fallbackName,
            email: normalizedEmail,
            role: 'family_member',
          },
          'insert'
        );
        return {
          id: data.user.id,
          full_name: fallbackName,
          email: normalizedEmail,
          role: 'family_member',
        };
      }

      return profile;
    }

    const db = readLocalDb();
    const candidates = db.users || (db.admin ? [db.admin] : []);
    const matched = candidates.find((u) => u.email === normalizedEmail);
    if (!matched) {
      verifySecret(password, DUMMY_SCRYPT_HASH);
      return null;
    }
    if (!verifySecret(password, matched.password_hash)) return null;
    return {
      id: matched.id,
      full_name: matched.full_name || '',
      email: matched.email,
      role: normalizeUserRole(matched.role),
      created_at: matched.created_at,
    };
  }

  async verifySupabaseUserToken(jwt: string): Promise<UserProfile | null> {
    const sb = getSupabaseAdminClient();
    if (!sb) return null;
    const { data: userData, error } = await sb.auth.getUser(jwt);
    if (error || !userData.user) return null;

    const fallbackName =
      typeof userData.user.user_metadata?.full_name === 'string'
        ? userData.user.user_metadata.full_name
        : '';
    const profile = await fetchProfileRowById(sb, userData.user.id, fallbackName);
    if (!profile) {
      const email = (userData.user.email || '').trim().toLowerCase();
      if (email) {
        await upsertProfileSafely(
          sb,
          {
            id: userData.user.id,
            full_name: fallbackName,
            email,
            role: 'family_member',
          },
          'insert'
        ).catch(() => {});
      }
      return {
        id: userData.user.id,
        full_name: fallbackName,
        email,
        role: 'family_member',
      };
    }
    return profile;
  }

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    const envAdminEmail = cleanEnv(process.env.ADMIN_EMAIL);
    if (userId === 'env-admin' && envAdminEmail) {
      return {
        id: 'env-admin',
        full_name: 'Calendar Administrator',
        email: envAdminEmail,
        role: 'admin',
      };
    }
    const sb = getSupabaseAdminClient();
    if (sb) {
      return fetchProfileRowById(sb, userId);
    }
    const db = readLocalDb();
    const user = (db.users || []).find((u) => u.id === userId) || (db.admin?.id === userId ? db.admin : null);
    if (!user) return null;
    return {
      id: user.id,
      full_name: user.full_name || '',
      email: user.email,
      role: normalizeUserRole(user.role),
      created_at: user.created_at,
    };
  }

  async updateUserProfile(
    userId: string,
    updates: { full_name?: string; email?: string }
  ): Promise<UserProfile> {
    if (userId === 'env-admin') {
      throw new Error('Environment-configured administrator profile cannot be edited in UI.');
    }
    const cleanName = updates.full_name !== undefined ? updates.full_name.trim() : undefined;
    const cleanEmail = updates.email !== undefined ? updates.email.trim().toLowerCase() : undefined;

    const sb = getSupabaseAdminClient();
    if (sb) {
      const patch: Record<string, string> = {};
      if (cleanName !== undefined) patch.full_name = cleanName;
      if (cleanEmail !== undefined) {
        const { error: authErr } = await sb.auth.admin.updateUserById(userId, {
          email: cleanEmail,
          email_confirm: true,
        });
        if (authErr) throw new Error(authErr.message);
        patch.email = cleanEmail;
      }
      if (cleanName !== undefined) {
        await sb.auth.admin.updateUserById(userId, {
          user_metadata: { full_name: cleanName },
        });
      }
      if (Object.keys(patch).length > 0) {
        const res1 = await sb
          .from('profiles')
          .update(patch)
          .eq('id', userId)
          .select('id, full_name, email, role, created_at')
          .single();
        if (!res1.error && res1.data) {
          return {
            id: res1.data.id,
            full_name: res1.data.full_name || cleanName || '',
            email: res1.data.email,
            role: normalizeUserRole(res1.data.role),
            created_at: res1.data.created_at,
          };
        }
        if (res1.error && isMissingColumnError(res1.error, 'full_name')) {
          const fallbackPatch = { ...patch };
          delete fallbackPatch.full_name;
          if (Object.keys(fallbackPatch).length > 0) {
            const res2 = await sb.from('profiles').update(fallbackPatch).eq('id', userId);
            if (res2.error) throw new Error(res2.error.message);
          }
        } else if (res1.error) {
          throw new Error(res1.error.message);
        }
      }
      const latest = await fetchProfileRowById(sb, userId, cleanName || '');
      if (!latest) throw new Error('Account profile not found');
      return latest;
    }

    const db = readLocalDb();
    const user = (db.users || []).find((u) => u.id === userId);
    if (!user) throw new Error('Account not found');
    if (cleanName !== undefined) user.full_name = cleanName;
    if (cleanEmail !== undefined) {
      if ((db.users || []).some((u) => u.email === cleanEmail && u.id !== userId)) {
        throw new Error('Email address is already in use');
      }
      user.email = cleanEmail;
    }
    if (db.admin?.id === userId) {
      db.admin.full_name = user.full_name;
      db.admin.email = user.email;
    }
    writeLocalDb(db);
    return {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: normalizeUserRole(user.role),
      created_at: user.created_at,
    };
  }

  async getMinTokenIatMs(userId: string): Promise<number> {
    let minIatMs = memoryUserMinIatMs.get(userId) || 0;
    const sb = getSupabaseAdminClient();
    if (sb && isUuidString(userId)) {
      try {
        const { data } = await sb
          .from('user_session_controls')
          .select('min_token_iat_ms')
          .eq('user_id', userId)
          .maybeSingle();
        const dbVal = Number((data as { min_token_iat_ms?: unknown } | null)?.min_token_iat_ms || 0);
        if (Number.isFinite(dbVal) && dbVal > minIatMs) {
          minIatMs = dbVal;
          memoryUserMinIatMs.set(userId, minIatMs);
        }
      } catch {
        // Pre-015 database compatibility fallback
      }
      return minIatMs;
    }
    const db = readLocalDb();
    const localVal = Number(db.userSessionControls?.[userId] || 0);
    if (Number.isFinite(localVal) && localVal > minIatMs) {
      minIatMs = localVal;
      memoryUserMinIatMs.set(userId, minIatMs);
    }
    return minIatMs;
  }

  async revokeUserSessions(userId: string): Promise<number> {
    const prev = await this.getMinTokenIatMs(userId);
    const cutoffMs = Math.max(Date.now(), prev + 1);
    memoryUserMinIatMs.set(userId, cutoffMs);

    const sb = getSupabaseAdminClient();
    if (sb && isUuidString(userId)) {
      try {
        await sb.from('user_session_controls').upsert(
          {
            user_id: userId,
            min_token_iat_ms: cutoffMs,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
      } catch {
        // Pre-015 database compatibility fallback
      }
      return cutoffMs;
    }

    const db = readLocalDb();
    db.userSessionControls = db.userSessionControls || {};
    db.userSessionControls[userId] = cutoffMs;
    writeLocalDb(db);
    return cutoffMs;
  }

  async revokeSessionToken(rawToken: string): Promise<void> {
    const clean = (rawToken || '').trim();
    if (!clean) return;
    const parts = clean.split('.');
    if (parts.length !== 2) return;
    let payload: TokenPayload | null = null;
    try {
      payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as TokenPayload;
    } catch {
      return;
    }
    if (!payload?.jti || !payload?.exp) return;

    const expMs = Number(payload.exp) * 1000;
    if (!Number.isFinite(expMs) || expMs <= Date.now()) return;
    memoryRevokedJtis.set(payload.jti, expMs);
    pruneMemoryRevokedJtis();

    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        await sb.from('revoked_tokens').upsert(
          {
            jti: payload.jti,
            user_id: payload.sub && isUuidString(payload.sub) ? payload.sub : null,
            expires_at: new Date(expMs).toISOString(),
          },
          { onConflict: 'jti' }
        );
      } catch {
        // Pre-015 database compatibility fallback
      }
      return;
    }

    const db = readLocalDb();
    const now = Date.now();
    const nextRevoked: Record<string, number> = {};
    for (const [k, v] of Object.entries(db.revokedTokens || {})) {
      if (Number(v) > now) nextRevoked[k] = Number(v);
    }
    nextRevoked[payload.jti] = expMs;
    db.revokedTokens = nextRevoked;
    writeLocalDb(db);
  }

  async isSessionTokenValid(userId: string, payload: TokenPayload): Promise<boolean> {
    if (payload.jti) {
      const memExp = memoryRevokedJtis.get(payload.jti);
      if (memExp && memExp > Date.now()) {
        return false;
      }
      const sb = getSupabaseAdminClient();
      if (sb) {
        try {
          const { data } = await sb
            .from('revoked_tokens')
            .select('jti')
            .eq('jti', payload.jti)
            .maybeSingle();
          if (data) return false;
        } catch {
          // Pre-015 database compatibility fallback
        }
      } else {
        const db = readLocalDb();
        const localExp = Number(db.revokedTokens?.[payload.jti] || 0);
        if (localExp > Date.now()) {
          memoryRevokedJtis.set(payload.jti, localExp);
          return false;
        }
      }
    }

    const minIatMs = await this.getMinTokenIatMs(userId);
    if (minIatMs > 0) {
      const tokenIat = Number(payload.iatMs ?? 0);
      if (!Number.isFinite(tokenIat) || tokenIat <= minIatMs) {
        return false;
      }
    }
    return true;
  }

  async updateUserPassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<number> {
    if (userId === 'env-admin') {
      throw new Error('Admin password is managed by environment secrets');
    }
    if (!currentPassword || !newPassword || newPassword.length < 8 || newPassword.length > MAX_PASSWORD_LENGTH) {
      throw new Error('Password must be between 8 and 512 characters long.');
    }

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: profile } = await sb
        .from('profiles')
        .select('id, email')
        .eq('id', userId)
        .single();
      if (!profile) throw new Error('Account not found');
      const { error: verifyErr } = await sb.auth.signInWithPassword({
        email: profile.email,
        password: currentPassword,
      });
      if (verifyErr) throw new Error('Current password is incorrect');
      const { error: updErr } = await sb.auth.admin.updateUserById(userId, {
        password: newPassword,
      });
      if (updErr) throw new Error(updErr.message);
      return this.revokeUserSessions(userId);
    }

    const db = readLocalDb();
    const user = (db.users || []).find((u) => u.id === userId) || (db.admin?.id === userId ? db.admin : null);
    if (!user) throw new Error('Account not found');
    if (!verifySecret(currentPassword, user.password_hash)) {
      throw new Error('Current password is incorrect');
    }
    user.password_hash = hashSecret(newPassword);
    if (db.admin?.id === userId) db.admin.password_hash = user.password_hash;
    writeLocalDb(db);
    return this.revokeUserSessions(userId);
  }

  async createPasswordResetToken(email: string): Promise<{
    issued: boolean;
    rawToken?: string;
    userId?: string;
    fullName?: string;
  }> {
    const normalizedEmail = email.trim().toLowerCase();
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: profile } = await sb
        .from('profiles')
        .select('id, email, full_name')
        .ilike('email', normalizedEmail)
        .limit(1)
        .maybeSingle();
      if (!profile) return { issued: false };

      await sb.from('password_reset_tokens').insert({
        id: crypto.randomUUID(),
        user_id: profile.id,
        email: normalizedEmail,
        token_hash: tokenHash,
        expires_at: expiresAt,
      });
      return {
        issued: true,
        rawToken,
        userId: String(profile.id),
        fullName: String(profile.full_name || ''),
      };
    }

    const db = readLocalDb();
    const user =
      (db.users || []).find((u) => u.email === normalizedEmail) ||
      (db.admin?.email === normalizedEmail ? db.admin : null);
    if (!user) return { issued: false };

    db.passwordResetTokens = (db.passwordResetTokens || []).filter(
      (t) => new Date(t.expires_at).getTime() > Date.now() && !t.used_at
    );
    db.passwordResetTokens.push({
      id: crypto.randomUUID(),
      user_id: user.id,
      email: normalizedEmail,
      token_hash: tokenHash,
      expires_at: expiresAt,
      used_at: null,
      created_at: new Date().toISOString(),
    });
    writeLocalDb(db);
    return { issued: true, rawToken, userId: user.id, fullName: user.full_name };
  }

  async consumePasswordResetToken(rawToken: string, newPassword: string): Promise<void> {
    const clean = (rawToken || '').trim();
    if (!clean || clean.length < 16) {
      throw new Error('Invalid or expired password recovery link.');
    }
    if (!newPassword || newPassword.length < 8 || newPassword.length > MAX_PASSWORD_LENGTH) {
      throw new Error('Password must be between 8 and 512 characters long.');
    }
    const tokenHash = sha256Hex(clean);
    const nowIso = new Date().toISOString();

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: row } = await sb
        .from('password_reset_tokens')
        .select('*')
        .eq('token_hash', tokenHash)
        .is('used_at', null)
        .limit(1)
        .maybeSingle();
      if (!row || new Date(String(row.expires_at)).getTime() <= Date.now()) {
        throw new Error('Invalid or expired password recovery link.');
      }
      const { data: claimed } = await sb
        .from('password_reset_tokens')
        .update({ used_at: nowIso })
        .eq('id', row.id)
        .is('used_at', null)
        .select('id');
      if (!claimed || claimed.length === 0) {
        throw new Error('This password recovery link has already been used.');
      }
      const { error: updErr } = await sb.auth.admin.updateUserById(String(row.user_id), {
        password: newPassword,
      });
      if (updErr) throw new Error(updErr.message);
      await this.revokeUserSessions(String(row.user_id));
      return;
    }

    const db = readLocalDb();
    const record = (db.passwordResetTokens || []).find(
      (t) => t.token_hash === tokenHash && !t.used_at
    );
    if (!record || new Date(record.expires_at).getTime() <= Date.now()) {
      throw new Error('Invalid or expired password recovery link.');
    }
    const user =
      (db.users || []).find((u) => u.id === record.user_id) ||
      (db.admin?.id === record.user_id ? db.admin : null);
    if (!user) throw new Error('Account not found.');

    record.used_at = nowIso;
    user.password_hash = hashSecret(newPassword);
    if (db.admin?.id === user.id) db.admin.password_hash = user.password_hash;
    writeLocalDb(db);
    await this.revokeUserSessions(user.id);
  }

  async hasActiveMemberAccess(calendarId: string, userId: string): Promise<boolean> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: member } = await sb
        .from('calendar_members')
        .select('id, access_status, revoked_at, invitation_id')
        .eq('calendar_id', calendarId)
        .eq('user_id', userId)
        .eq('access_status', 'active')
        .is('revoked_at', null)
        .limit(1)
        .maybeSingle();
      if (!member) return false;
      if (member.invitation_id) {
        const { data: inv } = await sb
          .from('family_invitations')
          .select('revoked_at, status, expires_at')
          .eq('id', member.invitation_id)
          .maybeSingle();
        if (inv && (inv.revoked_at || inv.status === 'revoked')) return false;
        if (inv?.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) return false;
      }
      return true;
    }

    const db = readLocalDb();
    return Boolean(
      db.members?.some(
        (m) =>
          m.calendar_id === calendarId &&
          m.user_id === userId &&
          m.access_status === 'active' &&
          !m.revoked_at
      )
    );
  }

  // ---------------------------------------------------------------------------
  // Calendar Seed, Resolution, Multi-Calendar Management & Permissions
  // ---------------------------------------------------------------------------
  private async ensureSupabaseCalendarSeeded(
    sb: SupabaseClient,
    calendarId?: string
  ): Promise<InternalCalendarRecord> {
    if (calendarId) {
      if (!isUuidString(calendarId)) {
        throw new Error('Calendar not found.');
      }
      const { data: specific, error } = await sb
        .from('calendars')
        .select('*')
        .eq('id', calendarId)
        .maybeSingle();
      if (error) {
        if (isInvalidUuidError(error)) {
          throw new Error('Calendar not found.');
        }
        throw new Error(error.message);
      }
      if (!specific) throw new Error('Calendar not found.');
      return specific as InternalCalendarRecord;
    }

    const { data: existing } = await sb
      .from('calendars')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (existing) {
      return existing as InternalCalendarRecord;
    }

    const { calendar, days } = createInitialCalendarAndDays();
    const { data: inserted, error } = await sb
      .from('calendars')
      .insert({
        baby_name: calendar.baby_name,
        calendar_title: calendar.calendar_title,
        calendar_year: calendar.calendar_year,
        start_date: calendar.start_date,
        end_date: calendar.end_date,
        timezone: calendar.timezone,
        total_days: calendar.total_days,
        hero_title: calendar.hero_title,
        hero_subtitle: calendar.hero_subtitle,
        countdown_visible: calendar.countdown_visible,
        music_enabled: calendar.music_enabled,
        snow_enabled: calendar.snow_enabled,
        public_calendar_enabled: calendar.public_calendar_enabled,
        access_mode: calendar.access_mode,
        is_active: true,
      })
      .select('*')
      .single();

    if (error || !inserted) {
      const msg = error?.message || 'Failed to initialize calendar in Supabase';
      if (msg.includes('schema cache') || msg.includes('does not exist')) {
        throw new Error(
          'Supabase database tables are not created yet. Run migrations 004, 005, and 006 in your Supabase SQL Editor.'
        );
      }
      throw new Error(msg);
    }

    const dayRows = days.map((d) => ({
      calendar_id: inserted.id,
      day_number: d.day_number,
      scheduled_date: d.scheduled_date,
      status: 'empty',
    }));
    await sb.from('calendar_days').insert(dayRows);
    return inserted as InternalCalendarRecord;
  }

  private resolveLocalCalendar(db: LocalDatabase, calendarId?: string): InternalCalendarRecord {
    const list = db.calendars && db.calendars.length > 0 ? db.calendars : [db.calendar];
    if (calendarId) {
      const found = list.find((c) => c.id === calendarId);
      if (!found) throw new Error('Calendar not found.');
      return found;
    }
    return list.find((c) => c.is_active) || list[0];
  }

  async getCalendarSettings(calendarId?: string): Promise<CalendarSettings> {
    const normalizeDate = (val: unknown, fallback: string): string => {
      if (val instanceof Date) return val.toISOString().slice(0, 10);
      const s = String(val ?? '').trim();
      const m = /^(\d{4}-\d{2}-\d{2})/.exec(s);
      return m ? m[1] : fallback;
    };
    const normalizeTs = (val: unknown): string =>
      val instanceof Date ? val.toISOString() : String(val ?? '');

    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const { family_password_hash, background_audio_path, ...rest } = cal;
      let background_audio_url: string | null = null;
      if (background_audio_path) {
        const { data } = await sb.storage
          .from(getStorageBucketName())
          .createSignedUrl(background_audio_path, 900);
        background_audio_url = data?.signedUrl || null;
      }
      const startDate = normalizeDate(rest.start_date, `${rest.calendar_year || 2026}-12-01`);
      return {
        ...rest,
        start_date: startDate,
        end_date: normalizeDate(rest.end_date, computeScheduledDate(startDate, rest.total_days || 24)),
        created_at: normalizeTs(rest.created_at),
        updated_at: normalizeTs(rest.updated_at || rest.created_at),
        background_audio_url,
        has_family_password: Boolean(family_password_hash),
      };
    }
    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const { family_password_hash, background_audio_path, ...rest } = cal;
    const startDate = normalizeDate(rest.start_date, `${rest.calendar_year || 2026}-12-01`);
    return {
      ...rest,
      start_date: startDate,
      end_date: normalizeDate(rest.end_date, computeScheduledDate(startDate, rest.total_days || 24)),
      created_at: normalizeTs(rest.created_at),
      updated_at: normalizeTs(rest.updated_at || rest.created_at),
      background_audio_url: background_audio_path
        ? signMediaAssetUrl(`cal-bg-${cal.id}`, background_audio_path, 'public')
        : null,
      has_family_password: Boolean(family_password_hash),
    };
  }

  async getCalendarBackgroundAudioPath(calendarId: string): Promise<string | null> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      return cal.background_audio_path || null;
    }
    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    return cal.background_audio_path || null;
  }

  async verifyFamilyPassword(
    password: string,
    calendarId?: string
  ): Promise<{ valid: boolean; calendarId: string }> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      if (!cal.family_password_hash) return { valid: false, calendarId: cal.id };
      return { valid: verifySecret(password, cal.family_password_hash), calendarId: cal.id };
    }
    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    if (!cal.family_password_hash) return { valid: false, calendarId: cal.id };
    return {
      valid: verifySecret(password, cal.family_password_hash),
      calendarId: cal.id,
    };
  }

  async getCalendarResourceRole(
    calendarId: string,
    user: UserProfile
  ): Promise<ResourceRole | null> {
    if (user.id === 'env-admin' || user.role === 'admin') return 'owner';

    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const ownerUid = cal.owner_user_id || cal.owner_id || null;
      if (ownerUid && ownerUid === user.id) return 'owner';
      if (!ownerUid && user.role === 'parent') return 'owner';

      const { data: mem } = await sb
        .from('calendar_members')
        .select('role, resource_role, can_edit_content, access_status, revoked_at')
        .eq('calendar_id', cal.id)
        .eq('user_id', user.id)
        .eq('access_status', 'active')
        .is('revoked_at', null)
        .limit(1)
        .maybeSingle();

      if (!mem) return null;
      if (mem.resource_role === 'owner') return 'owner';
      if (
        mem.resource_role === 'editor' ||
        mem.can_edit_content === true ||
        ['admin', 'parent', 'editor'].includes(mem.role)
      ) {
        return 'editor';
      }
      return 'viewer';
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const ownerUid = cal.owner_user_id || cal.owner_id || null;
    if (ownerUid && ownerUid === user.id) return 'owner';
    if (!ownerUid && user.role === 'parent') return 'owner';

    const mem = (db.members || []).find(
      (m) =>
        m.calendar_id === cal.id &&
        m.user_id === user.id &&
        m.access_status === 'active' &&
        !m.revoked_at
    );
    if (!mem) return null;
    if (mem.resource_role === 'owner') return 'owner';
    if (
      mem.resource_role === 'editor' ||
      mem.can_edit_content === true ||
      ['admin', 'parent', 'editor'].includes(mem.role)
    ) {
      return 'editor';
    }
    return 'viewer';
  }

  async isCalendarOwner(calendarId: string, user: UserProfile): Promise<boolean> {
    const role = await this.getCalendarResourceRole(calendarId, user);
    return role === 'owner';
  }

  async canCustomizeCalendar(calendarId: string, user: UserProfile): Promise<boolean> {
    if (user.id === 'env-admin' || user.role === 'admin') return true;
    const role = await this.getCalendarResourceRole(calendarId, user);
    if (role === 'owner') return true;
    if (role !== 'editor') return false;

    const sb = getSupabaseAdminClient();
    if (sb) {
      const res1 = await sb
        .from('calendar_members')
        .select('can_customize_theme')
        .eq('calendar_id', calendarId)
        .eq('user_id', user.id)
        .eq('access_status', 'active')
        .is('revoked_at', null)
        .limit(1)
        .maybeSingle();
      if (!res1.error && res1.data) {
        return res1.data.can_customize_theme === true;
      }
      return false;
    }

    const db = readLocalDb();
    const member = (db.members || []).find(
      (m) =>
        m.calendar_id === calendarId &&
        m.user_id === user.id &&
        m.access_status === 'active' &&
        !m.revoked_at
    );
    return Boolean(member && member.can_customize_theme === true);
  }

  async canEditCalendarContent(calendarId: string, user: UserProfile): Promise<boolean> {
    const role = await this.getCalendarResourceRole(calendarId, user);
    return role === 'owner' || role === 'editor';
  }

  async resolveAccessibleCalendarIdForUser(
    user: UserProfile,
    requestedCalendarId?: string
  ): Promise<string | null> {
    if (requestedCalendarId) return requestedCalendarId;
    const list = await this.listUserCalendars(user);
    const editable = list.find((c) => c.can_edit_content && !c.is_archived);
    if (editable) return editable.id;
    const owned = list.find((c) => c.is_owner);
    if (owned) return owned.id;
    const anyEditable = list.find((c) => c.can_edit_content);
    return anyEditable?.id || null;
  }

  async listUserCalendars(user: UserProfile): Promise<CalendarSummary[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      await this.ensureSupabaseCalendarSeeded(sb);
      const isPlatformAdmin = user.role === 'admin' || user.id === 'env-admin';
      const { data: memberships } =
        user.id === 'env-admin'
          ? { data: [] as CalendarMemberRecord[] }
          : await sb
              .from('calendar_members')
              .select('*')
              .eq('user_id', user.id)
              .eq('access_status', 'active')
              .is('revoked_at', null);

      const memberByCal = new Map(
        ((memberships || []) as CalendarMemberRecord[]).map((m) => [m.calendar_id, m])
      );
      const memberCalIds = Array.from(memberByCal.keys());

      let scopedCals: InternalCalendarRecord[] = [];
      if (isPlatformAdmin) {
        const { data: allCals, error } = await sb
          .from('calendars')
          .select('*')
          .or('is_active.eq.true,is_active.is.null')
          .order('created_at', { ascending: false });
        if (error) throw new Error(error.message);
        scopedCals = (allCals || []) as InternalCalendarRecord[];
      } else {
        const [ownedByUserIdRes, ownedLegacyRes, memberCalsRes, unownedParentRes] = await Promise.all([
          isUuidString(user.id)
            ? sb.from('calendars').select('*').eq('owner_user_id', user.id)
            : Promise.resolve({ data: [] as InternalCalendarRecord[], error: null }),
          isUuidString(user.id)
            ? sb.from('calendars').select('*').eq('owner_id', user.id)
            : Promise.resolve({ data: [] as InternalCalendarRecord[], error: null }),
          memberCalIds.length > 0
            ? sb.from('calendars').select('*').in('id', memberCalIds)
            : Promise.resolve({ data: [] as InternalCalendarRecord[], error: null }),
          user.role === 'parent'
            ? sb.from('calendars').select('*').is('owner_user_id', null)
            : Promise.resolve({ data: [] as InternalCalendarRecord[], error: null }),
        ]);
        const firstErr =
          ownedByUserIdRes.error || ownedLegacyRes.error || memberCalsRes.error || unownedParentRes.error;
        if (firstErr) throw new Error(firstErr.message);

        const dedup = new Map<string, InternalCalendarRecord>();
        for (const list of [
          ownedByUserIdRes.data,
          ownedLegacyRes.data,
          memberCalsRes.data,
          unownedParentRes.data,
        ]) {
          for (const c of (list || []) as InternalCalendarRecord[]) {
            if (c.is_active !== false) {
              dedup.set(c.id, c);
            }
          }
        }
        scopedCals = Array.from(dedup.values()).sort((a, b) =>
          String(b.created_at || '').localeCompare(String(a.created_at || ''))
        );
      }

      if (scopedCals.length === 0) {
        return [];
      }

      const calIds = scopedCals.map((c) => c.id);
      const ownerIds = Array.from(
        new Set(
          scopedCals
            .map((c) => c.owner_user_id || c.owner_id || '')
            .filter((id) => Boolean(id) && isUuidString(id))
        )
      );

      const [themeRes, { data: allMembers }, { data: allDays }, { data: ownerProfiles }] = await Promise.all([
        sb
          .from('calendar_settings')
          .select('calendar_id, theme_id')
          .in('calendar_id', calIds),
        sb
          .from('calendar_members')
          .select('calendar_id, access_status, revoked_at')
          .in('calendar_id', calIds)
          .eq('access_status', 'active')
          .is('revoked_at', null),
        sb
          .from('calendar_days')
          .select('id, calendar_id, storage_path, thumbnail_path')
          .in('calendar_id', calIds),
        ownerIds.length > 0
          ? sb.from('profiles').select('id, full_name, email').in('id', ownerIds)
          : Promise.resolve({ data: [] as Array<{ id: string; full_name?: string; email?: string }> }),
      ]);

      const themeByCal = new Map<string, ThemeId>();
      if (!themeRes.error && themeRes.data) {
        for (const row of themeRes.data as Array<{ calendar_id: string; theme_id: string }>) {
          themeByCal.set(row.calendar_id, getThemePreset(row.theme_id).id);
        }
      }

      const memberCountByCal = new Map<string, number>();
      for (const m of (allMembers || []) as Array<{ calendar_id: string }>) {
        memberCountByCal.set(m.calendar_id, (memberCountByCal.get(m.calendar_id) || 0) + 1);
      }

      const ownerNameById = new Map<string, string>();
      for (const p of (ownerProfiles || []) as Array<{ id: string; full_name?: string; email?: string }>) {
        ownerNameById.set(p.id, p.full_name?.trim() || p.email || 'Calendar Owner');
      }

      const daysCountByCal = new Map<string, number>();
      const photosCountByCal = new Map<string, number>();
      const coverDayByCal = new Map<string, { id: string; thumbnail_path: string | null; storage_path: string | null }>();
      for (const d of (allDays || []) as Array<{
        id: string;
        calendar_id: string;
        storage_path: string | null;
        thumbnail_path: string | null;
      }>) {
        daysCountByCal.set(d.calendar_id, (daysCountByCal.get(d.calendar_id) || 0) + 1);
        if (d.storage_path) {
          photosCountByCal.set(d.calendar_id, (photosCountByCal.get(d.calendar_id) || 0) + 1);
          if (!coverDayByCal.has(d.calendar_id)) {
            coverDayByCal.set(d.calendar_id, d);
          }
        }
      }

      const bucket = getStorageBucketName();
      const eligibleCals: Array<{
        cal: InternalCalendarRecord;
        ownerUid: string | null;
        isOwner: boolean;
        resourceRole: ResourceRole;
        canEditContent: boolean;
        canCustomizeTheme: boolean;
        sharedMembersCount: number;
        sharingStatus: CalendarSummary['sharing_status'];
        targetPath: string | null;
      }> = [];

      for (const cal of scopedCals) {
        const mem = memberByCal.get(cal.id);
        const ownerUid = cal.owner_user_id || cal.owner_id || null;
        const isDirectOwner = Boolean(ownerUid && ownerUid === user.id);
        const isUnownedParentOrAdmin =
          !ownerUid && (user.role === 'admin' || user.role === 'parent');
        const isMemberOwner = Boolean(mem && mem.resource_role === 'owner');
        const hasEditorRole = Boolean(
          mem &&
            (mem.resource_role === 'editor' ||
              mem.can_edit_content === true ||
              ['admin', 'parent', 'editor'].includes(mem.role))
        );
        const hasMemberViewer = Boolean(mem);

        if (!isPlatformAdmin && !isDirectOwner && !isUnownedParentOrAdmin && !hasEditorRole && !hasMemberViewer) {
          continue;
        }

        const isOwner = isDirectOwner || isUnownedParentOrAdmin || isMemberOwner || (isPlatformAdmin && !ownerUid);
        const resourceRole: ResourceRole = isOwner
          ? 'owner'
          : hasEditorRole || isPlatformAdmin
          ? 'editor'
          : 'viewer';

        const canEditContent = resourceRole === 'owner' || resourceRole === 'editor' || isPlatformAdmin;
        const canCustomizeTheme =
          isOwner ||
          isPlatformAdmin ||
          Boolean(hasEditorRole && mem?.can_customize_theme === true);

        const sharedMembersCount = memberCountByCal.get(cal.id) || 0;
        const sharingStatus: CalendarSummary['sharing_status'] =
          cal.access_mode === 'public'
            ? 'public'
            : sharedMembersCount > 0
            ? 'shared'
            : 'private';

        const coverDay = coverDayByCal.get(cal.id);
        const targetPath = coverDay ? coverDay.thumbnail_path || coverDay.storage_path : null;

        eligibleCals.push({
          cal,
          ownerUid,
          isOwner,
          resourceRole,
          canEditContent,
          canCustomizeTheme,
          sharedMembersCount,
          sharingStatus,
          targetPath,
        });
      }

      const coverUrls = await Promise.all(
        eligibleCals.map(async (item) => {
          if (!item.targetPath) return null;
          const { data: signed } = await sb.storage.from(bucket).createSignedUrl(item.targetPath, 900);
          return signed?.signedUrl || null;
        })
      );

      const summaries: CalendarSummary[] = eligibleCals.map((item, idx) => {
        const { cal, ownerUid } = item;
        return {
          id: cal.id,
          owner_id: ownerUid,
          owner_user_id: ownerUid,
          owner_name: ownerUid ? ownerNameById.get(ownerUid) || 'Calendar Owner' : 'Platform Studio',
          calendar_title: cal.calendar_title,
          description: cal.description || '',
          baby_name: cal.baby_name,
          calendar_year: cal.calendar_year,
          theme_id: themeByCal.get(cal.id) || 'elegant-christmas',
          access_mode: cal.access_mode,
          cover_url: coverUrls[idx] || null,
          can_customize_theme: item.canCustomizeTheme,
          can_edit_content: item.canEditContent,
          is_owner: item.isOwner,
          resource_role: item.resourceRole,
          sharing_status: item.sharingStatus,
          shared_members_count: item.sharedMembersCount,
          days_count: daysCountByCal.get(cal.id) || cal.total_days,
          photos_count: photosCountByCal.get(cal.id) || 0,
          is_archived: Boolean(cal.is_archived),
          created_at:
            (cal.created_at as unknown) instanceof Date
              ? (cal.created_at as unknown as Date).toISOString()
              : String(cal.created_at || ''),
          updated_at:
            (cal.updated_at as unknown) instanceof Date
              ? (cal.updated_at as unknown as Date).toISOString()
              : String(cal.updated_at || cal.created_at || ''),
        };
      });
      return summaries;
    }

    const db = readLocalDb();
    const list = db.calendars && db.calendars.length > 0 ? db.calendars : [db.calendar];
    const ownerNameById = new Map<string, string>(
      (db.users || []).map((u) => [u.id, u.full_name?.trim() || u.email])
    );
    const summaries: CalendarSummary[] = [];

    for (const cal of list) {
      if (cal.is_active === false) continue;
      const mem = (db.members || []).find(
        (m) =>
          m.calendar_id === cal.id &&
          m.user_id === user.id &&
          m.access_status === 'active' &&
          !m.revoked_at
      );
      const ownerUid = cal.owner_user_id || cal.owner_id || null;
      const isDirectOwner = Boolean(ownerUid && ownerUid === user.id);
      const isUnownedParentOrAdmin =
        !ownerUid && (user.role === 'admin' || user.role === 'parent');
      const isPlatformAdmin = user.role === 'admin' || user.id === 'env-admin';
      const isMemberOwner = Boolean(mem && mem.resource_role === 'owner');
      const hasEditorRole = Boolean(
        mem &&
          (mem.resource_role === 'editor' ||
            mem.can_edit_content === true ||
            ['admin', 'parent', 'editor'].includes(mem.role))
      );
      const hasMemberViewer = Boolean(mem);

      if (!isPlatformAdmin && !isDirectOwner && !isUnownedParentOrAdmin && !hasEditorRole && !hasMemberViewer) {
        continue;
      }

      const isOwner = isDirectOwner || isUnownedParentOrAdmin || isMemberOwner || (isPlatformAdmin && !ownerUid);
      const resourceRole: ResourceRole = isOwner
        ? 'owner'
        : hasEditorRole || isPlatformAdmin
        ? 'editor'
        : 'viewer';

      const canEditContent = resourceRole === 'owner' || resourceRole === 'editor' || isPlatformAdmin;
      const canCustomizeTheme =
        isOwner ||
        isPlatformAdmin ||
        Boolean(hasEditorRole && mem?.can_customize_theme === true);

      const calDays = db.days.filter((d) => d.calendar_id === cal.id);
      const photoDays = calDays.filter((d) => Boolean(d.storage_path));
      const coverDay = photoDays[0];
      const coverUrl = coverDay
        ? signMediaUrl(
            coverDay.id,
            coverDay.thumbnail_path ? 'thumb' : 'full',
            (coverDay.thumbnail_path || coverDay.storage_path)!,
            'admin'
          )
        : null;

      const sharedMembersCount = (db.members || []).filter(
        (m) => m.calendar_id === cal.id && m.access_status === 'active' && !m.revoked_at
      ).length;
      const sharingStatus: CalendarSummary['sharing_status'] =
        cal.access_mode === 'public'
          ? 'public'
          : sharedMembersCount > 0
          ? 'shared'
          : 'private';

      const theme = db.calendarSettings?.[cal.id];
      summaries.push({
        id: cal.id,
        owner_id: ownerUid,
        owner_user_id: ownerUid,
        owner_name: ownerUid ? ownerNameById.get(ownerUid) || 'Calendar Owner' : 'Platform Studio',
        calendar_title: cal.calendar_title,
        description: cal.description || '',
        baby_name: cal.baby_name,
        calendar_year: cal.calendar_year,
        theme_id: getThemePreset(theme?.theme_id).id,
        access_mode: cal.access_mode,
        cover_url: coverUrl,
        can_customize_theme: canCustomizeTheme,
        can_edit_content: canEditContent,
        is_owner: isOwner,
        resource_role: resourceRole,
        sharing_status: sharingStatus,
        shared_members_count: sharedMembersCount,
        days_count: calDays.length || cal.total_days,
        photos_count: photoDays.length,
        is_archived: Boolean(cal.is_archived),
        created_at: cal.created_at,
        updated_at: cal.updated_at,
      });
    }
    return summaries.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }

  async createCalendar(
    input: {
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
    },
    owner: UserProfile
  ): Promise<{ calendar: CalendarSettings; theme: CalendarThemeConfig }> {
    const ownerUuid = owner.id !== 'env-admin' ? owner.id : null;
    const themeId = getThemePreset(input.theme_id).id;
    const generated = createInitialCalendarAndDays({
      ...input,
      owner_id: ownerUuid,
      theme_id: themeId,
    });

    const sb = getSupabaseAdminClient();
    if (sb) {
      const insertPayload: Record<string, unknown> = {
        owner_id: ownerUuid,
        owner_user_id: ownerUuid,
        baby_name: generated.calendar.baby_name,
        calendar_title: generated.calendar.calendar_title,
        description: generated.calendar.description || '',
        calendar_year: generated.calendar.calendar_year,
        start_date: generated.calendar.start_date,
        end_date: generated.calendar.end_date,
        timezone: generated.calendar.timezone,
        total_days: generated.calendar.total_days,
        hero_title: generated.calendar.hero_title,
        hero_subtitle: generated.calendar.hero_subtitle,
        countdown_visible: generated.calendar.countdown_visible,
        music_enabled: generated.calendar.music_enabled,
        snow_enabled: generated.calendar.snow_enabled,
        public_calendar_enabled: true,
        access_mode: 'invite',
        is_active: true,
        is_archived: false,
      };

      let ins = await sb.from('calendars').insert(insertPayload).select('*').single();
      if (
        ins.error &&
        (isMissingColumnError(ins.error, 'owner_user_id') ||
          isMissingColumnError(ins.error, 'description') ||
          isMissingColumnError(ins.error, 'is_archived'))
      ) {
        delete insertPayload.owner_user_id;
        delete insertPayload.description;
        delete insertPayload.is_archived;
        ins = await sb.from('calendars').insert(insertPayload).select('*').single();
      }
      if (ins.error && isMissingColumnError(ins.error, 'owner_id')) {
        delete insertPayload.owner_id;
        ins = await sb.from('calendars').insert(insertPayload).select('*').single();
      }
      if (ins.error || !ins.data) {
        throw new Error(ins.error?.message || 'Failed to create calendar');
      }

      const createdCal = ins.data as InternalCalendarRecord;
      const dayRows = generated.days.map((d) => ({
        calendar_id: createdCal.id,
        day_number: d.day_number,
        scheduled_date: d.scheduled_date,
        status: 'empty',
      }));
      await sb.from('calendar_days').insert(dayRows);

      const theme = await this.updateCalendarTheme(
        createdCal.id,
        buildDefaultThemeConfig(themeId, createdCal.id, ownerUuid),
        ownerUuid || undefined
      );

      await this.logActivity(createdCal.id, ownerUuid, 'calendar_created', {
        title: createdCal.calendar_title,
        themeId,
      });

      const { family_password_hash, ...rest } = createdCal;
      const cleanStart =
        typeof rest.start_date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rest.start_date)
          ? rest.start_date.slice(0, 10)
          : generated.calendar.start_date;
      const cleanEnd =
        typeof rest.end_date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rest.end_date)
          ? rest.end_date.slice(0, 10)
          : generated.calendar.end_date;
      return {
        calendar: {
          ...rest,
          start_date: cleanStart,
          end_date: cleanEnd,
          has_family_password: Boolean(family_password_hash),
        },
        theme,
      };
    }

    const db = readLocalDb();
    db.calendars = [...(db.calendars || [db.calendar]), generated.calendar];
    db.calendarSettings = {
      ...(db.calendarSettings || {}),
      [generated.calendar.id]: generated.theme,
    };
    db.days = [...db.days, ...generated.days];
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: ownerUuid,
        calendar_id: generated.calendar.id,
        action: 'calendar_created',
        details: { title: generated.calendar.calendar_title, themeId },
        created_at: new Date().toISOString(),
      },
      ...(db.activityLogs || []),
    ].slice(0, 100);
    writeLocalDb(db);

    const { family_password_hash, ...rest } = generated.calendar;
    const theme = await this.getCalendarTheme(generated.calendar.id, 'admin');
    return {
      calendar: { ...rest, has_family_password: Boolean(family_password_hash) },
      theme,
    };
  }

  async updateCalendarLifecycle(
    calendarId: string,
    updates: { calendar_title?: string; description?: string; is_archived?: boolean },
    actorUserId?: string
  ): Promise<CalendarSettings> {
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const patch: Record<string, unknown> = {};
      if (updates.calendar_title !== undefined) patch.calendar_title = updates.calendar_title.trim();
      if (updates.description !== undefined) patch.description = updates.description;
      if (updates.is_archived !== undefined) patch.is_archived = Boolean(updates.is_archived);
      let updated: InternalCalendarRecord | null = null;
      let updateErr: { message?: string } | null = null;
      const updRes = await sb
        .from('calendars')
        .update(patch)
        .eq('id', cal.id)
        .select('*')
        .single();
      if (
        updRes.error &&
        (isMissingColumnError(updRes.error, 'description') ||
          isMissingColumnError(updRes.error, 'is_archived'))
      ) {
        const fallbackPatch: Record<string, unknown> = {};
        if (patch.calendar_title !== undefined) fallbackPatch.calendar_title = patch.calendar_title;
        if (Object.keys(fallbackPatch).length > 0) {
          const fallbackRes = await sb
            .from('calendars')
            .update(fallbackPatch)
            .eq('id', cal.id)
            .select('*')
            .single();
          updated = (fallbackRes.data as InternalCalendarRecord | null) ?? null;
          updateErr = fallbackRes.error;
        } else {
          updated = cal;
        }
      } else {
        updated = (updRes.data as InternalCalendarRecord | null) ?? null;
        updateErr = updRes.error;
      }
      if (updateErr || !updated) throw new Error(updateErr?.message || 'Failed to update calendar');
      await this.logActivity(cal.id, actorUserId || null, 'calendar_updated', patch);
      const { family_password_hash, ...rest } = updated;
      return { ...rest, has_family_password: Boolean(family_password_hash) };
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    if (updates.calendar_title !== undefined) cal.calendar_title = updates.calendar_title.trim();
    if (updates.description !== undefined) cal.description = updates.description;
    if (updates.is_archived !== undefined) cal.is_archived = Boolean(updates.is_archived);
    cal.updated_at = now;
    writeLocalDb(db);
    const { family_password_hash, ...rest } = cal;
    return { ...rest, has_family_password: Boolean(family_password_hash) };
  }

  async deleteCalendar(calendarId: string, actorUserId?: string): Promise<void> {
    const ownerUserId = await resolveResourceOwnerUserId('calendar', calendarId, actorUserId);
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const { data: days } = await sb
        .from('calendar_days')
        .select('storage_path, thumbnail_path, original_path, image_variants')
        .eq('calendar_id', cal.id);
      const paths: string[] = [];
      for (const d of (days || []) as Array<{
        storage_path: string | null;
        thumbnail_path: string | null;
        original_path?: string | null;
        image_variants?: StoredImageVariantsMap | null;
      }>) {
        if (d.storage_path) paths.push(d.storage_path);
        if (d.thumbnail_path) paths.push(d.thumbnail_path);
        if (d.original_path) paths.push(d.original_path);
        paths.push(...extractVariantPaths(d.image_variants));
      }
      const { record: themeRec } = await this.getInternalThemeRecord(cal.id);
      for (const p of [
        cal.background_audio_path,
        themeRec.background_image_path,
        themeRec.background_image_fallback_path,
        themeRec.background_image_mobile_variant_path,
        themeRec.mobile_background_image_path,
        themeRec.mobile_background_image_fallback_path,
      ]) {
        if (p) paths.push(p);
      }
      const { data: calMediaAssets } = await sb
        .from('media_assets')
        .select('storage_path, thumbnail_path, original_path, image_variants')
        .eq('resource_type', 'calendar')
        .eq('resource_id', cal.id);
      for (const ma of (calMediaAssets || []) as Array<{
        storage_path?: string | null;
        thumbnail_path?: string | null;
        original_path?: string | null;
        image_variants?: StoredImageVariantsMap | null;
      }>) {
        if (ma.storage_path) paths.push(ma.storage_path);
        if (ma.thumbnail_path) paths.push(ma.thumbnail_path);
        if (ma.original_path) paths.push(ma.original_path);
        paths.push(...extractVariantPaths(ma.image_variants));
      }
      const { error } = await sb.from('calendars').delete().eq('id', cal.id);
      if (error) throw new Error(error.message);
      await sb.from('media_assets').delete().eq('resource_type', 'calendar').eq('resource_id', cal.id);
      if (paths.length > 0) {
        await removeStoragePathsWithQuotaAccount({ paths, ownerUserIdHint: ownerUserId });
      }
      return;
    }

    const db = readLocalDb();
    const list = db.calendars && db.calendars.length > 0 ? db.calendars : [db.calendar];
    const target = list.find((c) => c.id === calendarId);
    if (!target) throw new Error('Calendar not found.');
    if (list.length <= 1) {
      throw new Error('Cannot delete the only remaining calendar. Archive it or create another first.');
    }

    const paths: string[] = [];
    if (target.background_audio_path) paths.push(target.background_audio_path);
    const themeSettings = db.calendarSettings?.[calendarId];
    if (themeSettings) {
      for (const p of [
        themeSettings.background_image_path,
        themeSettings.background_image_fallback_path,
        themeSettings.background_image_mobile_variant_path,
        themeSettings.mobile_background_image_path,
        themeSettings.mobile_background_image_fallback_path,
      ]) {
        if (p) paths.push(p);
      }
    }
    const calDays = db.days.filter((d) => d.calendar_id === calendarId);
    for (const d of calDays) {
      for (const p of [
        d.storage_path,
        d.thumbnail_path,
        d.original_path,
        ...extractVariantPaths(d.image_variants),
      ]) {
        if (p) paths.push(p);
      }
    }
    for (const ma of (db.mediaAssets || []).filter(
      (a) => a.resource_type === 'calendar' && a.resource_id === calendarId
    )) {
      if (ma.storage_path) paths.push(String(ma.storage_path));
      if (ma.thumbnail_path) paths.push(String(ma.thumbnail_path));
      if (ma.original_path) paths.push(String(ma.original_path));
      paths.push(...extractVariantPaths(ma.image_variants as StoredImageVariantsMap | undefined));
    }

    db.calendars = list.filter((c) => c.id !== calendarId);
    db.days = db.days.filter((d) => d.calendar_id !== calendarId);
    if (db.calendarSettings) delete db.calendarSettings[calendarId];
    db.mediaAssets = (db.mediaAssets || []).filter(
      (a) => !(a.resource_type === 'calendar' && a.resource_id === calendarId)
    );
    db.familyInvitations = (db.familyInvitations || []).filter((i) => i.calendar_id !== calendarId);
    db.members = (db.members || []).filter((m) => m.calendar_id !== calendarId);
    db.activityLogs = (db.activityLogs || []).filter((a) => a.calendar_id !== calendarId);
    writeLocalDb(db);

    if (paths.length > 0) {
      await removeStoragePathsWithQuotaAccount({ paths, ownerUserIdHint: ownerUserId });
    }
  }

  async transferCalendarOwnership(
    calendarId: string,
    targetIdentifier: string,
    actorUser: UserProfile
  ): Promise<CalendarSettings> {
    const rawTarget = targetIdentifier.trim();
    const cleanTarget = rawTarget.toLowerCase();
    if (!cleanTarget) throw new Error('Target user email or ID is required.');

    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const profileQuery = isUuidString(rawTarget)
        ? sb.from('profiles').select('id, email, full_name').eq('id', rawTarget).limit(1).maybeSingle()
        : sb.from('profiles').select('id, email, full_name').ilike('email', cleanTarget).limit(1).maybeSingle();
      const { data: targetProfile } = await profileQuery;
      if (!targetProfile) {
        throw new Error('Recipient account not found. They must have a registered account first.');
      }

      const prevOwnerId = cal.owner_user_id || cal.owner_id || null;
      const { data: updated, error } = await sb
        .from('calendars')
        .update({ owner_id: targetProfile.id, owner_user_id: targetProfile.id })
        .eq('id', cal.id)
        .select('*')
        .single();
      if (error || !updated) throw new Error(error?.message || 'Failed to transfer ownership');

      await sb
        .from('calendar_settings')
        .update({ owner_id: targetProfile.id })
        .eq('calendar_id', cal.id);

      await sb
        .from('calendar_members')
        .delete()
        .eq('calendar_id', cal.id)
        .eq('user_id', targetProfile.id);

      if (prevOwnerId && prevOwnerId !== targetProfile.id && isUuidString(prevOwnerId)) {
        const { data: existingPrevMember } = await sb
          .from('calendar_members')
          .select('id')
          .eq('calendar_id', cal.id)
          .eq('user_id', prevOwnerId)
          .maybeSingle();

        const prevOwnerFields = {
          calendar_id: cal.id,
          user_id: prevOwnerId,
          member_name: actorUser.full_name || actorUser.email,
          member_email: actorUser.email,
          role: 'editor',
          resource_role: 'editor',
          can_edit_content: true,
          can_customize_theme: true,
          access_status: 'active',
          revoked_at: null,
        };

        if (existingPrevMember?.id) {
          await sb.from('calendar_members').update(prevOwnerFields).eq('id', existingPrevMember.id);
        } else {
          await sb.from('calendar_members').insert(prevOwnerFields);
        }
      }

      await transferResourceStorageOwner({
        resourceType: 'calendar',
        resourceId: cal.id,
        newOwnerUserId: targetProfile.id,
      }).catch(() => {});

      await this.logActivity(cal.id, actorUser.id, 'calendar_ownership_transferred', {
        newOwnerId: targetProfile.id,
        newOwnerEmail: targetProfile.email,
      });

      const { family_password_hash, ...rest } = updated as InternalCalendarRecord;
      return { ...rest, has_family_password: Boolean(family_password_hash) };
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const targetUser = (db.users || []).find(
      (u) => u.id === targetIdentifier.trim() || u.email.toLowerCase() === cleanTarget
    );
    if (!targetUser) {
      throw new Error('Recipient account not found. They must have a registered account first.');
    }

    const prevOwnerId = cal.owner_user_id || cal.owner_id || null;
    cal.owner_id = targetUser.id;
    cal.owner_user_id = targetUser.id;
    cal.updated_at = new Date().toISOString();
    if (db.calendarSettings?.[cal.id]) {
      db.calendarSettings[cal.id].owner_id = targetUser.id;
    }

    if (prevOwnerId && prevOwnerId !== targetUser.id) {
      const existingPrev = (db.members || []).find(
        (m) => m.calendar_id === cal.id && m.user_id === prevOwnerId && !m.revoked_at
      );
      if (!existingPrev) {
        db.members = [
          ...(db.members || []),
          {
            id: crypto.randomUUID(),
            calendar_id: cal.id,
            user_id: prevOwnerId,
            invitation_id: null,
            member_name: actorUser.full_name || actorUser.email,
            member_email: actorUser.email,
            role: 'editor',
            resource_role: 'editor',
            can_edit_content: true,
            can_customize_theme: true,
            access_status: 'active',
            last_access_at: new Date().toISOString(),
            revoked_at: null,
            created_at: new Date().toISOString(),
          },
        ];
      }
    }

    // Remove redundant viewer membership for new owner if any
    db.members = (db.members || []).filter(
      (m) => !(m.calendar_id === cal.id && m.user_id === targetUser.id)
    );

    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: actorUser.id !== 'env-admin' ? actorUser.id : null,
        calendar_id: cal.id,
        action: 'calendar_ownership_transferred',
        details: { newOwnerId: targetUser.id, newOwnerEmail: targetUser.email },
        created_at: new Date().toISOString(),
      },
      ...(db.activityLogs || []),
    ].slice(0, 100);
    writeLocalDb(db);

    const { family_password_hash, ...rest } = cal;
    return { ...rest, has_family_password: Boolean(family_password_hash) };
  }

  // ---------------------------------------------------------------------------
  // Theme & Custom Background Configuration (Per-Calendar, Private Signed URLs)
  // ---------------------------------------------------------------------------
  private async signThemeRecord(
    record: InternalThemeRecord,
    scope: 'public' | 'admin'
  ): Promise<CalendarThemeConfig> {
    let background_image_url: string | null = null;
    let background_fallback_url: string | null = null;
    let background_mobile_variant_url: string | null = null;
    let mobile_background_image_url: string | null = null;
    let mobile_background_fallback_url: string | null = null;

    const sb = getSupabaseAdminClient();
    if (sb) {
      const bucket = getStorageBucketName();
      const sign = async (p: string | null | undefined) => {
        if (!p) return null;
        const { data } = await sb.storage.from(bucket).createSignedUrl(p, 900);
        return data?.signedUrl || null;
      };
      [
        background_image_url,
        background_fallback_url,
        background_mobile_variant_url,
        mobile_background_image_url,
        mobile_background_fallback_url,
      ] = await Promise.all([
        sign(record.background_image_path),
        sign(record.background_image_fallback_path),
        sign(record.background_image_mobile_variant_path),
        sign(record.mobile_background_image_path),
        sign(record.mobile_background_image_fallback_path),
      ]);
    } else {
      const cid = record.calendar_id;
      if (record.background_image_path) {
        background_image_url = signBackgroundMediaUrl(
          cid,
          'desktop-webp',
          record.background_image_path,
          scope
        );
      }
      if (record.background_image_fallback_path) {
        background_fallback_url = signBackgroundMediaUrl(
          cid,
          'desktop-fallback',
          record.background_image_fallback_path,
          scope
        );
      }
      if (record.background_image_mobile_variant_path) {
        background_mobile_variant_url = signBackgroundMediaUrl(
          cid,
          'desktop-mobile',
          record.background_image_mobile_variant_path,
          scope
        );
      }
      if (record.mobile_background_image_path) {
        mobile_background_image_url = signBackgroundMediaUrl(
          cid,
          'mobile-webp',
          record.mobile_background_image_path,
          scope
        );
      }
      if (record.mobile_background_image_fallback_path) {
        mobile_background_fallback_url = signBackgroundMediaUrl(
          cid,
          'mobile-fallback',
          record.mobile_background_image_fallback_path,
          scope
        );
      }
    }

    const {
      background_image_path,
      background_image_fallback_path,
      background_image_mobile_variant_path: _mv,
      mobile_background_image_path,
      mobile_background_image_fallback_path: _mf,
      ...safeFields
    } = record;

    return mergeThemeConfig(
      {
        ...safeFields,
        background_image_url,
        background_fallback_url: background_fallback_url || background_image_url,
        background_mobile_variant_url:
          background_mobile_variant_url || background_image_url,
        mobile_background_image_url,
        mobile_background_fallback_url:
          mobile_background_fallback_url || mobile_background_image_url,
        has_desktop_image: Boolean(background_image_path),
        has_mobile_image: Boolean(mobile_background_image_path),
      },
      record.calendar_id
    );
  }

  private async getInternalThemeRecord(
    calendarId?: string
  ): Promise<{ cal: InternalCalendarRecord; record: InternalThemeRecord }> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const res = await sb
        .from('calendar_settings')
        .select('*')
        .eq('calendar_id', cal.id)
        .maybeSingle();

      if (!res.error && res.data) {
        return { cal, record: res.data as InternalThemeRecord };
      }

      if (res.error && isMissingRelationError(res.error)) {
        const fallback = await sb
          .from('settings')
          .select('setting_value')
          .eq('calendar_id', cal.id)
          .eq('setting_key', 'theme_config')
          .maybeSingle();
        if (!fallback.error && fallback.data?.setting_value) {
          const val = fallback.data.setting_value as Partial<InternalThemeRecord>;
          const def = buildInternalThemeFromDefaults(
            cal.id,
            getThemePreset(val.theme_id).id,
            cal.owner_id ?? null
          );
          return { cal, record: { ...def, ...val, calendar_id: cal.id } };
        }
        return {
          cal,
          record: buildInternalThemeFromDefaults(
            cal.id,
            'elegant-christmas',
            cal.owner_id ?? null
          ),
        };
      }

      if (res.error) throw new Error(res.error.message);

      // Check legacy pre-006 settings table before creating default theme row
      let fallbackThemeId: ThemeId = 'elegant-christmas';
      let fallbackPartial: Partial<InternalThemeRecord> | null = null;
      const legacyTheme = await sb
        .from('settings')
        .select('setting_value')
        .eq('calendar_id', cal.id)
        .eq('setting_key', 'theme_config')
        .maybeSingle();
      if (!legacyTheme.error && legacyTheme.data?.setting_value) {
        fallbackPartial = legacyTheme.data.setting_value as Partial<InternalThemeRecord>;
        fallbackThemeId = getThemePreset(fallbackPartial.theme_id).id;
      }

      // Seed initial calendar_settings row atomically on first read (race-safe)
      const ownerForTheme = cal.owner_user_id ?? cal.owner_id ?? null;
      const baseDefault = buildInternalThemeFromDefaults(cal.id, fallbackThemeId, ownerForTheme);
      const initial: InternalThemeRecord = fallbackPartial
        ? { ...baseDefault, ...fallbackPartial, calendar_id: cal.id, owner_id: ownerForTheme }
        : baseDefault;

      await sb
        .from('calendar_settings')
        .upsert(
          {
            calendar_id: cal.id,
            owner_id: ownerForTheme,
            theme_id: initial.theme_id,
            background_type: initial.background_type,
            background_preset_id: initial.background_preset_id,
            use_same_background_on_mobile: initial.use_same_background_on_mobile,
            background_color: initial.background_color,
            gradient_settings: initial.gradient_settings,
            background_position: initial.background_position,
            background_overlay: initial.background_overlay,
            background_effects: initial.background_effects,
            typography_settings: initial.typography_settings,
            tile_settings: initial.tile_settings,
            custom_design_settings: initial.custom_design_settings,
          },
          { onConflict: 'calendar_id', ignoreDuplicates: true }
        );

      const { data: seededRow } = await sb
        .from('calendar_settings')
        .select('*')
        .eq('calendar_id', cal.id)
        .maybeSingle();

      return { cal, record: (seededRow as InternalThemeRecord) || initial };
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const existing = db.calendarSettings?.[cal.id];
    if (existing) {
      return { cal, record: existing };
    }
    const created = buildInternalThemeFromDefaults(
      cal.id,
      'elegant-christmas',
      cal.owner_id ?? null
    );
    db.calendarSettings = { ...(db.calendarSettings || {}), [cal.id]: created };
    writeLocalDb(db);
    return { cal, record: created };
  }

  async getCalendarTheme(
    calendarId?: string,
    scope: 'public' | 'admin' = 'admin'
  ): Promise<CalendarThemeConfig> {
    const { record } = await this.getInternalThemeRecord(calendarId);
    return this.signThemeRecord(record, scope);
  }

  async updateCalendarTheme(
    calendarId: string | undefined,
    updates: Partial<CalendarThemeConfig>,
    actorUserId?: string
  ): Promise<CalendarThemeConfig> {
    const { cal, record } = await this.getInternalThemeRecord(calendarId);
    const mergedSafe = mergeThemeConfig(
      {
        ...record,
        ...updates,
        calendar_id: cal.id,
        theme_id: getThemePreset(updates.theme_id ?? record.theme_id).id,
        gradient_settings: {
          ...record.gradient_settings,
          ...(updates.gradient_settings || {}),
        },
        background_position: {
          ...record.background_position,
          ...(updates.background_position || {}),
        },
        background_overlay: {
          ...record.background_overlay,
          ...(updates.background_overlay || {}),
        },
        background_effects: {
          ...record.background_effects,
          ...(updates.background_effects || {}),
        },
        typography_settings: {
          ...record.typography_settings,
          ...(updates.typography_settings || {}),
        },
        tile_settings: {
          ...record.tile_settings,
          ...(updates.tile_settings || {}),
        },
        custom_design_settings: {
          ...record.custom_design_settings,
          ...(updates.custom_design_settings || {}),
        },
      },
      cal.id
    );

    const nextRecord: InternalThemeRecord = {
      ...record,
      theme_id: mergedSafe.theme_id,
      background_type: mergedSafe.background_type,
      background_preset_id: mergedSafe.background_preset_id,
      use_same_background_on_mobile: mergedSafe.use_same_background_on_mobile,
      background_color: mergedSafe.background_color,
      gradient_settings: mergedSafe.gradient_settings,
      background_position: mergedSafe.background_position,
      background_overlay: mergedSafe.background_overlay,
      background_effects: mergedSafe.background_effects,
      typography_settings: mergedSafe.typography_settings,
      tile_settings: mergedSafe.tile_settings,
      custom_design_settings: mergedSafe.custom_design_settings,
      updated_at: new Date().toISOString(),
    };

    const sb = getSupabaseAdminClient();
    if (sb) {
      const dbPayload = {
        calendar_id: cal.id,
        owner_id: cal.owner_id ?? null,
        theme_id: nextRecord.theme_id,
        background_type: nextRecord.background_type,
        background_preset_id: nextRecord.background_preset_id,
        use_same_background_on_mobile: nextRecord.use_same_background_on_mobile,
        background_color: nextRecord.background_color,
        gradient_settings: nextRecord.gradient_settings,
        background_position: nextRecord.background_position,
        background_overlay: nextRecord.background_overlay,
        background_effects: nextRecord.background_effects,
        typography_settings: nextRecord.typography_settings,
        tile_settings: nextRecord.tile_settings,
        custom_design_settings: nextRecord.custom_design_settings,
      };

      const res = await sb
        .from('calendar_settings')
        .upsert(dbPayload, { onConflict: 'calendar_id' })
        .select('*')
        .single();

      if (res.error && isMissingRelationError(res.error)) {
        await sb.from('settings').upsert(
          {
            calendar_id: cal.id,
            setting_key: 'theme_config',
            setting_value: nextRecord,
          },
          { onConflict: 'calendar_id,setting_key' }
        );
      } else if (res.error) {
        throw new Error(res.error.message);
      } else if (res.data) {
        Object.assign(nextRecord, res.data);
      }

      if (updates.background_effects?.snow !== undefined) {
        await sb
          .from('calendars')
          .update({ snow_enabled: Boolean(nextRecord.background_effects.snow && nextRecord.background_effects.enabled) })
          .eq('id', cal.id);
      }

      await this.logActivity(cal.id, actorUserId || null, 'theme_updated', {
        themeId: nextRecord.theme_id,
        backgroundType: nextRecord.background_type,
      });

      return this.signThemeRecord(nextRecord, 'admin');
    }

    const db = readLocalDb();
    db.calendarSettings = { ...(db.calendarSettings || {}), [cal.id]: nextRecord };
    const localCal = this.resolveLocalCalendar(db, cal.id);
    if (updates.background_effects?.snow !== undefined) {
      localCal.snow_enabled = Boolean(
        nextRecord.background_effects.snow && nextRecord.background_effects.enabled
      );
    }
    localCal.updated_at = nextRecord.updated_at;
    writeLocalDb(db);
    await this.logActivity(cal.id, actorUserId || null, 'theme_updated', {
      themeId: nextRecord.theme_id,
      backgroundType: nextRecord.background_type,
    });
    return this.signThemeRecord(nextRecord, 'admin');
  }

  async resetCalendarTheme(
    calendarId: string | undefined,
    themeId?: ThemeId,
    actorUserId?: string
  ): Promise<CalendarThemeConfig> {
    const { cal, record } = await this.getInternalThemeRecord(calendarId);
    const targetTheme = getThemePreset(themeId || record.theme_id).id;
    const defaults = buildDefaultThemeConfig(targetTheme, cal.id, cal.owner_id ?? null);
    return this.updateCalendarTheme(
      cal.id,
      {
        ...defaults,
        use_same_background_on_mobile: true,
      },
      actorUserId
    );
  }

  async uploadCalendarBackground(
    calendarId: string | undefined,
    device: 'desktop' | 'mobile',
    rawBuffer: Buffer,
    actorUserId?: string
  ): Promise<CalendarThemeConfig> {
    const { cal, record } = await this.getInternalThemeRecord(calendarId);
    const ownerUserId = await resolveResourceOwnerUserId('calendar', cal.id, actorUserId);
    const { webpBuffer, fallbackBuffer, mobileVariantBuffer } =
      await processBackgroundImageBuffers(rawBuffer, device);

    const ownerSeg = cal.owner_id || (actorUserId && actorUserId !== 'env-admin' ? actorUserId : 'shared');
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    const baseDir = `backgrounds/${ownerSeg}/${cal.id}`;

    const webpPath = `${baseDir}/${device}-${uniqueSuffix}.webp`;
    const fallbackPath = `${baseDir}/${device}-${uniqueSuffix}.jpg`;
    const mobileVariantPath =
      device === 'desktop' && mobileVariantBuffer
        ? `${baseDir}/desktop-mobile-${uniqueSuffix}.webp`
        : null;

    const oldPaths = (
      device === 'desktop'
        ? [
            record.background_image_path,
            record.background_image_fallback_path,
            record.background_image_mobile_variant_path,
          ]
        : [
            record.mobile_background_image_path,
            record.mobile_background_image_fallback_path,
          ]
    ).filter(Boolean) as string[];

    const newObjects: StorageLedgerObjectInput[] = [
      {
        objectKey: webpPath,
        objectType: 'image',
        variantRole: `background_${device}_webp`,
        mimeType: 'image/webp',
        sizeBytes: webpBuffer.length,
        isOriginal: true,
        isDerivative: false,
      },
      {
        objectKey: fallbackPath,
        objectType: 'image',
        variantRole: `background_${device}_fallback`,
        mimeType: 'image/jpeg',
        sizeBytes: fallbackBuffer.length,
        isOriginal: false,
        isDerivative: true,
        parentObjectKey: webpPath,
      },
    ];
    if (mobileVariantPath && mobileVariantBuffer) {
      newObjects.push({
        objectKey: mobileVariantPath,
        objectType: 'image',
        variantRole: 'background_desktop_mobile_variant',
        mimeType: 'image/webp',
        sizeBytes: mobileVariantBuffer.length,
        isOriginal: false,
        isDerivative: true,
        parentObjectKey: webpPath,
      });
    }
    const expectedBytes = newObjects.reduce((acc, o) => acc + o.sizeBytes, 0);
    const reservation = await reserveStorageQuota({
      ownerUserId,
      uploadedByUserId: actorUserId || ownerUserId,
      expectedBytes,
    });

    const uploadedKeys: string[] = [];
    const sb = getSupabaseAdminClient();
    try {
      if (sb) {
        const bucket = getStorageBucketName();
        await ensurePrivateStorageBucket(sb, bucket);

        const { error: e1 } = await sb.storage
          .from(bucket)
          .upload(webpPath, webpBuffer, { contentType: 'image/webp', upsert: false });
        if (e1) throw new Error(e1.message);
        uploadedKeys.push(webpPath);

        const { error: e2 } = await sb.storage
          .from(bucket)
          .upload(fallbackPath, fallbackBuffer, { contentType: 'image/jpeg', upsert: false });
        if (e2) throw new Error(e2.message);
        uploadedKeys.push(fallbackPath);

        if (mobileVariantPath && mobileVariantBuffer) {
          const { error: e3 } = await sb.storage
            .from(bucket)
            .upload(mobileVariantPath, mobileVariantBuffer, { contentType: 'image/webp', upsert: false });
          if (e3) throw new Error(e3.message);
          uploadedKeys.push(mobileVariantPath);
        }

        const nextRecord: InternalThemeRecord = {
          ...record,
          background_type: 'image',
          ...(device === 'desktop'
            ? {
                background_image_path: webpPath,
                background_image_fallback_path: fallbackPath,
                background_image_mobile_variant_path: mobileVariantPath,
              }
            : {
                mobile_background_image_path: webpPath,
                mobile_background_image_fallback_path: fallbackPath,
                use_same_background_on_mobile: false,
              }),
          updated_at: new Date().toISOString(),
        };

        const patchFields =
          device === 'desktop'
            ? {
                background_type: 'image',
                background_image_path: webpPath,
                background_image_fallback_path: fallbackPath,
                background_image_mobile_variant_path: mobileVariantPath,
              }
            : {
                background_type: 'image',
                mobile_background_image_path: webpPath,
                mobile_background_image_fallback_path: fallbackPath,
                use_same_background_on_mobile: false,
              };

        const res = await sb
          .from('calendar_settings')
          .upsert({ calendar_id: cal.id, owner_id: cal.owner_id ?? null, ...patchFields }, { onConflict: 'calendar_id' })
          .select('*')
          .single();

        if (res.error && isMissingRelationError(res.error)) {
          await sb.from('settings').upsert(
            {
              calendar_id: cal.id,
              setting_key: 'theme_config',
              setting_value: nextRecord,
            },
            { onConflict: 'calendar_id,setting_key' }
          );
        } else if (res.error) {
          throw new Error(res.error.message);
        } else if (res.data) {
          Object.assign(nextRecord, res.data);
        }

        await commitStorageReservation({
          reservationId: reservation.reservationId,
          ownerUserId,
          uploadedByUserId: actorUserId || ownerUserId,
          resourceType: 'calendar',
          resourceId: cal.id,
          objects: newObjects,
          verifyStoredSizes: true,
        });

        if (oldPaths.length > 0) {
          await removeStoragePathsWithQuotaAccount({ paths: oldPaths, ownerUserIdHint: ownerUserId });
        }

        await this.logActivity(cal.id, actorUserId || null, 'background_uploaded', { device });
        return this.signThemeRecord(nextRecord, 'admin');
      }

      const writeFileRel = (rel: string, buf: Buffer) => {
        const abs = resolveSafeUploadPath(rel);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, buf);
        uploadedKeys.push(rel);
      };

      writeFileRel(webpPath, webpBuffer);
      writeFileRel(fallbackPath, fallbackBuffer);
      if (mobileVariantPath && mobileVariantBuffer) {
        writeFileRel(mobileVariantPath, mobileVariantBuffer);
      }

      const db = readLocalDb();
      const current = db.calendarSettings?.[cal.id] || record;
      const updatedRecord: InternalThemeRecord = {
        ...current,
        background_type: 'image',
        ...(device === 'desktop'
          ? {
              background_image_path: webpPath,
              background_image_fallback_path: fallbackPath,
              background_image_mobile_variant_path: mobileVariantPath,
            }
          : {
              mobile_background_image_path: webpPath,
              mobile_background_image_fallback_path: fallbackPath,
              use_same_background_on_mobile: false,
            }),
        updated_at: new Date().toISOString(),
      };
      db.calendarSettings = { ...(db.calendarSettings || {}), [cal.id]: updatedRecord };
      writeLocalDb(db);

      await commitStorageReservation({
        reservationId: reservation.reservationId,
        ownerUserId,
        uploadedByUserId: actorUserId || ownerUserId,
        resourceType: 'calendar',
        resourceId: cal.id,
        objects: newObjects,
        verifyStoredSizes: true,
      });

      if (oldPaths.length > 0) {
        await removeStoragePathsWithQuotaAccount({ paths: oldPaths, ownerUserIdHint: ownerUserId });
      }

      await this.logActivity(cal.id, actorUserId || null, 'background_uploaded', { device });
      return this.signThemeRecord(updatedRecord, 'admin');
    } catch (err) {
      if (uploadedKeys.length > 0) {
        await removeStoragePathsWithQuotaAccount({ paths: uploadedKeys, ownerUserIdHint: ownerUserId }).catch(() => {});
      }
      await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
      throw err;
    }
  }

  async deleteCalendarBackground(
    calendarId: string | undefined,
    device: 'desktop' | 'mobile',
    actorUserId?: string
  ): Promise<CalendarThemeConfig> {
    const { cal, record } = await this.getInternalThemeRecord(calendarId);
    const ownerUserId = await resolveResourceOwnerUserId('calendar', cal.id, actorUserId);
    const oldPaths = (
      device === 'desktop'
        ? [
            record.background_image_path,
            record.background_image_fallback_path,
            record.background_image_mobile_variant_path,
          ]
        : [
            record.mobile_background_image_path,
            record.mobile_background_image_fallback_path,
          ]
    ).filter(Boolean) as string[];

    const sb = getSupabaseAdminClient();
    if (sb) {
      const nextRecord: InternalThemeRecord = {
        ...record,
        ...(device === 'desktop'
          ? {
              background_image_path: null,
              background_image_fallback_path: null,
              background_image_mobile_variant_path: null,
              background_type:
                record.background_type === 'image' ? 'theme' : record.background_type,
            }
          : {
              mobile_background_image_path: null,
              mobile_background_image_fallback_path: null,
              use_same_background_on_mobile: true,
            }),
        updated_at: new Date().toISOString(),
      };

      const patchFields =
        device === 'desktop'
          ? {
              background_image_path: null,
              background_image_fallback_path: null,
              background_image_mobile_variant_path: null,
              background_type: nextRecord.background_type,
            }
          : {
              mobile_background_image_path: null,
              mobile_background_image_fallback_path: null,
              use_same_background_on_mobile: true,
            };

      const res = await sb
        .from('calendar_settings')
        .update(patchFields)
        .eq('calendar_id', cal.id)
        .select('*')
        .maybeSingle();

      if (res.error && isMissingRelationError(res.error)) {
        await sb.from('settings').upsert(
          {
            calendar_id: cal.id,
            setting_key: 'theme_config',
            setting_value: nextRecord,
          },
          { onConflict: 'calendar_id,setting_key' }
        );
      } else if (res.data) {
        Object.assign(nextRecord, res.data);
      }
      if (oldPaths.length > 0) {
        await removeStoragePathsWithQuotaAccount({ paths: oldPaths, ownerUserIdHint: ownerUserId });
      }
      return this.signThemeRecord(nextRecord, 'admin');
    }

    const db = readLocalDb();
    const current = db.calendarSettings?.[cal.id] || record;
    const nextRecord: InternalThemeRecord = {
      ...current,
      ...(device === 'desktop'
        ? {
            background_image_path: null,
            background_image_fallback_path: null,
            background_image_mobile_variant_path: null,
            background_type:
              current.background_type === 'image' ? 'theme' : current.background_type,
          }
        : {
            mobile_background_image_path: null,
            mobile_background_image_fallback_path: null,
            use_same_background_on_mobile: true,
          }),
      updated_at: new Date().toISOString(),
    };
    db.calendarSettings = { ...(db.calendarSettings || {}), [cal.id]: nextRecord };
    writeLocalDb(db);
    if (oldPaths.length > 0) {
      await removeStoragePathsWithQuotaAccount({ paths: oldPaths, ownerUserIdHint: ownerUserId });
    }
    await this.logActivity(cal.id, actorUserId || null, 'background_deleted', { device });
    return this.signThemeRecord(nextRecord, 'admin');
  }

  async getBackgroundMediaFilePath(
    calendarId: string,
    variant: BackgroundMediaVariant
  ): Promise<string | null> {
    const { record } = await this.getInternalThemeRecord(calendarId);
    switch (variant) {
      case 'desktop-webp':
        return record.background_image_path;
      case 'desktop-fallback':
        return record.background_image_fallback_path;
      case 'desktop-mobile':
        return record.background_image_mobile_variant_path || record.background_image_path;
      case 'mobile-webp':
        return record.mobile_background_image_path;
      case 'mobile-fallback':
        return record.mobile_background_image_fallback_path;
      default:
        return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Private Family Invitations & Member Access Verification (Calendar + Memory Wall)
  // ---------------------------------------------------------------------------
  async previewInvitation(rawToken: string): Promise<InvitationPreviewResponse> {
    const cleanToken = rawToken.trim();
    const tokenHash = sha256Hex(cleanToken);
    const sb = getSupabaseAdminClient();

    if (sb) {
      const { data: inv, error } = await sb
        .from('family_invitations')
        .select('*')
        .eq('token_hash', tokenHash)
        .maybeSingle();

      if (error) {
        throw new Error(error.message || 'Unable to verify invitation.');
      }

      if (!inv) {
        return {
          valid: false,
          reason: 'invalid',
          resource_type: 'calendar',
          resource_id: '',
          resource_title: 'Private Family Invitation',
          invited_role: 'viewer',
          invited_name: '',
          calendar_title: 'STORYNORA',
          baby_name: '',
          calendar_year: new Date().getFullYear(),
          expires_at: null,
          max_uses: null,
          is_unlimited: false,
        };
      }

      const invExpId = (inv as { experience_id?: string | null }).experience_id || null;
      const resourceType: ResourceType =
        inv.resource_type === 'experience' || invExpId
          ? 'experience'
          : inv.resource_type === 'memory_wall' || inv.memory_wall_id
          ? 'memory_wall'
          : 'calendar';
      const invitedRole: 'viewer' | 'editor' = inv.invited_role === 'editor' ? 'editor' : 'viewer';

      const resourceId = inv.calendar_id || inv.memory_wall_id || invExpId || '';
      const neutralTitle =
        resourceType === 'experience'
          ? 'Private Family Keepsake Experience'
          : resourceType === 'memory_wall'
          ? 'Private Family Memory Wall'
          : 'Private Family Advent Calendar';

      const isUnlimited = inv.max_uses === null || inv.max_uses === undefined;
      let reason: InvitationPreviewResponse['reason'] = 'valid';
      if (inv.revoked_at || inv.status === 'revoked') {
        reason = 'revoked';
      } else if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) {
        reason = 'expired';
      } else if (!isUnlimited && inv.use_count >= inv.max_uses) {
        reason = 'exhausted';
      }

      return {
        valid: reason === 'valid',
        reason,
        resource_type: resourceType,
        resource_id: resourceId,
        resource_title: neutralTitle,
        invited_role: invitedRole,
        invited_name: inv.invited_name || '',
        calendar_title: 'STORYNORA',
        ...(resourceType === 'memory_wall' ? { memory_wall_title: 'Private Family Memory Wall' } : {}),
        baby_name: '',
        calendar_year: new Date().getFullYear(),
        expires_at: inv.expires_at,
        max_uses: isUnlimited ? null : inv.max_uses,
        is_unlimited: isUnlimited,
      };
    }

    const db = readLocalDb();
    const inv = (db.familyInvitations || []).find((i) => i.token_hash === tokenHash);
    if (!inv) {
      return {
        valid: false,
        reason: 'invalid',
        resource_type: 'calendar',
        resource_id: '',
        resource_title: 'Private Family Invitation',
        invited_role: 'viewer',
        invited_name: '',
        calendar_title: 'STORYNORA',
        baby_name: '',
        calendar_year: new Date().getFullYear(),
        expires_at: null,
        max_uses: null,
        is_unlimited: false,
      };
    }

    const resourceType: ResourceType =
      inv.resource_type === 'experience' || inv.experience_id
        ? 'experience'
        : inv.resource_type === 'memory_wall' || inv.memory_wall_id
        ? 'memory_wall'
        : 'calendar';
    const invitedRole: 'viewer' | 'editor' = inv.invited_role === 'editor' ? 'editor' : 'viewer';

    const resourceId = inv.calendar_id || inv.memory_wall_id || inv.experience_id || '';
    const neutralTitle =
      resourceType === 'experience'
        ? 'Private Family Keepsake Experience'
        : resourceType === 'memory_wall'
        ? 'Private Family Memory Wall'
        : 'Private Family Advent Calendar';

    const maxUsesVal = typeof inv.max_uses === 'number' ? inv.max_uses : null;
    const isUnlimited = maxUsesVal === null;
    let reason: InvitationPreviewResponse['reason'] = 'valid';
    if (inv.revoked_at || inv.status === 'revoked') {
      reason = 'revoked';
    } else if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) {
      reason = 'expired';
    } else if (maxUsesVal !== null && inv.use_count >= maxUsesVal) {
      reason = 'exhausted';
    }

    return {
      valid: reason === 'valid',
      reason,
      resource_type: resourceType,
      resource_id: resourceId,
      resource_title: neutralTitle,
      invited_role: invitedRole,
      invited_name: inv.invited_name || '',
      calendar_title: 'STORYNORA',
      ...(resourceType === 'memory_wall' ? { memory_wall_title: 'Private Family Memory Wall' } : {}),
      baby_name: '',
      calendar_year: new Date().getFullYear(),
      expires_at: inv.expires_at,
      max_uses: maxUsesVal,
      is_unlimited: isUnlimited,
    };
  }

  async acceptInvitation(
    rawToken: string,
    authenticatedUser?: UserProfile | null,
    preferredName?: string | null
  ): Promise<{
    resourceType: ResourceType;
    calendarId: string | null;
    memoryWallId: string | null;
    experienceId?: string | null;
    invitationId: string;
    memberId: string;
    invitedName: string;
    invitedRole: 'viewer' | 'editor';
  }> {
    const cleanToken = rawToken.trim();
    const tokenHash = sha256Hex(cleanToken);
    const now = new Date().toISOString();
    const cleanPreferred = (preferredName || '').trim().slice(0, 120);
    const cleanProfileName = (authenticatedUser?.full_name || '').trim();
    const sb = getSupabaseAdminClient();

    if (sb) {
      const validUserId =
        authenticatedUser?.id && authenticatedUser.id !== 'env-admin'
          ? authenticatedUser.id
          : null;

      // Primary path: Row-locked PostgreSQL transaction via accept_family_invitation_atomic RPC
      const rpcRes = await sb.rpc('accept_family_invitation_atomic', {
        p_token_hash: tokenHash,
        p_user_id: validUserId,
        p_preferred_name: cleanPreferred || null,
        p_profile_name: cleanProfileName || null,
        p_user_email: authenticatedUser?.email || null,
      });

      const rpcMissing =
        rpcRes.error &&
        (rpcRes.error.code === 'PGRST202' ||
          rpcRes.error.code === '42883' ||
          rpcRes.error.message?.toLowerCase().includes('accept_family_invitation_atomic'));

      if (!rpcMissing) {
        if (rpcRes.error) {
          throw new Error(rpcRes.error.message);
        }
        const payload = (rpcRes.data || {}) as {
          ok?: boolean;
          error_code?: string;
          resource_type?: ResourceType;
          calendar_id?: string | null;
          memory_wall_id?: string | null;
          experience_id?: string | null;
          invitation_id?: string;
          member_id?: string;
          invited_name?: string;
          invited_role?: 'viewer' | 'editor';
        };
        if (!payload.ok) {
          if (payload.error_code === 'INVITE_REVOKED') {
            throw new Error('This invitation link has been revoked.');
          }
          if (payload.error_code === 'INVITE_EXPIRED') {
            throw new Error('This invitation link has expired.');
          }
          if (payload.error_code === 'INVITE_EXHAUSTED') {
            throw new Error('This invitation link has reached its maximum number of uses.');
          }
          throw new Error('This invitation link is invalid.');
        }

        const resourceType: ResourceType =
          payload.resource_type === 'experience' || payload.experience_id
            ? 'experience'
            : payload.resource_type === 'memory_wall' || payload.memory_wall_id
            ? 'memory_wall'
            : 'calendar';
        const calId = payload.calendar_id || null;
        const wallId = payload.memory_wall_id || null;
        const expId = payload.experience_id || null;
        const invId = payload.invitation_id || '';
        const memId = payload.member_id || '';
        const finalName = payload.invited_name || 'Family Member';
        const invitedRole: 'viewer' | 'editor' =
          payload.invited_role === 'editor' ? 'editor' : 'viewer';

        await this.logActivity(calId, validUserId, 'invitation_accepted', {
          invitationId: invId,
          resourceType,
          memoryWallId: wallId,
          experienceId: expId,
          invitedName: finalName,
          invitedRole,
          usedCustomName: Boolean(cleanPreferred),
        }, wallId);

        return {
          resourceType,
          calendarId: calId,
          memoryWallId: wallId,
          experienceId: expId,
          invitationId: invId,
          memberId: memId,
          invitedName: finalName,
          invitedRole,
        };
      }

      // Optimistic Compare-And-Swap fallback when RPC is pending
      for (let attempt = 0; attempt < 6; attempt++) {
        const { data: inv } = await sb
          .from('family_invitations')
          .select('*')
          .eq('token_hash', tokenHash)
          .maybeSingle();

        if (!inv) {
          throw new Error('This invitation link is invalid.');
        }
        if (inv.revoked_at || inv.status === 'revoked') {
          throw new Error('This invitation link has been revoked.');
        }
        if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) {
          await sb.from('family_invitations').update({ status: 'expired' }).eq('id', inv.id);
          throw new Error('This invitation link has expired.');
        }

        const isUnlimited = inv.max_uses === null || inv.max_uses === undefined;
        const currentUses = Number(inv.use_count || 0);
        if (!isUnlimited && currentUses >= inv.max_uses) {
          throw new Error('This invitation link has reached its maximum number of uses.');
        }

        let claimQuery = sb
          .from('family_invitations')
          .update({
            status: 'accepted',
            accepted_at: inv.accepted_at || now,
            last_used_at: now,
            use_count: currentUses + 1,
          })
          .eq('id', inv.id)
          .eq('use_count', currentUses)
          .is('revoked_at', null);

        if (!isUnlimited) {
          claimQuery = claimQuery.lt('use_count', inv.max_uses);
        }

        const { data: claimedRows, error: claimErr } = await claimQuery.select('id');
        if (claimErr) throw new Error(claimErr.message);
        if (!claimedRows || claimedRows.length === 0) {
          continue;
        }

        const invExpId = (inv as { experience_id?: string | null }).experience_id || null;
        const resourceType: ResourceType =
          inv.resource_type === 'experience' || invExpId
            ? 'experience'
            : inv.resource_type === 'memory_wall' || inv.memory_wall_id
            ? 'memory_wall'
            : 'calendar';
        const invitedRole: 'viewer' | 'editor' = inv.invited_role === 'editor' ? 'editor' : 'viewer';
        const memberEmail = (authenticatedUser?.email || inv.invited_email || '').trim();

        if (resourceType === 'experience' && invExpId) {
          let existingExpMem: { id: string; member_name: string | null } | null = null;
          if (validUserId) {
            const { data: memRow } = await sb
              .from('experience_members')
              .select('id, member_name')
              .eq('experience_id', invExpId)
              .eq('user_id', validUserId)
              .is('revoked_at', null)
              .limit(1)
              .maybeSingle();
            existingExpMem = memRow;
          }
          const memberName =
            cleanPreferred || cleanProfileName || existingExpMem?.member_name?.trim() || 'Family Member';
          let memberId = '';
          if (existingExpMem) {
            memberId = existingExpMem.id;
            await sb
              .from('experience_members')
              .update({
                invitation_id: inv.id,
                member_name: memberName,
                ...(memberEmail ? { member_email: memberEmail } : {}),
                resource_role: invitedRole,
                can_edit_content: invitedRole === 'editor',
                can_customize_theme: invitedRole === 'editor',
                access_status: 'active',
                last_access_at: now,
              })
              .eq('id', existingExpMem.id);
          } else {
            const { data: createdMem, error: memErr } = await sb
              .from('experience_members')
              .insert({
                experience_id: invExpId,
                user_id: validUserId,
                invitation_id: inv.id,
                member_name: memberName,
                member_email: memberEmail,
                resource_role: invitedRole,
                can_edit_content: invitedRole === 'editor',
                can_customize_theme: invitedRole === 'editor',
                access_status: 'active',
                last_access_at: now,
              })
              .select('id')
              .single();
            if (memErr || !createdMem) throw new Error(memErr?.message || 'Failed to register experience access');
            memberId = createdMem.id;
          }
          await this.logActivity(null, validUserId, 'invitation_accepted', {
            invitationId: inv.id,
            resourceType: 'experience',
            experienceId: invExpId,
            invitedName: memberName,
            invitedRole,
          });
          return {
            resourceType: 'experience',
            calendarId: null,
            memoryWallId: null,
            experienceId: invExpId,
            invitationId: inv.id,
            memberId,
            invitedName: memberName,
            invitedRole,
          };
        }

        if (resourceType === 'memory_wall' && inv.memory_wall_id) {
          let existingMem: { id: string; member_name: string | null } | null = null;
          if (validUserId) {
            const { data: memRow } = await sb
              .from('memory_wall_members')
              .select('id, member_name')
              .eq('memory_wall_id', inv.memory_wall_id)
              .eq('user_id', validUserId)
              .is('revoked_at', null)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();
            existingMem = memRow;
          }
          const memberName =
            cleanPreferred || cleanProfileName || existingMem?.member_name?.trim() || 'Family Member';
          let memberId = '';
          if (existingMem) {
            memberId = existingMem.id;
            await sb
              .from('memory_wall_members')
              .update({
                invitation_id: inv.id,
                member_name: memberName,
                ...(memberEmail ? { member_email: memberEmail } : {}),
                resource_role: invitedRole,
                can_upload_photos: invitedRole === 'editor',
                can_customize_theme: invitedRole === 'editor',
                access_status: 'active',
                last_access_at: now,
              })
              .eq('id', existingMem.id);
          } else {
            const { data: createdMem, error: memErr } = await sb
              .from('memory_wall_members')
              .insert({
                memory_wall_id: inv.memory_wall_id,
                user_id: validUserId,
                invitation_id: inv.id,
                member_name: memberName,
                member_email: memberEmail,
                resource_role: invitedRole,
                can_upload_photos: invitedRole === 'editor',
                can_customize_theme: invitedRole === 'editor',
                access_status: 'active',
                last_access_at: now,
              })
              .select('id')
              .single();
            if (memErr || !createdMem) throw new Error(memErr?.message || 'Failed to register wall access');
            memberId = createdMem.id;
          }

          await this.logActivity(null, validUserId, 'invitation_accepted', {
            invitationId: inv.id,
            resourceType: 'memory_wall',
            memoryWallId: inv.memory_wall_id,
            invitedName: memberName,
            invitedRole,
          }, inv.memory_wall_id);

          return {
            resourceType: 'memory_wall',
            calendarId: null,
            memoryWallId: inv.memory_wall_id,
            invitationId: inv.id,
            memberId,
            invitedName: memberName,
            invitedRole,
          };
        }

        const cal = await this.ensureSupabaseCalendarSeeded(sb, inv.calendar_id || undefined);
        let existingMember: { id: string; member_name: string | null } | null = null;
        if (validUserId) {
          const { data: memRow } = await sb
            .from('calendar_members')
            .select('id, member_name')
            .eq('calendar_id', cal.id)
            .eq('user_id', validUserId)
            .is('revoked_at', null)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          existingMember = memRow;
        }

        const existingName = (existingMember?.member_name || '').trim();
        const memberName =
          cleanPreferred || cleanProfileName || existingName || 'Family Member';
        let memberId = '';

        if (existingMember) {
          memberId = existingMember.id;
          await sb
            .from('calendar_members')
            .update({
              invitation_id: inv.id,
              last_access_at: now,
              member_name: memberName,
              ...(memberEmail ? { member_email: memberEmail } : {}),
              role: invitedRole === 'editor' ? 'editor' : 'family_member',
              resource_role: invitedRole,
              can_edit_content: invitedRole === 'editor',
              access_status: 'active',
            })
            .eq('id', existingMember.id);
        } else {
          const { data: createdMember, error: memErr } = await sb
            .from('calendar_members')
            .insert({
              calendar_id: cal.id,
              user_id: validUserId,
              invitation_id: inv.id,
              member_name: memberName,
              member_email: memberEmail,
              role: invitedRole === 'editor' ? 'editor' : 'family_member',
              resource_role: invitedRole,
              can_edit_content: invitedRole === 'editor',
              access_status: 'active',
              last_access_at: now,
            })
            .select('id')
            .single();
          if (memErr || !createdMember) {
            throw new Error(memErr?.message || 'Failed to register family access');
          }
          memberId = createdMember.id;
        }

        await this.logActivity(cal.id, validUserId, 'invitation_accepted', {
          invitationId: inv.id,
          resourceType: 'calendar',
          invitedName: memberName,
          invitedRole,
          usedCustomName: Boolean(cleanPreferred),
        });

        return {
          resourceType: 'calendar',
          calendarId: cal.id,
          memoryWallId: null,
          invitationId: inv.id,
          memberId,
          invitedName: memberName,
          invitedRole,
        };
      }

      throw new Error('This invitation link has reached its maximum number of uses.');
    }

    // Local mode (mutex-serialized for atomic concurrency safety)
    return withLocalInviteLock(() => {
      const db = readLocalDb();
      const inv = (db.familyInvitations || []).find((i) => i.token_hash === tokenHash);
      if (!inv) {
        throw new Error('This invitation link is invalid.');
      }
      if (inv.revoked_at || inv.status === 'revoked') {
        throw new Error('This invitation link has been revoked.');
      }
      if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) {
        inv.status = 'expired';
        writeLocalDb(db);
        throw new Error('This invitation link has expired.');
      }
      const isUnlimited = inv.max_uses === null || inv.max_uses === undefined;
      if (!isUnlimited && inv.use_count >= inv.max_uses!) {
        throw new Error('This invitation link has reached its maximum number of uses.');
      }

      const resourceType: ResourceType =
        inv.resource_type === 'experience' || inv.experience_id
          ? 'experience'
          : inv.resource_type === 'memory_wall' || inv.memory_wall_id
          ? 'memory_wall'
          : 'calendar';
      const invitedRole: 'viewer' | 'editor' = inv.invited_role === 'editor' ? 'editor' : 'viewer';
      const memberEmail = (authenticatedUser?.email || inv.invited_email || '').trim();

      if (resourceType === 'experience' && inv.experience_id) {
        const exp = (db.experiences || []).find((e) => e.id === inv.experience_id);
        if (!exp) throw new Error('Experience no longer exists.');
        inv.status = 'accepted';
        inv.accepted_at = inv.accepted_at || now;
        inv.last_used_at = now;
        inv.use_count = (inv.use_count || 0) + 1;

        db.experienceMembers = db.experienceMembers || [];
        const existingMem = authenticatedUser?.id
          ? db.experienceMembers.find(
              (m) => m.experience_id === exp.id && m.user_id === authenticatedUser.id && !m.revoked_at
            )
          : undefined;
        const memberName =
          cleanPreferred ||
          cleanProfileName ||
          (typeof existingMem?.member_name === 'string' ? existingMem.member_name.trim() : '') ||
          'Family Member';
        let memberId = '';
        if (existingMem) {
          memberId = String(existingMem.id);
          existingMem.invitation_id = inv.id;
          existingMem.last_access_at = now;
          existingMem.access_status = 'active';
          existingMem.member_name = memberName;
          existingMem.resource_role = invitedRole;
          existingMem.can_edit_content = invitedRole === 'editor';
          if (memberEmail) existingMem.member_email = memberEmail;
        } else {
          memberId = crypto.randomUUID();
          db.experienceMembers.push({
            id: memberId,
            experience_id: exp.id,
            user_id: authenticatedUser?.id || null,
            invitation_id: inv.id,
            member_name: memberName,
            member_email: memberEmail,
            resource_role: invitedRole,
            can_edit_content: invitedRole === 'editor',
            can_customize_theme: false,
            access_status: 'active',
            last_access_at: now,
            revoked_at: null,
            created_at: now,
          });
        }
        writeLocalDb(db);
        return {
          resourceType: 'experience',
          calendarId: null,
          memoryWallId: null,
          experienceId: String(exp.id),
          invitationId: inv.id,
          memberId,
          invitedName: memberName,
          invitedRole,
        };
      }

      if (resourceType === 'memory_wall' && inv.memory_wall_id) {
        const wall = (db.memoryWalls || []).find((w) => w.id === inv.memory_wall_id);
        if (!wall) throw new Error('Memory Wall no longer exists.');

        inv.status = 'accepted';
        inv.accepted_at = inv.accepted_at || now;
        inv.last_used_at = now;
        inv.use_count = (inv.use_count || 0) + 1;

        const existingMem = authenticatedUser?.id
          ? (db.memoryWallMembers || []).find(
              (m) =>
                m.memory_wall_id === wall.id &&
                m.user_id === authenticatedUser.id &&
                !m.revoked_at
            )
          : undefined;
        const memberName =
          cleanPreferred || cleanProfileName || existingMem?.member_name?.trim() || 'Family Member';
        let memberId = '';

        if (existingMem) {
          memberId = existingMem.id;
          existingMem.invitation_id = inv.id;
          existingMem.last_access_at = now;
          existingMem.access_status = 'active';
          existingMem.member_name = memberName;
          existingMem.resource_role = invitedRole;
          existingMem.can_upload_photos = invitedRole === 'editor';
          if (invitedRole === 'viewer') {
            existingMem.can_customize_theme = false;
          }
          if (memberEmail) existingMem.member_email = memberEmail;
        } else {
          memberId = crypto.randomUUID();
          db.memoryWallMembers = [
            ...(db.memoryWallMembers || []),
            {
              id: memberId,
              memory_wall_id: wall.id,
              user_id: authenticatedUser?.id || null,
              invitation_id: inv.id,
              member_name: memberName,
              member_email: memberEmail,
              resource_role: invitedRole,
              can_upload_photos: invitedRole === 'editor',
              can_customize_theme: false,
              access_status: 'active',
              last_access_at: now,
              revoked_at: null,
              created_at: now,
            },
          ];
        }

        db.activityLogs = [
          {
            id: crypto.randomUUID(),
            user_id: authenticatedUser?.id || null,
            calendar_id: null,
            memory_wall_id: wall.id,
            action: 'invitation_accepted',
            details: {
              invitationId: inv.id,
              resourceType: 'memory_wall',
              invitedName: memberName,
              invitedRole,
            },
            created_at: now,
          },
          ...(db.activityLogs || []),
        ].slice(0, 150);

        writeLocalDb(db);
        return {
          resourceType: 'memory_wall',
          calendarId: null,
          memoryWallId: wall.id,
          invitationId: inv.id,
          memberId,
          invitedName: memberName,
          invitedRole,
        };
      }

      const cal = this.resolveLocalCalendar(db, inv.calendar_id || undefined);
      inv.status = 'accepted';
      inv.accepted_at = inv.accepted_at || now;
      inv.last_used_at = now;
      inv.use_count = (inv.use_count || 0) + 1;

      const existingMem = authenticatedUser?.id
        ? (db.members || []).find(
            (m) =>
              m.calendar_id === cal.id &&
              m.user_id === authenticatedUser.id &&
              !m.revoked_at
          )
        : undefined;

      const existingName = (existingMem?.member_name || '').trim();
      const memberName =
        cleanPreferred || cleanProfileName || existingName || 'Family Member';

      let memberId = '';
      if (existingMem) {
        memberId = existingMem.id;
        existingMem.invitation_id = inv.id;
        existingMem.last_access_at = now;
        existingMem.access_status = 'active';
        existingMem.member_name = memberName;
        existingMem.resource_role = invitedRole;
        existingMem.role = invitedRole === 'editor' ? 'editor' : 'family_member';
        existingMem.can_edit_content = invitedRole === 'editor';
        if (invitedRole === 'viewer') {
          existingMem.can_customize_theme = false;
        }
        if (memberEmail) {
          existingMem.member_email = memberEmail;
        }
      } else {
        memberId = crypto.randomUUID();
        db.members = [
          ...(db.members || []),
          {
            id: memberId,
            calendar_id: cal.id,
            user_id: authenticatedUser?.id || null,
            invitation_id: inv.id,
            member_name: memberName,
            member_email: memberEmail,
            role: invitedRole === 'editor' ? 'editor' : 'family_member',
            resource_role: invitedRole,
            can_edit_content: invitedRole === 'editor',
            can_customize_theme: false,
            access_status: 'active',
            last_access_at: now,
            revoked_at: null,
            created_at: now,
          },
        ];
      }

      db.activityLogs = [
        {
          id: crypto.randomUUID(),
          user_id: authenticatedUser?.id || null,
          calendar_id: cal.id,
          memory_wall_id: null,
          action: 'invitation_accepted',
          details: {
            invitationId: inv.id,
            resourceType: 'calendar',
            invitedName: memberName,
            invitedRole,
            usedCustomName: Boolean(cleanPreferred),
          },
          created_at: now,
        },
        ...(db.activityLogs || []),
      ].slice(0, 150);

      writeLocalDb(db);
      return {
        resourceType: 'calendar',
        calendarId: cal.id,
        memoryWallId: null,
        invitationId: inv.id,
        memberId,
        invitedName: memberName,
        invitedRole,
      };
    });
  }

  /**
   * Server-side session revocation check executed on every protected calendar, memory wall, or media request.
   */
  async verifyActiveInviteSession(
    resourceId: string,
    invitationId?: string,
    memberId?: string,
    resourceType: ResourceType = 'calendar'
  ): Promise<boolean> {
    const sb = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    if (sb) {
      if (resourceType === 'experience') {
        if (invitationId) {
          const { data: inv } = await sb
            .from('family_invitations')
            .select('id, status, revoked_at, expires_at')
            .eq('id', invitationId)
            .eq('experience_id', resourceId)
            .maybeSingle();
          if (!inv || inv.revoked_at || inv.status === 'revoked') return false;
          if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) return false;
        }
        if (memberId) {
          const { data: mem } = await sb
            .from('experience_members')
            .select('id, access_status, revoked_at')
            .eq('id', memberId)
            .eq('experience_id', resourceId)
            .maybeSingle();
          if (!mem || mem.revoked_at || mem.access_status !== 'active') return false;
          await sb.from('experience_members').update({ last_access_at: nowIso }).eq('id', mem.id);
        }
        return Boolean(invitationId || memberId);
      }

      if (resourceType === 'memory_wall') {
        if (invitationId) {
          const { data: inv } = await sb
            .from('family_invitations')
            .select('id, status, revoked_at, expires_at')
            .eq('id', invitationId)
            .eq('memory_wall_id', resourceId)
            .maybeSingle();
          if (!inv || inv.revoked_at || inv.status === 'revoked') return false;
          if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) return false;
        }
        if (memberId) {
          const { data: mem } = await sb
            .from('memory_wall_members')
            .select('id, access_status, revoked_at')
            .eq('id', memberId)
            .eq('memory_wall_id', resourceId)
            .maybeSingle();
          if (!mem || mem.revoked_at || mem.access_status !== 'active') return false;
          await sb.from('memory_wall_members').update({ last_access_at: nowIso }).eq('id', mem.id);
        }
        return Boolean(invitationId || memberId);
      }

      const cal = await this.ensureSupabaseCalendarSeeded(sb, resourceId);

      if (invitationId) {
        const { data: inv } = await sb
          .from('family_invitations')
          .select('id, status, revoked_at, expires_at')
          .eq('id', invitationId)
          .eq('calendar_id', cal.id)
          .maybeSingle();
        if (!inv || inv.revoked_at || inv.status === 'revoked') return false;
        if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) return false;
      }

      if (memberId) {
        const { data: mem } = await sb
          .from('calendar_members')
          .select('id, access_status, revoked_at')
          .eq('id', memberId)
          .eq('calendar_id', cal.id)
          .maybeSingle();
        if (!mem || mem.revoked_at || mem.access_status !== 'active') return false;
        await sb.from('calendar_members').update({ last_access_at: nowIso }).eq('id', mem.id);
      }

      return Boolean(invitationId || memberId);
    }

    const db = readLocalDb();
    if (resourceType === 'experience') {
      const expExists = (db.experiences || []).some((e) => e.id === resourceId);
      if (!expExists) return false;
      if (invitationId) {
        const inv = (db.familyInvitations || []).find(
          (i) => i.id === invitationId && i.experience_id === resourceId
        );
        if (!inv || inv.revoked_at || inv.status === 'revoked') return false;
        if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) return false;
      }
      if (memberId) {
        const mem = (db.experienceMembers || []).find(
          (m) => m.id === memberId && m.experience_id === resourceId
        );
        if (!mem || mem.revoked_at || mem.access_status !== 'active') return false;
        mem.last_access_at = nowIso;
        writeLocalDb(db);
      }
      return Boolean(invitationId || memberId);
    }

    if (resourceType === 'memory_wall') {
      const wallExists = (db.memoryWalls || []).some((w) => w.id === resourceId);
      if (!wallExists) return false;

      if (invitationId) {
        const inv = (db.familyInvitations || []).find(
          (i) => i.id === invitationId && i.memory_wall_id === resourceId
        );
        if (!inv || inv.revoked_at || inv.status === 'revoked') return false;
        if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) return false;
      }

      if (memberId) {
        const mem = (db.memoryWallMembers || []).find(
          (m) => m.id === memberId && m.memory_wall_id === resourceId
        );
        if (!mem || mem.revoked_at || mem.access_status !== 'active') return false;
        mem.last_access_at = nowIso;
        writeLocalDb(db);
      }

      return Boolean(invitationId || memberId);
    }

    const list = db.calendars && db.calendars.length > 0 ? db.calendars : [db.calendar];
    if (!list.some((c) => c.id === resourceId)) return false;

    if (invitationId) {
      const inv = (db.familyInvitations || []).find(
        (i) => i.id === invitationId && i.calendar_id === resourceId
      );
      if (!inv || inv.revoked_at || inv.status === 'revoked') return false;
      if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) return false;
    }

    if (memberId) {
      const mem = (db.members || []).find(
        (m) => m.id === memberId && m.calendar_id === resourceId
      );
      if (!mem || mem.revoked_at || mem.access_status !== 'active') return false;
      mem.last_access_at = nowIso;
      writeLocalDb(db);
    }

    return Boolean(invitationId || memberId);
  }

  /**
   * Returns the authoritative active member record for an invited calendar viewer/member.
   */
  async getActiveCalendarInviteMember(
    calendarId: string,
    memberId: string
  ): Promise<{ id: string; memberName: string; role: 'viewer' | 'editor' } | null> {
    if (!calendarId || !memberId) return null;
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data } = await sb
        .from('calendar_members')
        .select('id, member_name, resource_role, access_status, revoked_at')
        .eq('id', memberId)
        .eq('calendar_id', calendarId)
        .maybeSingle();
      if (!data || data.revoked_at || data.access_status !== 'active') return null;
      return {
        id: data.id,
        memberName: (data.member_name || '').trim() || 'Family Member',
        role: data.resource_role === 'editor' ? 'editor' : 'viewer',
      };
    }

    const db = readLocalDb();
    const mem = (db.members || []).find(
      (m) => m.id === memberId && m.calendar_id === calendarId
    );
    if (!mem || mem.revoked_at || mem.access_status !== 'active') return null;
    return {
      id: mem.id,
      memberName: (mem.member_name || '').trim() || 'Family Member',
      role: mem.resource_role === 'editor' ? 'editor' : 'viewer',
    };
  }

  // ---------------------------------------------------------------------------
  // Signed Media URLs & Admin Day Operations
  // ---------------------------------------------------------------------------
  getDayVariantFilePath(
    day: CalendarDayAdmin,
    tier: string,
    format: 'avif' | 'webp' | 'fallback'
  ): string | null {
    const entry = day.image_variants?.[tier as ImageVariantTier];
    if (!entry) return null;
    if (format === 'avif') return entry.avif_path || null;
    if (format === 'webp') return entry.webp_path || null;
    return entry.fallback_path || null;
  }

  getMemoryWallEntryVariantFilePath(
    entry: MemoryWallEntryRecord,
    tier: string,
    format: 'avif' | 'webp' | 'fallback'
  ): string | null {
    const meta = entry.image_variants?.[tier as ImageVariantTier];
    if (!meta) return null;
    if (format === 'avif') return meta.avif_path || null;
    if (format === 'webp') return meta.webp_path || null;
    return meta.fallback_path || null;
  }

  async getSignedUrlForDay(
    day: CalendarDayAdmin,
    scope: 'public' | 'admin'
  ): Promise<{
    photo_url: string | null;
    thumbnail_url: string | null;
    original_url: string | null;
    variants: SignedImageVariantsMap | null;
  }> {
    const originalPath = day.original_path || day.storage_path;
    const sb = getSupabaseAdminClient();
    if (sb) {
      const bucket = getStorageBucketName();
      let photo_url: string | null = null;
      let thumbnail_url: string | null = null;
      let original_url: string | null = null;
      if (day.storage_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(day.storage_path, 900);
        photo_url = data?.signedUrl || null;
      }
      if (day.thumbnail_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(day.thumbnail_path, 900);
        thumbnail_url = data?.signedUrl || null;
      }
      if (originalPath) {
        if (originalPath === day.storage_path && photo_url) {
          original_url = photo_url;
        } else {
          const { data } = await sb.storage.from(bucket).createSignedUrl(originalPath, 900);
          original_url = data?.signedUrl || null;
        }
      }
      let variants: SignedImageVariantsMap | null = null;
      if (day.image_variants && Object.keys(day.image_variants).length > 0) {
        variants = {};
        for (const [tierKey, meta] of Object.entries(day.image_variants)) {
          if (!meta || !meta.fallback_path) continue;
          const [avifRes, webpRes, fallbackRes] = await Promise.all([
            meta.avif_path ? sb.storage.from(bucket).createSignedUrl(meta.avif_path, 900) : Promise.resolve({ data: null }),
            meta.webp_path ? sb.storage.from(bucket).createSignedUrl(meta.webp_path, 900) : Promise.resolve({ data: null }),
            sb.storage.from(bucket).createSignedUrl(meta.fallback_path, 900),
          ]);
          if (fallbackRes.data?.signedUrl) {
            variants[tierKey as ImageVariantTier] = {
              width: meta.width,
              height: meta.height,
              avif_url: avifRes.data?.signedUrl || null,
              webp_url: webpRes.data?.signedUrl || null,
              fallback_url: fallbackRes.data.signedUrl,
            };
          }
        }
        if (Object.keys(variants).length === 0) variants = null;
      }
      return { photo_url, thumbnail_url, original_url, variants };
    }

    let variants: SignedImageVariantsMap | null = null;
    if (day.image_variants && Object.keys(day.image_variants).length > 0) {
      variants = {};
      for (const [tierKey, meta] of Object.entries(day.image_variants)) {
        if (!meta || !meta.fallback_path) continue;
        variants[tierKey as ImageVariantTier] = {
          width: meta.width,
          height: meta.height,
          avif_url: meta.avif_path
            ? signMediaVariantUrl(day.id, tierKey, 'avif', meta.avif_path, scope)
            : null,
          webp_url: meta.webp_path
            ? signMediaVariantUrl(day.id, tierKey, 'webp', meta.webp_path, scope)
            : null,
          fallback_url: signMediaVariantUrl(day.id, tierKey, 'fallback', meta.fallback_path, scope),
        };
      }
      if (Object.keys(variants).length === 0) variants = null;
    }

    return {
      photo_url: day.storage_path ? signMediaUrl(day.id, 'full', day.storage_path, scope) : null,
      thumbnail_url: day.thumbnail_path ? signMediaUrl(day.id, 'thumb', day.thumbnail_path, scope) : null,
      original_url: originalPath ? signMediaUrl(day.id, 'original', originalPath, scope) : null,
      variants,
    };
  }

  async getAdminDays(calendarId?: string): Promise<CalendarDayAdmin[]> {
    const normalizeDay = (row: CalendarDayAdmin): CalendarDayAdmin => ({
      ...row,
      scheduled_date:
        (row.scheduled_date as unknown) instanceof Date
          ? (row.scheduled_date as unknown as Date).toISOString().slice(0, 10)
          : String(row.scheduled_date || '').slice(0, 10),
      sort_order: typeof row.sort_order === 'number' ? row.sort_order : row.day_number,
      content_blocks: Array.isArray(row.content_blocks) ? row.content_blocks : [],
      media_items: Array.isArray(row.media_items) ? row.media_items : [],
      activity_prompt: row.activity_prompt || '',
      quiz_question: row.quiz_question || '',
      quiz_options: Array.isArray(row.quiz_options) ? row.quiz_options : [],
      quiz_answer: row.quiz_answer || '',
      surprise_note: row.surprise_note || '',
      external_link: row.external_link || '',
      audio_url: row.audio_url || null,
      video_url: row.video_url || null,
    });

    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const { data, error } = await sb
        .from('calendar_days')
        .select('*')
        .eq('calendar_id', cal.id)
        .order('day_number', { ascending: true });
      if (error) throw new Error(error.message);
      let rows = (data || []) as CalendarDayAdmin[];
      if (rows.length === 0) {
        const total = Math.min(31, Math.max(1, cal.total_days || 24));
        const seedRows = Array.from({ length: total }, (_, idx) => {
          const dayNumber = idx + 1;
          return {
            calendar_id: cal.id,
            day_number: dayNumber,
            sort_order: dayNumber,
            scheduled_date: computeScheduledDate(cal.start_date || `${cal.calendar_year || 2026}-12-01`, dayNumber),
            status: 'empty',
          };
        });
        await sb
          .from('calendar_days')
          .upsert(seedRows, { onConflict: 'calendar_id,day_number', ignoreDuplicates: true });
        const { data: seeded } = await sb
          .from('calendar_days')
          .select('*')
          .eq('calendar_id', cal.id)
          .order('day_number', { ascending: true });
        rows = (seeded || []) as CalendarDayAdmin[];
      }
      rows.sort(
        (a, b) =>
          (a.sort_order ?? a.day_number) - (b.sort_order ?? b.day_number) ||
          a.day_number - b.day_number
      );
      return Promise.all(
        rows.map(async (row) => {
          const urls = await this.getSignedUrlForDay(row, 'admin');
          return normalizeDay({ ...row, ...urls });
        })
      );
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const sorted = db.days
      .filter((d) => d.calendar_id === cal.id)
      .sort(
        (a, b) =>
          (a.sort_order ?? a.day_number) - (b.sort_order ?? b.day_number) ||
          a.day_number - b.day_number
      );
    return Promise.all(
      sorted.map(async (row) => {
        const urls = await this.getSignedUrlForDay(row, 'admin');
        return normalizeDay({ ...row, ...urls });
      })
    );
  }

  async getAdminDayById(dayId: string): Promise<CalendarDayAdmin | null> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data } = await sb.from('calendar_days').select('*').eq('id', dayId).maybeSingle();
      return (data as CalendarDayAdmin) || null;
    }
    const db = readLocalDb();
    return db.days.find((d) => d.id === dayId) || null;
  }

  async getDashboardStats(calendarId?: string): Promise<DashboardStats> {
    const [days, invitations, members] = await Promise.all([
      this.getAdminDays(calendarId),
      this.listFamilyInvitations(calendarId),
      this.listCalendarMembers(calendarId),
    ]);
    const totalDays = days.length;
    const uploadedPhotos = days.filter((d) => Boolean(d.storage_path)).length;
    const publishedDays = days.filter((d) => d.status === 'published').length;
    const scheduledDays = days.filter((d) => d.status === 'scheduled').length;
    const draftDays = days.filter((d) => d.status === 'draft').length;
    const emptyDays = days.filter((d) => d.status === 'empty').length;
    const readyCount = publishedDays + scheduledDays;
    const completionPercent = totalDays > 0 ? Math.round((readyCount / totalDays) * 100) : 0;

    const invitedMembersCount = invitations.filter((i) => i.status !== 'revoked').length;
    const acceptedInvitationsCount = invitations.filter((i) => i.status === 'accepted').length;
    const activeMembersCount = members.filter((m) => m.access_status === 'active').length;

    return {
      totalDays,
      uploadedPhotos,
      publishedDays,
      scheduledDays,
      draftDays,
      emptyDays,
      completionPercent,
      invitedMembersCount,
      acceptedInvitationsCount,
      activeMembersCount,
      storageBackend: resolveRuntimeStorageMode(),
    };
  }

  async updateDayContent(
    dayNumber: number,
    updates: {
      photo_title?: string;
      message?: string;
      caption?: string;
      scheduled_date?: string;
      status?: DayStatus;
      sort_order?: number;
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
    actorUserId?: string,
    calendarId?: string
  ): Promise<CalendarDayAdmin> {
    const sb = getSupabaseAdminClient();
    const now = new Date().toISOString();

    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const { data: existing } = await sb
        .from('calendar_days')
        .select('*')
        .eq('calendar_id', cal.id)
        .eq('day_number', dayNumber)
        .single();
      if (!existing) throw new Error('Calendar day not found');

      const nextStatus = updates.status ?? existing.status;
      const published_at =
        nextStatus === 'published' ? existing.published_at || now : existing.published_at;

      const basePayload: Record<string, unknown> = {
        photo_title: updates.photo_title ?? existing.photo_title,
        message: updates.message ?? existing.message,
        caption: updates.caption ?? existing.caption,
        scheduled_date: updates.scheduled_date ?? existing.scheduled_date,
        status: nextStatus,
        published_at,
      };
      const extendedPayload: Record<string, unknown> = {
        ...basePayload,
        ...(updates.sort_order !== undefined ? { sort_order: updates.sort_order } : {}),
        ...(updates.content_blocks !== undefined ? { content_blocks: updates.content_blocks } : {}),
        ...(updates.media_items !== undefined ? { media_items: updates.media_items } : {}),
        ...(updates.activity_prompt !== undefined ? { activity_prompt: updates.activity_prompt } : {}),
        ...(updates.quiz_question !== undefined ? { quiz_question: updates.quiz_question } : {}),
        ...(updates.quiz_options !== undefined ? { quiz_options: updates.quiz_options } : {}),
        ...(updates.quiz_answer !== undefined ? { quiz_answer: updates.quiz_answer } : {}),
        ...(updates.surprise_note !== undefined ? { surprise_note: updates.surprise_note } : {}),
        ...(updates.external_link !== undefined ? { external_link: updates.external_link } : {}),
        ...(updates.audio_url !== undefined ? { audio_url: updates.audio_url } : {}),
        ...(updates.video_url !== undefined ? { video_url: updates.video_url } : {}),
      };

      let updRes = await sb
        .from('calendar_days')
        .update(extendedPayload)
        .eq('id', existing.id)
        .select('*')
        .single();

      if (updRes.error && isMissingColumnError(updRes.error, 'content_blocks')) {
        updRes = await sb
          .from('calendar_days')
          .update(basePayload)
          .eq('id', existing.id)
          .select('*')
          .single();
      }

      if (updRes.error || !updRes.data) {
        throw new Error(updRes.error?.message || 'Failed to update day');
      }
      await this.logActivity(cal.id, actorUserId || null, 'day_updated', {
        dayNumber,
        status: nextStatus,
      });
      const urls = await this.getSignedUrlForDay(updRes.data as CalendarDayAdmin, 'admin');
      const dayRow = updRes.data as CalendarDayAdmin;
      return {
        ...dayRow,
        scheduled_date: String(dayRow.scheduled_date || '').slice(0, 10),
        ...urls,
      };
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const day = db.days.find((d) => d.calendar_id === cal.id && d.day_number === dayNumber);
    if (!day) throw new Error('Calendar day not found');

    if (updates.photo_title !== undefined) day.photo_title = updates.photo_title;
    if (updates.message !== undefined) day.message = updates.message;
    if (updates.caption !== undefined) day.caption = updates.caption;
    if (updates.scheduled_date !== undefined) day.scheduled_date = updates.scheduled_date;
    if (updates.sort_order !== undefined) day.sort_order = updates.sort_order;
    if (updates.content_blocks !== undefined) day.content_blocks = updates.content_blocks;
    if (updates.media_items !== undefined) day.media_items = updates.media_items;
    if (updates.activity_prompt !== undefined) day.activity_prompt = updates.activity_prompt;
    if (updates.quiz_question !== undefined) day.quiz_question = updates.quiz_question;
    if (updates.quiz_options !== undefined) day.quiz_options = updates.quiz_options;
    if (updates.quiz_answer !== undefined) day.quiz_answer = updates.quiz_answer;
    if (updates.surprise_note !== undefined) day.surprise_note = updates.surprise_note;
    if (updates.external_link !== undefined) day.external_link = updates.external_link;
    if (updates.audio_url !== undefined) day.audio_url = updates.audio_url;
    if (updates.video_url !== undefined) day.video_url = updates.video_url;
    if (updates.status !== undefined) {
      day.status = updates.status;
      if (updates.status === 'published' && !day.published_at) {
        day.published_at = now;
      }
    }
    day.updated_at = now;
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: actorUserId || null,
        calendar_id: cal.id,
        action: 'day_updated',
        details: { dayNumber, status: day.status },
        created_at: now,
      },
      ...(db.activityLogs || []),
    ].slice(0, 100);
    writeLocalDb(db);
    const urls = await this.getSignedUrlForDay(day, 'admin');
    return { ...day, ...urls };
  }

  async reorderCalendarDays(
    calendarId: string | undefined,
    orderedDayNumbers: number[],
    actorUserId?: string
  ): Promise<CalendarDayAdmin[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      for (let i = 0; i < orderedDayNumbers.length; i++) {
        await sb
          .from('calendar_days')
          .update({ sort_order: i + 1 })
          .eq('calendar_id', cal.id)
          .eq('day_number', orderedDayNumbers[i]);
      }
      await this.logActivity(cal.id, actorUserId || null, 'days_reordered', {
        order: orderedDayNumbers,
      });
      return this.getAdminDays(cal.id);
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const now = new Date().toISOString();
    orderedDayNumbers.forEach((dayNum, idx) => {
      const target = db.days.find((d) => d.calendar_id === cal.id && d.day_number === dayNum);
      if (target) {
        target.sort_order = idx + 1;
        target.updated_at = now;
      }
    });
    writeLocalDb(db);
    return this.getAdminDays(cal.id);
  }

  async duplicateCalendar(
    calendarId: string,
    newTitle: string,
    owner: UserProfile
  ): Promise<{ calendar: CalendarSettings; theme: CalendarThemeConfig }> {
    const sourceSettings = await this.getCalendarSettings(calendarId);
    const sourceTheme = await this.getCalendarTheme(sourceSettings.id, 'admin');
    const sourceDays = await this.getAdminDays(sourceSettings.id);

    const created = await this.createCalendar(
      {
        calendar_title: newTitle.trim() || `${sourceSettings.calendar_title} (Copy)`,
        baby_name: sourceSettings.baby_name,
        description: sourceSettings.description,
        calendar_year: sourceSettings.calendar_year,
        start_date: sourceSettings.start_date,
        end_date: sourceSettings.end_date,
        timezone: sourceSettings.timezone,
        total_days: sourceSettings.total_days,
        hero_title: sourceSettings.hero_title,
        hero_subtitle: sourceSettings.hero_subtitle,
        theme_id: sourceTheme.theme_id,
      },
      owner
    );

    const theme = await this.updateCalendarTheme(
      created.calendar.id,
      {
        theme_id: sourceTheme.theme_id,
        background_type:
          sourceTheme.background_type === 'image' ? 'theme' : sourceTheme.background_type,
        background_preset_id: sourceTheme.background_preset_id,
        background_color: sourceTheme.background_color,
        gradient_settings: sourceTheme.gradient_settings,
        background_position: sourceTheme.background_position,
        background_overlay: sourceTheme.background_overlay,
        background_effects: sourceTheme.background_effects,
        typography_settings: sourceTheme.typography_settings,
        tile_settings: sourceTheme.tile_settings,
        custom_design_settings: sourceTheme.custom_design_settings,
      },
      owner.id
    );

    await this.updateSettings(
      {
        countdown_visible: sourceSettings.countdown_visible,
        music_enabled: sourceSettings.music_enabled,
        snow_enabled: sourceSettings.snow_enabled,
        sound_effects_enabled: sourceSettings.sound_effects_enabled ?? true,
        confetti_enabled: sourceSettings.confetti_enabled ?? true,
        is_draft: true,
      },
      owner.id,
      created.calendar.id
    );

    for (const day of sourceDays) {
      if (
        day.photo_title ||
        day.message ||
        day.caption ||
        day.activity_prompt ||
        day.quiz_question ||
        day.surprise_note ||
        (day.content_blocks && day.content_blocks.length > 0)
      ) {
        await this.updateDayContent(
          day.day_number,
          {
            photo_title: day.photo_title,
            message: day.message,
            caption: day.caption,
            scheduled_date: day.scheduled_date,
            status: 'draft',
            sort_order: day.sort_order,
            content_blocks: day.content_blocks,
            activity_prompt: day.activity_prompt,
            quiz_question: day.quiz_question,
            quiz_options: day.quiz_options,
            quiz_answer: day.quiz_answer,
            surprise_note: day.surprise_note,
            external_link: day.external_link,
          },
          owner.id,
          created.calendar.id
        );
      }
    }

    const updatedCal = await this.getCalendarSettings(created.calendar.id);
    return { calendar: updatedCal, theme };
  }

  async uploadCalendarBackgroundAudio(
    calendarId: string,
    rawBuffer: Buffer,
    ext: string,
    mimeType: string,
    actorUserId?: string
  ): Promise<CalendarSettings> {
    const ownerUserId = await resolveResourceOwnerUserId('calendar', calendarId, actorUserId);
    const relPath = `calendars/${calendarId}/bg-audio-${Date.now()}.${ext}`;
    const reservation = await reserveStorageQuota({
      ownerUserId,
      uploadedByUserId: actorUserId || ownerUserId,
      expectedBytes: rawBuffer.length,
    });

    let uploaded = false;
    const sb = getSupabaseAdminClient();
    try {
      if (sb) {
        const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
        const oldAudioPath = cal.background_audio_path || null;
        const bucket = getStorageBucketName();
        await ensurePrivateStorageBucket(sb, bucket);
        const { error: uErr } = await sb.storage
          .from(bucket)
          .upload(relPath, rawBuffer, { contentType: mimeType, upsert: false });
        if (uErr) throw new Error(uErr.message);
        uploaded = true;

        const { error: upDbErr } = await sb
          .from('calendars')
          .update({ background_audio_path: relPath })
          .eq('id', cal.id);
        if (upDbErr) throw new Error(upDbErr.message);

        await commitStorageReservation({
          reservationId: reservation.reservationId,
          ownerUserId,
          uploadedByUserId: actorUserId || ownerUserId,
          resourceType: 'calendar',
          resourceId: cal.id,
          objects: [
            {
              objectKey: relPath,
              objectType: 'audio',
              variantRole: 'background_audio',
              mimeType,
              sizeBytes: rawBuffer.length,
              isOriginal: true,
              isDerivative: false,
            },
          ],
          verifyStoredSizes: true,
        });

        if (oldAudioPath) {
          await removeStoragePathsWithQuotaAccount({
            paths: [oldAudioPath],
            ownerUserIdHint: ownerUserId,
          });
        }
        await this.logActivity(cal.id, actorUserId || null, 'background_audio_uploaded', {});
        return this.getCalendarSettings(cal.id);
      }

      const abs = resolveSafeUploadPath(relPath);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, rawBuffer);
      uploaded = true;

      const db = readLocalDb();
      const cal = this.resolveLocalCalendar(db, calendarId);
      const oldAudioPath = cal.background_audio_path || null;
      cal.background_audio_path = relPath;
      cal.updated_at = new Date().toISOString();
      writeLocalDb(db);

      await commitStorageReservation({
        reservationId: reservation.reservationId,
        ownerUserId,
        uploadedByUserId: actorUserId || ownerUserId,
        resourceType: 'calendar',
        resourceId: cal.id,
        objects: [
          {
            objectKey: relPath,
            objectType: 'audio',
            variantRole: 'background_audio',
            mimeType,
            sizeBytes: rawBuffer.length,
            isOriginal: true,
            isDerivative: false,
          },
        ],
        verifyStoredSizes: true,
      });

      if (oldAudioPath) {
        await removeStoragePathsWithQuotaAccount({
          paths: [oldAudioPath],
          ownerUserIdHint: ownerUserId,
        });
      }
      return this.getCalendarSettings(cal.id);
    } catch (err) {
      if (uploaded) {
        await removeStoragePathsWithQuotaAccount({
          paths: [relPath],
          ownerUserIdHint: ownerUserId,
        }).catch(() => {});
      }
      await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
      throw err;
    }
  }

  async uploadDayPhoto(
    dayNumber: number,
    rawBuffer: Buffer,
    metadata?: {
      photo_title?: string;
      message?: string;
      caption?: string;
      status?: DayStatus;
      allowDuplicate?: boolean;
    },
    actorUserId?: string,
    calendarId?: string
  ): Promise<{ day: CalendarDayAdmin; duplicateOfDay: number | null }> {
    const processed = await processUploadedImage(rawBuffer);
    const now = new Date().toISOString();
    const uniqueSuffix = crypto.randomBytes(6).toString('hex');
    const stamp = Date.now();
    const thumbVariant = processed.variants[0];

    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const ownerUserId = await resolveResourceOwnerUserId('calendar', cal.id, actorUserId);
      const dayDir = `${cal.id}/day-${String(dayNumber).padStart(2, '0')}/${stamp}-${uniqueSuffix}`;

      const { data: allDays } = await sb
        .from('calendar_days')
        .select('*')
        .eq('calendar_id', cal.id);

      const dup = (allDays || []).find(
        (d) => d.file_hash === processed.fileHash && d.day_number !== dayNumber
      );
      if (dup && !metadata?.allowDuplicate) {
        throw new Error(`DUPLICATE_PHOTO:This photo is already assigned to Day ${dup.day_number}`);
      }

      const target = (allDays || []).find((d) => d.day_number === dayNumber) as
        | (CalendarDayAdmin & { image_variants?: StoredImageVariantsMap | null })
        | undefined;
      if (!target) throw new Error('Calendar day not found');

      const originalStoragePath = `${dayDir}-original.${processed.originalExt}`;
      let fullStoragePath = originalStoragePath;
      const newObjects: StorageLedgerObjectInput[] = [
        {
          objectKey: originalStoragePath,
          objectType: 'image',
          variantRole: 'original',
          mimeType: processed.originalMime,
          sizeBytes: processed.originalBuffer.length,
          isOriginal: true,
          isDerivative: false,
        },
      ];
      if (
        !processed.isBrowserDisplayable &&
        processed.fullResBrowserBuffer &&
        processed.fullResBrowserMime &&
        processed.fullResBrowserExt
      ) {
        fullStoragePath = `${dayDir}-full.${processed.fullResBrowserExt}`;
        newObjects.push({
          objectKey: fullStoragePath,
          objectType: 'image',
          variantRole: 'full',
          mimeType: processed.fullResBrowserMime,
          sizeBytes: processed.fullResBrowserBuffer.length,
          isOriginal: false,
          isDerivative: true,
          parentObjectKey: originalStoragePath,
        });
      }
      for (const v of processed.variants) {
        if (v.avif) {
          newObjects.push({
            objectKey: `${dayDir}-${v.tier}.avif`,
            objectType: 'image',
            variantRole: `${v.tier}:avif`,
            mimeType: 'image/avif',
            sizeBytes: v.avif.length,
            isOriginal: false,
            isDerivative: true,
            parentObjectKey: originalStoragePath,
          });
        }
        if (v.webp) {
          newObjects.push({
            objectKey: `${dayDir}-${v.tier}.webp`,
            objectType: 'image',
            variantRole: `${v.tier}:webp`,
            mimeType: 'image/webp',
            sizeBytes: v.webp.length,
            isOriginal: false,
            isDerivative: true,
            parentObjectKey: originalStoragePath,
          });
        }
        newObjects.push({
          objectKey: `${dayDir}-${v.tier}.${v.fallbackExt}`,
          objectType: 'image',
          variantRole: `${v.tier}:fallback`,
          mimeType: v.fallbackMime,
          sizeBytes: v.fallback.length,
          isOriginal: false,
          isDerivative: true,
          parentObjectKey: originalStoragePath,
        });
      }

      const expectedBytes = newObjects.reduce((acc, o) => acc + o.sizeBytes, 0);
      const reservation = await reserveStorageQuota({
        ownerUserId,
        uploadedByUserId: actorUserId || ownerUserId,
        expectedBytes,
      });

      const uploadedKeys: string[] = [];
      try {
        const bucket = getStorageBucketName();
        await ensurePrivateStorageBucket(sb, bucket);

        const { error: origErr } = await sb.storage
          .from(bucket)
          .upload(originalStoragePath, processed.originalBuffer, {
            contentType: processed.originalMime,
            upsert: false,
          });
        if (origErr) throw new Error(origErr.message);
        uploadedKeys.push(originalStoragePath);

        if (
          fullStoragePath !== originalStoragePath &&
          processed.fullResBrowserBuffer &&
          processed.fullResBrowserMime
        ) {
          const { error: fullErr } = await sb.storage
            .from(bucket)
            .upload(fullStoragePath, processed.fullResBrowserBuffer, {
              contentType: processed.fullResBrowserMime,
              upsert: false,
            });
          if (fullErr) throw new Error(fullErr.message);
          uploadedKeys.push(fullStoragePath);
        }

        const storedVariants: StoredImageVariantsMap = {};
        for (const v of processed.variants) {
          const avifPath = v.avif ? `${dayDir}-${v.tier}.avif` : null;
          const webpPath = v.webp ? `${dayDir}-${v.tier}.webp` : null;
          const fallbackPath = `${dayDir}-${v.tier}.${v.fallbackExt}`;

          if (avifPath && v.avif) {
            const { error: uErr } = await sb.storage
              .from(bucket)
              .upload(avifPath, v.avif, { contentType: 'image/avif', upsert: false });
            if (uErr) throw new Error(uErr.message);
            uploadedKeys.push(avifPath);
          }
          if (webpPath && v.webp) {
            const { error: uErr } = await sb.storage
              .from(bucket)
              .upload(webpPath, v.webp, { contentType: 'image/webp', upsert: false });
            if (uErr) throw new Error(uErr.message);
            uploadedKeys.push(webpPath);
          }
          const { error: fErr } = await sb.storage
            .from(bucket)
            .upload(fallbackPath, v.fallback, { contentType: v.fallbackMime, upsert: false });
          if (fErr) throw new Error(fErr.message);
          uploadedKeys.push(fallbackPath);

          storedVariants[v.tier] = {
            width: v.width,
            height: v.height,
            avif_path: avifPath,
            webp_path: webpPath,
            fallback_path: fallbackPath,
          };
        }

        const thumbStoragePath = storedVariants[thumbVariant.tier]!.fallback_path;
        const keepPaths = new Set<string>([
          originalStoragePath,
          fullStoragePath,
          thumbStoragePath,
          ...extractVariantPaths(storedVariants),
        ]);

        const nextStatus: DayStatus =
          metadata?.status || (target.status === 'empty' ? 'draft' : (target.status as DayStatus));
        const baseUpdatePayload: Record<string, unknown> = {
          storage_path: fullStoragePath,
          thumbnail_path: thumbStoragePath,
          file_hash: processed.fileHash,
          status: nextStatus,
          published_at: nextStatus === 'published' ? target.published_at || now : target.published_at,
        };
        if (metadata?.photo_title !== undefined) baseUpdatePayload.photo_title = metadata.photo_title;
        if (metadata?.message !== undefined) baseUpdatePayload.message = metadata.message;
        if (metadata?.caption !== undefined) baseUpdatePayload.caption = metadata.caption;

        const fullUpdatePayload: Record<string, unknown> = {
          ...baseUpdatePayload,
          original_path: originalStoragePath,
          original_mime: processed.originalMime,
          image_width: processed.width,
          image_height: processed.height,
          is_animated: processed.isAnimated,
          image_variants: storedVariants,
        };

        let updateRes = await sb
          .from('calendar_days')
          .update(fullUpdatePayload)
          .eq('id', target.id)
          .select('*')
          .single();

        if (
          updateRes.error &&
          (isMissingColumnError(updateRes.error, 'image_variants') ||
            isMissingColumnError(updateRes.error, 'original_path') ||
            isMissingColumnError(updateRes.error, 'original_mime'))
        ) {
          updateRes = await sb
            .from('calendar_days')
            .update(baseUpdatePayload)
            .eq('id', target.id)
            .select('*')
            .single();
        }

        if (updateRes.error || !updateRes.data) {
          throw new Error(updateRes.error?.message || 'Failed to save photo record');
        }

        await commitStorageReservation({
          reservationId: reservation.reservationId,
          ownerUserId,
          uploadedByUserId: actorUserId || ownerUserId,
          resourceType: 'calendar',
          resourceId: cal.id,
          objects: newObjects,
          verifyStoredSizes: true,
        });

        const toRemove = [
          target.storage_path,
          target.thumbnail_path,
          target.original_path,
          ...extractVariantPaths(target.image_variants),
        ].filter(Boolean) as string[];
        const uniqueRemove = Array.from(new Set(toRemove)).filter((p) => !keepPaths.has(p));
        if (uniqueRemove.length > 0) {
          await removeStoragePathsWithQuotaAccount({
            paths: uniqueRemove,
            ownerUserIdHint: ownerUserId,
          });
        }

        await this.logActivity(cal.id, actorUserId || null, 'photo_uploaded', {
          dayNumber,
          status: nextStatus,
        });

        const urls = await this.getSignedUrlForDay(updateRes.data as CalendarDayAdmin, 'admin');
        return {
          day: { ...(updateRes.data as CalendarDayAdmin), ...urls },
          duplicateOfDay: dup ? dup.day_number : null,
        };
      } catch (err) {
        if (uploadedKeys.length > 0) {
          await removeStoragePathsWithQuotaAccount({
            paths: uploadedKeys,
            ownerUserIdHint: ownerUserId,
          }).catch(() => {});
        }
        await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
        throw err;
      }
    }

    const dbSnapshot = readLocalDb();
    const cal = this.resolveLocalCalendar(dbSnapshot, calendarId);
    const ownerUserId = await resolveResourceOwnerUserId('calendar', cal.id, actorUserId);
    const dayDir = `${cal.id}/day-${String(dayNumber).padStart(2, '0')}/${stamp}-${uniqueSuffix}`;

    const calDaysSnapshot = dbSnapshot.days.filter((d) => d.calendar_id === cal.id);
    const dup = calDaysSnapshot.find(
      (d) => d.file_hash === processed.fileHash && d.day_number !== dayNumber
    );
    if (dup && !metadata?.allowDuplicate) {
      throw new Error(`DUPLICATE_PHOTO:This photo is already assigned to Day ${dup.day_number}`);
    }
    if (!calDaysSnapshot.some((d) => d.day_number === dayNumber)) {
      throw new Error('Calendar day not found');
    }

    const originalStoragePath = `${dayDir}-original.${processed.originalExt}`;
    let fullStoragePath = originalStoragePath;
    const newObjects: StorageLedgerObjectInput[] = [
      {
        objectKey: originalStoragePath,
        objectType: 'image',
        variantRole: 'original',
        mimeType: processed.originalMime,
        sizeBytes: processed.originalBuffer.length,
        isOriginal: true,
        isDerivative: false,
      },
    ];
    if (!processed.isBrowserDisplayable && processed.fullResBrowserBuffer && processed.fullResBrowserExt) {
      fullStoragePath = `${dayDir}-full.${processed.fullResBrowserExt}`;
      newObjects.push({
        objectKey: fullStoragePath,
        objectType: 'image',
        variantRole: 'full',
        mimeType: processed.fullResBrowserMime || 'image/jpeg',
        sizeBytes: processed.fullResBrowserBuffer.length,
        isOriginal: false,
        isDerivative: true,
        parentObjectKey: originalStoragePath,
      });
    }
    for (const v of processed.variants) {
      if (v.avif) {
        newObjects.push({
          objectKey: `${dayDir}-${v.tier}.avif`,
          objectType: 'image',
          variantRole: `${v.tier}:avif`,
          mimeType: 'image/avif',
          sizeBytes: v.avif.length,
          isOriginal: false,
          isDerivative: true,
          parentObjectKey: originalStoragePath,
        });
      }
      if (v.webp) {
        newObjects.push({
          objectKey: `${dayDir}-${v.tier}.webp`,
          objectType: 'image',
          variantRole: `${v.tier}:webp`,
          mimeType: 'image/webp',
          sizeBytes: v.webp.length,
          isOriginal: false,
          isDerivative: true,
          parentObjectKey: originalStoragePath,
        });
      }
      newObjects.push({
        objectKey: `${dayDir}-${v.tier}.${v.fallbackExt}`,
        objectType: 'image',
        variantRole: `${v.tier}:fallback`,
        mimeType: v.fallbackMime,
        sizeBytes: v.fallback.length,
        isOriginal: false,
        isDerivative: true,
        parentObjectKey: originalStoragePath,
      });
    }

    const expectedBytes = newObjects.reduce((acc, o) => acc + o.sizeBytes, 0);
    const reservation = await reserveStorageQuota({
      ownerUserId,
      uploadedByUserId: actorUserId || ownerUserId,
      expectedBytes,
    });

    const uploadedKeys: string[] = [];
    try {
      const writeLocalRel = (rel: string, buf: Buffer) => {
        const abs = resolveSafeUploadPath(rel);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, buf);
        uploadedKeys.push(rel);
      };

      writeLocalRel(originalStoragePath, processed.originalBuffer);
      if (fullStoragePath !== originalStoragePath && processed.fullResBrowserBuffer) {
        writeLocalRel(fullStoragePath, processed.fullResBrowserBuffer);
      }

      const storedVariants: StoredImageVariantsMap = {};
      for (const v of processed.variants) {
        const avifPath = v.avif ? `${dayDir}-${v.tier}.avif` : null;
        const webpPath = v.webp ? `${dayDir}-${v.tier}.webp` : null;
        const fallbackPath = `${dayDir}-${v.tier}.${v.fallbackExt}`;

        if (avifPath && v.avif) writeLocalRel(avifPath, v.avif);
        if (webpPath && v.webp) writeLocalRel(webpPath, v.webp);
        writeLocalRel(fallbackPath, v.fallback);

        storedVariants[v.tier] = {
          width: v.width,
          height: v.height,
          avif_path: avifPath,
          webp_path: webpPath,
          fallback_path: fallbackPath,
        };
      }

      const thumbStoragePath = storedVariants[thumbVariant.tier]!.fallback_path;

      const db = readLocalDb();
      const calLive = this.resolveLocalCalendar(db, cal.id);
      const day = db.days.find((d) => d.calendar_id === calLive.id && d.day_number === dayNumber);
      if (!day) throw new Error('Calendar day not found');

      const oldPaths = [
        day.storage_path,
        day.thumbnail_path,
        day.original_path,
        ...extractVariantPaths(day.image_variants),
      ].filter(Boolean) as string[];

      day.storage_path = fullStoragePath;
      day.thumbnail_path = thumbStoragePath;
      day.original_path = originalStoragePath;
      day.original_mime = processed.originalMime;
      day.image_width = processed.width;
      day.image_height = processed.height;
      day.is_animated = processed.isAnimated;
      day.image_variants = storedVariants;
      day.file_hash = processed.fileHash;
      if (metadata?.photo_title !== undefined) day.photo_title = metadata.photo_title;
      if (metadata?.message !== undefined) day.message = metadata.message;
      if (metadata?.caption !== undefined) day.caption = metadata.caption;

      const nextStatus: DayStatus =
        metadata?.status || (day.status === 'empty' ? 'draft' : day.status);
      day.status = nextStatus;
      if (nextStatus === 'published' && !day.published_at) {
        day.published_at = now;
      }
      day.updated_at = now;
      db.activityLogs = [
        {
          id: crypto.randomUUID(),
          user_id: actorUserId || null,
          calendar_id: calLive.id,
          action: 'photo_uploaded',
          details: { dayNumber, status: nextStatus },
          created_at: now,
        },
        ...(db.activityLogs || []),
      ].slice(0, 100);
      writeLocalDb(db);

      await commitStorageReservation({
        reservationId: reservation.reservationId,
        ownerUserId,
        uploadedByUserId: actorUserId || ownerUserId,
        resourceType: 'calendar',
        resourceId: calLive.id,
        objects: newObjects,
        verifyStoredSizes: true,
      });

      if (oldPaths.length > 0) {
        await removeStoragePathsWithQuotaAccount({
          paths: oldPaths,
          ownerUserIdHint: ownerUserId,
        });
      }

      const urls = await this.getSignedUrlForDay(day, 'admin');
      return { day: { ...day, ...urls }, duplicateOfDay: dup ? dup.day_number : null };
    } catch (err) {
      if (uploadedKeys.length > 0) {
        await removeStoragePathsWithQuotaAccount({
          paths: uploadedKeys,
          ownerUserIdHint: ownerUserId,
        }).catch(() => {});
      }
      await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
      throw err;
    }
  }

  async deleteDayPhoto(
    dayNumber: number,
    actorUserId?: string,
    calendarId?: string
  ): Promise<CalendarDayAdmin> {
    const sb = getSupabaseAdminClient();
    const now = new Date().toISOString();

    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const ownerUserId = await resolveResourceOwnerUserId('calendar', cal.id, actorUserId);
      const { data: day } = await sb
        .from('calendar_days')
        .select('*')
        .eq('calendar_id', cal.id)
        .eq('day_number', dayNumber)
        .single();
      if (!day) throw new Error('Calendar day not found');

      const toRemove = Array.from(
        new Set(
          [
            day.storage_path,
            day.thumbnail_path,
            (day as CalendarDayAdmin).original_path,
            ...extractVariantPaths((day as CalendarDayAdmin).image_variants),
          ].filter(Boolean) as string[]
        )
      );

      const nextStatus: DayStatus = day.message?.trim() ? 'draft' : 'empty';
      const baseReset = {
        storage_path: null,
        thumbnail_path: null,
        file_hash: null,
        status: nextStatus,
      };
      let res = await sb
        .from('calendar_days')
        .update({
          ...baseReset,
          original_path: null,
          original_mime: null,
          image_width: null,
          image_height: null,
          is_animated: false,
          image_variants: null,
        })
        .eq('id', day.id)
        .select('*')
        .single();
      if (
        res.error &&
        (isMissingColumnError(res.error, 'image_variants') ||
          isMissingColumnError(res.error, 'original_path'))
      ) {
        res = await sb.from('calendar_days').update(baseReset).eq('id', day.id).select('*').single();
      }
      if (res.error || !res.data) throw new Error(res.error?.message || 'Failed to delete photo');

      if (toRemove.length > 0) {
        await removeStoragePathsWithQuotaAccount({
          paths: toRemove,
          ownerUserIdHint: ownerUserId,
        });
      }

      await this.logActivity(cal.id, actorUserId || null, 'photo_deleted', { dayNumber });
      return {
        ...(res.data as CalendarDayAdmin),
        photo_url: null,
        thumbnail_url: null,
        variants: null,
      };
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const ownerUserId = await resolveResourceOwnerUserId('calendar', cal.id, actorUserId);
    const day = db.days.find((d) => d.calendar_id === cal.id && d.day_number === dayNumber);
    if (!day) throw new Error('Calendar day not found');

    const oldPaths = [
      day.storage_path,
      day.thumbnail_path,
      day.original_path,
      ...extractVariantPaths(day.image_variants),
    ].filter(Boolean) as string[];

    day.storage_path = null;
    day.thumbnail_path = null;
    day.original_path = null;
    day.original_mime = null;
    day.image_width = null;
    day.image_height = null;
    day.is_animated = false;
    day.image_variants = null;
    day.file_hash = null;
    day.photo_url = null;
    day.thumbnail_url = null;
    day.variants = null;
    day.status = day.message.trim() ? 'draft' : 'empty';
    day.updated_at = now;
    writeLocalDb(db);

    if (oldPaths.length > 0) {
      await removeStoragePathsWithQuotaAccount({
        paths: oldPaths,
        ownerUserIdHint: ownerUserId,
      });
    }
    return { ...day };
  }

  async resetDayContent(
    dayNumber: number,
    actorUserId?: string,
    calendarId?: string
  ): Promise<CalendarDayAdmin> {
    await this.deleteDayPhoto(dayNumber, actorUserId, calendarId);
    return this.updateDayContent(
      dayNumber,
      {
        photo_title: '',
        message: '',
        caption: '',
        status: 'empty',
      },
      actorUserId,
      calendarId
    );
  }

  async updateSettings(
    input: {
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
      public_calendar_enabled?: boolean;
      access_mode?: AccessMode;
      new_family_password?: string;
    },
    actorUserId?: string,
    calendarId?: string
  ): Promise<CalendarSettings> {
    const now = new Date().toISOString();
    const safeTz = input.timezone ? normalizeTimezone(input.timezone) : undefined;
    const sb = getSupabaseAdminClient();

    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const basePatch: Record<string, unknown> = {
        baby_name: input.baby_name ?? cal.baby_name,
        calendar_title: input.calendar_title ?? cal.calendar_title,
        calendar_year: input.calendar_year ?? cal.calendar_year,
        start_date: input.start_date ?? cal.start_date,
        end_date: input.end_date ?? cal.end_date,
        timezone: safeTz ?? cal.timezone,
        total_days: input.total_days ?? cal.total_days,
        hero_title: input.hero_title ?? cal.hero_title,
        hero_subtitle: input.hero_subtitle ?? cal.hero_subtitle,
        countdown_visible: input.countdown_visible ?? cal.countdown_visible,
        music_enabled: input.music_enabled ?? cal.music_enabled,
        snow_enabled: input.snow_enabled ?? cal.snow_enabled,
        public_calendar_enabled: input.public_calendar_enabled ?? cal.public_calendar_enabled,
        access_mode: input.access_mode ?? cal.access_mode,
      };
      if (input.new_family_password && input.new_family_password.trim().length > 0) {
        basePatch.family_password_hash = hashSecret(input.new_family_password.trim());
      }
      const extPatch: Record<string, unknown> = {
        ...basePatch,
        ...(input.sound_effects_enabled !== undefined
          ? { sound_effects_enabled: input.sound_effects_enabled }
          : {}),
        ...(input.confetti_enabled !== undefined ? { confetti_enabled: input.confetti_enabled } : {}),
        ...(input.is_draft !== undefined ? { is_draft: input.is_draft } : {}),
        ...(input.contribution_settings !== undefined
          ? { contribution_settings: input.contribution_settings }
          : {}),
      };

      let updRes = await sb
        .from('calendars')
        .update(extPatch)
        .eq('id', cal.id)
        .select('*')
        .single();
      if (updRes.error && isMissingColumnError(updRes.error, 'sound_effects_enabled')) {
        updRes = await sb.from('calendars').update(basePatch).eq('id', cal.id).select('*').single();
      }
      const updated = updRes.data;
      if (updRes.error || !updated) throw new Error(updRes.error?.message || 'Failed to update settings');

      const targetStart = (updated as InternalCalendarRecord).start_date;
      const targetTotal = Math.min(31, Math.max(1, (updated as InternalCalendarRecord).total_days));
      if (
        (input.start_date && input.start_date !== cal.start_date) ||
        (input.total_days !== undefined && input.total_days !== cal.total_days)
      ) {
        for (let d = 1; d <= targetTotal; d++) {
          await sb.from('calendar_days').upsert(
            {
              calendar_id: cal.id,
              day_number: d,
              scheduled_date: computeScheduledDate(targetStart, d),
            },
            { onConflict: 'calendar_id,day_number' }
          );
        }
        await sb
          .from('calendar_days')
          .delete()
          .eq('calendar_id', cal.id)
          .gt('day_number', targetTotal);
      }

      await this.logActivity(cal.id, actorUserId || null, 'settings_updated', {
        accessMode: (updated as InternalCalendarRecord).access_mode,
      });

      const { family_password_hash, ...rest } = updated as InternalCalendarRecord;
      return {
        ...rest,
        start_date: String(rest.start_date || '').slice(0, 10),
        end_date: String(rest.end_date || '').slice(0, 10),
        has_family_password: Boolean(family_password_hash),
      };
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const prevStart = cal.start_date;
    if (input.baby_name !== undefined) cal.baby_name = input.baby_name;
    if (input.calendar_title !== undefined) cal.calendar_title = input.calendar_title;
    if (input.calendar_year !== undefined) cal.calendar_year = input.calendar_year;
    if (input.start_date !== undefined) cal.start_date = input.start_date;
    if (input.end_date !== undefined) cal.end_date = input.end_date;
    if (safeTz !== undefined) cal.timezone = safeTz;
    if (input.total_days !== undefined) cal.total_days = Math.min(31, Math.max(1, input.total_days));
    if (input.hero_title !== undefined) cal.hero_title = input.hero_title;
    if (input.hero_subtitle !== undefined) cal.hero_subtitle = input.hero_subtitle;
    if (input.countdown_visible !== undefined) cal.countdown_visible = input.countdown_visible;
    if (input.music_enabled !== undefined) cal.music_enabled = input.music_enabled;
    if (input.snow_enabled !== undefined) cal.snow_enabled = input.snow_enabled;
    if (input.sound_effects_enabled !== undefined) {
      cal.sound_effects_enabled = input.sound_effects_enabled;
    }
    if (input.confetti_enabled !== undefined) cal.confetti_enabled = input.confetti_enabled;
    if (input.is_draft !== undefined) cal.is_draft = input.is_draft;
    if (input.contribution_settings !== undefined) {
      cal.contribution_settings = input.contribution_settings;
    }
    if (input.public_calendar_enabled !== undefined) {
      cal.public_calendar_enabled = input.public_calendar_enabled;
    }
    if (input.access_mode !== undefined) cal.access_mode = input.access_mode;
    if (input.new_family_password && input.new_family_password.trim().length > 0) {
      cal.family_password_hash = hashSecret(input.new_family_password.trim());
    }
    cal.updated_at = now;

    for (let d = 1; d <= cal.total_days; d++) {
      let day = db.days.find((x) => x.calendar_id === cal.id && x.day_number === d);
      if (!day) {
        day = {
          id: crypto.randomUUID(),
          calendar_id: cal.id,
          day_number: d,
          sort_order: d,
          scheduled_date: computeScheduledDate(cal.start_date, d),
          storage_path: null,
          thumbnail_path: null,
          file_hash: null,
          photo_url: null,
          thumbnail_url: null,
          photo_title: '',
          message: '',
          caption: '',
          status: 'empty',
          published_at: null,
          created_at: now,
          updated_at: now,
        };
        db.days.push(day);
      } else if (input.start_date && input.start_date !== prevStart) {
        day.scheduled_date = computeScheduledDate(cal.start_date, d);
        day.updated_at = now;
      }
    }
    db.days = db.days.filter((d) => d.calendar_id !== cal.id || d.day_number <= cal.total_days);
    writeLocalDb(db);
    return this.getCalendarSettings(cal.id);
  }

  // ---------------------------------------------------------------------------
  // Family Invitations Management (Calendars & Memory Walls)
  // ---------------------------------------------------------------------------
  async listFamilyInvitations(
    calendarId?: string,
    memoryWallId?: string,
    experienceId?: string
  ): Promise<FamilyInvitationRecord[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      let query = sb
        .from('family_invitations')
        .select(
          'id, resource_type, calendar_id, memory_wall_id, experience_id, invited_name, invited_email, invited_role, token_prefix, status, expires_at, accepted_at, revoked_at, max_uses, use_count, last_used_at, created_at'
        )
        .order('created_at', { ascending: false });

      if (experienceId) {
        query = query.eq('experience_id', experienceId);
      } else if (memoryWallId) {
        query = query.eq('memory_wall_id', memoryWallId);
      } else {
        const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
        query = query.eq('calendar_id', cal.id);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return ((data || []) as Array<FamilyInvitationRecord & { experience_id?: string | null }>).map((row) => ({
        ...row,
        resource_type:
          row.resource_type === 'experience' || row.experience_id
            ? 'experience'
            : row.resource_type === 'memory_wall' || row.memory_wall_id
            ? 'memory_wall'
            : 'calendar',
        invited_role: row.invited_role === 'editor' ? 'editor' : 'viewer',
        status: computeEffectiveInvitationStatus(row),
      }));
    }

    const db = readLocalDb();
    let targetExpId: string | null = null;
    let targetWallId: string | null = null;
    let targetCalId: string | null = null;
    if (experienceId) {
      targetExpId = experienceId;
    } else if (memoryWallId) {
      targetWallId = memoryWallId;
    } else {
      targetCalId = this.resolveLocalCalendar(db, calendarId).id;
    }

    return [...(db.familyInvitations || [])]
      .filter((i) =>
        targetExpId
          ? i.experience_id === targetExpId
          : targetWallId
          ? i.memory_wall_id === targetWallId
          : i.calendar_id === targetCalId
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(({ token_hash: _h, created_by: _cb, ...rest }) => ({
        ...rest,
        resource_type:
          rest.resource_type === 'experience' || rest.experience_id
            ? 'experience'
            : rest.resource_type === 'memory_wall' || rest.memory_wall_id
            ? 'memory_wall'
            : 'calendar',
        invited_role: rest.invited_role === 'editor' ? 'editor' : 'viewer',
        status: computeEffectiveInvitationStatus(rest),
      }));
  }

  async createFamilyInvitation(input: {
    calendar_id?: string;
    memory_wall_id?: string;
    experience_id?: string;
    resource_type?: ResourceType;
    invited_role?: 'viewer' | 'editor';
    invited_name?: string;
    invited_email?: string;
    expires_in_days?: number | null;
    max_uses?: number | null;
    created_by?: string;
  }): Promise<{ invitation: FamilyInvitationRecord; rawToken: string }> {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const tokenPrefix = rawToken.slice(0, 8);
    const now = new Date().toISOString();
    const invitedName = (input.invited_name || '').trim() || 'Family & Friends';
    const invitedEmail = (input.invited_email || '').trim().toLowerCase();
    const resourceType: ResourceType =
      input.resource_type === 'experience' || input.experience_id
        ? 'experience'
        : input.resource_type === 'memory_wall' || input.memory_wall_id
        ? 'memory_wall'
        : 'calendar';
    const invitedRole: 'viewer' | 'editor' = input.invited_role === 'editor' ? 'editor' : 'viewer';

    let maxUses: number | null;
    if (input.max_uses === null) {
      maxUses = null;
    } else if (input.max_uses === undefined) {
      maxUses = 10;
    } else {
      const parsed = Number(input.max_uses);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
        throw new Error('Max uses must be a whole number of at least 1, or Unlimited.');
      }
      maxUses = parsed;
    }

    const expiresAt =
      input.expires_in_days && input.expires_in_days > 0
        ? new Date(Date.now() + input.expires_in_days * 86400 * 1000).toISOString()
        : null;

    const sb = getSupabaseAdminClient();
    if (sb) {
      const validCreatedBy =
        input.created_by && input.created_by !== 'env-admin' ? input.created_by : null;

      let calId: string | null = null;
      let wallId: string | null = null;
      let expId: string | null = null;
      if (resourceType === 'experience') {
        if (!input.experience_id) throw new Error('experience_id is required');
        expId = input.experience_id;
      } else if (resourceType === 'memory_wall') {
        if (!input.memory_wall_id) throw new Error('memory_wall_id is required');
        wallId = input.memory_wall_id;
      } else {
        const cal = await this.ensureSupabaseCalendarSeeded(sb, input.calendar_id);
        calId = cal.id;
      }

      const { data, error } = await sb
        .from('family_invitations')
        .insert({
          resource_type: resourceType,
          calendar_id: calId,
          memory_wall_id: wallId,
          experience_id: expId,
          invited_role: invitedRole,
          invited_name: invitedName,
          invited_email: invitedEmail,
          token_hash: tokenHash,
          token_prefix: tokenPrefix,
          created_by: validCreatedBy,
          status: 'pending',
          expires_at: expiresAt,
          max_uses: maxUses,
          use_count: 0,
        })
        .select(
          'id, resource_type, calendar_id, memory_wall_id, experience_id, invited_name, invited_email, invited_role, token_prefix, status, expires_at, accepted_at, revoked_at, max_uses, use_count, last_used_at, created_at'
        )
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to create invitation');

      await this.logActivity(calId, validCreatedBy, 'invitation_created', {
        resourceType,
        memoryWallId: wallId,
        experienceId: expId,
        invitedName,
        invitedEmail,
        invitedRole,
        maxUses,
      }, wallId);

      return { invitation: data as FamilyInvitationRecord, rawToken };
    }

    const db = readLocalDb();
    let calId: string | null = null;
    let wallId: string | null = null;
    let expId: string | null = null;
    if (resourceType === 'experience') {
      const exp = (db.experiences || []).find((e) => e.id === input.experience_id);
      if (!exp) throw new Error('Experience not found');
      expId = String(exp.id);
    } else if (resourceType === 'memory_wall') {
      const wall = (db.memoryWalls || []).find((w) => w.id === input.memory_wall_id);
      if (!wall) throw new Error('Memory Wall not found');
      wallId = wall.id;
    } else {
      calId = this.resolveLocalCalendar(db, input.calendar_id).id;
    }

    const record: InternalInvitationRecord = {
      id: crypto.randomUUID(),
      resource_type: resourceType,
      calendar_id: calId,
      memory_wall_id: wallId,
      experience_id: expId,
      invited_role: invitedRole,
      invited_name: invitedName,
      invited_email: invitedEmail,
      token_hash: tokenHash,
      token_prefix: tokenPrefix,
      created_by: input.created_by || null,
      status: 'pending',
      expires_at: expiresAt,
      accepted_at: null,
      revoked_at: null,
      max_uses: maxUses,
      use_count: 0,
      last_used_at: null,
      created_at: now,
    };
    db.familyInvitations = [record, ...(db.familyInvitations || [])];
    writeLocalDb(db);
    const { token_hash: _h, created_by: _cb, ...rest } = record;
    return { invitation: rest, rawToken };
  }

  async resendFamilyInvitation(
    invitationId: string,
    actorUserId?: string,
    calendarId?: string,
    memoryWallId?: string,
    experienceId?: string
  ): Promise<{ invitation: FamilyInvitationRecord; rawToken: string }> {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const tokenPrefix = rawToken.slice(0, 8);
    const sb = getSupabaseAdminClient();

    if (sb) {
      let existingQuery = sb.from('family_invitations').select('*').eq('id', invitationId);
      if (experienceId) {
        existingQuery = existingQuery.eq('experience_id', experienceId);
      } else if (memoryWallId) {
        existingQuery = existingQuery.eq('memory_wall_id', memoryWallId);
      } else {
        const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
        existingQuery = existingQuery.eq('calendar_id', cal.id);
      }
      const { data: existing } = await existingQuery.single();
      if (!existing) throw new Error('Invitation not found');

      const nextExpiresAt =
        existing.expires_at && new Date(existing.expires_at).getTime() <= Date.now()
          ? new Date(Date.now() + 30 * 86400 * 1000).toISOString()
          : existing.expires_at;

      const { data: updated, error } = await sb
        .from('family_invitations')
        .update({
          token_hash: tokenHash,
          token_prefix: tokenPrefix,
          status: 'pending',
          revoked_at: null,
          expires_at: nextExpiresAt,
        })
        .eq('id', invitationId)
        .select(
          'id, resource_type, calendar_id, memory_wall_id, experience_id, invited_name, invited_email, invited_role, token_prefix, status, expires_at, accepted_at, revoked_at, max_uses, use_count, last_used_at, created_at'
        )
        .single();
      if (error || !updated) throw new Error(error?.message || 'Failed to regenerate invitation');

      await this.logActivity(existing.calendar_id || null, actorUserId || null, 'invitation_resent', {
        invitationId,
        invitedName: existing.invited_name,
      }, existing.memory_wall_id || null);

      return { invitation: updated as FamilyInvitationRecord, rawToken };
    }

    const db = readLocalDb();
    const targetCalId = memoryWallId || experienceId ? null : this.resolveLocalCalendar(db, calendarId).id;
    const inv = (db.familyInvitations || []).find((i) =>
      experienceId
        ? i.id === invitationId && i.experience_id === experienceId
        : memoryWallId
        ? i.id === invitationId && i.memory_wall_id === memoryWallId
        : i.id === invitationId && i.calendar_id === targetCalId
    );
    if (!inv) throw new Error('Invitation not found');
    inv.token_hash = tokenHash;
    inv.token_prefix = tokenPrefix;
    inv.status = 'pending';
    inv.revoked_at = null;
    if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) {
      inv.expires_at = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    }
    writeLocalDb(db);
    const { token_hash: _h, created_by: _cb, ...rest } = inv;
    return { invitation: rest, rawToken };
  }

  async revokeFamilyInvitation(
    invitationId: string,
    actorUserId?: string,
    calendarId?: string,
    memoryWallId?: string,
    experienceId?: string
  ): Promise<void> {
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      if (experienceId) {
        const { error } = await sb
          .from('family_invitations')
          .update({ status: 'revoked', revoked_at: now })
          .eq('id', invitationId)
          .eq('experience_id', experienceId);
        if (error) throw new Error(error.message);
        await sb
          .from('experience_members')
          .update({ access_status: 'revoked', revoked_at: now })
          .eq('invitation_id', invitationId)
          .eq('experience_id', experienceId);
        await this.logActivity(null, actorUserId || null, 'invitation_revoked', { invitationId, experienceId });
        return;
      }

      if (memoryWallId) {
        const { error } = await sb
          .from('family_invitations')
          .update({ status: 'revoked', revoked_at: now })
          .eq('id', invitationId)
          .eq('memory_wall_id', memoryWallId);
        if (error) throw new Error(error.message);

        await sb
          .from('memory_wall_members')
          .update({ access_status: 'revoked', revoked_at: now })
          .eq('invitation_id', invitationId)
          .eq('memory_wall_id', memoryWallId);

        await this.logActivity(null, actorUserId || null, 'invitation_revoked', { invitationId }, memoryWallId);
        return;
      }

      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const { error } = await sb
        .from('family_invitations')
        .update({ status: 'revoked', revoked_at: now })
        .eq('id', invitationId)
        .eq('calendar_id', cal.id);
      if (error) throw new Error(error.message);

      await sb
        .from('calendar_members')
        .update({ access_status: 'revoked', revoked_at: now })
        .eq('invitation_id', invitationId)
        .eq('calendar_id', cal.id);

      await this.logActivity(cal.id, actorUserId || null, 'invitation_revoked', { invitationId });
      return;
    }

    const db = readLocalDb();
    const targetCalId = memoryWallId || experienceId ? null : this.resolveLocalCalendar(db, calendarId).id;
    const inv = (db.familyInvitations || []).find((i) =>
      experienceId
        ? i.id === invitationId && i.experience_id === experienceId
        : memoryWallId
        ? i.id === invitationId && i.memory_wall_id === memoryWallId
        : i.id === invitationId && i.calendar_id === targetCalId
    );
    if (!inv) throw new Error('Invitation not found');
    inv.status = 'revoked';
    inv.revoked_at = now;
    if (experienceId) {
      for (const mem of db.experienceMembers || []) {
        if (mem.invitation_id === invitationId && mem.experience_id === experienceId) {
          mem.access_status = 'revoked';
          mem.revoked_at = now;
        }
      }
    } else if (memoryWallId) {
      for (const mem of db.memoryWallMembers || []) {
        if (mem.invitation_id === invitationId && mem.memory_wall_id === memoryWallId) {
          mem.access_status = 'revoked';
          mem.revoked_at = now;
        }
      }
    } else {
      for (const mem of db.members || []) {
        if (mem.invitation_id === invitationId) {
          mem.access_status = 'revoked';
          mem.revoked_at = now;
        }
      }
    }
    writeLocalDb(db);
  }

  async deleteFamilyInvitation(
    invitationId: string,
    actorUserId?: string,
    calendarId?: string,
    memoryWallId?: string,
    experienceId?: string
  ): Promise<void> {
    await this.revokeFamilyInvitation(invitationId, actorUserId, calendarId, memoryWallId, experienceId);
    const sb = getSupabaseAdminClient();
    if (sb) {
      if (experienceId) {
        await sb
          .from('family_invitations')
          .delete()
          .eq('id', invitationId)
          .eq('experience_id', experienceId);
      } else if (memoryWallId) {
        await sb
          .from('family_invitations')
          .delete()
          .eq('id', invitationId)
          .eq('memory_wall_id', memoryWallId);
      } else {
        const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
        await sb
          .from('family_invitations')
          .delete()
          .eq('id', invitationId)
          .eq('calendar_id', cal.id);
      }
      return;
    }
    const db = readLocalDb();
    db.familyInvitations = (db.familyInvitations || []).filter((i) => i.id !== invitationId);
    writeLocalDb(db);
  }

  // ---------------------------------------------------------------------------
  // Family Members Management (Resource-Scoped Only — Never Mutates profiles.role)
  // ---------------------------------------------------------------------------
  async listCalendarMembers(calendarId?: string): Promise<CalendarMemberRecord[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const [{ data: members, error }, { data: invs }] = await Promise.all([
        sb
          .from('calendar_members')
          .select('*')
          .eq('calendar_id', cal.id)
          .order('created_at', { ascending: false }),
        sb
          .from('family_invitations')
          .select('id, token_prefix, status, revoked_at, expires_at, use_count, max_uses')
          .eq('calendar_id', cal.id),
      ]);
      if (error) throw new Error(error.message);

      const userIds = Array.from(
        new Set(
          ((members || []) as CalendarMemberRecord[])
            .map((m) => m.user_id)
            .filter((uid): uid is string => Boolean(uid))
        )
      );
      let profileNameMap = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: profiles } = await sb
          .from('profiles')
          .select('id, full_name')
          .in('id', userIds);
        profileNameMap = new Map(
          ((profiles || []) as Array<{ id: string; full_name: string }>).map((p) => [
            p.id,
            p.full_name || '',
          ])
        );
      }

      const invMap = new Map((invs || []).map((i) => [i.id, i]));
      return ((members || []) as CalendarMemberRecord[]).map((m) => {
        const inv = m.invitation_id ? invMap.get(m.invitation_id) : null;
        const resourceRole: ResourceRole =
          m.resource_role === 'owner'
            ? 'owner'
            : m.resource_role === 'editor' || m.can_edit_content || ['admin', 'parent', 'editor'].includes(m.role)
            ? 'editor'
            : 'viewer';
        return {
          ...m,
          resource_role: resourceRole,
          can_edit_content: resourceRole !== 'viewer',
          account_name: m.user_id ? profileNameMap.get(m.user_id) || null : null,
          can_customize_theme: Boolean(m.can_customize_theme),
          invitation_prefix: inv?.token_prefix || null,
          invitation_status: inv ? computeEffectiveInvitationStatus(inv) : null,
        };
      });
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const invMap = new Map((db.familyInvitations || []).map((i) => [i.id, i]));
    const userMap = new Map((db.users || []).map((u) => [u.id, u.full_name]));
    return [...(db.members || [])]
      .filter((m) => m.calendar_id === cal.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((m) => {
        const inv = m.invitation_id ? invMap.get(m.invitation_id) : null;
        const resourceRole: ResourceRole =
          m.resource_role === 'owner'
            ? 'owner'
            : m.resource_role === 'editor' || m.can_edit_content || ['admin', 'parent', 'editor'].includes(m.role)
            ? 'editor'
            : 'viewer';
        return {
          ...m,
          resource_role: resourceRole,
          can_edit_content: resourceRole !== 'viewer',
          account_name: m.user_id ? userMap.get(m.user_id) || null : null,
          can_customize_theme: Boolean(m.can_customize_theme),
          invitation_prefix: inv?.token_prefix || null,
          invitation_status: inv ? computeEffectiveInvitationStatus(inv) : null,
        };
      });
  }

  async revokeMemberAccess(
    memberId: string,
    actorUserId?: string,
    calendarId?: string
  ): Promise<void> {
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const { data: member } = await sb
        .from('calendar_members')
        .select('id, user_id, invitation_id, member_name, resource_role')
        .eq('id', memberId)
        .eq('calendar_id', cal.id)
        .maybeSingle();
      if (!member) throw new Error('Family member record not found');
      const ownerUid = cal.owner_user_id || cal.owner_id;
      if (member.resource_role === 'owner' || (ownerUid && member.user_id === ownerUid)) {
        throw new Error('Cannot revoke the calendar owner. Transfer ownership first.');
      }

      await sb
        .from('calendar_members')
        .update({ access_status: 'revoked', revoked_at: now })
        .eq('id', memberId);

      if (member.invitation_id) {
        await sb
          .from('family_invitations')
          .update({ status: 'revoked', revoked_at: now })
          .eq('id', member.invitation_id);
      }

      await this.logActivity(cal.id, actorUserId || null, 'member_access_revoked', {
        memberId,
        memberName: member.member_name,
      });
      return;
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const member = (db.members || []).find(
      (m) => m.id === memberId && m.calendar_id === cal.id
    );
    if (!member) throw new Error('Family member record not found');
    const ownerUid = cal.owner_user_id || cal.owner_id;
    if (member.resource_role === 'owner' || (ownerUid && member.user_id === ownerUid)) {
      throw new Error('Cannot revoke the calendar owner. Transfer ownership first.');
    }
    member.access_status = 'revoked';
    member.revoked_at = now;
    if (member.invitation_id) {
      const inv = (db.familyInvitations || []).find((i) => i.id === member.invitation_id);
      if (inv) {
        inv.status = 'revoked';
        inv.revoked_at = now;
      }
    }
    writeLocalDb(db);
  }

  async removeMember(
    memberId: string,
    actorUserId?: string,
    calendarId?: string
  ): Promise<void> {
    await this.revokeMemberAccess(memberId, actorUserId, calendarId);
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      await sb.from('calendar_members').delete().eq('id', memberId).eq('calendar_id', cal.id);
      return;
    }
    const db = readLocalDb();
    db.members = (db.members || []).filter((m) => m.id !== memberId);
    writeLocalDb(db);
  }

  async updateMemberRole(
    memberId: string,
    role: 'parent' | 'editor' | 'family_member',
    actorUserId?: string,
    calendarId?: string
  ): Promise<void> {
    const resourceRole: ResourceRole = role === 'family_member' ? 'viewer' : 'editor';
    return this.updateMemberPermissions(
      memberId,
      { role, resource_role: resourceRole },
      actorUserId,
      calendarId
    );
  }

  async updateMemberPermissions(
    memberId: string,
    updates: {
      role?: 'parent' | 'editor' | 'family_member';
      resource_role?: 'editor' | 'viewer';
      can_customize_theme?: boolean;
      can_edit_content?: boolean;
    },
    actorUserId?: string,
    calendarId?: string
  ): Promise<void> {
    const sb = getSupabaseAdminClient();
    const resolvedResourceRole: 'editor' | 'viewer' | undefined =
      updates.resource_role ??
      (updates.role === 'family_member'
        ? 'viewer'
        : updates.role === 'editor' || updates.role === 'parent'
        ? 'editor'
        : undefined);
    const legacyRole: 'editor' | 'family_member' | undefined =
      updates.role === 'parent'
        ? 'parent' as unknown as 'editor'
        : resolvedResourceRole === 'editor'
        ? 'editor'
        : resolvedResourceRole === 'viewer'
        ? 'family_member'
        : undefined;

    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const { data: member } = await sb
        .from('calendar_members')
        .select('id, user_id, member_name, role, resource_role')
        .eq('id', memberId)
        .eq('calendar_id', cal.id)
        .maybeSingle();
      if (!member) throw new Error('Family member record not found');
      if (member.resource_role === 'owner') {
        throw new Error('Cannot downgrade the calendar owner. Use ownership transfer instead.');
      }

      const patch: Record<string, unknown> = {};
      if (updates.role !== undefined || resolvedResourceRole !== undefined) {
        patch.role = updates.role || legacyRole || 'family_member';
        patch.resource_role = resolvedResourceRole || 'viewer';
        patch.can_edit_content = (resolvedResourceRole || 'viewer') === 'editor';
      }
      if (updates.can_edit_content !== undefined) {
        patch.can_edit_content = Boolean(updates.can_edit_content);
      }
      if (updates.can_customize_theme !== undefined) {
        patch.can_customize_theme =
          (resolvedResourceRole ?? member.resource_role) === 'viewer'
            ? false
            : Boolean(updates.can_customize_theme);
      }

      if (Object.keys(patch).length > 0) {
        const res = await sb.from('calendar_members').update(patch).eq('id', memberId);
        if (res.error) throw new Error(res.error.message);
      }

      await this.logActivity(cal.id, actorUserId || null, 'member_permissions_updated', {
        memberId,
        memberName: member.member_name,
        ...patch,
      });
      return;
    }

    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    const member = (db.members || []).find(
      (m) => m.id === memberId && m.calendar_id === cal.id
    );
    if (!member) throw new Error('Family member record not found');
    if (member.resource_role === 'owner') {
      throw new Error('Cannot downgrade the calendar owner. Use ownership transfer instead.');
    }

    if (updates.role !== undefined || resolvedResourceRole !== undefined) {
      member.role = updates.role || (resolvedResourceRole === 'editor' ? 'editor' : 'family_member');
      member.resource_role = resolvedResourceRole || 'viewer';
      member.can_edit_content = member.resource_role === 'editor';
    }
    if (updates.can_edit_content !== undefined) {
      member.can_edit_content = Boolean(updates.can_edit_content);
    }
    if (updates.can_customize_theme !== undefined) {
      member.can_customize_theme =
        member.resource_role === 'viewer' ? false : Boolean(updates.can_customize_theme);
    }
    writeLocalDb(db);
  }

  // ---------------------------------------------------------------------------
  // Activity Logs
  // ---------------------------------------------------------------------------
  async logActivity(
    calendarId: string | null,
    userId: string | null,
    action: string,
    details: Record<string, unknown> = {},
    memoryWallId: string | null = null
  ): Promise<void> {
    const sb = getSupabaseAdminClient();
    const safeUserId = userId && userId !== 'env-admin' ? userId : null;
    if (sb) {
      try {
        await sb.from('activity_logs').insert({
          calendar_id: calendarId,
          memory_wall_id: memoryWallId,
          user_id: safeUserId,
          action,
          details,
        });
      } catch {
        // Non-fatal activity logging failure
      }
      return;
    }
    const db = readLocalDb();
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: safeUserId,
        calendar_id: calendarId,
        memory_wall_id: memoryWallId,
        action,
        details,
        created_at: new Date().toISOString(),
      },
      ...(db.activityLogs || []),
    ].slice(0, 150);
    writeLocalDb(db);
  }

  async listRecentActivity(limit = 12, calendarId?: string): Promise<ActivityLogRecord[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const cal = await this.ensureSupabaseCalendarSeeded(sb, calendarId);
      const { data } = await sb
        .from('activity_logs')
        .select('*')
        .eq('calendar_id', cal.id)
        .order('created_at', { ascending: false })
        .limit(limit);
      return (data || []) as ActivityLogRecord[];
    }
    const db = readLocalDb();
    const cal = this.resolveLocalCalendar(db, calendarId);
    return (db.activityLogs || [])
      .filter((a) => a.calendar_id === cal.id)
      .slice(0, limit);
  }

  // ---------------------------------------------------------------------------
  // Public / Family Days with Strict Date & Status Enforcement
  // ---------------------------------------------------------------------------
  async getPublicDaysWithSignedUrls(calendar: CalendarSettings): Promise<CalendarDayAdmin[]> {
    const days = await this.getAdminDays(calendar.id);
    return Promise.all(
      days.map(async (day) => {
        const unlocked = isDateUnlocked(day.scheduled_date, calendar.timezone);
        const isEligible =
          unlocked && (day.status === 'published' || day.status === 'scheduled');
        if (!isEligible) {
          return {
            ...day,
            photo_url: null,
            thumbnail_url: null,
            variants: null,
            photo_title: '',
            message: '',
            caption: '',
            content_blocks: [],
            media_items: [],
            activity_prompt: '',
            quiz_question: '',
            quiz_options: [],
            quiz_answer: '',
            surprise_note: '',
            external_link: '',
            audio_url: null,
            video_url: null,
          };
        }
        const urls = await this.getSignedUrlForDay(day, 'public');
        return { ...day, ...urls };
      })
    );
  }

  // ---------------------------------------------------------------------------
  // Global Appearance & Brand Studio (Strictly Isolated from calendar_settings)
  // ---------------------------------------------------------------------------
  private validateGlobalColorInput(rawColors?: Partial<GlobalColorTokens>): void {
    if (!rawColors || typeof rawColors !== 'object') return;
    const keys: Array<keyof GlobalColorTokens> = [
      'primary',
      'secondary',
      'accent',
      'highlight',
      'christmasGreen',
      'background',
      'surface',
      'text',
      'muted',
      'border',
      'success',
      'warning',
      'error',
    ];
    for (const k of keys) {
      const val = rawColors[k];
      if (val !== undefined && !isValidHexColor(String(val))) {
        throw new Error(`Invalid HEX color for "${k}": "${String(val)}". Use #RRGGBB format.`);
      }
    }
  }

  async getGlobalAppearance(): Promise<{
    appearance: GlobalAppearanceConfig;
    hasPrevious: boolean;
  }> {
    const cached = publicResponseCache.get<{
      appearance: GlobalAppearanceConfig;
      hasPrevious: boolean;
    }>('public:global-appearance');
    if (cached) {
      return cached;
    }

    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const [{ data: row, error }, { count }] = await Promise.all([
          sb
            .from('global_appearance_settings')
            .select(
              'id, active_theme_id, custom_color_tokens, typography_settings, interface_settings, updated_by, updated_at'
            )
            .eq('singleton_key', 'default')
            .maybeSingle(),
          sb
            .from('global_appearance_history')
            .select('id', { count: 'exact', head: true }),
        ]);

        if (!error && row) {
          const result = {
            appearance: mergeGlobalAppearance(row as Partial<GlobalAppearanceConfig>),
            hasPrevious: (count || 0) > 0,
          };
          publicResponseCache.set('public:global-appearance', result, 60_000);
          return result;
        }

        if (error && !isMissingRelationError(error)) {
          throw new Error(error.message);
        }
      } catch (err) {
        if (!isMissingRelationError(err as { message?: string; code?: string })) {
          throw err;
        }
      }

      // Safe fallback when migration 007 hasn't run yet
      const db = readLocalDb();
      const result = {
        appearance: mergeGlobalAppearance(db.globalAppearance),
        hasPrevious: (db.globalAppearanceHistory || []).length > 0,
      };
      publicResponseCache.set('public:global-appearance', result, 60_000);
      return result;
    }

    const db = readLocalDb();
    const result = {
      appearance: mergeGlobalAppearance(db.globalAppearance),
      hasPrevious: (db.globalAppearanceHistory || []).length > 0,
    };
    publicResponseCache.set('public:global-appearance', result, 60_000);
    return result;
  }

  async getAdminGlobalAppearance(): Promise<{
    appearance: GlobalAppearanceConfig;
    history: GlobalAppearanceHistoryRecord[];
    hasPrevious: boolean;
  }> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const [{ appearance, hasPrevious }, histRes] = await Promise.all([
          this.getGlobalAppearance(),
          sb
            .from('global_appearance_history')
            .select('*')
            .order('changed_at', { ascending: false })
            .limit(20),
        ]);

        if (!histRes.error) {
          return {
            appearance,
            history: (histRes.data || []) as GlobalAppearanceHistoryRecord[],
            hasPrevious,
          };
        }
      } catch {
        // fallback cleanly
      }
    }

    const db = readLocalDb();
    const history = (db.globalAppearanceHistory || []).slice(0, 20);
    return {
      appearance: mergeGlobalAppearance(db.globalAppearance),
      history,
      hasPrevious: history.length > 0,
    };
  }

  async updateGlobalAppearance(
    updates: Partial<GlobalAppearanceConfig>,
    actor?: UserProfile | null
  ): Promise<{
    appearance: GlobalAppearanceConfig;
    history: GlobalAppearanceHistoryRecord[];
    hasPrevious: boolean;
  }> {
    if (
      updates.active_theme_id &&
      !VALID_GLOBAL_THEME_IDS.includes(updates.active_theme_id)
    ) {
      throw new Error('Invalid global theme ID.');
    }
    this.validateGlobalColorInput(updates.custom_color_tokens);

    const { appearance: current } = await this.getGlobalAppearance();
    const targetThemeId = (updates.active_theme_id ||
      current.active_theme_id) as GlobalThemeId;

    const mergedNext = mergeGlobalAppearance({
      ...current,
      ...updates,
      active_theme_id: targetThemeId,
      custom_color_tokens: {
        ...current.custom_color_tokens,
        ...(updates.custom_color_tokens || {}),
      },
      typography_settings: {
        ...current.typography_settings,
        ...(updates.typography_settings || {}),
      },
      interface_settings: {
        ...current.interface_settings,
        ...(updates.interface_settings || {}),
      },
    });

    const now = new Date().toISOString();
    const safeActorId =
      actor?.id && actor.id !== 'env-admin' ? actor.id : null;
    const actorEmail = actor?.email || 'platform-admin';

    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data: savedRow, error } = await sb
          .from('global_appearance_settings')
          .upsert(
            {
              singleton_key: 'default',
              active_theme_id: mergedNext.active_theme_id,
              custom_color_tokens: mergedNext.custom_color_tokens,
              typography_settings: mergedNext.typography_settings,
              interface_settings: mergedNext.interface_settings,
              updated_by: safeActorId,
              updated_at: now,
            },
            { onConflict: 'singleton_key' }
          )
          .select('*')
          .single();

        if (!error && savedRow) {
          const savedAppearance = mergeGlobalAppearance(
            savedRow as Partial<GlobalAppearanceConfig>
          );
          await sb.from('global_appearance_history').insert({
            previous_theme_id: current.active_theme_id,
            new_theme_id: savedAppearance.active_theme_id,
            previous_snapshot: current,
            new_snapshot: savedAppearance,
            changed_by: safeActorId,
            changed_by_email: actorEmail,
            changed_at: now,
          });
          publicResponseCache.delete('public:global-appearance');
          return this.getAdminGlobalAppearance();
        }
        if (error && !isMissingRelationError(error)) {
          throw new Error(error.message);
        }
      } catch (err) {
        if (!isMissingRelationError(err as { message?: string; code?: string })) {
          throw err;
        }
      }
    }

    const db = readLocalDb();
    const savedAppearance: GlobalAppearanceConfig = {
      ...mergedNext,
      id: current.id || 'default',
      updated_by: safeActorId,
      updated_at: now,
    };
    const historyEntry: GlobalAppearanceHistoryRecord = {
      id: crypto.randomUUID(),
      previous_theme_id: current.active_theme_id,
      new_theme_id: savedAppearance.active_theme_id,
      previous_snapshot: current,
      new_snapshot: savedAppearance,
      changed_by: safeActorId,
      changed_by_email: actorEmail,
      changed_at: now,
    };
    db.globalAppearance = savedAppearance;
    db.globalAppearanceHistory = [
      historyEntry,
      ...(db.globalAppearanceHistory || []),
    ].slice(0, 30);
    writeLocalDb(db);
    return this.getAdminGlobalAppearance();
  }

  async applyGlobalTheme(
    themeId: GlobalThemeId,
    actor?: UserProfile | null
  ): Promise<{
    appearance: GlobalAppearanceConfig;
    history: GlobalAppearanceHistoryRecord[];
    hasPrevious: boolean;
  }> {
    const def = getGlobalThemeDefinition(themeId);
    const { appearance: current } = await this.getGlobalAppearance();
    return this.updateGlobalAppearance(
      {
        active_theme_id: def.id,
        custom_color_tokens: { ...def.colors },
        typography_settings: { ...current.typography_settings, ...def.typography },
        interface_settings: { ...current.interface_settings, ...def.interface },
      },
      actor
    );
  }

  async restorePreviousGlobalAppearance(actor?: UserProfile | null): Promise<{
    appearance: GlobalAppearanceConfig;
    history: GlobalAppearanceHistoryRecord[];
    hasPrevious: boolean;
  }> {
    const { history } = await this.getAdminGlobalAppearance();
    const latest = history[0];
    if (!latest || !latest.previous_snapshot) {
      throw new Error('No previous global theme history is available to restore.');
    }
    const prev = mergeGlobalAppearance(latest.previous_snapshot);
    return this.updateGlobalAppearance(
      {
        active_theme_id: prev.active_theme_id,
        custom_color_tokens: prev.custom_color_tokens,
        typography_settings: prev.typography_settings,
        interface_settings: prev.interface_settings,
      },
      actor
    );
  }

  async resetGlobalAppearance(
    scope: 'theme' | 'all',
    themeId?: GlobalThemeId,
    actor?: UserProfile | null
  ): Promise<{
    appearance: GlobalAppearanceConfig;
    history: GlobalAppearanceHistoryRecord[];
    hasPrevious: boolean;
  }> {
    const { appearance: current } = await this.getGlobalAppearance();
    if (scope === 'theme') {
      const target = getGlobalThemeDefinition(themeId || current.active_theme_id);
      return this.updateGlobalAppearance(
        {
          active_theme_id: target.id,
          custom_color_tokens: { ...target.colors },
        },
        actor
      );
    }
    const defaults = buildDefaultGlobalAppearance(themeId || DEFAULT_GLOBAL_THEME_ID);
    return this.updateGlobalAppearance(defaults, actor);
  }

  // ---------------------------------------------------------------------------
  // Multi-Tenant Standalone Memory Walls & Personal Workspace
  // ---------------------------------------------------------------------------
  private async signMemoryWallRecord(
    record: InternalMemoryWallRecord,
    scope: 'public' | 'admin'
  ): Promise<MemoryWallRecord> {
    let background_image_url: string | null = null;
    let background_fallback_url: string | null = null;
    let background_mobile_variant_url: string | null = null;
    let mobile_background_image_url: string | null = null;
    let mobile_background_fallback_url: string | null = null;

    const sb = getSupabaseAdminClient();
    if (sb) {
      const bucket = getStorageBucketName();
      if (record.background_image_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(record.background_image_path, 900);
        background_image_url = data?.signedUrl || null;
      }
      if (record.background_image_fallback_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(record.background_image_fallback_path, 900);
        background_fallback_url = data?.signedUrl || null;
      }
      if (record.background_image_mobile_variant_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(record.background_image_mobile_variant_path, 900);
        background_mobile_variant_url = data?.signedUrl || null;
      }
      if (record.mobile_background_image_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(record.mobile_background_image_path, 900);
        mobile_background_image_url = data?.signedUrl || null;
      }
      if (record.mobile_background_image_fallback_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(record.mobile_background_image_fallback_path, 900);
        mobile_background_fallback_url = data?.signedUrl || null;
      }
    } else {
      background_image_url = record.background_image_path
        ? signMemoryWallBgMediaUrl(record.id, 'desktop-webp', record.background_image_path, scope)
        : null;
      background_fallback_url = record.background_image_fallback_path
        ? signMemoryWallBgMediaUrl(record.id, 'desktop-fallback', record.background_image_fallback_path, scope)
        : null;
      background_mobile_variant_url = record.background_image_mobile_variant_path
        ? signMemoryWallBgMediaUrl(record.id, 'desktop-mobile', record.background_image_mobile_variant_path, scope)
        : null;
      mobile_background_image_url = record.mobile_background_image_path
        ? signMemoryWallBgMediaUrl(record.id, 'mobile-webp', record.mobile_background_image_path, scope)
        : null;
      mobile_background_fallback_url = record.mobile_background_image_fallback_path
        ? signMemoryWallBgMediaUrl(record.id, 'mobile-fallback', record.mobile_background_image_fallback_path, scope)
        : null;
    }

    const {
      background_image_path,
      background_image_fallback_path,
      background_image_mobile_variant_path,
      mobile_background_image_path,
      mobile_background_image_fallback_path,
      ...rest
    } = record;

    return {
      ...rest,
      background_image_url,
      background_fallback_url,
      background_mobile_variant_url,
      mobile_background_image_url,
      mobile_background_fallback_url,
      has_desktop_image: Boolean(background_image_path || background_image_fallback_path),
      has_mobile_image: Boolean(mobile_background_image_path || mobile_background_image_fallback_path),
    };
  }

  async signMemoryWallEntry(
    entry: MemoryWallEntryRecord,
    scope: 'public' | 'admin'
  ): Promise<MemoryWallEntryRecord> {
    const sb = getSupabaseAdminClient();
    const rawMediaItems = Array.isArray(entry.media_items) ? entry.media_items : [];
    const originalPath = entry.original_path || entry.storage_path;
    if (sb) {
      const bucket = getStorageBucketName();
      let photo_url: string | null = null;
      let thumbnail_url: string | null = null;
      let original_url: string | null = null;
      if (entry.storage_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(entry.storage_path, 900);
        photo_url = data?.signedUrl || null;
      }
      if (entry.thumbnail_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(entry.thumbnail_path, 900);
        thumbnail_url = data?.signedUrl || null;
      }
      if (originalPath) {
        if (originalPath === entry.storage_path && photo_url) {
          original_url = photo_url;
        } else {
          const { data } = await sb.storage.from(bucket).createSignedUrl(originalPath, 900);
          original_url = data?.signedUrl || null;
        }
      }
      let variants: SignedImageVariantsMap | null = null;
      if (entry.image_variants && Object.keys(entry.image_variants).length > 0) {
        variants = {};
        for (const [tierKey, meta] of Object.entries(entry.image_variants)) {
          if (!meta || !meta.fallback_path) continue;
          const [avifRes, webpRes, fallbackRes] = await Promise.all([
            meta.avif_path ? sb.storage.from(bucket).createSignedUrl(meta.avif_path, 900) : Promise.resolve({ data: null }),
            meta.webp_path ? sb.storage.from(bucket).createSignedUrl(meta.webp_path, 900) : Promise.resolve({ data: null }),
            sb.storage.from(bucket).createSignedUrl(meta.fallback_path, 900),
          ]);
          if (fallbackRes.data?.signedUrl) {
            variants[tierKey as ImageVariantTier] = {
              width: meta.width,
              height: meta.height,
              avif_url: avifRes.data?.signedUrl || null,
              webp_url: webpRes.data?.signedUrl || null,
              fallback_url: fallbackRes.data.signedUrl,
            };
          }
        }
        if (Object.keys(variants).length === 0) variants = null;
      }
      const signedMediaItems = await Promise.all(
        rawMediaItems.map(async (item) => {
          if (!item.storage_path) return item;
          const [{ data }, thumbRes] = await Promise.all([
            sb.storage.from(bucket).createSignedUrl(item.storage_path, 900),
            item.thumbnail_path
              ? sb.storage.from(bucket).createSignedUrl(item.thumbnail_path, 900)
              : Promise.resolve({ data: null }),
          ]);
          const signedPrimary = data?.signedUrl || item.signed_url || null;
          return {
            ...item,
            signed_url: signedPrimary,
            thumbnail_url:
              item.media_kind === 'image'
                ? thumbRes.data?.signedUrl || signedPrimary || item.thumbnail_url || null
                : item.thumbnail_url || null,
          };
        })
      );
      return { ...entry, photo_url, thumbnail_url, original_url, variants, media_items: signedMediaItems };
    }

    let variants: SignedImageVariantsMap | null = null;
    if (entry.image_variants && Object.keys(entry.image_variants).length > 0) {
      variants = {};
      for (const [tierKey, meta] of Object.entries(entry.image_variants)) {
        if (!meta || !meta.fallback_path) continue;
        variants[tierKey as ImageVariantTier] = {
          width: meta.width,
          height: meta.height,
          avif_url: meta.avif_path
            ? signMemoryWallVariantUrl(entry.memory_wall_id, entry.id, tierKey, 'avif', meta.avif_path, scope)
            : null,
          webp_url: meta.webp_path
            ? signMemoryWallVariantUrl(entry.memory_wall_id, entry.id, tierKey, 'webp', meta.webp_path, scope)
            : null,
          fallback_url: signMemoryWallVariantUrl(
            entry.memory_wall_id,
            entry.id,
            tierKey,
            'fallback',
            meta.fallback_path,
            scope
          ),
        };
      }
      if (Object.keys(variants).length === 0) variants = null;
    }

    const signedMediaItems = rawMediaItems.map((item) => {
      if (!item.storage_path) return item;
      const signed = signMediaAssetUrl(item.id, item.storage_path, scope);
      const signedThumb = item.thumbnail_path
        ? signMediaAssetUrl(item.id, item.thumbnail_path, scope, 900, 'thumb')
        : signed;
      return {
        ...item,
        signed_url: signed,
        thumbnail_url: item.media_kind === 'image' ? signedThumb : item.thumbnail_url || null,
      };
    });
    return {
      ...entry,
      photo_url: entry.storage_path
        ? signMemoryWallEntryMediaUrl(entry.memory_wall_id, entry.id, 'full', entry.storage_path, scope)
        : null,
      thumbnail_url: entry.thumbnail_path
        ? signMemoryWallEntryMediaUrl(entry.memory_wall_id, entry.id, 'thumb', entry.thumbnail_path, scope)
        : null,
      original_url: originalPath
        ? signMemoryWallEntryMediaUrl(entry.memory_wall_id, entry.id, 'original', originalPath, scope)
        : null,
      variants,
      media_items: signedMediaItems,
    };
  }

  async getMemoryWallPermissions(
    wallId: string,
    user: UserProfile
  ): Promise<{
    role: ResourceRole | null;
    canEditContent: boolean;
    canCustomizeTheme: boolean;
  }> {
    if (user.id === 'env-admin' || user.role === 'admin') {
      return { role: 'owner', canEditContent: true, canCustomizeTheme: true };
    }

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: wall } = await sb
        .from('memory_walls')
        .select('id, owner_user_id')
        .eq('id', wallId)
        .maybeSingle();
      if (!wall) return { role: null, canEditContent: false, canCustomizeTheme: false };
      if (wall.owner_user_id === user.id) {
        return { role: 'owner', canEditContent: true, canCustomizeTheme: true };
      }
      const { data: mem } = await sb
        .from('memory_wall_members')
        .select('resource_role, can_upload_photos, can_customize_theme, access_status, revoked_at')
        .eq('memory_wall_id', wallId)
        .eq('user_id', user.id)
        .eq('access_status', 'active')
        .is('revoked_at', null)
        .limit(1)
        .maybeSingle();
      if (!mem) return { role: null, canEditContent: false, canCustomizeTheme: false };
      if (mem.resource_role === 'owner') {
        return { role: 'owner', canEditContent: true, canCustomizeTheme: true };
      }
      if (mem.resource_role === 'editor') {
        return {
          role: 'editor',
          canEditContent: true,
          canCustomizeTheme: Boolean(mem.can_customize_theme),
        };
      }
      return { role: 'viewer', canEditContent: false, canCustomizeTheme: false };
    }

    const db = readLocalDb();
    const wall = (db.memoryWalls || []).find((w) => w.id === wallId);
    if (!wall) return { role: null, canEditContent: false, canCustomizeTheme: false };
    if (wall.owner_user_id === user.id) {
      return { role: 'owner', canEditContent: true, canCustomizeTheme: true };
    }
    const mem = (db.memoryWallMembers || []).find(
      (m) =>
        m.memory_wall_id === wallId &&
        m.user_id === user.id &&
        m.access_status === 'active' &&
        !m.revoked_at
    );
    if (!mem) return { role: null, canEditContent: false, canCustomizeTheme: false };
    if (mem.resource_role === 'owner') {
      return { role: 'owner', canEditContent: true, canCustomizeTheme: true };
    }
    if (mem.resource_role === 'editor') {
      return {
        role: 'editor',
        canEditContent: true,
        canCustomizeTheme: Boolean(mem.can_customize_theme),
      };
    }
    return { role: 'viewer', canEditContent: false, canCustomizeTheme: false };
  }

  async isMemoryWallOwner(wallId: string, user: UserProfile): Promise<boolean> {
    const perms = await this.getMemoryWallPermissions(wallId, user);
    return perms.role === 'owner';
  }

  async hasActiveMemoryWallMemberAccess(wallId: string, userId: string): Promise<boolean> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: mem } = await sb
        .from('memory_wall_members')
        .select('id, invitation_id')
        .eq('memory_wall_id', wallId)
        .eq('user_id', userId)
        .eq('access_status', 'active')
        .is('revoked_at', null)
        .limit(1)
        .maybeSingle();
      if (!mem) return false;
      if (mem.invitation_id) {
        const { data: inv } = await sb
          .from('family_invitations')
          .select('revoked_at, status, expires_at')
          .eq('id', mem.invitation_id)
          .maybeSingle();
        if (inv && (inv.revoked_at || inv.status === 'revoked')) return false;
        if (inv?.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) return false;
      }
      return true;
    }

    const db = readLocalDb();
    return Boolean(
      (db.memoryWallMembers || []).some(
        (m) =>
          m.memory_wall_id === wallId &&
          m.user_id === userId &&
          m.access_status === 'active' &&
          !m.revoked_at
      )
    );
  }

  async listUserMemoryWalls(user: UserProfile): Promise<{
    owned: MemoryWallSummary[];
    shared: MemoryWallSummary[];
  }> {
    const isPlatformAdmin = user.role === 'admin' || user.id === 'env-admin';
    const sb = getSupabaseAdminClient();

    if (sb) {
      try {
        const { data: memberships } =
          user.id === 'env-admin'
            ? { data: [] as MemoryWallMemberRecord[] }
            : await sb
                .from('memory_wall_members')
                .select('*')
                .eq('user_id', user.id)
                .eq('access_status', 'active')
                .is('revoked_at', null);

        const memByWall = new Map(
          ((memberships || []) as MemoryWallMemberRecord[]).map((m) => [m.memory_wall_id, m])
        );
        const memberWallIds = Array.from(memByWall.keys());

        let walls: InternalMemoryWallRecord[] = [];
        if (isPlatformAdmin) {
          const { data: allWalls, error } = await sb
            .from('memory_walls')
            .select('*')
            .order('updated_at', { ascending: false });
          if (error) {
            if (isMissingRelationError(error)) return { owned: [], shared: [] };
            throw new Error(error.message);
          }
          walls = (allWalls || []) as InternalMemoryWallRecord[];
        } else {
          const [ownedWallsRes, memberWallsRes] = await Promise.all([
            isUuidString(user.id)
              ? sb.from('memory_walls').select('*').eq('owner_user_id', user.id)
              : Promise.resolve({ data: [] as InternalMemoryWallRecord[], error: null }),
            memberWallIds.length > 0
              ? sb.from('memory_walls').select('*').in('id', memberWallIds)
              : Promise.resolve({ data: [] as InternalMemoryWallRecord[], error: null }),
          ]);
          const firstErr = ownedWallsRes.error || memberWallsRes.error;
          if (firstErr) {
            if (isMissingRelationError(firstErr)) return { owned: [], shared: [] };
            throw new Error(firstErr.message);
          }
          const dedup = new Map<string, InternalMemoryWallRecord>();
          for (const w of [
            ...((ownedWallsRes.data || []) as InternalMemoryWallRecord[]),
            ...((memberWallsRes.data || []) as InternalMemoryWallRecord[]),
          ]) {
            dedup.set(w.id, w);
          }
          walls = Array.from(dedup.values()).sort((a, b) =>
            String(b.updated_at || '').localeCompare(String(a.updated_at || ''))
          );
        }

        if (walls.length === 0) {
          return { owned: [], shared: [] };
        }

        const wallIds = walls.map((w) => w.id);
        const ownerIds = Array.from(
          new Set(walls.map((w) => w.owner_user_id || '').filter((id) => Boolean(id) && isUuidString(id)))
        );

        const [{ data: allMembers }, { data: allEntries }, { data: profiles }] = await Promise.all([
          sb
            .from('memory_wall_members')
            .select('memory_wall_id')
            .in('memory_wall_id', wallIds)
            .eq('access_status', 'active')
            .is('revoked_at', null),
          sb
            .from('memory_wall_entries')
            .select('id, memory_wall_id, thumbnail_path, storage_path')
            .in('memory_wall_id', wallIds)
            .order('created_at', { ascending: false }),
          ownerIds.length > 0
            ? sb.from('profiles').select('id, full_name, email').in('id', ownerIds)
            : Promise.resolve({ data: [] as Array<{ id: string; full_name?: string; email?: string }> }),
        ]);

        const memberCountByWall = new Map<string, number>();
        for (const m of (allMembers || []) as Array<{ memory_wall_id: string }>) {
          memberCountByWall.set(m.memory_wall_id, (memberCountByWall.get(m.memory_wall_id) || 0) + 1);
        }
        const ownerNameById = new Map<string, string>();
        for (const p of (profiles || []) as Array<{ id: string; full_name?: string; email?: string }>) {
          ownerNameById.set(p.id, p.full_name?.trim() || p.email || 'Member');
        }
        const entriesCountByWall = new Map<string, number>();
        const coverByWall = new Map<string, { thumbnail_path: string | null; storage_path: string | null }>();
        for (const e of (allEntries || []) as Array<{
          memory_wall_id: string;
          thumbnail_path: string | null;
          storage_path: string | null;
        }>) {
          entriesCountByWall.set(e.memory_wall_id, (entriesCountByWall.get(e.memory_wall_id) || 0) + 1);
          if (!coverByWall.has(e.memory_wall_id) && (e.thumbnail_path || e.storage_path)) {
            coverByWall.set(e.memory_wall_id, e);
          }
        }

        const bucket = getStorageBucketName();
        const eligible: Array<{
          wall: InternalMemoryWallRecord;
          isOwner: boolean;
          resourceRole: ResourceRole;
          canEditContent: boolean;
          canCustomizeTheme: boolean;
          sharedCount: number;
          sharingStatus: MemoryWallSummary['sharing_status'];
          targetPath: string | null;
        }> = [];

        for (const wall of walls) {
          const mem = memByWall.get(wall.id);
          const isDirectOwner = wall.owner_user_id === user.id || (isPlatformAdmin && !wall.owner_user_id);
          const isMemberOwner = Boolean(mem && mem.resource_role === 'owner');
          if (!isPlatformAdmin && !isDirectOwner && !mem) continue;

          const isOwner = isDirectOwner || isMemberOwner;
          const resourceRole: ResourceRole = isOwner
            ? 'owner'
            : mem?.resource_role === 'editor' || isPlatformAdmin
            ? 'editor'
            : 'viewer';
          const canEditContent = resourceRole === 'owner' || resourceRole === 'editor' || isPlatformAdmin;
          const canCustomizeTheme =
            isOwner || isPlatformAdmin || Boolean(resourceRole === 'editor' && mem?.can_customize_theme);
          const sharedCount = memberCountByWall.get(wall.id) || 0;
          const sharingStatus: MemoryWallSummary['sharing_status'] =
            wall.access_mode === 'public' ? 'public' : sharedCount > 0 ? 'shared' : 'private';

          const cover = coverByWall.get(wall.id);
          const targetPath = cover?.thumbnail_path || cover?.storage_path || null;
          eligible.push({
            wall,
            isOwner,
            resourceRole,
            canEditContent,
            canCustomizeTheme,
            sharedCount,
            sharingStatus,
            targetPath,
          });
        }

        const coverUrls = await Promise.all(
          eligible.map(async (item) => {
            if (!item.targetPath) return null;
            const { data: signed } = await sb.storage.from(bucket).createSignedUrl(item.targetPath, 900);
            return signed?.signedUrl || null;
          })
        );

        const owned: MemoryWallSummary[] = [];
        const shared: MemoryWallSummary[] = [];

        eligible.forEach((item, idx) => {
          const { wall } = item;
          const summary: MemoryWallSummary = {
            id: wall.id,
            owner_user_id: wall.owner_user_id,
            owner_name: wall.owner_user_id
              ? ownerNameById.get(wall.owner_user_id) || 'Owner'
              : 'Platform Studio',
            title: wall.title,
            description: wall.description || '',
            theme_id: getThemePreset(wall.theme_id).id,
            layout_style: (wall.layout_style || 'masonry') as MemoryWallLayout,
            access_mode: wall.access_mode,
            cover_url: coverUrls[idx] || null,
            entries_count: entriesCountByWall.get(wall.id) || 0,
            shared_members_count: item.sharedCount,
            sharing_status: item.sharingStatus,
            is_owner: item.isOwner,
            resource_role: item.resourceRole,
            can_edit_content: item.canEditContent,
            can_upload_photos: item.canEditContent,
            can_customize_theme: item.canCustomizeTheme,
            is_archived: Boolean(wall.is_archived),
            created_at: wall.created_at,
            updated_at: wall.updated_at,
          };

          if (item.isOwner) owned.push(summary);
          else shared.push(summary);
        });

        return { owned, shared };
      } catch (err) {
        if (isMissingRelationError(err as { message?: string; code?: string })) {
          return { owned: [], shared: [] };
        }
        throw err;
      }
    }

    const db = readLocalDb();
    const ownerNameById = new Map<string, string>(
      (db.users || []).map((u) => [u.id, u.full_name?.trim() || u.email])
    );
    const owned: MemoryWallSummary[] = [];
    const shared: MemoryWallSummary[] = [];

    for (const wall of [...(db.memoryWalls || [])].sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at)
    )) {
      const mem = (db.memoryWallMembers || []).find(
        (m) =>
          m.memory_wall_id === wall.id &&
          m.user_id === user.id &&
          m.access_status === 'active' &&
          !m.revoked_at
      );
      const isDirectOwner = wall.owner_user_id === user.id || (isPlatformAdmin && !wall.owner_user_id);
      const isMemberOwner = Boolean(mem && mem.resource_role === 'owner');
      if (!isPlatformAdmin && !isDirectOwner && !mem) continue;

      const isOwner = isDirectOwner || isMemberOwner;
      const resourceRole: ResourceRole = isOwner
        ? 'owner'
        : mem?.resource_role === 'editor' || isPlatformAdmin
        ? 'editor'
        : 'viewer';
      const canEditContent = resourceRole === 'owner' || resourceRole === 'editor' || isPlatformAdmin;
      const canCustomizeTheme =
        isOwner || isPlatformAdmin || Boolean(resourceRole === 'editor' && mem?.can_customize_theme);
      const sharedCount = (db.memoryWallMembers || []).filter(
        (m) => m.memory_wall_id === wall.id && m.access_status === 'active' && !m.revoked_at
      ).length;
      const sharingStatus: MemoryWallSummary['sharing_status'] =
        wall.access_mode === 'public' ? 'public' : sharedCount > 0 ? 'shared' : 'private';

      const wallEntries = (db.memoryWallEntries || []).filter((e) => e.memory_wall_id === wall.id);
      const coverEntry = wallEntries.find((e) => Boolean(e.thumbnail_path || e.storage_path));
      const coverUrl = coverEntry
        ? signMemoryWallEntryMediaUrl(
            wall.id,
            coverEntry.id,
            coverEntry.thumbnail_path ? 'thumb' : 'full',
            (coverEntry.thumbnail_path || coverEntry.storage_path)!,
            'admin'
          )
        : null;

      const summary: MemoryWallSummary = {
        id: wall.id,
        owner_user_id: wall.owner_user_id,
        owner_name: wall.owner_user_id ? ownerNameById.get(wall.owner_user_id) || 'Owner' : 'Platform Studio',
        title: wall.title,
        description: wall.description || '',
        theme_id: getThemePreset(wall.theme_id).id,
        layout_style: (wall.layout_style || 'masonry') as MemoryWallLayout,
        access_mode: wall.access_mode,
        cover_url: coverUrl,
        entries_count: wallEntries.length,
        shared_members_count: sharedCount,
        sharing_status: sharingStatus,
        is_owner: isOwner,
        resource_role: resourceRole,
        can_edit_content: canEditContent,
        can_upload_photos: canEditContent,
        can_customize_theme: canCustomizeTheme,
        is_archived: Boolean(wall.is_archived),
        created_at: wall.created_at,
        updated_at: wall.updated_at,
      };

      if (isOwner) owned.push(summary);
      else shared.push(summary);
    }

    return { owned, shared };
  }

  async getWorkspaceOverview(user: UserProfile): Promise<WorkspaceOverviewResponse> {
    const [allCalendars, walls] = await Promise.all([
      this.listUserCalendars(user),
      this.listUserMemoryWalls(user),
    ]);
    const ownedCalendars = allCalendars.filter((c) => c.is_owner);
    const sharedCalendars = allCalendars.filter((c) => !c.is_owner);

    const accessibleCalendarIds = allCalendars.map((c) => c.id);
    const accessibleWallIds = [...walls.owned, ...walls.shared].map((w) => w.id);
    let recentActivity: ActivityLogRecord[] = [];
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const filters: string[] = [];
        if (user.id !== 'env-admin') filters.push(`user_id.eq.${user.id}`);
        if (accessibleCalendarIds.length > 0) {
          filters.push(`calendar_id.in.(${accessibleCalendarIds.join(',')})`);
        }
        if (accessibleWallIds.length > 0) {
          filters.push(`memory_wall_id.in.(${accessibleWallIds.join(',')})`);
        }
        if (filters.length > 0) {
          const { data } = await sb
            .from('activity_logs')
            .select('*')
            .or(filters.join(','))
            .order('created_at', { ascending: false })
            .limit(15);
          recentActivity = (data || []) as ActivityLogRecord[];
        }
      } catch {
        recentActivity = [];
      }
    } else {
      const db = readLocalDb();
      const calSet = new Set(accessibleCalendarIds);
      const wallSet = new Set(accessibleWallIds);
      recentActivity = (db.activityLogs || [])
        .filter(
          (a) =>
            a.user_id === user.id ||
            (a.calendar_id && calSet.has(a.calendar_id)) ||
            (a.memory_wall_id && wallSet.has(a.memory_wall_id))
        )
        .slice(0, 15);
    }

    return {
      user,
      ownedCalendars,
      sharedCalendars,
      ownedMemoryWalls: walls.owned,
      sharedMemoryWalls: walls.shared,
      recentActivity,
      storageBackend: resolveRuntimeStorageMode(),
      counts: {
        ownedCalendars: ownedCalendars.length,
        sharedCalendars: sharedCalendars.length,
        ownedMemoryWalls: walls.owned.length,
        sharedMemoryWalls: walls.shared.length,
        totalPhotos:
          ownedCalendars.reduce((sum, c) => sum + (c.photos_count || 0), 0) +
          walls.owned.reduce((sum, w) => sum + (w.entries_count || 0), 0),
      },
    };
  }

  async createMemoryWall(
    input: {
      title: string;
      description?: string;
      theme_id?: ThemeId;
      layout_style?: MemoryWallLayout;
      access_mode?: AccessMode;
    },
    owner: UserProfile
  ): Promise<MemoryWallRecord> {
    const ownerUuid = owner.id !== 'env-admin' ? owner.id : null;
    if (!ownerUuid) {
      throw new Error('Sign in with a registered user account to own a Memory Wall.');
    }
    const preset = getThemePreset(input.theme_id);
    const now = new Date().toISOString();
    const layoutStyle: MemoryWallLayout = input.layout_style || 'masonry';
    const accessMode: AccessMode = input.access_mode || 'invite';
    const defaults = buildDefaultThemeConfig(preset.id, '', ownerUuid);

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: inserted, error } = await sb
        .from('memory_walls')
        .insert({
          owner_user_id: ownerUuid,
          title: input.title.trim(),
          description: (input.description || '').trim(),
          theme_id: preset.id,
          layout_style: layoutStyle,
          background_type: defaults.background_type,
          background_preset_id: defaults.background_preset_id,
          use_same_background_on_mobile: defaults.use_same_background_on_mobile,
          background_color: defaults.background_color,
          gradient_settings: defaults.gradient_settings,
          background_position: defaults.background_position,
          background_overlay: defaults.background_overlay,
          background_effects: defaults.background_effects,
          typography_settings: defaults.typography_settings,
          tile_settings: defaults.tile_settings,
          custom_design_settings: defaults.custom_design_settings,
          access_mode: accessMode,
          public_wall_enabled: accessMode === 'public',
          is_archived: false,
        })
        .select('*')
        .single();
      if (error || !inserted) throw new Error(error?.message || 'Failed to create Memory Wall');
      await this.logActivity(
        null,
        ownerUuid,
        'memory_wall_created',
        {
          title: inserted.title,
          themeId: preset.id,
        },
        inserted.id
      );
      return this.signMemoryWallRecord(inserted as InternalMemoryWallRecord, 'admin');
    }

    const db = readLocalDb();
    const record: InternalMemoryWallRecord = {
      id: crypto.randomUUID(),
      owner_user_id: ownerUuid,
      title: input.title.trim(),
      description: (input.description || '').trim(),
      theme_id: preset.id,
      layout_style: layoutStyle,
      background_type: defaults.background_type,
      background_preset_id: defaults.background_preset_id,
      use_same_background_on_mobile: defaults.use_same_background_on_mobile,
      background_color: defaults.background_color,
      gradient_settings: defaults.gradient_settings,
      background_position: defaults.background_position,
      background_overlay: defaults.background_overlay,
      background_effects: defaults.background_effects,
      typography_settings: defaults.typography_settings,
      tile_settings: defaults.tile_settings,
      custom_design_settings: defaults.custom_design_settings,
      background_image_path: null,
      background_image_fallback_path: null,
      background_image_mobile_variant_path: null,
      mobile_background_image_path: null,
      mobile_background_image_fallback_path: null,
      access_mode: accessMode,
      public_wall_enabled: accessMode === 'public',
      is_archived: false,
      created_at: now,
      updated_at: now,
    };
    db.memoryWalls = [record, ...(db.memoryWalls || [])];
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: ownerUuid,
        calendar_id: null,
        memory_wall_id: record.id,
        action: 'memory_wall_created',
        details: { title: record.title, themeId: preset.id },
        created_at: now,
      },
      ...(db.activityLogs || []),
    ].slice(0, 150);
    writeLocalDb(db);
    return this.signMemoryWallRecord(record, 'admin');
  }

  private async getInternalMemoryWallRecord(wallId: string): Promise<InternalMemoryWallRecord> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('memory_walls')
        .select('*')
        .eq('id', wallId)
        .maybeSingle();
      if (error || !data) throw new Error('Memory Wall not found.');
      return data as InternalMemoryWallRecord;
    }
    const db = readLocalDb();
    const wall = (db.memoryWalls || []).find((w) => w.id === wallId);
    if (!wall) throw new Error('Memory Wall not found.');
    return wall;
  }

  async getMemoryWallDetail(
    wallId: string,
    viewerUser: UserProfile | null,
    hasInviteSession: boolean
  ): Promise<MemoryWallDetailResponse> {
    const wall = await this.getInternalMemoryWallRecord(wallId);
    let viewerRole: ResourceRole | null = null;
    let canEditContent = false;
    let canCustomizeTheme = false;

    if (viewerUser) {
      const perms = await this.getMemoryWallPermissions(wallId, viewerUser);
      viewerRole = perms.role;
      canEditContent = perms.canEditContent;
      canCustomizeTheme = perms.canCustomizeTheme;
    }

    const isPublic = wall.access_mode === 'public';
    const hasAccess = isPublic || Boolean(viewerRole) || hasInviteSession;

    if (!hasAccess) {
      const defaults = buildDefaultThemeConfig('elegant-christmas', '', null);
      return {
        requires_access: true,
        access_mode: wall.access_mode,
        access_reason: viewerUser ? 'unauthorized' : 'invite_required',
        wall: {
          id: '',
          owner_user_id: null,
          title: 'Private Memory Wall',
          description: '',
          theme_id: 'elegant-christmas',
          layout_style: 'masonry',
          background_type: 'theme',
          background_preset_id: defaults.background_preset_id,
          use_same_background_on_mobile: true,
          background_color: defaults.background_color,
          gradient_settings: defaults.gradient_settings,
          background_position: defaults.background_position,
          background_overlay: defaults.background_overlay,
          background_effects: defaults.background_effects,
          typography_settings: defaults.typography_settings,
          tile_settings: defaults.tile_settings,
          custom_design_settings: defaults.custom_design_settings,
          background_image_url: null,
          background_fallback_url: null,
          background_mobile_variant_url: null,
          mobile_background_image_url: null,
          mobile_background_fallback_url: null,
          has_desktop_image: false,
          has_mobile_image: false,
          access_mode: wall.access_mode,
          public_wall_enabled: wall.public_wall_enabled,
          is_archived: false,
          created_at: '',
          updated_at: '',
        },
        entries: [],
        resource_role: null,
        can_edit_content: false,
        can_upload_photos: false,
        can_customize_theme: false,
      };
    }

    const scope: 'admin' | 'public' = canEditContent ? 'admin' : 'public';
    const signedWall = await this.signMemoryWallRecord(wall, scope);

    const sb = getSupabaseAdminClient();
    let rawEntries: MemoryWallEntryRecord[] = [];
    if (sb) {
      const { data } = await sb
        .from('memory_wall_entries')
        .select('*')
        .eq('memory_wall_id', wall.id)
        .order('entry_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      rawEntries = (data || []) as MemoryWallEntryRecord[];
    } else {
      const db = readLocalDb();
      rawEntries = (db.memoryWallEntries || []).filter((e) => e.memory_wall_id === wall.id);
    }

    rawEntries.sort((a, b) => {
      const aOrder = typeof a.sort_order === 'number' ? a.sort_order : 0;
      const bOrder = typeof b.sort_order === 'number' ? b.sort_order : 0;
      if (aOrder > 0 && bOrder > 0 && aOrder !== bOrder) return aOrder - bOrder;
      if (aOrder > 0 && bOrder <= 0) return 1;
      if (bOrder > 0 && aOrder <= 0) return -1;
      return (
        (b.entry_date || b.created_at).localeCompare(a.entry_date || a.created_at) ||
        b.created_at.localeCompare(a.created_at)
      );
    });

    const visibleEntries = rawEntries.filter((e) => {
      const status = e.approval_status || 'approved';
      if (canEditContent) return true;
      if (viewerUser && e.author_user_id === viewerUser.id) return status !== 'rejected';
      return status === 'approved';
    });

    const signedEntries = await Promise.all(
      visibleEntries.map((e) => this.signMemoryWallEntry(e, scope))
    );
    const allowContributorUpload =
      canEditContent ||
      (Boolean(viewerUser && (viewerRole || hasInviteSession)) &&
        wall.contribution_settings?.publishPolicy === 'all_members');

    return {
      requires_access: false,
      access_mode: wall.access_mode,
      wall: signedWall,
      entries: signedEntries,
      resource_role: viewerRole || (hasInviteSession ? 'viewer' : null),
      can_edit_content: canEditContent,
      can_upload_photos: allowContributorUpload,
      can_customize_theme: canCustomizeTheme,
    };
  }

  async updateMemoryWall(
    wallId: string,
    updates: {
      title?: string;
      description?: string;
      theme_id?: ThemeId;
      layout_style?: MemoryWallLayout;
      scrapbook_settings?: ScrapbookSettings;
      contribution_settings?: ContributionSettings;
      background_type?: CalendarThemeConfig['background_type'];
      background_preset_id?: string | null;
      use_same_background_on_mobile?: boolean;
      background_color?: string;
      gradient_settings?: Partial<CalendarThemeConfig['gradient_settings']>;
      background_position?: Partial<CalendarThemeConfig['background_position']>;
      background_overlay?: Partial<CalendarThemeConfig['background_overlay']>;
      background_effects?: Partial<CalendarThemeConfig['background_effects']>;
      typography_settings?: Partial<CalendarThemeConfig['typography_settings']>;
      tile_settings?: Partial<CalendarThemeConfig['tile_settings']>;
      custom_design_settings?: Partial<CalendarThemeConfig['custom_design_settings']>;
      access_mode?: AccessMode;
      public_wall_enabled?: boolean;
      is_archived?: boolean;
    },
    actorUserId?: string
  ): Promise<MemoryWallRecord> {
    const existing = await this.getInternalMemoryWallRecord(wallId);
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();

    if (sb) {
      const patch: Record<string, unknown> = {};
      if (updates.title !== undefined) patch.title = updates.title.trim();
      if (updates.description !== undefined) patch.description = updates.description;
      if (updates.theme_id !== undefined) patch.theme_id = getThemePreset(updates.theme_id).id;
      if (updates.layout_style !== undefined) patch.layout_style = updates.layout_style;
      if (updates.scrapbook_settings !== undefined) {
        patch.scrapbook_settings = updates.scrapbook_settings;
      }
      if (updates.contribution_settings !== undefined) {
        patch.contribution_settings = updates.contribution_settings;
      }
      if (updates.background_type !== undefined) patch.background_type = updates.background_type;
      if (updates.background_preset_id !== undefined) patch.background_preset_id = updates.background_preset_id;
      if (updates.use_same_background_on_mobile !== undefined) {
        patch.use_same_background_on_mobile = updates.use_same_background_on_mobile;
      }
      if (updates.background_color !== undefined) patch.background_color = updates.background_color;
      if (updates.gradient_settings !== undefined) {
        patch.gradient_settings = { ...existing.gradient_settings, ...updates.gradient_settings };
      }
      if (updates.background_position !== undefined) {
        patch.background_position = { ...existing.background_position, ...updates.background_position };
      }
      if (updates.background_overlay !== undefined) {
        patch.background_overlay = { ...existing.background_overlay, ...updates.background_overlay };
      }
      if (updates.background_effects !== undefined) {
        patch.background_effects = { ...existing.background_effects, ...updates.background_effects };
      }
      if (updates.typography_settings !== undefined) {
        patch.typography_settings = { ...existing.typography_settings, ...updates.typography_settings };
      }
      if (updates.tile_settings !== undefined) {
        patch.tile_settings = { ...existing.tile_settings, ...updates.tile_settings };
      }
      if (updates.custom_design_settings !== undefined) {
        patch.custom_design_settings = {
          ...existing.custom_design_settings,
          ...updates.custom_design_settings,
        };
      }
      if (updates.access_mode !== undefined) {
        patch.access_mode = updates.access_mode;
        patch.public_wall_enabled = updates.access_mode === 'public';
      }
      if (updates.public_wall_enabled !== undefined) {
        patch.public_wall_enabled = updates.public_wall_enabled;
      }
      if (updates.is_archived !== undefined) patch.is_archived = updates.is_archived;

      let updRes = await sb
        .from('memory_walls')
        .update(patch)
        .eq('id', wallId)
        .select('*')
        .single();
      if (updRes.error && isMissingColumnError(updRes.error, 'scrapbook_settings')) {
        const { scrapbook_settings: _s, contribution_settings: _c, ...compatPatch } = patch;
        updRes = await sb.from('memory_walls').update(compatPatch).eq('id', wallId).select('*').single();
      }
      if (updRes.error || !updRes.data) {
        throw new Error(updRes.error?.message || 'Failed to update Memory Wall');
      }
      await this.logActivity(
        null,
        actorUserId || null,
        'memory_wall_updated',
        {
          title: updRes.data.title,
        },
        wallId
      );
      return this.signMemoryWallRecord(updRes.data as InternalMemoryWallRecord, 'admin');
    }

    const db = readLocalDb();
    const wall = (db.memoryWalls || []).find((w) => w.id === wallId);
    if (!wall) throw new Error('Memory Wall not found.');
    if (updates.title !== undefined) wall.title = updates.title.trim();
    if (updates.description !== undefined) wall.description = updates.description;
    if (updates.theme_id !== undefined) wall.theme_id = getThemePreset(updates.theme_id).id;
    if (updates.layout_style !== undefined) wall.layout_style = updates.layout_style;
    if (updates.scrapbook_settings !== undefined) {
      wall.scrapbook_settings = updates.scrapbook_settings;
    }
    if (updates.contribution_settings !== undefined) {
      wall.contribution_settings = updates.contribution_settings;
    }
    if (updates.background_type !== undefined) wall.background_type = updates.background_type;
    if (updates.background_preset_id !== undefined) wall.background_preset_id = updates.background_preset_id;
    if (updates.use_same_background_on_mobile !== undefined) {
      wall.use_same_background_on_mobile = updates.use_same_background_on_mobile;
    }
    if (updates.background_color !== undefined) wall.background_color = updates.background_color;
    if (updates.gradient_settings !== undefined) {
      wall.gradient_settings = { ...wall.gradient_settings, ...updates.gradient_settings };
    }
    if (updates.background_position !== undefined) {
      wall.background_position = { ...wall.background_position, ...updates.background_position };
    }
    if (updates.background_overlay !== undefined) {
      wall.background_overlay = { ...wall.background_overlay, ...updates.background_overlay };
    }
    if (updates.background_effects !== undefined) {
      wall.background_effects = { ...wall.background_effects, ...updates.background_effects };
    }
    if (updates.typography_settings !== undefined) {
      wall.typography_settings = { ...wall.typography_settings, ...updates.typography_settings };
    }
    if (updates.tile_settings !== undefined) {
      wall.tile_settings = { ...wall.tile_settings, ...updates.tile_settings };
    }
    if (updates.custom_design_settings !== undefined) {
      wall.custom_design_settings = {
        ...wall.custom_design_settings,
        ...updates.custom_design_settings,
      };
    }
    if (updates.access_mode !== undefined) {
      wall.access_mode = updates.access_mode;
      wall.public_wall_enabled = updates.access_mode === 'public';
    }
    if (updates.public_wall_enabled !== undefined) {
      wall.public_wall_enabled = updates.public_wall_enabled;
    }
    if (updates.is_archived !== undefined) wall.is_archived = updates.is_archived;
    wall.updated_at = now;
    writeLocalDb(db);
    return this.signMemoryWallRecord(wall, 'admin');
  }

  async duplicateMemoryWall(
    wallId: string,
    newTitle: string,
    owner: UserProfile
  ): Promise<MemoryWallRecord> {
    const source = await this.getInternalMemoryWallRecord(wallId);
    const created = await this.createMemoryWall(
      {
        title: newTitle.trim() || `${source.title} (Copy)`,
        description: source.description,
        theme_id: source.theme_id,
        layout_style: source.layout_style,
        access_mode: 'invite',
      },
      owner
    );

    const updated = await this.updateMemoryWall(
      created.id,
      {
        theme_id: source.theme_id,
        layout_style: source.layout_style,
        scrapbook_settings: source.scrapbook_settings,
        contribution_settings: source.contribution_settings,
        background_type: source.background_type === 'image' ? 'theme' : source.background_type,
        background_preset_id: source.background_preset_id,
        use_same_background_on_mobile: source.use_same_background_on_mobile,
        background_color: source.background_color,
        gradient_settings: source.gradient_settings,
        background_position: source.background_position,
        background_overlay: source.background_overlay,
        background_effects: source.background_effects,
        typography_settings: source.typography_settings,
        tile_settings: source.tile_settings,
        custom_design_settings: source.custom_design_settings,
      },
      owner.id
    );

    await this.logActivity(
      null,
      owner.id !== 'env-admin' ? owner.id : null,
      'memory_wall_duplicated',
      { sourceWallId: wallId, title: updated.title },
      updated.id
    );
    return updated;
  }

  async deleteMemoryWall(wallId: string): Promise<void> {
    const ownerUserId = await resolveResourceOwnerUserId('memory_wall', wallId);
    const sb = getSupabaseAdminClient();
    if (sb) {
      const wall = await this.getInternalMemoryWallRecord(wallId);
      const { data: entries } = await sb
        .from('memory_wall_entries')
        .select('*')
        .eq('memory_wall_id', wallId);
      const paths: string[] = [];
      for (const e of (entries || []) as Array<MemoryWallEntryRecord>) {
        if (e.storage_path) paths.push(e.storage_path);
        if (e.thumbnail_path) paths.push(e.thumbnail_path);
        if (e.original_path) paths.push(e.original_path);
        paths.push(...extractVariantPaths(e.image_variants));
      }
      for (const p of [
        wall.background_image_path,
        wall.background_image_fallback_path,
        wall.background_image_mobile_variant_path,
        wall.mobile_background_image_path,
        wall.mobile_background_image_fallback_path,
      ]) {
        if (p) paths.push(p);
      }
      const { data: wallMediaAssets } = await sb
        .from('media_assets')
        .select('storage_path, thumbnail_path, original_path, image_variants')
        .eq('resource_type', 'memory_wall')
        .eq('resource_id', wallId);
      for (const ma of (wallMediaAssets || []) as Array<{
        storage_path?: string | null;
        thumbnail_path?: string | null;
        original_path?: string | null;
        image_variants?: StoredImageVariantsMap | null;
      }>) {
        if (ma.storage_path) paths.push(ma.storage_path);
        if (ma.thumbnail_path) paths.push(ma.thumbnail_path);
        if (ma.original_path) paths.push(ma.original_path);
        paths.push(...extractVariantPaths(ma.image_variants));
      }
      const { error } = await sb.from('memory_walls').delete().eq('id', wallId);
      if (error) throw new Error(error.message);
      await sb.from('media_assets').delete().eq('resource_type', 'memory_wall').eq('resource_id', wallId);
      if (paths.length > 0) {
        await removeStoragePathsWithQuotaAccount({ paths, ownerUserIdHint: ownerUserId });
      }
      return;
    }

    const db = readLocalDb();
    const wall = (db.memoryWalls || []).find((w) => w.id === wallId);
    if (!wall) throw new Error('Memory Wall not found.');

    const paths: string[] = [];
    for (const p of [
      wall.background_image_path,
      wall.background_image_fallback_path,
      wall.background_image_mobile_variant_path,
      wall.mobile_background_image_path,
      wall.mobile_background_image_fallback_path,
    ]) {
      if (p) paths.push(p);
    }
    for (const e of (db.memoryWallEntries || []).filter((x) => x.memory_wall_id === wallId)) {
      for (const p of [
        e.storage_path,
        e.thumbnail_path,
        e.original_path,
        ...extractVariantPaths(e.image_variants),
      ]) {
        if (p) paths.push(p);
      }
    }
    for (const ma of (db.mediaAssets || []).filter(
      (a) => a.resource_type === 'memory_wall' && a.resource_id === wallId
    )) {
      if (ma.storage_path) paths.push(String(ma.storage_path));
      if (ma.thumbnail_path) paths.push(String(ma.thumbnail_path));
      if (ma.original_path) paths.push(String(ma.original_path));
      paths.push(...extractVariantPaths(ma.image_variants as StoredImageVariantsMap | undefined));
    }

    db.memoryWalls = (db.memoryWalls || []).filter((w) => w.id !== wallId);
    db.memoryWallEntries = (db.memoryWallEntries || []).filter((e) => e.memory_wall_id !== wallId);
    db.memoryWallMembers = (db.memoryWallMembers || []).filter((m) => m.memory_wall_id !== wallId);
    db.mediaAssets = (db.mediaAssets || []).filter(
      (a) => !(a.resource_type === 'memory_wall' && a.resource_id === wallId)
    );
    db.familyInvitations = (db.familyInvitations || []).filter((i) => i.memory_wall_id !== wallId);
    db.activityLogs = (db.activityLogs || []).filter((a) => a.memory_wall_id !== wallId);
    writeLocalDb(db);

    if (paths.length > 0) {
      await removeStoragePathsWithQuotaAccount({ paths, ownerUserIdHint: ownerUserId });
    }
  }

  async transferMemoryWallOwnership(
    wallId: string,
    targetIdentifier: string,
    actorUser: UserProfile
  ): Promise<MemoryWallRecord> {
    const rawTarget = targetIdentifier.trim();
    const cleanTarget = rawTarget.toLowerCase();
    if (!cleanTarget) throw new Error('Target user email or ID is required.');
    const sb = getSupabaseAdminClient();

    if (sb) {
      const wall = await this.getInternalMemoryWallRecord(wallId);
      const profileQuery = isUuidString(rawTarget)
        ? sb.from('profiles').select('id, email, full_name').eq('id', rawTarget).limit(1).maybeSingle()
        : sb.from('profiles').select('id, email, full_name').ilike('email', cleanTarget).limit(1).maybeSingle();
      const { data: targetProfile } = await profileQuery;
      if (!targetProfile) {
        throw new Error('Recipient account not found. They must have a registered account first.');
      }
      const prevOwnerId = wall.owner_user_id;
      const { data: updated, error } = await sb
        .from('memory_walls')
        .update({ owner_user_id: targetProfile.id })
        .eq('id', wallId)
        .select('*')
        .single();
      if (error || !updated) throw new Error(error?.message || 'Failed to transfer ownership');

      await sb
        .from('memory_wall_members')
        .delete()
        .eq('memory_wall_id', wallId)
        .eq('user_id', targetProfile.id);

      if (prevOwnerId && prevOwnerId !== targetProfile.id && isUuidString(prevOwnerId)) {
        const { data: existingPrevMember } = await sb
          .from('memory_wall_members')
          .select('id')
          .eq('memory_wall_id', wallId)
          .eq('user_id', prevOwnerId)
          .maybeSingle();

        const prevOwnerFields = {
          memory_wall_id: wallId,
          user_id: prevOwnerId,
          member_name: actorUser.full_name || actorUser.email,
          member_email: actorUser.email,
          resource_role: 'editor',
          can_upload_photos: true,
          can_customize_theme: true,
          access_status: 'active',
          revoked_at: null,
        };

        if (existingPrevMember?.id) {
          await sb.from('memory_wall_members').update(prevOwnerFields).eq('id', existingPrevMember.id);
        } else {
          await sb.from('memory_wall_members').insert(prevOwnerFields);
        }
      }
      await transferResourceStorageOwner({
        resourceType: 'memory_wall',
        resourceId: wallId,
        newOwnerUserId: targetProfile.id,
      }).catch(() => {});
      await this.logActivity(null, actorUser.id, 'memory_wall_ownership_transferred', {
        newOwnerId: targetProfile.id,
        newOwnerEmail: targetProfile.email,
      }, wallId);
      return this.signMemoryWallRecord(updated as InternalMemoryWallRecord, 'admin');
    }

    const db = readLocalDb();
    const wall = (db.memoryWalls || []).find((w) => w.id === wallId);
    if (!wall) throw new Error('Memory Wall not found.');
    const targetUser = (db.users || []).find(
      (u) => u.id === targetIdentifier.trim() || u.email.toLowerCase() === cleanTarget
    );
    if (!targetUser) {
      throw new Error('Recipient account not found. They must have a registered account first.');
    }

    const prevOwnerId = wall.owner_user_id;
    wall.owner_user_id = targetUser.id;
    wall.updated_at = new Date().toISOString();

    if (prevOwnerId && prevOwnerId !== targetUser.id) {
      const exists = (db.memoryWallMembers || []).some(
        (m) => m.memory_wall_id === wallId && m.user_id === prevOwnerId && !m.revoked_at
      );
      if (!exists) {
        db.memoryWallMembers = [
          ...(db.memoryWallMembers || []),
          {
            id: crypto.randomUUID(),
            memory_wall_id: wallId,
            user_id: prevOwnerId,
            invitation_id: null,
            member_name: actorUser.full_name || actorUser.email,
            member_email: actorUser.email,
            resource_role: 'editor',
            can_upload_photos: true,
            can_customize_theme: true,
            access_status: 'active',
            last_access_at: new Date().toISOString(),
            revoked_at: null,
            created_at: new Date().toISOString(),
          },
        ];
      }
    }
    db.memoryWallMembers = (db.memoryWallMembers || []).filter(
      (m) => !(m.memory_wall_id === wallId && m.user_id === targetUser.id)
    );
    writeLocalDb(db);
    await transferResourceStorageOwner({
      resourceType: 'memory_wall',
      resourceId: wallId,
      newOwnerUserId: targetUser.id,
    }).catch(() => {});
    return this.signMemoryWallRecord(wall, 'admin');
  }

  async uploadMemoryWallBackground(
    wallId: string,
    device: 'desktop' | 'mobile',
    rawBuffer: Buffer,
    actorUserId?: string
  ): Promise<MemoryWallRecord> {
    const wall = await this.getInternalMemoryWallRecord(wallId);
    const ownerUserId = await resolveResourceOwnerUserId('memory_wall', wall.id, actorUserId);
    const { webpBuffer, fallbackBuffer, mobileVariantBuffer } =
      await processBackgroundImageBuffers(rawBuffer, device);
    const uniqueSuffix = crypto.randomBytes(6).toString('hex');
    const stamp = Date.now();
    const prefix = `memory-walls/${wall.owner_user_id}/bg-${wall.id}/${device}-${stamp}-${uniqueSuffix}`;
    const webpPath = `${prefix}.webp`;
    const fallbackPath = `${prefix}.jpg`;
    const mobileVariantPath = mobileVariantBuffer ? `${prefix}-mobile.webp` : null;

    const oldPaths = (
      device === 'desktop'
        ? [
            wall.background_image_path,
            wall.background_image_fallback_path,
            wall.background_image_mobile_variant_path,
          ]
        : [wall.mobile_background_image_path, wall.mobile_background_image_fallback_path]
    ).filter(Boolean) as string[];

    const newObjects: StorageLedgerObjectInput[] = [
      {
        objectKey: webpPath,
        objectType: 'image',
        variantRole: `background_${device}_webp`,
        mimeType: 'image/webp',
        sizeBytes: webpBuffer.length,
        isOriginal: true,
        isDerivative: false,
      },
      {
        objectKey: fallbackPath,
        objectType: 'image',
        variantRole: `background_${device}_fallback`,
        mimeType: 'image/jpeg',
        sizeBytes: fallbackBuffer.length,
        isOriginal: false,
        isDerivative: true,
        parentObjectKey: webpPath,
      },
    ];
    if (mobileVariantPath && mobileVariantBuffer) {
      newObjects.push({
        objectKey: mobileVariantPath,
        objectType: 'image',
        variantRole: 'background_desktop_mobile_variant',
        mimeType: 'image/webp',
        sizeBytes: mobileVariantBuffer.length,
        isOriginal: false,
        isDerivative: true,
        parentObjectKey: webpPath,
      });
    }
    const expectedBytes = newObjects.reduce((acc, o) => acc + o.sizeBytes, 0);
    const reservation = await reserveStorageQuota({
      ownerUserId,
      uploadedByUserId: actorUserId || ownerUserId,
      expectedBytes,
    });

    const uploadedKeys: string[] = [];
    const sb = getSupabaseAdminClient();
    try {
      if (sb) {
        const bucket = getStorageBucketName();
        await ensurePrivateStorageBucket(sb, bucket);
        const { error: u1 } = await sb.storage
          .from(bucket)
          .upload(webpPath, webpBuffer, { contentType: 'image/webp', upsert: false });
        if (u1) throw new Error(u1.message);
        uploadedKeys.push(webpPath);
        const { error: u2 } = await sb.storage
          .from(bucket)
          .upload(fallbackPath, fallbackBuffer, { contentType: 'image/jpeg', upsert: false });
        if (u2) throw new Error(u2.message);
        uploadedKeys.push(fallbackPath);
        if (mobileVariantPath && mobileVariantBuffer) {
          const { error: u3 } = await sb.storage
            .from(bucket)
            .upload(mobileVariantPath, mobileVariantBuffer, { contentType: 'image/webp', upsert: false });
          if (u3) throw new Error(u3.message);
          uploadedKeys.push(mobileVariantPath);
        }

        const patch =
          device === 'desktop'
            ? {
                background_type: 'image',
                background_image_path: webpPath,
                background_image_fallback_path: fallbackPath,
                background_image_mobile_variant_path: mobileVariantPath,
              }
            : {
                background_type: 'image',
                mobile_background_image_path: webpPath,
                mobile_background_image_fallback_path: fallbackPath,
                use_same_background_on_mobile: false,
              };
        const { data: updated, error } = await sb
          .from('memory_walls')
          .update(patch)
          .eq('id', wall.id)
          .select('*')
          .single();
        if (error || !updated) throw new Error(error?.message || 'Failed to update wall background');

        await commitStorageReservation({
          reservationId: reservation.reservationId,
          ownerUserId,
          uploadedByUserId: actorUserId || ownerUserId,
          resourceType: 'memory_wall',
          resourceId: wall.id,
          objects: newObjects,
          verifyStoredSizes: true,
        });

        if (oldPaths.length > 0) {
          await removeStoragePathsWithQuotaAccount({ paths: oldPaths, ownerUserIdHint: ownerUserId });
        }

        await this.logActivity(null, actorUserId || null, 'memory_wall_background_uploaded', { device }, wall.id);
        return this.signMemoryWallRecord(updated as InternalMemoryWallRecord, 'admin');
      }

      const writeFileRel = (rel: string, buf: Buffer) => {
        const abs = resolveSafeUploadPath(rel);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, buf);
        uploadedKeys.push(rel);
      };
      writeFileRel(webpPath, webpBuffer);
      writeFileRel(fallbackPath, fallbackBuffer);
      if (mobileVariantPath && mobileVariantBuffer) {
        writeFileRel(mobileVariantPath, mobileVariantBuffer);
      }

      const db = readLocalDb();
      const target = (db.memoryWalls || []).find((w) => w.id === wall.id);
      if (!target) throw new Error('Memory Wall not found.');
      target.background_type = 'image';
      if (device === 'desktop') {
        target.background_image_path = webpPath;
        target.background_image_fallback_path = fallbackPath;
        target.background_image_mobile_variant_path = mobileVariantPath;
      } else {
        target.mobile_background_image_path = webpPath;
        target.mobile_background_image_fallback_path = fallbackPath;
        target.use_same_background_on_mobile = false;
      }
      target.updated_at = new Date().toISOString();
      writeLocalDb(db);

      await commitStorageReservation({
        reservationId: reservation.reservationId,
        ownerUserId,
        uploadedByUserId: actorUserId || ownerUserId,
        resourceType: 'memory_wall',
        resourceId: wall.id,
        objects: newObjects,
        verifyStoredSizes: true,
      });

      if (oldPaths.length > 0) {
        await removeStoragePathsWithQuotaAccount({ paths: oldPaths, ownerUserIdHint: ownerUserId });
      }
      return this.signMemoryWallRecord(target, 'admin');
    } catch (err) {
      if (uploadedKeys.length > 0) {
        await removeStoragePathsWithQuotaAccount({ paths: uploadedKeys, ownerUserIdHint: ownerUserId }).catch(() => {});
      }
      await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
      throw err;
    }
  }

  async deleteMemoryWallBackground(
    wallId: string,
    device: 'desktop' | 'mobile'
  ): Promise<MemoryWallRecord> {
    const wall = await this.getInternalMemoryWallRecord(wallId);
    const ownerUserId = await resolveResourceOwnerUserId('memory_wall', wall.id);
    const oldPaths = (
      device === 'desktop'
        ? [
            wall.background_image_path,
            wall.background_image_fallback_path,
            wall.background_image_mobile_variant_path,
          ]
        : [wall.mobile_background_image_path, wall.mobile_background_image_fallback_path]
    ).filter(Boolean) as string[];

    const sb = getSupabaseAdminClient();
    if (sb) {
      const patch =
        device === 'desktop'
          ? {
              background_image_path: null,
              background_image_fallback_path: null,
              background_image_mobile_variant_path: null,
              background_type: wall.background_type === 'image' ? 'theme' : wall.background_type,
            }
          : {
              mobile_background_image_path: null,
              mobile_background_image_fallback_path: null,
              use_same_background_on_mobile: true,
            };
      const { data: updated, error } = await sb
        .from('memory_walls')
        .update(patch)
        .eq('id', wall.id)
        .select('*')
        .single();
      if (error || !updated) throw new Error(error?.message || 'Failed to delete background');
      if (oldPaths.length > 0) {
        await removeStoragePathsWithQuotaAccount({ paths: oldPaths, ownerUserIdHint: ownerUserId });
      }
      return this.signMemoryWallRecord(updated as InternalMemoryWallRecord, 'admin');
    }

    const db = readLocalDb();
    const target = (db.memoryWalls || []).find((w) => w.id === wall.id);
    if (!target) throw new Error('Memory Wall not found.');
    if (device === 'desktop') {
      target.background_image_path = null;
      target.background_image_fallback_path = null;
      target.background_image_mobile_variant_path = null;
      if (target.background_type === 'image') target.background_type = 'theme';
    } else {
      target.mobile_background_image_path = null;
      target.mobile_background_image_fallback_path = null;
      target.use_same_background_on_mobile = true;
    }
    target.updated_at = new Date().toISOString();
    writeLocalDb(db);
    if (oldPaths.length > 0) {
      await removeStoragePathsWithQuotaAccount({ paths: oldPaths, ownerUserIdHint: ownerUserId });
    }
    return this.signMemoryWallRecord(target, 'admin');
  }

  async getMemoryWallBgFilePath(
    wallId: string,
    variant: BackgroundMediaVariant
  ): Promise<string | null> {
    const wall = await this.getInternalMemoryWallRecord(wallId);
    switch (variant) {
      case 'desktop-webp':
        return wall.background_image_path;
      case 'desktop-fallback':
        return wall.background_image_fallback_path;
      case 'desktop-mobile':
        return wall.background_image_mobile_variant_path || wall.background_image_path;
      case 'mobile-webp':
        return wall.mobile_background_image_path;
      case 'mobile-fallback':
        return wall.mobile_background_image_fallback_path;
      default:
        return null;
    }
  }

  async createMemoryWallEntry(
    wallId: string,
    rawBuffer: Buffer | null,
    metadata: {
      title?: string;
      caption?: string;
      description?: string;
      entry_date?: string | null;
      location?: string;
      categories?: string[];
      people_tags?: string[];
      media_items?: MediaAttachmentItem[];
      audio_url?: string | null;
      video_url?: string | null;
      approval_status?: 'pending' | 'approved' | 'rejected';
    },
    actorUser: UserProfile
  ): Promise<MemoryWallEntryRecord> {
    const wall = await this.getInternalMemoryWallRecord(wallId);
    const ownerUserId = await resolveResourceOwnerUserId('memory_wall', wall.id, actorUser.id);
    const now = new Date().toISOString();
    const authorId = actorUser.id !== 'env-admin' ? actorUser.id : null;
    const authorName = actorUser.full_name?.trim() || actorUser.email;
    const perms = await this.getMemoryWallPermissions(wallId, actorUser);
    const approvalStatus: 'pending' | 'approved' | 'rejected' =
      metadata.approval_status ||
      (!perms.canEditContent && wall.contribution_settings?.requireViewerApproval
        ? 'pending'
        : 'approved');

    let fullStoragePath: string | null = null;
    let thumbStoragePath: string | null = null;
    let originalStoragePath: string | null = null;
    let originalMime: string | null = null;
    let imageWidth: number | null = null;
    let imageHeight: number | null = null;
    let isAnimated = false;
    let storedVariants: StoredImageVariantsMap | null = null;
    let fileHash: string | null = null;

    let reservationId: string | null = null;
    const uploadedKeys: string[] = [];
    const ledgerObjects: StorageLedgerObjectInput[] = [];

    try {
      if (rawBuffer) {
        const processed = await processUploadedImage(rawBuffer);
        fileHash = processed.fileHash;
        originalMime = processed.originalMime;
        imageWidth = processed.width;
        imageHeight = processed.height;
        isAnimated = processed.isAnimated;

        const uniqueSuffix = crypto.randomBytes(6).toString('hex');
        const stamp = Date.now();
        const basePrefix = `memory-walls/${wall.owner_user_id}/${wall.id}/${stamp}-${uniqueSuffix}`;
        originalStoragePath = `${basePrefix}-original.${processed.originalExt}`;
        fullStoragePath = originalStoragePath;

        ledgerObjects.push({
          objectKey: originalStoragePath,
          objectType: 'image',
          variantRole: 'original',
          mimeType: processed.originalMime,
          sizeBytes: processed.originalBuffer.length,
          isOriginal: true,
          isDerivative: false,
        });

        const hasSeparateFull =
          !processed.isBrowserDisplayable &&
          Boolean(processed.fullResBrowserBuffer) &&
          Boolean(processed.fullResBrowserMime) &&
          Boolean(processed.fullResBrowserExt);
        if (hasSeparateFull && processed.fullResBrowserBuffer && processed.fullResBrowserExt) {
          fullStoragePath = `${basePrefix}-full.${processed.fullResBrowserExt}`;
          ledgerObjects.push({
            objectKey: fullStoragePath,
            objectType: 'image',
            variantRole: 'full',
            mimeType: processed.fullResBrowserMime || 'image/jpeg',
            sizeBytes: processed.fullResBrowserBuffer.length,
            isOriginal: false,
            isDerivative: true,
            parentObjectKey: originalStoragePath,
          });
        }

        for (const v of processed.variants) {
          if (v.avif) {
            ledgerObjects.push({
              objectKey: `${basePrefix}-${v.tier}.avif`,
              objectType: 'image',
              variantRole: `${v.tier}:avif`,
              mimeType: 'image/avif',
              sizeBytes: v.avif.length,
              isOriginal: false,
              isDerivative: true,
              parentObjectKey: originalStoragePath,
            });
          }
          if (v.webp) {
            ledgerObjects.push({
              objectKey: `${basePrefix}-${v.tier}.webp`,
              objectType: 'image',
              variantRole: `${v.tier}:webp`,
              mimeType: 'image/webp',
              sizeBytes: v.webp.length,
              isOriginal: false,
              isDerivative: true,
              parentObjectKey: originalStoragePath,
            });
          }
          ledgerObjects.push({
            objectKey: `${basePrefix}-${v.tier}.${v.fallbackExt}`,
            objectType: 'image',
            variantRole: `${v.tier}:fallback`,
            mimeType: v.fallbackMime,
            sizeBytes: v.fallback.length,
            isOriginal: false,
            isDerivative: true,
            parentObjectKey: originalStoragePath,
          });
        }

        const expectedBytes = ledgerObjects.reduce((acc, o) => acc + o.sizeBytes, 0);
        const reservation = await reserveStorageQuota({
          ownerUserId,
          uploadedByUserId: actorUser.id,
          expectedBytes,
        });
        reservationId = reservation.reservationId;

        const sb = getSupabaseAdminClient();
        if (sb) {
          const bucket = getStorageBucketName();
          await ensurePrivateStorageBucket(sb, bucket);
          const { error: uOrig } = await sb.storage
            .from(bucket)
            .upload(originalStoragePath, processed.originalBuffer, {
              contentType: processed.originalMime,
              upsert: false,
            });
          if (uOrig) throw new Error(uOrig.message);
          uploadedKeys.push(originalStoragePath);

          if (
            hasSeparateFull &&
            fullStoragePath !== originalStoragePath &&
            processed.fullResBrowserBuffer &&
            processed.fullResBrowserMime
          ) {
            const { error: uFull } = await sb.storage
              .from(bucket)
              .upload(fullStoragePath, processed.fullResBrowserBuffer, {
                contentType: processed.fullResBrowserMime,
                upsert: false,
              });
            if (uFull) throw new Error(uFull.message);
            uploadedKeys.push(fullStoragePath);
          }

          const variantMap: StoredImageVariantsMap = {};
          for (const v of processed.variants) {
            const avifPath = v.avif ? `${basePrefix}-${v.tier}.avif` : null;
            const webpPath = v.webp ? `${basePrefix}-${v.tier}.webp` : null;
            const fallbackPath = `${basePrefix}-${v.tier}.${v.fallbackExt}`;

            if (avifPath && v.avif) {
              const { error: uAvif } = await sb.storage
                .from(bucket)
                .upload(avifPath, v.avif, { contentType: 'image/avif', upsert: false });
              if (uAvif) throw new Error(uAvif.message);
              uploadedKeys.push(avifPath);
            }
            if (webpPath && v.webp) {
              const { error: uWebp } = await sb.storage
                .from(bucket)
                .upload(webpPath, v.webp, { contentType: 'image/webp', upsert: false });
              if (uWebp) throw new Error(uWebp.message);
              uploadedKeys.push(webpPath);
            }
            const { error: uFb } = await sb.storage
              .from(bucket)
              .upload(fallbackPath, v.fallback, { contentType: v.fallbackMime, upsert: false });
            if (uFb) throw new Error(uFb.message);
            uploadedKeys.push(fallbackPath);

            variantMap[v.tier] = {
              width: v.width,
              height: v.height,
              avif_path: avifPath,
              webp_path: webpPath,
              fallback_path: fallbackPath,
            };
          }
          storedVariants = variantMap;
          thumbStoragePath =
            storedVariants[processed.variants[0].tier]?.fallback_path || fullStoragePath;
        } else {
          const writeLocalRel = (rel: string, buf: Buffer) => {
            const abs = resolveSafeUploadPath(rel);
            fs.mkdirSync(path.dirname(abs), { recursive: true });
            fs.writeFileSync(abs, buf);
            uploadedKeys.push(rel);
          };

          writeLocalRel(originalStoragePath, processed.originalBuffer);

          if (
            hasSeparateFull &&
            fullStoragePath !== originalStoragePath &&
            processed.fullResBrowserBuffer
          ) {
            writeLocalRel(fullStoragePath, processed.fullResBrowserBuffer);
          }

          const variantMap: StoredImageVariantsMap = {};
          for (const v of processed.variants) {
            const avifPath = v.avif ? `${basePrefix}-${v.tier}.avif` : null;
            const webpPath = v.webp ? `${basePrefix}-${v.tier}.webp` : null;
            const fallbackPath = `${basePrefix}-${v.tier}.${v.fallbackExt}`;

            if (avifPath && v.avif) writeLocalRel(avifPath, v.avif);
            if (webpPath && v.webp) writeLocalRel(webpPath, v.webp);
            writeLocalRel(fallbackPath, v.fallback);

            variantMap[v.tier] = {
              width: v.width,
              height: v.height,
              avif_path: avifPath,
              webp_path: webpPath,
              fallback_path: fallbackPath,
            };
          }
          storedVariants = variantMap;
          thumbStoragePath =
            storedVariants[processed.variants[0].tier]?.fallback_path || fullStoragePath;
        }
      }

      const sb = getSupabaseAdminClient();
      const resolvedEntryDate = metadata.entry_date?.trim() || now.slice(0, 10);
      if (sb) {
        const baseInsert = {
          memory_wall_id: wall.id,
          author_user_id: authorId,
          storage_path: fullStoragePath,
          thumbnail_path: thumbStoragePath,
          file_hash: fileHash,
          title: (metadata.title || '').trim(),
          caption: (metadata.caption || '').trim(),
          description: (metadata.description || '').trim(),
          entry_date: resolvedEntryDate,
          sort_order: 0,
        };
        const extendedNoVariantsInsert = {
          ...baseInsert,
          location: (metadata.location || '').trim(),
          categories: Array.isArray(metadata.categories) ? metadata.categories : [],
          people_tags: Array.isArray(metadata.people_tags) ? metadata.people_tags : [],
          media_items: Array.isArray(metadata.media_items) ? metadata.media_items : [],
          approval_status: approvalStatus,
        };
        const fullInsert = {
          ...extendedNoVariantsInsert,
          original_path: originalStoragePath,
          original_mime: originalMime,
          image_width: imageWidth,
          image_height: imageHeight,
          is_animated: isAnimated,
          image_variants: storedVariants,
        };
        let insRes = await sb.from('memory_wall_entries').insert(fullInsert).select('*').single();
        if (
          insRes.error &&
          (isMissingColumnError(insRes.error, 'image_variants') ||
            isMissingColumnError(insRes.error, 'original_path') ||
            isMissingColumnError(insRes.error, 'original_mime'))
        ) {
          insRes = await sb
            .from('memory_wall_entries')
            .insert(extendedNoVariantsInsert)
            .select('*')
            .single();
        }
        if (insRes.error && isMissingColumnError(insRes.error, 'location')) {
          insRes = await sb.from('memory_wall_entries').insert(baseInsert).select('*').single();
        }
        if (insRes.error || !insRes.data) {
          throw new Error(insRes.error?.message || 'Failed to add memory entry');
        }
        if (reservationId) {
          await commitStorageReservation({
            reservationId,
            ownerUserId,
            uploadedByUserId: actorUser.id,
            resourceType: 'memory_wall',
            resourceId: wall.id,
            objects: ledgerObjects,
            verifyStoredSizes: true,
          });
        }
        await sb.from('memory_walls').update({ updated_at: now }).eq('id', wall.id);
        await this.logActivity(null, authorId, 'memory_wall_entry_created', {
          title: insRes.data.title,
          approvalStatus,
        }, wall.id);
        return this.signMemoryWallEntry(insRes.data as MemoryWallEntryRecord, 'admin');
      }

      const db = readLocalDb();
      const entry: MemoryWallEntryRecord = {
        id: crypto.randomUUID(),
        memory_wall_id: wall.id,
        author_user_id: authorId,
        author_name: authorName,
        storage_path: fullStoragePath,
        thumbnail_path: thumbStoragePath,
        original_path: originalStoragePath,
        original_mime: originalMime,
        image_width: imageWidth,
        image_height: imageHeight,
        is_animated: isAnimated,
        image_variants: storedVariants,
        file_hash: fileHash,
        photo_url: null,
        thumbnail_url: null,
        original_url: null,
        variants: null,
        title: (metadata.title || '').trim(),
        caption: (metadata.caption || '').trim(),
        description: (metadata.description || '').trim(),
        entry_date: resolvedEntryDate,
        location: (metadata.location || '').trim(),
        categories: Array.isArray(metadata.categories) ? metadata.categories : [],
        people_tags: Array.isArray(metadata.people_tags) ? metadata.people_tags : [],
        media_items: Array.isArray(metadata.media_items) ? metadata.media_items : [],
        audio_url: metadata.audio_url || null,
        video_url: metadata.video_url || null,
        approval_status: approvalStatus,
        sort_order: 0,
        created_at: now,
        updated_at: now,
      };
      db.memoryWallEntries = [entry, ...(db.memoryWallEntries || [])];
      const targetWall = (db.memoryWalls || []).find((w) => w.id === wall.id);
      if (targetWall) targetWall.updated_at = now;
      writeLocalDb(db);

      if (reservationId) {
        await commitStorageReservation({
          reservationId,
          ownerUserId,
          uploadedByUserId: actorUser.id,
          resourceType: 'memory_wall',
          resourceId: wall.id,
          objects: ledgerObjects,
          verifyStoredSizes: true,
        });
      }
      return this.signMemoryWallEntry(entry, 'admin');
    } catch (err) {
      if (uploadedKeys.length > 0) {
        await removeStoragePathsWithQuotaAccount({
          paths: uploadedKeys,
          ownerUserIdHint: ownerUserId,
        }).catch(() => {});
      }
      if (reservationId) {
        await releaseStorageReservation(reservationId, ownerUserId).catch(() => {});
      }
      throw err;
    }
  }

  async getMemoryWallEntryById(wallId: string, entryId: string): Promise<MemoryWallEntryRecord | null> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data } = await sb
        .from('memory_wall_entries')
        .select('*')
        .eq('memory_wall_id', wallId)
        .eq('id', entryId)
        .maybeSingle();
      return (data as MemoryWallEntryRecord) || null;
    }
    const db = readLocalDb();
    return (
      (db.memoryWallEntries || []).find(
        (e) => e.memory_wall_id === wallId && e.id === entryId
      ) || null
    );
  }

  async updateMemoryWallEntry(
    wallId: string,
    entryId: string,
    updates: {
      title?: string;
      caption?: string;
      description?: string;
      entry_date?: string | null;
      location?: string;
      categories?: string[];
      people_tags?: string[];
      media_items?: MediaAttachmentItem[];
      approval_status?: 'pending' | 'approved' | 'rejected';
    },
    actorUserId?: string
  ): Promise<MemoryWallEntryRecord> {
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      const patch: Record<string, unknown> = {};
      if (updates.title !== undefined) patch.title = updates.title;
      if (updates.caption !== undefined) patch.caption = updates.caption;
      if (updates.description !== undefined) patch.description = updates.description;
      if (updates.entry_date) patch.entry_date = updates.entry_date;
      if (updates.location !== undefined) patch.location = updates.location;
      if (updates.categories !== undefined) patch.categories = updates.categories;
      if (updates.people_tags !== undefined) patch.people_tags = updates.people_tags;
      if (updates.media_items !== undefined) patch.media_items = updates.media_items;
      if (updates.approval_status !== undefined) patch.approval_status = updates.approval_status;
      const { data: updated, error } = await sb
        .from('memory_wall_entries')
        .update(patch)
        .eq('memory_wall_id', wallId)
        .eq('id', entryId)
        .select('*')
        .single();
      if (error || !updated) throw new Error(error?.message || 'Memory entry not found');
      await sb.from('memory_walls').update({ updated_at: now }).eq('id', wallId);
      await this.logActivity(null, actorUserId || null, 'memory_wall_entry_updated', { entryId }, wallId);
      return this.signMemoryWallEntry(updated as MemoryWallEntryRecord, 'admin');
    }

    const db = readLocalDb();
    const entry = (db.memoryWallEntries || []).find(
      (e) => e.memory_wall_id === wallId && e.id === entryId
    );
    if (!entry) throw new Error('Memory entry not found');
    if (updates.title !== undefined) entry.title = updates.title;
    if (updates.caption !== undefined) entry.caption = updates.caption;
    if (updates.description !== undefined) entry.description = updates.description;
    if (updates.entry_date) entry.entry_date = updates.entry_date;
    if (updates.location !== undefined) entry.location = updates.location;
    if (updates.categories !== undefined) entry.categories = updates.categories;
    if (updates.people_tags !== undefined) entry.people_tags = updates.people_tags;
    if (updates.media_items !== undefined) entry.media_items = updates.media_items;
    if (updates.approval_status !== undefined) entry.approval_status = updates.approval_status;
    entry.updated_at = now;
    const wall = (db.memoryWalls || []).find((w) => w.id === wallId);
    if (wall) wall.updated_at = now;
    writeLocalDb(db);
    return this.signMemoryWallEntry(entry, 'admin');
  }

  async approveMemoryWallEntry(
    wallId: string,
    entryId: string,
    decision: 'approved' | 'rejected',
    actorUserId?: string
  ): Promise<MemoryWallEntryRecord> {
    return this.updateMemoryWallEntry(
      wallId,
      entryId,
      { approval_status: decision },
      actorUserId
    );
  }

  async reorderMemoryWallEntries(
    wallId: string,
    orderedEntryIds: string[],
    actorUserId?: string
  ): Promise<MemoryWallEntryRecord[]> {
    await this.getInternalMemoryWallRecord(wallId);
    const uniqueOrdered = Array.from(
      new Set(orderedEntryIds.map((id) => String(id || '').trim()).filter(Boolean))
    );
    if (uniqueOrdered.length === 0) {
      throw new Error('orderedEntryIds must contain at least one memory ID.');
    }

    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: existingRows, error: fetchErr } = await sb
        .from('memory_wall_entries')
        .select('*')
        .eq('memory_wall_id', wallId);
      if (fetchErr) throw new Error(fetchErr.message);
      const existingList = (existingRows || []) as MemoryWallEntryRecord[];
      const existingMap = new Map(existingList.map((e) => [e.id, e]));
      const validOrdered = uniqueOrdered.filter((id) => existingMap.has(id));
      if (validOrdered.length === 0) {
        throw new Error('No matching memory entries found on this Memory Wall.');
      }
      const remaining = existingList
        .filter((e) => !validOrdered.includes(e.id))
        .sort((a, b) => {
          const ao = typeof a.sort_order === 'number' && a.sort_order > 0 ? a.sort_order : Number.MAX_SAFE_INTEGER;
          const bo = typeof b.sort_order === 'number' && b.sort_order > 0 ? b.sort_order : Number.MAX_SAFE_INTEGER;
          if (ao !== bo) return ao - bo;
          return (b.entry_date || b.created_at).localeCompare(a.entry_date || a.created_at);
        });
      const finalOrderIds = [...validOrdered, ...remaining.map((r) => r.id)];

      for (let i = 0; i < finalOrderIds.length; i++) {
        await sb
          .from('memory_wall_entries')
          .update({ sort_order: i + 1 })
          .eq('memory_wall_id', wallId)
          .eq('id', finalOrderIds[i]);
      }
      await sb.from('memory_walls').update({ updated_at: now }).eq('id', wallId);
      await this.logActivity(
        null,
        actorUserId || null,
        'memory_wall_entries_reordered',
        { count: validOrdered.length },
        wallId
      );

      const { data: refreshed } = await sb
        .from('memory_wall_entries')
        .select('*')
        .eq('memory_wall_id', wallId)
        .order('sort_order', { ascending: true });
      const sorted = ((refreshed || []) as MemoryWallEntryRecord[]).sort(
        (a, b) => (a.sort_order || 0) - (b.sort_order || 0)
      );
      return Promise.all(sorted.map((e) => this.signMemoryWallEntry(e, 'admin')));
    }

    const db = readLocalDb();
    const wallEntries = (db.memoryWallEntries || []).filter((e) => e.memory_wall_id === wallId);
    const entryMap = new Map(wallEntries.map((e) => [e.id, e]));
    const validOrdered = uniqueOrdered.filter((id) => entryMap.has(id));
    if (validOrdered.length === 0) {
      throw new Error('No matching memory entries found on this Memory Wall.');
    }
    const remaining = wallEntries
      .filter((e) => !validOrdered.includes(e.id))
      .sort((a, b) => {
        const ao = typeof a.sort_order === 'number' && a.sort_order > 0 ? a.sort_order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.sort_order === 'number' && b.sort_order > 0 ? b.sort_order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b.entry_date || b.created_at).localeCompare(a.entry_date || a.created_at);
      });
    const finalOrderIds = [...validOrdered, ...remaining.map((r) => r.id)];

    finalOrderIds.forEach((entryId, idx) => {
      const target = entryMap.get(entryId);
      if (target) {
        target.sort_order = idx + 1;
        target.updated_at = now;
      }
    });
    const targetWall = (db.memoryWalls || []).find((w) => w.id === wallId);
    if (targetWall) targetWall.updated_at = now;
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: actorUserId || null,
        calendar_id: null,
        memory_wall_id: wallId,
        action: 'memory_wall_entries_reordered',
        details: { count: validOrdered.length },
        created_at: now,
      },
      ...(db.activityLogs || []),
    ].slice(0, 100);
    writeLocalDb(db);

    const sortedLocal = wallEntries.slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    return Promise.all(sortedLocal.map((e) => this.signMemoryWallEntry(e, 'admin')));
  }

  async deleteMemoryWallEntry(
    wallId: string,
    entryId: string,
    actorUserId?: string
  ): Promise<void> {
    const now = new Date().toISOString();
    const ownerUserId = await resolveResourceOwnerUserId('memory_wall', wallId, actorUserId);
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: entry } = await sb
        .from('memory_wall_entries')
        .select('*')
        .eq('memory_wall_id', wallId)
        .eq('id', entryId)
        .maybeSingle();
      if (!entry) throw new Error('Memory entry not found');
      const typed = entry as MemoryWallEntryRecord;
      const paths = [
        typed.storage_path,
        typed.thumbnail_path,
        typed.original_path,
        ...extractVariantPaths(typed.image_variants),
      ].filter(Boolean) as string[];
      const { error: delErr } = await sb
        .from('memory_wall_entries')
        .delete()
        .eq('id', entryId)
        .eq('memory_wall_id', wallId);
      if (delErr) throw new Error(delErr.message);
      if (paths.length > 0) {
        await removeStoragePathsWithQuotaAccount({
          paths,
          ownerUserIdHint: ownerUserId,
        });
      }
      await sb.from('memory_walls').update({ updated_at: now }).eq('id', wallId);
      await this.logActivity(null, actorUserId || null, 'memory_wall_entry_deleted', { entryId }, wallId);
      return;
    }

    const db = readLocalDb();
    const entry = (db.memoryWallEntries || []).find(
      (e) => e.memory_wall_id === wallId && e.id === entryId
    );
    if (!entry) throw new Error('Memory entry not found');
    const paths = [
      entry.storage_path,
      entry.thumbnail_path,
      entry.original_path,
      ...extractVariantPaths(entry.image_variants),
    ].filter(Boolean) as string[];

    db.memoryWallEntries = (db.memoryWallEntries || []).filter((e) => e.id !== entryId);
    const wall = (db.memoryWalls || []).find((w) => w.id === wallId);
    if (wall) wall.updated_at = now;
    writeLocalDb(db);

    if (paths.length > 0) {
      await removeStoragePathsWithQuotaAccount({
        paths,
        ownerUserIdHint: ownerUserId,
      });
    }
  }

  async listMemoryWallMembers(wallId: string): Promise<MemoryWallMemberRecord[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const [{ data: members, error }, { data: invs }] = await Promise.all([
        sb
          .from('memory_wall_members')
          .select('*')
          .eq('memory_wall_id', wallId)
          .order('created_at', { ascending: false }),
        sb
          .from('family_invitations')
          .select('id, token_prefix, status, revoked_at, expires_at, use_count, max_uses')
          .eq('memory_wall_id', wallId),
      ]);
      if (error) throw new Error(error.message);

      const userIds = Array.from(
        new Set(
          ((members || []) as MemoryWallMemberRecord[])
            .map((m) => m.user_id)
            .filter((uid): uid is string => Boolean(uid))
        )
      );
      let profileNameMap = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: profiles } = await sb.from('profiles').select('id, full_name').in('id', userIds);
        profileNameMap = new Map(
          ((profiles || []) as Array<{ id: string; full_name: string }>).map((p) => [p.id, p.full_name || ''])
        );
      }

      const invMap = new Map((invs || []).map((i) => [i.id, i]));
      return ((members || []) as MemoryWallMemberRecord[]).map((m) => {
        const inv = m.invitation_id ? invMap.get(m.invitation_id) : null;
        return {
          ...m,
          account_name: m.user_id ? profileNameMap.get(m.user_id) || null : null,
          invitation_prefix: inv?.token_prefix || null,
          invitation_status: inv ? computeEffectiveInvitationStatus(inv) : null,
        };
      });
    }

    const db = readLocalDb();
    const invMap = new Map((db.familyInvitations || []).map((i) => [i.id, i]));
    const userMap = new Map((db.users || []).map((u) => [u.id, u.full_name]));
    return [...(db.memoryWallMembers || [])]
      .filter((m) => m.memory_wall_id === wallId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((m) => {
        const inv = m.invitation_id ? invMap.get(m.invitation_id) : null;
        return {
          ...m,
          account_name: m.user_id ? userMap.get(m.user_id) || null : null,
          invitation_prefix: inv?.token_prefix || null,
          invitation_status: inv ? computeEffectiveInvitationStatus(inv) : null,
        };
      });
  }

  async updateMemoryWallMemberPermissions(
    wallId: string,
    memberId: string,
    updates: {
      resource_role?: 'editor' | 'viewer';
      can_upload_photos?: boolean;
      can_customize_theme?: boolean;
    },
    actorUserId?: string
  ): Promise<void> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: member } = await sb
        .from('memory_wall_members')
        .select('id, member_name, resource_role')
        .eq('id', memberId)
        .eq('memory_wall_id', wallId)
        .maybeSingle();
      if (!member) throw new Error('Member not found');
      if (member.resource_role === 'owner') {
        throw new Error('Cannot downgrade the Memory Wall owner.');
      }

      const patch: Record<string, unknown> = {};
      if (updates.resource_role !== undefined) {
        patch.resource_role = updates.resource_role;
        patch.can_upload_photos = updates.resource_role === 'editor';
        if (updates.resource_role === 'viewer') patch.can_customize_theme = false;
      }
      if (updates.can_upload_photos !== undefined && updates.resource_role !== 'viewer') {
        patch.can_upload_photos = Boolean(updates.can_upload_photos);
      }
      if (updates.can_customize_theme !== undefined && updates.resource_role !== 'viewer') {
        patch.can_customize_theme = Boolean(updates.can_customize_theme);
      }

      const { error } = await sb.from('memory_wall_members').update(patch).eq('id', memberId);
      if (error) throw new Error(error.message);
      await this.logActivity(null, actorUserId || null, 'memory_wall_member_updated', { memberId, ...patch }, wallId);
      return;
    }

    const db = readLocalDb();
    const member = (db.memoryWallMembers || []).find(
      (m) => m.id === memberId && m.memory_wall_id === wallId
    );
    if (!member) throw new Error('Member not found');
    if (member.resource_role === 'owner') {
      throw new Error('Cannot downgrade the Memory Wall owner.');
    }
    if (updates.resource_role !== undefined) {
      member.resource_role = updates.resource_role;
      member.can_upload_photos = updates.resource_role === 'editor';
      if (updates.resource_role === 'viewer') member.can_customize_theme = false;
    }
    if (updates.can_upload_photos !== undefined && member.resource_role !== 'viewer') {
      member.can_upload_photos = Boolean(updates.can_upload_photos);
    }
    if (updates.can_customize_theme !== undefined && member.resource_role !== 'viewer') {
      member.can_customize_theme = Boolean(updates.can_customize_theme);
    }
    writeLocalDb(db);
  }

  async revokeMemoryWallMemberAccess(
    wallId: string,
    memberId: string,
    actorUserId?: string
  ): Promise<void> {
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: mem } = await sb
        .from('memory_wall_members')
        .select('id, invitation_id, resource_role')
        .eq('id', memberId)
        .eq('memory_wall_id', wallId)
        .maybeSingle();
      if (!mem) throw new Error('Member not found');
      if (mem.resource_role === 'owner') {
        throw new Error('Cannot revoke the Memory Wall owner.');
      }
      await sb
        .from('memory_wall_members')
        .update({ access_status: 'revoked', revoked_at: now })
        .eq('id', memberId);
      if (mem.invitation_id) {
        await sb
          .from('family_invitations')
          .update({ status: 'revoked', revoked_at: now })
          .eq('id', mem.invitation_id);
      }
      await this.logActivity(null, actorUserId || null, 'memory_wall_member_revoked', { memberId }, wallId);
      return;
    }

    const db = readLocalDb();
    const mem = (db.memoryWallMembers || []).find(
      (m) => m.id === memberId && m.memory_wall_id === wallId
    );
    if (!mem) throw new Error('Member not found');
    if (mem.resource_role === 'owner') {
      throw new Error('Cannot revoke the Memory Wall owner.');
    }
    mem.access_status = 'revoked';
    mem.revoked_at = now;
    if (mem.invitation_id) {
      const inv = (db.familyInvitations || []).find((i) => i.id === mem.invitation_id);
      if (inv) {
        inv.status = 'revoked';
        inv.revoked_at = now;
      }
    }
    writeLocalDb(db);
  }

  async removeMemoryWallMember(wallId: string, memberId: string, actorUserId?: string): Promise<void> {
    await this.revokeMemoryWallMemberAccess(wallId, memberId, actorUserId);
    const sb = getSupabaseAdminClient();
    if (sb) {
      await sb.from('memory_wall_members').delete().eq('id', memberId).eq('memory_wall_id', wallId);
      return;
    }
    const db = readLocalDb();
    db.memoryWallMembers = (db.memoryWallMembers || []).filter((m) => m.id !== memberId);
    writeLocalDb(db);
  }
}

export const repository = new CalendarRepository();

