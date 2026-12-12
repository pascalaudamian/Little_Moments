import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ExperienceRecord,
  ImageVariantTier,
  SignedImageVariantsMap,
  StoredImageVariantMetadata,
  StoredImageVariantsMap,
  UserProfile,
  WeddingAllowedImageFormat,
  WeddingGuestContributionRecord,
  WeddingGuestModerationStats,
  WeddingGuestPhotoRecord,
  WeddingGuestSharePublicInfo,
  WeddingGuestShareSettings,
  WeddingQrPaperFormat,
  WeddingShareApprovalStatus,
  WeddingShareTemplateId,
} from '../src/types/calendar.ts';
import {
  detectImageMagicFormat,
  getContentTypeFromPath,
  MAX_IMAGE_FILE_SIZE_BYTES,
  processUploadedImage,
  type DetectedImageFormat,
} from './images.ts';
import { platformStore } from './platformStore.ts';
import {
  decryptWeddingShareToken,
  encryptWeddingShareToken,
  sha256Hex,
  signWeddingGuestPhotoUrl,
  signWeddingShareCoverUrl,
  verifyWeddingGuestPhotoSignature,
  verifyWeddingShareCoverSignature,
} from './security.ts';
import {
  ensurePrivateStorageBucket,
  getStorageBucketName,
  getSupabaseAdminClient,
  isUuidString,
  readLocalDb,
  repository,
  resolveSafeUploadPath,
  writeLocalDb,
} from './store.ts';
import {
  commitStorageReservation,
  releaseStorageReservation,
  removeStoragePathsWithQuotaAccount,
  reserveStorageQuota,
  resolveResourceOwnerUserId,
  type StorageLedgerObjectInput,
} from './storageQuota.ts';

const ALL_WEDDING_FORMATS: WeddingAllowedImageFormat[] = [
  'jpeg',
  'png',
  'webp',
  'avif',
  'heic',
  'gif',
  'bmp',
  'tiff',
];

const DEFAULT_ALLOWED_FORMATS: WeddingAllowedImageFormat[] = [
  'jpeg',
  'png',
  'webp',
  'heic',
  'avif',
];

const DEFAULT_WELCOME_MESSAGE =
  'Your photos and wishes help us remember every beautiful moment of this special day.';

interface InternalWeddingShareRow {
  id: string;
  experience_id: string;
  enabled: boolean;
  token_hash: string | null;
  token_encrypted: string | null;
  token_prefix: string | null;
  token_created_at: string | null;
  token_revoked_at: string | null;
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
  cover_storage_path: string | null;
  qr_template: WeddingShareTemplateId;
  qr_paper_format: WeddingQrPaperFormat;
  created_at: string;
  updated_at: string;
}

interface InternalContributionRow {
  id: string;
  experience_id: string;
  share_token_id: string;
  guest_name: string;
  is_anonymous: boolean;
  message: string;
  source: 'qr_guest_upload';
  approval_status: WeddingShareApprovalStatus;
  is_hidden: boolean;
  is_featured: boolean;
  moderation_note: string;
  moderated_by: string | null;
  moderated_at: string | null;
  submitted_ip_hash: string | null;
  created_at: string;
  updated_at: string;
}

interface InternalGuestPhotoRow {
  id: string;
  contribution_id: string;
  experience_id: string;
  media_asset_id?: string | null;
  storage_path: string;
  original_path?: string | null;
  thumbnail_path?: string | null;
  image_variants?: StoredImageVariantsMap;
  mime_type: string;
  size_bytes: number;
  caption: string;
  sort_order: number;
  created_at: string;
}

function normalizeAllowedFormats(raw: unknown): WeddingAllowedImageFormat[] {
  if (!Array.isArray(raw)) return [...DEFAULT_ALLOWED_FORMATS];
  const valid = new Set<string>(ALL_WEDDING_FORMATS);
  const filtered = raw
    .map((x) => String(x || '').trim().toLowerCase())
    .filter((x): x is WeddingAllowedImageFormat => valid.has(x));
  return filtered.length > 0 ? Array.from(new Set(filtered)) : [...DEFAULT_ALLOWED_FORMATS];
}

function formatDetectedToAllowedKey(detected: DetectedImageFormat): WeddingAllowedImageFormat {
  return detected;
}

function normalizeTemplate(raw: unknown): WeddingShareTemplateId {
  if (raw === 'romantic' || raw === 'modern-celebration' || raw === 'minimal-elegant') {
    return raw;
  }
  return 'minimal-elegant';
}

function normalizePaperFormat(raw: unknown): WeddingQrPaperFormat {
  return raw === 'table-card' ? 'table-card' : 'a4';
}

function isTokenExpired(closesAt: string | null | undefined): boolean {
  if (!closesAt) return false;
  const ms = new Date(closesAt).getTime();
  return Number.isFinite(ms) && ms <= Date.now();
}

async function storePrivateBytes(
  storagePath: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const bucket = getStorageBucketName();
    await ensurePrivateStorageBucket(sb, bucket);
    const { error } = await sb.storage
      .from(bucket)
      .upload(storagePath, buffer, { contentType, upsert: true });
    if (error) throw new Error(error.message);
    return;
  }
  const abs = resolveSafeUploadPath(storagePath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, buffer);
}

async function deletePrivateStoragePaths(paths: Array<string | null | undefined>): Promise<void> {
  const cleanPaths = Array.from(
    new Set(
      paths
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .map((p) => p.trim())
    )
  );
  if (cleanPaths.length === 0) return;

  const sb = getSupabaseAdminClient();
  if (sb) {
    try {
      await sb.storage.from(getStorageBucketName()).remove(cleanPaths);
    } catch {
      // non-fatal best-effort cleanup
    }
    return;
  }

  for (const rel of cleanPaths) {
    try {
      const abs = resolveSafeUploadPath(rel);
      if (fs.existsSync(abs)) fs.unlinkSync(abs);
    } catch {
      // ignore missing/invalid disk paths
    }
  }
}

function collectPhotoStoragePaths(photo: InternalGuestPhotoRow): string[] {
  const out: string[] = [];
  if (photo.storage_path) out.push(photo.storage_path);
  if (photo.original_path) out.push(photo.original_path);
  if (photo.thumbnail_path) out.push(photo.thumbnail_path);
  const variants = photo.image_variants || {};
  for (const spec of Object.values(variants)) {
    if (!spec) continue;
    if (spec.avif_path) out.push(spec.avif_path);
    if (spec.webp_path) out.push(spec.webp_path);
    if (spec.fallback_path) out.push(spec.fallback_path);
  }
  return out;
}

export class WeddingGuestSharingService {
  private async assertWeddingExperience(experienceId: string): Promise<ExperienceRecord> {
    const exp = await platformStore.getInternalExperience(experienceId);
    if (exp.experience_type !== 'wedding') {
      throw new Error('Guest QR photo sharing is only available for Wedding experiences.');
    }
    return exp;
  }

  private async assertOwnerOrEditor(
    experienceId: string,
    actor: UserProfile
  ): Promise<ExperienceRecord> {
    const exp = await this.assertWeddingExperience(experienceId);
    const perms = await platformStore.getExperiencePermissions(experienceId, actor);
    if (!perms.role || perms.role === 'viewer') {
      throw new Error('FORBIDDEN: Only the wedding owner or authorized editors can manage guest sharing.');
    }
    return exp;
  }

  private async getOrCreateSettingsRow(
    experienceId: string,
    exp: ExperienceRecord
  ): Promise<InternalWeddingShareRow> {
    const now = new Date().toISOString();
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: existing, error } = await sb
        .from('wedding_guest_share_settings')
        .select('*')
        .eq('experience_id', experienceId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (existing) return existing as InternalWeddingShareRow;

      const row = {
        id: crypto.randomUUID(),
        experience_id: experienceId,
        enabled: false,
        token_hash: null,
        token_encrypted: null,
        token_prefix: null,
        token_created_at: null,
        token_revoked_at: null,
        closes_at: null,
        max_file_size_mb: 15,
        allowed_formats: [...DEFAULT_ALLOWED_FORMATS],
        allow_messages: true,
        allow_anonymous: true,
        require_approval: true,
        show_couple_names: true,
        show_wedding_date: true,
        show_cover_photo: true,
        couple_names_display: exp.title || '',
        welcome_message: DEFAULT_WELCOME_MESSAGE,
        cover_storage_path: null,
        qr_template: 'minimal-elegant',
        qr_paper_format: 'a4',
      };
      const { data: inserted, error: insErr } = await sb
        .from('wedding_guest_share_settings')
        .insert(row)
        .select('*')
        .single();
      if (insErr || !inserted) throw new Error(insErr?.message || 'Failed to initialize wedding share settings.');
      return inserted as InternalWeddingShareRow;
    }

    const db = readLocalDb();
    const list = (db.weddingShareSettings || []) as unknown as InternalWeddingShareRow[];
    const found = list.find((r) => r.experience_id === experienceId);
    if (found) return found;

    const created: InternalWeddingShareRow = {
      id: crypto.randomUUID(),
      experience_id: experienceId,
      enabled: false,
      token_hash: null,
      token_encrypted: null,
      token_prefix: null,
      token_created_at: null,
      token_revoked_at: null,
      closes_at: null,
      max_file_size_mb: 15,
      allowed_formats: [...DEFAULT_ALLOWED_FORMATS],
      allow_messages: true,
      allow_anonymous: true,
      require_approval: true,
      show_couple_names: true,
      show_wedding_date: true,
      show_cover_photo: true,
      couple_names_display: exp.title || '',
      welcome_message: DEFAULT_WELCOME_MESSAGE,
      cover_storage_path: null,
      qr_template: 'minimal-elegant',
      qr_paper_format: 'a4',
      created_at: now,
      updated_at: now,
    };
    db.weddingShareSettings = [
      created as unknown as Record<string, unknown>,
      ...(db.weddingShareSettings || []),
    ];
    writeLocalDb(db);
    return created;
  }

  private toAdminSettingsResponse(
    row: InternalWeddingShareRow,
    exp: ExperienceRecord
  ): WeddingGuestShareSettings {
    const decryptedToken =
      row.token_hash && !row.token_revoked_at ? decryptWeddingShareToken(row.token_encrypted) : null;
    const coverPhotoUrl =
      row.cover_storage_path && row.token_hash
        ? signWeddingShareCoverUrl(exp.id, row.cover_storage_path, row.token_hash, 'admin', 900)
        : row.cover_storage_path
        ? signWeddingShareCoverUrl(exp.id, row.cover_storage_path, 'admin-preview', 'admin', 900)
        : null;

    return {
      id: row.id,
      experience_id: row.experience_id,
      enabled: Boolean(row.enabled),
      has_token: Boolean(decryptedToken && row.token_hash && !row.token_revoked_at),
      token_prefix: row.token_prefix || null,
      share_path: decryptedToken ? `/wedding-share/${encodeURIComponent(decryptedToken)}` : null,
      token_created_at: row.token_created_at || null,
      token_revoked_at: row.token_revoked_at || null,
      closes_at: row.closes_at || null,
      max_file_size_mb: Number(row.max_file_size_mb) || 15,
      allowed_formats: normalizeAllowedFormats(row.allowed_formats),
      allow_messages: row.allow_messages !== false,
      allow_anonymous: row.allow_anonymous !== false,
      require_approval: row.require_approval !== false,
      show_couple_names: row.show_couple_names !== false,
      show_wedding_date: row.show_wedding_date !== false,
      show_cover_photo: row.show_cover_photo !== false,
      couple_names_display: row.couple_names_display || exp.title || '',
      welcome_message: row.welcome_message || DEFAULT_WELCOME_MESSAGE,
      cover_photo_url: coverPhotoUrl,
      qr_template: normalizeTemplate(row.qr_template),
      qr_paper_format: normalizePaperFormat(row.qr_paper_format),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  async getShareSettings(
    experienceId: string,
    actor: UserProfile
  ): Promise<WeddingGuestShareSettings> {
    const exp = await this.assertOwnerOrEditor(experienceId, actor);
    const row = await this.getOrCreateSettingsRow(experienceId, exp);
    return this.toAdminSettingsResponse(row, exp);
  }

  async updateShareSettings(
    experienceId: string,
    updates: Partial<{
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
    }>,
    actor: UserProfile
  ): Promise<WeddingGuestShareSettings> {
    const exp = await this.assertOwnerOrEditor(experienceId, actor);
    const current = await this.getOrCreateSettingsRow(experienceId, exp);

    const nextPatch: Partial<InternalWeddingShareRow> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof updates.enabled === 'boolean') nextPatch.enabled = updates.enabled;
    if (updates.closes_at !== undefined) {
      if (updates.closes_at === null || updates.closes_at === '') {
        nextPatch.closes_at = null;
      } else {
        const dt = new Date(updates.closes_at);
        if (Number.isNaN(dt.getTime())) {
          throw new Error('Please choose a valid closing date and time.');
        }
        nextPatch.closes_at = dt.toISOString();
      }
    }
    if (updates.max_file_size_mb !== undefined) {
      const mb = Math.round(Number(updates.max_file_size_mb));
      if (!Number.isFinite(mb) || mb < 1 || mb > 20) {
        throw new Error('Maximum file size must be between 1 MB and 20 MB.');
      }
      nextPatch.max_file_size_mb = mb;
    }
    if (updates.allowed_formats !== undefined) {
      nextPatch.allowed_formats = normalizeAllowedFormats(updates.allowed_formats);
    }
    if (typeof updates.allow_messages === 'boolean') nextPatch.allow_messages = updates.allow_messages;
    if (typeof updates.allow_anonymous === 'boolean') nextPatch.allow_anonymous = updates.allow_anonymous;
    if (typeof updates.require_approval === 'boolean') nextPatch.require_approval = updates.require_approval;
    if (typeof updates.show_couple_names === 'boolean') nextPatch.show_couple_names = updates.show_couple_names;
    if (typeof updates.show_wedding_date === 'boolean') nextPatch.show_wedding_date = updates.show_wedding_date;
    if (typeof updates.show_cover_photo === 'boolean') nextPatch.show_cover_photo = updates.show_cover_photo;
    if (updates.couple_names_display !== undefined) {
      nextPatch.couple_names_display = String(updates.couple_names_display).trim().slice(0, 140);
    }
    if (updates.welcome_message !== undefined) {
      nextPatch.welcome_message = String(updates.welcome_message).trim().slice(0, 500);
    }
    if (updates.qr_template !== undefined) {
      nextPatch.qr_template = normalizeTemplate(updates.qr_template);
    }
    if (updates.qr_paper_format !== undefined) {
      nextPatch.qr_paper_format = normalizePaperFormat(updates.qr_paper_format);
    }
    if (updates.remove_cover_photo && current.cover_storage_path) {
      const ownerUserIdHint =
        exp.owner_user_id || (await resolveResourceOwnerUserId('experience', experienceId, actor.id));
      await removeStoragePathsWithQuotaAccount({
        paths: [current.cover_storage_path],
        ownerUserIdHint,
      });
      nextPatch.cover_storage_path = null;
    }

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('wedding_guest_share_settings')
        .update(nextPatch)
        .eq('experience_id', experienceId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to update wedding sharing settings.');
      return this.toAdminSettingsResponse(data as InternalWeddingShareRow, exp);
    }

    const db = readLocalDb();
    const list = (db.weddingShareSettings || []) as unknown as InternalWeddingShareRow[];
    const idx = list.findIndex((r) => r.experience_id === experienceId);
    const updated = { ...current, ...nextPatch };
    if (idx >= 0) list[idx] = updated;
    else list.unshift(updated);
    db.weddingShareSettings = list as unknown as Array<Record<string, unknown>>;
    writeLocalDb(db);
    return this.toAdminSettingsResponse(updated, exp);
  }

  async generateOrRotateShareToken(
    experienceId: string,
    actor: UserProfile
  ): Promise<WeddingGuestShareSettings & { rawToken: string }> {
    const exp = await this.assertOwnerOrEditor(experienceId, actor);
    const current = await this.getOrCreateSettingsRow(experienceId, exp);

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const tokenEncrypted = encryptWeddingShareToken(rawToken);
    const tokenPrefix = rawToken.slice(0, 8);
    const now = new Date().toISOString();

    const patch: Partial<InternalWeddingShareRow> = {
      enabled: true,
      token_hash: tokenHash,
      token_encrypted: tokenEncrypted,
      token_prefix: tokenPrefix,
      token_created_at: now,
      token_revoked_at: null,
      updated_at: now,
    };

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('wedding_guest_share_settings')
        .update(patch)
        .eq('experience_id', experienceId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to generate wedding share QR link.');
      const res = this.toAdminSettingsResponse(data as InternalWeddingShareRow, exp);
      return { ...res, rawToken };
    }

    const db = readLocalDb();
    const list = (db.weddingShareSettings || []) as unknown as InternalWeddingShareRow[];
    const idx = list.findIndex((r) => r.experience_id === experienceId);
    const updated = { ...current, ...patch };
    if (idx >= 0) list[idx] = updated;
    else list.unshift(updated);
    db.weddingShareSettings = list as unknown as Array<Record<string, unknown>>;
    writeLocalDb(db);
    const res = this.toAdminSettingsResponse(updated, exp);
    return { ...res, rawToken };
  }

  async revokeShareToken(
    experienceId: string,
    actor: UserProfile
  ): Promise<WeddingGuestShareSettings> {
    const exp = await this.assertOwnerOrEditor(experienceId, actor);
    const current = await this.getOrCreateSettingsRow(experienceId, exp);
    const now = new Date().toISOString();

    const patch: Partial<InternalWeddingShareRow> = {
      enabled: false,
      token_encrypted: null,
      token_revoked_at: now,
      updated_at: now,
    };

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from('wedding_guest_share_settings')
        .update(patch)
        .eq('experience_id', experienceId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to revoke wedding share link.');
      return this.toAdminSettingsResponse(data as InternalWeddingShareRow, exp);
    }

    const db = readLocalDb();
    const list = (db.weddingShareSettings || []) as unknown as InternalWeddingShareRow[];
    const idx = list.findIndex((r) => r.experience_id === experienceId);
    const updated = { ...current, ...patch };
    if (idx >= 0) list[idx] = updated;
    db.weddingShareSettings = list as unknown as Array<Record<string, unknown>>;
    writeLocalDb(db);
    return this.toAdminSettingsResponse(updated, exp);
  }

  async uploadShareCoverPhoto(
    experienceId: string,
    buffer: Buffer,
    actor: UserProfile
  ): Promise<WeddingGuestShareSettings> {
    const exp = await this.assertOwnerOrEditor(experienceId, actor);
    const current = await this.getOrCreateSettingsRow(experienceId, exp);

    const processed = await processUploadedImage(buffer);
    const top = processed.variants[processed.variants.length - 1];
    const finalBuffer = top.webp || top.fallback;
    const finalMime = top.webp ? 'image/webp' : top.fallbackMime;
    const ext = top.webp ? 'webp' : top.fallbackExt;
    const storagePath = `assets/experience/${experienceId}/wedding-cover-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const ownerUserId =
      exp.owner_user_id || (await resolveResourceOwnerUserId('experience', experienceId, actor.id));

    const reservation = await reserveStorageQuota({
      ownerUserId,
      uploadedByUserId: actor.id,
      expectedBytes: finalBuffer.length,
    });

    let uploaded = false;
    try {
      await storePrivateBytes(storagePath, finalBuffer, finalMime);
      uploaded = true;

      const now = new Date().toISOString();
      const sb = getSupabaseAdminClient();
      let responseSettings: WeddingGuestShareSettings;
      if (sb) {
        const { data, error } = await sb
          .from('wedding_guest_share_settings')
          .update({ cover_storage_path: storagePath, show_cover_photo: true, updated_at: now })
          .eq('experience_id', experienceId)
          .select('*')
          .single();
        if (error || !data) throw new Error(error?.message || 'Failed to save cover photograph.');
        responseSettings = this.toAdminSettingsResponse(data as InternalWeddingShareRow, exp);
      } else {
        const db = readLocalDb();
        const list = (db.weddingShareSettings || []) as unknown as InternalWeddingShareRow[];
        const idx = list.findIndex((r) => r.experience_id === experienceId);
        const updated = { ...current, cover_storage_path: storagePath, show_cover_photo: true, updated_at: now };
        if (idx >= 0) list[idx] = updated;
        db.weddingShareSettings = list as unknown as Array<Record<string, unknown>>;
        writeLocalDb(db);
        responseSettings = this.toAdminSettingsResponse(updated, exp);
      }

      await commitStorageReservation({
        reservationId: reservation.reservationId,
        ownerUserId,
        uploadedByUserId: actor.id,
        resourceType: 'wedding_guest_share',
        resourceId: experienceId,
        objects: [
          {
            objectKey: storagePath,
            objectType: 'image',
            variantRole: 'cover',
            mimeType: finalMime,
            sizeBytes: finalBuffer.length,
            isOriginal: true,
            isDerivative: false,
            parentObjectKey: null,
          },
        ],
        enforceHardLimitOnCommit: true,
      });

      if (current.cover_storage_path && current.cover_storage_path !== storagePath) {
        await removeStoragePathsWithQuotaAccount({
          paths: [current.cover_storage_path],
          ownerUserIdHint: ownerUserId,
        }).catch(() => {});
      }

      return responseSettings;
    } catch (err) {
      if (uploaded) {
        await deletePrivateStoragePaths([storagePath]).catch(() => {});
      }
      await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
      throw err;
    }
  }

  async getActiveShareContextForQrCard(
    experienceId: string,
    actor: UserProfile
  ): Promise<{
    settings: WeddingGuestShareSettings;
    rawToken: string;
    coupleNames: string;
    weddingDate: string | null;
    welcomeMessage: string;
  }> {
    const exp = await this.assertOwnerOrEditor(experienceId, actor);
    let row = await this.getOrCreateSettingsRow(experienceId, exp);
    let rawToken =
      row.token_hash && !row.token_revoked_at ? decryptWeddingShareToken(row.token_encrypted) : null;
    if (!rawToken) {
      const rotated = await this.generateOrRotateShareToken(experienceId, actor);
      rawToken = rotated.rawToken;
      row = await this.getOrCreateSettingsRow(experienceId, exp);
    }
    const settings = this.toAdminSettingsResponse(row, exp);
    return {
      settings,
      rawToken,
      coupleNames: settings.couple_names_display || exp.title,
      weddingDate: exp.event_date || null,
      welcomeMessage: settings.welcome_message || DEFAULT_WELCOME_MESSAGE,
    };
  }

  private async lookupSettingsByRawToken(rawToken: string): Promise<{
    row: InternalWeddingShareRow | null;
    exp: ExperienceRecord | null;
  }> {
    const clean = (rawToken || '').trim();
    if (clean.length < 16 || clean.length > 200) {
      return { row: null, exp: null };
    }
    const tokenHash = sha256Hex(clean);
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data } = await sb
        .from('wedding_guest_share_settings')
        .select('*')
        .eq('token_hash', tokenHash)
        .maybeSingle();
      if (!data) return { row: null, exp: null };
      const row = data as InternalWeddingShareRow;
      const exp = await platformStore.getInternalExperience(row.experience_id).catch(() => null);
      return { row, exp };
    }

    const db = readLocalDb();
    const row = ((db.weddingShareSettings || []) as unknown as InternalWeddingShareRow[]).find(
      (r) => r.token_hash === tokenHash
    );
    if (!row) return { row: null, exp: null };
    const exp = await platformStore.getInternalExperience(row.experience_id).catch(() => null);
    return { row, exp };
  }

  async getPublicShareInfo(rawToken: string): Promise<WeddingGuestSharePublicInfo> {
    const { row, exp } = await this.lookupSettingsByRawToken(rawToken);
    if (!row || !exp || exp.experience_type !== 'wedding' || exp.is_archived) {
      return {
        status: 'not_found',
        active: false,
        couple_names: null,
        wedding_date: null,
        welcome_message: '',
        cover_photo_url: null,
        allow_messages: false,
        allow_anonymous: false,
        require_approval: true,
        max_file_size_mb: 15,
        allowed_formats: [...DEFAULT_ALLOWED_FORMATS],
        closes_at: null,
      };
    }

    if (row.token_revoked_at) {
      return {
        status: 'revoked',
        active: false,
        couple_names: null,
        wedding_date: null,
        welcome_message: '',
        cover_photo_url: null,
        allow_messages: false,
        allow_anonymous: false,
        require_approval: true,
        max_file_size_mb: Number(row.max_file_size_mb) || 15,
        allowed_formats: normalizeAllowedFormats(row.allowed_formats),
        closes_at: row.closes_at || null,
      };
    }

    if (!row.enabled) {
      return {
        status: 'disabled',
        active: false,
        couple_names: null,
        wedding_date: null,
        welcome_message: '',
        cover_photo_url: null,
        allow_messages: false,
        allow_anonymous: false,
        require_approval: true,
        max_file_size_mb: Number(row.max_file_size_mb) || 15,
        allowed_formats: normalizeAllowedFormats(row.allowed_formats),
        closes_at: row.closes_at || null,
      };
    }

    if (isTokenExpired(row.closes_at)) {
      return {
        status: 'expired',
        active: false,
        couple_names: row.show_couple_names ? row.couple_names_display || exp.title : null,
        wedding_date: row.show_wedding_date ? exp.event_date || null : null,
        welcome_message: '',
        cover_photo_url: null,
        allow_messages: false,
        allow_anonymous: false,
        require_approval: true,
        max_file_size_mb: Number(row.max_file_size_mb) || 15,
        allowed_formats: normalizeAllowedFormats(row.allowed_formats),
        closes_at: row.closes_at || null,
      };
    }

    const coverUrl =
      row.show_cover_photo && row.cover_storage_path && row.token_hash
        ? signWeddingShareCoverUrl(exp.id, row.cover_storage_path, row.token_hash, 'public', 900)
        : null;

    return {
      status: 'active',
      active: true,
      couple_names: row.show_couple_names ? row.couple_names_display || exp.title : null,
      wedding_date: row.show_wedding_date ? exp.event_date || null : null,
      welcome_message: row.welcome_message || DEFAULT_WELCOME_MESSAGE,
      cover_photo_url: coverUrl,
      allow_messages: row.allow_messages !== false,
      allow_anonymous: row.allow_anonymous !== false,
      require_approval: row.require_approval !== false,
      max_file_size_mb: Number(row.max_file_size_mb) || 15,
      allowed_formats: normalizeAllowedFormats(row.allowed_formats),
      closes_at: row.closes_at || null,
    };
  }

  async submitPublicGuestContribution(
    rawToken: string,
    clientIp: string,
    input: {
      guestName?: string;
      isAnonymous?: boolean;
      message?: string;
      captions?: string[];
      consentAccepted?: boolean;
    },
    files: Array<{ buffer: Buffer; originalname: string; mimetype: string; size: number }>
  ): Promise<{
    ok: boolean;
    contributionId: string;
    approvalStatus: WeddingShareApprovalStatus;
    uploadedPhotoCount: number;
    message: string;
  }> {
    const { row, exp } = await this.lookupSettingsByRawToken(rawToken);
    if (!row || !exp || exp.experience_type !== 'wedding' || exp.is_archived) {
      throw new Error('NOT_FOUND: This wedding sharing link is invalid or unavailable.');
    }
    if (row.token_revoked_at) {
      throw new Error('FORBIDDEN: This wedding sharing link has been revoked.');
    }
    if (!row.enabled) {
      throw new Error('FORBIDDEN: Guest photo sharing is currently paused for this wedding.');
    }
    if (isTokenExpired(row.closes_at)) {
      throw new Error('FORBIDDEN: Guest photo uploads for this wedding have closed.');
    }
    if (!input.consentAccepted) {
      throw new Error('Please confirm permission to share these photos and wishes with the couple.');
    }

    const allowMessages = row.allow_messages !== false;
    const allowAnonymous = row.allow_anonymous !== false;
    const cleanMsg = allowMessages ? String(input.message || '').trim().slice(0, 1500) : '';
    const wantsAnon = Boolean(input.isAnonymous);
    if (wantsAnon && !allowAnonymous) {
      throw new Error('Anonymous submissions are disabled for this wedding. Please include your name.');
    }
    const cleanName = wantsAnon
      ? 'Wedding Guest'
      : String(input.guestName || '').trim().slice(0, 100);
    if (!wantsAnon && !allowAnonymous && cleanName.length === 0) {
      throw new Error('Please enter your name before submitting.');
    }
    if (files.length === 0 && !cleanMsg) {
      throw new Error('Please select at least one photograph or write a wedding wish.');
    }
    if (files.length > 12) {
      throw new Error('You can upload up to 12 photographs per submission.');
    }

    const maxFileBytes = Math.min(
      MAX_IMAGE_FILE_SIZE_BYTES,
      Math.max(1, Number(row.max_file_size_mb) || 15) * 1024 * 1024
    );
    const allowedSet = new Set<string>(normalizeAllowedFormats(row.allowed_formats));
    const captions = Array.isArray(input.captions) ? input.captions : [];

    // Validate binary signatures & sizes BEFORE storing anything
    const validatedImages: Array<{
      processed: Awaited<ReturnType<typeof processUploadedImage>>;
      caption: string;
      sizeBytes: number;
    }> = [];

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.buffer || f.buffer.length === 0) {
        throw new Error(`File "${f.originalname || `photo ${i + 1}`}" is empty.`);
      }
      if (f.buffer.length > maxFileBytes) {
        throw new Error(
          `"${f.originalname || `Photo ${i + 1}`}" exceeds the ${Math.round(maxFileBytes / (1024 * 1024))} MB limit.`
        );
      }
      const detected = detectImageMagicFormat(f.buffer);
      if (!detected || !allowedSet.has(formatDetectedToAllowedKey(detected))) {
        throw new Error(
          `"${f.originalname || `Photo ${i + 1}`}" is not an allowed image format (${Array.from(allowedSet).join(', ').toUpperCase()}).`
        );
      }
      const processed = await processUploadedImage(f.buffer);
      validatedImages.push({
        processed,
        caption: String(captions[i] || '').trim().slice(0, 220),
        sizeBytes: f.buffer.length,
      });
    }

    const contributionId = crypto.randomUUID();
    const approvalStatus: WeddingShareApprovalStatus =
      row.require_approval !== false ? 'pending' : 'approved';
    const now = new Date().toISOString();
    const contribRow: InternalContributionRow = {
      id: contributionId,
      experience_id: exp.id,
      share_token_id: row.token_prefix || 'qr',
      guest_name: cleanName || 'Wedding Guest',
      is_anonymous: wantsAnon || cleanName.length === 0,
      message: cleanMsg,
      source: 'qr_guest_upload',
      approval_status: approvalStatus,
      is_hidden: false,
      is_featured: false,
      moderation_note: '',
      moderated_by: null,
      moderated_at: null,
      submitted_ip_hash: clientIp ? sha256Hex(clientIp).slice(0, 24) : null,
      created_at: now,
      updated_at: now,
    };

    const photoRows: InternalGuestPhotoRow[] = [];
    const pendingWrites: Array<{
      objectKey: string;
      buffer: Buffer;
      contentType: string;
      variantRole: string;
      isOriginal: boolean;
      isDerivative: boolean;
      parentObjectKey: string | null;
    }> = [];

    for (let i = 0; i < validatedImages.length; i++) {
      const item = validatedImages[i];
      const photoId = crypto.randomUUID();
      const baseDir = `assets/experience/${exp.id}/wedding-guest/${contributionId}/${photoId}`;

      const originalPath = `${baseDir}/original.${item.processed.originalExt}`;
      pendingWrites.push({
        objectKey: originalPath,
        buffer: item.processed.originalBuffer,
        contentType: item.processed.originalMime,
        variantRole: 'original',
        isOriginal: true,
        isDerivative: false,
        parentObjectKey: null,
      });

      let primaryStoragePath = originalPath;
      if (
        !item.processed.isBrowserDisplayable &&
        item.processed.fullResBrowserBuffer &&
        item.processed.fullResBrowserMime &&
        item.processed.fullResBrowserExt
      ) {
        primaryStoragePath = `${baseDir}/full.${item.processed.fullResBrowserExt}`;
        pendingWrites.push({
          objectKey: primaryStoragePath,
          buffer: item.processed.fullResBrowserBuffer,
          contentType: item.processed.fullResBrowserMime,
          variantRole: 'full',
          isOriginal: false,
          isDerivative: true,
          parentObjectKey: originalPath,
        });
      }

      const imageVariants: StoredImageVariantsMap = {};
      let thumbStoragePath = primaryStoragePath;

      for (const v of item.processed.variants) {
        const fallbackPath = `${baseDir}/${v.tier}.${v.fallbackExt}`;
        const entry: StoredImageVariantMetadata = {
          width: v.width,
          height: v.height,
          fallback_path: fallbackPath,
        };
        pendingWrites.push({
          objectKey: fallbackPath,
          buffer: v.fallback,
          contentType: v.fallbackMime,
          variantRole: `${v.tier}:fallback`,
          isOriginal: false,
          isDerivative: true,
          parentObjectKey: originalPath,
        });
        if (v.webp) {
          const webpPath = `${baseDir}/${v.tier}.webp`;
          entry.webp_path = webpPath;
          pendingWrites.push({
            objectKey: webpPath,
            buffer: v.webp,
            contentType: 'image/webp',
            variantRole: `${v.tier}:webp`,
            isOriginal: false,
            isDerivative: true,
            parentObjectKey: originalPath,
          });
        }
        if (v.avif) {
          const avifPath = `${baseDir}/${v.tier}.avif`;
          entry.avif_path = avifPath;
          pendingWrites.push({
            objectKey: avifPath,
            buffer: v.avif,
            contentType: 'image/avif',
            variantRole: `${v.tier}:avif`,
            isOriginal: false,
            isDerivative: true,
            parentObjectKey: originalPath,
          });
        }
        imageVariants[v.tier] = entry;
        if (v.tier === 'thumb_320') {
          thumbStoragePath = entry.fallback_path;
        }
      }

      photoRows.push({
        id: photoId,
        contribution_id: contributionId,
        experience_id: exp.id,
        media_asset_id: null,
        storage_path: primaryStoragePath,
        original_path: originalPath,
        thumbnail_path: thumbStoragePath,
        image_variants: imageVariants,
        mime_type: item.processed.originalMime,
        size_bytes: item.sizeBytes,
        caption: item.caption,
        sort_order: i,
        created_at: now,
      });
    }

    const totalBytesToStore = pendingWrites.reduce((sum, w) => sum + w.buffer.length, 0);
    const ownerUserId =
      exp.owner_user_id || (await resolveResourceOwnerUserId('experience', exp.id, null));
    const reservation =
      totalBytesToStore > 0
        ? await reserveStorageQuota({
            ownerUserId,
            uploadedByUserId: null,
            expectedBytes: totalBytesToStore,
          })
        : null;

    const sb = getSupabaseAdminClient();
    const writtenKeys: string[] = [];
    let dbInserted = false;

    try {
      for (const w of pendingWrites) {
        await storePrivateBytes(w.objectKey, w.buffer, w.contentType);
        writtenKeys.push(w.objectKey);
      }

      if (sb) {
        const { error: cErr } = await sb.from('wedding_guest_contributions').insert({
          id: contribRow.id,
          experience_id: contribRow.experience_id,
          share_token_id: contribRow.share_token_id,
          guest_name: contribRow.guest_name,
          is_anonymous: contribRow.is_anonymous,
          message: contribRow.message,
          source: contribRow.source,
          approval_status: contribRow.approval_status,
          is_hidden: false,
          is_featured: false,
          moderation_note: '',
          submitted_ip_hash: contribRow.submitted_ip_hash,
        });
        if (cErr) throw new Error(cErr.message);
        dbInserted = true;

        if (photoRows.length > 0) {
          const { error: pErr } = await sb.from('wedding_guest_photos').insert(
            photoRows.map((p) => ({
              id: p.id,
              contribution_id: p.contribution_id,
              experience_id: p.experience_id,
              storage_path: p.storage_path,
              original_path: p.original_path,
              thumbnail_path: p.thumbnail_path,
              image_variants: p.image_variants,
              mime_type: p.mime_type,
              size_bytes: p.size_bytes,
              caption: p.caption,
              sort_order: p.sort_order,
            }))
          );
          if (pErr) throw new Error(pErr.message);
        }
      } else {
        const db = readLocalDb();
        db.weddingGuestContributions = [
          contribRow as unknown as Record<string, unknown>,
          ...(db.weddingGuestContributions || []),
        ];
        if (photoRows.length > 0) {
          db.weddingGuestPhotos = [
            ...photoRows.map((p) => p as unknown as Record<string, unknown>),
            ...(db.weddingGuestPhotos || []),
          ];
        }
        writeLocalDb(db);
        dbInserted = true;
      }

      if (reservation && pendingWrites.length > 0) {
        const ledgerObjects: StorageLedgerObjectInput[] = pendingWrites.map((w) => ({
          objectKey: w.objectKey,
          objectType: 'image',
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
          uploadedByUserId: null,
          resourceType: 'wedding_guest_share',
          resourceId: exp.id,
          objects: ledgerObjects,
          enforceHardLimitOnCommit: true,
        });
      }
    } catch (err) {
      if (dbInserted) {
        if (sb) {
          await Promise.resolve(sb.from('wedding_guest_photos').delete().eq('contribution_id', contributionId)).catch(() => {});
          await Promise.resolve(sb.from('wedding_guest_contributions').delete().eq('id', contributionId)).catch(() => {});
        } else {
          const db = readLocalDb();
          db.weddingGuestPhotos = (db.weddingGuestPhotos || []).filter(
            (p) => p.contribution_id !== contributionId
          );
          db.weddingGuestContributions = (db.weddingGuestContributions || []).filter(
            (c) => c.id !== contributionId
          );
          writeLocalDb(db);
        }
      }
      if (writtenKeys.length > 0) {
        await deletePrivateStoragePaths(writtenKeys).catch(() => {});
      }
      if (reservation) {
        await releaseStorageReservation(reservation.reservationId, ownerUserId).catch(() => {});
      }
      throw err;
    }

    if (exp.owner_user_id) {
      await platformStore
        .emitNotification(exp.owner_user_id, {
          event_type: approvalStatus === 'pending' ? 'approval_request' : 'contribution',
          title:
            approvalStatus === 'pending'
              ? `New wedding guest upload awaiting review`
              : `New wedding guest photos & wishes`,
          body: `${contribRow.guest_name} shared ${photoRows.length} photo${photoRows.length === 1 ? '' : 's'}${cleanMsg ? ' with a personal wish' : ''}.`,
          resource_type: 'experience',
          resource_id: exp.id,
        })
        .catch(() => {});
    }

    return {
      ok: true,
      contributionId,
      approvalStatus,
      uploadedPhotoCount: photoRows.length,
      message:
        approvalStatus === 'pending'
          ? 'Thank you! Your photos and wishes were received and will appear once approved by the couple.'
          : 'Thank you! Your photos and wishes have been added to the Wedding Guestbook.',
    };
  }

  private signGuestPhoto(
    photo: InternalGuestPhotoRow,
    scope: 'public' | 'admin'
  ): WeddingGuestPhotoRecord {
    const signedUrl = photo.storage_path
      ? signWeddingGuestPhotoUrl(photo.id, photo.storage_path, scope, 'primary', 'original')
      : null;
    const thumbPath = photo.thumbnail_path || photo.storage_path;
    const thumbUrl = thumbPath
      ? signWeddingGuestPhotoUrl(photo.id, thumbPath, scope, 'thumb', 'original')
      : null;
    const origPath = photo.original_path || photo.storage_path;
    const origUrl = origPath
      ? signWeddingGuestPhotoUrl(photo.id, origPath, scope, 'original', 'original')
      : null;

    const signedVariants: SignedImageVariantsMap = {};
    const stored = photo.image_variants || {};
    for (const [tier, spec] of Object.entries(stored)) {
      if (!spec) continue;
      signedVariants[tier as ImageVariantTier] = {
        width: spec.width,
        height: spec.height,
        fallback_url: signWeddingGuestPhotoUrl(photo.id, spec.fallback_path, scope, tier, 'fallback'),
        ...(spec.webp_path
          ? { webp_url: signWeddingGuestPhotoUrl(photo.id, spec.webp_path, scope, tier, 'webp') }
          : {}),
        ...(spec.avif_path
          ? { avif_url: signWeddingGuestPhotoUrl(photo.id, spec.avif_path, scope, tier, 'avif') }
          : {}),
      };
    }

    return {
      id: photo.id,
      contribution_id: photo.contribution_id,
      experience_id: photo.experience_id,
      mime_type: photo.mime_type,
      size_bytes: Number(photo.size_bytes) || 0,
      caption: photo.caption || '',
      sort_order: Number(photo.sort_order) || 0,
      signed_url: signedUrl,
      thumbnail_url: thumbUrl,
      original_url: origUrl,
      image_variants: Object.keys(signedVariants).length > 0 ? signedVariants : undefined,
      created_at: photo.created_at,
    };
  }

  private async fetchRawContributionsAndPhotos(experienceId: string): Promise<{
    contribs: InternalContributionRow[];
    photosByContrib: Map<string, InternalGuestPhotoRow[]>;
  }> {
    const sb = getSupabaseAdminClient();
    let contribs: InternalContributionRow[] = [];
    let photos: InternalGuestPhotoRow[] = [];

    if (sb) {
      const [{ data: cData, error: cErr }, { data: pData, error: pErr }] = await Promise.all([
        sb
          .from('wedding_guest_contributions')
          .select('*')
          .eq('experience_id', experienceId)
          .order('created_at', { ascending: false }),
        sb
          .from('wedding_guest_photos')
          .select('*')
          .eq('experience_id', experienceId)
          .order('sort_order', { ascending: true }),
      ]);
      if (cErr) throw new Error(cErr.message);
      if (pErr) throw new Error(pErr.message);
      contribs = (cData || []) as InternalContributionRow[];
      photos = (pData || []) as InternalGuestPhotoRow[];
    } else {
      const db = readLocalDb();
      contribs = ((db.weddingGuestContributions || []) as unknown as InternalContributionRow[])
        .filter((c) => c.experience_id === experienceId)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      photos = ((db.weddingGuestPhotos || []) as unknown as InternalGuestPhotoRow[])
        .filter((p) => p.experience_id === experienceId)
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    }

    const photosByContrib = new Map<string, InternalGuestPhotoRow[]>();
    for (const p of photos) {
      const arr = photosByContrib.get(p.contribution_id) || [];
      arr.push(p);
      photosByContrib.set(p.contribution_id, arr);
    }
    return { contribs, photosByContrib };
  }

  async listContributions(
    experienceId: string,
    actor: UserProfile | null,
    options: {
      hasInviteSession?: boolean;
      status?: 'all' | 'approved' | 'pending' | 'rejected' | 'hidden' | 'featured';
      search?: string;
      sort?: 'newest' | 'oldest';
    } = {}
  ): Promise<{
    contributions: WeddingGuestContributionRecord[];
    stats: WeddingGuestModerationStats;
    canModerate: boolean;
  }> {
    await this.assertWeddingExperience(experienceId);
    const access = await platformStore.canAccessResource(
      actor,
      'experience',
      experienceId,
      Boolean(options.hasInviteSession)
    );
    if (!access.allowed) {
      throw new Error('FORBIDDEN: You do not have permission to view guest contributions for this wedding.');
    }

    const canModerate = access.canEditContent;
    const scope: 'admin' | 'public' = canModerate ? 'admin' : 'public';
    const { contribs, photosByContrib } = await this.fetchRawContributionsAndPhotos(experienceId);

    // Non-moderators (Viewers) ONLY ever see approved, non-hidden contributions
    const accessibleRows = canModerate
      ? contribs
      : contribs.filter((c) => c.approval_status === 'approved' && !c.is_hidden);

    const stats: WeddingGuestModerationStats = canModerate
      ? {
          total_submissions: contribs.length,
          total_photos: contribs.reduce(
            (sum, c) => sum + (photosByContrib.get(c.id)?.length || 0),
            0
          ),
          pending_count: contribs.filter((c) => c.approval_status === 'pending').length,
          approved_count: contribs.filter((c) => c.approval_status === 'approved').length,
          rejected_count: contribs.filter((c) => c.approval_status === 'rejected').length,
          hidden_count: contribs.filter((c) => c.is_hidden).length,
          featured_count: contribs.filter((c) => c.is_featured && c.approval_status === 'approved').length,
        }
      : {
          total_submissions: accessibleRows.length,
          total_photos: accessibleRows.reduce(
            (sum, c) => sum + (photosByContrib.get(c.id)?.length || 0),
            0
          ),
          pending_count: 0,
          approved_count: accessibleRows.length,
          rejected_count: 0,
          hidden_count: 0,
          featured_count: accessibleRows.filter((c) => c.is_featured).length,
        };

    const statusFilter = options.status || 'all';
    const q = (options.search || '').trim().toLowerCase();

    let filtered = accessibleRows.filter((c) => {
      if (canModerate) {
        if (statusFilter === 'approved' && (c.approval_status !== 'approved' || c.is_hidden)) return false;
        if (statusFilter === 'pending' && c.approval_status !== 'pending') return false;
        if (statusFilter === 'rejected' && c.approval_status !== 'rejected') return false;
        if (statusFilter === 'hidden' && !c.is_hidden) return false;
        if (statusFilter === 'featured' && (!c.is_featured || c.approval_status !== 'approved')) return false;
      } else if (statusFilter === 'featured' && !c.is_featured) {
        return false;
      }

      if (q) {
        const photos = photosByContrib.get(c.id) || [];
        const hay = `${c.guest_name} ${c.message} ${photos.map((p) => p.caption).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (options.sort === 'oldest') {
      filtered = [...filtered].sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    } else {
      filtered = [...filtered].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    }

    const contributions: WeddingGuestContributionRecord[] = filtered.map((c) => ({
      id: c.id,
      experience_id: c.experience_id,
      guest_name: c.guest_name || 'Wedding Guest',
      is_anonymous: Boolean(c.is_anonymous),
      message: c.message || '',
      source: 'qr_guest_upload',
      approval_status: c.approval_status,
      is_hidden: Boolean(c.is_hidden),
      is_featured: Boolean(c.is_featured),
      moderation_note: canModerate ? c.moderation_note || '' : '',
      moderated_by: canModerate ? c.moderated_by || null : null,
      moderated_at: canModerate ? c.moderated_at || null : null,
      photos: (photosByContrib.get(c.id) || []).map((p) => this.signGuestPhoto(p, scope)),
      created_at: c.created_at,
      updated_at: c.updated_at,
    }));

    return { contributions, stats, canModerate };
  }

  async getApprovedContributionsWithBuffersForPdf(
    experienceId: string,
    selectedIds?: string[]
  ): Promise<
    Array<{
      contribution: InternalContributionRow;
      photos: Array<{ photo: InternalGuestPhotoRow; buffer: Buffer | null }>;
    }>
  > {
    const { contribs, photosByContrib } = await this.fetchRawContributionsAndPhotos(experienceId);
    const idSet =
      Array.isArray(selectedIds) && selectedIds.length > 0 ? new Set(selectedIds) : null;

    const approved = contribs.filter(
      (c) =>
        c.approval_status === 'approved' &&
        !c.is_hidden &&
        (!idSet || idSet.has(c.id))
    );

    return Promise.all(
      approved.map(async (c) => {
        const rawPhotos = photosByContrib.get(c.id) || [];
        const withBuffers = await Promise.all(
          rawPhotos.map(async (p) => ({
            photo: p,
            buffer: await platformStore.loadStorageBuffer(p.storage_path || p.original_path),
          }))
        );
        return { contribution: c, photos: withBuffers };
      })
    );
  }

  async moderateContribution(
    experienceId: string,
    contributionId: string,
    updates: {
      action?: 'approve' | 'reject' | 'hide' | 'unhide' | 'feature' | 'unfeature' | 'edit';
      guest_name?: string;
      message?: string;
      moderation_note?: string;
    },
    actor: UserProfile
  ): Promise<WeddingGuestContributionRecord> {
    const exp = await this.assertOwnerOrEditor(experienceId, actor);
    const { contribs, photosByContrib } = await this.fetchRawContributionsAndPhotos(experienceId);
    const target = contribs.find((c) => c.id === contributionId);
    if (!target) throw new Error('NOT_FOUND: Guest contribution not found.');

    const now = new Date().toISOString();
    const actorUuid = isUuidString(actor.id) ? actor.id : null;
    const patch: Partial<InternalContributionRow> = { updated_at: now };

    if (updates.action === 'approve') {
      patch.approval_status = 'approved';
      patch.is_hidden = false;
      patch.moderated_by = actorUuid;
      patch.moderated_at = now;
    } else if (updates.action === 'reject') {
      patch.approval_status = 'rejected';
      patch.is_featured = false;
      patch.moderated_by = actorUuid;
      patch.moderated_at = now;
      // Cleanly remove rejected photo binaries & variants from private storage and credit quota!
      const photosToPurge = photosByContrib.get(contributionId) || [];
      const paths = photosToPurge.flatMap(collectPhotoStoragePaths);
      const ownerUserIdHint =
        exp.owner_user_id || (await resolveResourceOwnerUserId('experience', experienceId, actor.id));
      await removeStoragePathsWithQuotaAccount({
        paths,
        ownerUserIdHint,
      });
      await this.deletePhotoRowsForContribution(contributionId);
      photosByContrib.set(contributionId, []);
    } else if (updates.action === 'hide') {
      patch.is_hidden = true;
    } else if (updates.action === 'unhide') {
      patch.is_hidden = false;
    } else if (updates.action === 'feature') {
      patch.is_featured = true;
    } else if (updates.action === 'unfeature') {
      patch.is_featured = false;
    }

    if (updates.guest_name !== undefined) {
      patch.guest_name = String(updates.guest_name).trim().slice(0, 100) || 'Wedding Guest';
    }
    if (updates.message !== undefined) {
      patch.message = String(updates.message).trim().slice(0, 1500);
    }
    if (updates.moderation_note !== undefined) {
      patch.moderation_note = String(updates.moderation_note).trim().slice(0, 500);
    }

    const sb = getSupabaseAdminClient();
    let updatedRow: InternalContributionRow;
    if (sb) {
      const { data, error } = await sb
        .from('wedding_guest_contributions')
        .update(patch)
        .eq('id', contributionId)
        .eq('experience_id', experienceId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to update guest contribution.');
      updatedRow = data as InternalContributionRow;
    } else {
      const db = readLocalDb();
      const rows = (db.weddingGuestContributions || []) as unknown as InternalContributionRow[];
      const idx = rows.findIndex((r) => r.id === contributionId && r.experience_id === experienceId);
      if (idx < 0) throw new Error('NOT_FOUND: Guest contribution not found.');
      rows[idx] = { ...rows[idx], ...patch };
      db.weddingGuestContributions = rows as unknown as Array<Record<string, unknown>>;
      writeLocalDb(db);
      updatedRow = rows[idx];
    }

    await repository.logActivity(null, actorUuid, 'wedding_guest_moderated', {
      experienceId,
      contributionId,
      action: updates.action || 'edit',
    });

    return {
      id: updatedRow.id,
      experience_id: updatedRow.experience_id,
      guest_name: updatedRow.guest_name || 'Wedding Guest',
      is_anonymous: Boolean(updatedRow.is_anonymous),
      message: updatedRow.message || '',
      source: 'qr_guest_upload',
      approval_status: updatedRow.approval_status,
      is_hidden: Boolean(updatedRow.is_hidden),
      is_featured: Boolean(updatedRow.is_featured),
      moderation_note: updatedRow.moderation_note || '',
      moderated_by: updatedRow.moderated_by || null,
      moderated_at: updatedRow.moderated_at || null,
      photos: (photosByContrib.get(contributionId) || []).map((p) => this.signGuestPhoto(p, 'admin')),
      created_at: updatedRow.created_at,
      updated_at: updatedRow.updated_at,
    };
  }

  async bulkApproveContributions(
    experienceId: string,
    contributionIds: string[] | undefined,
    actor: UserProfile
  ): Promise<{ approvedCount: number }> {
    await this.assertOwnerOrEditor(experienceId, actor);
    const { contribs } = await this.fetchRawContributionsAndPhotos(experienceId);
    const idSet =
      Array.isArray(contributionIds) && contributionIds.length > 0 ? new Set(contributionIds) : null;
    const toApprove = contribs.filter(
      (c) => c.approval_status === 'pending' && (!idSet || idSet.has(c.id))
    );
    if (toApprove.length === 0) return { approvedCount: 0 };

    const now = new Date().toISOString();
    const actorUuid = isUuidString(actor.id) ? actor.id : null;
    const targetIds = new Set(toApprove.map((c) => c.id));

    const sb = getSupabaseAdminClient();
    if (sb) {
      for (const c of toApprove) {
        await sb
          .from('wedding_guest_contributions')
          .update({
            approval_status: 'approved',
            is_hidden: false,
            moderated_by: actorUuid,
            moderated_at: now,
            updated_at: now,
          })
          .eq('id', c.id)
          .eq('experience_id', experienceId);
      }
    } else {
      const db = readLocalDb();
      const rows = (db.weddingGuestContributions || []) as unknown as InternalContributionRow[];
      for (const r of rows) {
        if (r.experience_id === experienceId && targetIds.has(r.id)) {
          r.approval_status = 'approved';
          r.is_hidden = false;
          r.moderated_by = actorUuid;
          r.moderated_at = now;
          r.updated_at = now;
        }
      }
      db.weddingGuestContributions = rows as unknown as Array<Record<string, unknown>>;
      writeLocalDb(db);
    }

    return { approvedCount: toApprove.length };
  }

  private async deletePhotoRowsForContribution(contributionId: string): Promise<void> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      await sb.from('wedding_guest_photos').delete().eq('contribution_id', contributionId);
      return;
    }
    const db = readLocalDb();
    db.weddingGuestPhotos = (db.weddingGuestPhotos || []).filter(
      (p) => p.contribution_id !== contributionId
    );
    writeLocalDb(db);
  }

  async deleteContribution(
    experienceId: string,
    contributionId: string,
    actor: UserProfile
  ): Promise<void> {
    const exp = await this.assertOwnerOrEditor(experienceId, actor);
    const { contribs, photosByContrib } = await this.fetchRawContributionsAndPhotos(experienceId);
    const target = contribs.find((c) => c.id === contributionId);
    if (!target) throw new Error('NOT_FOUND: Guest contribution not found.');

    const photos = photosByContrib.get(contributionId) || [];
    const ownerUserIdHint =
      exp.owner_user_id || (await resolveResourceOwnerUserId('experience', experienceId, actor.id));
    await removeStoragePathsWithQuotaAccount({
      paths: photos.flatMap(collectPhotoStoragePaths),
      ownerUserIdHint,
    });
    await this.deletePhotoRowsForContribution(contributionId);

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { error } = await sb
        .from('wedding_guest_contributions')
        .delete()
        .eq('id', contributionId)
        .eq('experience_id', experienceId);
      if (error) throw new Error(error.message);
      return;
    }

    const db = readLocalDb();
    db.weddingGuestContributions = (db.weddingGuestContributions || []).filter(
      (c) => !(c.id === contributionId && c.experience_id === experienceId)
    );
    writeLocalDb(db);
  }

  async resolveGuestPhotoFile(
    photoId: string,
    scope: string,
    tier: string,
    format: string,
    expStr: string,
    sig: string
  ): Promise<{ absPath?: string; signedRedirectUrl?: string; mimeType: string }> {
    if (scope !== 'public' && scope !== 'admin') {
      throw new Error('FORBIDDEN: Invalid media scope.');
    }

    let photo: InternalGuestPhotoRow | null = null;
    let contrib: InternalContributionRow | null = null;

    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data: p } = await sb
        .from('wedding_guest_photos')
        .select('*')
        .eq('id', photoId)
        .maybeSingle();
      if (p) {
        photo = p as InternalGuestPhotoRow;
        const { data: c } = await sb
          .from('wedding_guest_contributions')
          .select('*')
          .eq('id', photo.contribution_id)
          .maybeSingle();
        contrib = (c as InternalContributionRow) || null;
      }
    } else {
      const db = readLocalDb();
      photo =
        ((db.weddingGuestPhotos || []) as unknown as InternalGuestPhotoRow[]).find(
          (p) => p.id === photoId
        ) || null;
      if (photo) {
        contrib =
          ((db.weddingGuestContributions || []) as unknown as InternalContributionRow[]).find(
            (c) => c.id === photo!.contribution_id
          ) || null;
      }
    }

    if (!photo || !contrib) {
      throw new Error('NOT_FOUND: Guest photograph not found.');
    }

    // Strict moderation privacy enforcement: pending/rejected/hidden photos cannot be fetched via public scope!
    if (contrib.approval_status === 'rejected') {
      throw new Error('FORBIDDEN: Rejected uploads are not accessible.');
    }
    if (scope === 'public' && (contrib.approval_status !== 'approved' || contrib.is_hidden)) {
      throw new Error('FORBIDDEN: Unapproved or hidden guest photographs cannot be viewed publicly.');
    }

    let targetPath = photo.storage_path;
    if (tier === 'thumb') {
      targetPath = photo.thumbnail_path || photo.storage_path;
    } else if (tier === 'original') {
      targetPath = photo.original_path || photo.storage_path;
    } else if (tier !== 'primary' && photo.image_variants) {
      const spec = photo.image_variants[tier as ImageVariantTier];
      if (spec) {
        if (format === 'avif' && spec.avif_path) targetPath = spec.avif_path;
        else if (format === 'webp' && spec.webp_path) targetPath = spec.webp_path;
        else targetPath = spec.fallback_path || targetPath;
      }
    }

    if (!targetPath) {
      throw new Error('NOT_FOUND: Image file unavailable.');
    }

    if (!verifyWeddingGuestPhotoSignature(photo.id, targetPath, scope, tier, format, expStr, sig)) {
      throw new Error('FORBIDDEN: Invalid or expired photograph signature.');
    }

    const mimeType = getContentTypeFromPath(targetPath) || photo.mime_type || 'image/jpeg';
    if (sb) {
      const { data } = await sb.storage.from(getStorageBucketName()).createSignedUrl(targetPath, 300);
      if (!data?.signedUrl) throw new Error('NOT_FOUND: Photograph missing in storage.');
      return { signedRedirectUrl: data.signedUrl, mimeType };
    }

    const absPath = resolveSafeUploadPath(targetPath);
    if (!fs.existsSync(absPath)) throw new Error('NOT_FOUND: Photograph missing on disk.');
    return { absPath, mimeType };
  }

  async resolveCoverPhotoFile(
    experienceId: string,
    scope: string,
    expStr: string,
    sig: string
  ): Promise<{ absPath?: string; signedRedirectUrl?: string; mimeType: string }> {
    if (scope !== 'public' && scope !== 'admin') {
      throw new Error('FORBIDDEN: Invalid media scope.');
    }

    const sb = getSupabaseAdminClient();
    let row: InternalWeddingShareRow | null = null;
    if (sb) {
      const { data } = await sb
        .from('wedding_guest_share_settings')
        .select('*')
        .eq('experience_id', experienceId)
        .maybeSingle();
      row = (data as InternalWeddingShareRow) || null;
    } else {
      const db = readLocalDb();
      row =
        ((db.weddingShareSettings || []) as unknown as InternalWeddingShareRow[]).find(
          (r) => r.experience_id === experienceId
        ) || null;
    }

    if (!row || !row.cover_storage_path) {
      throw new Error('NOT_FOUND: Cover photograph not configured.');
    }

    if (scope === 'public') {
      if (!row.enabled || row.token_revoked_at || isTokenExpired(row.closes_at) || !row.show_cover_photo) {
        throw new Error('FORBIDDEN: Wedding sharing cover photo is not publicly available.');
      }
    }

    const tokenHashForVerify =
      scope === 'public'
        ? row.token_hash || ''
        : row.token_hash || 'admin-preview';
    const valid =
      verifyWeddingShareCoverSignature(experienceId, row.cover_storage_path, tokenHashForVerify, scope, expStr, sig) ||
      (scope === 'admin' &&
        verifyWeddingShareCoverSignature(experienceId, row.cover_storage_path, 'admin-preview', 'admin', expStr, sig));

    if (!valid) {
      throw new Error('FORBIDDEN: Invalid or expired cover photograph signature.');
    }

    const mimeType = getContentTypeFromPath(row.cover_storage_path) || 'image/webp';
    if (sb) {
      const { data } = await sb.storage
        .from(getStorageBucketName())
        .createSignedUrl(row.cover_storage_path, 300);
      if (!data?.signedUrl) throw new Error('NOT_FOUND: Cover photo missing in storage.');
      return { signedRedirectUrl: data.signedUrl, mimeType };
    }

    const absPath = resolveSafeUploadPath(row.cover_storage_path);
    if (!fs.existsSync(absPath)) throw new Error('NOT_FOUND: Cover photo missing on disk.');
    return { absPath, mimeType };
  }
}

export const weddingGuestSharing = new WeddingGuestSharingService();
