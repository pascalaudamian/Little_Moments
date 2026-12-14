import crypto from 'node:crypto';
import fs from 'node:fs';
import type { PoolClient } from 'pg';
import type {
  AdminStorageOverview,
  AdminStorageUserRow,
  MediaStorageObjectType,
  ResourceType,
  StorageReconciliationReport,
  StorageUsageBreakdown,
  StorageUsageSnapshot,
  StorageWarningLevel,
} from '../src/types/calendar.ts';
import { cleanEnv, isSupabaseApiConfigured, resolveActivePostgresConnectionString, resolveRuntimeStorageMode } from './env.ts';
import { getRailwayPgPool } from './pgBackend.ts';
import {
  createRailwayObjectStorageAdapter,
  listLocalUploadFallbackObjects,
  resolveSafeLegacyUploadPath,
  sanitizeObjectKey,
  statStoredObjectBytes,
} from './s3Storage.ts';
import {
  extractVariantPaths,
  getStorageBucketName,
  getSupabaseAdminClient,
  isUuidString,
  readLocalDb,
  writeLocalDb,
} from './store.ts';

export const DEFAULT_STORAGE_QUOTA_BYTES = 1_073_741_824; // Exact 1 GiB (1024 * 1024 * 1024)
const RESERVATION_TTL_MS = 15 * 60 * 1000; // 15 minutes

let warnedInvalidQuotaEnv = false;

export function getStorageQuotaBytes(): number {
  const raw = cleanEnv(process.env.STORAGE_QUOTA_BYTES);
  if (!raw) return DEFAULT_STORAGE_QUOTA_BYTES;
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    if (!warnedInvalidQuotaEnv) {
      warnedInvalidQuotaEnv = true;
      console.warn(
        '[storageQuota] Invalid STORAGE_QUOTA_BYTES value; falling back to 1073741824 (1 GiB).'
      );
    }
    return DEFAULT_STORAGE_QUOTA_BYTES;
  }
  return parsed;
}

export class StorageQuotaExceededError extends Error {
  readonly code = 'STORAGE_QUOTA_EXCEEDED' as const;
  readonly httpStatus = 413 as const;
  readonly usedBytes: number;
  readonly quotaBytes: number;
  readonly requestedBytes: number;
  readonly availableBytes: number;

  constructor(params: {
    usedBytes: number;
    quotaBytes: number;
    requestedBytes: number;
    availableBytes: number;
    message?: string;
  }) {
    super(
      params.message ||
        'Storage quota exceeded. You have reached your 1 GB storage limit. Delete existing media to free space before uploading.'
    );
    this.name = 'StorageQuotaExceededError';
    this.usedBytes = Math.max(0, Math.floor(params.usedBytes));
    this.quotaBytes = Math.max(1, Math.floor(params.quotaBytes));
    this.requestedBytes = Math.max(0, Math.floor(params.requestedBytes));
    this.availableBytes = Math.max(0, Math.floor(params.availableBytes));
  }

  toPayload(safePublicMessage?: string): Record<string, unknown> {
    if (safePublicMessage) {
      return {
        error: safePublicMessage,
        code: this.code,
      };
    }
    return {
      error: this.message,
      code: this.code,
      usedBytes: this.usedBytes,
      quotaBytes: this.quotaBytes,
      requestedBytes: this.requestedBytes,
      availableBytes: this.availableBytes,
    };
  }
}

export function isStorageQuotaExceededError(err: unknown): err is StorageQuotaExceededError {
  return (
    err instanceof StorageQuotaExceededError ||
    Boolean(
      err &&
        typeof err === 'object' &&
        (err as { code?: unknown }).code === 'STORAGE_QUOTA_EXCEEDED'
    )
  );
}

export function computeStorageWarningLevel(usedBytes: number, quotaBytes: number): StorageWarningLevel {
  if (quotaBytes <= 0) return 'exceeded';
  if (usedBytes >= quotaBytes) return 'exceeded';
  const ratio = usedBytes / quotaBytes;
  if (ratio >= 0.9) return 'critical';
  if (ratio >= 0.75) return 'warning';
  return 'normal';
}

export function normalizeStorageObjectType(
  mimeType?: string | null,
  objectKey?: string | null
): MediaStorageObjectType {
  const mime = String(mimeType || '').toLowerCase();
  const key = String(objectKey || '').toLowerCase();
  if (
    mime.startsWith('image/') ||
    /\.(webp|avif|jpe?g|png|gif|heic|heif|bmp|tiff?)$/i.test(key)
  ) {
    return 'image';
  }
  if (
    mime.startsWith('video/') ||
    /\.(mp4|webm|mov|m4v|ogv)$/i.test(key)
  ) {
    return 'video';
  }
  if (
    mime.startsWith('audio/') ||
    /\.(mp3|wav|ogg|m4a|aac|oga)$/i.test(key)
  ) {
    return 'audio';
  }
  if (
    mime === 'application/pdf' ||
    mime.includes('document') ||
    /\.pdf$/i.test(key)
  ) {
    return 'document';
  }
  return 'other';
}

// Per-user async mutex queue for atomic in-process serialization (local mode & lock coordination)
const userLockChains = new Map<string, Promise<void>>();

export async function withUserStorageLock<T>(
  userId: string,
  fn: () => Promise<T>
): Promise<T> {
  const key = userId || '__anonymous__';
  const prev = userLockChains.get(key) || Promise.resolve();
  let releaseCurrent!: () => void;
  const current = new Promise<void>((resolve) => {
    releaseCurrent = resolve;
  });
  const chained = prev.then(() => current);
  userLockChains.set(key, chained);

  await prev;
  try {
    return await fn();
  } finally {
    releaseCurrent();
    if (userLockChains.get(key) === chained) {
      userLockChains.delete(key);
    }
  }
}

export interface StorageLedgerObjectInput {
  objectKey: string;
  objectType?: MediaStorageObjectType;
  variantRole: string;
  mimeType?: string | null;
  sizeBytes: number;
  isOriginal: boolean;
  isDerivative: boolean;
  parentObjectKey?: string | null;
}

export interface StorageReservationHandle {
  reservationId: string;
  ownerUserId: string;
  expectedBytes: number;
  quotaBytes: number;
  usedBytes: number;
  reservedBytes: number;
  availableBytes: number;
  alreadyCommitted?: boolean;
}

interface LocalUsageRow {
  user_id: string;
  used_bytes: number;
  reserved_bytes: number;
  quota_bytes: number;
  images_bytes: number;
  videos_bytes: number;
  audio_bytes: number;
  documents_bytes: number;
  other_bytes: number;
  is_over_quota: boolean;
  last_reconciled_at: string | null;
  created_at: string;
  updated_at: string;
}

interface LocalStorageObjectRow {
  id: string;
  owner_user_id: string;
  uploaded_by_user_id: string | null;
  resource_type: 'calendar' | 'memory_wall' | 'experience' | 'wedding_guest_share' | 'pdf_export' | 'other';
  resource_id: string;
  media_asset_id: string | null;
  bucket: string;
  object_key: string;
  object_type: MediaStorageObjectType;
  variant_role: string;
  mime_type: string | null;
  size_bytes: number;
  is_original: boolean;
  is_derivative: boolean;
  parent_object_id: string | null;
  status: 'active' | 'deleted' | 'orphaned_review';
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

interface LocalReservationRow {
  id: string;
  owner_user_id: string;
  uploaded_by_user_id: string | null;
  idempotency_key: string | null;
  expected_bytes: number;
  status: 'pending' | 'committed' | 'released' | 'expired';
  expires_at: string;
  created_at: string;
  updated_at: string;
}

function buildUsageSnapshot(input: {
  userId: string;
  usedBytes: number;
  reservedBytes: number;
  quotaBytes: number;
  imagesBytes: number;
  videosBytes: number;
  audioBytes: number;
  documentsBytes: number;
  otherBytes: number;
  lastReconciledAt: string | null;
}): StorageUsageSnapshot {
  const quotaBytes = Math.max(1, Math.floor(input.quotaBytes || getStorageQuotaBytes()));
  const usedBytes = Math.max(0, Math.floor(input.usedBytes));
  const reservedBytes = Math.max(0, Math.floor(input.reservedBytes));
  const effectiveUsedAndReserved = usedBytes + reservedBytes;
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);
  const availableForUploadBytes = Math.max(0, quotaBytes - effectiveUsedAndReserved);
  const percentUsed = Math.min(1000, Math.round((usedBytes / quotaBytes) * 10000) / 100);
  const isOverQuota = usedBytes > quotaBytes;
  return {
    userId: input.userId,
    usedBytes,
    reservedBytes,
    quotaBytes,
    remainingBytes,
    availableForUploadBytes,
    percentUsed,
    isOverQuota,
    warningLevel: computeStorageWarningLevel(usedBytes, quotaBytes),
    lastReconciledAt: input.lastReconciledAt,
    breakdown: {
      imagesBytes: Math.max(0, Math.floor(input.imagesBytes)),
      videosBytes: Math.max(0, Math.floor(input.videosBytes)),
      audioBytes: Math.max(0, Math.floor(input.audioBytes)),
      documentsBytes: Math.max(0, Math.floor(input.documentsBytes)),
      otherBytes: Math.max(0, Math.floor(input.otherBytes)),
    },
  };
}

function defaultLocalUsageRow(userId: string): LocalUsageRow {
  const now = new Date().toISOString();
  return {
    user_id: userId,
    used_bytes: 0,
    reserved_bytes: 0,
    quota_bytes: getStorageQuotaBytes(),
    images_bytes: 0,
    videos_bytes: 0,
    audio_bytes: 0,
    documents_bytes: 0,
    other_bytes: 0,
    is_over_quota: false,
    last_reconciled_at: null,
    created_at: now,
    updated_at: now,
  };
}

function getOrInitLocalUsageRow(db: ReturnType<typeof readLocalDb>, userId: string): LocalUsageRow {
  if (!db.userStorageUsage) db.userStorageUsage = {};
  const existing = db.userStorageUsage[userId] as unknown as LocalUsageRow | undefined;
  const quota = getStorageQuotaBytes();
  if (existing) {
    existing.quota_bytes = quota;
    existing.used_bytes = Math.max(0, Number(existing.used_bytes || 0));
    existing.reserved_bytes = Math.max(0, Number(existing.reserved_bytes || 0));
    existing.images_bytes = Math.max(0, Number(existing.images_bytes || 0));
    existing.videos_bytes = Math.max(0, Number(existing.videos_bytes || 0));
    existing.audio_bytes = Math.max(0, Number(existing.audio_bytes || 0));
    existing.documents_bytes = Math.max(0, Number(existing.documents_bytes || 0));
    existing.other_bytes = Math.max(0, Number(existing.other_bytes || 0));
    existing.is_over_quota = existing.used_bytes > quota;
    return existing;
  }
  const fresh = defaultLocalUsageRow(userId);
  db.userStorageUsage[userId] = fresh as unknown as Record<string, unknown>;
  return fresh;
}

function syncLocalEntitlementUsage(
  db: ReturnType<typeof readLocalDb>,
  userId: string,
  usedBytes: number,
  quotaBytes: number
): void {
  if (!db.entitlements) db.entitlements = {};
  const existing = db.entitlements[userId];
  if (existing) {
    existing.storage_used_bytes = Math.max(0, Math.floor(usedBytes));
    existing.storage_limit_bytes = Math.max(1, Math.floor(quotaBytes));
    existing.updated_at = new Date().toISOString();
  }
}

async function resolveFallbackPgAdminUuid(): Promise<string | null> {
  const pool = getRailwayPgPool();
  if (!pool) return null;
  try {
    const res = await pool.query<{ id: string }>(
      `SELECT id::text AS id FROM public.profiles WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1`
    );
    return res.rows[0]?.id || null;
  } catch {
    return null;
  }
}

async function resolvePgUserIdIfNeeded(userId: string): Promise<string | null> {
  if (isUuidString(userId)) return userId.trim();
  if (userId === 'env-admin') {
    return await resolveFallbackPgAdminUuid();
  }
  return null;
}

export async function resolveResourceOwnerUserId(
  resourceType: 'calendar' | 'memory_wall' | 'experience' | 'wedding_guest_share' | 'pdf_export',
  resourceId: string,
  fallbackUserId?: string | null
): Promise<string> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    try {
      if (resourceType === 'calendar') {
        const { data } = await sb
          .from('calendars')
          .select('owner_id, owner_user_id')
          .eq('id', resourceId)
          .maybeSingle();
        const owner = (data?.owner_id || data?.owner_user_id || '') as string;
        if (owner) return owner;
      } else if (resourceType === 'memory_wall') {
        const { data } = await sb
          .from('memory_walls')
          .select('owner_id')
          .eq('id', resourceId)
          .maybeSingle();
        if (data?.owner_id) return String(data.owner_id);
      } else if (resourceType === 'experience' || resourceType === 'wedding_guest_share') {
        const { data } = await sb
          .from('experiences')
          .select('owner_user_id')
          .eq('id', resourceId)
          .maybeSingle();
        if (data?.owner_user_id) return String(data.owner_user_id);
      } else if (resourceType === 'pdf_export') {
        const { data } = await sb
          .from('pdf_exports')
          .select('user_id')
          .eq('id', resourceId)
          .maybeSingle();
        if (data?.user_id) return String(data.user_id);
      }
      if (fallbackUserId && isUuidString(fallbackUserId)) return fallbackUserId;
      const { data: adminProf } = await sb
        .from('profiles')
        .select('id')
        .eq('role', 'admin')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (adminProf?.id) return String(adminProf.id);
    } catch {
      // fall through
    }
    return fallbackUserId || 'env-admin';
  }

  const db = readLocalDb();
  if (resourceType === 'calendar') {
    const cal = (db.calendars || []).find((c) => c.id === resourceId);
    const owner = cal?.owner_user_id || cal?.owner_id;
    if (owner) return owner;
  } else if (resourceType === 'memory_wall') {
    const wall = (db.memoryWalls || []).find((w) => w.id === resourceId);
    if (wall?.owner_id) return wall.owner_id;
  } else if (resourceType === 'experience' || resourceType === 'wedding_guest_share') {
    const exp = (db.experiences || []).find((e) => String(e.id) === resourceId);
    if (exp?.owner_user_id) return String(exp.owner_user_id);
  }
  if (fallbackUserId) return fallbackUserId;
  const adminUser = db.admin || (db.users || []).find((u) => u.role === 'admin') || (db.users || [])[0];
  return adminUser?.id || 'env-admin';
}

function addTypeBytes(
  target: {
    images_bytes: number;
    videos_bytes: number;
    audio_bytes: number;
    documents_bytes: number;
    other_bytes: number;
  },
  type: MediaStorageObjectType,
  delta: number
): void {
  if (type === 'image') target.images_bytes = Math.max(0, target.images_bytes + delta);
  else if (type === 'video') target.videos_bytes = Math.max(0, target.videos_bytes + delta);
  else if (type === 'audio') target.audio_bytes = Math.max(0, target.audio_bytes + delta);
  else if (type === 'document') target.documents_bytes = Math.max(0, target.documents_bytes + delta);
  else target.other_bytes = Math.max(0, target.other_bytes + delta);
}

async function ensurePgUsageRowLocked(
  client: PoolClient,
  pgUserId: string
): Promise<{
  used_bytes: number;
  reserved_bytes: number;
  quota_bytes: number;
  images_bytes: number;
  videos_bytes: number;
  audio_bytes: number;
  documents_bytes: number;
  other_bytes: number;
  is_over_quota: boolean;
  last_reconciled_at: string | null;
}> {
  const quotaBytes = getStorageQuotaBytes();
  await client.query(
    `INSERT INTO public.user_storage_usage (user_id, quota_bytes)
     VALUES ($1::uuid, $2::bigint)
     ON CONFLICT (user_id) DO NOTHING`,
    [pgUserId, quotaBytes]
  );
  const res = await client.query<Record<string, unknown>>(
    `SELECT * FROM public.user_storage_usage WHERE user_id = $1::uuid FOR UPDATE`,
    [pgUserId]
  );
  const row = res.rows[0] || {};
  return {
    used_bytes: Math.max(0, Number(row.used_bytes || 0)),
    reserved_bytes: Math.max(0, Number(row.reserved_bytes || 0)),
    quota_bytes: quotaBytes,
    images_bytes: Math.max(0, Number(row.images_bytes || 0)),
    videos_bytes: Math.max(0, Number(row.videos_bytes || 0)),
    audio_bytes: Math.max(0, Number(row.audio_bytes || 0)),
    documents_bytes: Math.max(0, Number(row.documents_bytes || 0)),
    other_bytes: Math.max(0, Number(row.other_bytes || 0)),
    is_over_quota: Boolean(row.is_over_quota),
    last_reconciled_at: row.last_reconciled_at ? String(row.last_reconciled_at) : null,
  };
}

export async function reserveStorageQuota(input: {
  ownerUserId: string;
  uploadedByUserId?: string | null;
  expectedBytes: number;
  idempotencyKey?: string | null;
}): Promise<StorageReservationHandle> {
  const requestedBytes = Math.max(0, Math.floor(Number(input.expectedBytes) || 0));
  const quotaBytes = getStorageQuotaBytes();
  const idempotencyKey = input.idempotencyKey ? String(input.idempotencyKey).slice(0, 180) : null;

  const pool = getRailwayPgPool();
  if (pool) {
    const pgUserId = await resolvePgUserIdIfNeeded(input.ownerUserId);
    if (pgUserId) {
      const uploadedByPg = input.uploadedByUserId
        ? await resolvePgUserIdIfNeeded(input.uploadedByUserId)
        : null;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const usage = await ensurePgUsageRowLocked(client, pgUserId);

        // Expire stale pending reservations first
        await client.query(
          `UPDATE public.storage_upload_reservations
           SET status = 'expired', updated_at = now()
           WHERE owner_user_id = $1::uuid AND status = 'pending' AND expires_at <= now()`,
          [pgUserId]
        );

        // Idempotency replay protection
        if (idempotencyKey) {
          const existingRes = await client.query<{
            id: string;
            expected_bytes: string | number;
            status: string;
            expires_at: string;
          }>(
            `SELECT id::text AS id, expected_bytes, status, expires_at::text AS expires_at
             FROM public.storage_upload_reservations
             WHERE owner_user_id = $1::uuid AND idempotency_key = $2
             LIMIT 1`,
            [pgUserId, idempotencyKey]
          );
          const existing = existingRes.rows[0];
          if (existing) {
            if (existing.status === 'committed') {
              await client.query('COMMIT');
              return {
                reservationId: existing.id,
                ownerUserId: pgUserId,
                expectedBytes: Number(existing.expected_bytes || 0),
                quotaBytes,
                usedBytes: usage.used_bytes,
                reservedBytes: usage.reserved_bytes,
                availableBytes: Math.max(0, quotaBytes - usage.used_bytes - usage.reserved_bytes),
                alreadyCommitted: true,
              };
            }
            if (
              existing.status === 'pending' &&
              new Date(existing.expires_at).getTime() > Date.now()
            ) {
              await client.query('COMMIT');
              return {
                reservationId: existing.id,
                ownerUserId: pgUserId,
                expectedBytes: Number(existing.expected_bytes || 0),
                quotaBytes,
                usedBytes: usage.used_bytes,
                reservedBytes: usage.reserved_bytes,
                availableBytes: Math.max(0, quotaBytes - usage.used_bytes - usage.reserved_bytes),
              };
            }
          }
        }

        const pendingSumRes = await client.query<{ total: string | number }>(
          `SELECT COALESCE(SUM(expected_bytes), 0)::bigint AS total
           FROM public.storage_upload_reservations
           WHERE owner_user_id = $1::uuid AND status = 'pending' AND expires_at > now()`,
          [pgUserId]
        );
        const currentReserved = Math.max(0, Number(pendingSumRes.rows[0]?.total || 0));
        const availableBytes = Math.max(0, quotaBytes - usage.used_bytes - currentReserved);

        if (usage.used_bytes + currentReserved + requestedBytes > quotaBytes) {
          await client.query(
            `UPDATE public.user_storage_usage
             SET reserved_bytes = $2::bigint, quota_bytes = $3::bigint, updated_at = now()
             WHERE user_id = $1::uuid`,
            [pgUserId, currentReserved, quotaBytes]
          );
          await client.query('COMMIT');
          throw new StorageQuotaExceededError({
            usedBytes: usage.used_bytes,
            quotaBytes,
            requestedBytes,
            availableBytes,
          });
        }

        const reservationId = crypto.randomUUID();
        const expiresAt = new Date(Date.now() + RESERVATION_TTL_MS).toISOString();
        await client.query(
          `INSERT INTO public.storage_upload_reservations
             (id, owner_user_id, uploaded_by_user_id, idempotency_key, expected_bytes, status, expires_at)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::bigint, 'pending', $6::timestamptz)
           ON CONFLICT (owner_user_id, idempotency_key) WHERE idempotency_key IS NOT NULL
           DO UPDATE SET
             expected_bytes = EXCLUDED.expected_bytes,
             status = 'pending',
             expires_at = EXCLUDED.expires_at,
             updated_at = now()`,
          [reservationId, pgUserId, uploadedByPg, idempotencyKey, requestedBytes, expiresAt]
        );

        const nextReserved = currentReserved + requestedBytes;
        await client.query(
          `UPDATE public.user_storage_usage
           SET reserved_bytes = $2::bigint,
               quota_bytes = $3::bigint,
               is_over_quota = ($4::bigint > $3::bigint),
               updated_at = now()
           WHERE user_id = $1::uuid`,
          [pgUserId, nextReserved, quotaBytes, usage.used_bytes]
        );

        await client.query('COMMIT');
        return {
          reservationId,
          ownerUserId: pgUserId,
          expectedBytes: requestedBytes,
          quotaBytes,
          usedBytes: usage.used_bytes,
          reservedBytes: nextReserved,
          availableBytes: Math.max(0, quotaBytes - usage.used_bytes - nextReserved),
        };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }
  }

  // Local / Supabase-without-PG fallback with per-user async mutex lock
  return withUserStorageLock(input.ownerUserId, async () => {
    const db = readLocalDb();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const usage = getOrInitLocalUsageRow(db, input.ownerUserId);
    const reservations = (db.storageUploadReservations || []) as unknown as LocalReservationRow[];

    // Expire stale reservations
    for (const r of reservations) {
      if (
        r.owner_user_id === input.ownerUserId &&
        r.status === 'pending' &&
        new Date(r.expires_at).getTime() <= nowMs
      ) {
        r.status = 'expired';
        r.updated_at = nowIso;
      }
    }

    if (idempotencyKey) {
      const existing = reservations.find(
        (r) => r.owner_user_id === input.ownerUserId && r.idempotency_key === idempotencyKey
      );
      if (existing) {
        if (existing.status === 'committed') {
          return {
            reservationId: existing.id,
            ownerUserId: input.ownerUserId,
            expectedBytes: existing.expected_bytes,
            quotaBytes,
            usedBytes: usage.used_bytes,
            reservedBytes: usage.reserved_bytes,
            availableBytes: Math.max(0, quotaBytes - usage.used_bytes - usage.reserved_bytes),
            alreadyCommitted: true,
          };
        }
        if (existing.status === 'pending' && new Date(existing.expires_at).getTime() > nowMs) {
          return {
            reservationId: existing.id,
            ownerUserId: input.ownerUserId,
            expectedBytes: existing.expected_bytes,
            quotaBytes,
            usedBytes: usage.used_bytes,
            reservedBytes: usage.reserved_bytes,
            availableBytes: Math.max(0, quotaBytes - usage.used_bytes - usage.reserved_bytes),
          };
        }
      }
    }

    const currentReserved = reservations
      .filter(
        (r) =>
          r.owner_user_id === input.ownerUserId &&
          r.status === 'pending' &&
          new Date(r.expires_at).getTime() > nowMs
      )
      .reduce((acc, r) => acc + Math.max(0, Number(r.expected_bytes || 0)), 0);

    const availableBytes = Math.max(0, quotaBytes - usage.used_bytes - currentReserved);
    if (usage.used_bytes + currentReserved + requestedBytes > quotaBytes) {
      usage.reserved_bytes = currentReserved;
      usage.updated_at = nowIso;
      writeLocalDb(db);
      throw new StorageQuotaExceededError({
        usedBytes: usage.used_bytes,
        quotaBytes,
        requestedBytes,
        availableBytes,
      });
    }

    const reservationId = crypto.randomUUID();
    const newRow: LocalReservationRow = {
      id: reservationId,
      owner_user_id: input.ownerUserId,
      uploaded_by_user_id: input.uploadedByUserId || null,
      idempotency_key: idempotencyKey,
      expected_bytes: requestedBytes,
      status: 'pending',
      expires_at: new Date(nowMs + RESERVATION_TTL_MS).toISOString(),
      created_at: nowIso,
      updated_at: nowIso,
    };

    const nextReservations = reservations.filter(
      (r) => !(idempotencyKey && r.owner_user_id === input.ownerUserId && r.idempotency_key === idempotencyKey)
    );
    nextReservations.push(newRow);
    db.storageUploadReservations = nextReservations as unknown as Array<Record<string, unknown>>;
    usage.reserved_bytes = currentReserved + requestedBytes;
    usage.quota_bytes = quotaBytes;
    usage.updated_at = nowIso;
    writeLocalDb(db);

    return {
      reservationId,
      ownerUserId: input.ownerUserId,
      expectedBytes: requestedBytes,
      quotaBytes,
      usedBytes: usage.used_bytes,
      reservedBytes: usage.reserved_bytes,
      availableBytes: Math.max(0, quotaBytes - usage.used_bytes - usage.reserved_bytes),
    };
  });
}

export async function releaseStorageReservation(
  reservationId: string | null | undefined,
  ownerUserId: string
): Promise<void> {
  if (!reservationId) return;
  const pool = getRailwayPgPool();
  if (pool) {
    const pgUserId = await resolvePgUserIdIfNeeded(ownerUserId);
    if (pgUserId && isUuidString(reservationId)) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await ensurePgUsageRowLocked(client, pgUserId);
        await client.query(
          `UPDATE public.storage_upload_reservations
           SET status = 'released', updated_at = now()
           WHERE id = $1::uuid AND owner_user_id = $2::uuid AND status = 'pending'`,
          [reservationId, pgUserId]
        );
        const pendingSumRes = await client.query<{ total: string | number }>(
          `SELECT COALESCE(SUM(expected_bytes), 0)::bigint AS total
           FROM public.storage_upload_reservations
           WHERE owner_user_id = $1::uuid AND status = 'pending' AND expires_at > now()`,
          [pgUserId]
        );
        const nextReserved = Math.max(0, Number(pendingSumRes.rows[0]?.total || 0));
        await client.query(
          `UPDATE public.user_storage_usage
           SET reserved_bytes = $2::bigint, updated_at = now()
           WHERE user_id = $1::uuid`,
          [pgUserId, nextReserved]
        );
        await client.query('COMMIT');
        return;
      } catch {
        await client.query('ROLLBACK').catch(() => {});
        return;
      } finally {
        client.release();
      }
    }
  }

  await withUserStorageLock(ownerUserId, async () => {
    const db = readLocalDb();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const usage = getOrInitLocalUsageRow(db, ownerUserId);
    const reservations = (db.storageUploadReservations || []) as unknown as LocalReservationRow[];
    let changed = false;
    for (const r of reservations) {
      if (r.id === reservationId && r.owner_user_id === ownerUserId && r.status === 'pending') {
        r.status = 'released';
        r.updated_at = nowIso;
        changed = true;
      }
    }
    if (changed) {
      usage.reserved_bytes = reservations
        .filter(
          (r) =>
            r.owner_user_id === ownerUserId &&
            r.status === 'pending' &&
            new Date(r.expires_at).getTime() > nowMs
        )
        .reduce((acc, r) => acc + Math.max(0, Number(r.expected_bytes || 0)), 0);
      usage.updated_at = nowIso;
      writeLocalDb(db);
    }
  });
}

export async function commitStorageReservation(input: {
  reservationId?: string | null;
  ownerUserId: string;
  uploadedByUserId?: string | null;
  resourceType: 'calendar' | 'memory_wall' | 'experience' | 'wedding_guest_share' | 'pdf_export' | 'other';
  resourceId: string;
  mediaAssetId?: string | null;
  bucket?: string;
  objects: StorageLedgerObjectInput[];
  verifyStoredSizes?: boolean;
  enforceHardLimitOnCommit?: boolean;
}): Promise<StorageUsageSnapshot> {
  const bucket = input.bucket || getStorageBucketName();
  const quotaBytes = getStorageQuotaBytes();

  // Deduplicate objects by objectKey within the batch, summing/resolving sizes cleanly
  const normalizedObjects: Array<StorageLedgerObjectInput & { objectKey: string; objectType: MediaStorageObjectType }> = [];
  const seenBatchKeys = new Set<string>();
  for (const rawObj of input.objects) {
    if (!rawObj.objectKey) continue;
    const safeKey = sanitizeObjectKey(rawObj.objectKey);
    if (seenBatchKeys.has(safeKey)) continue;
    seenBatchKeys.add(safeKey);

    let finalSize = Math.max(0, Math.floor(Number(rawObj.sizeBytes) || 0));
    if (input.verifyStoredSizes) {
      const head = await statStoredObjectBytes(bucket, safeKey).catch(() => ({ exists: false, sizeBytes: 0 }));
      if (head.exists && head.sizeBytes > 0) {
        finalSize = head.sizeBytes;
      }
    }

    normalizedObjects.push({
      ...rawObj,
      objectKey: safeKey,
      sizeBytes: finalSize,
      objectType: rawObj.objectType || normalizeStorageObjectType(rawObj.mimeType, safeKey),
    });
  }

  const pool = getRailwayPgPool();
  if (pool) {
    const pgUserId = await resolvePgUserIdIfNeeded(input.ownerUserId);
    if (pgUserId) {
      const uploadedByPg = input.uploadedByUserId
        ? await resolvePgUserIdIfNeeded(input.uploadedByUserId)
        : null;
      const mediaAssetPg =
        input.mediaAssetId && isUuidString(input.mediaAssetId) ? input.mediaAssetId : null;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const usage = await ensurePgUsageRowLocked(client, pgUserId);

        if (input.reservationId && isUuidString(input.reservationId)) {
          const resCheck = await client.query<{ status: string }>(
            `SELECT status FROM public.storage_upload_reservations
             WHERE id = $1::uuid AND owner_user_id = $2::uuid LIMIT 1`,
            [input.reservationId, pgUserId]
          );
          if (resCheck.rows[0]?.status === 'committed') {
            await client.query('COMMIT');
            return await getUserStorageUsage(pgUserId);
          }
          await client.query(
            `UPDATE public.storage_upload_reservations
             SET status = 'committed', updated_at = now()
             WHERE id = $1::uuid AND owner_user_id = $2::uuid AND status = 'pending'`,
            [input.reservationId, pgUserId]
          );
        }

        const pendingSumRes = await client.query<{ total: string | number }>(
          `SELECT COALESCE(SUM(expected_bytes), 0)::bigint AS total
           FROM public.storage_upload_reservations
           WHERE owner_user_id = $1::uuid AND status = 'pending' AND expires_at > now()`,
          [pgUserId]
        );
        const nextReserved = Math.max(0, Number(pendingSumRes.rows[0]?.total || 0));

        let deltaBytes = 0;
        const typeDeltas = {
          images_bytes: 0,
          videos_bytes: 0,
          audio_bytes: 0,
          documents_bytes: 0,
          other_bytes: 0,
        };
        const parentKeyToId = new Map<string, string>();

        // Precompute net delta first if enforceHardLimitOnCommit is requested
        const keysList = normalizedObjects.map((o) => o.objectKey);
        const existingActiveMap = new Map<
          string,
          { id: string; size_bytes: number; object_type: MediaStorageObjectType }
        >();
        if (keysList.length > 0) {
          const existingRows = await client.query<{
            id: string;
            object_key: string;
            size_bytes: string | number;
            object_type: MediaStorageObjectType;
          }>(
            `SELECT id::text AS id, object_key, size_bytes, object_type
             FROM public.media_storage_objects
             WHERE bucket = $1 AND object_key = ANY($2::text[]) AND deleted_at IS NULL AND status = 'active'`,
            [bucket, keysList]
          );
          for (const er of existingRows.rows) {
            existingActiveMap.set(er.object_key, {
              id: er.id,
              size_bytes: Number(er.size_bytes || 0),
              object_type: er.object_type,
            });
          }
        }

        if (input.enforceHardLimitOnCommit) {
          let anticipatedDelta = 0;
          for (const obj of normalizedObjects) {
            const ex = existingActiveMap.get(obj.objectKey);
            anticipatedDelta += ex ? obj.sizeBytes - ex.size_bytes : obj.sizeBytes;
          }
          if (usage.used_bytes + nextReserved + anticipatedDelta > quotaBytes) {
            await client.query('ROLLBACK');
            throw new StorageQuotaExceededError({
              usedBytes: usage.used_bytes,
              quotaBytes,
              requestedBytes: Math.max(0, anticipatedDelta),
              availableBytes: Math.max(0, quotaBytes - usage.used_bytes - nextReserved),
            });
          }
        }

        // Insert originals before derivatives so parent_object_id links cleanly
        const ordered = [
          ...normalizedObjects.filter((o) => o.isOriginal),
          ...normalizedObjects.filter((o) => !o.isOriginal),
        ];

        for (const obj of ordered) {
          const existing = existingActiveMap.get(obj.objectKey);
          if (existing) {
            parentKeyToId.set(obj.objectKey, existing.id);
            const diff = obj.sizeBytes - existing.size_bytes;
            if (diff !== 0) {
              await client.query(
                `UPDATE public.media_storage_objects
                 SET size_bytes = $2::bigint, object_type = $3, mime_type = COALESCE($4, mime_type), updated_at = now()
                 WHERE id = $1::uuid`,
                [existing.id, obj.sizeBytes, obj.objectType, obj.mimeType || null]
              );
              deltaBytes += diff;
              addTypeBytes(typeDeltas, existing.object_type, -existing.size_bytes);
              addTypeBytes(typeDeltas, obj.objectType, obj.sizeBytes);
            }
            continue;
          }

          const newId = crypto.randomUUID();
          const parentId = obj.parentObjectKey ? parentKeyToId.get(obj.parentObjectKey) || null : null;
          await client.query(
            `INSERT INTO public.media_storage_objects (
               id, owner_user_id, uploaded_by_user_id, resource_type, resource_id, media_asset_id,
               bucket, object_key, object_type, variant_role, mime_type, size_bytes,
               is_original, is_derivative, parent_object_id, status
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::uuid,
               $7, $8, $9, $10, $11, $12::bigint,
               $13, $14, $15::uuid, 'active'
             )`,
            [
              newId,
              pgUserId,
              uploadedByPg,
              input.resourceType,
              input.resourceId,
              mediaAssetPg,
              bucket,
              obj.objectKey,
              obj.objectType,
              obj.variantRole,
              obj.mimeType || null,
              obj.sizeBytes,
              obj.isOriginal,
              obj.isDerivative,
              parentId,
            ]
          );
          parentKeyToId.set(obj.objectKey, newId);
          deltaBytes += obj.sizeBytes;
          addTypeBytes(typeDeltas, obj.objectType, obj.sizeBytes);
        }

        const nextUsed = Math.max(0, usage.used_bytes + deltaBytes);
        const nextImages = Math.max(0, usage.images_bytes + typeDeltas.images_bytes);
        const nextVideos = Math.max(0, usage.videos_bytes + typeDeltas.videos_bytes);
        const nextAudio = Math.max(0, usage.audio_bytes + typeDeltas.audio_bytes);
        const nextDocs = Math.max(0, usage.documents_bytes + typeDeltas.documents_bytes);
        const nextOther = Math.max(0, usage.other_bytes + typeDeltas.other_bytes);

        await client.query(
          `UPDATE public.user_storage_usage
           SET used_bytes = $2::bigint,
               reserved_bytes = $3::bigint,
               quota_bytes = $4::bigint,
               images_bytes = $5::bigint,
               videos_bytes = $6::bigint,
               audio_bytes = $7::bigint,
               documents_bytes = $8::bigint,
               other_bytes = $9::bigint,
               is_over_quota = ($2::bigint > $4::bigint),
               updated_at = now()
           WHERE user_id = $1::uuid`,
          [
            pgUserId,
            nextUsed,
            nextReserved,
            quotaBytes,
            nextImages,
            nextVideos,
            nextAudio,
            nextDocs,
            nextOther,
          ]
        );

        await client.query(
          `UPDATE public.user_entitlements
           SET storage_used_bytes = $2::bigint,
               storage_limit_bytes = $3::bigint,
               updated_at = now()
           WHERE user_id = $1::uuid`,
          [pgUserId, nextUsed, quotaBytes]
        ).catch(() => {});

        await client.query('COMMIT');
        return buildUsageSnapshot({
          userId: pgUserId,
          usedBytes: nextUsed,
          reservedBytes: nextReserved,
          quotaBytes,
          imagesBytes: nextImages,
          videosBytes: nextVideos,
          audioBytes: nextAudio,
          documentsBytes: nextDocs,
          otherBytes: nextOther,
          lastReconciledAt: usage.last_reconciled_at,
        });
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }
  }

  // Local fallback mode with per-user lock
  return withUserStorageLock(input.ownerUserId, async () => {
    const db = readLocalDb();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const usage = getOrInitLocalUsageRow(db, input.ownerUserId);
    const reservations = (db.storageUploadReservations || []) as unknown as LocalReservationRow[];
    const ledger = (db.mediaStorageObjects || []) as unknown as LocalStorageObjectRow[];

    if (input.reservationId) {
      const resRow = reservations.find(
        (r) => r.id === input.reservationId && r.owner_user_id === input.ownerUserId
      );
      if (resRow?.status === 'committed') {
        return buildUsageSnapshot({
          userId: input.ownerUserId,
          usedBytes: usage.used_bytes,
          reservedBytes: usage.reserved_bytes,
          quotaBytes,
          imagesBytes: usage.images_bytes,
          videosBytes: usage.videos_bytes,
          audioBytes: usage.audio_bytes,
          documentsBytes: usage.documents_bytes,
          otherBytes: usage.other_bytes,
          lastReconciledAt: usage.last_reconciled_at,
        });
      }
      if (resRow && resRow.status === 'pending') {
        resRow.status = 'committed';
        resRow.updated_at = nowIso;
      }
    }

    const nextReserved = reservations
      .filter(
        (r) =>
          r.owner_user_id === input.ownerUserId &&
          r.status === 'pending' &&
          new Date(r.expires_at).getTime() > nowMs
      )
      .reduce((acc, r) => acc + Math.max(0, Number(r.expected_bytes || 0)), 0);

    if (input.enforceHardLimitOnCommit) {
      let anticipatedDelta = 0;
      for (const obj of normalizedObjects) {
        const existing = ledger.find(
          (l) => l.bucket === bucket && l.object_key === obj.objectKey && !l.deleted_at && l.status === 'active'
        );
        anticipatedDelta += existing ? obj.sizeBytes - existing.size_bytes : obj.sizeBytes;
      }
      if (usage.used_bytes + nextReserved + anticipatedDelta > quotaBytes) {
        throw new StorageQuotaExceededError({
          usedBytes: usage.used_bytes,
          quotaBytes,
          requestedBytes: Math.max(0, anticipatedDelta),
          availableBytes: Math.max(0, quotaBytes - usage.used_bytes - nextReserved),
        });
      }
    }

    const parentKeyToId = new Map<string, string>();
    const ordered = [
      ...normalizedObjects.filter((o) => o.isOriginal),
      ...normalizedObjects.filter((o) => !o.isOriginal),
    ];

    for (const obj of ordered) {
      const existing = ledger.find(
        (l) =>
          l.bucket === bucket &&
          l.object_key === obj.objectKey &&
          !l.deleted_at &&
          l.status === 'active'
      );
      if (existing) {
        parentKeyToId.set(obj.objectKey, existing.id);
        const diff = obj.sizeBytes - existing.size_bytes;
        if (diff !== 0) {
          addTypeBytes(usage, existing.object_type, -existing.size_bytes);
          addTypeBytes(usage, obj.objectType, obj.sizeBytes);
          existing.size_bytes = obj.sizeBytes;
          existing.object_type = obj.objectType;
          existing.mime_type = obj.mimeType || existing.mime_type;
          existing.updated_at = nowIso;
          usage.used_bytes = Math.max(0, usage.used_bytes + diff);
        }
        continue;
      }

      const id = crypto.randomUUID();
      const parentId = obj.parentObjectKey ? parentKeyToId.get(obj.parentObjectKey) || null : null;
      ledger.push({
        id,
        owner_user_id: input.ownerUserId,
        uploaded_by_user_id: input.uploadedByUserId || null,
        resource_type: input.resourceType,
        resource_id: input.resourceId,
        media_asset_id: input.mediaAssetId || null,
        bucket,
        object_key: obj.objectKey,
        object_type: obj.objectType,
        variant_role: obj.variantRole,
        mime_type: obj.mimeType || null,
        size_bytes: obj.sizeBytes,
        is_original: obj.isOriginal,
        is_derivative: obj.isDerivative,
        parent_object_id: parentId,
        status: 'active',
        deleted_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      });
      parentKeyToId.set(obj.objectKey, id);
      usage.used_bytes = Math.max(0, usage.used_bytes + obj.sizeBytes);
      addTypeBytes(usage, obj.objectType, obj.sizeBytes);
    }

    usage.reserved_bytes = nextReserved;
    usage.quota_bytes = quotaBytes;
    usage.is_over_quota = usage.used_bytes > quotaBytes;
    usage.updated_at = nowIso;

    db.mediaStorageObjects = ledger as unknown as Array<Record<string, unknown>>;
    db.storageUploadReservations = reservations as unknown as Array<Record<string, unknown>>;
    syncLocalEntitlementUsage(db, input.ownerUserId, usage.used_bytes, quotaBytes);
    writeLocalDb(db);

    return buildUsageSnapshot({
      userId: input.ownerUserId,
      usedBytes: usage.used_bytes,
      reservedBytes: usage.reserved_bytes,
      quotaBytes,
      imagesBytes: usage.images_bytes,
      videosBytes: usage.videos_bytes,
      audioBytes: usage.audio_bytes,
      documentsBytes: usage.documents_bytes,
      otherBytes: usage.other_bytes,
      lastReconciledAt: usage.last_reconciled_at,
    });
  });
}

export async function markStorageKeysDeletedAndDecrement(input: {
  bucket?: string;
  objectKeys: string[];
  ownerUserIdHint?: string | null;
}): Promise<{ deletedCount: number; decrementedBytes: number }> {
  const bucket = input.bucket || getStorageBucketName();
  const cleanKeys = Array.from(
    new Set(
      (input.objectKeys || [])
        .filter(Boolean)
        .map((k) => {
          try {
            return sanitizeObjectKey(k);
          } catch {
            return '';
          }
        })
        .filter(Boolean)
    )
  );
  if (cleanKeys.length === 0) {
    return { deletedCount: 0, decrementedBytes: 0 };
  }

  const pool = getRailwayPgPool();
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const activeRows = await client.query<{
        id: string;
        owner_user_id: string;
        object_type: MediaStorageObjectType;
        size_bytes: string | number;
      }>(
        `SELECT id::text AS id, owner_user_id::text AS owner_user_id, object_type, size_bytes
         FROM public.media_storage_objects
         WHERE bucket = $1 AND object_key = ANY($2::text[]) AND deleted_at IS NULL AND status = 'active'
         FOR UPDATE`,
        [bucket, cleanKeys]
      );
      if (activeRows.rows.length === 0) {
        await client.query('COMMIT');
        return { deletedCount: 0, decrementedBytes: 0 };
      }

      const rowIds = activeRows.rows.map((r) => r.id);
      await client.query(
        `UPDATE public.media_storage_objects
         SET status = 'deleted', deleted_at = now(), updated_at = now()
         WHERE id = ANY($1::uuid[])`,
        [rowIds]
      );

      // Group decrements deterministically by owner_user_id
      const byOwner = new Map<
        string,
        {
          total: number;
          images_bytes: number;
          videos_bytes: number;
          audio_bytes: number;
          documents_bytes: number;
          other_bytes: number;
        }
      >();
      let grandTotal = 0;
      for (const r of activeRows.rows) {
        const bytes = Math.max(0, Number(r.size_bytes || 0));
        grandTotal += bytes;
        let bucketEntry = byOwner.get(r.owner_user_id);
        if (!bucketEntry) {
          bucketEntry = {
            total: 0,
            images_bytes: 0,
            videos_bytes: 0,
            audio_bytes: 0,
            documents_bytes: 0,
            other_bytes: 0,
          };
          byOwner.set(r.owner_user_id, bucketEntry);
        }
        bucketEntry.total += bytes;
        addTypeBytes(bucketEntry, r.object_type, bytes);
      }

      const quotaBytes = getStorageQuotaBytes();
      const sortedOwners = Array.from(byOwner.keys()).sort();
      for (const ownerId of sortedOwners) {
        const delta = byOwner.get(ownerId)!;
        const usage = await ensurePgUsageRowLocked(client, ownerId);
        const nextUsed = Math.max(0, usage.used_bytes - delta.total);
        const nextImages = Math.max(0, usage.images_bytes - delta.images_bytes);
        const nextVideos = Math.max(0, usage.videos_bytes - delta.videos_bytes);
        const nextAudio = Math.max(0, usage.audio_bytes - delta.audio_bytes);
        const nextDocs = Math.max(0, usage.documents_bytes - delta.documents_bytes);
        const nextOther = Math.max(0, usage.other_bytes - delta.other_bytes);

        await client.query(
          `UPDATE public.user_storage_usage
           SET used_bytes = $2::bigint,
               images_bytes = $3::bigint,
               videos_bytes = $4::bigint,
               audio_bytes = $5::bigint,
               documents_bytes = $6::bigint,
               other_bytes = $7::bigint,
               quota_bytes = $8::bigint,
               is_over_quota = ($2::bigint > $8::bigint),
               updated_at = now()
           WHERE user_id = $1::uuid`,
          [ownerId, nextUsed, nextImages, nextVideos, nextAudio, nextDocs, nextOther, quotaBytes]
        );
        await client.query(
          `UPDATE public.user_entitlements
           SET storage_used_bytes = $2::bigint,
               storage_limit_bytes = $3::bigint,
               updated_at = now()
           WHERE user_id = $1::uuid`,
          [ownerId, nextUsed, quotaBytes]
        ).catch(() => {});
      }

      await client.query('COMMIT');
      return { deletedCount: activeRows.rows.length, decrementedBytes: grandTotal };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  // Local fallback mode
  const lockOwner = input.ownerUserIdHint || '__global_delete__';
  return withUserStorageLock(lockOwner, async () => {
    const db = readLocalDb();
    const nowIso = new Date().toISOString();
    const keySet = new Set(cleanKeys);
    const ledger = (db.mediaStorageObjects || []) as unknown as LocalStorageObjectRow[];
    const matched = ledger.filter(
      (r) =>
        r.bucket === bucket &&
        keySet.has(r.object_key) &&
        !r.deleted_at &&
        r.status === 'active'
    );
    if (matched.length === 0) {
      return { deletedCount: 0, decrementedBytes: 0 };
    }

    let totalDecremented = 0;
    const quotaBytes = getStorageQuotaBytes();
    for (const r of matched) {
      r.status = 'deleted';
      r.deleted_at = nowIso;
      r.updated_at = nowIso;
      const bytes = Math.max(0, Number(r.size_bytes || 0));
      totalDecremented += bytes;
      const usage = getOrInitLocalUsageRow(db, r.owner_user_id);
      usage.used_bytes = Math.max(0, usage.used_bytes - bytes);
      addTypeBytes(usage, r.object_type, -bytes);
      usage.quota_bytes = quotaBytes;
      usage.is_over_quota = usage.used_bytes > quotaBytes;
      usage.updated_at = nowIso;
      syncLocalEntitlementUsage(db, r.owner_user_id, usage.used_bytes, quotaBytes);
    }

    db.mediaStorageObjects = ledger as unknown as Array<Record<string, unknown>>;
    writeLocalDb(db);
    return { deletedCount: matched.length, decrementedBytes: totalDecremented };
  });
}

export async function getTrackedActiveKeysForResource(
  resourceType: 'calendar' | 'memory_wall' | 'experience' | 'wedding_guest_share' | 'pdf_export',
  resourceId: string
): Promise<string[]> {
  const pool = getRailwayPgPool();
  if (pool) {
    const res = await pool.query<{ object_key: string }>(
      `SELECT object_key FROM public.media_storage_objects
       WHERE resource_type = $1 AND resource_id = $2 AND deleted_at IS NULL AND status = 'active'`,
      [resourceType, resourceId]
    );
    return res.rows.map((r) => r.object_key);
  }
  const db = readLocalDb();
  const ledger = (db.mediaStorageObjects || []) as unknown as LocalStorageObjectRow[];
  return ledger
    .filter(
      (r) =>
        r.resource_type === resourceType &&
        r.resource_id === resourceId &&
        !r.deleted_at &&
        r.status === 'active'
    )
    .map((r) => r.object_key);
}

/**
 * Deletes storage objects across active storage adapter or local uploads disk and
 * ONLY decrements tracked usage for objects whose storage deletion succeeded.
 */
export async function removeStoragePathsWithQuotaAccount(input: {
  paths: Array<string | null | undefined>;
  bucket?: string;
  ownerUserIdHint?: string | null;
}): Promise<{ removedKeys: string[]; failedKeys: string[]; decrementedBytes: number }> {
  const bucket = input.bucket || getStorageBucketName();
  const cleanKeys = Array.from(
    new Set(
      (input.paths || [])
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .map((p) => {
          try {
            return sanitizeObjectKey(p.trim());
          } catch {
            return '';
          }
        })
        .filter(Boolean)
    )
  );
  if (cleanKeys.length === 0) {
    return { removedKeys: [], failedKeys: [], decrementedBytes: 0 };
  }

  const sb = getSupabaseAdminClient();
  const removedKeys: string[] = [];
  const failedKeys: string[] = [];

  if (sb) {
    try {
      const { error } = await sb.storage.from(bucket).remove(cleanKeys);
      if (error) {
        failedKeys.push(...cleanKeys);
      } else {
        removedKeys.push(...cleanKeys);
      }
    } catch {
      failedKeys.push(...cleanKeys);
    }
  } else {
    for (const rel of cleanKeys) {
      try {
        const abs = resolveSafeLegacyUploadPath(rel);
        if (fs.existsSync(abs)) {
          fs.unlinkSync(abs);
        }
        if (!fs.existsSync(abs)) {
          removedKeys.push(rel);
        } else {
          failedKeys.push(rel);
        }
      } catch {
        failedKeys.push(rel);
      }
    }
  }

  let decrementedBytes = 0;
  if (removedKeys.length > 0) {
    const res = await markStorageKeysDeletedAndDecrement({
      bucket,
      objectKeys: removedKeys,
      ownerUserIdHint: input.ownerUserIdHint,
    }).catch(() => ({ deletedCount: 0, decrementedBytes: 0 }));
    decrementedBytes = res.decrementedBytes;
  }

  return { removedKeys, failedKeys, decrementedBytes };
}

/**
 * Reattributes active tracked media objects when resource ownership is transferred
 * and updates both previous and new owner usage totals atomically.
 */
export async function transferResourceStorageOwner(input: {
  resourceType: 'calendar' | 'memory_wall' | 'experience' | 'wedding_guest_share';
  resourceId: string;
  newOwnerUserId: string;
}): Promise<void> {
  const quotaBytes = getStorageQuotaBytes();
  const pool = getRailwayPgPool();
  if (pool) {
    const newOwnerPg = await resolvePgUserIdIfNeeded(input.newOwnerUserId);
    if (!newOwnerPg) return;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existingRows = await client.query<{
        id: string;
        owner_user_id: string;
        object_type: MediaStorageObjectType;
        size_bytes: string | number;
      }>(
        `SELECT id::text AS id, owner_user_id::text AS owner_user_id, object_type, size_bytes
         FROM public.media_storage_objects
         WHERE resource_type = $1 AND resource_id = $2 AND deleted_at IS NULL AND status = 'active'
           AND owner_user_id <> $3::uuid
         FOR UPDATE`,
        [input.resourceType, input.resourceId, newOwnerPg]
      );
      if (existingRows.rows.length === 0) {
        await client.query('COMMIT');
        return;
      }

      const byPrevOwner = new Map<
        string,
        {
          total: number;
          images_bytes: number;
          videos_bytes: number;
          audio_bytes: number;
          documents_bytes: number;
          other_bytes: number;
        }
      >();
      const addForNew = {
        total: 0,
        images_bytes: 0,
        videos_bytes: 0,
        audio_bytes: 0,
        documents_bytes: 0,
        other_bytes: 0,
      };
      for (const r of existingRows.rows) {
        const b = Math.max(0, Number(r.size_bytes || 0));
        addForNew.total += b;
        addTypeBytes(addForNew, r.object_type, b);
        let prevBucket = byPrevOwner.get(r.owner_user_id);
        if (!prevBucket) {
          prevBucket = {
            total: 0,
            images_bytes: 0,
            videos_bytes: 0,
            audio_bytes: 0,
            documents_bytes: 0,
            other_bytes: 0,
          };
          byPrevOwner.set(r.owner_user_id, prevBucket);
        }
        prevBucket.total += b;
        addTypeBytes(prevBucket, r.object_type, b);
      }

      const ids = existingRows.rows.map((r) => r.id);
      await client.query(
        `UPDATE public.media_storage_objects
         SET owner_user_id = $2::uuid, updated_at = now()
         WHERE id = ANY($1::uuid[])`,
        [ids, newOwnerPg]
      );

      const lockOrder = Array.from(new Set([...byPrevOwner.keys(), newOwnerPg])).sort();
      for (const uid of lockOrder) {
        const usage = await ensurePgUsageRowLocked(client, uid);
        if (uid === newOwnerPg) {
          const nextUsed = usage.used_bytes + addForNew.total;
          await client.query(
            `UPDATE public.user_storage_usage
             SET used_bytes = $2::bigint,
                 images_bytes = $3::bigint,
                 videos_bytes = $4::bigint,
                 audio_bytes = $5::bigint,
                 documents_bytes = $6::bigint,
                 other_bytes = $7::bigint,
                 quota_bytes = $8::bigint,
                 is_over_quota = ($2::bigint > $8::bigint),
                 updated_at = now()
             WHERE user_id = $1::uuid`,
            [
              uid,
              nextUsed,
              usage.images_bytes + addForNew.images_bytes,
              usage.videos_bytes + addForNew.videos_bytes,
              usage.audio_bytes + addForNew.audio_bytes,
              usage.documents_bytes + addForNew.documents_bytes,
              usage.other_bytes + addForNew.other_bytes,
              quotaBytes,
            ]
          );
          await client.query(
            `UPDATE public.user_entitlements SET storage_used_bytes = $2::bigint, storage_limit_bytes = $3::bigint WHERE user_id = $1::uuid`,
            [uid, nextUsed, quotaBytes]
          ).catch(() => {});
        } else {
          const sub = byPrevOwner.get(uid)!;
          const nextUsed = Math.max(0, usage.used_bytes - sub.total);
          await client.query(
            `UPDATE public.user_storage_usage
             SET used_bytes = $2::bigint,
                 images_bytes = $3::bigint,
                 videos_bytes = $4::bigint,
                 audio_bytes = $5::bigint,
                 documents_bytes = $6::bigint,
                 other_bytes = $7::bigint,
                 quota_bytes = $8::bigint,
                 is_over_quota = ($2::bigint > $8::bigint),
                 updated_at = now()
             WHERE user_id = $1::uuid`,
            [
              uid,
              nextUsed,
              Math.max(0, usage.images_bytes - sub.images_bytes),
              Math.max(0, usage.videos_bytes - sub.videos_bytes),
              Math.max(0, usage.audio_bytes - sub.audio_bytes),
              Math.max(0, usage.documents_bytes - sub.documents_bytes),
              Math.max(0, usage.other_bytes - sub.other_bytes),
              quotaBytes,
            ]
          );
          await client.query(
            `UPDATE public.user_entitlements SET storage_used_bytes = $2::bigint, storage_limit_bytes = $3::bigint WHERE user_id = $1::uuid`,
            [uid, nextUsed, quotaBytes]
          ).catch(() => {});
        }
      }
      await client.query('COMMIT');
      return;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  await withUserStorageLock(input.newOwnerUserId, async () => {
    const db = readLocalDb();
    const nowIso = new Date().toISOString();
    const ledger = (db.mediaStorageObjects || []) as unknown as LocalStorageObjectRow[];
    let changed = false;
    for (const r of ledger) {
      if (
        r.resource_type === input.resourceType &&
        r.resource_id === input.resourceId &&
        !r.deleted_at &&
        r.status === 'active' &&
        r.owner_user_id !== input.newOwnerUserId
      ) {
        const prevUsage = getOrInitLocalUsageRow(db, r.owner_user_id);
        const newUsage = getOrInitLocalUsageRow(db, input.newOwnerUserId);
        const b = Math.max(0, Number(r.size_bytes || 0));
        prevUsage.used_bytes = Math.max(0, prevUsage.used_bytes - b);
        addTypeBytes(prevUsage, r.object_type, -b);
        prevUsage.is_over_quota = prevUsage.used_bytes > quotaBytes;
        prevUsage.updated_at = nowIso;
        syncLocalEntitlementUsage(db, r.owner_user_id, prevUsage.used_bytes, quotaBytes);

        newUsage.used_bytes += b;
        addTypeBytes(newUsage, r.object_type, b);
        newUsage.is_over_quota = newUsage.used_bytes > quotaBytes;
        newUsage.updated_at = nowIso;
        syncLocalEntitlementUsage(db, input.newOwnerUserId, newUsage.used_bytes, quotaBytes);

        r.owner_user_id = input.newOwnerUserId;
        r.updated_at = nowIso;
        changed = true;
      }
    }
    if (changed) {
      db.mediaStorageObjects = ledger as unknown as Array<Record<string, unknown>>;
      writeLocalDb(db);
    }
  });
}

export async function getUserStorageUsage(userId: string): Promise<StorageUsageSnapshot> {
  const quotaBytes = getStorageQuotaBytes();
  const pool = getRailwayPgPool();
  if (pool) {
    const pgUserId = await resolvePgUserIdIfNeeded(userId);
    if (pgUserId) {
      const res = await pool.query<Record<string, unknown>>(
        `SELECT * FROM public.user_storage_usage WHERE user_id = $1::uuid LIMIT 1`,
        [pgUserId]
      );
      const row = res.rows[0];
      if (!row) {
        return buildUsageSnapshot({
          userId: pgUserId,
          usedBytes: 0,
          reservedBytes: 0,
          quotaBytes,
          imagesBytes: 0,
          videosBytes: 0,
          audioBytes: 0,
          documentsBytes: 0,
          otherBytes: 0,
          lastReconciledAt: null,
        });
      }
      const pendingRes = await pool.query<{ total: string | number }>(
        `SELECT COALESCE(SUM(expected_bytes), 0)::bigint AS total
         FROM public.storage_upload_reservations
         WHERE owner_user_id = $1::uuid AND status = 'pending' AND expires_at > now()`,
        [pgUserId]
      );
      const activeReserved = Math.max(0, Number(pendingRes.rows[0]?.total || 0));
      return buildUsageSnapshot({
        userId: pgUserId,
        usedBytes: Number(row.used_bytes || 0),
        reservedBytes: activeReserved,
        quotaBytes,
        imagesBytes: Number(row.images_bytes || 0),
        videosBytes: Number(row.videos_bytes || 0),
        audioBytes: Number(row.audio_bytes || 0),
        documentsBytes: Number(row.documents_bytes || 0),
        otherBytes: Number(row.other_bytes || 0),
        lastReconciledAt: row.last_reconciled_at ? String(row.last_reconciled_at) : null,
      });
    }
  }

  const db = readLocalDb();
  const usage = getOrInitLocalUsageRow(db, userId);
  const nowMs = Date.now();
  const activeReserved = ((db.storageUploadReservations || []) as unknown as LocalReservationRow[])
    .filter(
      (r) =>
        r.owner_user_id === userId &&
        r.status === 'pending' &&
        new Date(r.expires_at).getTime() > nowMs
    )
    .reduce((acc, r) => acc + Math.max(0, Number(r.expected_bytes || 0)), 0);

  return buildUsageSnapshot({
    userId,
    usedBytes: usage.used_bytes,
    reservedBytes: activeReserved,
    quotaBytes,
    imagesBytes: usage.images_bytes,
    videosBytes: usage.videos_bytes,
    audioBytes: usage.audio_bytes,
    documentsBytes: usage.documents_bytes,
    otherBytes: usage.other_bytes,
    lastReconciledAt: usage.last_reconciled_at,
  });
}

export async function getUserStorageBreakdown(userId: string): Promise<StorageUsageBreakdown> {
  const usage = await getUserStorageUsage(userId);
  const byResourceType: Record<string, number> = {};
  let activeObjectCount = 0;

  const pool = getRailwayPgPool();
  if (pool) {
    const pgUserId = await resolvePgUserIdIfNeeded(userId);
    if (pgUserId) {
      const res = await pool.query<{
        resource_type: string;
        total_bytes: string | number;
        obj_count: string | number;
      }>(
        `SELECT resource_type, COALESCE(SUM(size_bytes), 0)::bigint AS total_bytes, COUNT(*)::int AS obj_count
         FROM public.media_storage_objects
         WHERE owner_user_id = $1::uuid AND deleted_at IS NULL AND status = 'active'
         GROUP BY resource_type`,
        [pgUserId]
      );
      for (const row of res.rows) {
        byResourceType[row.resource_type] = Number(row.total_bytes || 0);
        activeObjectCount += Number(row.obj_count || 0);
      }
      return {
        usage,
        byResourceType,
        activeObjectCount,
      };
    }
  }

  const db = readLocalDb();
  const ledger = (db.mediaStorageObjects || []) as unknown as LocalStorageObjectRow[];
  for (const r of ledger) {
    if (r.owner_user_id === userId && !r.deleted_at && r.status === 'active') {
      byResourceType[r.resource_type] =
        (byResourceType[r.resource_type] || 0) + Math.max(0, Number(r.size_bytes || 0));
      activeObjectCount += 1;
    }
  }

  return {
    usage,
    byResourceType,
    activeObjectCount,
  };
}

export async function getAdminStorageOverview(): Promise<AdminStorageOverview> {
  const quotaBytes = getStorageQuotaBytes();
  const pool = getRailwayPgPool();
  if (pool) {
    const aggRes = await pool.query<{
      total_accounts: string | number;
      total_used_bytes: string | number;
      total_images_bytes: string | number;
      total_videos_bytes: string | number;
      total_audio_bytes: string | number;
      total_documents_bytes: string | number;
      total_other_bytes: string | number;
      near_quota_count: string | number;
      over_quota_count: string | number;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM public.profiles)::int AS total_accounts,
         COALESCE(SUM(used_bytes), 0)::bigint AS total_used_bytes,
         COALESCE(SUM(images_bytes), 0)::bigint AS total_images_bytes,
         COALESCE(SUM(videos_bytes), 0)::bigint AS total_videos_bytes,
         COALESCE(SUM(audio_bytes), 0)::bigint AS total_audio_bytes,
         COALESCE(SUM(documents_bytes), 0)::bigint AS total_documents_bytes,
         COALESCE(SUM(other_bytes), 0)::bigint AS total_other_bytes,
         COUNT(*) FILTER (WHERE used_bytes >= ($1::bigint * 0.75) AND used_bytes <= $1::bigint)::int AS near_quota_count,
         COUNT(*) FILTER (WHERE used_bytes > $1::bigint)::int AS over_quota_count
       FROM public.user_storage_usage`,
      [quotaBytes]
    );
    const activeObjRes = await pool.query<{ cnt: string | number }>(
      `SELECT COUNT(*)::int AS cnt FROM public.media_storage_objects WHERE deleted_at IS NULL AND status = 'active'`
    );
    const recRes = await pool.query<{
      id: string;
      mode: string;
      dry_run: boolean;
      scanned_objects: number;
      users_updated: number;
      missing_objects_count: number;
      untracked_objects_count: number;
      size_mismatches_count: number;
      unknown_owner_count: number;
      created_at: string;
    }>(
      `SELECT id::text AS id, mode, dry_run, scanned_objects, users_updated,
              missing_objects_count, untracked_objects_count, size_mismatches_count,
              unknown_owner_count, created_at::text AS created_at
       FROM public.storage_reconciliation_runs
       ORDER BY created_at DESC LIMIT 1`
    );

    const row = aggRes.rows[0] || {};
    const totalUsed = Number(row.total_used_bytes || 0);
    const totalAccounts = Number(row.total_accounts || 0);
    const lastRec = recRes.rows[0];

    return {
      totalStorageUsedBytes: totalUsed,
      totalAccounts,
      averageUsedBytes: totalAccounts > 0 ? Math.round(totalUsed / totalAccounts) : 0,
      defaultQuotaBytes: quotaBytes,
      nearQuotaUsersCount: Number(row.near_quota_count || 0),
      overQuotaUsersCount: Number(row.over_quota_count || 0),
      activeTrackedObjectsCount: Number(activeObjRes.rows[0]?.cnt || 0),
      breakdown: {
        imagesBytes: Number(row.total_images_bytes || 0),
        videosBytes: Number(row.total_videos_bytes || 0),
        audioBytes: Number(row.total_audio_bytes || 0),
        documentsBytes: Number(row.total_documents_bytes || 0),
        otherBytes: Number(row.total_other_bytes || 0),
      },
      lastReconciliation: lastRec
        ? {
            id: lastRec.id,
            mode: lastRec.mode as 'dry_run' | 'apply' | 'backfill',
            dryRun: lastRec.dry_run,
            scannedObjects: lastRec.scanned_objects,
            usersUpdated: lastRec.users_updated,
            missingObjectsCount: lastRec.missing_objects_count,
            untrackedObjectsCount: lastRec.untracked_objects_count,
            sizeMismatchesCount: lastRec.size_mismatches_count,
            unknownOwnerCount: lastRec.unknown_owner_count,
            createdAt: lastRec.created_at,
          }
        : null,
    };
  }

  const db = readLocalDb();
  const userIds = new Set<string>((db.users || []).map((u) => u.id));
  if (db.admin?.id) userIds.add(db.admin.id);
  const usageMap = (db.userStorageUsage || {}) as unknown as Record<string, LocalUsageRow>;
  for (const uid of Object.keys(usageMap)) userIds.add(uid);

  let totalUsed = 0;
  let imagesBytes = 0;
  let videosBytes = 0;
  let audioBytes = 0;
  let documentsBytes = 0;
  let otherBytes = 0;
  let nearQuota = 0;
  let overQuota = 0;

  for (const u of Object.values(usageMap)) {
    const used = Math.max(0, Number(u.used_bytes || 0));
    totalUsed += used;
    imagesBytes += Math.max(0, Number(u.images_bytes || 0));
    videosBytes += Math.max(0, Number(u.videos_bytes || 0));
    audioBytes += Math.max(0, Number(u.audio_bytes || 0));
    documentsBytes += Math.max(0, Number(u.documents_bytes || 0));
    otherBytes += Math.max(0, Number(u.other_bytes || 0));
    if (used > quotaBytes) overQuota += 1;
    else if (used >= quotaBytes * 0.75) nearQuota += 1;
  }

  const activeObjCount = ((db.mediaStorageObjects || []) as unknown as LocalStorageObjectRow[]).filter(
    (o) => !o.deleted_at && o.status === 'active'
  ).length;
  const runs = (db.storageReconciliationRuns || []) as Array<Record<string, unknown>>;
  const lastRun = runs[runs.length - 1] || null;
  const totalAccounts = userIds.size;

  return {
    totalStorageUsedBytes: totalUsed,
    totalAccounts,
    averageUsedBytes: totalAccounts > 0 ? Math.round(totalUsed / totalAccounts) : 0,
    defaultQuotaBytes: quotaBytes,
    nearQuotaUsersCount: nearQuota,
    overQuotaUsersCount: overQuota,
    activeTrackedObjectsCount: activeObjCount,
    breakdown: { imagesBytes, videosBytes, audioBytes, documentsBytes, otherBytes },
    lastReconciliation: lastRun
      ? {
          id: String(lastRun.id || ''),
          mode: (String(lastRun.mode || 'dry_run') as 'dry_run' | 'apply' | 'backfill'),
          dryRun: Boolean(lastRun.dry_run ?? true),
          scannedObjects: Number(lastRun.scanned_objects || 0),
          usersUpdated: Number(lastRun.users_updated || 0),
          missingObjectsCount: Number(lastRun.missing_objects_count || 0),
          untrackedObjectsCount: Number(lastRun.untracked_objects_count || 0),
          sizeMismatchesCount: Number(lastRun.size_mismatches_count || 0),
          unknownOwnerCount: Number(lastRun.unknown_owner_count || 0),
          createdAt: String(lastRun.created_at || ''),
        }
      : null,
  };
}

export async function listAdminStorageUsers(params: {
  filter?: 'all' | 'near_quota' | 'over_quota' | 'active';
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ users: AdminStorageUserRow[]; total: number }> {
  const quotaBytes = getStorageQuotaBytes();
  const filter = params.filter || 'all';
  const search = (params.search || '').trim().toLowerCase();
  const limit = Math.min(Math.max(Number(params.limit) || 25, 1), 100);
  const offset = Math.max(0, Number(params.offset) || 0);

  const pool = getRailwayPgPool();
  if (pool) {
    const conditions: string[] = [];
    // Bind only the parameters the SQL uses; pg rejects unused values.
    const values: unknown[] = [];
    const bind = (value: unknown): string => {
      values.push(value);
      return `$${values.length}`;
    };

    if (filter === 'over_quota') {
      conditions.push(`COALESCE(u.used_bytes, 0) > ${bind(quotaBytes)}::bigint`);
    } else if (filter === 'near_quota') {
      const q = bind(quotaBytes);
      conditions.push(`COALESCE(u.used_bytes, 0) >= (${q}::bigint * 0.75) AND COALESCE(u.used_bytes, 0) <= ${q}::bigint`);
    } else if (filter === 'active') {
      conditions.push(`COALESCE(u.used_bytes, 0) > 0`);
    }

    if (search) {
      const s = bind(`%${search}%`);
      conditions.push(`(LOWER(COALESCE(p.email, '')) LIKE ${s} OR LOWER(COALESCE(p.full_name, '')) LIKE ${s})`);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await pool.query<{ total: string | number }>(
      `SELECT COUNT(*)::int AS total
       FROM public.profiles p
       LEFT JOIN public.user_storage_usage u ON u.user_id = p.id
       ${whereSql}`,
      values
    );
    const total = Number(countRes.rows[0]?.total || 0);

    const listValues = [...values, limit, offset];
    const limitIdx = listValues.length - 1;
    const offsetIdx = listValues.length;
    const rowsRes = await pool.query<{
      user_id: string;
      full_name: string | null;
      email: string;
      role: string;
      used_bytes: string | number;
      reserved_bytes: string | number;
      images_bytes: string | number;
      videos_bytes: string | number;
      audio_bytes: string | number;
      documents_bytes: string | number;
      other_bytes: string | number;
      last_reconciled_at: string | null;
    }>(
      `SELECT
         p.id::text AS user_id,
         p.full_name,
         p.email,
         p.role,
         COALESCE(u.used_bytes, 0)::bigint AS used_bytes,
         COALESCE(u.reserved_bytes, 0)::bigint AS reserved_bytes,
         COALESCE(u.images_bytes, 0)::bigint AS images_bytes,
         COALESCE(u.videos_bytes, 0)::bigint AS videos_bytes,
         COALESCE(u.audio_bytes, 0)::bigint AS audio_bytes,
         COALESCE(u.documents_bytes, 0)::bigint AS documents_bytes,
         COALESCE(u.other_bytes, 0)::bigint AS other_bytes,
         u.last_reconciled_at::text AS last_reconciled_at
       FROM public.profiles p
       LEFT JOIN public.user_storage_usage u ON u.user_id = p.id
       ${whereSql}
       ORDER BY COALESCE(u.used_bytes, 0) DESC, p.created_at ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      listValues
    );

    const users: AdminStorageUserRow[] = rowsRes.rows.map((r) => {
      const usedBytes = Math.max(0, Number(r.used_bytes || 0));
      const reservedBytes = Math.max(0, Number(r.reserved_bytes || 0));
      const percentUsed = Math.min(1000, Math.round((usedBytes / quotaBytes) * 10000) / 100);
      return {
        userId: r.user_id,
        fullName: r.full_name || '',
        email: r.email,
        role: r.role as AdminStorageUserRow['role'],
        usedBytes,
        reservedBytes,
        quotaBytes,
        remainingBytes: Math.max(0, quotaBytes - usedBytes),
        percentUsed,
        isOverQuota: usedBytes > quotaBytes,
        warningLevel: computeStorageWarningLevel(usedBytes, quotaBytes),
        lastReconciledAt: r.last_reconciled_at || null,
        breakdown: {
          imagesBytes: Math.max(0, Number(r.images_bytes || 0)),
          videosBytes: Math.max(0, Number(r.videos_bytes || 0)),
          audioBytes: Math.max(0, Number(r.audio_bytes || 0)),
          documentsBytes: Math.max(0, Number(r.documents_bytes || 0)),
          otherBytes: Math.max(0, Number(r.other_bytes || 0)),
        },
      };
    });

    return { users, total };
  }

  // Local mode
  const db = readLocalDb();
  const usageMap = (db.userStorageUsage || {}) as unknown as Record<string, LocalUsageRow>;
  const userMap = new Map<string, { id: string; full_name: string; email: string; role: AdminStorageUserRow['role'] }>();
  for (const u of db.users || []) {
    userMap.set(u.id, { id: u.id, full_name: u.full_name, email: u.email, role: u.role });
  }
  if (db.admin && !userMap.has(db.admin.id)) {
    userMap.set(db.admin.id, {
      id: db.admin.id,
      full_name: db.admin.full_name,
      email: db.admin.email,
      role: db.admin.role,
    });
  }
  for (const uid of Object.keys(usageMap)) {
    if (!userMap.has(uid)) {
      userMap.set(uid, { id: uid, full_name: uid, email: uid, role: 'family_member' });
    }
  }

  let rows: AdminStorageUserRow[] = Array.from(userMap.values()).map((u) => {
    const usage = usageMap[u.id] || defaultLocalUsageRow(u.id);
    const usedBytes = Math.max(0, Number(usage.used_bytes || 0));
    const reservedBytes = Math.max(0, Number(usage.reserved_bytes || 0));
    const percentUsed = Math.min(1000, Math.round((usedBytes / quotaBytes) * 10000) / 100);
    return {
      userId: u.id,
      fullName: u.full_name || '',
      email: u.email,
      role: u.role,
      usedBytes,
      reservedBytes,
      quotaBytes,
      remainingBytes: Math.max(0, quotaBytes - usedBytes),
      percentUsed,
      isOverQuota: usedBytes > quotaBytes,
      warningLevel: computeStorageWarningLevel(usedBytes, quotaBytes),
      lastReconciledAt: usage.last_reconciled_at || null,
      breakdown: {
        imagesBytes: Math.max(0, Number(usage.images_bytes || 0)),
        videosBytes: Math.max(0, Number(usage.videos_bytes || 0)),
        audioBytes: Math.max(0, Number(usage.audio_bytes || 0)),
        documentsBytes: Math.max(0, Number(usage.documents_bytes || 0)),
        otherBytes: Math.max(0, Number(usage.other_bytes || 0)),
      },
    };
  });

  if (filter === 'over_quota') {
    rows = rows.filter((r) => r.usedBytes > quotaBytes);
  } else if (filter === 'near_quota') {
    rows = rows.filter((r) => r.usedBytes >= quotaBytes * 0.75 && r.usedBytes <= quotaBytes);
  } else if (filter === 'active') {
    rows = rows.filter((r) => r.usedBytes > 0);
  }

  if (search) {
    rows = rows.filter(
      (r) =>
        r.email.toLowerCase().includes(search) ||
        r.fullName.toLowerCase().includes(search)
    );
  }

  rows.sort((a, b) => b.usedBytes - a.usedBytes);
  return {
    users: rows.slice(offset, offset + limit),
    total: rows.length,
  };
}

interface DiscoveredInventoryObject {
  ownerUserId: string | null;
  uploadedByUserId: string | null;
  resourceType: 'calendar' | 'memory_wall' | 'experience' | 'wedding_guest_share' | 'pdf_export' | 'other';
  resourceId: string;
  mediaAssetId: string | null;
  bucket: string;
  objectKey: string;
  objectType: MediaStorageObjectType;
  variantRole: string;
  mimeType: string | null;
  isOriginal: boolean;
  isDerivative: boolean;
}

function collectInventoryItem(
  map: Map<string, DiscoveredInventoryObject>,
  item: DiscoveredInventoryObject
): void {
  if (!item.objectKey) return;
  try {
    const cleanKey = sanitizeObjectKey(item.objectKey);
    if (!map.has(cleanKey)) {
      map.set(cleanKey, { ...item, objectKey: cleanKey });
    }
  } catch {
    // skip invalid paths safely
  }
}

export async function reconcileStorageUsage(options: {
  dryRun?: boolean;
  verifyStorage?: boolean;
  backfillFromInventory?: boolean;
  confirmProduction?: boolean;
  triggeredBy?: string | null;
}): Promise<StorageReconciliationReport> {
  const dryRun = options.dryRun !== false;
  const verifyStorage = options.verifyStorage !== false;
  const backfillFromInventory = options.backfillFromInventory !== false;
  const isProd = (process.env.NODE_ENV || '').toLowerCase() === 'production';

  if (!dryRun && isProd && !options.confirmProduction) {
    throw new Error(
      'Refusing live storage reconciliation write in production without confirmProduction=true.'
    );
  }

  const bucket = getStorageBucketName();
  const quotaBytes = getStorageQuotaBytes();
  const mode: 'dry_run' | 'apply' | 'backfill' = dryRun
    ? 'dry_run'
    : backfillFromInventory
    ? 'backfill'
    : 'apply';

  const pool = getRailwayPgPool();
  const sb = getSupabaseAdminClient();
  const storageAdapter = createRailwayObjectStorageAdapter();

  // 1. Scan actual storage objects if requested
  const actualObjectSizes = new Map<string, number>();
  let storageScanAvailable = false;
  if (verifyStorage) {
    if (sb && isSupabaseApiConfigured()) {
      // Supabase cloud API bucket scan (top-level prefixes)
      storageScanAvailable = true;
      const walkSupabase = async (prefix: string) => {
        const { data } = await sb.storage.from(bucket).list(prefix, { limit: 1000 });
        for (const item of data || []) {
          const full = prefix ? `${prefix}/${item.name}` : item.name;
          if (!item.id) {
            await walkSupabase(full);
          } else {
            const size = Number((item.metadata as { size?: number } | undefined)?.size || 0);
            actualObjectSizes.set(sanitizeObjectKey(full), size);
          }
        }
      };
      await walkSupabase('').catch(() => {});
    } else {
      const adapterList = await storageAdapter.from(bucket).listAllObjects('');
      if (adapterList.data) {
        storageScanAvailable = true;
        for (const obj of adapterList.data) {
          actualObjectSizes.set(sanitizeObjectKey(obj.path), obj.sizeBytes);
        }
      }
      if (resolveRuntimeStorageMode() === 'local') {
        storageScanAvailable = true;
        for (const obj of listLocalUploadFallbackObjects('')) {
          if (!actualObjectSizes.has(obj.path)) {
            actualObjectSizes.set(obj.path, obj.sizeBytes);
          }
        }
      }
    }
  }

  // 2. Discover authoritative DB inventory
  const inventory = new Map<string, DiscoveredInventoryObject>();
  if (pool) {
    const calRes = await pool.query<{ id: string; owner_id: string | null; owner_user_id: string | null; background_audio_path: string | null }>(
      `SELECT id::text AS id, owner_id::text AS owner_id, owner_user_id::text AS owner_user_id, background_audio_path FROM public.calendars`
    );
    const calOwnerById = new Map<string, string | null>();
    for (const c of calRes.rows) {
      const owner = c.owner_id || c.owner_user_id || null;
      calOwnerById.set(c.id, owner);
      if (c.background_audio_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'calendar',
          resourceId: c.id,
          mediaAssetId: null,
          bucket,
          objectKey: c.background_audio_path,
          objectType: 'audio',
          variantRole: 'background_audio',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
    }

    const dayRes = await pool.query<{
      calendar_id: string;
      storage_path: string | null;
      thumbnail_path: string | null;
      variants: Record<string, unknown> | null;
    }>(`SELECT calendar_id::text AS calendar_id, storage_path, thumbnail_path, variants FROM public.calendar_days`);
    for (const d of dayRes.rows) {
      const owner = calOwnerById.get(d.calendar_id) || null;
      if (d.storage_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'calendar',
          resourceId: d.calendar_id,
          mediaAssetId: null,
          bucket,
          objectKey: d.storage_path,
          objectType: 'image',
          variantRole: 'full',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
      if (d.thumbnail_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'calendar',
          resourceId: d.calendar_id,
          mediaAssetId: null,
          bucket,
          objectKey: d.thumbnail_path,
          objectType: 'image',
          variantRole: 'thumbnail',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
      for (const vp of extractVariantPaths(d.variants as never)) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'calendar',
          resourceId: d.calendar_id,
          mediaAssetId: null,
          bucket,
          objectKey: vp,
          objectType: 'image',
          variantRole: 'variant',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
    }

    const calSetRes = await pool.query<{
      calendar_id: string;
      background_image_path: string | null;
      background_image_fallback_path: string | null;
      background_image_mobile_variant_path: string | null;
      mobile_background_image_path: string | null;
      mobile_background_image_fallback_path: string | null;
    }>(
      `SELECT calendar_id::text AS calendar_id, background_image_path, background_image_fallback_path,
              background_image_mobile_variant_path, mobile_background_image_path, mobile_background_image_fallback_path
       FROM public.calendar_settings`
    );
    for (const s of calSetRes.rows) {
      const owner = calOwnerById.get(s.calendar_id) || null;
      const bgKeys: Array<[string | null, string, boolean]> = [
        [s.background_image_path, 'background_desktop_webp', true],
        [s.background_image_fallback_path, 'background_desktop_fallback', false],
        [s.background_image_mobile_variant_path, 'background_desktop_mobile_variant', false],
        [s.mobile_background_image_path, 'background_mobile_webp', true],
        [s.mobile_background_image_fallback_path, 'background_mobile_fallback', false],
      ];
      for (const [k, role, isOrig] of bgKeys) {
        if (k) {
          collectInventoryItem(inventory, {
            ownerUserId: owner,
            uploadedByUserId: owner,
            resourceType: 'calendar',
            resourceId: s.calendar_id,
            mediaAssetId: null,
            bucket,
            objectKey: k,
            objectType: 'image',
            variantRole: role,
            mimeType: null,
            isOriginal: isOrig,
            isDerivative: !isOrig,
          });
        }
      }
    }

    const wallRes = await pool.query<{
      id: string;
      owner_id: string | null;
      background_image_path: string | null;
      background_image_fallback_path: string | null;
      background_image_mobile_variant_path: string | null;
      mobile_background_image_path: string | null;
      mobile_background_image_fallback_path: string | null;
    }>(
      `SELECT id::text AS id, owner_id::text AS owner_id, background_image_path, background_image_fallback_path,
              background_image_mobile_variant_path, mobile_background_image_path, mobile_background_image_fallback_path
       FROM public.memory_walls`
    );
    const wallOwnerById = new Map<string, string | null>();
    for (const w of wallRes.rows) {
      wallOwnerById.set(w.id, w.owner_id);
      const bgKeys: Array<[string | null, string, boolean]> = [
        [w.background_image_path, 'background_desktop_webp', true],
        [w.background_image_fallback_path, 'background_desktop_fallback', false],
        [w.background_image_mobile_variant_path, 'background_desktop_mobile_variant', false],
        [w.mobile_background_image_path, 'background_mobile_webp', true],
        [w.mobile_background_image_fallback_path, 'background_mobile_fallback', false],
      ];
      for (const [k, role, isOrig] of bgKeys) {
        if (k) {
          collectInventoryItem(inventory, {
            ownerUserId: w.owner_id,
            uploadedByUserId: w.owner_id,
            resourceType: 'memory_wall',
            resourceId: w.id,
            mediaAssetId: null,
            bucket,
            objectKey: k,
            objectType: 'image',
            variantRole: role,
            mimeType: null,
            isOriginal: isOrig,
            isDerivative: !isOrig,
          });
        }
      }
    }

    const wallEntryRes = await pool.query<{
      memory_wall_id: string;
      storage_path: string | null;
      thumbnail_path: string | null;
      variants: Record<string, unknown> | null;
    }>(`SELECT memory_wall_id::text AS memory_wall_id, storage_path, thumbnail_path, variants FROM public.memory_wall_entries`);
    for (const e of wallEntryRes.rows) {
      const owner = wallOwnerById.get(e.memory_wall_id) || null;
      if (e.storage_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'memory_wall',
          resourceId: e.memory_wall_id,
          mediaAssetId: null,
          bucket,
          objectKey: e.storage_path,
          objectType: 'image',
          variantRole: 'full',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
      if (e.thumbnail_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'memory_wall',
          resourceId: e.memory_wall_id,
          mediaAssetId: null,
          bucket,
          objectKey: e.thumbnail_path,
          objectType: 'image',
          variantRole: 'thumbnail',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
      for (const vp of extractVariantPaths(e.variants as never)) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'memory_wall',
          resourceId: e.memory_wall_id,
          mediaAssetId: null,
          bucket,
          objectKey: vp,
          objectType: 'image',
          variantRole: 'variant',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
    }

    const expRes = await pool.query<{ id: string; owner_user_id: string | null }>(
      `SELECT id::text AS id, owner_user_id::text AS owner_user_id FROM public.experiences`
    );
    const expOwnerById = new Map<string, string | null>();
    for (const ex of expRes.rows) {
      expOwnerById.set(ex.id, ex.owner_user_id);
    }

    const mediaRes = await pool.query<{
      id: string;
      owner_user_id: string | null;
      uploaded_by: string | null;
      resource_type: string | null;
      resource_id: string | null;
      media_type: string | null;
      mime_type: string | null;
      storage_path: string | null;
      variants: Record<string, unknown> | null;
    }>(
      `SELECT id::text AS id, owner_user_id::text AS owner_user_id, uploaded_by::text AS uploaded_by,
              resource_type, resource_id::text AS resource_id, media_type, mime_type, storage_path, variants
       FROM public.media_assets`
    );
    for (const m of mediaRes.rows) {
      let owner = m.owner_user_id;
      if (!owner && m.resource_type === 'experience' && m.resource_id) {
        owner = expOwnerById.get(m.resource_id) || null;
      } else if (!owner && m.resource_type === 'calendar' && m.resource_id) {
        owner = calOwnerById.get(m.resource_id) || null;
      } else if (!owner && m.resource_type === 'memory_wall' && m.resource_id) {
        owner = wallOwnerById.get(m.resource_id) || null;
      }
      if (!owner) owner = m.uploaded_by;
      const objType = normalizeStorageObjectType(m.mime_type, m.storage_path);
      if (m.storage_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: m.uploaded_by,
          resourceType: (m.resource_type as DiscoveredInventoryObject['resourceType']) || 'experience',
          resourceId: m.resource_id || m.id,
          mediaAssetId: m.id,
          bucket,
          objectKey: m.storage_path,
          objectType: objType,
          variantRole: m.media_type === 'image' ? 'full' : 'original',
          mimeType: m.mime_type,
          isOriginal: true,
          isDerivative: false,
        });
      }
      for (const vp of extractVariantPaths(m.variants as never)) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: m.uploaded_by,
          resourceType: (m.resource_type as DiscoveredInventoryObject['resourceType']) || 'experience',
          resourceId: m.resource_id || m.id,
          mediaAssetId: m.id,
          bucket,
          objectKey: vp,
          objectType: 'image',
          variantRole: 'variant',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
    }

    const shareRes = await pool.query<{ experience_id: string; cover_storage_path: string | null }>(
      `SELECT experience_id::text AS experience_id, cover_storage_path FROM public.wedding_guest_share_settings WHERE cover_storage_path IS NOT NULL`
    );
    for (const sh of shareRes.rows) {
      const owner = expOwnerById.get(sh.experience_id) || null;
      if (sh.cover_storage_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'wedding_guest_share',
          resourceId: sh.experience_id,
          mediaAssetId: null,
          bucket,
          objectKey: sh.cover_storage_path,
          objectType: 'image',
          variantRole: 'share_cover',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
    }

    const guestPhotoRes = await pool.query<{
      experience_id: string;
      storage_path: string | null;
      thumbnail_path: string | null;
      variants: Record<string, unknown> | null;
    }>(`SELECT experience_id::text AS experience_id, storage_path, thumbnail_path, variants FROM public.wedding_guest_photos`);
    for (const gp of guestPhotoRes.rows) {
      const owner = expOwnerById.get(gp.experience_id) || null;
      if (gp.storage_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: null,
          resourceType: 'wedding_guest_share',
          resourceId: gp.experience_id,
          mediaAssetId: null,
          bucket,
          objectKey: gp.storage_path,
          objectType: 'image',
          variantRole: 'full',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
      if (gp.thumbnail_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: null,
          resourceType: 'wedding_guest_share',
          resourceId: gp.experience_id,
          mediaAssetId: null,
          bucket,
          objectKey: gp.thumbnail_path,
          objectType: 'image',
          variantRole: 'thumbnail',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
      for (const vp of extractVariantPaths(gp.variants as never)) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: null,
          resourceType: 'wedding_guest_share',
          resourceId: gp.experience_id,
          mediaAssetId: null,
          bucket,
          objectKey: vp,
          objectType: 'image',
          variantRole: 'variant',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
    }
  } else {
    // Local DB inventory discovery
    const db = readLocalDb();
    const calOwnerById = new Map<string, string | null>();
    for (const c of db.calendars || []) {
      const owner = c.owner_user_id || c.owner_id || db.admin?.id || null;
      calOwnerById.set(c.id, owner);
      if (c.background_audio_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'calendar',
          resourceId: c.id,
          mediaAssetId: null,
          bucket,
          objectKey: c.background_audio_path,
          objectType: 'audio',
          variantRole: 'background_audio',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
    }
    for (const d of db.days || []) {
      const owner = calOwnerById.get(d.calendar_id) || db.admin?.id || null;
      if (d.storage_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'calendar',
          resourceId: d.calendar_id,
          mediaAssetId: null,
          bucket,
          objectKey: d.storage_path,
          objectType: 'image',
          variantRole: 'full',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
      if (d.thumbnail_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'calendar',
          resourceId: d.calendar_id,
          mediaAssetId: null,
          bucket,
          objectKey: d.thumbnail_path,
          objectType: 'image',
          variantRole: 'thumbnail',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
      for (const vp of extractVariantPaths(d.variants as never)) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'calendar',
          resourceId: d.calendar_id,
          mediaAssetId: null,
          bucket,
          objectKey: vp,
          objectType: 'image',
          variantRole: 'variant',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
    }
    for (const [calId, s] of Object.entries(db.calendarSettings || {})) {
      const owner = calOwnerById.get(calId) || s.owner_id || db.admin?.id || null;
      const bgKeys: Array<[string | null, string, boolean]> = [
        [s.background_image_path, 'background_desktop_webp', true],
        [s.background_image_fallback_path, 'background_desktop_fallback', false],
        [s.background_image_mobile_variant_path, 'background_desktop_mobile_variant', false],
        [s.mobile_background_image_path, 'background_mobile_webp', true],
        [s.mobile_background_image_fallback_path, 'background_mobile_fallback', false],
      ];
      for (const [k, role, isOrig] of bgKeys) {
        if (k) {
          collectInventoryItem(inventory, {
            ownerUserId: owner,
            uploadedByUserId: owner,
            resourceType: 'calendar',
            resourceId: calId,
            mediaAssetId: null,
            bucket,
            objectKey: k,
            objectType: 'image',
            variantRole: role,
            mimeType: null,
            isOriginal: isOrig,
            isDerivative: !isOrig,
          });
        }
      }
    }
    const wallOwnerById = new Map<string, string | null>();
    for (const w of db.memoryWalls || []) {
      const owner = w.owner_id || db.admin?.id || null;
      wallOwnerById.set(w.id, owner);
      const bgKeys: Array<[string | null, string, boolean]> = [
        [w.background_image_path, 'background_desktop_webp', true],
        [w.background_image_fallback_path, 'background_desktop_fallback', false],
        [w.background_image_mobile_variant_path, 'background_desktop_mobile_variant', false],
        [w.mobile_background_image_path, 'background_mobile_webp', true],
        [w.mobile_background_image_fallback_path, 'background_mobile_fallback', false],
      ];
      for (const [k, role, isOrig] of bgKeys) {
        if (k) {
          collectInventoryItem(inventory, {
            ownerUserId: owner,
            uploadedByUserId: owner,
            resourceType: 'memory_wall',
            resourceId: w.id,
            mediaAssetId: null,
            bucket,
            objectKey: k,
            objectType: 'image',
            variantRole: role,
            mimeType: null,
            isOriginal: isOrig,
            isDerivative: !isOrig,
          });
        }
      }
    }
    for (const e of db.memoryWallEntries || []) {
      const owner = wallOwnerById.get(e.memory_wall_id) || db.admin?.id || null;
      if (e.storage_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'memory_wall',
          resourceId: e.memory_wall_id,
          mediaAssetId: null,
          bucket,
          objectKey: e.storage_path,
          objectType: 'image',
          variantRole: 'full',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
      if (e.thumbnail_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'memory_wall',
          resourceId: e.memory_wall_id,
          mediaAssetId: null,
          bucket,
          objectKey: e.thumbnail_path,
          objectType: 'image',
          variantRole: 'thumbnail',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
      for (const vp of extractVariantPaths(e.variants as never)) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: owner,
          resourceType: 'memory_wall',
          resourceId: e.memory_wall_id,
          mediaAssetId: null,
          bucket,
          objectKey: vp,
          objectType: 'image',
          variantRole: 'variant',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
    }
    const expOwnerById = new Map<string, string | null>();
    for (const ex of db.experiences || []) {
      expOwnerById.set(String(ex.id), ex.owner_user_id ? String(ex.owner_user_id) : null);
    }
    for (const m of db.mediaAssets || []) {
      const rType = String(m.resource_type || 'experience');
      const rId = String(m.resource_id || '');
      const owner =
        (m.owner_user_id ? String(m.owner_user_id) : null) ||
        (rType === 'experience' ? expOwnerById.get(rId) || null : null) ||
        (m.uploaded_by ? String(m.uploaded_by) : null);
      const storagePath = m.storage_path ? String(m.storage_path) : '';
      const mime = m.mime_type ? String(m.mime_type) : null;
      if (storagePath) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: m.uploaded_by ? String(m.uploaded_by) : null,
          resourceType: rType as DiscoveredInventoryObject['resourceType'],
          resourceId: rId || String(m.id),
          mediaAssetId: String(m.id),
          bucket,
          objectKey: storagePath,
          objectType: normalizeStorageObjectType(mime, storagePath),
          variantRole: m.media_type === 'image' ? 'full' : 'original',
          mimeType: mime,
          isOriginal: true,
          isDerivative: false,
        });
      }
      for (const vp of extractVariantPaths(m.variants as never)) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: m.uploaded_by ? String(m.uploaded_by) : null,
          resourceType: rType as DiscoveredInventoryObject['resourceType'],
          resourceId: rId || String(m.id),
          mediaAssetId: String(m.id),
          bucket,
          objectKey: vp,
          objectType: 'image',
          variantRole: 'variant',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
    }
    for (const sh of db.weddingShareSettings || []) {
      const expId = String(sh.experience_id || '');
      const cover = sh.cover_storage_path ? String(sh.cover_storage_path) : '';
      if (cover) {
        collectInventoryItem(inventory, {
          ownerUserId: expOwnerById.get(expId) || null,
          uploadedByUserId: null,
          resourceType: 'wedding_guest_share',
          resourceId: expId,
          mediaAssetId: null,
          bucket,
          objectKey: cover,
          objectType: 'image',
          variantRole: 'share_cover',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
    }
    for (const gp of db.weddingGuestPhotos || []) {
      const expId = String(gp.experience_id || '');
      const owner = expOwnerById.get(expId) || null;
      if (gp.storage_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: null,
          resourceType: 'wedding_guest_share',
          resourceId: expId,
          mediaAssetId: null,
          bucket,
          objectKey: String(gp.storage_path),
          objectType: 'image',
          variantRole: 'full',
          mimeType: null,
          isOriginal: true,
          isDerivative: false,
        });
      }
      if (gp.thumbnail_path) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: null,
          resourceType: 'wedding_guest_share',
          resourceId: expId,
          mediaAssetId: null,
          bucket,
          objectKey: String(gp.thumbnail_path),
          objectType: 'image',
          variantRole: 'thumbnail',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
      for (const vp of extractVariantPaths(gp.variants as never)) {
        collectInventoryItem(inventory, {
          ownerUserId: owner,
          uploadedByUserId: null,
          resourceType: 'wedding_guest_share',
          resourceId: expId,
          mediaAssetId: null,
          bucket,
          objectKey: vp,
          objectType: 'image',
          variantRole: 'variant',
          mimeType: null,
          isOriginal: false,
          isDerivative: true,
        });
      }
    }
  }

  // 3. Compare ledger + inventory + actual storage
  let scannedObjects = 0;
  let usersUpdated = 0;
  let missingObjectsCount = 0;
  let untrackedObjectsCount = 0;
  let sizeMismatchesCount = 0;
  let unknownOwnerCount = 0;
  const sampleIssues: string[] = [];

  const pushIssue = (msg: string) => {
    if (sampleIssues.length < 20) sampleIssues.push(msg);
  };

  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existingLedgerRes = await client.query<{
        id: string;
        owner_user_id: string;
        object_key: string;
        object_type: MediaStorageObjectType;
        size_bytes: string | number;
      }>(
        `SELECT id::text AS id, owner_user_id::text AS owner_user_id, object_key, object_type, size_bytes
         FROM public.media_storage_objects
         WHERE bucket = $1 AND deleted_at IS NULL AND status = 'active'`,
        [bucket]
      );
      const ledgerByKey = new Map(existingLedgerRes.rows.map((r) => [r.object_key, r]));

      const allKeys = new Set<string>([
        ...ledgerByKey.keys(),
        ...inventory.keys(),
        ...actualObjectSizes.keys(),
      ]);
      scannedObjects = allKeys.size;

      for (const key of allKeys) {
        const ledgerRow = ledgerByKey.get(key);
        const invItem = inventory.get(key);
        const hasActual = actualObjectSizes.has(key);
        const actualSize = actualObjectSizes.get(key) ?? 0;

        if ((ledgerRow || invItem) && storageScanAvailable && !hasActual) {
          missingObjectsCount += 1;
          pushIssue(`Missing storage object for key: ${key}`);
          continue;
        }

        if (!ledgerRow && !invItem && hasActual) {
          untrackedObjectsCount += 1;
          pushIssue(`Untracked storage object (${actualSize} bytes): ${key}`);
          continue;
        }

        if (invItem && !invItem.ownerUserId) {
          unknownOwnerCount += 1;
          pushIssue(`Unknown owner for inventory object: ${key}`);
          continue;
        }

        if (ledgerRow && hasActual && Number(ledgerRow.size_bytes) !== actualSize) {
          sizeMismatchesCount += 1;
          pushIssue(`Size mismatch on ${key}: tracked=${ledgerRow.size_bytes} actual=${actualSize}`);
          if (!dryRun) {
            await client.query(
              `UPDATE public.media_storage_objects SET size_bytes = $2::bigint, updated_at = now() WHERE id = $1::uuid`,
              [ledgerRow.id, actualSize]
            );
          }
        }

        if (!ledgerRow && invItem && invItem.ownerUserId && backfillFromInventory) {
          const pgOwner = await resolvePgUserIdIfNeeded(invItem.ownerUserId);
          if (!pgOwner) {
            unknownOwnerCount += 1;
            continue;
          }
          let byteSize = hasActual ? actualSize : 0;
          if (!hasActual && verifyStorage) {
            const st = await statStoredObjectBytes(bucket, key).catch(() => ({ exists: false, sizeBytes: 0 }));
            if (!st.exists) {
              missingObjectsCount += 1;
              continue;
            }
            byteSize = st.sizeBytes;
          }
          if (!dryRun) {
            const mediaPg = invItem.mediaAssetId && isUuidString(invItem.mediaAssetId) ? invItem.mediaAssetId : null;
            const upPg = invItem.uploadedByUserId && isUuidString(invItem.uploadedByUserId) ? invItem.uploadedByUserId : null;
            await client.query(
              `INSERT INTO public.media_storage_objects (
                 owner_user_id, uploaded_by_user_id, resource_type, resource_id, media_asset_id,
                 bucket, object_key, object_type, variant_role, mime_type, size_bytes,
                 is_original, is_derivative, status
               ) VALUES (
                 $1::uuid, $2::uuid, $3, $4, $5::uuid,
                 $6, $7, $8, $9, $10, $11::bigint,
                 $12, $13, 'active'
               ) ON CONFLICT DO NOTHING`,
              [
                pgOwner,
                upPg,
                invItem.resourceType,
                invItem.resourceId,
                mediaPg,
                bucket,
                key,
                invItem.objectType,
                invItem.variantRole,
                invItem.mimeType,
                byteSize,
                invItem.isOriginal,
                invItem.isDerivative,
              ]
            );
          }
        }
      }

      if (!dryRun) {
        const recalcRes = await client.query<{
          owner_user_id: string;
          used_bytes: string | number;
          images_bytes: string | number;
          videos_bytes: string | number;
          audio_bytes: string | number;
          documents_bytes: string | number;
          other_bytes: string | number;
        }>(
          `SELECT
             owner_user_id::text AS owner_user_id,
             COALESCE(SUM(size_bytes), 0)::bigint AS used_bytes,
             COALESCE(SUM(size_bytes) FILTER (WHERE object_type = 'image'), 0)::bigint AS images_bytes,
             COALESCE(SUM(size_bytes) FILTER (WHERE object_type = 'video'), 0)::bigint AS videos_bytes,
             COALESCE(SUM(size_bytes) FILTER (WHERE object_type = 'audio'), 0)::bigint AS audio_bytes,
             COALESCE(SUM(size_bytes) FILTER (WHERE object_type = 'document'), 0)::bigint AS documents_bytes,
             COALESCE(SUM(size_bytes) FILTER (WHERE object_type = 'other'), 0)::bigint AS other_bytes
           FROM public.media_storage_objects
           WHERE deleted_at IS NULL AND status = 'active'
           GROUP BY owner_user_id`
        );
        const activeOwners = new Set<string>();
        for (const r of recalcRes.rows) {
          activeOwners.add(r.owner_user_id);
          const used = Math.max(0, Number(r.used_bytes || 0));
          await client.query(
            `INSERT INTO public.user_storage_usage (
               user_id, used_bytes, quota_bytes, images_bytes, videos_bytes, audio_bytes,
               documents_bytes, other_bytes, is_over_quota, last_reconciled_at
             ) VALUES (
               $1::uuid, $2::bigint, $3::bigint, $4::bigint, $5::bigint, $6::bigint,
               $7::bigint, $8::bigint, ($2::bigint > $3::bigint), now()
             )
             ON CONFLICT (user_id) DO UPDATE SET
               used_bytes = EXCLUDED.used_bytes,
               quota_bytes = EXCLUDED.quota_bytes,
               images_bytes = EXCLUDED.images_bytes,
               videos_bytes = EXCLUDED.videos_bytes,
               audio_bytes = EXCLUDED.audio_bytes,
               documents_bytes = EXCLUDED.documents_bytes,
               other_bytes = EXCLUDED.other_bytes,
               is_over_quota = EXCLUDED.is_over_quota,
               last_reconciled_at = now(),
               updated_at = now()`,
            [
              r.owner_user_id,
              used,
              quotaBytes,
              Number(r.images_bytes || 0),
              Number(r.videos_bytes || 0),
              Number(r.audio_bytes || 0),
              Number(r.documents_bytes || 0),
              Number(r.other_bytes || 0),
            ]
          );
          await client.query(
            `UPDATE public.user_entitlements
             SET storage_used_bytes = $2::bigint, storage_limit_bytes = $3::bigint, updated_at = now()
             WHERE user_id = $1::uuid`,
            [r.owner_user_id, used, quotaBytes]
          ).catch(() => {});
          usersUpdated += 1;
        }
        // Zero out any existing usage rows whose active objects are now empty
        const zeroRes = await client.query<{ user_id: string }>(
          `UPDATE public.user_storage_usage
           SET used_bytes = 0, images_bytes = 0, videos_bytes = 0, audio_bytes = 0,
               documents_bytes = 0, other_bytes = 0, is_over_quota = false,
               quota_bytes = $1::bigint, last_reconciled_at = now(), updated_at = now()
           WHERE used_bytes <> 0 AND NOT (user_id::text = ANY($2::text[]))
           RETURNING user_id::text AS user_id`,
          [quotaBytes, Array.from(activeOwners)]
        );
        usersUpdated += zeroRes.rowCount || 0;
      }

      const runId = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const triggeredPg = options.triggeredBy ? await resolvePgUserIdIfNeeded(options.triggeredBy) : null;
      await client.query(
        `INSERT INTO public.storage_reconciliation_runs (
           id, mode, dry_run, triggered_by, scanned_objects, users_updated,
           missing_objects_count, untracked_objects_count, size_mismatches_count, unknown_owner_count,
           summary, created_at
         ) VALUES (
           $1::uuid, $2, $3, $4::uuid, $5::int, $6::int,
           $7::int, $8::int, $9::int, $10::int,
           $11::jsonb, $12::timestamptz
         )`,
        [
          runId,
          mode,
          dryRun,
          triggeredPg,
          scannedObjects,
          usersUpdated,
          missingObjectsCount,
          untrackedObjectsCount,
          sizeMismatchesCount,
          unknownOwnerCount,
          JSON.stringify({ sampleIssues }),
          createdAt,
        ]
      );

      await client.query('COMMIT');
      return {
        runId,
        mode,
        dryRun,
        scannedObjects,
        usersUpdated,
        missingObjectsCount,
        untrackedObjectsCount,
        sizeMismatchesCount,
        unknownOwnerCount,
        createdAt,
        sampleIssues,
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  // Local mode reconciliation
  const db = readLocalDb();
  const nowIso = new Date().toISOString();
  const ledger = (db.mediaStorageObjects || []) as unknown as LocalStorageObjectRow[];
  const activeLedger = ledger.filter((r) => r.bucket === bucket && !r.deleted_at && r.status === 'active');
  const ledgerByKey = new Map(activeLedger.map((r) => [r.object_key, r]));

  const allKeys = new Set<string>([
    ...ledgerByKey.keys(),
    ...inventory.keys(),
    ...actualObjectSizes.keys(),
  ]);
  scannedObjects = allKeys.size;

  for (const key of allKeys) {
    const ledgerRow = ledgerByKey.get(key);
    const invItem = inventory.get(key);
    const hasActual = actualObjectSizes.has(key);
    const actualSize = actualObjectSizes.get(key) ?? 0;

    if ((ledgerRow || invItem) && storageScanAvailable && !hasActual) {
      missingObjectsCount += 1;
      pushIssue(`Missing storage object for key: ${key}`);
      continue;
    }

    if (!ledgerRow && !invItem && hasActual) {
      untrackedObjectsCount += 1;
      pushIssue(`Untracked storage object (${actualSize} bytes): ${key}`);
      continue;
    }

    if (invItem && !invItem.ownerUserId) {
      unknownOwnerCount += 1;
      pushIssue(`Unknown owner for inventory object: ${key}`);
      continue;
    }

    if (ledgerRow && hasActual && ledgerRow.size_bytes !== actualSize) {
      sizeMismatchesCount += 1;
      pushIssue(`Size mismatch on ${key}: tracked=${ledgerRow.size_bytes} actual=${actualSize}`);
      if (!dryRun) {
        ledgerRow.size_bytes = actualSize;
        ledgerRow.updated_at = nowIso;
      }
    }

    if (!ledgerRow && invItem && invItem.ownerUserId && backfillFromInventory) {
      let byteSize = hasActual ? actualSize : 0;
      if (!hasActual && verifyStorage) {
        const st = await statStoredObjectBytes(bucket, key).catch(() => ({ exists: false, sizeBytes: 0 }));
        if (!st.exists) {
          missingObjectsCount += 1;
          continue;
        }
        byteSize = st.sizeBytes;
      }
      if (!dryRun) {
        ledger.push({
          id: crypto.randomUUID(),
          owner_user_id: invItem.ownerUserId,
          uploaded_by_user_id: invItem.uploadedByUserId,
          resource_type: invItem.resourceType,
          resource_id: invItem.resourceId,
          media_asset_id: invItem.mediaAssetId,
          bucket,
          object_key: key,
          object_type: invItem.objectType,
          variant_role: invItem.variantRole,
          mime_type: invItem.mimeType,
          size_bytes: byteSize,
          is_original: invItem.isOriginal,
          is_derivative: invItem.isDerivative,
          parent_object_id: null,
          status: 'active',
          deleted_at: null,
          created_at: nowIso,
          updated_at: nowIso,
        });
      }
    }
  }

  if (!dryRun) {
    const totalsByOwner = new Map<
      string,
      {
        used_bytes: number;
        images_bytes: number;
        videos_bytes: number;
        audio_bytes: number;
        documents_bytes: number;
        other_bytes: number;
      }
    >();
    for (const r of ledger) {
      if (r.deleted_at || r.status !== 'active') continue;
      let entry = totalsByOwner.get(r.owner_user_id);
      if (!entry) {
        entry = {
          used_bytes: 0,
          images_bytes: 0,
          videos_bytes: 0,
          audio_bytes: 0,
          documents_bytes: 0,
          other_bytes: 0,
        };
        totalsByOwner.set(r.owner_user_id, entry);
      }
      const b = Math.max(0, Number(r.size_bytes || 0));
      entry.used_bytes += b;
      addTypeBytes(entry, r.object_type, b);
    }

    const allKnownOwners = new Set<string>([
      ...Object.keys(db.userStorageUsage || {}),
      ...totalsByOwner.keys(),
    ]);
    for (const ownerId of allKnownOwners) {
      const usage = getOrInitLocalUsageRow(db, ownerId);
      const totals = totalsByOwner.get(ownerId) || {
        used_bytes: 0,
        images_bytes: 0,
        videos_bytes: 0,
        audio_bytes: 0,
        documents_bytes: 0,
        other_bytes: 0,
      };
      usage.used_bytes = totals.used_bytes;
      usage.images_bytes = totals.images_bytes;
      usage.videos_bytes = totals.videos_bytes;
      usage.audio_bytes = totals.audio_bytes;
      usage.documents_bytes = totals.documents_bytes;
      usage.other_bytes = totals.other_bytes;
      usage.quota_bytes = quotaBytes;
      usage.is_over_quota = totals.used_bytes > quotaBytes;
      usage.last_reconciled_at = nowIso;
      usage.updated_at = nowIso;
      syncLocalEntitlementUsage(db, ownerId, totals.used_bytes, quotaBytes);
      usersUpdated += 1;
    }
    db.mediaStorageObjects = ledger as unknown as Array<Record<string, unknown>>;
  }

  const runId = crypto.randomUUID();
  if (!Array.isArray(db.storageReconciliationRuns)) db.storageReconciliationRuns = [];
  db.storageReconciliationRuns.push({
    id: runId,
    mode,
    dry_run: dryRun,
    triggered_by: options.triggeredBy || null,
    scanned_objects: scannedObjects,
    users_updated: usersUpdated,
    missing_objects_count: missingObjectsCount,
    untracked_objects_count: untrackedObjectsCount,
    size_mismatches_count: sizeMismatchesCount,
    unknown_owner_count: unknownOwnerCount,
    summary: { sampleIssues },
    created_at: nowIso,
  });
  writeLocalDb(db);

  return {
    runId,
    mode,
    dryRun,
    scannedObjects,
    usersUpdated,
    missingObjectsCount,
    untrackedObjectsCount,
    sizeMismatchesCount,
    unknownOwnerCount,
    createdAt: nowIso,
    sampleIssues,
  };
}
