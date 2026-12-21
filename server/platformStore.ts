import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AccessMode,
  ActivityLogRecord,
  BabyMeasurement,
  CalendarThemeConfig,
  ContributionSettings,
  DailyMemoryStatus,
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
  FavoriteRecord,
  ImageVariantTier,
  MediaAssetRecord,
  MediaAttachmentItem,
  NotificationPreferences,
  NotificationRecord,
  PlanTier,
  PlatformTemplate,
  ResourceCommentRecord,
  ResourceReactionSummary,
  ResourceRole,
  ResourceType,
  SearchResultItem,
  SignedImageVariantsMap,
  StoredImageVariantsMap,
  TemplateCategory,
  ThemeId,
  TimeCapsuleStatus,
  UserProfile,
  WorkspaceMemoryHighlightItem,
} from '../src/types/calendar.ts';
import { getThemePreset } from '../src/lib/themes.ts';
import {
  MAX_AUDIO_BYTES,
  MAX_VIDEO_BYTES,
  detectAudioOrVideoSignature,
} from './media.ts';
import { SUPPORTED_IMAGE_MIME_TYPES, getContentTypeFromPath, processUploadedImage } from './images.ts';
import { signMediaAssetUrl, verifyMediaAssetSignature } from './security.ts';
import {
  ensurePrivateStorageBucket,
  extractVariantPaths,
  getStorageBucketName,
  getSupabaseAdminClient,
  isMissingColumnError,
  isUuidString,
  readLocalDb,
  repository,
  resolveSafeUploadPath,
  writeLocalDb,
} from './store.ts';
import { SYSTEM_TEMPLATES, findSystemTemplateById } from './templatesCatalog.ts';
import { isDateUnlocked } from './timezone.ts';
import {
  commitStorageReservation,
  getStorageQuotaBytes,
  getTrackedActiveKeysForResource,
  getUserStorageUsage,
  releaseStorageReservation,
  removeStoragePathsWithQuotaAccount,
  reserveStorageQuota,
  resolveResourceOwnerUserId,
  type StorageLedgerObjectInput,
} from './storageQuota.ts';

const BABY_CHAPTER_TITLES = [
  'Month 1 — Welcome to the World',
  'Month 2 — First Smiles',
  'Month 3 — Tiny Conversations',
  'Month 4 — Curious Eyes',
  'Month 5 — Rolling & Laughing',
  'Month 6 — Halfway to One',
  'Month 7 — Sitting Up Tall',
  'Month 8 — Little Explorer',
  'Month 9 — Babbling Stories',
  'Month 10 — Standing Strong',
  'Month 11 — Almost Walking',
  'Month 12 — Your First Birthday',
];

const DEFAULT_CONTRIBUTION_SETTINGS: ContributionSettings = {
  publishPolicy: 'editors',
  requireViewerApproval: true,
  commentsEnabled: true,
  reactionsEnabled: true,
};

function isMissingTableOrCol(err: { message?: string; code?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

function getCapsuleLockState(exp: {
  experience_type?: string;
  capsule_status?: TimeCapsuleStatus | string | null;
  capsule_open_at?: string | null;
}): {
  effectiveStatus: TimeCapsuleStatus;
  isLocked: boolean;
} {
  if (exp.experience_type !== 'time_capsule') {
    return { effectiveStatus: 'opened', isLocked: false };
  }
  const status = (exp.capsule_status || 'draft') as TimeCapsuleStatus;
  if (status === 'draft') {
    return { effectiveStatus: 'draft', isLocked: false };
  }
  if (status === 'opened') {
    return { effectiveStatus: 'opened', isLocked: false };
  }
  if (status === 'available') {
    return { effectiveStatus: 'available', isLocked: false };
  }
  // sealed or scheduled
  const openAtMs = exp.capsule_open_at ? new Date(exp.capsule_open_at).getTime() : NaN;
  if (!Number.isFinite(openAtMs) || Date.now() < openAtMs) {
    return { effectiveStatus: status === 'scheduled' ? 'scheduled' : 'sealed', isLocked: true };
  }
  // Opening timestamp has arrived: eligible to ceremonially open
  return { effectiveStatus: 'available', isLocked: false };
}

function computeEntitlementFeatures(tier: PlanTier): EntitlementSnapshot['features'] {
  const isPaid = tier === 'premium' || tier === 'family';
  return {
    advancedThemes: true,
    customBackgrounds: true,
    pdfExport: true,
    aiMemoryStudio: true,
    videoMemories: true,
    voiceMemories: true,
    timeCapsules: true,
    unlimitedCollaborators: isPaid || true, // Do not block existing platform features behind paywalls
  };
}

function getTierLimits(tier: PlanTier): { storageLimit: number; exportLimit: number } {
  const storageLimit = getStorageQuotaBytes();
  if (tier === 'family') {
    return { storageLimit, exportLimit: 100 };
  }
  if (tier === 'premium') {
    return { storageLimit, exportLimit: 30 };
  }
  return { storageLimit, exportLimit: 10 };
}

export class PlatformStore {
  // ---------------------------------------------------------------------------
  // Resource Authorization Helpers
  // ---------------------------------------------------------------------------
  async isExperienceOwner(experienceId: string, user: UserProfile): Promise<boolean> {
    const perms = await this.getExperiencePermissions(experienceId, user);
    return perms.role === 'owner';
  }

  async hasActiveExperienceMemberAccess(experienceId: string, userId: string): Promise<boolean> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data: mem } = await sb
          .from('experience_members')
          .select('id, invitation_id')
          .eq('experience_id', experienceId)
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
      } catch {
        return false;
      }
    }

    const db = readLocalDb();
    return Boolean(
      (db.experienceMembers || []).some(
        (m) =>
          m.experience_id === experienceId &&
          m.user_id === userId &&
          m.access_status === 'active' &&
          !m.revoked_at
      )
    );
  }

  async getExperiencePermissions(
    experienceId: string,
    user: UserProfile | null
  ): Promise<{
    role: ResourceRole | null;
    canEditContent: boolean;
    canCustomizeTheme: boolean;
  }> {
    if (!user) return { role: null, canEditContent: false, canCustomizeTheme: false };
    if (user.id === 'env-admin' || user.role === 'admin') {
      return { role: 'owner', canEditContent: true, canCustomizeTheme: true };
    }

    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data: exp } = await sb
          .from('experiences')
          .select('id, owner_user_id')
          .eq('id', experienceId)
          .maybeSingle();
        if (!exp) return { role: null, canEditContent: false, canCustomizeTheme: false };
        if (exp.owner_user_id === user.id) {
          return { role: 'owner', canEditContent: true, canCustomizeTheme: true };
        }
        const { data: mem } = await sb
          .from('experience_members')
          .select('resource_role, can_edit_content, can_customize_theme, access_status, revoked_at')
          .eq('experience_id', experienceId)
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
      } catch {
        return { role: null, canEditContent: false, canCustomizeTheme: false };
      }
    }

    const db = readLocalDb();
    const exp = (db.experiences || []).find((e) => e.id === experienceId) as
      | ExperienceRecord
      | undefined;
    if (!exp) return { role: null, canEditContent: false, canCustomizeTheme: false };
    if (exp.owner_user_id === user.id) {
      return { role: 'owner', canEditContent: true, canCustomizeTheme: true };
    }
    const mem = (db.experienceMembers || []).find(
      (m) =>
        m.experience_id === experienceId &&
        m.user_id === user.id &&
        m.access_status === 'active' &&
        !m.revoked_at
    ) as ExperienceMemberRecord | undefined;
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

  async canAccessResource(
    user: UserProfile | null,
    resourceType: ResourceType,
    resourceId: string,
    hasInviteSession = false
  ): Promise<{
    allowed: boolean;
    role: ResourceRole | null;
    canEditContent: boolean;
    canContribute: boolean;
    commentsEnabled: boolean;
    reactionsEnabled: boolean;
    requireViewerApproval: boolean;
    capsuleLocked: boolean;
  }> {
    if (resourceType === 'calendar') {
      if (!user) {
        if (!hasInviteSession) {
          return {
            allowed: false,
            role: null,
            canEditContent: false,
            canContribute: false,
            commentsEnabled: false,
            reactionsEnabled: false,
            requireViewerApproval: false,
            capsuleLocked: false,
          };
        }
        const cal = await repository.getCalendarSettings(resourceId).catch(() => null);
        if (!cal) {
          return {
            allowed: false,
            role: null,
            canEditContent: false,
            canContribute: false,
            commentsEnabled: false,
            reactionsEnabled: false,
            requireViewerApproval: false,
            capsuleLocked: false,
          };
        }
        const contrib = cal.contribution_settings || DEFAULT_CONTRIBUTION_SETTINGS;
        return {
          allowed: true,
          role: 'viewer',
          canEditContent: false,
          canContribute: false,
          commentsEnabled: contrib.commentsEnabled !== false,
          reactionsEnabled: contrib.reactionsEnabled !== false,
          requireViewerApproval: Boolean(contrib.requireViewerApproval),
          capsuleLocked: false,
        };
      }
      const cal = await repository.getCalendarSettings(resourceId).catch(() => null);
      if (!cal) {
        return {
          allowed: false,
          role: null,
          canEditContent: false,
          canContribute: false,
          commentsEnabled: false,
          reactionsEnabled: false,
          requireViewerApproval: false,
          capsuleLocked: false,
        };
      }
      const role = await repository.getCalendarResourceRole(resourceId, user);
      const allowed = Boolean(role) || hasInviteSession || cal.access_mode === 'public';
      const canEdit = role === 'owner' || role === 'editor';
      const contrib = cal.contribution_settings || DEFAULT_CONTRIBUTION_SETTINGS;
      const canContribute =
        canEdit || (allowed && contrib.publishPolicy === 'all_members');
      return {
        allowed,
        role: role || (allowed ? 'viewer' : null),
        canEditContent: canEdit,
        canContribute,
        commentsEnabled: contrib.commentsEnabled !== false,
        reactionsEnabled: contrib.reactionsEnabled !== false,
        requireViewerApproval: Boolean(contrib.requireViewerApproval),
        capsuleLocked: false,
      };
    }

    if (resourceType === 'memory_wall') {
      const detail = await repository.getMemoryWallDetail(resourceId, user, hasInviteSession).catch(() => null);
      if (!detail || detail.requires_access) {
        return {
          allowed: false,
          role: null,
          canEditContent: false,
          canContribute: false,
          commentsEnabled: false,
          reactionsEnabled: false,
          requireViewerApproval: false,
          capsuleLocked: false,
        };
      }
      const contrib = detail.wall.contribution_settings || DEFAULT_CONTRIBUTION_SETTINGS;
      return {
        allowed: true,
        role: detail.resource_role,
        canEditContent: detail.can_edit_content,
        canContribute: detail.can_upload_photos,
        commentsEnabled: contrib.commentsEnabled !== false,
        reactionsEnabled: contrib.reactionsEnabled !== false,
        requireViewerApproval: Boolean(contrib.requireViewerApproval),
        capsuleLocked: false,
      };
    }

    // experience
    const exp = await this.getInternalExperience(resourceId).catch(() => null);
    if (!exp) {
      return {
        allowed: false,
        role: null,
        canEditContent: false,
        canContribute: false,
        commentsEnabled: false,
        reactionsEnabled: false,
        requireViewerApproval: false,
        capsuleLocked: false,
      };
    }
    const perms = await this.getExperiencePermissions(resourceId, user);
    const hasMemberInvite = user
      ? await this.hasActiveExperienceMemberAccess(resourceId, user.id)
      : false;
    const allowed =
      Boolean(perms.role) || hasMemberInvite || hasInviteSession || exp.access_mode === 'public';
    const contrib = exp.contribution_settings || DEFAULT_CONTRIBUTION_SETTINGS;
    const { isLocked } = getCapsuleLockState(exp);
    return {
      allowed,
      role: perms.role || (allowed ? 'viewer' : null),
      canEditContent: perms.canEditContent,
      canContribute: perms.canEditContent || (allowed && contrib.publishPolicy === 'all_members'),
      commentsEnabled: contrib.commentsEnabled !== false,
      reactionsEnabled: contrib.reactionsEnabled !== false,
      requireViewerApproval: Boolean(contrib.requireViewerApproval),
      capsuleLocked: isLocked,
    };
  }

  // ---------------------------------------------------------------------------
  // Experiences (Baby's First Year, Milestones, Wedding, Pregnancy, Time Capsule, Custom)
  // ---------------------------------------------------------------------------
  async getInternalExperience(id: string): Promise<ExperienceRecord> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb.from('experiences').select('*').eq('id', id).maybeSingle();
      if (error || !data) throw new Error('Experience not found.');
      return data as ExperienceRecord;
    }
    const db = readLocalDb();
    const exp = (db.experiences || []).find((e) => e.id === id) as ExperienceRecord | undefined;
    if (!exp) throw new Error('Experience not found.');
    return exp;
  }

  async signMediaItemUrls(
    items: MediaAttachmentItem[] | undefined,
    scope: 'public' | 'admin'
  ): Promise<MediaAttachmentItem[]> {
    if (!Array.isArray(items) || items.length === 0) return [];
    const sb = getSupabaseAdminClient();
    return Promise.all(
      items.map(async (item) => {
        if (!item.storage_path) return item;
        if (sb) {
          const bucket = getStorageBucketName();
          const [{ data }, thumbRes, origRes] = await Promise.all([
            sb.storage.from(bucket).createSignedUrl(item.storage_path, 900),
            item.thumbnail_path
              ? sb.storage.from(bucket).createSignedUrl(item.thumbnail_path, 900)
              : Promise.resolve({ data: null }),
            item.original_path && item.original_path !== item.storage_path
              ? sb.storage.from(bucket).createSignedUrl(item.original_path, 900)
              : Promise.resolve({ data: null }),
          ]);
          const signedPrimary = data?.signedUrl || item.signed_url || null;
          let signedVariants: SignedImageVariantsMap | null = item.variants || null;
          if (item.image_variants && Object.keys(item.image_variants).length > 0) {
            signedVariants = {};
            for (const [tierKey, meta] of Object.entries(item.image_variants)) {
              if (!meta || !meta.fallback_path) continue;
              const [avifRes, webpRes, fbRes] = await Promise.all([
                meta.avif_path ? sb.storage.from(bucket).createSignedUrl(meta.avif_path, 900) : Promise.resolve({ data: null }),
                meta.webp_path ? sb.storage.from(bucket).createSignedUrl(meta.webp_path, 900) : Promise.resolve({ data: null }),
                sb.storage.from(bucket).createSignedUrl(meta.fallback_path, 900),
              ]);
              if (fbRes.data?.signedUrl) {
                signedVariants[tierKey as ImageVariantTier] = {
                  width: meta.width,
                  height: meta.height,
                  avif_url: avifRes.data?.signedUrl || null,
                  webp_url: webpRes.data?.signedUrl || null,
                  fallback_url: fbRes.data.signedUrl,
                };
              }
            }
            if (Object.keys(signedVariants).length === 0) signedVariants = null;
          }
          return {
            ...item,
            signed_url: signedPrimary,
            thumbnail_url:
              item.media_kind === 'image'
                ? thumbRes.data?.signedUrl || signedPrimary || item.thumbnail_url || null
                : item.thumbnail_url || null,
            original_url:
              item.media_kind === 'image'
                ? origRes.data?.signedUrl || signedPrimary || item.original_url || null
                : item.original_url || null,
            variants: signedVariants,
          };
        }

        const primaryUrl = signMediaAssetUrl(item.id, item.storage_path, scope);
        const thumbUrl = item.thumbnail_path
          ? signMediaAssetUrl(item.id, item.thumbnail_path, scope, 900, 'thumb')
          : primaryUrl;
        const origUrl = item.original_path
          ? signMediaAssetUrl(item.id, item.original_path, scope, 900, 'original')
          : primaryUrl;
        let signedVariants: SignedImageVariantsMap | null = item.variants || null;
        if (item.image_variants && Object.keys(item.image_variants).length > 0) {
          signedVariants = {};
          for (const [tierKey, meta] of Object.entries(item.image_variants)) {
            if (!meta || !meta.fallback_path) continue;
            signedVariants[tierKey as ImageVariantTier] = {
              width: meta.width,
              height: meta.height,
              avif_url: meta.avif_path
                ? signMediaAssetUrl(item.id, meta.avif_path, scope, 900, `${tierKey}:avif`)
                : null,
              webp_url: meta.webp_path
                ? signMediaAssetUrl(item.id, meta.webp_path, scope, 900, `${tierKey}:webp`)
                : null,
              fallback_url: signMediaAssetUrl(
                item.id,
                meta.fallback_path,
                scope,
                900,
                `${tierKey}:fallback`
              ),
            };
          }
          if (Object.keys(signedVariants).length === 0) signedVariants = null;
        }
        return {
          ...item,
          signed_url: primaryUrl,
          thumbnail_url: item.media_kind === 'image' ? thumbUrl : item.thumbnail_url || null,
          original_url: item.media_kind === 'image' ? origUrl : item.original_url || null,
          variants: signedVariants,
        };
      })
    );
  }

  async signExperienceEntry(
    entry: ExperienceEntryRecord,
    scope: 'public' | 'admin'
  ): Promise<ExperienceEntryRecord> {
    const signedMedia = await this.signMediaItemUrls(entry.media_items, scope);
    let audioUrl = entry.audio_url || null;
    let videoUrl = entry.video_url || null;
    let photoUrl = entry.photo_url || null;
    let thumbnailUrl = entry.thumbnail_url || null;
    let originalUrl = entry.original_url || null;
    let variants: SignedImageVariantsMap | null = entry.variants || null;
    let imageWidth = entry.image_width ?? null;
    let imageHeight = entry.image_height ?? null;

    for (const m of signedMedia) {
      if (m.media_kind === 'audio' && !audioUrl && m.signed_url) audioUrl = m.signed_url;
      if (m.media_kind === 'video' && !videoUrl && m.signed_url) videoUrl = m.signed_url;
      if (m.media_kind === 'image' && !photoUrl && m.signed_url) {
        photoUrl = m.signed_url;
        thumbnailUrl = m.thumbnail_url || m.signed_url;
        originalUrl = m.original_url || m.signed_url;
        if (m.variants) variants = m.variants;
        if (m.image_width) imageWidth = m.image_width;
        if (m.image_height) imageHeight = m.image_height;
      }
    }

    if (entry.media_asset_id) {
      const asset = await this.getMediaAssetRecordById(entry.media_asset_id);
      if (asset) {
        const assetUrls = await this.getSignedMediaAssetUrls(asset, scope);
        if (asset.media_kind === 'audio') audioUrl = assetUrls.signed_url;
        if (asset.media_kind === 'video') videoUrl = assetUrls.signed_url;
        if (asset.media_kind === 'image') {
          photoUrl = assetUrls.signed_url;
          thumbnailUrl = assetUrls.thumbnail_url || assetUrls.signed_url;
          originalUrl = assetUrls.original_url || assetUrls.signed_url;
          variants = assetUrls.variants;
          imageWidth = asset.image_width ?? imageWidth;
          imageHeight = asset.image_height ?? imageHeight;
        }
      }
    }

    return {
      ...entry,
      photo_url: photoUrl,
      thumbnail_url: thumbnailUrl,
      original_url: originalUrl,
      variants,
      image_width: imageWidth,
      image_height: imageHeight,
      audio_url: audioUrl,
      video_url: videoUrl,
      media_items: signedMedia,
    };
  }

  async createExperience(
    input: {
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
    },
    owner: UserProfile
  ): Promise<ExperienceDetailResponse> {
    const ownerUuid = owner.id !== 'env-admin' ? owner.id : null;
    if (!ownerUuid) {
      throw new Error('Sign in with a registered user account to create a memory experience.');
    }

    const template = findSystemTemplateById(input.template_id);
    const themeId = getThemePreset(input.theme_id || template?.theme_id || 'baby-wonderland').id;
    const designConfig = {
      ...(template?.design_config || {}),
      ...(input.design_config || {}),
    };
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const isCapsule = input.experience_type === 'time_capsule';
    const capsuleStatus: TimeCapsuleStatus = isCapsule ? 'draft' : 'opened';

    const expRecord: ExperienceRecord = {
      id,
      owner_user_id: ownerUuid,
      owner_name: owner.full_name?.trim() || owner.email,
      experience_type: input.experience_type,
      title: input.title.trim(),
      subtitle: (input.subtitle || '').trim(),
      description: (input.description || '').trim(),
      event_date: input.event_date || null,
      timezone: input.timezone || 'UTC',
      theme_id: themeId,
      design_config: designConfig,
      cover_url: template?.preview_image || null,
      access_mode: input.access_mode || 'invite',
      contribution_settings: { ...DEFAULT_CONTRIBUTION_SETTINGS },
      capsule_status: capsuleStatus,
      capsule_open_at: input.capsule_open_at || null,
      capsule_opened_at: null,
      capsule_opened_by: null,
      is_capsule_locked: false,
      is_archived: false,
      created_at: now,
      updated_at: now,
    };

    const seededChapters: ExperienceChapterRecord[] =
      input.experience_type === 'baby_first_year'
        ? BABY_CHAPTER_TITLES.map((title, idx) => ({
            id: crypto.randomUUID(),
            experience_id: id,
            chapter_index: idx + 1,
            title,
            subtitle: `Month ${idx + 1} Keepsake Chapter`,
            description: '',
            milestone_date: null,
            measurements: { weight: '', height: '', firsts: '', favorite_moment: '' },
            is_visible: true,
            created_at: now,
            updated_at: now,
          }))
        : input.experience_type === 'pregnancy'
          ? [
              'First Trimester — The Secret Begins',
              'Second Trimester — Little Kicks & Echoes',
              'Third Trimester — Preparing the Nursery',
              'Arrival Day — Meeting You at Last',
            ].map((title, idx) => ({
              id: crypto.randomUUID(),
              experience_id: id,
              chapter_index: idx + 1,
              title,
              subtitle: `Chapter ${idx + 1}`,
              description: '',
              milestone_date: null,
              measurements: {},
              is_visible: true,
              created_at: now,
              updated_at: now,
            }))
          : input.experience_type === 'wedding'
            ? [
                'Getting Ready',
                'The Ceremony & Vows',
                'Portraits & Golden Hour',
                'Dinner, Toasts & First Dance',
              ].map((title, idx) => ({
                id: crypto.randomUUID(),
                experience_id: id,
                chapter_index: idx + 1,
                title,
                subtitle: `Chapter ${idx + 1}`,
                description: '',
                milestone_date: input.event_date || null,
                measurements: {},
                is_visible: true,
                created_at: now,
                updated_at: now,
              }))
            : [];

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { error } = await sb.from('experiences').insert({
        id: expRecord.id,
        owner_user_id: ownerUuid,
        experience_type: expRecord.experience_type,
        title: expRecord.title,
        subtitle: expRecord.subtitle,
        description: expRecord.description,
        event_date: expRecord.event_date,
        timezone: expRecord.timezone,
        theme_id: expRecord.theme_id,
        design_config: expRecord.design_config,
        access_mode: expRecord.access_mode,
        contribution_settings: expRecord.contribution_settings,
        capsule_status: expRecord.capsule_status,
        capsule_open_at: expRecord.capsule_open_at,
        is_archived: false,
      });
      if (error) throw new Error(error.message);
      if (seededChapters.length > 0) {
        await sb.from('experience_chapters').insert(
          seededChapters.map((c) => ({
            id: c.id,
            experience_id: c.experience_id,
            chapter_index: c.chapter_index,
            title: c.title,
            subtitle: c.subtitle,
            description: c.description,
            milestone_date: c.milestone_date,
            measurements: c.measurements,
            is_visible: true,
          }))
        );
      }
      await repository.logActivity(null, ownerUuid, 'experience_created', {
        experienceId: expRecord.id,
        experienceType: expRecord.experience_type,
        title: expRecord.title,
      });
      return this.getExperienceDetail(expRecord.id, owner, false);
    }

    const db = readLocalDb();
    db.experiences = [expRecord as unknown as Record<string, unknown>, ...(db.experiences || [])];
    if (seededChapters.length > 0) {
      db.experienceChapters = [
        ...(seededChapters as unknown as Array<Record<string, unknown>>),
        ...(db.experienceChapters || []),
      ];
    }
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: ownerUuid,
        calendar_id: null,
        memory_wall_id: null,
        action: 'experience_created',
        details: {
          experienceId: expRecord.id,
          experienceType: expRecord.experience_type,
          title: expRecord.title,
        },
        created_at: now,
      },
      ...(db.activityLogs || []),
    ].slice(0, 150);
    writeLocalDb(db);
    return this.getExperienceDetail(expRecord.id, owner, false);
  }

  async listUserExperiences(user: UserProfile): Promise<{
    owned: ExperienceSummary[];
    shared: ExperienceSummary[];
  }> {
    const isPlatformAdmin = user.role === 'admin' || user.id === 'env-admin';
    const sb = getSupabaseAdminClient();

    if (sb) {
      try {
        const { data: myMems } =
          user.id === 'env-admin'
            ? { data: [] as ExperienceMemberRecord[] }
            : await sb
                .from('experience_members')
                .select('*')
                .eq('user_id', user.id)
                .eq('access_status', 'active')
                .is('revoked_at', null);

        const memByExp = new Map(
          ((myMems || []) as ExperienceMemberRecord[]).map((m) => [m.experience_id, m])
        );
        const memberExpIds = Array.from(memByExp.keys());

        let exps: ExperienceRecord[] = [];
        if (isPlatformAdmin) {
          const { data, error } = await sb
            .from('experiences')
            .select('*')
            .order('updated_at', { ascending: false });
          if (error) {
            if (isMissingTableOrCol(error)) return { owned: [], shared: [] };
            throw new Error(error.message);
          }
          exps = (data || []) as ExperienceRecord[];
        } else {
          const [ownedRes, memberExpsRes] = await Promise.all([
            isUuidString(user.id)
              ? sb.from('experiences').select('*').eq('owner_user_id', user.id)
              : Promise.resolve({ data: [] as ExperienceRecord[], error: null }),
            memberExpIds.length > 0
              ? sb.from('experiences').select('*').in('id', memberExpIds)
              : Promise.resolve({ data: [] as ExperienceRecord[], error: null }),
          ]);
          const firstErr = ownedRes.error || memberExpsRes.error;
          if (firstErr) {
            if (isMissingTableOrCol(firstErr)) return { owned: [], shared: [] };
            throw new Error(firstErr.message);
          }
          const dedup = new Map<string, ExperienceRecord>();
          for (const e of [
            ...((ownedRes.data || []) as ExperienceRecord[]),
            ...((memberExpsRes.data || []) as ExperienceRecord[]),
          ]) {
            dedup.set(e.id, e);
          }
          exps = Array.from(dedup.values()).sort((a, b) =>
            String(b.updated_at || '').localeCompare(String(a.updated_at || ''))
          );
        }

        if (exps.length === 0) {
          return { owned: [], shared: [] };
        }

        const expIds = exps.map((e) => e.id);
        const ownerIds = Array.from(
          new Set(exps.map((e) => e.owner_user_id || '').filter((id) => Boolean(id) && isUuidString(id)))
        );

        const [{ data: allMems }, { data: allEntries }, { data: allChapters }, { data: profiles }] =
          await Promise.all([
            sb
              .from('experience_members')
              .select('experience_id')
              .in('experience_id', expIds)
              .eq('access_status', 'active')
              .is('revoked_at', null),
            sb.from('experience_entries').select('id, experience_id').in('experience_id', expIds),
            sb.from('experience_chapters').select('id, experience_id').in('experience_id', expIds),
            ownerIds.length > 0
              ? sb.from('profiles').select('id, full_name, email').in('id', ownerIds)
              : Promise.resolve({ data: [] as Array<{ id: string; full_name?: string; email?: string }> }),
          ]);

        const memberCount = new Map<string, number>();
        for (const m of (allMems || []) as Array<{ experience_id: string }>) {
          memberCount.set(m.experience_id, (memberCount.get(m.experience_id) || 0) + 1);
        }
        const entryCount = new Map<string, number>();
        for (const e of (allEntries || []) as Array<{ experience_id: string }>) {
          entryCount.set(e.experience_id, (entryCount.get(e.experience_id) || 0) + 1);
        }
        const chapCount = new Map<string, number>();
        for (const c of (allChapters || []) as Array<{ experience_id: string }>) {
          chapCount.set(c.experience_id, (chapCount.get(c.experience_id) || 0) + 1);
        }
        const nameMap = new Map(
          ((profiles || []) as Array<{ id: string; full_name?: string; email?: string }>).map(
            (p) => [p.id, p.full_name?.trim() || p.email || 'Member']
          )
        );

        const owned: ExperienceSummary[] = [];
        const shared: ExperienceSummary[] = [];

        for (const exp of exps) {
          const mem = memByExp.get(exp.id);
          const isDirectOwner = exp.owner_user_id === user.id || (isPlatformAdmin && !exp.owner_user_id);
          const isMemberOwner = Boolean(mem && mem.resource_role === 'owner');
          if (!isPlatformAdmin && !isDirectOwner && !mem) continue;
          const isOwner = isDirectOwner || isMemberOwner;
          const resourceRole: ResourceRole = isOwner
            ? 'owner'
            : mem?.resource_role === 'editor' || isPlatformAdmin
            ? 'editor'
            : 'viewer';
          const { effectiveStatus, isLocked } = getCapsuleLockState(exp);
          const summary: ExperienceSummary = {
            id: exp.id,
            owner_user_id: exp.owner_user_id,
            owner_name: exp.owner_user_id ? nameMap.get(exp.owner_user_id) || 'Owner' : 'Platform',
            experience_type: exp.experience_type,
            title: exp.title,
            subtitle: exp.subtitle || '',
            description: exp.description || '',
            event_date: exp.event_date || null,
            timezone: exp.timezone || 'UTC',
            theme_id: getThemePreset(exp.theme_id).id,
            cover_url: exp.cover_url || null,
            access_mode: exp.access_mode || 'invite',
            capsule_status: effectiveStatus,
            capsule_open_at: exp.capsule_open_at || null,
            is_capsule_locked: isLocked,
            entries_count: entryCount.get(exp.id) || 0,
            chapters_count: chapCount.get(exp.id) || 0,
            shared_members_count: memberCount.get(exp.id) || 0,
            is_owner: isOwner,
            resource_role: resourceRole,
            can_edit_content: isOwner || resourceRole === 'editor' || isPlatformAdmin,
            can_customize_theme:
              isOwner || isPlatformAdmin || Boolean(resourceRole === 'editor' && mem?.can_customize_theme),
            is_archived: Boolean(exp.is_archived),
            created_at: exp.created_at,
            updated_at: exp.updated_at,
          };
          if (isOwner) owned.push(summary);
          else shared.push(summary);
        }
        return { owned, shared };
      } catch (err) {
        if (isMissingTableOrCol(err as { message?: string; code?: string })) {
          return { owned: [], shared: [] };
        }
        throw err;
      }
    }

    const db = readLocalDb();
    const userMap = new Map((db.users || []).map((u) => [u.id, u.full_name?.trim() || u.email]));
    const owned: ExperienceSummary[] = [];
    const shared: ExperienceSummary[] = [];
    for (const raw of [...((db.experiences || []) as unknown as ExperienceRecord[])].sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at)
    )) {
      const mem = (db.experienceMembers || []).find(
        (m) =>
          m.experience_id === raw.id &&
          m.user_id === user.id &&
          m.access_status === 'active' &&
          !m.revoked_at
      ) as ExperienceMemberRecord | undefined;
      const isDirectOwner = raw.owner_user_id === user.id || (isPlatformAdmin && !raw.owner_user_id);
      const isMemberOwner = Boolean(mem && mem.resource_role === 'owner');
      if (!isPlatformAdmin && !isDirectOwner && !mem) continue;
      const isOwner = isDirectOwner || isMemberOwner;
      const resourceRole: ResourceRole = isOwner
        ? 'owner'
        : mem?.resource_role === 'editor' || isPlatformAdmin
        ? 'editor'
        : 'viewer';
      const { effectiveStatus, isLocked } = getCapsuleLockState(raw);
      const summary: ExperienceSummary = {
        id: raw.id,
        owner_user_id: raw.owner_user_id,
        owner_name: raw.owner_user_id ? userMap.get(raw.owner_user_id) || 'Owner' : 'Platform',
        experience_type: raw.experience_type,
        title: raw.title,
        subtitle: raw.subtitle || '',
        description: raw.description || '',
        event_date: raw.event_date || null,
        timezone: raw.timezone || 'UTC',
        theme_id: getThemePreset(raw.theme_id).id,
        cover_url: raw.cover_url || null,
        access_mode: raw.access_mode || 'invite',
        capsule_status: effectiveStatus,
        capsule_open_at: raw.capsule_open_at || null,
        is_capsule_locked: isLocked,
        entries_count: ((db.experienceEntries || []) as unknown as ExperienceEntryRecord[]).filter(
          (e) => e.experience_id === raw.id
        ).length,
        chapters_count: ((db.experienceChapters || []) as unknown as ExperienceChapterRecord[]).filter(
          (c) => c.experience_id === raw.id
        ).length,
        shared_members_count: (db.experienceMembers || []).filter(
          (m) => m.experience_id === raw.id && m.access_status === 'active' && !m.revoked_at
        ).length,
        is_owner: isOwner,
        resource_role: resourceRole,
        can_edit_content: isOwner || resourceRole === 'editor' || isPlatformAdmin,
        can_customize_theme:
          isOwner || isPlatformAdmin || Boolean(resourceRole === 'editor' && mem?.can_customize_theme),
        is_archived: Boolean(raw.is_archived),
        created_at: raw.created_at,
        updated_at: raw.updated_at,
      };
      if (isOwner) owned.push(summary);
      else shared.push(summary);
    }
    return { owned, shared };
  }

  async getExperienceDetail(
    id: string,
    viewerUser: UserProfile | null,
    hasInviteSession: boolean
  ): Promise<ExperienceDetailResponse> {
    const exp = await this.getInternalExperience(id);
    const perms = await this.getExperiencePermissions(id, viewerUser);
    const hasMemberInvite = viewerUser
      ? await this.hasActiveExperienceMemberAccess(id, viewerUser.id)
      : false;
    const isPublic = exp.access_mode === 'public';
    const hasAccess = isPublic || Boolean(perms.role) || hasMemberInvite || hasInviteSession;
    if (!hasAccess) {
      throw new Error('FORBIDDEN: Private access required for this experience.');
    }

    const { effectiveStatus, isLocked } = getCapsuleLockState(exp);
    const isPreOpenBlocked =
      exp.experience_type === 'time_capsule' &&
      (isLocked || effectiveStatus === 'available');

    const safeExp: ExperienceRecord = {
      ...exp,
      capsule_status: effectiveStatus,
      is_capsule_locked: isLocked,
      contribution_settings: exp.contribution_settings || DEFAULT_CONTRIBUTION_SETTINGS,
    };

    if (isPreOpenBlocked) {
      const members = perms.role === 'owner' ? await this.listExperienceMembers(id) : [];
      return {
        experience: safeExp,
        chapters: [],
        entries: [],
        members,
        auditLogs: [],
        resource_role: perms.role || 'viewer',
        can_edit_content: false,
        can_customize_theme: perms.canCustomizeTheme,
        is_capsule_locked: isLocked,
      };
    }

    const sb = getSupabaseAdminClient();
    let chapters: ExperienceChapterRecord[] = [];
    let rawEntries: ExperienceEntryRecord[] = [];
    let auditLogs: ActivityLogRecord[] = [];

    if (sb) {
      const [{ data: chaps }, { data: ents }, { data: logs }] = await Promise.all([
        sb
          .from('experience_chapters')
          .select('*')
          .eq('experience_id', id)
          .order('chapter_index', { ascending: true }),
        sb
          .from('experience_entries')
          .select('*')
          .eq('experience_id', id)
          .order('sort_order', { ascending: true })
          .order('entry_date', { ascending: false }),
        sb
          .from('activity_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(40),
      ]);
      chapters = (chaps || []) as ExperienceChapterRecord[];
      rawEntries = (ents || []) as ExperienceEntryRecord[];
      auditLogs = ((logs || []) as ActivityLogRecord[]).filter(
        (l) => (l.details as { experienceId?: string })?.experienceId === id
      );
    } else {
      const db = readLocalDb();
      chapters = ((db.experienceChapters || []) as unknown as ExperienceChapterRecord[])
        .filter((c) => c.experience_id === id)
        .sort((a, b) => a.chapter_index - b.chapter_index);
      rawEntries = ((db.experienceEntries || []) as unknown as ExperienceEntryRecord[])
        .filter((e) => e.experience_id === id)
        .sort((a, b) => a.sort_order - b.sort_order || b.entry_date.localeCompare(a.entry_date));
      auditLogs = (db.activityLogs || []).filter(
        (l) => (l.details as { experienceId?: string })?.experienceId === id
      );
    }

    const visibleEntries = rawEntries.filter((e) => {
      if (perms.canEditContent) return true;
      if (viewerUser && e.author_user_id === viewerUser.id) return e.approval_status !== 'rejected';
      return (e.approval_status || 'approved') === 'approved';
    });

    const scope: 'admin' | 'public' = perms.canEditContent ? 'admin' : 'public';
    const entries = await Promise.all(visibleEntries.map((e) => this.signExperienceEntry(e, scope)));
    const members = perms.role === 'owner' ? await this.listExperienceMembers(id) : [];

    return {
      experience: safeExp,
      chapters,
      entries,
      members,
      auditLogs,
      resource_role: perms.role || 'viewer',
      can_edit_content: perms.canEditContent,
      can_customize_theme: perms.canCustomizeTheme,
      is_capsule_locked: false,
    };
  }

  async validateOwnedMediaAttachments(
    resourceType: ResourceType,
    resourceId: string,
    mediaAssetId?: string | null,
    mediaItems?: MediaAttachmentItem[] | null
  ): Promise<void> {
    if (mediaAssetId) {
      const asset = await this.getMediaAssetRecordById(mediaAssetId);
      if (!asset || asset.resource_type !== resourceType || asset.resource_id !== resourceId) {
        throw new Error('FORBIDDEN: Attached media asset does not belong to this resource.');
      }
    }
    if (Array.isArray(mediaItems)) {
      const expectedPrefix = `assets/${resourceType}/${resourceId}/`;
      for (const item of mediaItems) {
        if (!item || typeof item !== 'object') continue;
        if (item.storage_path) {
          const sp = String(item.storage_path);
          if (sp.includes('..') || sp.startsWith('/')) {
            throw new Error('FORBIDDEN: Invalid media attachment storage path.');
          }
          const validCalendarPath =
            resourceType === 'calendar' &&
            (sp.startsWith(expectedPrefix) || sp.startsWith(`days/${resourceId}/`));
          const validWallPath =
            resourceType === 'memory_wall' &&
            (sp.startsWith(expectedPrefix) ||
              (sp.startsWith('memory-walls/') && sp.includes(`/${resourceId}/`)));
          const validExpPath =
            resourceType === 'experience' && sp.startsWith(expectedPrefix);
          if (!validCalendarPath && !validWallPath && !validExpPath) {
            throw new Error('FORBIDDEN: Media attachment path does not belong to this resource.');
          }
        }
        if (item.id && isUuidString(String(item.id))) {
          const asset = await this.getMediaAssetRecordById(String(item.id));
          if (asset && (asset.resource_type !== resourceType || asset.resource_id !== resourceId)) {
            throw new Error('FORBIDDEN: Attached media asset belongs to another resource.');
          }
        }
      }
    }
  }

  private assertExperienceMutableForCapsule(exp: ExperienceRecord): void {
    if (exp.experience_type !== 'time_capsule') return;
    const { isLocked } = getCapsuleLockState(exp);
    if (isLocked || (exp.capsule_status !== 'draft' && exp.capsule_status !== 'opened')) {
      throw new Error(
        'FORBIDDEN: This Time Capsule is sealed and cannot be altered until it is ceremonially opened.'
      );
    }
  }

  async updateExperience(
    id: string,
    updates: Partial<ExperienceRecord>,
    actor: UserProfile
  ): Promise<ExperienceDetailResponse> {
    const existing = await this.getInternalExperience(id);
    this.assertExperienceMutableForCapsule(existing);

    const perms = await this.getExperiencePermissions(id, actor);
    const isOwner = perms.role === 'owner';
    if (
      !isOwner &&
      (updates.access_mode !== undefined ||
        updates.contribution_settings !== undefined ||
        updates.capsule_open_at !== undefined ||
        updates.is_archived !== undefined)
    ) {
      throw new Error(
        'FORBIDDEN: Only the experience owner can update privacy, contribution, capsule schedule, or archive settings.'
      );
    }
    if (!perms.canCustomizeTheme && (updates.theme_id !== undefined || updates.design_config !== undefined)) {
      throw new Error('FORBIDDEN: You do not have permission to customize this experience theme.');
    }

    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    const patch: Record<string, unknown> = { updated_at: now };
    if (updates.title !== undefined) patch.title = updates.title.trim();
    if (updates.subtitle !== undefined) patch.subtitle = updates.subtitle.trim();
    if (updates.description !== undefined) patch.description = updates.description.trim();
    if (updates.event_date !== undefined) patch.event_date = updates.event_date;
    if (updates.timezone !== undefined) patch.timezone = updates.timezone;
    if (updates.theme_id !== undefined) patch.theme_id = getThemePreset(updates.theme_id).id;
    if (updates.design_config !== undefined) {
      patch.design_config = { ...existing.design_config, ...updates.design_config };
    }
    if (updates.access_mode !== undefined) patch.access_mode = updates.access_mode;
    if (updates.contribution_settings !== undefined) {
      patch.contribution_settings = updates.contribution_settings;
    }
    if (updates.capsule_open_at !== undefined) patch.capsule_open_at = updates.capsule_open_at;
    if (updates.is_archived !== undefined) patch.is_archived = Boolean(updates.is_archived);

    if (sb) {
      const { error } = await sb.from('experiences').update(patch).eq('id', id);
      if (error) throw new Error(error.message);
      await repository.logActivity(null, actor.id !== 'env-admin' ? actor.id : null, 'experience_updated', {
        experienceId: id,
      });
      return this.getExperienceDetail(id, actor, false);
    }

    const db = readLocalDb();
    const target = (db.experiences || []).find((e) => e.id === id) as ExperienceRecord | undefined;
    if (!target) throw new Error('Experience not found.');
    Object.assign(target, patch);
    writeLocalDb(db);
    return this.getExperienceDetail(id, actor, false);
  }

  async deleteExperience(id: string): Promise<void> {
    const exp = await this.getInternalExperience(id).catch(() => null);
    const pathsToDelete: string[] = [];

    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const [{ data: assets }, { data: guestPhotos }, { data: shareSettings }] = await Promise.all([
          sb
            .from('media_assets')
            .select('storage_path, thumbnail_path, original_path, image_variants')
            .eq('resource_type', 'experience')
            .eq('resource_id', id),
          sb
            .from('wedding_guest_photos')
            .select('storage_path, thumbnail_path, original_path, image_variants')
            .eq('experience_id', id),
          sb
            .from('wedding_guest_share_settings')
            .select('cover_storage_path')
            .eq('experience_id', id),
        ]);

        for (const a of (assets || []) as Array<{
          storage_path?: string | null;
          thumbnail_path?: string | null;
          original_path?: string | null;
          image_variants?: StoredImageVariantsMap | null;
        }>) {
          if (a.storage_path) pathsToDelete.push(a.storage_path);
          if (a.thumbnail_path) pathsToDelete.push(a.thumbnail_path);
          if (a.original_path) pathsToDelete.push(a.original_path);
          pathsToDelete.push(...extractVariantPaths(a.image_variants || undefined));
        }

        for (const p of (guestPhotos || []) as Array<{
          storage_path?: string | null;
          thumbnail_path?: string | null;
          original_path?: string | null;
          image_variants?: StoredImageVariantsMap | null;
        }>) {
          if (p.storage_path) pathsToDelete.push(p.storage_path);
          if (p.thumbnail_path) pathsToDelete.push(p.thumbnail_path);
          if (p.original_path) pathsToDelete.push(p.original_path);
          pathsToDelete.push(...extractVariantPaths(p.image_variants || undefined));
        }

        for (const s of (shareSettings || []) as Array<{ cover_storage_path?: string | null }>) {
          if (s.cover_storage_path) pathsToDelete.push(s.cover_storage_path);
        }
      } catch {
        // continue with tracked ledger keys fallback below
      }

      const [trackedExp, trackedWedding] = await Promise.all([
        getTrackedActiveKeysForResource('experience', id).catch(() => []),
        getTrackedActiveKeysForResource('wedding_guest_share', id).catch(() => []),
      ]);
      pathsToDelete.push(...trackedExp, ...trackedWedding);

      await sb
        .from('media_assets')
        .delete()
        .eq('resource_type', 'experience')
        .eq('resource_id', id);

      const { error } = await sb.from('experiences').delete().eq('id', id);
      if (error) throw new Error(error.message);

      if (pathsToDelete.length > 0) {
        await removeStoragePathsWithQuotaAccount({
          paths: pathsToDelete,
          ownerUserIdHint: exp?.owner_user_id || null,
        });
      }
      return;
    }

    const db = readLocalDb();
    for (const a of (db.mediaAssets || []) as Array<{
      resource_type?: string;
      resource_id?: string;
      storage_path?: string | null;
      thumbnail_path?: string | null;
      original_path?: string | null;
      image_variants?: StoredImageVariantsMap | null;
    }>) {
      if (a.resource_type === 'experience' && a.resource_id === id) {
        if (a.storage_path) pathsToDelete.push(a.storage_path);
        if (a.thumbnail_path) pathsToDelete.push(a.thumbnail_path);
        if (a.original_path) pathsToDelete.push(a.original_path);
        pathsToDelete.push(...extractVariantPaths(a.image_variants || undefined));
      }
    }
    for (const p of (db.weddingGuestPhotos || []) as Array<{
      experience_id?: string;
      storage_path?: string | null;
      thumbnail_path?: string | null;
      original_path?: string | null;
      image_variants?: StoredImageVariantsMap | null;
    }>) {
      if (p.experience_id === id) {
        if (p.storage_path) pathsToDelete.push(p.storage_path);
        if (p.thumbnail_path) pathsToDelete.push(p.thumbnail_path);
        if (p.original_path) pathsToDelete.push(p.original_path);
        pathsToDelete.push(...extractVariantPaths(p.image_variants || undefined));
      }
    }
    for (const s of (db.weddingShareSettings || []) as Array<{
      experience_id?: string;
      cover_storage_path?: string | null;
    }>) {
      if (s.experience_id === id && s.cover_storage_path) {
        pathsToDelete.push(s.cover_storage_path);
      }
    }
    const [trackedExp, trackedWedding] = await Promise.all([
      getTrackedActiveKeysForResource('experience', id).catch(() => []),
      getTrackedActiveKeysForResource('wedding_guest_share', id).catch(() => []),
    ]);
    pathsToDelete.push(...trackedExp, ...trackedWedding);

    db.experiences = (db.experiences || []).filter((e) => e.id !== id);
    db.experienceChapters = (db.experienceChapters || []).filter((c) => c.experience_id !== id);
    db.experienceEntries = (db.experienceEntries || []).filter((e) => e.experience_id !== id);
    db.experienceMembers = (db.experienceMembers || []).filter((m) => m.experience_id !== id);
    db.familyInvitations = (db.familyInvitations || []).filter((i) => i.experience_id !== id);
    db.mediaAssets = (db.mediaAssets || []).filter(
      (a) => !(a.resource_type === 'experience' && a.resource_id === id)
    );
    db.weddingGuestContributions = (db.weddingGuestContributions || []).filter(
      (c) => c.experience_id !== id
    );
    db.weddingGuestPhotos = (db.weddingGuestPhotos || []).filter((p) => p.experience_id !== id);
    db.weddingShareSettings = (db.weddingShareSettings || []).filter(
      (s) => s.experience_id !== id
    );
    writeLocalDb(db);

    if (pathsToDelete.length > 0) {
      await removeStoragePathsWithQuotaAccount({
        paths: pathsToDelete,
        ownerUserIdHint: exp?.owner_user_id || null,
      });
    }
  }

  async duplicateExperience(
    experienceId: string,
    newTitle: string,
    owner: UserProfile
  ): Promise<ExperienceDetailResponse> {
    const ownerUuid = owner.id !== 'env-admin' ? owner.id : null;
    if (!ownerUuid) {
      throw new Error('Sign in with a registered user account to duplicate an experience.');
    }
    const source = await this.getInternalExperience(experienceId);
    this.assertExperienceMutableForCapsule(source);

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const isCapsule = source.experience_type === 'time_capsule';
    const duplicatedTitle = newTitle.trim() || `${source.title} (Copy)`;

    const sb = getSupabaseAdminClient();
    let sourceChapters: ExperienceChapterRecord[] = [];
    if (sb) {
      const { data: chaps } = await sb
        .from('experience_chapters')
        .select('*')
        .eq('experience_id', experienceId)
        .order('chapter_index', { ascending: true });
      sourceChapters = (chaps || []) as ExperienceChapterRecord[];

      const { error } = await sb.from('experiences').insert({
        id,
        owner_user_id: ownerUuid,
        experience_type: source.experience_type,
        title: duplicatedTitle,
        subtitle: source.subtitle || '',
        description: source.description || '',
        event_date: source.event_date || null,
        timezone: source.timezone || 'UTC',
        theme_id: getThemePreset(source.theme_id).id,
        design_config: source.design_config || {},
        access_mode: 'invite',
        contribution_settings: source.contribution_settings || { ...DEFAULT_CONTRIBUTION_SETTINGS },
        capsule_status: isCapsule ? 'draft' : 'opened',
        capsule_open_at: isCapsule ? source.capsule_open_at || null : null,
        is_archived: false,
      });
      if (error) throw new Error(error.message);

      if (sourceChapters.length > 0) {
        await sb.from('experience_chapters').insert(
          sourceChapters.map((c) => ({
            id: crypto.randomUUID(),
            experience_id: id,
            chapter_index: c.chapter_index,
            title: c.title,
            subtitle: c.subtitle,
            description: c.description,
            milestone_date: c.milestone_date,
            measurements: c.measurements || {},
            is_visible: c.is_visible !== false,
          }))
        );
      }
      await repository.logActivity(null, ownerUuid, 'experience_duplicated', {
        experienceId: id,
        sourceExperienceId: experienceId,
        title: duplicatedTitle,
      });
      return this.getExperienceDetail(id, owner, false);
    }

    const db = readLocalDb();
    sourceChapters = ((db.experienceChapters || []) as unknown as ExperienceChapterRecord[])
      .filter((c) => c.experience_id === experienceId)
      .sort((a, b) => a.chapter_index - b.chapter_index);

    const clonedExp: ExperienceRecord = {
      id,
      owner_user_id: ownerUuid,
      owner_name: owner.full_name?.trim() || owner.email,
      experience_type: source.experience_type,
      title: duplicatedTitle,
      subtitle: source.subtitle || '',
      description: source.description || '',
      event_date: source.event_date || null,
      timezone: source.timezone || 'UTC',
      theme_id: getThemePreset(source.theme_id).id,
      design_config: { ...(source.design_config || {}) },
      cover_url: source.cover_url || null,
      access_mode: 'invite',
      contribution_settings: { ...(source.contribution_settings || DEFAULT_CONTRIBUTION_SETTINGS) },
      capsule_status: isCapsule ? 'draft' : 'opened',
      capsule_open_at: isCapsule ? source.capsule_open_at || null : null,
      capsule_opened_at: null,
      capsule_opened_by: null,
      is_capsule_locked: false,
      is_archived: false,
      created_at: now,
      updated_at: now,
    };
    const clonedChapters: ExperienceChapterRecord[] = sourceChapters.map((c) => ({
      ...c,
      id: crypto.randomUUID(),
      experience_id: id,
      measurements: { ...(c.measurements || {}) },
      created_at: now,
      updated_at: now,
    }));

    db.experiences = [clonedExp as unknown as Record<string, unknown>, ...(db.experiences || [])];
    if (clonedChapters.length > 0) {
      db.experienceChapters = [
        ...(clonedChapters as unknown as Array<Record<string, unknown>>),
        ...(db.experienceChapters || []),
      ];
    }
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: ownerUuid,
        calendar_id: null,
        memory_wall_id: null,
        action: 'experience_duplicated',
        details: { experienceId: id, sourceExperienceId: experienceId, title: duplicatedTitle },
        created_at: now,
      },
      ...(db.activityLogs || []),
    ].slice(0, 150);
    writeLocalDb(db);
    return this.getExperienceDetail(id, owner, false);
  }

  async updateExperienceChapter(
    experienceId: string,
    chapterId: string,
    updates: {
      title?: string;
      subtitle?: string;
      description?: string;
      milestone_date?: string | null;
      measurements?: BabyMeasurement;
      is_visible?: boolean;
    }
  ): Promise<ExperienceChapterRecord> {
    const exp = await this.getInternalExperience(experienceId);
    this.assertExperienceMutableForCapsule(exp);
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: existing } = await sb
        .from('experience_chapters')
        .select('*')
        .eq('id', chapterId)
        .eq('experience_id', experienceId)
        .maybeSingle();
      if (!existing) throw new Error('Chapter not found.');
      const patch = {
        ...(updates.title !== undefined ? { title: updates.title } : {}),
        ...(updates.subtitle !== undefined ? { subtitle: updates.subtitle } : {}),
        ...(updates.description !== undefined ? { description: updates.description } : {}),
        ...(updates.milestone_date !== undefined ? { milestone_date: updates.milestone_date } : {}),
        ...(updates.measurements !== undefined
          ? { measurements: { ...(existing.measurements || {}), ...updates.measurements } }
          : {}),
        ...(updates.is_visible !== undefined ? { is_visible: updates.is_visible } : {}),
        updated_at: now,
      };
      const { data, error } = await sb
        .from('experience_chapters')
        .update(patch)
        .eq('id', chapterId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to update chapter');
      return data as ExperienceChapterRecord;
    }

    const db = readLocalDb();
    const chap = ((db.experienceChapters || []) as unknown as ExperienceChapterRecord[]).find(
      (c) => c.id === chapterId && c.experience_id === experienceId
    );
    if (!chap) throw new Error('Chapter not found.');
    if (updates.title !== undefined) chap.title = updates.title;
    if (updates.subtitle !== undefined) chap.subtitle = updates.subtitle;
    if (updates.description !== undefined) chap.description = updates.description;
    if (updates.milestone_date !== undefined) chap.milestone_date = updates.milestone_date;
    if (updates.measurements !== undefined) {
      chap.measurements = { ...(chap.measurements || {}), ...updates.measurements };
    }
    if (updates.is_visible !== undefined) chap.is_visible = updates.is_visible;
    chap.updated_at = now;
    writeLocalDb(db);
    return chap;
  }

  async reorderExperienceChapters(
    experienceId: string,
    chapterIds: string[]
  ): Promise<ExperienceChapterRecord[]> {
    const exp = await this.getInternalExperience(experienceId);
    this.assertExperienceMutableForCapsule(exp);
    const sb = getSupabaseAdminClient();
    if (sb) {
      for (let i = 0; i < chapterIds.length; i++) {
        await sb
          .from('experience_chapters')
          .update({ chapter_index: i + 1 })
          .eq('experience_id', experienceId)
          .eq('id', chapterIds[i]);
      }
      const { data } = await sb
        .from('experience_chapters')
        .select('*')
        .eq('experience_id', experienceId)
        .order('chapter_index', { ascending: true });
      return (data || []) as ExperienceChapterRecord[];
    }

    const db = readLocalDb();
    const chapters = (db.experienceChapters || []) as unknown as ExperienceChapterRecord[];
    chapterIds.forEach((cid, idx) => {
      const target = chapters.find((c) => c.experience_id === experienceId && c.id === cid);
      if (target) target.chapter_index = idx + 1;
    });
    writeLocalDb(db);
    return chapters.filter((c) => c.experience_id === experienceId).sort((a, b) => a.chapter_index - b.chapter_index);
  }

  async createExperienceEntry(
    experienceId: string,
    input: {
      chapter_id?: string | null;
      entry_type?: ExperienceEntryType;
      title?: string;
      body?: string;
      caption?: string;
      entry_date?: string;
      location?: string;
      categories?: string[];
      people_tags?: string[];
      media_asset_id?: string | null;
      media_items?: MediaAttachmentItem[];
    },
    actor: UserProfile,
    canEditDirectly: boolean
  ): Promise<ExperienceEntryRecord> {
    const exp = await this.getInternalExperience(experienceId);
    this.assertExperienceMutableForCapsule(exp);
    await this.validateOwnedMediaAttachments(
      'experience',
      experienceId,
      input.media_asset_id,
      input.media_items
    );

    const now = new Date().toISOString();
    const approvalStatus: 'pending' | 'approved' | 'rejected' =
      !canEditDirectly && exp.contribution_settings?.requireViewerApproval ? 'pending' : 'approved';
    const entry: ExperienceEntryRecord = {
      id: crypto.randomUUID(),
      experience_id: experienceId,
      chapter_id: input.chapter_id || null,
      author_user_id: actor.id !== 'env-admin' ? actor.id : null,
      author_name: actor.full_name?.trim() || actor.email,
      entry_type: input.entry_type || 'story',
      title: (input.title || '').trim(),
      body: (input.body || '').trim(),
      caption: (input.caption || '').trim(),
      entry_date: input.entry_date?.trim() || now.slice(0, 10),
      location: (input.location || '').trim(),
      categories: Array.isArray(input.categories) ? input.categories : [],
      people_tags: Array.isArray(input.people_tags) ? input.people_tags : [],
      media_asset_id: input.media_asset_id || null,
      media_items: Array.isArray(input.media_items) ? input.media_items : [],
      approval_status: approvalStatus,
      sort_order: 0,
      created_at: now,
      updated_at: now,
    };

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('experience_entries')
        .insert({
          id: entry.id,
          experience_id: entry.experience_id,
          chapter_id: entry.chapter_id,
          author_user_id: entry.author_user_id,
          entry_type: entry.entry_type,
          title: entry.title,
          body: entry.body,
          caption: entry.caption,
          entry_date: entry.entry_date,
          location: entry.location,
          categories: entry.categories,
          people_tags: entry.people_tags,
          media_asset_id: entry.media_asset_id,
          media_items: entry.media_items,
          approval_status: entry.approval_status,
          sort_order: entry.sort_order,
        })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to add entry');
      await sb.from('experiences').update({ updated_at: now }).eq('id', experienceId);
      if (approvalStatus === 'pending' && exp.owner_user_id) {
        await this.emitNotification(exp.owner_user_id, {
          event_type: 'approval_request',
          title: `New memory awaiting approval in ${exp.title}`,
          body: `${actor.full_name || actor.email} submitted "${entry.title || 'a memory'}"`,
          resource_type: 'experience',
          resource_id: experienceId,
        });
      }
      await repository.logActivity(null, entry.author_user_id, 'experience_entry_created', {
        experienceId,
        entryId: entry.id,
        approvalStatus,
      });
      return this.signExperienceEntry(data as ExperienceEntryRecord, 'admin');
    }

    const db = readLocalDb();
    db.experienceEntries = [
      entry as unknown as Record<string, unknown>,
      ...(db.experienceEntries || []),
    ];
    const targetExp = (db.experiences || []).find((e) => e.id === experienceId) as
      | ExperienceRecord
      | undefined;
    if (targetExp) targetExp.updated_at = now;
    writeLocalDb(db);

    if (approvalStatus === 'pending' && exp.owner_user_id) {
      await this.emitNotification(exp.owner_user_id, {
        event_type: 'approval_request',
        title: `New memory awaiting approval in ${exp.title}`,
        body: `${actor.full_name || actor.email} submitted "${entry.title || 'a memory'}"`,
        resource_type: 'experience',
        resource_id: experienceId,
      });
    }
    return this.signExperienceEntry(entry, 'admin');
  }

  async updateExperienceEntry(
    experienceId: string,
    entryId: string,
    updates: Partial<ExperienceEntryRecord>,
    actorId: string
  ): Promise<ExperienceEntryRecord> {
    const exp = await this.getInternalExperience(experienceId);
    this.assertExperienceMutableForCapsule(exp);
    await this.validateOwnedMediaAttachments(
      'experience',
      experienceId,
      updates.media_asset_id,
      updates.media_items
    );

    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      const patch: Record<string, unknown> = { updated_at: now };
      if (updates.title !== undefined) patch.title = updates.title;
      if (updates.body !== undefined) patch.body = updates.body;
      if (updates.caption !== undefined) patch.caption = updates.caption;
      if (updates.entry_date !== undefined) patch.entry_date = updates.entry_date;
      if (updates.location !== undefined) patch.location = updates.location;
      if (updates.categories !== undefined) patch.categories = updates.categories;
      if (updates.people_tags !== undefined) patch.people_tags = updates.people_tags;
      if (updates.chapter_id !== undefined) patch.chapter_id = updates.chapter_id;
      if (updates.approval_status !== undefined) patch.approval_status = updates.approval_status;
      if (updates.media_asset_id !== undefined) patch.media_asset_id = updates.media_asset_id;
      if (updates.media_items !== undefined) patch.media_items = updates.media_items;
      const { data, error } = await sb
        .from('experience_entries')
        .update(patch)
        .eq('experience_id', experienceId)
        .eq('id', entryId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Entry not found');
      await repository.logActivity(null, actorId !== 'env-admin' ? actorId : null, 'experience_entry_updated', {
        experienceId,
        entryId,
      });
      return this.signExperienceEntry(data as ExperienceEntryRecord, 'admin');
    }

    const db = readLocalDb();
    const entry = ((db.experienceEntries || []) as unknown as ExperienceEntryRecord[]).find(
      (e) => e.experience_id === experienceId && e.id === entryId
    );
    if (!entry) throw new Error('Entry not found.');
    Object.assign(entry, {
      ...(updates.title !== undefined ? { title: updates.title } : {}),
      ...(updates.body !== undefined ? { body: updates.body } : {}),
      ...(updates.caption !== undefined ? { caption: updates.caption } : {}),
      ...(updates.entry_date !== undefined ? { entry_date: updates.entry_date } : {}),
      ...(updates.location !== undefined ? { location: updates.location } : {}),
      ...(updates.categories !== undefined ? { categories: updates.categories } : {}),
      ...(updates.people_tags !== undefined ? { people_tags: updates.people_tags } : {}),
      ...(updates.chapter_id !== undefined ? { chapter_id: updates.chapter_id } : {}),
      ...(updates.approval_status !== undefined ? { approval_status: updates.approval_status } : {}),
      ...(updates.media_asset_id !== undefined ? { media_asset_id: updates.media_asset_id } : {}),
      ...(updates.media_items !== undefined ? { media_items: updates.media_items } : {}),
      updated_at: now,
    });
    writeLocalDb(db);
    return this.signExperienceEntry(entry, 'admin');
  }

  async deleteExperienceEntry(experienceId: string, entryId: string): Promise<void> {
    const exp = await this.getInternalExperience(experienceId);
    this.assertExperienceMutableForCapsule(exp);
    const sb = getSupabaseAdminClient();
    if (sb) {
      await sb
        .from('experience_entries')
        .delete()
        .eq('experience_id', experienceId)
        .eq('id', entryId);
      return;
    }
    const db = readLocalDb();
    db.experienceEntries = (db.experienceEntries || []).filter(
      (e) => !(e.experience_id === experienceId && e.id === entryId)
    );
    writeLocalDb(db);
  }

  async sealTimeCapsule(
    experienceId: string,
    openAtIso: string,
    actor: UserProfile
  ): Promise<ExperienceDetailResponse> {
    const exp = await this.getInternalExperience(experienceId);
    if (exp.experience_type !== 'time_capsule') {
      throw new Error('Only Time Capsule experiences can be sealed.');
    }
    const parsedOpen = new Date(openAtIso);
    if (Number.isNaN(parsedOpen.getTime())) {
      throw new Error('Please choose a valid future opening date & time.');
    }
    const nextStatus: TimeCapsuleStatus =
      parsedOpen.getTime() > Date.now() ? 'scheduled' : 'available';
    const now = new Date().toISOString();

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { error } = await sb
        .from('experiences')
        .update({
          capsule_status: nextStatus,
          capsule_open_at: parsedOpen.toISOString(),
          updated_at: now,
        })
        .eq('id', experienceId);
      if (error) throw new Error(error.message);
      await repository.logActivity(
        null,
        actor.id !== 'env-admin' ? actor.id : null,
        'time_capsule_sealed',
        {
          experienceId,
          capsuleOpenAt: parsedOpen.toISOString(),
          actorName: actor.full_name || actor.email,
        }
      );
      return this.getExperienceDetail(experienceId, actor, false);
    }

    const db = readLocalDb();
    const target = (db.experiences || []).find((e) => e.id === experienceId) as
      | ExperienceRecord
      | undefined;
    if (!target) throw new Error('Experience not found.');
    target.capsule_status = nextStatus;
    target.capsule_open_at = parsedOpen.toISOString();
    target.updated_at = now;
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: actor.id !== 'env-admin' ? actor.id : null,
        calendar_id: null,
        memory_wall_id: null,
        action: 'time_capsule_sealed',
        details: {
          experienceId,
          capsuleOpenAt: parsedOpen.toISOString(),
          actorName: actor.full_name || actor.email,
        },
        created_at: now,
      },
      ...(db.activityLogs || []),
    ].slice(0, 150);
    writeLocalDb(db);
    return this.getExperienceDetail(experienceId, actor, false);
  }

  async openTimeCapsule(
    experienceId: string,
    actor: UserProfile
  ): Promise<ExperienceDetailResponse> {
    const exp = await this.getInternalExperience(experienceId);
    if (exp.experience_type !== 'time_capsule') {
      throw new Error('Only Time Capsule experiences can be opened.');
    }
    const { isLocked } = getCapsuleLockState(exp);
    if (isLocked) {
      throw new Error(
        `This Time Capsule remains sealed until ${new Date(exp.capsule_open_at!).toUTCString()}.`
      );
    }

    const now = new Date().toISOString();
    const safeActorId = actor.id !== 'env-admin' ? actor.id : null;
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { error } = await sb
        .from('experiences')
        .update({
          capsule_status: 'opened',
          capsule_opened_at: exp.capsule_opened_at || now,
          capsule_opened_by: exp.capsule_opened_by || safeActorId,
          updated_at: now,
        })
        .eq('id', experienceId);
      if (error) throw new Error(error.message);
      await repository.logActivity(null, safeActorId, 'time_capsule_opened', {
        experienceId,
        openedBy: actor.full_name || actor.email,
      });
      return this.getExperienceDetail(experienceId, actor, false);
    }

    const db = readLocalDb();
    const target = (db.experiences || []).find((e) => e.id === experienceId) as
      | ExperienceRecord
      | undefined;
    if (!target) throw new Error('Experience not found.');
    target.capsule_status = 'opened';
    target.capsule_opened_at = target.capsule_opened_at || now;
    target.capsule_opened_by = target.capsule_opened_by || safeActorId;
    target.updated_at = now;
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: safeActorId,
        calendar_id: null,
        memory_wall_id: null,
        action: 'time_capsule_opened',
        details: {
          experienceId,
          openedBy: actor.full_name || actor.email,
        },
        created_at: now,
      },
      ...(db.activityLogs || []),
    ].slice(0, 150);
    writeLocalDb(db);
    return this.getExperienceDetail(experienceId, actor, false);
  }

  async listExperienceMembers(experienceId: string): Promise<ExperienceMemberRecord[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('experience_members')
        .select('*')
        .eq('experience_id', experienceId)
        .order('created_at', { ascending: false });
      if (error) return [];
      return (data || []) as ExperienceMemberRecord[];
    }
    const db = readLocalDb();
    return ((db.experienceMembers || []) as unknown as ExperienceMemberRecord[]).filter(
      (m) => m.experience_id === experienceId
    );
  }

  async updateExperienceMemberPermissions(
    experienceId: string,
    memberId: string,
    updates: {
      resource_role?: 'editor' | 'viewer';
      can_edit_content?: boolean;
      can_customize_theme?: boolean;
    }
  ): Promise<void> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const patch: Record<string, unknown> = {};
      if (updates.resource_role !== undefined) {
        patch.resource_role = updates.resource_role;
        patch.can_edit_content = updates.resource_role === 'editor';
        if (updates.resource_role === 'viewer') patch.can_customize_theme = false;
      }
      if (updates.can_edit_content !== undefined) patch.can_edit_content = updates.can_edit_content;
      if (updates.can_customize_theme !== undefined) {
        patch.can_customize_theme = updates.resource_role === 'viewer' ? false : updates.can_customize_theme;
      }
      const { error } = await sb
        .from('experience_members')
        .update(patch)
        .eq('id', memberId)
        .eq('experience_id', experienceId);
      if (error) throw new Error(error.message);
      return;
    }

    const db = readLocalDb();
    const mem = ((db.experienceMembers || []) as unknown as ExperienceMemberRecord[]).find(
      (m) => m.id === memberId && m.experience_id === experienceId
    );
    if (!mem) throw new Error('Member not found');
    if (updates.resource_role !== undefined) {
      mem.resource_role = updates.resource_role;
      mem.can_edit_content = updates.resource_role === 'editor';
      if (updates.resource_role === 'viewer') mem.can_customize_theme = false;
    }
    if (updates.can_edit_content !== undefined) mem.can_edit_content = updates.can_edit_content;
    if (updates.can_customize_theme !== undefined) {
      mem.can_customize_theme = mem.resource_role === 'viewer' ? false : updates.can_customize_theme;
    }
    writeLocalDb(db);
  }

  async revokeExperienceMember(experienceId: string, memberId: string): Promise<void> {
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      await sb
        .from('experience_members')
        .update({ access_status: 'revoked', revoked_at: now })
        .eq('id', memberId)
        .eq('experience_id', experienceId);
      return;
    }
    const db = readLocalDb();
    const mem = ((db.experienceMembers || []) as unknown as ExperienceMemberRecord[]).find(
      (m) => m.id === memberId && m.experience_id === experienceId
    );
    if (mem) {
      mem.access_status = 'revoked';
      (mem as unknown as { revoked_at: string }).revoked_at = now;
      writeLocalDb(db);
    }
  }

  async removeExperienceMember(experienceId: string, memberId: string): Promise<void> {
    await this.revokeExperienceMember(experienceId, memberId);
    const sb = getSupabaseAdminClient();
    if (sb) {
      await sb.from('experience_members').delete().eq('id', memberId).eq('experience_id', experienceId);
      return;
    }
    const db = readLocalDb();
    db.experienceMembers = (db.experienceMembers || []).filter(
      (m) => !(m.id === memberId && m.experience_id === experienceId)
    );
    writeLocalDb(db);
  }

  // ---------------------------------------------------------------------------
  // Private Media Assets (Voice Recordings, Video Memories, Multi-Photos)
  // ---------------------------------------------------------------------------
  private async getMediaAssetRecordById(
    assetId: string
  ): Promise<(MediaAssetRecord & { storage_path: string; thumbnail_path?: string | null }) | null> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data } = await sb.from('media_assets').select('*').eq('id', assetId).maybeSingle();
        return (data as (MediaAssetRecord & { storage_path: string; thumbnail_path?: string | null })) || null;
      } catch {
        return null;
      }
    }
    const db = readLocalDb();
    return (
      ((db.mediaAssets || []) as unknown as Array<
        MediaAssetRecord & { storage_path: string; thumbnail_path?: string | null }
      >).find((a) => a.id === assetId) || null
    );
  }

  async getSignedMediaAssetUrls(
    asset: MediaAssetRecord & { storage_path: string },
    scope: 'public' | 'admin'
  ): Promise<{
    signed_url: string | null;
    thumbnail_url: string | null;
    original_url: string | null;
    variants: SignedImageVariantsMap | null;
  }> {
    const originalPath = asset.original_path || asset.storage_path;
    const sb = getSupabaseAdminClient();
    if (sb) {
      const bucket = getStorageBucketName();
      let signed_url: string | null = null;
      let thumbnail_url: string | null = null;
      let original_url: string | null = null;
      if (asset.storage_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(asset.storage_path, 900);
        signed_url = data?.signedUrl || null;
      }
      if (asset.thumbnail_path) {
        const { data } = await sb.storage.from(bucket).createSignedUrl(asset.thumbnail_path, 900);
        thumbnail_url = data?.signedUrl || null;
      } else if (asset.media_kind === 'image') {
        thumbnail_url = signed_url;
      }
      if (originalPath && asset.media_kind === 'image') {
        if (originalPath === asset.storage_path && signed_url) {
          original_url = signed_url;
        } else {
          const { data } = await sb.storage.from(bucket).createSignedUrl(originalPath, 900);
          original_url = data?.signedUrl || null;
        }
      }
      let variants: SignedImageVariantsMap | null = null;
      if (asset.image_variants && Object.keys(asset.image_variants).length > 0) {
        variants = {};
        for (const [tierKey, meta] of Object.entries(asset.image_variants)) {
          if (!meta || !meta.fallback_path) continue;
          const [avifRes, webpRes, fbRes] = await Promise.all([
            meta.avif_path ? sb.storage.from(bucket).createSignedUrl(meta.avif_path, 900) : Promise.resolve({ data: null }),
            meta.webp_path ? sb.storage.from(bucket).createSignedUrl(meta.webp_path, 900) : Promise.resolve({ data: null }),
            sb.storage.from(bucket).createSignedUrl(meta.fallback_path, 900),
          ]);
          if (fbRes.data?.signedUrl) {
            variants[tierKey as ImageVariantTier] = {
              width: meta.width,
              height: meta.height,
              avif_url: avifRes.data?.signedUrl || null,
              webp_url: webpRes.data?.signedUrl || null,
              fallback_url: fbRes.data.signedUrl,
            };
          }
        }
        if (Object.keys(variants).length === 0) variants = null;
      }
      return { signed_url, thumbnail_url, original_url, variants };
    }

    const signed_url = signMediaAssetUrl(asset.id, asset.storage_path, scope);
    const thumbnail_url =
      asset.media_kind === 'image'
        ? asset.thumbnail_path
          ? signMediaAssetUrl(asset.id, asset.thumbnail_path, scope, 900, 'thumb')
          : signed_url
        : null;
    const original_url =
      asset.media_kind === 'image'
        ? originalPath
          ? signMediaAssetUrl(asset.id, originalPath, scope, 900, 'original')
          : signed_url
        : null;

    let variants: SignedImageVariantsMap | null = null;
    if (asset.image_variants && Object.keys(asset.image_variants).length > 0) {
      variants = {};
      for (const [tierKey, meta] of Object.entries(asset.image_variants)) {
        if (!meta || !meta.fallback_path) continue;
        variants[tierKey as ImageVariantTier] = {
          width: meta.width,
          height: meta.height,
          avif_url: meta.avif_path
            ? signMediaAssetUrl(asset.id, meta.avif_path, scope, 900, `${tierKey}:avif`)
            : null,
          webp_url: meta.webp_path
            ? signMediaAssetUrl(asset.id, meta.webp_path, scope, 900, `${tierKey}:webp`)
            : null,
          fallback_url: signMediaAssetUrl(
            asset.id,
            meta.fallback_path,
            scope,
            900,
            `${tierKey}:fallback`
          ),
        };
      }
      if (Object.keys(variants).length === 0) variants = null;
    }

    return { signed_url, thumbnail_url, original_url, variants };
  }

  async getSignedUrlForMediaAsset(
    asset: MediaAssetRecord & { storage_path: string },
    scope: 'public' | 'admin'
  ): Promise<string | null> {
    const urls = await this.getSignedMediaAssetUrls(asset, scope);
    return urls.signed_url;
  }

  async createLocalOrSupabaseMediaAsset(
    input: {
      buffer: Buffer;
      mimeType: string;
      originalName: string;
      resourceType: ResourceType;
      resourceId: string;
      expectedKind?: 'image' | 'audio' | 'video';
      title?: string;
      description?: string;
      durationSeconds?: number | null;
    },
    owner: UserProfile
  ): Promise<MediaAssetRecord> {
    const kind =
      input.expectedKind ||
      (input.mimeType.startsWith('image/')
        ? 'image'
        : input.mimeType.startsWith('video/')
        ? 'video'
        : 'audio');
    const assetId = crypto.randomUUID();
    const now = new Date().toISOString();
    const stamp = Date.now();
    const basePrefix = `assets/${input.resourceType}/${input.resourceId}/${stamp}-${assetId.slice(0, 8)}`;

    let storagePath = '';
    let thumbnailPath: string | null = null;
    let originalPath: string | null = null;
    let originalMime: string | null = null;
    let imageWidth: number | null = null;
    let imageHeight: number | null = null;
    let isAnimated = false;
    let storedVariants: StoredImageVariantsMap | null = null;
    let finalMime = input.mimeType;

    const pendingWrites: Array<{
      objectKey: string;
      buffer: Buffer;
      contentType: string;
      objectType: 'image' | 'audio' | 'video';
      variantRole: string;
      isOriginal: boolean;
      isDerivative: boolean;
      parentObjectKey: string | null;
    }> = [];

    if (kind === 'image') {
      const processed = await processUploadedImage(input.buffer);
      originalMime = processed.originalMime;
      imageWidth = processed.width;
      imageHeight = processed.height;
      isAnimated = processed.isAnimated;

      originalPath = `${basePrefix}-original.${processed.originalExt}`;
      storagePath = originalPath;
      finalMime = processed.originalMime;

      pendingWrites.push({
        objectKey: originalPath,
        buffer: processed.originalBuffer,
        contentType: processed.originalMime,
        objectType: 'image',
        variantRole: 'original',
        isOriginal: true,
        isDerivative: false,
        parentObjectKey: null,
      });

      if (
        !processed.isBrowserDisplayable &&
        processed.fullResBrowserBuffer &&
        processed.fullResBrowserMime &&
        processed.fullResBrowserExt
      ) {
        storagePath = `${basePrefix}-full.${processed.fullResBrowserExt}`;
        finalMime = processed.fullResBrowserMime;
        pendingWrites.push({
          objectKey: storagePath,
          buffer: processed.fullResBrowserBuffer,
          contentType: processed.fullResBrowserMime,
          objectType: 'image',
          variantRole: 'full',
          isOriginal: false,
          isDerivative: true,
          parentObjectKey: originalPath,
        });
      }

      const variantMap: StoredImageVariantsMap = {};
      for (const v of processed.variants) {
        const avifPath = v.avif ? `${basePrefix}-${v.tier}.avif` : null;
        const webpPath = v.webp ? `${basePrefix}-${v.tier}.webp` : null;
        const fallbackPath = `${basePrefix}-${v.tier}.${v.fallbackExt}`;

        if (avifPath && v.avif) {
          pendingWrites.push({
            objectKey: avifPath,
            buffer: v.avif,
            contentType: 'image/avif',
            objectType: 'image',
            variantRole: `${v.tier}:avif`,
            isOriginal: false,
            isDerivative: true,
            parentObjectKey: originalPath,
          });
        }
        if (webpPath && v.webp) {
          pendingWrites.push({
            objectKey: webpPath,
            buffer: v.webp,
            contentType: 'image/webp',
            objectType: 'image',
            variantRole: `${v.tier}:webp`,
            isOriginal: false,
            isDerivative: true,
            parentObjectKey: originalPath,
          });
        }
        pendingWrites.push({
          objectKey: fallbackPath,
          buffer: v.fallback,
          contentType: v.fallbackMime,
          objectType: 'image',
          variantRole: `${v.tier}:fallback`,
          isOriginal: false,
          isDerivative: true,
          parentObjectKey: originalPath,
        });

        variantMap[v.tier] = {
          width: v.width,
          height: v.height,
          avif_path: avifPath,
          webp_path: webpPath,
          fallback_path: fallbackPath,
        };
      }
      storedVariants = variantMap;
      thumbnailPath = storedVariants[processed.variants[0].tier]?.fallback_path || storagePath;
    } else {
      const detected = detectAudioOrVideoSignature(
        input.buffer,
        input.mimeType,
        input.originalName,
        kind
      );
      if (!detected) {
        throw new Error(
          `Unsupported or corrupted ${kind} file signature. Allowed formats: MP3, WAV, WebM, OGG, M4A, MP4, MOV.`
        );
      }
      if (detected.mediaKind === 'audio' && input.buffer.length > MAX_AUDIO_BYTES) {
        throw new Error('Audio recording exceeds the 25 MB maximum size.');
      }
      if (detected.mediaKind === 'video' && input.buffer.length > MAX_VIDEO_BYTES) {
        throw new Error('Video memory exceeds the 50 MB maximum size.');
      }
      finalMime = detected.mimeType;
      storagePath = `${basePrefix}.${detected.extension}`;
      pendingWrites.push({
        objectKey: storagePath,
        buffer: input.buffer,
        contentType: finalMime,
        objectType: detected.mediaKind,
        variantRole: 'primary',
        isOriginal: true,
        isDerivative: false,
        parentObjectKey: null,
      });
    }

    const totalStoredBytes = pendingWrites.reduce((sum, w) => sum + w.buffer.length, 0);
    const ownerUserId = await resolveResourceOwnerUserId(
      input.resourceType,
      input.resourceId,
      owner.id
    );
    const ownerUuid = isUuidString(ownerUserId)
      ? ownerUserId
      : owner.id !== 'env-admin'
      ? owner.id
      : null;

    const reservation = await reserveStorageQuota({
      ownerUserId,
      uploadedByUserId: owner.id,
      expectedBytes: totalStoredBytes,
    });

    const sb = getSupabaseAdminClient();
    const writtenKeys: string[] = [];
    let insertedInDb = false;

    const cleanupPartialFiles = async () => {
      if (writtenKeys.length === 0) return;
      if (sb) {
        await sb.storage.from(getStorageBucketName()).remove(writtenKeys).catch(() => {});
      } else {
        for (const rel of writtenKeys) {
          try {
            const abs = resolveSafeUploadPath(rel);
            if (fs.existsSync(abs)) fs.unlinkSync(abs);
          } catch {
            // ignore
          }
        }
      }
    };

    try {
      if (sb) {
        const bucket = getStorageBucketName();
        await ensurePrivateStorageBucket(sb, bucket);
        for (const item of pendingWrites) {
          const { error: uErr } = await sb.storage.from(bucket).upload(item.objectKey, item.buffer, {
            contentType: item.contentType,
            upsert: false,
          });
          if (uErr) throw new Error(uErr.message);
          writtenKeys.push(item.objectKey);
        }

        const baseRecord = {
          id: assetId,
          owner_user_id: ownerUuid,
          resource_type: input.resourceType,
          resource_id: input.resourceId,
          media_kind: kind,
          storage_path: storagePath,
          thumbnail_path: thumbnailPath,
          mime_type: finalMime,
          size_bytes: totalStoredBytes,
          duration_seconds: input.durationSeconds ?? null,
          title: (input.title || '').trim(),
          description: (input.description || '').trim(),
        };
        const extendedRecord = {
          ...baseRecord,
          original_path: originalPath,
          original_mime: originalMime,
          image_width: imageWidth,
          image_height: imageHeight,
          is_animated: isAnimated,
          image_variants: storedVariants,
        };
        let insRes = await sb.from('media_assets').insert(extendedRecord).select('*').single();
        if (
          insRes.error &&
          (isMissingColumnError(insRes.error, 'image_variants') ||
            isMissingColumnError(insRes.error, 'original_path') ||
            isMissingColumnError(insRes.error, 'original_mime'))
        ) {
          insRes = await sb.from('media_assets').insert(baseRecord).select('*').single();
        }
        if (insRes.error || !insRes.data) {
          throw new Error(insRes.error?.message || 'Failed to save media record');
        }
        insertedInDb = true;

        const ledgerObjects: StorageLedgerObjectInput[] = pendingWrites.map((w) => ({
          objectKey: w.objectKey,
          objectType: w.objectType,
          variantRole: w.variantRole,
          mimeType: w.contentType,
          sizeBytes: w.buffer.length,
          isOriginal: w.isOriginal,
          isDerivative: w.isDerivative,
          parentObjectKey: w.parentObjectKey,
        }));

        await commitStorageReservation({
          reservationId: reservation.reservationId,
          ownerUserId,
          uploadedByUserId: owner.id,
          resourceType: input.resourceType,
          resourceId: input.resourceId,
          mediaAssetId: assetId,
          objects: ledgerObjects,
          enforceHardLimitOnCommit: true,
        });

        const insertedAsset = insRes.data as MediaAssetRecord & { storage_path: string };
        const urls = await this.getSignedMediaAssetUrls(insertedAsset, 'admin');
        return { ...insertedAsset, ...urls };
      }

      for (const item of pendingWrites) {
        const abs = resolveSafeUploadPath(item.objectKey);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, item.buffer);
        writtenKeys.push(item.objectKey);
      }

      const record = {
        id: assetId,
        owner_user_id: ownerUuid,
        resource_type: input.resourceType,
        resource_id: input.resourceId,
        entry_id: null,
        media_kind: kind,
        storage_path: storagePath,
        thumbnail_path: thumbnailPath,
        original_path: originalPath,
        original_mime: originalMime,
        image_width: imageWidth,
        image_height: imageHeight,
        is_animated: isAnimated,
        image_variants: storedVariants,
        mime_type: finalMime,
        size_bytes: totalStoredBytes,
        duration_seconds: input.durationSeconds ?? null,
        title: (input.title || '').trim(),
        description: (input.description || '').trim(),
        created_at: now,
      };
      const db = readLocalDb();
      db.mediaAssets = [record, ...(db.mediaAssets || [])];
      writeLocalDb(db);
      insertedInDb = true;

      const ledgerObjects: StorageLedgerObjectInput[] = pendingWrites.map((w) => ({
        objectKey: w.objectKey,
        objectType: w.objectType,
        variantRole: w.variantRole,
        mimeType: w.contentType,
        sizeBytes: w.buffer.length,
        isOriginal: w.isOriginal,
        isDerivative: w.isDerivative,
        parentObjectKey: w.parentObjectKey,
      }));

      await commitStorageReservation({
        reservationId: reservation.reservationId,
        ownerUserId,
        uploadedByUserId: owner.id,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        mediaAssetId: assetId,
        objects: ledgerObjects,
        enforceHardLimitOnCommit: true,
      });

      const urls = await this.getSignedMediaAssetUrls(
        record as MediaAssetRecord & { storage_path: string },
        'admin'
      );
      return {
        ...record,
        ...urls,
      };
    } catch (err) {
      if (insertedInDb) {
        if (sb) {
          await Promise.resolve(sb.from('media_assets').delete().eq('id', assetId)).catch(() => {});
        } else {
          const db = readLocalDb();
          db.mediaAssets = (db.mediaAssets || []).filter((a) => a.id !== assetId);
          writeLocalDb(db);
        }
      }
      await cleanupPartialFiles();
      await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
      throw err;
    }
  }

  async presignDirectMediaUpload(
    input: {
      resourceType: ResourceType;
      resourceId: string;
      mediaKind: 'audio' | 'video';
      extension: string;
      sizeBytes: number;
    },
    actor?: UserProfile | null
  ): Promise<{
    directUpload: boolean;
    directUploadSupported: boolean;
    storagePath: string;
    signedUrl?: string;
    token?: string;
    reservationId?: string;
  }> {
    if (!['calendar', 'memory_wall', 'experience'].includes(input.resourceType) || !isUuidString(input.resourceId)) {
      throw new Error('Invalid resource target for upload.');
    }
    if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
      throw new Error('Upload file size must be a positive number of bytes.');
    }
    if (input.mediaKind === 'audio' && input.sizeBytes > MAX_AUDIO_BYTES) {
      throw new Error('Audio file exceeds 25 MB limit.');
    }
    if (input.mediaKind === 'video' && input.sizeBytes > MAX_VIDEO_BYTES) {
      throw new Error('Video file exceeds 50 MB limit.');
    }

    const ownerUserId = await resolveResourceOwnerUserId(
      input.resourceType,
      input.resourceId,
      actor?.id || null
    );
    const reservation = await reserveStorageQuota({
      ownerUserId,
      uploadedByUserId: actor?.id || null,
      expectedBytes: input.sizeBytes,
    });

    const safeExt =
      input.extension.replace(/[^a-z0-9]/gi, '').toLowerCase() ||
      (input.mediaKind === 'video' ? 'mp4' : 'webm');
    const storagePath = `assets/${input.resourceType}/${input.resourceId}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${safeExt}`;

    const sb = getSupabaseAdminClient();
    if (!sb) {
      await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
      return { directUpload: false, directUploadSupported: false, storagePath };
    }
    try {
      const bucket = getStorageBucketName();
      await ensurePrivateStorageBucket(sb, bucket);
      const { data, error } = await sb.storage.from(bucket).createSignedUploadUrl(storagePath);
      if (error || !data) throw new Error(error?.message || 'Could not create signed upload URL');
      return {
        directUpload: true,
        directUploadSupported: true,
        storagePath,
        signedUrl: data.signedUrl,
        token: data.token,
        reservationId: reservation.reservationId,
      };
    } catch (err) {
      await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
      throw err;
    }
  }

  validateDirectUploadStoragePath(
    storagePath: string,
    resourceType: ResourceType,
    resourceId: string
  ): boolean {
    if (!['calendar', 'memory_wall', 'experience'].includes(resourceType) || !isUuidString(resourceId)) {
      return false;
    }
    if (storagePath.includes('..') || storagePath.startsWith('/')) {
      return false;
    }
    const pattern = new RegExp(
      `^assets/${resourceType}/${resourceId}/[0-9]{10,16}-[a-f0-9]{12}\\.[a-z0-9]{1,8}$`
    );
    return pattern.test(storagePath);
  }

  async completeDirectMediaUpload(
    input: {
      storagePath: string;
      resourceType: ResourceType;
      resourceId: string;
      mediaKind: 'audio' | 'video';
      mimeType: string;
      originalName: string;
      sizeBytes: number;
      reservationId?: string;
      durationSeconds?: number | null;
      title?: string;
      description?: string;
    },
    owner: UserProfile
  ): Promise<MediaAssetRecord> {
    if (!this.validateDirectUploadStoragePath(input.storagePath, input.resourceType, input.resourceId)) {
      throw new Error('FORBIDDEN: Invalid storage path for the target resource.');
    }
    const sb = getSupabaseAdminClient();
    const bucket = getStorageBucketName();
    const ownerUserId = await resolveResourceOwnerUserId(
      input.resourceType,
      input.resourceId,
      owner.id
    );

    let actualSizeBytes = 0;
    let headerBuf: Buffer | null = null;
    let localAbsPath: string | null = null;

    if (!sb) {
      localAbsPath = resolveSafeUploadPath(input.storagePath);
      if (!fs.existsSync(localAbsPath)) {
        await releaseStorageReservation(input.reservationId, ownerUserId).catch(() => {});
        throw new Error('Uploaded file could not be verified in storage.');
      }
      const stat = fs.statSync(localAbsPath);
      actualSizeBytes = stat.size;
      if (actualSizeBytes > 0) {
        const fd = fs.openSync(localAbsPath, 'r');
        try {
          const buf = Buffer.alloc(Math.min(64, actualSizeBytes));
          const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
          headerBuf = buf.subarray(0, bytesRead);
        } finally {
          fs.closeSync(fd);
        }
      }
    } else {
      const bucketApi = sb.storage.from(bucket) as unknown as {
        headObject?: (
          p: string
        ) => Promise<{ data: { exists: boolean; sizeBytes: number } | null; error: { message: string } | null }>;
        downloadRange?: (
          p: string,
          start?: number,
          end?: number
        ) => Promise<{ data: Buffer | null; error: { message: string } | null }>;
        download: (p: string) => Promise<{ data: Blob | null; error: { message: string } | null }>;
        remove: (paths: string[]) => Promise<unknown>;
      };

      if (typeof bucketApi.headObject === 'function' && typeof bucketApi.downloadRange === 'function') {
        const head = await bucketApi.headObject(input.storagePath);
        if (head.error || !head.data?.exists) {
          await releaseStorageReservation(input.reservationId, ownerUserId).catch(() => {});
          throw new Error('Uploaded file could not be verified in storage.');
        }
        actualSizeBytes = head.data.sizeBytes;
        if (actualSizeBytes > 0) {
          const rangeRes = await bucketApi.downloadRange(input.storagePath, 0, 63);
          if (!rangeRes.error && rangeRes.data) {
            headerBuf = rangeRes.data;
          }
        }
      } else {
        const { data: blob, error: dlErr } = await bucketApi.download(input.storagePath);
        if (dlErr || !blob) {
          await releaseStorageReservation(input.reservationId, ownerUserId).catch(() => {});
          throw new Error('Uploaded file could not be verified in storage.');
        }
        actualSizeBytes = blob.size;
        if (actualSizeBytes > 0) {
          const arrBuf = await blob.slice(0, 64).arrayBuffer();
          headerBuf = Buffer.from(arrBuf);
        }
      }
    }

    const cleanupStoredObject = async () => {
      if (sb) {
        await sb.storage.from(bucket).remove([input.storagePath]).catch(() => {});
      } else if (localAbsPath && fs.existsSync(localAbsPath)) {
        try {
          fs.unlinkSync(localAbsPath);
        } catch {
          // ignore
        }
      }
    };

    if (actualSizeBytes <= 0 || !headerBuf) {
      await cleanupStoredObject();
      await releaseStorageReservation(input.reservationId, ownerUserId).catch(() => {});
      throw new Error('Uploaded file is empty.');
    }
    if (input.mediaKind === 'audio' && actualSizeBytes > MAX_AUDIO_BYTES) {
      await cleanupStoredObject();
      await releaseStorageReservation(input.reservationId, ownerUserId).catch(() => {});
      throw new Error('Audio recording exceeds the 25 MB maximum size.');
    }
    if (input.mediaKind === 'video' && actualSizeBytes > MAX_VIDEO_BYTES) {
      await cleanupStoredObject();
      await releaseStorageReservation(input.reservationId, ownerUserId).catch(() => {});
      throw new Error('Video memory exceeds the 50 MB maximum size.');
    }

    const detected = detectAudioOrVideoSignature(
      headerBuf,
      input.mimeType,
      input.originalName,
      input.mediaKind
    );
    if (!detected) {
      await cleanupStoredObject();
      await releaseStorageReservation(input.reservationId, ownerUserId).catch(() => {});
      throw new Error('Uploaded file failed audio/video magic-byte verification and was removed.');
    }

    const assetId = crypto.randomUUID();
    const ownerUuid = isUuidString(ownerUserId)
      ? ownerUserId
      : owner.id !== 'env-admin'
      ? owner.id
      : null;

    if (!sb) {
      const now = new Date().toISOString();
      const row: MediaAssetRecord & { storage_path: string } = {
        id: assetId,
        owner_user_id: ownerUuid,
        resource_type: input.resourceType,
        resource_id: input.resourceId,
        media_kind: detected.mediaKind,
        storage_path: input.storagePath,
        mime_type: detected.mimeType,
        size_bytes: actualSizeBytes,
        duration_seconds: input.durationSeconds ?? null,
        title: (input.title || '').trim(),
        description: (input.description || '').trim(),
        created_at: now,
      };
      const db = readLocalDb();
      db.mediaAssets = db.mediaAssets || [];
      db.mediaAssets.push(row as unknown as Record<string, unknown>);
      writeLocalDb(db);

      try {
        await commitStorageReservation({
          reservationId: input.reservationId || null,
          ownerUserId,
          uploadedByUserId: owner.id,
          resourceType: input.resourceType,
          resourceId: input.resourceId,
          mediaAssetId: assetId,
          objects: [
            {
              objectKey: input.storagePath,
              objectType: detected.mediaKind,
              variantRole: 'primary',
              mimeType: detected.mimeType,
              sizeBytes: actualSizeBytes,
              isOriginal: true,
              isDerivative: false,
              parentObjectKey: null,
            },
          ],
          verifyStoredSizes: true,
          enforceHardLimitOnCommit: true,
        });
        const signed_url = await this.getSignedUrlForMediaAsset(row, 'admin');
        return { ...row, signed_url };
      } catch (err) {
        const rollbackDb = readLocalDb();
        rollbackDb.mediaAssets = (rollbackDb.mediaAssets || []).filter(
          (a) => (a as { id?: string }).id !== assetId
        );
        writeLocalDb(rollbackDb);
        await cleanupStoredObject();
        await releaseStorageReservation(input.reservationId, ownerUserId).catch(() => {});
        throw err;
      }
    }

    let insertedRow: MediaAssetRecord | null = null;
    try {
      const { data: inserted, error } = await sb
        .from('media_assets')
        .insert({
          id: assetId,
          owner_user_id: ownerUuid,
          resource_type: input.resourceType,
          resource_id: input.resourceId,
          media_kind: detected.mediaKind,
          storage_path: input.storagePath,
          mime_type: detected.mimeType,
          size_bytes: actualSizeBytes,
          duration_seconds: input.durationSeconds ?? null,
          title: (input.title || '').trim(),
          description: (input.description || '').trim(),
        })
        .select('*')
        .single();
      if (error || !inserted) throw new Error(error?.message || 'Failed to register uploaded media');
      insertedRow = inserted as MediaAssetRecord;

      await commitStorageReservation({
        reservationId: input.reservationId || null,
        ownerUserId,
        uploadedByUserId: owner.id,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        mediaAssetId: assetId,
        objects: [
          {
            objectKey: input.storagePath,
            objectType: detected.mediaKind,
            variantRole: 'primary',
            mimeType: detected.mimeType,
            sizeBytes: actualSizeBytes,
            isOriginal: true,
            isDerivative: false,
            parentObjectKey: null,
          },
        ],
        verifyStoredSizes: true,
        enforceHardLimitOnCommit: true,
      });

      const signed_url = await this.getSignedUrlForMediaAsset(
        insertedRow as MediaAssetRecord & { storage_path: string },
        'admin'
      );
      return { ...insertedRow, signed_url };
    } catch (err) {
      if (insertedRow) {
        await Promise.resolve(sb.from('media_assets').delete().eq('id', assetId)).catch(() => {});
      }
      await cleanupStoredObject();
      await releaseStorageReservation(input.reservationId, ownerUserId).catch(() => {});
      throw err;
    }
  }

  async resolveAuthorizedMediaAssetFile(
    assetId: string,
    exp: string,
    scope: string,
    sig: string,
    variant = 'primary'
  ): Promise<{
    absPath?: string;
    signedRedirectUrl?: string;
    mimeType: string;
  }> {
    if (scope !== 'public' && scope !== 'admin') {
      throw new Error('FORBIDDEN: Invalid media scope.');
    }

    // Calendar background audio special prefix
    if (assetId.startsWith('cal-bg-')) {
      const calId = assetId.slice('cal-bg-'.length);
      const relPath = await repository.getCalendarBackgroundAudioPath(calId);
      if (!relPath) throw new Error('NOT_FOUND: Audio not found.');
      if (!verifyMediaAssetSignature(assetId, relPath, scope, exp, sig)) {
        throw new Error('FORBIDDEN: Invalid or expired signature.');
      }
      const ext = path.extname(relPath).toLowerCase();
      const mimeType =
        ext === '.mp3'
          ? 'audio/mpeg'
          : ext === '.wav'
          ? 'audio/wav'
          : ext === '.ogg'
          ? 'audio/ogg'
          : ext === '.m4a'
          ? 'audio/mp4'
          : 'audio/webm';
      const sb = getSupabaseAdminClient();
      if (sb) {
        const { data } = await sb.storage.from(getStorageBucketName()).createSignedUrl(relPath, 300);
        if (!data?.signedUrl) throw new Error('NOT_FOUND: Audio not found in storage.');
        return { signedRedirectUrl: data.signedUrl, mimeType };
      }
      return { absPath: resolveSafeUploadPath(relPath), mimeType };
    }

    const asset = await this.getMediaAssetRecordById(assetId);
    if (!asset) throw new Error('NOT_FOUND: Media asset not found.');

    let targetPath: string | null = asset.storage_path;
    const cleanVariant = variant || 'primary';
    if (cleanVariant === 'thumb') {
      targetPath = asset.thumbnail_path || asset.storage_path;
    } else if (cleanVariant === 'original') {
      targetPath = asset.original_path || asset.storage_path;
    } else if (cleanVariant !== 'primary') {
      const [tier, format] = cleanVariant.split(':');
      const spec = asset.image_variants?.[tier as ImageVariantTier];
      if (spec) {
        if (format === 'avif' && spec.avif_path) targetPath = spec.avif_path;
        else if (format === 'webp' && spec.webp_path) targetPath = spec.webp_path;
        else targetPath = spec.fallback_path || targetPath;
      } else {
        targetPath = null;
      }
    }

    if (!targetPath) throw new Error('NOT_FOUND: Requested media variant not found.');

    if (!verifyMediaAssetSignature(asset.id, targetPath, scope, exp, sig, cleanVariant)) {
      throw new Error('FORBIDDEN: Invalid or expired media signature.');
    }

    // Enforce Time Capsule lock check strictly!
    if (asset.resource_type === 'experience') {
      const expRec = await this.getInternalExperience(asset.resource_id).catch(() => null);
      if (expRec && expRec.experience_type === 'time_capsule') {
        const { effectiveStatus, isLocked } = getCapsuleLockState(expRec);
        if (isLocked || (scope === 'public' && effectiveStatus !== 'opened')) {
          throw new Error('FORBIDDEN: This Time Capsule is sealed until its opening date.');
        }
      }
    }

    // Enforce Calendar day lock/published check strictly for public scope!
    if (asset.resource_type === 'calendar' && scope === 'public') {
      const settings = await repository.getCalendarSettings(asset.resource_id).catch(() => null);
      const days = settings ? await repository.getAdminDays(asset.resource_id).catch(() => []) : [];
      const matchingDays = days.filter(
        (d) =>
          (d.audio_url && d.audio_url.includes(asset.id)) ||
          (d.video_url && d.video_url.includes(asset.id)) ||
          (d.media_items || []).some((m) => m.id === asset.id) ||
          (d.content_blocks || []).some((b) => b.media_asset_id === asset.id)
      );
      if (matchingDays.length > 0 && settings) {
        const anyUnlocked = matchingDays.some(
          (d) =>
            isDateUnlocked(d.scheduled_date, settings.timezone) &&
            (d.status === 'published' || d.status === 'scheduled')
        );
        if (!anyUnlocked) {
          throw new Error('FORBIDDEN: This calendar memory is not yet unlocked.');
        }
      }
    }

    const mimeType =
      asset.media_kind === 'image' ? getContentTypeFromPath(targetPath) || asset.mime_type : asset.mime_type;

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data } = await sb.storage.from(getStorageBucketName()).createSignedUrl(targetPath, 300);
      if (!data?.signedUrl) throw new Error('NOT_FOUND: File not in bucket.');
      return { signedRedirectUrl: data.signedUrl, mimeType };
    }

    const absPath = resolveSafeUploadPath(targetPath);
    if (!fs.existsSync(absPath)) throw new Error('NOT_FOUND: File missing on disk.');
    return { absPath, mimeType };
  }

  async listResourceMediaAssets(
    resourceType: ResourceType,
    resourceId: string,
    viewer: UserProfile
  ): Promise<MediaAssetRecord[]> {
    const access = await this.canAccessResource(viewer, resourceType, resourceId);
    if (!access.allowed) {
      throw new Error('FORBIDDEN: You do not have access to view media assets for this resource.');
    }
    if (resourceType === 'experience') {
      const exp = await this.getInternalExperience(resourceId).catch(() => null);
      if (exp && exp.experience_type === 'time_capsule') {
        const { effectiveStatus, isLocked } = getCapsuleLockState(exp);
        if (isLocked || effectiveStatus === 'available') {
          throw new Error('FORBIDDEN: Media assets are hidden while this Time Capsule is sealed.');
        }
      }
    }

    const scope: 'admin' | 'public' = access.canEditContent ? 'admin' : 'public';
    const sb = getSupabaseAdminClient();
    let rows: Array<MediaAssetRecord & { storage_path: string }> = [];

    if (sb) {
      const { data, error } = await sb
        .from('media_assets')
        .select('*')
        .eq('resource_type', resourceType)
        .eq('resource_id', resourceId)
        .order('created_at', { ascending: false });
      if (error) {
        if (isMissingTableOrCol(error)) return [];
        throw new Error(error.message);
      }
      rows = (data || []) as Array<MediaAssetRecord & { storage_path: string }>;
    } else {
      const db = readLocalDb();
      rows = ((db.mediaAssets || []) as unknown as Array<MediaAssetRecord & { storage_path: string }>)
        .filter((a) => a.resource_type === resourceType && a.resource_id === resourceId)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    }

    if (resourceType === 'calendar' && !access.canEditContent) {
      const settings = await repository.getCalendarSettings(resourceId).catch(() => null);
      const days = settings ? await repository.getAdminDays(resourceId).catch(() => []) : [];
      if (settings && days.length > 0) {
        rows = rows.filter((asset) => {
          const matchingDays = days.filter(
            (d) =>
              (d.audio_url && d.audio_url.includes(asset.id)) ||
              (d.video_url && d.video_url.includes(asset.id)) ||
              (d.media_items || []).some((m) => m.id === asset.id) ||
              (d.content_blocks || []).some((b) => b.media_asset_id === asset.id)
          );
          if (matchingDays.length === 0) return false;
          return matchingDays.some(
            (d) =>
              isDateUnlocked(d.scheduled_date, settings.timezone) &&
              (d.status === 'published' || d.status === 'scheduled')
          );
        });
      }
    }

    return Promise.all(
      rows.map(async (row) => {
        const urls = await this.getSignedMediaAssetUrls(row, scope);
        return {
          ...row,
          ...urls,
        };
      })
    );
  }

  async updateMediaAssetMetadata(
    assetId: string,
    updates: { title?: string; description?: string },
    actor: UserProfile
  ): Promise<MediaAssetRecord> {
    const existing = await this.getMediaAssetRecordById(assetId);
    if (!existing) throw new Error('NOT_FOUND: Media asset not found.');

    const access = await this.canAccessResource(actor, existing.resource_type, existing.resource_id);
    if (access.capsuleLocked) {
      throw new Error('FORBIDDEN: Cannot modify media inside a sealed Time Capsule.');
    }
    if (existing.resource_type === 'experience') {
      const exp = await this.getInternalExperience(existing.resource_id);
      this.assertExperienceMutableForCapsule(exp);
    }
    const isAssetOwner = existing.owner_user_id && existing.owner_user_id === actor.id;
    if (!access.canEditContent && !isAssetOwner && actor.role !== 'admin') {
      throw new Error('FORBIDDEN: You do not have permission to edit this media clip.');
    }

    const patch: { title?: string; description?: string } = {};
    if (updates.title !== undefined) patch.title = String(updates.title).trim().slice(0, 140);
    if (updates.description !== undefined) patch.description = String(updates.description).trim().slice(0, 600);

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('media_assets')
        .update(patch)
        .eq('id', assetId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to update media asset');
      const urls = await this.getSignedMediaAssetUrls(
        data as MediaAssetRecord & { storage_path: string },
        access.canEditContent ? 'admin' : 'public'
      );
      return { ...(data as MediaAssetRecord), ...urls };
    }

    const db = readLocalDb();
    const row = (db.mediaAssets || []).find((a) => a.id === assetId) as
      | (MediaAssetRecord & { storage_path: string })
      | undefined;
    if (!row) throw new Error('NOT_FOUND: Media asset not found.');
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.description !== undefined) row.description = patch.description;
    writeLocalDb(db);
    const urls = await this.getSignedMediaAssetUrls(row, access.canEditContent ? 'admin' : 'public');
    return { ...row, ...urls };
  }

  async deleteMediaAsset(assetId: string, actor: UserProfile): Promise<void> {
    const existing = await this.getMediaAssetRecordById(assetId);
    if (!existing) throw new Error('NOT_FOUND: Media asset not found.');

    const access = await this.canAccessResource(actor, existing.resource_type, existing.resource_id);
    if (access.capsuleLocked) {
      throw new Error('FORBIDDEN: Cannot delete media inside a sealed Time Capsule.');
    }
    if (existing.resource_type === 'experience') {
      const exp = await this.getInternalExperience(existing.resource_id);
      this.assertExperienceMutableForCapsule(exp);
    }
    const isAssetOwner = existing.owner_user_id && existing.owner_user_id === actor.id;
    if (!access.canEditContent && !isAssetOwner && actor.role !== 'admin') {
      throw new Error('FORBIDDEN: You do not have permission to delete this media clip.');
    }

    const paths = Array.from(
      new Set(
        [
          existing.storage_path,
          existing.thumbnail_path,
          existing.original_path,
          ...extractVariantPaths(existing.image_variants),
        ].filter(Boolean) as string[]
      )
    );
    const ownerUserIdHint = await resolveResourceOwnerUserId(
      existing.resource_type,
      existing.resource_id,
      existing.owner_user_id || actor.id
    );

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { error } = await sb.from('media_assets').delete().eq('id', assetId);
      if (error) throw new Error(error.message);
      if (paths.length > 0) {
        await removeStoragePathsWithQuotaAccount({
          paths,
          ownerUserIdHint,
        });
      }
      return;
    }

    const db = readLocalDb();
    db.mediaAssets = (db.mediaAssets || []).filter((a) => a.id !== assetId);
    writeLocalDb(db);
    if (paths.length > 0) {
      await removeStoragePathsWithQuotaAccount({
        paths,
        ownerUserIdHint,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Templates, Favorites, Search & Recently Opened
  // ---------------------------------------------------------------------------
  async listTemplates(userId?: string): Promise<PlatformTemplate[]> {
    if (!userId) {
      return SYSTEM_TEMPLATES;
    }
    const sb = getSupabaseAdminClient();
    let custom: PlatformTemplate[] = [];
    if (sb && isUuidString(userId)) {
      try {
        const { data } = await sb
          .from('platform_templates')
          .select('*')
          .eq('owner_user_id', userId)
          .eq('is_system', false)
          .order('created_at', { ascending: false });
        custom = (data || []) as PlatformTemplate[];
      } catch {
        custom = [];
      }
    } else if (!sb) {
      const db = readLocalDb();
      custom = ((db.customTemplates || []) as unknown as PlatformTemplate[]).filter(
        (t) => t.owner_user_id === userId
      );
    }
    return [...custom, ...SYSTEM_TEMPLATES];
  }

  async createCustomTemplate(
    user: UserProfile,
    input: {
      name: string;
      category: TemplateCategory;
      description?: string;
      theme_id: ThemeId;
      supported_types?: ExperienceType[];
      design_config?: Record<string, unknown>;
      preview_image?: string;
    }
  ): Promise<PlatformTemplate> {
    const now = new Date().toISOString();
    const ownerUuid = user.id !== 'env-admin' ? user.id : null;
    const tpl: PlatformTemplate = {
      id: crypto.randomUUID(),
      slug: `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`,
      name: input.name.trim(),
      category: input.category,
      description: (input.description || '').trim(),
      supported_types: input.supported_types || ['calendar', 'memory_wall', 'custom'],
      theme_id: getThemePreset(input.theme_id).id,
      preview_image: input.preview_image || '/src/assets/images/exp_memory_wall_1796465956584.webp',
      design_config: input.design_config || {},
      is_premium: false,
      is_system: false,
      owner_user_id: ownerUuid,
      created_at: now,
    };

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { error } = await sb.from('platform_templates').insert({
        id: tpl.id,
        slug: tpl.slug,
        name: tpl.name,
        category: tpl.category,
        description: tpl.description,
        supported_types: tpl.supported_types,
        theme_id: tpl.theme_id,
        preview_image: tpl.preview_image,
        design_config: tpl.design_config,
        is_premium: false,
        is_system: false,
        owner_user_id: ownerUuid,
      });
      if (error) throw new Error(error.message);
      return tpl;
    }
    const db = readLocalDb();
    db.customTemplates = [tpl as unknown as Record<string, unknown>, ...(db.customTemplates || [])];
    writeLocalDb(db);
    return tpl;
  }

  async listFavorites(userId: string): Promise<FavoriteRecord[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data } = await sb
          .from('favorites')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });
        return (data || []) as FavoriteRecord[];
      } catch {
        return [];
      }
    }
    const db = readLocalDb();
    return ((db.favorites || []) as unknown as FavoriteRecord[]).filter((f) => f.user_id === userId);
  }

  async toggleFavorite(
    user: UserProfile,
    input: {
      resource_type: ResourceType;
      resource_id: string;
      entry_id?: string | null;
      title_snapshot: string;
      subtitle_snapshot?: string;
      preview_url?: string | null;
    }
  ): Promise<{ favorited: boolean; favorite?: FavoriteRecord }> {
    const access = await this.canAccessResource(user, input.resource_type, input.resource_id);
    if (!access.allowed) {
      throw new Error('Forbidden: you do not have access to bookmark this resource.');
    }
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      let query = sb
        .from('favorites')
        .select('*')
        .eq('user_id', user.id)
        .eq('resource_type', input.resource_type)
        .eq('resource_id', input.resource_id);
      if (input.entry_id) query = query.eq('entry_id', input.entry_id);
      else query = query.is('entry_id', null);
      const { data: existing } = await query.maybeSingle();
      if (existing) {
        await sb.from('favorites').delete().eq('id', existing.id);
        return { favorited: false };
      }
      const row = {
        id: crypto.randomUUID(),
        user_id: user.id,
        resource_type: input.resource_type,
        resource_id: input.resource_id,
        entry_id: input.entry_id || null,
        title_snapshot: input.title_snapshot,
        subtitle_snapshot: input.subtitle_snapshot || '',
        preview_url: input.preview_url || null,
      };
      const { data, error } = await sb.from('favorites').insert(row).select('*').single();
      if (error) throw new Error(error.message);
      return { favorited: true, favorite: data as FavoriteRecord };
    }

    const db = readLocalDb();
    const favs = (db.favorites || []) as unknown as FavoriteRecord[];
    const idx = favs.findIndex(
      (f) =>
        f.user_id === user.id &&
        f.resource_type === input.resource_type &&
        f.resource_id === input.resource_id &&
        (f.entry_id || null) === (input.entry_id || null)
    );
    if (idx >= 0) {
      favs.splice(idx, 1);
      db.favorites = favs as unknown as Array<Record<string, unknown>>;
      writeLocalDb(db);
      return { favorited: false };
    }
    const created: FavoriteRecord = {
      id: crypto.randomUUID(),
      user_id: user.id,
      resource_type: input.resource_type,
      resource_id: input.resource_id,
      entry_id: input.entry_id || null,
      title_snapshot: input.title_snapshot,
      subtitle_snapshot: input.subtitle_snapshot || '',
      preview_url: input.preview_url || null,
      created_at: now,
    };
    db.favorites = [
      created as unknown as Record<string, unknown>,
      ...favs.map((f) => f as unknown as Record<string, unknown>),
    ];
    writeLocalDb(db);
    return { favorited: true, favorite: created };
  }

  async searchAccessibleMemories(
    user: UserProfile,
    filters: {
      q?: string;
      resourceType?: ResourceType | 'all';
      category?: string;
      from?: string;
      to?: string;
      sort?: 'newest' | 'oldest' | 'title';
    }
  ): Promise<SearchResultItem[]> {
    const q = (filters.q || '').trim().toLowerCase();
    const category = (filters.category || '').trim().toLowerCase();
    const results: SearchResultItem[] = [];

    const [calendars, walls, exps] = await Promise.all([
      repository.listUserCalendars(user),
      repository.listUserMemoryWalls(user),
      this.listUserExperiences(user),
    ]);

    if (!filters.resourceType || filters.resourceType === 'all' || filters.resourceType === 'calendar') {
      for (const cal of calendars) {
        const matchesCal =
          !q ||
          cal.calendar_title.toLowerCase().includes(q) ||
          (cal.description || '').toLowerCase().includes(q) ||
          (cal.baby_name || '').toLowerCase().includes(q);
        if (matchesCal && !category) {
          results.push({
            resource_type: 'calendar',
            resource_id: cal.id,
            title: cal.calendar_title,
            description: cal.description || `Advent Calendar ${cal.calendar_year}`,
            date: String(cal.updated_at || '').slice(0, 10),
            preview_url: cal.cover_url || null,
            resource_title: cal.calendar_title,
            experience_type: 'calendar',
          });
        }
        // Only index day entries if editor OR unlocked & published!
        const settings = await repository.getCalendarSettings(cal.id).catch(() => null);
        if (settings) {
          const days = await repository.getAdminDays(cal.id).catch(() => []);
          for (const d of days) {
            const unlocked =
              cal.can_edit_content ||
              (isDateUnlocked(d.scheduled_date, settings.timezone) &&
                (d.status === 'published' || d.status === 'scheduled'));
            if (!unlocked) continue;
            if (!d.photo_title && !d.message && !d.caption) continue;
            const text = `${d.photo_title} ${d.message} ${d.caption}`.toLowerCase();
            if ((!q || text.includes(q)) && !category) {
              results.push({
                resource_type: 'calendar',
                resource_id: cal.id,
                entry_id: d.id,
                title: d.photo_title || `Day ${d.day_number}`,
                description: d.message || d.caption || '',
                date: d.scheduled_date,
                preview_url: d.thumbnail_url || d.photo_url || null,
                resource_title: cal.calendar_title,
                experience_type: 'calendar',
              });
            }
          }
        }
      }
    }

    if (!filters.resourceType || filters.resourceType === 'all' || filters.resourceType === 'memory_wall') {
      for (const wall of [...walls.owned, ...walls.shared]) {
        const detail = await repository.getMemoryWallDetail(wall.id, user, false).catch(() => null);
        if (!detail || detail.requires_access) continue;
        const matchesWall =
          !q ||
          wall.title.toLowerCase().includes(q) ||
          wall.description.toLowerCase().includes(q);
        if (matchesWall && !category) {
          results.push({
            resource_type: 'memory_wall',
            resource_id: wall.id,
            title: wall.title,
            description: wall.description || 'Collaborative Memory Wall',
            date: String(wall.updated_at || '').slice(0, 10),
            preview_url: wall.cover_url || null,
            resource_title: wall.title,
            experience_type: 'memory_wall',
          });
        }
        for (const e of detail.entries) {
          const cats = (e.categories || []).map((c) => c.toLowerCase());
          if (category && !cats.includes(category)) continue;
          const text = `${e.title} ${e.caption} ${e.description} ${e.location || ''} ${(e.people_tags || []).join(' ')}`.toLowerCase();
          if (!q || text.includes(q)) {
            results.push({
              resource_type: 'memory_wall',
              resource_id: wall.id,
              entry_id: e.id,
              title: e.title || e.caption || 'Memory',
              description: e.description || e.caption || '',
              date: e.entry_date,
              category: e.categories?.[0],
              preview_url: e.thumbnail_url || e.photo_url || null,
              resource_title: wall.title,
              experience_type: 'memory_wall',
            });
          }
        }
      }
    }

    if (!filters.resourceType || filters.resourceType === 'all' || filters.resourceType === 'experience') {
      for (const exp of [...exps.owned, ...exps.shared]) {
        const matchesExp =
          !q ||
          exp.title.toLowerCase().includes(q) ||
          exp.subtitle.toLowerCase().includes(q) ||
          exp.description.toLowerCase().includes(q);
        if (matchesExp && !category) {
          results.push({
            resource_type: 'experience',
            resource_id: exp.id,
            title: exp.title,
            description: exp.subtitle || exp.description,
            date: String(exp.event_date || exp.updated_at || '').slice(0, 10),
            preview_url: exp.cover_url || null,
            resource_title: exp.title,
            experience_type: exp.experience_type,
          });
        }
        // Strictly omit entries for locked/pre-open Time Capsules!
        if (exp.is_capsule_locked || (exp.experience_type === 'time_capsule' && exp.capsule_status !== 'opened' && exp.capsule_status !== 'draft')) {
          continue;
        }
        const detail = await this.getExperienceDetail(exp.id, user, false).catch(() => null);
        if (!detail) continue;
        for (const entry of detail.entries) {
          const cats = (entry.categories || []).map((c) => c.toLowerCase());
          if (category && !cats.includes(category)) continue;
          const text = `${entry.title} ${entry.caption} ${entry.body} ${entry.location || ''}`.toLowerCase();
          if (!q || text.includes(q)) {
            results.push({
              resource_type: 'experience',
              resource_id: exp.id,
              entry_id: entry.id,
              title: entry.title || entry.caption || 'Chapter Entry',
              description: entry.body || entry.caption || '',
              date: entry.entry_date,
              category: entry.categories?.[0],
              preview_url: entry.thumbnail_url || entry.photo_url || null,
              resource_title: exp.title,
              experience_type: exp.experience_type,
            });
          }
        }
      }
    }

    const filtered = results.filter((item) => {
      if (filters.from && item.date < filters.from) return false;
      if (filters.to && item.date > filters.to) return false;
      return true;
    });

    if (filters.sort === 'oldest') {
      filtered.sort((a, b) => a.date.localeCompare(b.date));
    } else if (filters.sort === 'title') {
      filtered.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      filtered.sort((a, b) => b.date.localeCompare(a.date));
    }
    return filtered.slice(0, 100);
  }

  // ---------------------------------------------------------------------------
  // Comments, Reactions & Approval Queue
  // ---------------------------------------------------------------------------
  async getCommentTarget(
    commentId: string
  ): Promise<{ resource_type: ResourceType; resource_id: string } | null> {
    if (!commentId) return null;
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data } = await sb
        .from('resource_comments')
        .select('resource_type, resource_id')
        .eq('id', commentId)
        .maybeSingle();
      if (!data) return null;
      return {
        resource_type: data.resource_type as ResourceType,
        resource_id: data.resource_id,
      };
    }
    const db = readLocalDb();
    const existing = ((db.comments || []) as unknown as ResourceCommentRecord[]).find(
      (c) => c.id === commentId
    );
    if (!existing) return null;
    return {
      resource_type: existing.resource_type,
      resource_id: existing.resource_id,
    };
  }

  async listComments(
    user: UserProfile | null,
    resourceType: ResourceType,
    resourceId: string,
    entryId?: string | null,
    hasInviteSession = false,
    guestActor: { memberId: string; memberName: string; calendarId: string } | null = null
  ): Promise<{ comments: ResourceCommentRecord[]; reactions: ResourceReactionSummary[] }> {
    const scopedInvite =
      hasInviteSession ||
      Boolean(!user && guestActor && resourceType === 'calendar' && guestActor.calendarId === resourceId);
    const access = await this.canAccessResource(user, resourceType, resourceId, scopedInvite);
    if (!access.allowed || access.capsuleLocked) {
      throw new Error('Forbidden: access denied or capsule sealed.');
    }

    const sb = getSupabaseAdminClient();
    let comments: ResourceCommentRecord[] = [];
    let rawReactions: Array<{ user_id: string | null; member_id?: string | null; reaction_type: string }> = [];

    if (sb) {
      let cQuery = sb
        .from('resource_comments')
        .select('*')
        .eq('resource_type', resourceType)
        .eq('resource_id', resourceId)
        .order('created_at', { ascending: true });
      let rQuery = sb
        .from('resource_reactions')
        .select('user_id, member_id, reaction_type')
        .eq('resource_type', resourceType)
        .eq('resource_id', resourceId);
      if (entryId) {
        cQuery = cQuery.eq('entry_id', entryId);
        rQuery = rQuery.eq('entry_id', entryId);
      } else {
        cQuery = cQuery.is('entry_id', null);
        rQuery = rQuery.is('entry_id', null);
      }
      const [cRes, rRes] = await Promise.all([cQuery, rQuery]);
      comments = (cRes.data || []) as ResourceCommentRecord[];
      rawReactions = (rRes.data || []) as Array<{
        user_id: string | null;
        member_id?: string | null;
        reaction_type: string;
      }>;
    } else {
      const db = readLocalDb();
      comments = ((db.comments || []) as unknown as ResourceCommentRecord[]).filter(
        (c) =>
          c.resource_type === resourceType &&
          c.resource_id === resourceId &&
          (entryId ? c.entry_id === entryId : !c.entry_id)
      );
      rawReactions = (
        (db.reactions || []) as unknown as Array<{
          resource_type: ResourceType;
          resource_id: string;
          entry_id?: string | null;
          user_id: string | null;
          member_id?: string | null;
          reaction_type: string;
        }>
      ).filter(
        (r) =>
          r.resource_type === resourceType &&
          r.resource_id === resourceId &&
          (entryId ? r.entry_id === entryId : !r.entry_id)
      );
    }

    const reactionMap = new Map<string, { count: number; userReacted: boolean }>();
    for (const r of rawReactions) {
      const prev = reactionMap.get(r.reaction_type) || { count: 0, userReacted: false };
      const matchesActor =
        Boolean(user && r.user_id === user.id) ||
        Boolean(
          !user &&
            guestActor &&
            resourceType === 'calendar' &&
            guestActor.calendarId === resourceId &&
            r.member_id &&
            r.member_id === guestActor.memberId
        );
      reactionMap.set(r.reaction_type, {
        count: prev.count + 1,
        userReacted: prev.userReacted || matchesActor,
      });
    }

    const reactions: ResourceReactionSummary[] = Array.from(reactionMap.entries()).map(
      ([reaction_type, v]) => ({
        reaction_type,
        count: v.count,
        user_reacted: v.userReacted,
      })
    );

    return { comments, reactions };
  }

  async addComment(
    user: UserProfile | null,
    input: {
      resource_type: ResourceType;
      resource_id: string;
      entry_id?: string | null;
      body: string;
    },
    guestActor: { memberId: string; memberName: string; calendarId: string } | null = null
  ): Promise<ResourceCommentRecord> {
    const isGuestCalendar = Boolean(
      !user && guestActor && input.resource_type === 'calendar' && guestActor.calendarId === input.resource_id
    );
    if (!user && !isGuestCalendar) {
      throw new Error('Forbidden: you do not have access to comment on this memory.');
    }

    const access = await this.canAccessResource(
      user,
      input.resource_type,
      input.resource_id,
      isGuestCalendar
    );
    if (!access.allowed || access.capsuleLocked) {
      throw new Error('Forbidden: you do not have access to comment on this memory.');
    }
    if (!access.commentsEnabled) {
      throw new Error('Comments are disabled for this experience.');
    }
    const cleanBody = input.body.trim();
    if (!cleanBody) throw new Error('Comment cannot be empty.');
    const now = new Date().toISOString();
    const authorName = user
      ? user.full_name?.trim() || user.email
      : guestActor!.memberName.trim() || 'Family Member';
    const record: ResourceCommentRecord = {
      id: crypto.randomUUID(),
      resource_type: input.resource_type,
      resource_id: input.resource_id,
      entry_id: input.entry_id || null,
      author_user_id: user ? (user.id !== 'env-admin' ? user.id : null) : null,
      author_member_id: isGuestCalendar ? guestActor!.memberId : null,
      author_name: authorName,
      body: cleanBody,
      created_at: now,
      updated_at: now,
    };

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('resource_comments')
        .insert({
          id: record.id,
          resource_type: record.resource_type,
          resource_id: record.resource_id,
          entry_id: record.entry_id,
          author_user_id: record.author_user_id,
          author_member_id: record.author_member_id,
          author_name: record.author_name,
          body: record.body,
        })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to save comment');
      await this.notifyResourceOwnerOfComment(
        user,
        authorName,
        input.resource_type,
        input.resource_id,
        cleanBody
      );
      return data as ResourceCommentRecord;
    }

    const db = readLocalDb();
    db.comments = [...(db.comments || []), record as unknown as Record<string, unknown>];
    writeLocalDb(db);
    await this.notifyResourceOwnerOfComment(
      user,
      authorName,
      input.resource_type,
      input.resource_id,
      cleanBody
    );
    return record;
  }

  private async notifyResourceOwnerOfComment(
    actor: UserProfile | null,
    actorName: string,
    resourceType: ResourceType,
    resourceId: string,
    preview: string
  ): Promise<void> {
    try {
      let ownerId: string | null = null;
      let title = 'Memory';
      if (resourceType === 'calendar') {
        const cal = await repository.getCalendarSettings(resourceId);
        ownerId = cal.owner_user_id || cal.owner_id || null;
        title = cal.calendar_title;
      } else if (resourceType === 'memory_wall' && actor) {
        const detail = await repository.getMemoryWallDetail(resourceId, actor, false);
        ownerId = detail.wall.owner_user_id || null;
        title = detail.wall.title;
      } else {
        const exp = await this.getInternalExperience(resourceId);
        ownerId = exp.owner_user_id || null;
        title = exp.title;
      }
      if (ownerId && ownerId !== actor?.id) {
        await this.emitNotification(ownerId, {
          event_type: 'comment',
          title: `New comment in ${title}`,
          body: `${actorName}: "${preview.slice(0, 90)}"`,
          resource_type: resourceType,
          resource_id: resourceId,
        });
      }
    } catch {
      // non-fatal
    }
  }

  async deleteComment(
    user: UserProfile | null,
    commentId: string,
    guestActor: { memberId: string; memberName: string; calendarId: string } | null = null
  ): Promise<void> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: existing } = await sb
        .from('resource_comments')
        .select('*')
        .eq('id', commentId)
        .maybeSingle();
      if (!existing) throw new Error('Comment not found.');
      const isGuestCalendar = Boolean(
        !user &&
          guestActor &&
          existing.resource_type === 'calendar' &&
          existing.resource_id === guestActor.calendarId
      );
      const access = await this.canAccessResource(
        user,
        existing.resource_type as ResourceType,
        existing.resource_id,
        isGuestCalendar
      );
      if (!access.allowed) {
        throw new Error('Forbidden: access denied.');
      }
      const isUserAuthor = Boolean(user && existing.author_user_id && existing.author_user_id === user.id);
      const isGuestAuthor = Boolean(
        isGuestCalendar &&
          guestActor &&
          existing.author_member_id &&
          existing.author_member_id === guestActor.memberId
      );
      const isModerator = Boolean(user && (access.role === 'owner' || user.role === 'admin'));
      if (!isUserAuthor && !isGuestAuthor && !isModerator) {
        throw new Error('Forbidden: only the comment author or resource owner can delete comments.');
      }
      await sb.from('resource_comments').delete().eq('id', commentId);
      return;
    }

    const db = readLocalDb();
    const existing = ((db.comments || []) as unknown as ResourceCommentRecord[]).find(
      (c) => c.id === commentId
    );
    if (!existing) throw new Error('Comment not found.');
    const isGuestCalendar = Boolean(
      !user &&
        guestActor &&
        existing.resource_type === 'calendar' &&
        existing.resource_id === guestActor.calendarId
    );
    const access = await this.canAccessResource(
      user,
      existing.resource_type,
      existing.resource_id,
      isGuestCalendar
    );
    if (!access.allowed) {
      throw new Error('Forbidden: access denied.');
    }
    const isUserAuthor = Boolean(user && existing.author_user_id && existing.author_user_id === user.id);
    const isGuestAuthor = Boolean(
      isGuestCalendar &&
        guestActor &&
        existing.author_member_id &&
        existing.author_member_id === guestActor.memberId
    );
    const isModerator = Boolean(user && (access.role === 'owner' || user.role === 'admin'));
    if (!isUserAuthor && !isGuestAuthor && !isModerator) {
      throw new Error('Forbidden: only the comment author or resource owner can delete comments.');
    }
    db.comments = (db.comments || []).filter((c) => c.id !== commentId);
    writeLocalDb(db);
  }

  async toggleReaction(
    user: UserProfile | null,
    input: {
      resource_type: ResourceType;
      resource_id: string;
      entry_id?: string | null;
      reaction_type: string;
    },
    guestActor: { memberId: string; memberName: string; calendarId: string } | null = null
  ): Promise<ResourceReactionSummary[]> {
    const isGuestCalendar = Boolean(
      !user && guestActor && input.resource_type === 'calendar' && guestActor.calendarId === input.resource_id
    );
    if (!user && !isGuestCalendar) {
      throw new Error('Forbidden: access denied.');
    }
    const access = await this.canAccessResource(
      user,
      input.resource_type,
      input.resource_id,
      isGuestCalendar
    );
    if (!access.allowed || access.capsuleLocked) {
      throw new Error('Forbidden: access denied.');
    }
    if (!access.reactionsEnabled) {
      throw new Error('Reactions are disabled for this experience.');
    }

    const cleanType = input.reaction_type.trim().slice(0, 24) || 'heart';
    const reactorName = user
      ? user.full_name?.trim() || user.email
      : guestActor!.memberName.trim() || 'Family Member';
    const sb = getSupabaseAdminClient();
    if (sb) {
      let query = sb
        .from('resource_reactions')
        .select('id')
        .eq('resource_type', input.resource_type)
        .eq('resource_id', input.resource_id)
        .eq('reaction_type', cleanType);
      if (user) {
        query = query.eq('user_id', user.id);
      } else {
        query = query.eq('member_id', guestActor!.memberId);
      }
      if (input.entry_id) query = query.eq('entry_id', input.entry_id);
      else query = query.is('entry_id', null);
      const { data: existing } = await query.maybeSingle();
      if (existing) {
        await sb.from('resource_reactions').delete().eq('id', existing.id);
      } else {
        const { error: insertErr } = await sb.from('resource_reactions').insert({
          id: crypto.randomUUID(),
          resource_type: input.resource_type,
          resource_id: input.resource_id,
          entry_id: input.entry_id || null,
          user_id: user ? (user.id !== 'env-admin' ? user.id : null) : null,
          member_id: isGuestCalendar ? guestActor!.memberId : null,
          reactor_name: reactorName,
          reaction_type: cleanType,
        });
        if (insertErr) throw new Error(insertErr.message || 'Failed to save reaction');
      }
      const res = await this.listComments(
        user,
        input.resource_type,
        input.resource_id,
        input.entry_id,
        isGuestCalendar,
        guestActor
      );
      return res.reactions;
    }

    const db = readLocalDb();
    const list = (db.reactions || []) as Array<Record<string, unknown>>;
    const idx = list.findIndex(
      (r) =>
        r.resource_type === input.resource_type &&
        r.resource_id === input.resource_id &&
        (r.entry_id || null) === (input.entry_id || null) &&
        r.reaction_type === cleanType &&
        (user ? r.user_id === user.id : r.member_id === guestActor!.memberId)
    );
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push({
        id: crypto.randomUUID(),
        resource_type: input.resource_type,
        resource_id: input.resource_id,
        entry_id: input.entry_id || null,
        user_id: user ? user.id : null,
        member_id: isGuestCalendar ? guestActor!.memberId : null,
        reactor_name: reactorName,
        reaction_type: cleanType,
        created_at: new Date().toISOString(),
      });
    }
    db.reactions = list;
    writeLocalDb(db);
    const res = await this.listComments(
      user,
      input.resource_type,
      input.resource_id,
      input.entry_id,
      isGuestCalendar,
      guestActor
    );
    return res.reactions;
  }

  async listPendingApprovals(user: UserProfile): Promise<
    Array<{
      resource_type: 'memory_wall' | 'experience';
      resource_id: string;
      resource_title: string;
      entry_id: string;
      title: string;
      author_name: string;
      created_at: string;
    }>
  > {
    const [walls, exps] = await Promise.all([
      repository.listUserMemoryWalls(user),
      this.listUserExperiences(user),
    ]);
    const items: Array<{
      resource_type: 'memory_wall' | 'experience';
      resource_id: string;
      resource_title: string;
      entry_id: string;
      title: string;
      author_name: string;
      created_at: string;
    }> = [];

    for (const w of [...walls.owned, ...walls.shared]) {
      if (!w.can_edit_content) continue;
      const detail = await repository.getMemoryWallDetail(w.id, user, false).catch(() => null);
      if (!detail) continue;
      for (const e of detail.entries) {
        if (e.approval_status === 'pending') {
          items.push({
            resource_type: 'memory_wall',
            resource_id: w.id,
            resource_title: w.title,
            entry_id: e.id,
            title: e.title || e.caption || 'Submitted Memory',
            author_name: e.author_name || 'Family Contributor',
            created_at: e.created_at,
          });
        }
      }
    }

    for (const ex of [...exps.owned, ...exps.shared]) {
      if (!ex.can_edit_content || ex.is_capsule_locked) continue;
      const detail = await this.getExperienceDetail(ex.id, user, false).catch(() => null);
      if (!detail) continue;
      for (const e of detail.entries) {
        if (e.approval_status === 'pending') {
          items.push({
            resource_type: 'experience',
            resource_id: ex.id,
            resource_title: ex.title,
            entry_id: e.id,
            title: e.title || e.caption || 'Submitted Entry',
            author_name: e.author_name || 'Family Contributor',
            created_at: e.created_at,
          });
        }
      }
    }
    return items.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  // ---------------------------------------------------------------------------
  // Family Moments Calendar (`family_events`)
  // ---------------------------------------------------------------------------
  async listFamilyEvents(user: UserProfile): Promise<FamilyEventRecord[]> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data } = await sb.from('family_events').select('*').order('event_date', { ascending: true });
        return ((data || []) as FamilyEventRecord[])
          .filter(
            (ev) =>
              user.role === 'admin' ||
              ev.owner_user_id === user.id ||
              (Array.isArray(ev.shared_with_user_ids) && ev.shared_with_user_ids.includes(user.id))
          )
          .map((ev) => ({ ...ev, is_owner: ev.owner_user_id === user.id }));
      } catch {
        return [];
      }
    }
    const db = readLocalDb();
    return ((db.familyEvents || []) as unknown as FamilyEventRecord[])
      .filter(
        (ev) =>
          user.role === 'admin' ||
          ev.owner_user_id === user.id ||
          (Array.isArray(ev.shared_with_user_ids) && ev.shared_with_user_ids.includes(user.id))
      )
      .sort((a, b) => a.event_date.localeCompare(b.event_date))
      .map((ev) => ({ ...ev, is_owner: ev.owner_user_id === user.id }));
  }

  async createFamilyEvent(
    user: UserProfile,
    input: {
      title: string;
      event_type?: FamilyEventRecord['event_type'];
      event_date: string;
      recurring_yearly?: boolean;
      notes?: string;
      shared_with_user_ids?: string[];
      linked_resource_type?: ResourceType | null;
      linked_resource_id?: string | null;
      reminder_enabled?: boolean;
    }
  ): Promise<FamilyEventRecord> {
    const now = new Date().toISOString();
    const record: FamilyEventRecord = {
      id: crypto.randomUUID(),
      owner_user_id: user.id,
      title: input.title.trim(),
      event_type: input.event_type || 'family_event',
      event_date: input.event_date,
      recurring_yearly: input.recurring_yearly !== false,
      notes: (input.notes || '').trim(),
      shared_with_user_ids: Array.isArray(input.shared_with_user_ids) ? input.shared_with_user_ids : [],
      linked_resource_type: input.linked_resource_type || null,
      linked_resource_id: input.linked_resource_id || null,
      reminder_enabled: input.reminder_enabled !== false,
      is_owner: true,
      created_at: now,
    };

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('family_events')
        .insert({
          id: record.id,
          owner_user_id: record.owner_user_id,
          title: record.title,
          event_type: record.event_type,
          event_date: record.event_date,
          recurring_yearly: record.recurring_yearly,
          notes: record.notes,
          shared_with_user_ids: record.shared_with_user_ids,
          linked_resource_type: record.linked_resource_type,
          linked_resource_id: record.linked_resource_id,
          reminder_enabled: record.reminder_enabled,
        })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to save family event');
      return { ...(data as FamilyEventRecord), is_owner: true };
    }

    const db = readLocalDb();
    db.familyEvents = [...(db.familyEvents || []), record as unknown as Record<string, unknown>];
    writeLocalDb(db);
    return record;
  }

  async updateFamilyEvent(
    user: UserProfile,
    eventId: string,
    updates: Partial<FamilyEventRecord>
  ): Promise<FamilyEventRecord> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: existing } = await sb.from('family_events').select('*').eq('id', eventId).maybeSingle();
      if (!existing) throw new Error('Event not found.');
      if (existing.owner_user_id !== user.id && user.role !== 'admin') {
        throw new Error('Forbidden: only the creator can update this family event.');
      }
      const patch: Record<string, unknown> = {};
      if (updates.title !== undefined) patch.title = updates.title.trim();
      if (updates.event_type !== undefined) patch.event_type = updates.event_type;
      if (updates.event_date !== undefined) patch.event_date = updates.event_date;
      if (updates.recurring_yearly !== undefined) patch.recurring_yearly = updates.recurring_yearly;
      if (updates.notes !== undefined) patch.notes = updates.notes;
      if (updates.reminder_enabled !== undefined) patch.reminder_enabled = updates.reminder_enabled;
      if (updates.shared_with_user_ids !== undefined) {
        patch.shared_with_user_ids = updates.shared_with_user_ids;
      }
      const { data, error } = await sb
        .from('family_events')
        .update(patch)
        .eq('id', eventId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to update event');
      return { ...(data as FamilyEventRecord), is_owner: true };
    }

    const db = readLocalDb();
    const ev = ((db.familyEvents || []) as unknown as FamilyEventRecord[]).find((x) => x.id === eventId);
    if (!ev) throw new Error('Event not found.');
    if (ev.owner_user_id !== user.id && user.role !== 'admin') {
      throw new Error('Forbidden: only the creator can update this family event.');
    }
    Object.assign(ev, updates);
    writeLocalDb(db);
    return { ...ev, is_owner: true };
  }

  async deleteFamilyEvent(user: UserProfile, eventId: string): Promise<void> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: existing } = await sb.from('family_events').select('owner_user_id').eq('id', eventId).maybeSingle();
      if (!existing) throw new Error('Event not found.');
      if (existing.owner_user_id !== user.id && user.role !== 'admin') {
        throw new Error('Forbidden: only the creator can delete this event.');
      }
      await sb.from('family_events').delete().eq('id', eventId);
      return;
    }
    const db = readLocalDb();
    const ev = ((db.familyEvents || []) as unknown as FamilyEventRecord[]).find((x) => x.id === eventId);
    if (!ev) throw new Error('Event not found.');
    if (ev.owner_user_id !== user.id && user.role !== 'admin') {
      throw new Error('Forbidden: only the creator can delete this event.');
    }
    db.familyEvents = (db.familyEvents || []).filter((x) => x.id !== eventId);
    writeLocalDb(db);
  }

  // ---------------------------------------------------------------------------
  // Notifications & Preferences
  // ---------------------------------------------------------------------------
  async emitNotification(
    userId: string,
    payload: {
      event_type: NotificationRecord['event_type'];
      title: string;
      body: string;
      resource_type?: ResourceType | null;
      resource_id?: string | null;
    }
  ): Promise<void> {
    if (!userId || userId === 'env-admin') return;
    const now = new Date().toISOString();
    const prefs = await this.getNotificationPreferences(userId);
    if (payload.event_type === 'comment' && !prefs.comments) return;
    if (payload.event_type === 'invitation' && !prefs.invites) return;
    if ((payload.event_type === 'contribution' || payload.event_type === 'approval_request') && !prefs.contributions) return;

    const note: NotificationRecord = {
      id: crypto.randomUUID(),
      user_id: userId,
      event_type: payload.event_type,
      title: payload.title,
      body: payload.body,
      resource_type: payload.resource_type || null,
      resource_id: payload.resource_id || null,
      is_read: false,
      created_at: now,
    };

    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const cutoffIso = new Date(Date.now() - 60_000).toISOString();
        const { data: recentDup } = await sb
          .from('notifications')
          .select('id')
          .eq('user_id', userId)
          .eq('event_type', payload.event_type)
          .eq('title', payload.title)
          .gte('created_at', cutoffIso)
          .limit(1);
        if (recentDup && recentDup.length > 0) {
          return;
        }
        await sb.from('notifications').insert({
          id: note.id,
          user_id: note.user_id,
          event_type: note.event_type,
          title: note.title,
          body: note.body,
          resource_type: note.resource_type,
          resource_id: note.resource_id,
          is_read: false,
        });
      } catch {
        // ignore non-fatal notification insert errors
      }
      return;
    }

    const db = readLocalDb();
    const cutoffMs = Date.now() - 60_000;
    const hasRecentDup = ((db.notifications || []) as unknown as NotificationRecord[]).some(
      (existing) =>
        existing.user_id === userId &&
        existing.event_type === payload.event_type &&
        existing.title === payload.title &&
        (existing.resource_id || null) === (payload.resource_id || null) &&
        new Date(existing.created_at).getTime() >= cutoffMs
    );
    if (hasRecentDup) return;
    db.notifications = [
      note as unknown as Record<string, unknown>,
      ...(db.notifications || []),
    ].slice(0, 200);
    writeLocalDb(db);
  }

  async listNotifications(userId: string): Promise<{
    notifications: NotificationRecord[];
    unreadCount: number;
    preferences: NotificationPreferences;
  }> {
    const preferences = await this.getNotificationPreferences(userId);
    const sb = getSupabaseAdminClient();
    if (sb && userId !== 'env-admin') {
      try {
        const { data } = await sb
          .from('notifications')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(50);
        const list = (data || []) as NotificationRecord[];
        return {
          notifications: list,
          unreadCount: list.filter((n) => !n.is_read).length,
          preferences,
        };
      } catch {
        return { notifications: [], unreadCount: 0, preferences };
      }
    }
    const db = readLocalDb();
    const list = ((db.notifications || []) as unknown as NotificationRecord[])
      .filter((n) => n.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 50);
    return {
      notifications: list,
      unreadCount: list.filter((n) => !n.is_read).length,
      preferences,
    };
  }

  async markNotificationsRead(userId: string, ids?: string[]): Promise<void> {
    const sb = getSupabaseAdminClient();
    if (sb && userId !== 'env-admin') {
      try {
        let query = sb.from('notifications').update({ is_read: true }).eq('user_id', userId);
        if (Array.isArray(ids) && ids.length > 0) query = query.in('id', ids);
        await query;
      } catch {
        // ignore
      }
      return;
    }
    const db = readLocalDb();
    const list = (db.notifications || []) as unknown as NotificationRecord[];
    const idSet = ids && ids.length > 0 ? new Set(ids) : null;
    for (const n of list) {
      if (n.user_id === userId && (!idSet || idSet.has(n.id))) {
        n.is_read = true;
      }
    }
    writeLocalDb(db);
  }

  async getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
    const fallback: NotificationPreferences = {
      user_id: userId,
      invites: true,
      comments: true,
      contributions: true,
      unlocks: true,
      milestones: true,
      capsules: true,
      email_digest: true,
      daily_reminder_enabled: true,
      daily_reminder_email: false,
      daily_reminder_hour: 19,
      reminder_timezone: 'UTC',
      weekly_recap_enabled: true,
      weekly_recap_email: false,
    };
    const sb = getSupabaseAdminClient();
    if (sb && userId !== 'env-admin') {
      try {
        const { data } = await sb
          .from('notification_preferences')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();
        if (data) return { ...fallback, ...(data as Partial<NotificationPreferences>) };
      } catch {
        return fallback;
      }
    }
    const db = readLocalDb();
    const saved = db.notificationPreferences?.[userId] as Partial<NotificationPreferences> | undefined;
    return saved ? { ...fallback, ...saved, user_id: userId } : fallback;
  }

  async updateNotificationPreferences(
    userId: string,
    patch: Partial<NotificationPreferences>
  ): Promise<NotificationPreferences> {
    const merged = { ...(await this.getNotificationPreferences(userId)), ...patch, user_id: userId };
    const sb = getSupabaseAdminClient();
    if (sb && userId !== 'env-admin') {
      const { error } = await sb.from('notification_preferences').upsert(merged, { onConflict: 'user_id' });
      if (error && String(error.message || '').toLowerCase().includes('column')) {
        // Fallback when migration 029 has not yet been applied to an external database
        const legacyPayload = {
          user_id: merged.user_id,
          invites: merged.invites,
          comments: merged.comments,
          contributions: merged.contributions,
          unlocks: merged.unlocks,
          milestones: merged.milestones,
          capsules: merged.capsules,
          email_digest: merged.email_digest,
        };
        await sb.from('notification_preferences').upsert(legacyPayload, { onConflict: 'user_id' });
      }
      return merged;
    }
    const db = readLocalDb();
    db.notificationPreferences = { ...(db.notificationPreferences || {}), [userId]: merged };
    writeLocalDb(db);
    return merged;
  }

  // ---------------------------------------------------------------------------
  // Entitlements, Usage, Recently Opened & Referrals
  // ---------------------------------------------------------------------------
  async getEntitlements(userId: string): Promise<EntitlementSnapshot> {
    const tier: PlanTier = 'free';
    const quotaSnap = await getUserStorageUsage(userId).catch(() => null);
    const sb = getSupabaseAdminClient();
    if (sb && userId !== 'env-admin') {
      try {
        const { data } = await sb
          .from('user_entitlements')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();
        const planTier = (data?.plan_tier as PlanTier) || tier;
        const limits = getTierLimits(planTier);
        return {
          user_id: userId,
          plan_tier: planTier,
          storage_used_bytes: quotaSnap ? quotaSnap.usedBytes : Number(data?.storage_used_bytes || 0),
          storage_limit_bytes: quotaSnap ? quotaSnap.quotaBytes : limits.storageLimit,
          exports_this_month: Number(data?.exports_this_month || 0),
          exports_limit_month: Number(data?.exports_limit_month || limits.exportLimit),
          features: computeEntitlementFeatures(planTier),
          billingActive: false,
        };
      } catch {
        // fallback below
      }
    }

    const db = readLocalDb();
    const row = db.entitlements?.[userId] as Partial<EntitlementSnapshot> | undefined;
    const planTier = (row?.plan_tier || 'free') as PlanTier;
    const limits = getTierLimits(planTier);
    return {
      user_id: userId,
      plan_tier: planTier,
      storage_used_bytes: quotaSnap ? quotaSnap.usedBytes : Number(row?.storage_used_bytes || 0),
      storage_limit_bytes: quotaSnap ? quotaSnap.quotaBytes : limits.storageLimit,
      exports_this_month: Number(row?.exports_this_month || 0),
      exports_limit_month: Number(row?.exports_limit_month || limits.exportLimit),
      features: computeEntitlementFeatures(planTier),
      billingActive: false,
    };
  }

  async recordExportUsage(userId: string): Promise<EntitlementSnapshot> {
    const current = await this.getEntitlements(userId);
    const nextCount = current.exports_this_month + 1;
    const sb = getSupabaseAdminClient();
    if (sb && userId !== 'env-admin') {
      try {
        await sb.from('user_entitlements').upsert(
          {
            user_id: userId,
            plan_tier: current.plan_tier,
            storage_used_bytes: current.storage_used_bytes,
            storage_limit_bytes: current.storage_limit_bytes,
            exports_this_month: nextCount,
            exports_limit_month: current.exports_limit_month,
          },
          { onConflict: 'user_id' }
        );
      } catch {
        // ignore
      }
      return { ...current, exports_this_month: nextCount };
    }
    const db = readLocalDb();
    const updated = { ...current, exports_this_month: nextCount };
    db.entitlements = { ...(db.entitlements || {}), [userId]: updated };
    writeLocalDb(db);
    return updated;
  }

  async loadStorageBuffer(storagePath: string | null | undefined): Promise<Buffer | null> {
    if (!storagePath) return null;
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data, error } = await sb.storage.from(getStorageBucketName()).download(storagePath);
        if (!error && data) {
          const ab = await data.arrayBuffer();
          return Buffer.from(ab);
        }
      } catch {
        // fallback to local check below
      }
    }
    try {
      const abs = resolveSafeUploadPath(storagePath);
      if (fs.existsSync(abs)) {
        return fs.readFileSync(abs);
      }
    } catch {
      return null;
    }
    return null;
  }

  async loadMediaAssetImageBuffer(assetId: string | null | undefined): Promise<Buffer | null> {
    if (!assetId) return null;
    const asset = await this.getMediaAssetRecordById(assetId);
    if (!asset || asset.media_kind !== 'image') return null;
    return this.loadStorageBuffer(asset.original_path || asset.storage_path);
  }

  recordRecentlyOpened(
    userId: string,
    resourceType: ResourceType,
    resourceId: string,
    title: string,
    subtitle?: string
  ): Array<{
    resource_type: ResourceType;
    resource_id: string;
    title: string;
    subtitle?: string;
    opened_at: string;
  }> {
    const db = readLocalDb();
    const existing = db.recentlyOpened?.[userId] || [];
    const next = [
      {
        resource_type: resourceType,
        resource_id: resourceId,
        title,
        subtitle,
        opened_at: new Date().toISOString(),
      },
      ...existing.filter(
        (x) => !(x.resource_type === resourceType && x.resource_id === resourceId)
      ),
    ].slice(0, 12);
    db.recentlyOpened = { ...(db.recentlyOpened || {}), [userId]: next };
    writeLocalDb(db);
    return next;
  }

  getRecentlyOpened(userId: string) {
    const db = readLocalDb();
    return db.recentlyOpened?.[userId] || [];
  }

  async getOrCreateReferral(user: UserProfile): Promise<{
    referral_code: string;
    total_claims: number;
  }> {
    const sb = getSupabaseAdminClient();
    if (sb && user.id !== 'env-admin') {
      const { data: existing } = await sb
        .from('referrals')
        .select('*')
        .eq('referrer_user_id', user.id)
        .limit(1);
      if (existing && existing.length > 0) {
        return {
          referral_code: existing[0].referral_code,
          total_claims: existing.filter((r) => Boolean(r.claimed_by_user_id)).length,
        };
      }
      const code = `LM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      await sb.from('referrals').insert({
        id: crypto.randomUUID(),
        referrer_user_id: user.id,
        referral_code: code,
        reward_status: 'issued',
      });
      return { referral_code: code, total_claims: 0 };
    }

    const db = readLocalDb();
    const existing = (db.referrals || []).filter((r) => r.referrer_user_id === user.id);
    if (existing.length > 0) {
      return {
        referral_code: String(existing[0].referral_code),
        total_claims: existing.filter((r) => Boolean(r.claimed_by_user_id)).length,
      };
    }
    const code = `LM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.referrals = [
      ...(db.referrals || []),
      {
        id: crypto.randomUUID(),
        referrer_user_id: user.id,
        referral_code: code,
        claimed_by_user_id: null,
        reward_status: 'issued',
        created_at: new Date().toISOString(),
      },
    ];
    writeLocalDb(db);
    return { referral_code: code, total_claims: 0 };
  }

  async claimReferral(code: string, claimingUserId: string): Promise<{ ok: boolean }> {
    const clean = code.trim().toUpperCase();
    const sb = getSupabaseAdminClient();
    if (sb && claimingUserId !== 'env-admin') {
      const { data: rows } = await sb
        .from('referrals')
        .select('*')
        .eq('referral_code', clean)
        .limit(1);
      const ref = rows?.[0];
      if (!ref) throw new Error('Referral code not found.');
      if (ref.referrer_user_id === claimingUserId) {
        throw new Error('You cannot claim your own referral code.');
      }
      await sb.from('referrals').insert({
        id: crypto.randomUUID(),
        referrer_user_id: ref.referrer_user_id,
        referral_code: `${clean}-${crypto.randomBytes(2).toString('hex')}`,
        claimed_by_user_id: claimingUserId,
        reward_status: 'claimed',
      });
      return { ok: true };
    }

    const db = readLocalDb();
    const ref = (db.referrals || []).find((r) => r.referral_code === clean);
    if (!ref) throw new Error('Referral code not found.');
    if (ref.referrer_user_id === claimingUserId) {
      throw new Error('You cannot claim your own referral code.');
    }
    db.referrals = [
      ...(db.referrals || []),
      {
        id: crypto.randomUUID(),
        referrer_user_id: ref.referrer_user_id,
        referral_code: `${clean}-${crypto.randomBytes(2).toString('hex')}`,
        claimed_by_user_id: claimingUserId,
        reward_status: 'claimed',
        created_at: new Date().toISOString(),
      },
    ];
    writeLocalDb(db);
    return { ok: true };
  }

  // ---------------------------------------------------------------------------
  // Authorized Today's Memory ("On This Day") & Recent Memories Highlights
  // ---------------------------------------------------------------------------
  async getWorkspaceHighlights(
    user: UserProfile,
    localDateInput?: string
  ): Promise<{
    todaysMemories: WorkspaceMemoryHighlightItem[];
    recentMemories: WorkspaceMemoryHighlightItem[];
  }> {
    const cleanDate =
      localDateInput && /^\d{4}-\d{2}-\d{2}$/.test(localDateInput.trim())
        ? localDateInput.trim()
        : new Date().toISOString().slice(0, 10);
    const targetMonthDay = cleanDate.slice(5, 10);
    const targetYear = Number(cleanDate.slice(0, 4));

    const [calendars, walls, exps] = await Promise.all([
      repository.listUserCalendars(user),
      repository.listUserMemoryWalls(user),
      this.listUserExperiences(user),
    ]);

    const allItems: WorkspaceMemoryHighlightItem[] = [];

    for (const cal of calendars.slice(0, 12)) {
      const settings = await repository.getCalendarSettings(cal.id).catch(() => null);
      if (!settings) continue;
      const days = await repository.getAdminDays(cal.id).catch(() => []);
      for (const d of days) {
        const unlocked =
          cal.can_edit_content ||
          (isDateUnlocked(d.scheduled_date, settings.timezone) &&
            (d.status === 'published' || d.status === 'scheduled'));
        if (!unlocked) continue;
        const hasContent = Boolean(
          d.photo_url || d.audio_url || d.video_url || d.photo_title || d.message || d.caption
        );
        if (!hasContent) continue;
        const mediaKind: WorkspaceMemoryHighlightItem['media_kind'] = d.photo_url
          ? 'image'
          : d.video_url
          ? 'video'
          : d.audio_url
          ? 'audio'
          : 'note';
        allItems.push({
          id: `cal-${cal.id}-day-${d.day_number}`,
          resource_type: 'calendar',
          resource_id: cal.id,
          resource_title: cal.calendar_title,
          entry_id: d.id,
          day_number: d.day_number,
          title: d.photo_title || `Day ${d.day_number}`,
          description: d.message || d.caption || '',
          entry_date: String(d.scheduled_date || '').slice(0, 10),
          media_kind: mediaKind,
          preview_url: d.thumbnail_url || d.photo_url || null,
          experience_type: 'calendar',
        });
      }
    }

    for (const wall of [...walls.owned, ...walls.shared].slice(0, 12)) {
      const detail = await repository.getMemoryWallDetail(wall.id, user, false).catch(() => null);
      if (!detail || detail.requires_access) continue;
      for (const e of detail.entries) {
        const mediaKind: WorkspaceMemoryHighlightItem['media_kind'] = e.photo_url
          ? 'image'
          : e.video_url
          ? 'video'
          : e.audio_url
          ? 'audio'
          : 'note';
        allItems.push({
          id: `wall-${wall.id}-entry-${e.id}`,
          resource_type: 'memory_wall',
          resource_id: wall.id,
          resource_title: wall.title,
          entry_id: e.id,
          title: e.title || e.caption || wall.title,
          description: e.description || e.caption || '',
          entry_date: String(e.entry_date || e.created_at || '').slice(0, 10),
          media_kind: mediaKind,
          preview_url: e.thumbnail_url || e.photo_url || null,
          experience_type: 'memory_wall',
        });
      }
    }

    for (const exp of [...exps.owned, ...exps.shared].slice(0, 12)) {
      // Strictly never surface locked or pre-open Time Capsule entries
      if (
        exp.is_capsule_locked ||
        (exp.experience_type === 'time_capsule' &&
          exp.capsule_status !== 'opened' &&
          exp.capsule_status !== 'draft')
      ) {
        continue;
      }
      const detail = await this.getExperienceDetail(exp.id, user, false).catch(() => null);
      if (!detail || detail.is_capsule_locked) continue;
      for (const entry of detail.entries) {
        if (entry.approval_status !== 'approved') continue;
        const mediaKind: WorkspaceMemoryHighlightItem['media_kind'] = entry.photo_url
          ? 'image'
          : entry.video_url
          ? 'video'
          : entry.audio_url
          ? 'audio'
          : 'note';
        allItems.push({
          id: `exp-${exp.id}-entry-${entry.id}`,
          resource_type: 'experience',
          resource_id: exp.id,
          resource_title: exp.title,
          entry_id: entry.id,
          title: entry.title || entry.caption || exp.title,
          description: entry.body || entry.caption || '',
          entry_date: String(entry.entry_date || entry.created_at || '').slice(0, 10),
          media_kind: mediaKind,
          preview_url: entry.thumbnail_url || entry.photo_url || null,
          experience_type: exp.experience_type,
        });
      }
    }

    const validDated = allItems.filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.entry_date));

    const todaysMemories = validDated
      .filter((item) => {
        const yr = Number(item.entry_date.slice(0, 4));
        return item.entry_date.slice(5, 10) === targetMonthDay && yr < targetYear;
      })
      .map((item) => ({
        ...item,
        years_ago: Math.max(1, targetYear - Number(item.entry_date.slice(0, 4))),
      }))
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date))
      .slice(0, 6);

    const recentMemories = [...validDated]
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date))
      .slice(0, 8);

    return { todaysMemories, recentMemories };
  }

  // ---------------------------------------------------------------------------
  // One Memory a Day (per-user atomic daily check-in & streak state)
  // ---------------------------------------------------------------------------
  private computeStreakMetrics(
    rows: Array<{ localDate: string; status: string }>,
    localDate: string
  ) {
    const milestones = [3, 7, 14, 30, 60, 100, 365];
    const addDays = (iso: string, delta: number): string => {
      const p = iso.split('-').map(Number);
      return new Date(Date.UTC(p[0], p[1] - 1, p[2]) + delta * 86_400_000).toISOString().slice(0, 10);
    };

    const byDate = new Map<string, string>();
    const completedSet = new Set<string>();
    for (const r of rows) {
      const d = String(r.localDate || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      byDate.set(d, r.status);
      if (r.status === 'completed') completedSet.add(d);
    }

    let streakCount = 0;
    let cursor = completedSet.has(localDate) ? localDate : addDays(localDate, -1);
    for (let i = 0; i < 366; i++) {
      if (!completedSet.has(cursor)) break;
      streakCount += 1;
      cursor = addDays(cursor, -1);
    }

    const sortedCompleted = Array.from(completedSet).sort();
    let bestStreakCount = 0;
    let run = 0;
    let prev = '';
    for (const d of sortedCompleted) {
      if (prev && addDays(prev, 1) === d) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreakCount) bestStreakCount = run;
      prev = d;
    }

    const nextMilestoneDays = milestones.find((m) => m > streakCount) ?? milestones[milestones.length - 1];
    const daysUntilMilestone = Math.max(0, nextMilestoneDays - streakCount);

    const last7Days: Array<{
      date: string;
      status: 'completed' | 'dismissed' | 'missed' | 'pending';
      isToday: boolean;
    }> = [];
    for (let offset = -6; offset <= 0; offset++) {
      const date = addDays(localDate, offset);
      const isToday = offset === 0;
      const raw = byDate.get(date);
      const status =
        raw === 'completed'
          ? 'completed'
          : raw === 'dismissed'
          ? 'dismissed'
          : isToday
          ? 'pending'
          : 'missed';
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

  async getDailyMemoryStatus(userId: string, localDateInput?: string): Promise<DailyMemoryStatus> {
    const cleanDate =
      localDateInput && /^\d{4}-\d{2}-\d{2}$/.test(localDateInput.trim())
        ? localDateInput.trim()
        : new Date().toISOString().slice(0, 10);

    const sb = getSupabaseAdminClient();
    if (sb && userId !== 'env-admin') {
      try {
        const { data } = await sb
          .from('daily_memory_checkins')
          .select('local_date, status, resource_type, resource_id, completed_at')
          .eq('user_id', userId)
          .order('local_date', { ascending: false })
          .limit(400);
        const rows = (data || []) as Array<{
          local_date: string;
          status: 'completed' | 'dismissed';
          resource_type?: ResourceType | null;
          resource_id?: string | null;
          completed_at?: string | null;
        }>;
        const todayRow = rows.find((r) => String(r.local_date).slice(0, 10) === cleanDate);
        const metrics = this.computeStreakMetrics(
          rows.map((r) => ({ localDate: String(r.local_date).slice(0, 10), status: r.status })),
          cleanDate
        );
        return {
          localDate: cleanDate,
          status: todayRow?.status || 'pending',
          ...metrics,
          completedAt: todayRow?.completed_at || null,
          resourceType: todayRow?.resource_type || null,
          resourceId: todayRow?.resource_id || null,
        };
      } catch {
        // fall through to default pending status if migration not yet present
      }
    }

    const db = readLocalDb();
    const rows = ((db.dailyMemoryCheckins || []) as Array<Record<string, unknown>>).filter(
      (r) => String(r.user_id || '') === userId
    );
    const todayRow = rows.find((r) => String(r.local_date || '').slice(0, 10) === cleanDate);
    const metrics = this.computeStreakMetrics(
      rows.map((r) => ({
        localDate: String(r.local_date || '').slice(0, 10),
        status: String(r.status || ''),
      })),
      cleanDate
    );
    return {
      localDate: cleanDate,
      status:
        todayRow?.status === 'completed' || todayRow?.status === 'dismissed'
          ? todayRow.status
          : 'pending',
      ...metrics,
      completedAt: (todayRow?.completed_at as string | null) || null,
      resourceType: (todayRow?.resource_type as ResourceType | null) || null,
      resourceId: (todayRow?.resource_id as string | null) || null,
    };
  }

  async upsertDailyMemoryCheckin(
    userId: string,
    payload: {
      localDate: string;
      status: 'completed' | 'dismissed';
      resourceType?: ResourceType | null;
      resourceId?: string | null;
      entryId?: string | null;
    }
  ): Promise<DailyMemoryStatus> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.localDate.trim())) {
      throw new Error('Valid localDate (YYYY-MM-DD) is required.');
    }
    const cleanDate = payload.localDate.trim();
    const nowIso = new Date().toISOString();
    const sb = getSupabaseAdminClient();

    if (sb && userId !== 'env-admin') {
      const { data: existing } = await sb
        .from('daily_memory_checkins')
        .select('id')
        .eq('user_id', userId)
        .eq('local_date', cleanDate)
        .maybeSingle();

      const patch = {
        status: payload.status,
        resource_type: payload.resourceType || null,
        resource_id: payload.resourceId || null,
        entry_id: payload.entryId || null,
        completed_at: payload.status === 'completed' ? nowIso : null,
        dismissed_at: payload.status === 'dismissed' ? nowIso : null,
        updated_at: nowIso,
      };

      if (existing?.id) {
        await sb.from('daily_memory_checkins').update(patch).eq('id', existing.id);
      } else {
        await sb.from('daily_memory_checkins').insert({
          id: crypto.randomUUID(),
          user_id: userId,
          local_date: cleanDate,
          ...patch,
          created_at: nowIso,
        });
      }
      return this.getDailyMemoryStatus(userId, cleanDate);
    }

    const db = readLocalDb();
    const list = (db.dailyMemoryCheckins || []) as Array<Record<string, unknown>>;
    const idx = list.findIndex(
      (r) => String(r.user_id || '') === userId && String(r.local_date || '').slice(0, 10) === cleanDate
    );
    const nextRecord: Record<string, unknown> = {
      id: idx >= 0 ? list[idx].id : crypto.randomUUID(),
      user_id: userId,
      local_date: cleanDate,
      status: payload.status,
      resource_type: payload.resourceType || null,
      resource_id: payload.resourceId || null,
      entry_id: payload.entryId || null,
      completed_at: payload.status === 'completed' ? nowIso : null,
      dismissed_at: payload.status === 'dismissed' ? nowIso : null,
      created_at: idx >= 0 ? list[idx].created_at : nowIso,
      updated_at: nowIso,
    };
    if (idx >= 0) {
      list[idx] = nextRecord;
    } else {
      list.push(nextRecord);
    }
    db.dailyMemoryCheckins = list;
    writeLocalDb(db);
    return this.getDailyMemoryStatus(userId, cleanDate);
  }
}

export const platformStore = new PlatformStore();
