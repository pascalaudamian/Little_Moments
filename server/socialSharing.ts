import crypto from 'node:crypto';
import sharp from 'sharp';
import type {
  CalendarThemeConfig,
  ExperienceChapterRecord,
  ExperienceEntryRecord,
  ExperienceRecord,
  MemoryWallEntryRecord,
  PublicCalendarDay,
  PublicShareCalendarExperience,
  ResourceCommentRecord,
  ResourceType,
  SignedImageVariantsMap,
  ThemeId,
  UserProfile,
} from '../src/types/calendar.ts';
import { getThemePreset, mergeThemeConfig } from '../src/lib/themes.ts';
import { platformStore } from './platformStore.ts';
import {
  buildCategoryTemplateCopy,
  buildGenericProtectedMetadata,
  buildRichMetadata,
  computeMetadataCacheVersion,
  invalidateShareOgCache,
  mapSubtypeToCategory,
  normalizePreviewLocale,
  renderCategoryPreviewPng,
  renderDynamicSharePreviewPng,
  resolveShareLocale,
  type RichSocialMetadata,
  type SocialPreviewLocale,
} from './socialPreviewEngine.ts';
import {
  decryptSocialShareToken,
  encryptSocialShareToken,
  hashSecret,
  sha256Hex,
  signSocialShareUnlockToken,
  signWeddingGuestPhotoUrl,
  signWeddingShareCoverUrl,
  verifySecret,
  verifySocialShareUnlockToken,
} from './security.ts';
import {
  getSupabaseAdminClient,
  isUuidString,
  readLocalDb,
  repository,
  writeLocalDb,
} from './store.ts';
import { getTodayInTimezone, isDateUnlocked, isTodayInTimezone } from './timezone.ts';

export type SocialShareVisibility = 'link' | 'invite_only';

export type SocialShareStatus = 'active' | 'revoked' | 'expired';

export interface InternalSocialShareRow {
  id: string;
  resource_type: ResourceType;
  resource_id: string;
  experience_subtype: string;
  created_by: string | null;
  updated_by: string | null;
  token_hash: string;
  token_encrypted: string | null;
  token_prefix: string;
  visibility: SocialShareVisibility;
  is_active: boolean;
  password_hash: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  custom_message: string;
  show_creator_name: boolean;
  show_cover_photo: boolean;
  include_comments: boolean;
  allow_media_download: boolean;
  allowed_platforms: string[];
  preferred_locale?: SocialPreviewLocale | null;
  view_count: number;
  last_viewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SocialShareManagementDto {
  id: string;
  resource_type: ResourceType;
  resource_id: string;
  experience_subtype: string;
  visibility: SocialShareVisibility;
  is_active: boolean;
  has_password: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  custom_message: string;
  show_creator_name: boolean;
  show_cover_photo: boolean;
  include_comments: boolean;
  allow_media_download: boolean;
  allowed_platforms: string[];
  preferred_locale?: SocialPreviewLocale | null;
  view_count: number;
  last_viewed_at: string | null;
  created_at: string;
  updated_at: string;
  token_prefix: string;
  share_path: string | null;
  status: SocialShareStatus;
}

export interface PublicShareItemDto {
  id: string;
  kind: 'calendar_day' | 'memory_wall_entry' | 'experience_entry' | 'wedding_guest';
  title: string;
  caption: string;
  body: string;
  entry_date: string | null;
  location: string;
  author_name: string | null;
  day_number?: number;
  chapter_id?: string | null;
  photo_url: string | null;
  thumbnail_url: string | null;
  variants: SignedImageVariantsMap | null;
  audio_url: string | null;
  video_url: string | null;
  extra_photos: Array<{
    url: string | null;
    thumbnail_url: string | null;
    caption?: string;
  }>;
  is_featured?: boolean;
}

export interface PublicShareCommentDto {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface PublicSocialShareResponse {
  status:
    | 'active'
    | 'revoked'
    | 'expired'
    | 'not_found'
    | 'password_required'
    | 'invite_required';
  error?: string;
  share?: {
    visibility: SocialShareVisibility;
    experience_subtype: string;
    custom_message: string;
    show_creator_name: boolean;
    creator_name: string | null;
    show_cover_photo: boolean;
    include_comments: boolean;
    allow_media_download: boolean;
    expires_at: string | null;
  };
  experience?: {
    title: string;
    subtitle: string;
    description: string;
    experience_type: string;
    event_date: string | null;
    theme_id: ThemeId;
    theme: CalendarThemeConfig;
    cover_photo_url: string | null;
    is_capsule_locked: boolean;
    capsule_open_at: string | null;
    capsule_status: string | null;
    stats: {
      item_count: number;
      chapter_count: number;
    };
  };
  chapters?: Array<{
    id: string;
    chapter_index: number;
    title: string;
    subtitle: string;
    description: string;
    milestone_date: string | null;
    measurements?: Record<string, unknown> | null;
  }>;
  items?: PublicShareItemDto[];
  comments?: PublicShareCommentDto[];
  calendar_experience?: PublicShareCalendarExperience;
}

export type ShareCrawlerMetadata = RichSocialMetadata;

const VALID_RESOURCE_TYPES = new Set<ResourceType>(['calendar', 'memory_wall', 'experience']);

function computeShareStatus(row: InternalSocialShareRow): SocialShareStatus {
  if (!row.is_active || row.revoked_at) return 'revoked';
  if (row.expires_at) {
    const ms = new Date(row.expires_at).getTime();
    if (Number.isFinite(ms) && ms <= Date.now()) return 'expired';
  }
  return 'active';
}

function toManagementDto(row: InternalSocialShareRow): SocialShareManagementDto {
  const status = computeShareStatus(row);
  const decrypted = status === 'revoked' ? null : decryptSocialShareToken(row.token_encrypted);
  return {
    id: row.id,
    resource_type: row.resource_type,
    resource_id: row.resource_id,
    experience_subtype: row.experience_subtype || row.resource_type,
    visibility: row.visibility,
    is_active: row.is_active,
    has_password: Boolean(row.password_hash),
    expires_at: row.expires_at,
    revoked_at: row.revoked_at,
    custom_message: row.custom_message || '',
    show_creator_name: Boolean(row.show_creator_name),
    show_cover_photo: row.show_cover_photo !== false,
    include_comments: Boolean(row.include_comments),
    allow_media_download: Boolean(row.allow_media_download),
    allowed_platforms: Array.isArray(row.allowed_platforms) ? row.allowed_platforms : [],
    preferred_locale: normalizePreviewLocale(row.preferred_locale),
    view_count: Number(row.view_count || 0),
    last_viewed_at: row.last_viewed_at || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    token_prefix: row.token_prefix || '',
    share_path: decrypted ? `/share/${encodeURIComponent(decrypted)}` : null,
    status,
  };
}

function escapeXml(input: string): string {
  return String(input || '').replace(/[<>&"']/g, (ch) => {
    switch (ch) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case '"':
        return '&quot;';
      case "'":
        return '&apos;';
      default:
        return ch;
    }
  });
}

function sanitizeCreatorDisplayName(rawName: string | null | undefined): string | null {
  const trimmed = String(rawName || '').trim();
  if (!trimmed || trimmed.includes('@')) return null;
  return trimmed.slice(0, 80);
}

function sanitizePublicTheme(theme: CalendarThemeConfig): CalendarThemeConfig {
  return {
    calendar_id: 'shared',
    theme_id: theme.theme_id,
    background_type: theme.background_type,
    background_preset_id: theme.background_preset_id,
    use_same_background_on_mobile: theme.use_same_background_on_mobile,
    background_color: theme.background_color,
    gradient_settings: theme.gradient_settings,
    background_position: theme.background_position,
    background_overlay: theme.background_overlay,
    background_effects: theme.background_effects,
    typography_settings: theme.typography_settings,
    tile_settings: theme.tile_settings,
    custom_design_settings: theme.custom_design_settings,
    background_image_url: theme.background_image_url ?? null,
    background_fallback_url: theme.background_fallback_url ?? null,
    background_mobile_variant_url: theme.background_mobile_variant_url ?? null,
    mobile_background_image_url: theme.mobile_background_image_url ?? null,
    mobile_background_fallback_url: theme.mobile_background_fallback_url ?? null,
    has_desktop_image: Boolean(theme.has_desktop_image),
    has_mobile_image: Boolean(theme.has_mobile_image),
  };
}

function normalizeVisibility(raw: unknown): SocialShareVisibility {
  return raw === 'invite_only' ? 'invite_only' : 'link';
}

function parseOptionalExpiresAt(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const parsed = new Date(String(raw));
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid expiration date format.');
  }
  return parsed.toISOString();
}

function formatSubtypeLabel(subtype: string): string {
  switch (subtype) {
    case 'calendar':
    case 'advent_calendar':
      return 'Advent Calendar';
    case 'memory_wall':
      return 'Memory Wall';
    case 'baby_first_year':
      return "Baby's First Year";
    case 'time_capsule':
      return 'Digital Time Capsule';
    case 'wedding':
      return 'Wedding Album';
    case 'pregnancy':
      return 'Pregnancy Journey';
    case 'birthday':
      return 'Birthday Keepsake';
    case 'anniversary':
      return 'Anniversary Keepsake';
    case 'celebration':
      return 'Family Celebration';
    case 'school_day':
      return 'School Milestone';
    default:
      return 'Family Keepsake';
  }
}

interface ApprovedResourceSnapshot {
  resourceType: ResourceType;
  resourceId: string;
  subtype: string;
  title: string;
  subtitle: string;
  description: string;
  eventDate: string | null;
  creatorName: string | null;
  themeId: ThemeId;
  theme: CalendarThemeConfig;
  coverPhotoUrl: string | null;
  coverStoragePath: string | null;
  isCapsuleLocked: boolean;
  capsuleOpenAt: string | null;
  capsuleStatus: string | null;
  chapters: Array<{
    id: string;
    chapter_index: number;
    title: string;
    subtitle: string;
    description: string;
    milestone_date: string | null;
    measurements?: Record<string, unknown> | null;
  }>;
  items: PublicShareItemDto[];
  comments: PublicShareCommentDto[];
  calendarExperience?: PublicShareCalendarExperience;
}

export class SocialSharingService {
  private async assertCanManage(
    resourceType: ResourceType,
    resourceId: string,
    actor: UserProfile
  ): Promise<{ subtype: string; title: string; role: 'owner' | 'editor' }> {
    if (!VALID_RESOURCE_TYPES.has(resourceType) || !resourceId) {
      throw new Error('Valid resourceType and resourceId are required.');
    }

    if (resourceType === 'calendar') {
      const settings = await repository.getCalendarSettings(resourceId);
      const role = await repository.getCalendarResourceRole(settings.id, actor);
      if (role !== 'owner' && role !== 'editor') {
        throw new Error('FORBIDDEN: Only owners or authorized editors can manage social sharing links.');
      }
      return { subtype: 'advent_calendar', title: settings.calendar_title, role };
    }

    if (resourceType === 'memory_wall') {
      const perms = await repository.getMemoryWallPermissions(resourceId, actor);
      if (perms.role !== 'owner' && perms.role !== 'editor') {
        throw new Error('FORBIDDEN: Only owners or authorized editors can manage social sharing links.');
      }
      const snapshot = await this.getOwnerNameAndWallTitle(resourceId);
      return { subtype: 'memory_wall', title: snapshot.title, role: perms.role };
    }

    const exp = await platformStore.getInternalExperience(resourceId);
    const perms = await platformStore.getExperiencePermissions(resourceId, actor);
    if (perms.role !== 'owner' && perms.role !== 'editor') {
      throw new Error('FORBIDDEN: Only owners or authorized editors can manage social sharing links.');
    }
    return { subtype: exp.experience_type, title: exp.title, role: perms.role };
  }

  private async getOwnerNameAndWallTitle(
    wallId: string
  ): Promise<{ title: string; ownerName: string | null }> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: wall } = await sb
        .from('memory_walls')
        .select('title, owner_user_id')
        .eq('id', wallId)
        .maybeSingle();
      if (!wall) throw new Error('Memory Wall not found.');
      let ownerName: string | null = null;
      if (wall.owner_user_id && isUuidString(wall.owner_user_id)) {
        const { data: prof } = await sb
          .from('profiles')
          .select('full_name')
          .eq('id', wall.owner_user_id)
          .maybeSingle();
        ownerName = sanitizeCreatorDisplayName(prof?.full_name);
      }
      return { title: wall.title || 'Memory Wall', ownerName };
    }
    const db = readLocalDb();
    const wall = (db.memoryWalls || []).find((w) => w.id === wallId);
    if (!wall) throw new Error('Memory Wall not found.');
    const ownerUser = wall.owner_user_id
      ? (db.users || []).find((u) => u.id === wall.owner_user_id)
      : null;
    return {
      title: wall.title || 'Memory Wall',
      ownerName: sanitizeCreatorDisplayName(ownerUser?.full_name),
    };
  }

  private async getShareById(shareId: string): Promise<InternalSocialShareRow | null> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('experience_social_shares')
        .select('*')
        .eq('id', shareId)
        .maybeSingle();
      if (error || !data) return null;
      return data as InternalSocialShareRow;
    }
    const db = readLocalDb();
    const row = (db.socialShares || []).find((s) => s.id === shareId);
    return (row as unknown as InternalSocialShareRow) || null;
  }

  private async getShareByRawToken(rawToken: string): Promise<InternalSocialShareRow | null> {
    const clean = (rawToken || '').trim();
    if (!clean || clean.length < 16 || clean.length > 256) return null;
    const tokenHash = sha256Hex(clean);
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('experience_social_shares')
        .select('*')
        .eq('token_hash', tokenHash)
        .maybeSingle();
      if (error || !data) return null;
      return data as InternalSocialShareRow;
    }
    const db = readLocalDb();
    const row = (db.socialShares || []).find((s) => s.token_hash === tokenHash);
    return (row as unknown as InternalSocialShareRow) || null;
  }

  async listShares(
    resourceType: ResourceType,
    resourceId: string,
    actor: UserProfile
  ): Promise<SocialShareManagementDto[]> {
    await this.assertCanManage(resourceType, resourceId, actor);
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('experience_social_shares')
        .select('*')
        .eq('resource_type', resourceType)
        .eq('resource_id', resourceId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return ((data || []) as InternalSocialShareRow[]).map(toManagementDto);
    }
    const db = readLocalDb();
    const rows = ((db.socialShares || []) as unknown as InternalSocialShareRow[])
      .filter((s) => s.resource_type === resourceType && s.resource_id === resourceId)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return rows.map(toManagementDto);
  }

  async createShare(
    input: {
      resource_type: ResourceType;
      resource_id: string;
      visibility?: SocialShareVisibility;
      password?: string | null;
      expires_at?: string | null;
      custom_message?: string;
      show_creator_name?: boolean;
      show_cover_photo?: boolean;
      include_comments?: boolean;
      allow_media_download?: boolean;
      allowed_platforms?: string[];
      preferred_locale?: string | null;
    },
    actor: UserProfile
  ): Promise<{ share: SocialShareManagementDto; rawToken: string }> {
    const meta = await this.assertCanManage(input.resource_type, input.resource_id, actor);
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const tokenEncrypted = encryptSocialShareToken(rawToken);
    const tokenPrefix = rawToken.slice(0, 8);
    const now = new Date().toISOString();

    let passwordHash: string | null = null;
    if (typeof input.password === 'string' && input.password.trim().length > 0) {
      if (input.password.trim().length < 4 || input.password.trim().length > 128) {
        throw new Error('Share password must be between 4 and 128 characters.');
      }
      passwordHash = hashSecret(input.password.trim());
    }

    const expiresAt = parseOptionalExpiresAt(input.expires_at);
    const customMessage = String(input.custom_message || '').trim().slice(0, 600);
    const allowedPlatforms = Array.isArray(input.allowed_platforms)
      ? input.allowed_platforms.map((x) => String(x).trim()).filter(Boolean).slice(0, 20)
      : [];
    const preferredLocale = normalizePreviewLocale(input.preferred_locale);

    const row: InternalSocialShareRow = {
      id: crypto.randomUUID(),
      resource_type: input.resource_type,
      resource_id: input.resource_id,
      experience_subtype: meta.subtype,
      created_by: actor.id !== 'env-admin' && isUuidString(actor.id) ? actor.id : null,
      updated_by: actor.id !== 'env-admin' && isUuidString(actor.id) ? actor.id : null,
      token_hash: tokenHash,
      token_encrypted: tokenEncrypted,
      token_prefix: tokenPrefix,
      visibility: normalizeVisibility(input.visibility),
      is_active: true,
      password_hash: passwordHash,
      expires_at: expiresAt,
      revoked_at: null,
      custom_message: customMessage,
      show_creator_name: Boolean(input.show_creator_name),
      show_cover_photo: input.show_cover_photo !== false,
      include_comments: Boolean(input.include_comments),
      allow_media_download: Boolean(input.allow_media_download),
      allowed_platforms: allowedPlatforms,
      preferred_locale: preferredLocale,
      view_count: 0,
      last_viewed_at: null,
      created_at: now,
      updated_at: now,
    };

    const sb = getSupabaseAdminClient();
    if (sb) {
      let { data, error } = await sb
        .from('experience_social_shares')
        .insert(row)
        .select('*')
        .single();
      if (error && /preferred_locale/i.test(error.message || '')) {
        const { preferred_locale: _omit, ...fallbackRow } = row;
        const retry = await sb
          .from('experience_social_shares')
          .insert(fallbackRow)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }
      if (error || !data) {
        throw new Error(error?.message || 'Unable to create social share link.');
      }
      await repository.logActivity(
        input.resource_type === 'calendar' ? input.resource_id : null,
        actor.id !== 'env-admin' ? actor.id : null,
        'social_share_created',
        { resourceType: input.resource_type, resourceId: input.resource_id, visibility: row.visibility },
        input.resource_type === 'memory_wall' ? input.resource_id : null
      );
      return { share: toManagementDto(data as InternalSocialShareRow), rawToken };
    }

    const db = readLocalDb();
    db.socialShares = [
      row as unknown as Record<string, unknown>,
      ...(db.socialShares || []),
    ];
    writeLocalDb(db);
    return { share: toManagementDto(row), rawToken };
  }

  async updateShare(
    shareId: string,
    updates: {
      visibility?: SocialShareVisibility;
      password?: string | null;
      clear_password?: boolean;
      expires_at?: string | null;
      custom_message?: string;
      show_creator_name?: boolean;
      show_cover_photo?: boolean;
      include_comments?: boolean;
      allow_media_download?: boolean;
      allowed_platforms?: string[];
      preferred_locale?: string | null;
    },
    actor: UserProfile
  ): Promise<SocialShareManagementDto> {
    const existing = await this.getShareById(shareId);
    if (!existing) {
      throw new Error('NOT_FOUND: Social share link not found.');
    }
    await this.assertCanManage(existing.resource_type, existing.resource_id, actor);
    if (!existing.is_active || existing.revoked_at) {
      throw new Error('Cannot update a revoked share link. Create a new share link instead.');
    }

    const now = new Date().toISOString();
    const patch: Partial<InternalSocialShareRow> = {
      updated_at: now,
      updated_by: actor.id !== 'env-admin' && isUuidString(actor.id) ? actor.id : null,
    };

    if (updates.visibility !== undefined) patch.visibility = normalizeVisibility(updates.visibility);
    if (updates.clear_password) {
      patch.password_hash = null;
    } else if (typeof updates.password === 'string' && updates.password.trim().length > 0) {
      if (updates.password.trim().length < 4 || updates.password.trim().length > 128) {
        throw new Error('Share password must be between 4 and 128 characters.');
      }
      patch.password_hash = hashSecret(updates.password.trim());
    }
    if (updates.expires_at !== undefined) patch.expires_at = parseOptionalExpiresAt(updates.expires_at);
    if (updates.custom_message !== undefined) {
      patch.custom_message = String(updates.custom_message || '').trim().slice(0, 600);
    }
    if (updates.show_creator_name !== undefined) {
      patch.show_creator_name = Boolean(updates.show_creator_name);
    }
    if (updates.show_cover_photo !== undefined) {
      patch.show_cover_photo = Boolean(updates.show_cover_photo);
    }
    if (updates.include_comments !== undefined) {
      patch.include_comments = Boolean(updates.include_comments);
    }
    if (updates.allow_media_download !== undefined) {
      patch.allow_media_download = Boolean(updates.allow_media_download);
    }
    if (updates.allowed_platforms !== undefined) {
      patch.allowed_platforms = Array.isArray(updates.allowed_platforms)
        ? updates.allowed_platforms.map((x) => String(x).trim()).filter(Boolean).slice(0, 20)
        : [];
    }
    if (updates.preferred_locale !== undefined) {
      patch.preferred_locale =
        updates.preferred_locale === null || updates.preferred_locale === ''
          ? null
          : normalizePreviewLocale(updates.preferred_locale);
    }

    invalidateShareOgCache(shareId);

    const sb = getSupabaseAdminClient();
    if (sb) {
      let { data, error } = await sb
        .from('experience_social_shares')
        .update(patch)
        .eq('id', shareId)
        .select('*')
        .single();
      if (error && /preferred_locale/i.test(error.message || '')) {
        const { preferred_locale: _omit, ...fallbackPatch } = patch;
        const retry = await sb
          .from('experience_social_shares')
          .update(fallbackPatch)
          .eq('id', shareId)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }
      if (error || !data) throw new Error(error?.message || 'Unable to update share link.');
      return toManagementDto(data as InternalSocialShareRow);
    }

    const db = readLocalDb();
    const target = (db.socialShares || []).find((s) => s.id === shareId) as
      | InternalSocialShareRow
      | undefined;
    if (!target) throw new Error('NOT_FOUND: Social share link not found.');
    Object.assign(target, patch);
    writeLocalDb(db);
    return toManagementDto(target);
  }

  async revokeShare(shareId: string, actor: UserProfile): Promise<SocialShareManagementDto> {
    const existing = await this.getShareById(shareId);
    if (!existing) {
      throw new Error('NOT_FOUND: Social share link not found.');
    }
    await this.assertCanManage(existing.resource_type, existing.resource_id, actor);

    const now = new Date().toISOString();
    const patch = {
      is_active: false,
      revoked_at: existing.revoked_at || now,
      token_encrypted: null,
      updated_at: now,
      updated_by: actor.id !== 'env-admin' && isUuidString(actor.id) ? actor.id : null,
    };

    invalidateShareOgCache(shareId);

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('experience_social_shares')
        .update(patch)
        .eq('id', shareId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Unable to revoke share link.');
      return toManagementDto(data as InternalSocialShareRow);
    }

    const db = readLocalDb();
    const target = (db.socialShares || []).find((s) => s.id === shareId) as
      | InternalSocialShareRow
      | undefined;
    if (!target) throw new Error('NOT_FOUND: Social share link not found.');
    Object.assign(target, patch);
    writeLocalDb(db);
    return toManagementDto(target);
  }

  async getOwnerSharePreview(
    shareId: string,
    actor: UserProfile,
    baseOrigin: string,
    opts?: { queryLang?: string | null; acceptLanguage?: string | null }
  ): Promise<{ share: SocialShareManagementDto; preview: RichSocialMetadata }> {
    const existing = await this.getShareById(shareId);
    if (!existing) {
      throw new Error('NOT_FOUND: Social share link not found.');
    }
    await this.assertCanManage(existing.resource_type, existing.resource_id, actor);
    const dto = toManagementDto(existing);
    const rawToken = dto.share_path ? decodeURIComponent(dto.share_path.replace(/^\/share\//, '')) : '';
    const preview = rawToken
      ? await this.getShareCrawlerMetadata(rawToken, baseOrigin, opts)
      : buildGenericProtectedMetadata(
          baseOrigin,
          `${baseOrigin.replace(/\/+$/, '')}/`,
          resolveShareLocale({
            explicitLocale: existing.preferred_locale,
            queryLang: opts?.queryLang,
            acceptLanguage: opts?.acceptLanguage,
          })
        );
    return { share: dto, preview };
  }

  async refreshSharePreview(
    shareId: string,
    actor: UserProfile,
    baseOrigin: string,
    opts?: { queryLang?: string | null; acceptLanguage?: string | null }
  ): Promise<{ share: SocialShareManagementDto; preview: RichSocialMetadata }> {
    const existing = await this.getShareById(shareId);
    if (!existing) {
      throw new Error('NOT_FOUND: Social share link not found.');
    }
    await this.assertCanManage(existing.resource_type, existing.resource_id, actor);
    const now = new Date().toISOString();
    invalidateShareOgCache(shareId);

    const sb = getSupabaseAdminClient();
    if (sb) {
      await sb.from('experience_social_shares').update({ updated_at: now }).eq('id', shareId);
    } else {
      const db = readLocalDb();
      const target = (db.socialShares || []).find((s) => s.id === shareId) as
        | InternalSocialShareRow
        | undefined;
      if (target) {
        target.updated_at = now;
        writeLocalDb(db);
      }
    }
    return this.getOwnerSharePreview(shareId, actor, baseOrigin, opts);
  }

  async verifySharePassword(
    rawToken: string,
    password: string
  ): Promise<{
    valid: boolean;
    reason?: 'not_found' | 'revoked' | 'expired' | 'invalid_password';
    unlockToken?: string;
  }> {
    const share = await this.getShareByRawToken(rawToken);
    if (!share) return { valid: false, reason: 'not_found' };
    const status = computeShareStatus(share);
    if (status === 'revoked') return { valid: false, reason: 'revoked' };
    if (status === 'expired') return { valid: false, reason: 'expired' };
    if (!share.password_hash) {
      return { valid: true, unlockToken: signSocialShareUnlockToken(share.token_hash) };
    }
    const ok = verifySecret(password || '', share.password_hash);
    if (!ok) return { valid: false, reason: 'invalid_password' };
    return { valid: true, unlockToken: signSocialShareUnlockToken(share.token_hash) };
  }

  private async incrementViewCount(shareId: string): Promise<void> {
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data: current } = await sb
          .from('experience_social_shares')
          .select('view_count')
          .eq('id', shareId)
          .maybeSingle();
        const nextCount = Number(current?.view_count || 0) + 1;
        await sb
          .from('experience_social_shares')
          .update({ view_count: nextCount, last_viewed_at: now })
          .eq('id', shareId);
      } catch {
        // non-fatal aggregate view counter update
      }
      return;
    }

    try {
      const db = readLocalDb();
      const target = (db.socialShares || []).find((s) => s.id === shareId) as
        | InternalSocialShareRow
        | undefined;
      if (target) {
        target.view_count = Number(target.view_count || 0) + 1;
        target.last_viewed_at = now;
        writeLocalDb(db);
      }
    } catch {
      // non-fatal
    }
  }

  private async hasInviteOnlyVisitorAccess(
    share: InternalSocialShareRow,
    viewerUser: UserProfile | null,
    hasInviteSession: boolean
  ): Promise<boolean> {
    if (hasInviteSession) return true;
    if (!viewerUser) return false;
    if (viewerUser.role === 'admin' || viewerUser.id === 'env-admin') return true;
    if (share.resource_type === 'calendar') {
      const role = await repository.getCalendarResourceRole(share.resource_id, viewerUser);
      if (role) return true;
      return repository.hasActiveMemberAccess(share.resource_id, viewerUser.id);
    }
    if (share.resource_type === 'memory_wall') {
      const perms = await repository.getMemoryWallPermissions(share.resource_id, viewerUser);
      if (perms.role) return true;
      return repository.hasActiveMemoryWallMemberAccess(share.resource_id, viewerUser.id);
    }
    const perms = await platformStore.getExperiencePermissions(share.resource_id, viewerUser);
    if (perms.role) return true;
    return platformStore.hasActiveExperienceMemberAccess(share.resource_id, viewerUser.id);
  }

  private async resolveCreatorName(ownerUserId: string | null | undefined): Promise<string | null> {
    if (!ownerUserId) return null;
    const sb = getSupabaseAdminClient();
    if (sb) {
      if (!isUuidString(ownerUserId)) return null;
      const { data } = await sb
        .from('profiles')
        .select('full_name')
        .eq('id', ownerUserId)
        .maybeSingle();
      return sanitizeCreatorDisplayName(data?.full_name);
    }
    const db = readLocalDb();
    const u = (db.users || []).find((user) => user.id === ownerUserId);
    return sanitizeCreatorDisplayName(u?.full_name);
  }

  private async resolveApprovedComments(
    resourceType: ResourceType,
    resourceId: string
  ): Promise<PublicShareCommentDto[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data } = await sb
        .from('resource_comments')
        .select('id, author_name, body, created_at, is_deleted')
        .eq('resource_type', resourceType)
        .eq('resource_id', resourceId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(40);
      return ((data || []) as Array<Partial<ResourceCommentRecord>>).map((c) => ({
        id: String(c.id || ''),
        author_name: sanitizeCreatorDisplayName(c.author_name) || 'Family Member',
        body: String(c.body || ''),
        created_at: String(c.created_at || ''),
      }));
    }
    const db = readLocalDb();
    return ((db.comments || []) as unknown as ResourceCommentRecord[])
      .filter(
        (c) =>
          c.resource_type === resourceType &&
          c.resource_id === resourceId &&
          !(c as ResourceCommentRecord & { is_deleted?: boolean }).is_deleted
      )
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 40)
      .map((c) => ({
        id: c.id,
        author_name: sanitizeCreatorDisplayName(c.author_name) || 'Family Member',
        body: c.body,
        created_at: c.created_at,
      }));
  }

  private async buildApprovedResourceSnapshot(
    share: InternalSocialShareRow
  ): Promise<ApprovedResourceSnapshot | null> {
    const sb = getSupabaseAdminClient();

    if (share.resource_type === 'calendar') {
      const settings = await repository.getCalendarSettings(share.resource_id);
      const theme = await repository.getCalendarTheme(settings.id, 'public');
      const allDays = await repository.getPublicDaysWithSignedUrls(settings);
      const unlockedDays = allDays.filter((day) => {
        const unlocked = isDateUnlocked(day.scheduled_date, settings.timezone);
        const published = day.status === 'published' || (day.status === 'scheduled' && unlocked);
        return unlocked && published;
      });
      const firstPhotoDay = unlockedDays.find((d) => d.photo_url || d.storage_path);
      const creatorName = share.show_creator_name
        ? await this.resolveCreatorName(
            (settings as unknown as { owner_user_id?: string | null }).owner_user_id
          )
        : null;
      const comments = share.include_comments
        ? await this.resolveApprovedComments('calendar', settings.id)
        : [];

      const safeAudioUrl =
        settings.background_audio_url &&
        /^(https?:\/\/|\/api\/)/i.test(settings.background_audio_url.trim())
          ? settings.background_audio_url.trim()
          : null;

      const sanitizedDays: PublicCalendarDay[] = allDays.map((day) => {
        const unlocked = isDateUnlocked(day.scheduled_date, settings.timezone);
        const isToday = isTodayInTimezone(day.scheduled_date, settings.timezone);
        const isPublished = day.status === 'published' || (day.status === 'scheduled' && unlocked);
        const isAvailable = unlocked && isPublished;

        if (!isAvailable) {
          return {
            day_number: day.day_number,
            scheduled_date: day.scheduled_date,
            is_unlocked: unlocked,
            is_today: isToday,
            is_available: false,
            photo_url: null,
            thumbnail_url: null,
            variants: null,
            photo_title: null,
            message: null,
            caption: null,
            published_at: null,
            content_blocks: null,
            media_items: null,
            activity_prompt: null,
            quiz_question: null,
            quiz_options: null,
            quiz_answer: null,
            surprise_note: null,
            external_link: null,
            audio_url: null,
            video_url: null,
          };
        }

        return {
          day_number: day.day_number,
          scheduled_date: day.scheduled_date,
          is_unlocked: true,
          is_today: isToday,
          is_available: true,
          photo_url: day.photo_url,
          thumbnail_url: day.thumbnail_url,
          variants: day.variants ?? null,
          photo_title: day.photo_title,
          message: day.message,
          caption: day.caption,
          published_at: day.published_at,
          content_blocks: day.content_blocks ?? [],
          media_items: day.media_items ?? [],
          activity_prompt: day.activity_prompt ?? '',
          quiz_question: day.quiz_question ?? '',
          quiz_options: day.quiz_options ?? [],
          quiz_answer: day.quiz_answer ?? '',
          surprise_note: day.surprise_note ?? '',
          external_link: day.external_link ?? '',
          audio_url: day.audio_url ?? null,
          video_url: day.video_url ?? null,
        };
      });

      const calendarExperience: PublicShareCalendarExperience = {
        baby_name: settings.baby_name || '',
        calendar_title: settings.calendar_title || 'Advent Calendar',
        calendar_year: settings.calendar_year || new Date().getUTCFullYear(),
        start_date: settings.start_date,
        end_date: settings.end_date,
        timezone: settings.timezone || 'Europe/Bucharest',
        total_days: settings.total_days || sanitizedDays.length || 24,
        hero_title: settings.hero_title || 'A Little Surprise Every Day',
        hero_subtitle: settings.hero_subtitle || '24 days. 24 little memories. One beautiful story.',
        countdown_visible: Boolean(settings.countdown_visible ?? true),
        music_enabled: Boolean(settings.music_enabled ?? true),
        snow_enabled: Boolean(settings.snow_enabled ?? true),
        sound_effects_enabled: Boolean(settings.sound_effects_enabled ?? true),
        confetti_enabled: Boolean(settings.confetti_enabled ?? true),
        background_audio_url: safeAudioUrl,
        server_today: getTodayInTimezone(settings.timezone),
        days: sanitizedDays,
      };

      return {
        resourceType: 'calendar',
        resourceId: settings.id,
        subtype: 'advent_calendar',
        title: settings.calendar_title || 'Advent Calendar',
        subtitle: settings.hero_subtitle || (settings.baby_name ? `For ${settings.baby_name}` : ''),
        description: settings.hero_title || settings.hero_subtitle || '',
        eventDate: settings.start_date || null,
        creatorName,
        themeId: theme.theme_id,
        theme,
        coverPhotoUrl: share.show_cover_photo ? firstPhotoDay?.photo_url || null : null,
        coverStoragePath: share.show_cover_photo
          ? firstPhotoDay?.original_path || firstPhotoDay?.storage_path || null
          : null,
        isCapsuleLocked: false,
        capsuleOpenAt: null,
        capsuleStatus: null,
        chapters: [],
        items: unlockedDays.map((day) => ({
          id: `day-${day.day_number}`,
          kind: 'calendar_day' as const,
          title: day.photo_title || `Day ${day.day_number}`,
          caption: day.caption || '',
          body: day.message || '',
          entry_date: day.scheduled_date || null,
          location: '',
          author_name: null,
          day_number: day.day_number,
          photo_url: day.photo_url || null,
          thumbnail_url: day.thumbnail_url || null,
          variants: day.variants ?? null,
          audio_url: day.audio_url || null,
          video_url: day.video_url || null,
          extra_photos: (day.media_items || [])
            .filter((m) => m.media_kind === 'image' && (m.signed_url || m.thumbnail_url))
            .map((m) => ({
              url: m.signed_url || m.thumbnail_url || null,
              thumbnail_url: m.thumbnail_url || m.signed_url || null,
            })),
        })),
        comments,
        calendarExperience,
      };
    }

    if (share.resource_type === 'memory_wall') {
      let rawWall: Record<string, unknown> | null = null;
      let rawEntries: MemoryWallEntryRecord[] = [];
      if (sb) {
        const [{ data: w }, { data: ents }] = await Promise.all([
          sb.from('memory_walls').select('*').eq('id', share.resource_id).maybeSingle(),
          sb
            .from('memory_wall_entries')
            .select('*')
            .eq('memory_wall_id', share.resource_id)
            .order('entry_date', { ascending: false })
            .order('created_at', { ascending: false }),
        ]);
        rawWall = (w as Record<string, unknown>) || null;
        rawEntries = (ents || []) as MemoryWallEntryRecord[];
      } else {
        const db = readLocalDb();
        rawWall =
          ((db.memoryWalls || []).find((w) => w.id === share.resource_id) as unknown as Record<
            string,
            unknown
          >) || null;
        rawEntries = ((db.memoryWallEntries || []) as MemoryWallEntryRecord[])
          .filter((e) => e.memory_wall_id === share.resource_id)
          .sort((a, b) => String(b.entry_date).localeCompare(String(a.entry_date)));
      }
      if (!rawWall) return null;

      const approvedEntries = rawEntries.filter(
        (e) => (e.approval_status || 'approved') === 'approved'
      );
      const signedItems: PublicShareItemDto[] = [];
      let coverStoragePath: string | null = null;

      for (const entry of approvedEntries) {
        if (!coverStoragePath) {
          if (entry.storage_path) {
            coverStoragePath = entry.original_path || entry.storage_path;
          } else {
            const imgMi = (entry.media_items || []).find(
              (m) => m.media_kind === 'image' && m.storage_path
            );
            if (imgMi?.storage_path) coverStoragePath = imgMi.storage_path;
          }
        }

        const signed = await repository.signMemoryWallEntry(entry, 'public');
        const extraImgs = (signed.media_items || [])
          .filter((m) => m.media_kind === 'image' && (m.signed_url || m.thumbnail_url))
          .map((m) => ({
            url: m.signed_url || m.thumbnail_url || null,
            thumbnail_url: m.thumbnail_url || m.signed_url || null,
          }));
        const firstAttachmentAudio =
          (signed.media_items || []).find((m) => m.media_kind === 'audio' && m.signed_url)
            ?.signed_url || null;
        const firstAttachmentVideo =
          (signed.media_items || []).find((m) => m.media_kind === 'video' && m.signed_url)
            ?.signed_url || null;

        signedItems.push({
          id: signed.id,
          kind: 'memory_wall_entry',
          title: signed.title || 'Cherished Memory',
          caption: signed.caption || '',
          body: signed.description || '',
          entry_date: signed.entry_date || null,
          location: signed.location || '',
          author_name: null,
          photo_url: signed.photo_url || extraImgs[0]?.url || null,
          thumbnail_url: signed.thumbnail_url || signed.photo_url || extraImgs[0]?.thumbnail_url || null,
          variants: signed.variants ?? null,
          audio_url: signed.audio_url || firstAttachmentAudio,
          video_url: signed.video_url || firstAttachmentVideo,
          extra_photos: signed.photo_url ? extraImgs : extraImgs.slice(1),
        });
      }

      const theme = mergeThemeConfig(
        rawWall as unknown as Partial<CalendarThemeConfig>,
        share.resource_id
      );
      const creatorName = share.show_creator_name
        ? await this.resolveCreatorName(rawWall.owner_user_id as string | null)
        : null;
      const comments = share.include_comments
        ? await this.resolveApprovedComments('memory_wall', share.resource_id)
        : [];
      const firstPhotoUrl =
        signedItems.find((i) => i.photo_url)?.photo_url ||
        signedItems.find((i) => i.extra_photos[0]?.url)?.extra_photos[0]?.url ||
        null;

      return {
        resourceType: 'memory_wall',
        resourceId: share.resource_id,
        subtype: 'memory_wall',
        title: String(rawWall.title || 'Memory Wall'),
        subtitle: '',
        description: String(rawWall.description || ''),
        eventDate: null,
        creatorName,
        themeId: theme.theme_id,
        theme,
        coverPhotoUrl: share.show_cover_photo ? firstPhotoUrl : null,
        coverStoragePath: share.show_cover_photo ? coverStoragePath : null,
        isCapsuleLocked: false,
        capsuleOpenAt: null,
        capsuleStatus: null,
        chapters: [],
        items: signedItems,
        comments,
      };
    }

    // Experience (`baby_first_year`, `time_capsule`, `wedding`, `pregnancy`, `birthday`, `anniversary`, etc.)
    const exp: ExperienceRecord = await platformStore.getInternalExperience(share.resource_id);
    const nowMs = Date.now();
    const openAtMs = exp.capsule_open_at ? new Date(exp.capsule_open_at).getTime() : NaN;
    const isCapsuleLocked =
      exp.experience_type === 'time_capsule' &&
      (exp.capsule_status === 'sealed' ||
        exp.capsule_status === 'available' ||
        exp.capsule_status === 'draft' ||
        (exp.capsule_status === 'scheduled' && (!Number.isFinite(openAtMs) || nowMs < openAtMs)));

    const preset = getThemePreset(exp.theme_id);
    const designCfg = (exp.design_config || {}) as Partial<CalendarThemeConfig>;
    const theme = mergeThemeConfig(
      { ...designCfg, theme_id: preset.id, calendar_id: exp.id },
      exp.id
    );
    const creatorName = share.show_creator_name
      ? await this.resolveCreatorName(exp.owner_user_id)
      : null;

    if (isCapsuleLocked) {
      return {
        resourceType: 'experience',
        resourceId: exp.id,
        subtype: exp.experience_type,
        title: exp.title,
        subtitle: exp.subtitle || '',
        description: exp.description || '',
        eventDate: exp.event_date || null,
        creatorName,
        themeId: preset.id,
        theme,
        coverPhotoUrl: null,
        coverStoragePath: null,
        isCapsuleLocked: true,
        capsuleOpenAt: exp.capsule_open_at || null,
        capsuleStatus: exp.capsule_status || 'sealed',
        chapters: [],
        items: [],
        comments: [],
      };
    }

    let chapters: ExperienceChapterRecord[] = [];
    let rawEntries: ExperienceEntryRecord[] = [];
    let weddingShareCoverPath: string | null = null;
    let weddingApprovedContribs: PublicShareItemDto[] = [];
    let weddingFirstGuestCoverPath: string | null = null;

    if (sb) {
      const [{ data: chaps }, { data: ents }] = await Promise.all([
        sb
          .from('experience_chapters')
          .select('*')
          .eq('experience_id', exp.id)
          .order('chapter_index', { ascending: true }),
        sb
          .from('experience_entries')
          .select('*')
          .eq('experience_id', exp.id)
          .order('sort_order', { ascending: true })
          .order('entry_date', { ascending: false }),
      ]);
      chapters = (chaps || []) as ExperienceChapterRecord[];
      rawEntries = (ents || []) as ExperienceEntryRecord[];
    } else {
      const db = readLocalDb();
      chapters = ((db.experienceChapters || []) as unknown as ExperienceChapterRecord[])
        .filter((c) => c.experience_id === exp.id)
        .sort((a, b) => a.chapter_index - b.chapter_index);
      rawEntries = ((db.experienceEntries || []) as unknown as ExperienceEntryRecord[])
        .filter((e) => e.experience_id === exp.id)
        .sort((a, b) => a.sort_order - b.sort_order || b.entry_date.localeCompare(a.entry_date));
    }

    const approvedEntries = rawEntries.filter(
      (e) => (e.approval_status || 'approved') === 'approved'
    );
    const signedEntries = await Promise.all(
      approvedEntries.map((e) => platformStore.signExperienceEntry(e, 'public'))
    );

    const items: PublicShareItemDto[] = signedEntries.map((entry) => {
      const imgs = (entry.media_items || []).filter((m) => m.media_kind === 'image');
      const primaryImg = imgs[0];
      const photoUrl = entry.photo_url || primaryImg?.signed_url || primaryImg?.thumbnail_url || null;
      const thumbUrl =
        entry.thumbnail_url || primaryImg?.thumbnail_url || primaryImg?.signed_url || photoUrl;
      return {
        id: entry.id,
        kind: 'experience_entry',
        title: entry.title || 'Story Moment',
        caption: entry.caption || '',
        body: entry.body || '',
        entry_date: entry.entry_date || null,
        location: entry.location || '',
        author_name: null,
        chapter_id: entry.chapter_id || null,
        photo_url: photoUrl,
        thumbnail_url: thumbUrl,
        variants: entry.variants ?? null,
        audio_url: entry.audio_url || null,
        video_url: entry.video_url || null,
        extra_photos: imgs.slice(entry.photo_url ? 0 : 1).map((m) => ({
          url: m.signed_url || m.thumbnail_url || null,
          thumbnail_url: m.thumbnail_url || m.signed_url || null,
        })),
      };
    });

    let firstEntryCoverPath: string | null = null;
    for (const e of approvedEntries) {
      const imgMi = (e.media_items || []).find((m) => m.media_kind === 'image' && m.storage_path);
      if (imgMi?.storage_path) {
        firstEntryCoverPath = imgMi.storage_path;
        break;
      }
      if (e.media_asset_id) {
        let assetPath: string | null = null;
        const sb2 = getSupabaseAdminClient();
        if (sb2) {
          const { data } = await sb2
            .from('media_assets')
            .select('storage_path, media_kind')
            .eq('id', e.media_asset_id)
            .maybeSingle();
          assetPath = data?.media_kind === 'image' ? (data.storage_path as string | null) : null;
        } else {
          const db2 = readLocalDb();
          const found = (db2.mediaAssets || []).find((a) => a.id === e.media_asset_id);
          assetPath = found?.media_kind === 'image' ? (found.storage_path as string | null) : null;
        }
        if (assetPath) {
          firstEntryCoverPath = assetPath;
          break;
        }
      }
    }

    // Include ONLY approved and non-hidden Wedding Guest contributions for Weddings
    if (exp.experience_type === 'wedding') {
      if (sb) {
        const [{ data: shareCfg }, { data: contribs }] = await Promise.all([
          sb
            .from('wedding_guest_share_settings')
            .select('cover_storage_path, token_hash')
            .eq('experience_id', exp.id)
            .maybeSingle(),
          sb
            .from('wedding_guest_contributions')
            .select('*')
            .eq('experience_id', exp.id)
            .eq('approval_status', 'approved')
            .eq('is_hidden', false)
            .order('created_at', { ascending: false }),
        ]);
        if (shareCfg?.cover_storage_path) {
          weddingShareCoverPath = shareCfg.cover_storage_path;
        }
        const contribIds = ((contribs || []) as Array<{ id: string }>).map((c) => c.id);
        const { data: gPhotos } = contribIds.length
          ? await sb
              .from('wedding_guest_photos')
              .select('*')
              .in('contribution_id', contribIds)
              .order('sort_order', { ascending: true })
          : { data: [] as Array<Record<string, unknown>> };

        const photosByContrib = new Map<string, Array<Record<string, unknown>>>();
        for (const p of (gPhotos || []) as Array<Record<string, unknown>>) {
          const cid = String(p.contribution_id || '');
          const list = photosByContrib.get(cid) || [];
          list.push(p);
          photosByContrib.set(cid, list);
        }

        weddingApprovedContribs = ((contribs || []) as Array<Record<string, unknown>>).map((c) => {
          const cPhotos = photosByContrib.get(String(c.id)) || [];
          const p0 = cPhotos[0];
          if (!weddingFirstGuestCoverPath && p0?.storage_path) {
            weddingFirstGuestCoverPath = String(p0.original_path || p0.storage_path);
          }
          const signedPhotos = cPhotos.map((p) => {
            const sp = String(p.original_path || p.storage_path || '');
            const url = sp
              ? signWeddingGuestPhotoUrl(String(p.id), sp, 'public', 'original', 'original')
              : null;
            return { url, thumbnail_url: url, caption: String(p.caption || '') };
          });
          return {
            id: String(c.id),
            kind: 'wedding_guest' as const,
            title: c.is_anonymous
              ? 'Wedding Guest'
              : sanitizeCreatorDisplayName(String(c.guest_name || '')) || 'Wedding Guest',
            caption: String(cPhotos[0]?.caption || ''),
            body: String(c.message || ''),
            entry_date: String(c.created_at || '').slice(0, 10) || null,
            location: '',
            author_name: c.is_anonymous
              ? 'Anonymous Guest'
              : sanitizeCreatorDisplayName(String(c.guest_name || '')) || 'Wedding Guest',
            photo_url: signedPhotos[0]?.url || null,
            thumbnail_url: signedPhotos[0]?.thumbnail_url || null,
            variants: null,
            audio_url: null,
            video_url: null,
            extra_photos: signedPhotos.slice(1),
            is_featured: Boolean(c.is_featured),
          };
        });
      } else {
        const db = readLocalDb();
        const cfg = (db.weddingShareSettings || []).find((s) => s.experience_id === exp.id) as
          | { cover_storage_path?: string | null; token_hash?: string | null }
          | undefined;
        if (cfg?.cover_storage_path) {
          weddingShareCoverPath = cfg.cover_storage_path;
        }
        const contribs = (db.weddingGuestContributions || []).filter(
          (c) =>
            c.experience_id === exp.id &&
            c.approval_status === 'approved' &&
            c.is_hidden !== true
        );
        const allGuestPhotos = (db.weddingGuestPhotos || []).filter(
          (p) => p.experience_id === exp.id
        );
        weddingApprovedContribs = contribs.map((c) => {
          const cPhotos = allGuestPhotos
            .filter((p) => p.contribution_id === c.id)
            .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
          const p0 = cPhotos[0];
          if (!weddingFirstGuestCoverPath && p0?.storage_path) {
            weddingFirstGuestCoverPath = String(p0.original_path || p0.storage_path);
          }
          const signedPhotos = cPhotos.map((p) => {
            const sp = String(p.original_path || p.storage_path || '');
            const url = sp
              ? signWeddingGuestPhotoUrl(String(p.id), sp, 'public', 'original', 'original')
              : null;
            return { url, thumbnail_url: url, caption: String(p.caption || '') };
          });
          return {
            id: String(c.id),
            kind: 'wedding_guest' as const,
            title: c.is_anonymous
              ? 'Wedding Guest'
              : sanitizeCreatorDisplayName(String(c.guest_name || '')) || 'Wedding Guest',
            caption: String(cPhotos[0]?.caption || ''),
            body: String(c.message || ''),
            entry_date: String(c.created_at || '').slice(0, 10) || null,
            location: '',
            author_name: c.is_anonymous
              ? 'Anonymous Guest'
              : sanitizeCreatorDisplayName(String(c.guest_name || '')) || 'Wedding Guest',
            photo_url: signedPhotos[0]?.url || null,
            thumbnail_url: signedPhotos[0]?.thumbnail_url || null,
            variants: null,
            audio_url: null,
            video_url: null,
            extra_photos: signedPhotos.slice(1),
            is_featured: Boolean(c.is_featured),
          };
        });
      }
    }

    const combinedItems = [...items, ...weddingApprovedContribs];
    let coverPhotoUrl: string | null = null;
    if (share.show_cover_photo) {
      if (weddingShareCoverPath) {
        // Sign wedding cover photo using existing cover proxy helper when wedding share row exists
        const tokenHashForCover = sb
          ? (
              await sb
                .from('wedding_guest_share_settings')
                .select('token_hash')
                .eq('experience_id', exp.id)
                .maybeSingle()
            ).data?.token_hash || ''
          : ((readLocalDb().weddingShareSettings || []).find((s) => s.experience_id === exp.id)
              ?.token_hash as string) || '';
        if (tokenHashForCover) {
          coverPhotoUrl = signWeddingShareCoverUrl(
            exp.id,
            weddingShareCoverPath,
            tokenHashForCover,
            'public'
          );
        }
      }
      if (!coverPhotoUrl) {
        coverPhotoUrl = combinedItems.find((i) => i.photo_url)?.photo_url || null;
      }
    }

    const comments = share.include_comments
      ? await this.resolveApprovedComments('experience', exp.id)
      : [];

    return {
      resourceType: 'experience',
      resourceId: exp.id,
      subtype: exp.experience_type,
      title: exp.title,
      subtitle: exp.subtitle || '',
      description: exp.description || '',
      eventDate: exp.event_date ? String(exp.event_date).slice(0, 10) : null,
      creatorName,
      themeId: preset.id,
      theme,
      coverPhotoUrl,
      coverStoragePath: share.show_cover_photo
        ? weddingShareCoverPath || firstEntryCoverPath || weddingFirstGuestCoverPath || null
        : null,
      isCapsuleLocked: false,
      capsuleOpenAt: exp.capsule_open_at || null,
      capsuleStatus: exp.capsule_status || null,
      chapters: chapters.map((c) => ({
        id: c.id,
        chapter_index: c.chapter_index,
        title: c.title,
        subtitle: c.subtitle || '',
        description: c.description || '',
        milestone_date: c.milestone_date || null,
        measurements: (c.measurements as Record<string, unknown>) || null,
      })),
      items: combinedItems,
      comments,
    };
  }

  async getPublicSharePayload(
    rawToken: string,
    opts: {
      viewerUser: UserProfile | null;
      hasInviteSessionForResource?: (type: ResourceType, id: string) => Promise<boolean>;
      passwordCookieToken?: string | null;
      skipViewIncrement?: boolean;
    }
  ): Promise<{ httpStatus: number; payload: PublicSocialShareResponse; shareRow?: InternalSocialShareRow }> {
    const share = await this.getShareByRawToken(rawToken);
    if (!share) {
      return {
        httpStatus: 404,
        payload: { status: 'not_found', error: 'This shared story link could not be found.' },
      };
    }

    const status = computeShareStatus(share);
    if (status === 'revoked') {
      return {
        httpStatus: 403,
        payload: { status: 'revoked', error: 'This shared link has been revoked by its creator.' },
      };
    }
    if (status === 'expired') {
      return {
        httpStatus: 410,
        payload: { status: 'expired', error: 'This shared story link has expired.' },
      };
    }

    if (share.visibility === 'invite_only') {
      const inviteSessionOk = opts.hasInviteSessionForResource
        ? await opts.hasInviteSessionForResource(share.resource_type, share.resource_id)
        : false;
      const allowed = await this.hasInviteOnlyVisitorAccess(
        share,
        opts.viewerUser,
        inviteSessionOk
      );
      if (!allowed) {
        return {
          httpStatus: 403,
          payload: {
            status: 'invite_required',
            error: 'This keepsake is restricted to invited family members. Please sign in or open your family invitation.',
          },
          shareRow: share,
        };
      }
    }

    if (share.password_hash) {
      const unlocked =
        opts.passwordCookieToken === share.token_hash ||
        (typeof opts.passwordCookieToken === 'string' &&
          opts.passwordCookieToken.includes('.') &&
          verifySocialShareUnlockToken(share.token_hash, opts.passwordCookieToken));
      if (!unlocked) {
        return {
          httpStatus: 401,
          payload: {
            status: 'password_required',
            error: 'Enter the family passphrase to unlock this shared keepsake.',
            share: {
              visibility: share.visibility,
              experience_subtype: share.experience_subtype,
              custom_message: '',
              show_creator_name: false,
              creator_name: null,
              show_cover_photo: false,
              include_comments: false,
              allow_media_download: false,
              expires_at: share.expires_at,
            },
          },
          shareRow: share,
        };
      }
    }

    const snapshot = await this.buildApprovedResourceSnapshot(share);
    if (!snapshot) {
      return {
        httpStatus: 404,
        payload: { status: 'not_found', error: 'Shared experience no longer exists.' },
      };
    }

    if (!opts.skipViewIncrement) {
      await this.incrementViewCount(share.id);
    }

    return {
      httpStatus: 200,
      shareRow: share,
      payload: {
        status: 'active',
        share: {
          visibility: share.visibility,
          experience_subtype: snapshot.subtype,
          custom_message: share.custom_message || '',
          show_creator_name: Boolean(share.show_creator_name),
          creator_name: share.show_creator_name ? snapshot.creatorName : null,
          show_cover_photo: share.show_cover_photo !== false,
          include_comments: Boolean(share.include_comments),
          allow_media_download: Boolean(share.allow_media_download),
          expires_at: share.expires_at,
        },
        experience: {
          title: snapshot.title,
          subtitle: snapshot.subtitle,
          description: snapshot.description,
          experience_type: snapshot.subtype,
          event_date: snapshot.eventDate,
          theme_id: snapshot.themeId,
          theme: sanitizePublicTheme(snapshot.theme),
          cover_photo_url: snapshot.coverPhotoUrl,
          is_capsule_locked: snapshot.isCapsuleLocked,
          capsule_open_at: snapshot.capsuleOpenAt,
          capsule_status: snapshot.capsuleStatus,
          stats: {
            item_count: snapshot.items.length,
            chapter_count: snapshot.chapters.length,
          },
        },
        chapters: snapshot.chapters,
        items: snapshot.items,
        comments: share.include_comments ? snapshot.comments : [],
        ...(snapshot.calendarExperience ? { calendar_experience: snapshot.calendarExperience } : {}),
      },
    };
  }

  async getShareCrawlerMetadata(
    rawToken: string,
    baseOrigin: string,
    opts?: { queryLang?: string | null; acceptLanguage?: string | null }
  ): Promise<ShareCrawlerMetadata> {
    const cleanOrigin = baseOrigin.replace(/\/+$/, '');
    const canonicalUrl = `${cleanOrigin}/share/${encodeURIComponent(rawToken)}`;
    const defaultLocale = resolveShareLocale({
      queryLang: opts?.queryLang,
      acceptLanguage: opts?.acceptLanguage,
    });

    const share = await this.getShareByRawToken(rawToken);
    if (!share || computeShareStatus(share) !== 'active') {
      return buildGenericProtectedMetadata(cleanOrigin, canonicalUrl, defaultLocale);
    }

    const locale = resolveShareLocale({
      explicitLocale: share.preferred_locale,
      queryLang: opts?.queryLang,
      acceptLanguage: opts?.acceptLanguage,
    });

    // Never expose protected titles, descriptions, or media to crawlers
    if (share.visibility === 'invite_only' || share.password_hash) {
      return buildGenericProtectedMetadata(cleanOrigin, canonicalUrl, locale);
    }

    const snapshot = await this.buildApprovedResourceSnapshot(share).catch(() => null);
    if (!snapshot) {
      return buildGenericProtectedMetadata(cleanOrigin, canonicalUrl, locale);
    }

    const category = mapSubtypeToCategory(snapshot.subtype);
    const tpl = buildCategoryTemplateCopy(category, locale);
    const subtypeLabel = formatSubtypeLabel(snapshot.subtype);
    const cacheVersion = computeMetadataCacheVersion([
      share.id,
      share.updated_at,
      snapshot.title,
      share.custom_message,
      share.show_cover_photo,
      snapshot.coverStoragePath || '',
      snapshot.isCapsuleLocked,
      snapshot.items.length,
      locale,
    ]);
    const ogImageUrl = `${cleanOrigin}/api/public/share/${encodeURIComponent(rawToken)}/og-image?v=${cacheVersion}&lang=${locale}`;

    if (snapshot.isCapsuleLocked) {
      const openDate = snapshot.capsuleOpenAt ? snapshot.capsuleOpenAt.slice(0, 10) : null;
      const sealedDesc =
        locale === 'ro'
          ? `Capsulă a Timpului sigilată pe STORYNORA. Se deschide ${openDate ? `pe ${openDate}` : 'la data stabilită'}.`
          : locale === 'es'
          ? `Cápsula del Tiempo sellada en STORYNORA. Se abre ${openDate ? `el ${openDate}` : 'en la fecha elegida'}.`
          : locale === 'fr'
          ? `Capsule Temporelle scellée sur STORYNORA. Ouverture ${openDate ? `le ${openDate}` : 'à la date prévue'}.`
          : `Sealed ${subtypeLabel} on STORYNORA. Opens ${openDate || 'on a future reveal date'}.`;
      return buildRichMetadata({
        title: `${snapshot.title} · ${subtypeLabel} | STORYNORA`,
        description: sealedDesc,
        ogImageUrl,
        ogImageAlt: `${snapshot.title} — ${tpl.sealedLabel}`,
        canonicalUrl,
        locale,
        category,
        isProtectedOrUnavailable: false,
        includeCanonical: true,
        cacheVersion,
      });
    }

    const description =
      share.custom_message ||
      snapshot.subtitle ||
      snapshot.description ||
      tpl.description;

    return buildRichMetadata({
      title: `${snapshot.title} · ${subtypeLabel} | STORYNORA`,
      description,
      ogImageUrl,
      ogImageAlt: `${snapshot.title} — ${tpl.badge} | STORYNORA`,
      canonicalUrl,
      locale,
      category,
      isProtectedOrUnavailable: false,
      includeCanonical: true,
      cacheVersion,
    });
  }

  async renderShareOgImageWithMeta(
    rawToken: string,
    opts?: { queryLang?: string | null; acceptLanguage?: string | null }
  ): Promise<{ buffer: Buffer; isPublic: boolean; cacheVersion: string }> {
    const share = await this.getShareByRawToken(rawToken);
    const defaultLocale = resolveShareLocale({
      queryLang: opts?.queryLang,
      acceptLanguage: opts?.acceptLanguage,
    });

    if (
      !share ||
      computeShareStatus(share) !== 'active' ||
      share.visibility === 'invite_only' ||
      share.password_hash
    ) {
      const buffer = await renderCategoryPreviewPng('generic', defaultLocale);
      return { buffer, isPublic: false, cacheVersion: 'protected' };
    }

    const snapshot = await this.buildApprovedResourceSnapshot(share).catch(() => null);
    if (!snapshot) {
      const buffer = await renderCategoryPreviewPng('generic', defaultLocale);
      return { buffer, isPublic: false, cacheVersion: 'missing' };
    }

    const locale = resolveShareLocale({
      explicitLocale: share.preferred_locale,
      queryLang: opts?.queryLang,
      acceptLanguage: opts?.acceptLanguage,
    });
    const category = mapSubtypeToCategory(snapshot.subtype);
    const tpl = buildCategoryTemplateCopy(category, locale);

    const cacheVersion = computeMetadataCacheVersion([
      share.id,
      share.updated_at,
      snapshot.title,
      share.custom_message,
      share.show_cover_photo,
      snapshot.coverStoragePath || '',
      snapshot.isCapsuleLocked,
      snapshot.items.length,
      locale,
    ]);
    const cacheKey = `share:${share.id}:${cacheVersion}:${locale}`;

    const coverBytes =
      share.show_cover_photo && snapshot.coverStoragePath && !snapshot.isCapsuleLocked
        ? await platformStore.loadStorageBuffer(snapshot.coverStoragePath).catch(() => null)
        : null;

    const subtitle =
      share.custom_message ||
      snapshot.subtitle ||
      (snapshot.isCapsuleLocked ? tpl.sealedLabel : tpl.description);
    const footerRightText = snapshot.isCapsuleLocked
      ? tpl.sealedLabel
      : tpl.memoriesLabel(snapshot.items.length);

    const buffer = await renderDynamicSharePreviewPng({
      cacheKey,
      shareId: share.id,
      category,
      locale,
      title: snapshot.title,
      subtitle,
      badgeText: tpl.badge,
      footerRightText,
      coverBytes,
    });
    return { buffer, isPublic: true, cacheVersion };
  }

  async renderShareOgImage(
    rawToken: string,
    opts?: { queryLang?: string | null; acceptLanguage?: string | null }
  ): Promise<Buffer> {
    const res = await this.renderShareOgImageWithMeta(rawToken, opts);
    return res.buffer;
  }
}

export const socialSharing = new SocialSharingService();
