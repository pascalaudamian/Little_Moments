import crypto from 'node:crypto';
import type {
  FontChoice,
  PdfBookDraftRecord,
  PdfBookPageOverride,
  PdfBookStudioDraftResponse,
  PdfBookStudioItem,
  PdfBookStudioPhotoOption,
  PdfCoverCropConfig,
  PdfTemplateId,
  ResourceType,
  UserProfile,
} from '../src/types/calendar.ts';
import {
  ALL_PDF_TEMPLATES,
  getDefaultPdfTemplateForContext,
  getPdfTemplate,
} from '../src/lib/pdfTemplates.ts';
import {
  getSupabaseAdminClient,
  readLocalDb,
  repository,
  writeLocalDb,
} from './store.ts';
import { platformStore } from './platformStore.ts';
import { weddingGuestSharing } from './weddingGuestSharing.ts';
import { isDateUnlocked } from './timezone.ts';
import type { PdfBookPageEntry } from './pdfExport.ts';

const VALID_FONT_CHOICES = new Set<FontChoice>([
  'cormorant',
  'playfair',
  'fraunces',
  'lora',
  'outfit',
  'dm-sans',
  'plus-jakarta',
]);

const VALID_TEMPLATE_IDS = new Set<string>(ALL_PDF_TEMPLATES.map((t) => t.id));
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const SAFE_KEY_RE = /^[a-zA-Z0-9:_-]{1,180}$/;

function isMissingDraftTableError(err?: { message?: string; code?: string } | null): boolean {
  if (!err) return false;
  const msg = String(err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

export function normalizeCoverCrop(raw?: Partial<PdfCoverCropConfig> | null): PdfCoverCropConfig {
  const fx = typeof raw?.focalX === 'number' && Number.isFinite(raw.focalX) ? raw.focalX : 0.5;
  const fy = typeof raw?.focalY === 'number' && Number.isFinite(raw.focalY) ? raw.focalY : 0.5;
  const z = typeof raw?.zoom === 'number' && Number.isFinite(raw.zoom) ? raw.zoom : 1;
  return {
    focalX: Math.min(1, Math.max(0, Number(fx.toFixed(4)))),
    focalY: Math.min(1, Math.max(0, Number(fy.toFixed(4)))),
    zoom: Math.min(3, Math.max(1, Number(z.toFixed(3)))),
  };
}

export function sanitizePageOverrides(raw: unknown): PdfBookPageOverride[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: PdfBookPageOverride[] = [];
  for (let i = 0; i < raw.length && cleaned.length < 500; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const key = typeof obj.key === 'string' ? obj.key.trim() : '';
    if (!key || !SAFE_KEY_RE.test(key) || seen.has(key)) continue;
    seen.add(key);

    const included = obj.included !== false;
    const entry: PdfBookPageOverride = {
      key,
      included,
      order:
        typeof obj.order === 'number' && Number.isFinite(obj.order)
          ? Math.max(0, Math.min(5000, Math.round(obj.order)))
          : cleaned.length,
    };
    if (typeof obj.title === 'string') {
      entry.title = obj.title.slice(0, 160).trim();
    }
    if (typeof obj.caption === 'string') {
      entry.caption = obj.caption.slice(0, 800).trim();
    }
    cleaned.push(entry);
  }
  return cleaned;
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function sanitizePdfDraftInput(
  resourceType: ResourceType,
  resourceId: string,
  payload: Record<string, unknown>,
  userId: string,
  existing?: PdfBookDraftRecord | null
): PdfBookDraftRecord {
  const defaultTpl = getDefaultPdfTemplateForContext(resourceType);
  const rawTemplateId = typeof payload.templateId === 'string' ? payload.templateId.trim() : '';
  const templateId: PdfTemplateId = VALID_TEMPLATE_IDS.has(rawTemplateId)
    ? (rawTemplateId as PdfTemplateId)
    : existing?.templateId || defaultTpl.id;

  const tplDef = getPdfTemplate(templateId);

  const pageSize =
    payload.pageSize === 'letter' || payload.pageSize === 'square' || payload.pageSize === 'a4'
      ? payload.pageSize
      : existing?.pageSize || 'a4';

  const orientation =
    payload.orientation === 'landscape' || payload.orientation === 'portrait'
      ? payload.orientation
      : existing?.orientation || 'portrait';

  const rawFont = typeof payload.fontChoice === 'string' ? payload.fontChoice.trim() : '';
  const fontChoice: FontChoice = VALID_FONT_CHOICES.has(rawFont as FontChoice)
    ? (rawFont as FontChoice)
    : existing?.fontChoice || tplDef.defaultFont;

  const photoLayout =
    payload.photoLayout === 'single' || payload.photoLayout === 'editorial' || payload.photoLayout === 'grid'
      ? payload.photoLayout
      : existing?.photoLayout || tplDef.defaultPhotoLayout;

  const bgColorRaw = typeof payload.backgroundColor === 'string' ? payload.backgroundColor.trim() : '';
  const textColorRaw = typeof payload.textColor === 'string' ? payload.textColor.trim() : '';
  const accentColorRaw = typeof payload.accentColor === 'string' ? payload.accentColor.trim() : '';

  const coverPhotoKeyRaw =
    payload.coverPhotoKey === null
      ? null
      : typeof payload.coverPhotoKey === 'string'
        ? payload.coverPhotoKey.trim()
        : existing?.coverPhotoKey ?? null;
  const coverPhotoKey =
    coverPhotoKeyRaw && SAFE_KEY_RE.test(coverPhotoKeyRaw) ? coverPhotoKeyRaw : null;

  const selectedGuestIds = Array.isArray(payload.selectedGuestContributionIds)
    ? payload.selectedGuestContributionIds
        .filter((id): id is string => typeof id === 'string' && SAFE_KEY_RE.test(id))
        .slice(0, 300)
    : existing?.selectedGuestContributionIds || [];

  return {
    id: existing?.id || crypto.randomUUID(),
    resourceType,
    resourceId,
    templateId,
    coverTitle:
      payload.coverTitle !== undefined
        ? clampString(payload.coverTitle, 160)
        : existing?.coverTitle || '',
    coverSubtitle:
      payload.coverSubtitle !== undefined
        ? clampString(payload.coverSubtitle, 240)
        : existing?.coverSubtitle || '',
    dedicationText:
      payload.dedicationText !== undefined
        ? clampString(payload.dedicationText, 1500)
        : existing?.dedicationText || '',
    coverPhotoKey,
    coverCrop:
      payload.coverCrop !== undefined
        ? normalizeCoverCrop(payload.coverCrop as Partial<PdfCoverCropConfig>)
        : existing?.coverCrop || { focalX: 0.5, focalY: 0.5, zoom: 1 },
    pageSize,
    orientation,
    fontChoice,
    backgroundColor: HEX_COLOR_RE.test(bgColorRaw)
      ? bgColorRaw
      : existing?.backgroundColor || tplDef.palette.paper,
    textColor: HEX_COLOR_RE.test(textColorRaw)
      ? textColorRaw
      : existing?.textColor || tplDef.palette.ink,
    accentColor: HEX_COLOR_RE.test(accentColorRaw)
      ? accentColorRaw
      : existing?.accentColor || tplDef.palette.primaryAccent,
    photoLayout,
    includeCaptions:
      typeof payload.includeCaptions === 'boolean'
        ? payload.includeCaptions
        : existing?.includeCaptions ?? true,
    includeDates:
      typeof payload.includeDates === 'boolean'
        ? payload.includeDates
        : existing?.includeDates ?? true,
    includePageNumbers:
      typeof payload.includePageNumbers === 'boolean'
        ? payload.includePageNumbers
        : existing?.includePageNumbers ?? true,
    orderMode:
      payload.orderMode === 'reverse' || payload.orderMode === 'chronological'
        ? payload.orderMode
        : existing?.orderMode || 'chronological',
    includeGuestContributions:
      typeof payload.includeGuestContributions === 'boolean'
        ? payload.includeGuestContributions
        : existing?.includeGuestContributions ?? true,
    selectedGuestContributionIds: selectedGuestIds,
    pageOverrides:
      payload.pageOverrides !== undefined
        ? sanitizePageOverrides(payload.pageOverrides)
        : existing?.pageOverrides || [],
    updatedAt: new Date().toISOString(),
    updatedBy: userId,
  };
}

export async function getPdfBookDraftRecord(
  resourceType: ResourceType,
  resourceId: string
): Promise<PdfBookDraftRecord | null> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('pdf_book_drafts')
        .select('id, resource_type, resource_id, draft_json, updated_at, updated_by')
        .eq('resource_type', resourceType)
        .eq('resource_id', resourceId)
        .maybeSingle();
      if (!error && data) {
        const draftJson = ((data.draft_json as Record<string, unknown>) || {}) as Record<string, unknown>;
        return sanitizePdfDraftInput(
          resourceType,
          resourceId,
          draftJson,
          (data.updated_by as string) || '',
          {
            id: String(data.id),
            resourceType,
            resourceId,
            templateId: getDefaultPdfTemplateForContext(resourceType).id,
            coverTitle: '',
            coverSubtitle: '',
            dedicationText: '',
            coverPhotoKey: null,
            coverCrop: { focalX: 0.5, focalY: 0.5, zoom: 1 },
            pageSize: 'a4',
            orientation: 'portrait',
            fontChoice: 'cormorant',
            backgroundColor: '',
            textColor: '',
            accentColor: '',
            photoLayout: 'editorial',
            includeCaptions: true,
            includeDates: true,
            includePageNumbers: true,
            orderMode: 'chronological',
            includeGuestContributions: true,
            selectedGuestContributionIds: [],
            pageOverrides: [],
            updatedAt: String(data.updated_at || new Date().toISOString()),
            updatedBy: (data.updated_by as string | null) || null,
          }
        );
      }
      if (error && !isMissingDraftTableError(error)) {
        throw new Error(error.message);
      }
    } catch (err) {
      if (!isMissingDraftTableError(err as { message?: string; code?: string })) {
        throw err;
      }
    }
  }

  const db = readLocalDb();
  const list = (db.pdfBookDrafts || []) as Array<Record<string, unknown>>;
  const row = list.find(
    (r) => r.resourceType === resourceType && r.resourceId === resourceId
  );
  if (!row) return null;
  const hydrated = sanitizePdfDraftInput(
    resourceType,
    resourceId,
    row,
    typeof row.updatedBy === 'string' ? row.updatedBy : '',
    null
  );
  if (typeof row.id === 'string' && row.id.trim()) {
    hydrated.id = row.id;
  }
  if (typeof row.updatedAt === 'string' && row.updatedAt.trim()) {
    hydrated.updatedAt = row.updatedAt;
  }
  return hydrated;
}

export async function upsertPdfBookDraftRecord(
  resourceType: ResourceType,
  resourceId: string,
  payload: Record<string, unknown>,
  userId: string
): Promise<PdfBookDraftRecord> {
  const existing = await getPdfBookDraftRecord(resourceType, resourceId);
  const next = sanitizePdfDraftInput(resourceType, resourceId, payload, userId, existing);

  const sb = getSupabaseAdminClient();
  if (sb) {
    try {
      const { data: existingRow } = await sb
        .from('pdf_book_drafts')
        .select('id')
        .eq('resource_type', resourceType)
        .eq('resource_id', resourceId)
        .maybeSingle();

      if (existingRow?.id) {
        const { error } = await sb
          .from('pdf_book_drafts')
          .update({
            draft_json: next,
            updated_by: userId,
            updated_at: next.updatedAt,
          })
          .eq('id', existingRow.id);
        if (!error) return { ...next, id: String(existingRow.id) };
        if (!isMissingDraftTableError(error)) throw new Error(error.message);
      } else {
        const { error } = await sb.from('pdf_book_drafts').insert({
          id: next.id,
          resource_type: resourceType,
          resource_id: resourceId,
          draft_json: next,
          updated_by: userId,
          created_at: next.updatedAt,
          updated_at: next.updatedAt,
        });
        if (!error) return next;
        if (!isMissingDraftTableError(error)) throw new Error(error.message);
      }
    } catch (err) {
      if (!isMissingDraftTableError(err as { message?: string; code?: string })) {
        throw err;
      }
    }
  }

  const db = readLocalDb();
  const list = (db.pdfBookDrafts || []) as Array<Record<string, unknown>>;
  const idx = list.findIndex(
    (r) => r.resourceType === resourceType && r.resourceId === resourceId
  );
  const recordObj = next as unknown as Record<string, unknown>;
  if (idx >= 0) {
    list[idx] = recordObj;
  } else {
    list.push(recordObj);
  }
  db.pdfBookDrafts = list;
  writeLocalDb(db);
  return next;
}

export async function buildPdfBookStudioPayload(
  resourceType: ResourceType,
  resourceId: string,
  user: UserProfile,
  canEditContent: boolean
): Promise<PdfBookStudioDraftResponse> {
  const draft = await getPdfBookDraftRecord(resourceType, resourceId);
  const items: PdfBookStudioItem[] = [];
  const photos: PdfBookStudioPhotoOption[] = [];
  const scope: 'admin' | 'public' = canEditContent ? 'admin' : 'public';

  let coverTitle = 'STORYNORA Keepsake Book';
  let coverSubtitle = '';
  let dedicationText = '';
  let bookKind: 'advent_calendar' | 'baby_first_year' | 'keepsake' = 'keepsake';

  if (resourceType === 'calendar') {
    bookKind = 'advent_calendar';
    const settings = await repository.getCalendarSettings(resourceId);
    coverTitle = settings.calendar_title;
    coverSubtitle = settings.hero_subtitle || '';
    dedicationText =
      'Every window opened brings back warm December light, laughter, and family traditions preserved with love.';
    const days = await repository.getAdminDays(settings.id);
    for (const d of days) {
      const isUnlocked =
        canEditContent ||
        (isDateUnlocked(d.scheduled_date, settings.timezone) &&
          (d.status === 'published' || d.status === 'scheduled'));
      if (!isUnlocked) continue;
      if (!d.photo_title && !d.message && !d.caption && !d.storage_path && !d.original_path) {
        continue;
      }
      const key = `cal-day:${d.day_number}`;
      const hasPhoto = Boolean(d.original_path || d.storage_path);
      const urls = hasPhoto
        ? await repository.getSignedUrlForDay(d, scope)
        : { photo_url: null, thumbnail_url: null };
      const thumb = urls.thumbnail_url || urls.photo_url || null;
      const preview = urls.photo_url || urls.thumbnail_url || null;
      const title = d.photo_title || `Day ${d.day_number}`;
      items.push({
        key,
        defaultTitle: title,
        defaultCaption: d.caption || '',
        defaultBody: d.message || '',
        dateLabel: d.scheduled_date || '',
        badgeLabel: `DAY ${String(d.day_number).padStart(2, '0')}`,
        hasPhoto,
        photoKey: hasPhoto ? key : null,
        thumbnailUrl: thumb,
        previewUrl: preview,
      });
      if (hasPhoto && preview) {
        photos.push({
          key,
          label: `Day ${d.day_number} · ${title}`,
          dateLabel: d.scheduled_date || '',
          thumbnailUrl: thumb,
          previewUrl: preview,
        });
      }
    }
  } else if (resourceType === 'memory_wall') {
    const detail = await repository.getMemoryWallDetail(resourceId, user, false);
    coverTitle = detail.wall.title;
    coverSubtitle = detail.wall.description || '';
    dedicationText =
      detail.wall.description ||
      'A curated heirloom gathering the everyday moments, stories, and voices we want to carry forever.';
    const sorted = [...detail.entries].sort((a, b) =>
      (a.entry_date || a.created_at).localeCompare(b.entry_date || b.created_at)
    );
    for (const e of sorted) {
      const key = `wall-entry:${e.id}`;
      const firstMediaImg = Array.isArray(e.media_items)
        ? e.media_items.find((m) => m.media_kind === 'image' && (m.signed_url || m.thumbnail_url))
        : undefined;
      const thumb = e.thumbnail_url || e.photo_url || firstMediaImg?.thumbnail_url || firstMediaImg?.signed_url || null;
      const preview = e.photo_url || e.thumbnail_url || firstMediaImg?.signed_url || firstMediaImg?.thumbnail_url || null;
      const hasPhoto = Boolean(preview);
      const title = e.title || 'Memory';
      items.push({
        key,
        defaultTitle: title,
        defaultCaption: e.caption || '',
        defaultBody: e.description || '',
        dateLabel: String(e.entry_date || e.created_at || '').slice(0, 10),
        hasPhoto,
        photoKey: hasPhoto ? key : null,
        thumbnailUrl: thumb,
        previewUrl: preview,
      });
      if (hasPhoto && preview) {
        photos.push({
          key,
          label: title,
          dateLabel: String(e.entry_date || '').slice(0, 10),
          thumbnailUrl: thumb,
          previewUrl: preview,
        });
      }
    }
  } else {
    const detail = await platformStore.getExperienceDetail(resourceId, user, false);
    if (detail.experience.experience_type === 'baby_first_year') {
      bookKind = 'baby_first_year';
    }
    coverTitle = detail.experience.title;
    coverSubtitle = detail.experience.subtitle || detail.experience.description || '';
    dedicationText =
      detail.experience.description ||
      detail.experience.subtitle ||
      'Captured chapters and sweet milestones preserved together for generations to come.';

    const chapterMap = new Map(detail.chapters.map((c) => [c.id, c]));
    const sortedEntries = [...detail.entries].sort((a, b) =>
      (a.entry_date || a.created_at).localeCompare(b.entry_date || b.created_at)
    );
    for (const e of sortedEntries) {
      const key = `exp-entry:${e.id}`;
      const ch = e.chapter_id ? chapterMap.get(e.chapter_id) : undefined;
      const firstMediaImg = Array.isArray(e.media_items)
        ? e.media_items.find((m) => m.media_kind === 'image' && (m.signed_url || m.thumbnail_url))
        : undefined;
      const thumb = e.thumbnail_url || e.photo_url || firstMediaImg?.thumbnail_url || firstMediaImg?.signed_url || null;
      const preview = e.photo_url || e.thumbnail_url || firstMediaImg?.signed_url || firstMediaImg?.thumbnail_url || null;
      const hasPhoto = Boolean(preview);
      const title = e.title || ch?.title || 'Keepsake Chapter';
      items.push({
        key,
        defaultTitle: title,
        defaultCaption: e.caption || '',
        defaultBody: e.body || '',
        dateLabel: String(e.entry_date || e.created_at || '').slice(0, 10),
        badgeLabel: ch ? `Month ${ch.chapter_index}` : undefined,
        chapterTitle: ch?.title,
        hasPhoto,
        photoKey: hasPhoto ? key : null,
        thumbnailUrl: thumb,
        previewUrl: preview,
      });
      if (hasPhoto && preview) {
        photos.push({
          key,
          label: title,
          dateLabel: String(e.entry_date || '').slice(0, 10),
          thumbnailUrl: thumb,
          previewUrl: preview,
        });
      }
    }

    if (detail.experience.experience_type === 'wedding') {
      const { contributions } = await weddingGuestSharing
        .listContributions(resourceId, user, { status: 'approved', sort: 'oldest' })
        .catch(() => ({ contributions: [] }));
      for (const c of contributions) {
        if (c.approval_status !== 'approved' || c.is_hidden) continue;
        const guestName = c.guest_name || 'Wedding Guest';
        const dateStr = String(c.created_at || '').slice(0, 10);
        if (c.photos.length === 0) {
          if (!c.message) continue;
          const key = `wedding-guest:${c.id}:wish`;
          items.push({
            key,
            defaultTitle: `Guestbook Wish · ${guestName}`,
            defaultCaption: '',
            defaultBody: c.message,
            dateLabel: dateStr,
            badgeLabel: 'Guest Wish',
            hasPhoto: false,
            photoKey: null,
            thumbnailUrl: null,
            previewUrl: null,
          });
        } else {
          for (let idx = 0; idx < c.photos.length; idx++) {
            const p = c.photos[idx];
            const key = `wedding-guest:${c.id}:photo:${idx}`;
            const thumb = p.thumbnail_url || p.signed_url || null;
            const preview = p.signed_url || p.thumbnail_url || null;
            const title =
              c.photos.length > 1
                ? `Shared by ${guestName} (${idx + 1}/${c.photos.length})`
                : `Shared by ${guestName}`;
            items.push({
              key,
              defaultTitle: title,
              defaultCaption: p.caption || '',
              defaultBody: idx === 0 ? c.message || '' : '',
              dateLabel: dateStr,
              badgeLabel: 'Wedding Guest',
              hasPhoto: Boolean(preview),
              photoKey: preview ? key : null,
              thumbnailUrl: thumb,
              previewUrl: preview,
            });
            if (preview) {
              photos.push({
                key,
                label: title,
                dateLabel: dateStr,
                thumbnailUrl: thumb,
                previewUrl: preview,
              });
            }
          }
        }
      }
    }
  }

  return {
    draft,
    items,
    photos,
    canSaveDraft: canEditContent,
    defaults: {
      coverTitle,
      coverSubtitle,
      dedicationText,
      bookKind,
    },
  };
}

export async function resolveAuthorizedCoverPhotoBuffer(
  resourceType: ResourceType,
  resourceId: string,
  coverPhotoKey: string | null | undefined,
  user: UserProfile,
  canEditContent: boolean
): Promise<Buffer | null> {
  if (!coverPhotoKey || !SAFE_KEY_RE.test(coverPhotoKey)) return null;

  if (resourceType === 'calendar' && coverPhotoKey.startsWith('cal-day:')) {
    const dayNum = Number(coverPhotoKey.slice('cal-day:'.length));
    if (!Number.isInteger(dayNum) || dayNum < 1) return null;
    const settings = await repository.getCalendarSettings(resourceId);
    const days = await repository.getAdminDays(settings.id);
    const day = days.find((d) => d.day_number === dayNum);
    if (!day) return null;
    const isUnlocked =
      canEditContent ||
      (isDateUnlocked(day.scheduled_date, settings.timezone) &&
        (day.status === 'published' || day.status === 'scheduled'));
    if (!isUnlocked) return null;
    return platformStore.loadStorageBuffer(day.original_path || day.storage_path);
  }

  if (resourceType === 'memory_wall' && coverPhotoKey.startsWith('wall-entry:')) {
    const entryId = coverPhotoKey.slice('wall-entry:'.length);
    const detail = await repository.getMemoryWallDetail(resourceId, user, false);
    const entry = detail.entries.find((e) => e.id === entryId);
    if (!entry) return null;
    let buf = await platformStore.loadStorageBuffer(entry.original_path || entry.storage_path);
    if (!buf && Array.isArray(entry.media_items)) {
      const firstImg = entry.media_items.find((m) => m.media_kind === 'image' && m.storage_path);
      if (firstImg?.storage_path) {
        buf = await platformStore.loadStorageBuffer(firstImg.storage_path);
      }
    }
    return buf;
  }

  if (resourceType === 'experience' && coverPhotoKey.startsWith('exp-entry:')) {
    const entryId = coverPhotoKey.slice('exp-entry:'.length);
    const detail = await platformStore.getExperienceDetail(resourceId, user, false);
    const entry = detail.entries.find((e) => e.id === entryId);
    if (!entry) return null;
    let buf = await platformStore.loadMediaAssetImageBuffer(entry.media_asset_id);
    if (!buf && Array.isArray(entry.media_items)) {
      const firstImg = entry.media_items.find((m) => m.media_kind === 'image' && m.storage_path);
      if (firstImg?.storage_path) {
        buf = await platformStore.loadStorageBuffer(firstImg.storage_path);
      }
    }
    return buf;
  }

  if (resourceType === 'experience' && coverPhotoKey.startsWith('wedding-guest:')) {
    const parts = coverPhotoKey.split(':');
    if (parts.length !== 4 || parts[2] !== 'photo') return null;
    const contribId = parts[1];
    const photoIdx = Number(parts[3]);
    if (!Number.isInteger(photoIdx) || photoIdx < 0) return null;
    const guestItems = await weddingGuestSharing.getApprovedContributionsWithBuffersForPdf(
      resourceId,
      [contribId]
    );
    const match = guestItems.find((g) => g.contribution.id === contribId);
    if (!match || !match.photos[photoIdx]) return null;
    return match.photos[photoIdx].buffer;
  }

  return null;
}

export function applyPageOverridesToEntries<T extends PdfBookPageEntry & { sourceKey?: string }>(
  baseEntries: T[],
  overrides: PdfBookPageOverride[] | undefined
): T[] {
  if (!Array.isArray(overrides) || overrides.length === 0) {
    return baseEntries;
  }

  const overrideMap = new Map<string, { ov: PdfBookPageOverride; idx: number }>();
  overrides.forEach((ov, idx) => {
    if (ov.key) overrideMap.set(ov.key, { ov, idx });
  });

  const decorated = baseEntries
    .map((entry, originalIdx) => {
      const key = entry.sourceKey;
      const meta = key ? overrideMap.get(key) : undefined;
      if (meta && meta.ov.included === false) {
        return null;
      }
      const next: T = { ...entry };
      if (meta?.ov.title !== undefined && meta.ov.title.trim().length > 0) {
        next.title = meta.ov.title.trim();
      }
      if (meta?.ov.caption !== undefined) {
        next.caption = meta.ov.caption;
      }
      const sortWeight = meta ? meta.ov.order ?? meta.idx : 100000 + originalIdx;
      return { entry: next, sortWeight, originalIdx };
    })
    .filter((v): v is { entry: T; sortWeight: number; originalIdx: number } => v !== null);

  decorated.sort((a, b) => a.sortWeight - b.sortWeight || a.originalIdx - b.originalIdx);
  return decorated.map((d) => d.entry);
}
