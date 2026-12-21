import dotenv from 'dotenv';

dotenv.config({ path: ['.env.development.local', '.env'] });

import cookieParser from 'cookie-parser';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import QRCode from 'qrcode';
import type {
  AccessMode,
  BrandBannerConfig,
  BrandBannerId,
  BrandLogoConfig,
  BrandLogoId,
  CalendarContentBlock,
  CalendarSettings,
  CalendarThemeConfig,
  ContributionSettings,
  DayStatus,
  ExperienceType,
  GlobalAppearanceConfig,
  GlobalThemeId,
  MediaAttachmentItem,
  MemoryWallLayout,
  PdfBookExportOptions,
  PublicCalendarDay,
  PublicCalendarResponse,
  ResourceType,
  ScrapbookSettings,
  TemplateCategory,
  ThemeId,
  UserProfile,
} from '../src/types/calendar.ts';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  ALLOWED_UPLOAD_MIME_SET,
  getContentTypeFromPath,
} from './images.ts';
import {
  MAX_AUDIO_BYTES,
  MAX_VIDEO_BYTES,
  detectAudioOrVideoSignature,
} from './media.ts';
import { checkPostgresHealthStatus, ensureSupabaseSchemaMigrated } from './migrate.ts';
import { generateAiMemoryAssist, isAiStudioConfigured } from './ai.ts';
import {
  generateMemoryBookPdf,
  type PdfAdventOverviewItem,
  type PdfBabyChapterSection,
  type PdfBookPageEntry,
} from './pdfExport.ts';
import { platformStore } from './platformStore.ts';
import {
  generateStandardQrPng,
  generateWeddingQrCardPdf,
  generateWeddingQrCardPng,
} from './weddingQrCards.ts';
import { weddingGuestSharing } from './weddingGuestSharing.ts';
import { socialSharing, type SocialShareVisibility } from './socialSharing.ts';
import { resolveBaseOriginFromRequest } from './shareMeta.ts';
import {
  renderCategoryPreviewPng,
  resolveShareLocale,
  type SocialPreviewCategory,
} from './socialPreviewEngine.ts';
import { brandIdentityService } from './brandIdentity.ts';
import {
  applyPageOverridesToEntries,
  buildPdfBookStudioPayload,
  normalizeCoverCrop,
  resolveAuthorizedCoverPhotoBuffer,
  sanitizePageOverrides,
  upsertPdfBookDraftRecord,
} from './pdfBookStudio.ts';
import {
  buildFamilyRecap,
  checkAndCreateDueDailyReminder,
  isValidIsoDate,
  maybeNotifyStreakMilestone,
  sanitizeNotificationPreferencesPatch,
  sendFamilyRecapDigest,
  sendTestDailyReminder,
} from './dailyEngagement.ts';
import {
  checkRateLimitShared,
  sha256Hex,
  signToken,
  verifyBackgroundMediaSignature,
  verifyMediaSignature,
  verifyMediaVariantSignature,
  verifyMemoryWallBgMediaSignature,
  verifyMemoryWallEntryMediaSignature,
  verifyMemoryWallVariantSignature,
  verifyToken,
  verifyVolumeObjectSignature,
  type BackgroundMediaVariant,
  type TokenPayload,
} from './security.ts';
import { resolveRobotsPolicy } from './seoPolicy.ts';
import { isSupabaseBackendConfigured, isUuidString, repository, resolveSafeUploadPath } from './store.ts';
import {
  getAdminStorageOverview,
  getUserStorageBreakdown,
  getUserStorageUsage,
  isStorageQuotaExceededError,
  listAdminStorageUsers,
  reconcileStorageUsage,
} from './storageQuota.ts';
import { resolveSafeVolumeStoragePath } from './s3Storage.ts';
import { getTodayInTimezone, isDateUnlocked, isTodayInTimezone } from './timezone.ts';
import { buildDefaultThemeConfig } from '../src/lib/themes.ts';
import { VALID_GLOBAL_THEME_IDS } from '../src/lib/globalThemes.ts';
import { getRailwayPgPool } from './pgBackend.ts';
import dns from 'node:dns/promises';
import {
  cleanEnv,
  isAiStudioOrCloudRunRuntime,
  isInternalRailwayHost,
  isSupabaseApiConfigured,
  markInternalPostgresHostUnreachable,
  resolveActivePostgresConnectionString,
  resolvePostgresConnectionString,
  resolveRuntimeStorageMode,
  resolveSupabaseAnonKey,
  resolveSupabaseUrl,
} from './env.ts';

interface AuthenticatedRequest extends Request {
  authUser?: UserProfile;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isAllowedMime = ALLOWED_UPLOAD_MIME_SET.has(mime);
    const isOctetWithAllowedExt =
      (!mime || mime === 'application/octet-stream') && ALLOWED_UPLOAD_EXTENSIONS.has(ext);
    if (!isAllowedMime && !isOctetWithAllowedExt) {
      cb(
        new Error(
          'Unsupported file format. Supported formats: JPG, PNG, WEBP, HEIC, HEIF, AVIF, GIF, BMP, TIFF.'
        )
      );
      return;
    }
    cb(null, true);
  },
});

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VIDEO_BYTES, // 50 MB max
    files: 1,
  },
});

const guestPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB hard cap per photo
    files: 12,
  },
});

function handleUploadError(uploadErr: unknown, res: Response): void {
  if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'File size exceeds the maximum upload limit.' });
    return;
  }
  const msg = uploadErr instanceof Error ? uploadErr.message : 'Invalid file upload.';
  res.status(400).json({ error: msg });
}

const AUTH_COOKIE_NAME = 'lm_admin_session';
const FAMILY_COOKIE_NAME = 'lm_family_session';

const MAX_PASSWORD_LENGTH = 512;

function safeErrorMessage(err: unknown, fallback = 'Unable to complete request.'): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (
    !raw.trim() ||
    lower.includes('postgresql://') ||
    lower.includes('postgres://') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('getaddrinfo') ||
    lower.includes('enoent:') ||
    lower.includes('eacces:') ||
    lower.includes('eperm:') ||
    lower.includes('unexpected token') ||
    lower.includes('syntaxerror') ||
    lower.includes('relation "') ||
    lower.includes('column "') ||
    lower.includes('syntax error at') ||
    lower.includes('password authentication failed')
  ) {
    return fallback;
  }
  return raw;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  const protoStr = Array.isArray(xfProto) ? xfProto[0] : xfProto;
  if (req.secure || (protoStr && protoStr.split(',')[0].trim().toLowerCase() === 'https')) {
    return true;
  }
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.startsWith('https://')) {
    return true;
  }
  if (cleanEnv(process.env.APP_URL).startsWith('https://')) {
    return true;
  }
  return false;
}

function resolveCookieSameSite(isHttps: boolean): 'none' | 'lax' {
  const configured = cleanEnv(process.env.COOKIE_SAME_SITE).toLowerCase();
  if (configured === 'lax') return 'lax';
  if (configured === 'none' && isHttps) return 'none';
  return isHttps ? 'none' : 'lax';
}

function cookieOptions(req: Request, maxAgeMs: number) {
  const isHttps = isHttpsRequest(req);
  const sameSite = resolveCookieSameSite(isHttps);
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite,
    partitioned: isHttps && sameSite === 'none',
    maxAge: maxAgeMs,
    path: '/',
  };
}

function clearCookieHelper(req: Request, res: Response, name: string): void {
  const isHttps = isHttpsRequest(req);
  const sameSite = resolveCookieSameSite(isHttps);
  res.clearCookie(name, {
    httpOnly: true,
    secure: isHttps,
    sameSite,
    partitioned: isHttps && sameSite === 'none',
    path: '/',
  });
}

function extractAuthTokenCandidates(req: Request): {
  tokens: string[];
  hasAuthCookie: boolean;
} {
  const tokens: string[] = [];
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) tokens.push(bearer);
  }
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  const cookieToken = cookies?.[AUTH_COOKIE_NAME]?.trim() || '';
  if (cookieToken && !tokens.includes(cookieToken)) {
    tokens.push(cookieToken);
  }
  return { tokens, hasAuthCookie: Boolean(cookieToken) };
}

function extractFamilyToken(req: Request): string | null {
  const headerToken = req.headers['x-family-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  if (cookies && cookies[FAMILY_COOKIE_NAME]) {
    return cookies[FAMILY_COOKIE_NAME];
  }
  return null;
}

function getRequestedCalendarId(req: Request): string | undefined {
  const fromQuery = typeof req.query.calendarId === 'string' ? req.query.calendarId.trim() : '';
  if (fromQuery) return fromQuery;
  const fromHeader = req.headers['x-calendar-id'];
  if (typeof fromHeader === 'string' && fromHeader.trim()) return fromHeader.trim();
  const bodyCalId =
    req.body && typeof (req.body as { calendarId?: unknown }).calendarId === 'string'
      ? ((req.body as { calendarId?: string }).calendarId || '').trim()
      : '';
  return bodyCalId || undefined;
}

function getRequestedMemoryWallId(req: Request): string | undefined {
  const fromQuery =
    typeof req.query.memoryWallId === 'string' ? req.query.memoryWallId.trim() : '';
  if (fromQuery) return fromQuery;
  const fromHeader = req.headers['x-memory-wall-id'];
  if (typeof fromHeader === 'string' && fromHeader.trim()) return fromHeader.trim();
  const bodyWallId =
    req.body && typeof (req.body as { memoryWallId?: unknown }).memoryWallId === 'string'
      ? ((req.body as { memoryWallId?: string }).memoryWallId || '').trim()
      : '';
  return bodyWallId || undefined;
}

function getRequestedExperienceId(req: Request): string | undefined {
  const fromQuery =
    typeof req.query.experienceId === 'string' ? req.query.experienceId.trim() : '';
  if (fromQuery) return fromQuery;
  const fromHeader = req.headers['x-experience-id'];
  if (typeof fromHeader === 'string' && fromHeader.trim()) return fromHeader.trim();
  const bodyExpId =
    req.body && typeof (req.body as { experienceId?: unknown }).experienceId === 'string'
      ? ((req.body as { experienceId?: string }).experienceId || '').trim()
      : '';
  return bodyExpId || undefined;
}

async function resolveAuthenticatedUser(req: Request): Promise<UserProfile | null> {
  const { tokens } = extractAuthTokenCandidates(req);
  if (tokens.length === 0) return null;

  let lastDbError: Error | null = null;

  for (const token of tokens) {
    const localPayload = verifyToken(token);
    if (
      localPayload &&
      ['admin', 'parent', 'editor', 'family_member'].includes(localPayload.role)
    ) {
      try {
        const stillValid = await repository.isSessionTokenValid(localPayload.sub, localPayload);
        if (!stillValid) continue;
        const profile = await repository.getUserProfile(localPayload.sub);
        if (profile) return profile;
      } catch (err) {
        lastDbError = err as Error;
      }
      continue;
    }

    if (isSupabaseBackendConfigured()) {
      try {
        const sbUser = await repository.verifySupabaseUserToken(token);
        if (sbUser) return sbUser;
      } catch (err) {
        lastDbError = err as Error;
      }
    }
  }

  if (lastDbError) {
    throw lastDbError;
  }

  return null;
}

async function resolveValidFamilySession(
  req: Request,
  res: Response,
  resourceId: string,
  resourceType: ResourceType = 'calendar'
): Promise<{ valid: boolean; reason?: string; payload?: TokenPayload }> {
  const rawToken = extractFamilyToken(req);
  if (!rawToken) return { valid: false };

  const payload = verifyToken(rawToken);
  if (!payload || (payload.role !== 'family' && payload.role !== 'family_member')) {
    clearCookieHelper(req, res, FAMILY_COOKIE_NAME);
    return { valid: false, reason: 'invalid' };
  }

  // Enforce strict per-resource scope: an invitation or passphrase token only unlocks its own resource
  if (resourceType === 'experience') {
    if (!payload.experienceId || payload.experienceId !== resourceId) {
      return { valid: false, reason: 'invalid_resource' };
    }
  } else if (resourceType === 'memory_wall') {
    if (!payload.memoryWallId || payload.memoryWallId !== resourceId) {
      return { valid: false, reason: 'invalid_resource' };
    }
  } else {
    if ((payload.memoryWallId || payload.experienceId) && !payload.calendarId) {
      return { valid: false, reason: 'invalid_calendar' };
    }
    if (!payload.calendarId || payload.calendarId !== resourceId) {
      return { valid: false, reason: 'invalid_calendar' };
    }
    if (payload.sub === 'family-passphrase') {
      try {
        const calSettings = await repository.getCalendarSettings(resourceId);
        if (calSettings.access_mode !== 'password') {
          clearCookieHelper(req, res, FAMILY_COOKIE_NAME);
          return { valid: false, reason: 'revoked' };
        }
      } catch {
        clearCookieHelper(req, res, FAMILY_COOKIE_NAME);
        return { valid: false, reason: 'invalid_calendar' };
      }
    }
  }

  // Verify live revocation & expiration in DB on every request
  if (payload.invitationId || payload.memberId) {
    const stillActive = await repository.verifyActiveInviteSession(
      resourceId,
      payload.invitationId,
      payload.memberId,
      resourceType
    );
    if (!stillActive) {
      clearCookieHelper(req, res, FAMILY_COOKIE_NAME);
      return { valid: false, reason: 'revoked' };
    }
  }

  return { valid: true, payload };
}

async function requireAuthenticated(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    req.authUser = user;
    next();
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

async function requireStudioRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  let user: UserProfile | null = null;
  try {
    user = await resolveAuthenticatedUser(req);
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
    return;
  }
  if (!user) {
    res.status(401).json({ error: 'Unauthorized. Please sign in.' });
    return;
  }

  try {
    const calendarId = getRequestedCalendarId(req);
    if (calendarId) {
      const canAccess = await repository.canEditCalendarContent(calendarId, user);
      if (!canAccess) {
        res.status(403).json({ error: 'Forbidden: you do not have edit access to this calendar studio.' });
        return;
      }
    }
    req.authUser = user;
    next();
  } catch (err) {
    const msg = (err as Error).message || '';
    if (msg === 'Calendar not found.') {
      res.status(404).json({ error: msg });
      return;
    }
    res.status(500).json({ error: 'Unable to verify calendar workspace access.' });
  }
}

async function requireAdminOnly(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  let user: UserProfile | null = null;
  try {
    user = await resolveAuthenticatedUser(req);
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
    return;
  }
  if (!user) {
    res.status(401).json({ error: 'Unauthorized. Please sign in.' });
    return;
  }

  try {
    const experienceId = getRequestedExperienceId(req);
    if (experienceId && req.path.includes('/invitations')) {
      const isExpOwner = await platformStore.isExperienceOwner(experienceId, user);
      if (!isExpOwner) {
        res.status(403).json({
          error: 'Forbidden: only Experience owners or administrators can manage invitations.',
        });
        return;
      }
      req.authUser = user;
      next();
      return;
    }

    const memoryWallId = getRequestedMemoryWallId(req);
    if (memoryWallId && req.path.includes('/invitations')) {
      const isWallOwner = await repository.isMemoryWallOwner(memoryWallId, user);
      if (!isWallOwner) {
        res.status(403).json({
          error: 'Forbidden: only Memory Wall owners or administrators can manage invitations.',
        });
        return;
      }
      req.authUser = user;
      next();
      return;
    }

    const requestedCalId = getRequestedCalendarId(req);
    const calId = await repository.resolveAccessibleCalendarIdForUser(user, requestedCalId);
    if (!calId) {
      res.status(404).json({ error: 'Calendar not found.' });
      return;
    }

    const isOwner = await repository.isCalendarOwner(calId, user);
    if (!isOwner) {
      res.status(403).json({
        error: 'Forbidden: only calendar owners or administrators can perform this action.',
      });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    const msg = (err as Error).message || '';
    if (msg === 'Calendar not found.' || msg === 'Memory Wall not found.') {
      res.status(404).json({ error: msg });
      return;
    }
    res.status(500).json({ error: 'Unable to verify ownership permissions.' });
  }
}

async function requireContentEditor(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  let user: UserProfile | null = null;
  try {
    user = await resolveAuthenticatedUser(req);
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
    return;
  }
  if (!user) {
    res.status(401).json({ error: 'Unauthorized. Please sign in.' });
    return;
  }

  try {
    const calId = await repository.resolveAccessibleCalendarIdForUser(
      user,
      getRequestedCalendarId(req)
    );
    if (!calId) {
      res.status(404).json({ error: 'Calendar not found.' });
      return;
    }
    const settings = await repository.getCalendarSettings(calId);
    const allowed = await repository.canEditCalendarContent(settings.id, user);
    if (!allowed) {
      res.status(403).json({ error: 'Forbidden: you do not have edit access to this calendar.' });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    const msg = (err as Error).message || '';
    if (msg === 'Calendar not found.') {
      res.status(404).json({ error: msg });
      return;
    }
    res.status(500).json({ error: 'Unable to verify calendar edit access.' });
  }
}

async function requireThemeCustomizer(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  let user: UserProfile | null = null;
  try {
    user = await resolveAuthenticatedUser(req);
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
    return;
  }
  if (!user) {
    res.status(401).json({ error: 'Unauthorized. Please sign in.' });
    return;
  }

  try {
    const calId = await repository.resolveAccessibleCalendarIdForUser(
      user,
      getRequestedCalendarId(req)
    );
    if (!calId) {
      res.status(404).json({ error: 'Calendar not found.' });
      return;
    }
    const settings = await repository.getCalendarSettings(calId);
    const allowed = await repository.canCustomizeCalendar(settings.id, user);
    if (!allowed) {
      res.status(403).json({
        error: 'Forbidden: you do not have permission to customize this calendar theme.',
      });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    const msg = (err as Error).message || '';
    if (msg === 'Calendar not found.') {
      res.status(404).json({ error: msg });
      return;
    }
    res.status(500).json({ error: 'Unable to verify theme customization access.' });
  }
}

async function requirePlatformAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (user.role !== 'admin') {
      res.status(403).json({
        error: 'Forbidden: only authorized platform administrators can manage Global Appearance & Brand Studio.',
      });
      return;
    }
    req.authUser = user;
    next();
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

let migrationOncePromise: Promise<void> | null = null;
function runMigrationOnce(): Promise<void> {
  if (!migrationOncePromise) {
    if (cleanEnv(process.env.AUTO_MIGRATE_ON_BOOT) === 'true') {
      migrationOncePromise = ensureSupabaseSchemaMigrated().catch((err) => {
        console.warn('Opt-in startup schema check failed:', (err as Error).message);
      });
    } else {
      migrationOncePromise = Promise.resolve();
    }
  }
  return migrationOncePromise;
}

export async function createApiApp(): Promise<Express> {
  const rawPgConn = resolvePostgresConnectionString();
  if (rawPgConn) {
    try {
      const host = new URL(rawPgConn).hostname.toLowerCase();
      if (isInternalRailwayHost(host)) {
        if (isAiStudioOrCloudRunRuntime()) {
          markInternalPostgresHostUnreachable(host);
          console.warn(
            `[database] Ignoring unreachable Railway private Postgres host (${host}) in AI Studio/Cloud Run preview; using local preview persistence.`
          );
        } else if (process.env.NODE_ENV !== 'production') {
          try {
            await Promise.race([
              dns.lookup(host),
              new Promise<never>((_resolve, reject) =>
                setTimeout(() => reject(Object.assign(new Error('DNS timeout'), { code: 'ETIMEDOUT' })), 800)
              ),
            ]);
          } catch {
            markInternalPostgresHostUnreachable(host);
            console.warn(
              `[database] Railway internal Postgres host (${host}) is unreachable in local dev; falling back to local persistence.`
            );
          }
        }
      }
    } catch {
      // Ignore URL parse issues here; handled cleanly by env resolvers
    }
  }

  if (process.env.NODE_ENV === 'production') {
    if (!resolveActivePostgresConnectionString() && !isSupabaseApiConfigured()) {
      console.warn(
        '[database] Running in production without DATABASE_URL / PGHOST / SUPABASE_URL configured.'
      );
    }
    if (resolveRuntimeStorageMode() === 'local') {
      console.warn(
        '[storage] Running in production with ephemeral local storage. Configure S3-compatible object storage (S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY) or attach a Railway Persistent Volume (RAILWAY_VOLUME_MOUNT_PATH).'
      );
    }
    if (cleanEnv(process.env.RESEND_API_KEY) && !cleanEnv(process.env.RESEND_FROM_EMAIL)) {
      console.warn(
        '[email] RESEND_API_KEY is configured without RESEND_FROM_EMAIL; password recovery emails may fail domain verification.'
      );
    }
  }
  if (cleanEnv(process.env.AUTO_MIGRATE_ON_BOOT) === 'true') {
    void runMigrationOnce().catch((err) => {
      console.warn('Background schema migration skipped:', (err as Error).message);
    });
  }

  const app = express();
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    const rawHost = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
    res.setHeader('X-Robots-Tag', resolveRobotsPolicy(req.path, rawHost));
    next();
  });

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  // CSRF defense on mutating API routes
  app.use('/api', (req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
      const rawOrigin = req.headers.origin;
      const rawHost = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
      const expectedHost = rawHost.split(',')[0].trim().toLowerCase();
      let originMatchesHost = false;
      if (typeof rawOrigin === 'string' && expectedHost) {
        try {
          originMatchesHost = new URL(rawOrigin).host.toLowerCase() === expectedHost;
        } catch {
          originMatchesHost = false;
        }
      }
      if (!hasCustomHeader && !originMatchesHost) {
        res.status(403).json({ error: 'Forbidden: missing request verification header.' });
        return;
      }
    }
    next();
  });

  // ---------------------------------------------------------------------------
  // Health Check & Runtime Public Supabase Config (Instant response)
  // ---------------------------------------------------------------------------
  app.get('/api/health', async (req, res) => {
    const pgHealth = await checkPostgresHealthStatus();
    const storageMode = resolveRuntimeStorageMode();
    let storageReachable: boolean | null = null;
    if (req.query.probeStorage === 'true' || req.query.deep === '1') {
      if (storageMode === 's3') {
        try {
          const { createRailwayObjectStorageAdapter } = await import('./s3Storage.ts');
          const s3Cfg = (await import('./env.ts')).resolveS3Config();
          if (s3Cfg) {
            const check = await createRailwayObjectStorageAdapter().getBucket(s3Cfg.bucket);
            storageReachable = !check.error && Boolean(check.data);
          } else {
            storageReachable = false;
          }
        } catch {
          storageReachable = false;
        }
      } else {
        storageReachable = true;
      }
    }
    const healthy =
      (!pgHealth.dbConfigured || pgHealth.dbConnected === true) &&
      (storageReachable === null || storageReachable === true);
    const dbBackend = isSupabaseApiConfigured()
      ? 'supabase'
      : pgHealth.dbConfigured
        ? 'railway-postgres'
        : 'local';
    res.status(healthy ? 200 : 503).json({
      ok: healthy,
      storage: storageMode,
      ...(storageReachable !== null ? { storageReachable } : {}),
      dbBackend,
      dbConfigured: pgHealth.dbConfigured,
      dbConnected: pgHealth.dbConnected,
      schemaReady: pgHealth.schemaReady,
      migrationsTracked: pgHealth.migrationsTracked,
      ...(pgHealth.error ? { dbError: 'Database health probe failed' } : {}),
      serverTime: new Date().toISOString(),
    });
  });

  app.get('/api/config/public', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
    const supabaseUrl = resolveSupabaseUrl();
    const supabaseAnonKey = resolveSupabaseAnonKey();
    res.json({ supabaseUrl, supabaseAnonKey });
  });

  // Enforce strict no-cache privacy headers and wait for migration check if still in progress
  app.use('/api', (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    if (req.path !== '/health' && req.path !== '/config/public') {
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Vary', 'Cookie, Authorization');
    }
    runMigrationOnce()
      .then(() => next())
      .catch(() => next());
  });

  app.get('/api/privacy/consent', async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Vary', 'Cookie, Authorization');

    const rawCookieId =
      typeof req.cookies?.storynora_consent_id === 'string' ? req.cookies.storynora_consent_id.trim() : '';
    const consentId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      rawCookieId
    )
      ? rawCookieId
      : '';
    const authUser = await resolveAuthenticatedUser(req).catch(() => null);
    const userUuid = authUser?.id && isUuidString(authUser.id) ? authUser.id : null;

    if (!consentId && !userUuid) {
      res.json({ hasConsentRecord: false, consent: null });
      return;
    }

    const pool = getRailwayPgPool();
    if (!pool) {
      res.json({ hasConsentRecord: false, consent: null });
      return;
    }

    try {
      type ConsentDbRow = {
        consent_id: string;
        user_id: string | null;
        necessary: boolean;
        preferences: boolean;
        analytics: boolean;
        marketing: boolean;
        policy_version: string;
        source: string;
        consent_timestamp: string;
        updated_at: string;
        withdrawn_at: string | null;
      };
      let row: ConsentDbRow | null = null;

      if (consentId) {
        const byCookie = await pool.query<ConsentDbRow>(
          `SELECT consent_id, user_id, necessary, preferences, analytics, marketing, policy_version, source, consent_timestamp, updated_at, withdrawn_at
           FROM public.privacy_consent_preferences
           WHERE consent_id = $1::uuid
           LIMIT 1`,
          [consentId]
        );
        const candidate = byCookie.rows[0] || null;
        if (candidate && (!candidate.user_id || !userUuid || candidate.user_id === userUuid)) {
          row = candidate;
        }
      }

      if (!row && userUuid) {
        const byUser = await pool.query<ConsentDbRow>(
          `SELECT consent_id, user_id, necessary, preferences, analytics, marketing, policy_version, source, consent_timestamp, updated_at, withdrawn_at
           FROM public.privacy_consent_preferences
           WHERE user_id = $1::uuid
           ORDER BY updated_at DESC
           LIMIT 1`,
          [userUuid]
        );
        row = byUser.rows[0] || null;
      }

      if (!row) {
        res.json({ hasConsentRecord: false, consent: null });
        return;
      }

      res.json({
        hasConsentRecord: true,
        consent: {
          consentId: row.consent_id,
          necessary: Boolean(row.necessary),
          preferences: Boolean(row.preferences),
          analytics: Boolean(row.analytics),
          marketing: Boolean(row.marketing),
          policyVersion: row.policy_version,
          source: row.source === 'settings' ? 'settings' : 'banner',
          timestamp: row.consent_timestamp,
          updatedAt: row.updated_at,
          withdrawnAt: row.withdrawn_at,
        },
      });
    } catch {
      res.json({ hasConsentRecord: false, consent: null });
    }
  });

  app.post('/api/privacy/consent', async (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    const consentId = typeof body?.consentId === 'string' ? body.consentId : '';
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(consentId);
    const categories = ['preferences', 'analytics', 'marketing'] as const;
    const validCategories = categories.every((key) => typeof body?.[key] === 'boolean');
    if (
      !isUuid ||
      req.cookies?.storynora_consent_id !== consentId ||
      body?.necessary !== true ||
      !validCategories ||
      body?.policyVersion !== '2026-01' ||
      !['banner', 'settings'].includes(String(body?.source))
    ) {
      res.status(400).json({ error: 'Invalid privacy preference payload.' });
      return;
    }

    const rateLimitKey = sha256Hex(`consent:${getClientIp(req)}`);
    const rateLimit = await checkRateLimitShared(`consent:${rateLimitKey}`, 40, 60 * 60 * 1000, { failClosed: false });
    if (!rateLimit.allowed) {
      res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many privacy preference updates. Try again later.' });
      return;
    }

    const pool = getRailwayPgPool();
    if (!pool) {
      res.status(503).json({ error: 'Privacy preference storage is temporarily unavailable.' });
      return;
    }

    const authUser = await resolveAuthenticatedUser(req).catch(() => null);
    const userUuid = authUser?.id && isUuidString(authUser.id) ? authUser.id : null;

    const { preferences, analytics, marketing } = body as {
      preferences: boolean;
      analytics: boolean;
      marketing: boolean;
    };
    try {
      await pool.query(
        `INSERT INTO public.privacy_consent_preferences
          (consent_id, user_id, necessary, preferences, analytics, marketing, policy_version, source, consent_timestamp, updated_at, withdrawn_at)
         VALUES ($1::uuid, $7::uuid, TRUE, $2, $3, $4, $5, $6, now(), now(), NULL)
         ON CONFLICT (consent_id) DO UPDATE SET
          user_id = COALESCE(EXCLUDED.user_id, public.privacy_consent_preferences.user_id),
          necessary = TRUE,
          preferences = EXCLUDED.preferences,
          analytics = EXCLUDED.analytics,
          marketing = EXCLUDED.marketing,
          policy_version = EXCLUDED.policy_version,
          source = EXCLUDED.source,
          consent_timestamp = now(),
          updated_at = now(),
          withdrawn_at = CASE
            WHEN EXCLUDED.preferences OR EXCLUDED.analytics OR EXCLUDED.marketing THEN NULL
            WHEN public.privacy_consent_preferences.preferences
              OR public.privacy_consent_preferences.analytics
              OR public.privacy_consent_preferences.marketing THEN now()
            ELSE public.privacy_consent_preferences.withdrawn_at
          END`,
        [consentId, preferences, analytics, marketing, body.policyVersion, body.source, userUuid]
      );
      res.status(204).end();
    } catch {
      res.status(503).json({ error: 'Privacy preference storage is temporarily unavailable.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Authentication & Registration Routes
  // ---------------------------------------------------------------------------
  app.get('/api/auth/status', async (req, res) => {
    try {
      const { hasAuthCookie } = extractAuthTokenCandidates(req);
      let authError: string | undefined;
      let user: UserProfile | null = null;

      const state = await repository.getAdminAuthState();

      try {
        user = await resolveAuthenticatedUser(req);
      } catch (err) {
        authError = (err as Error).message || 'Failed to verify session against user profiles.';
      }

      const requestedCalId = getRequestedCalendarId(req);
      let hasFamilyAccess = false;
      if (user) {
        if (user.role === 'admin' || user.role === 'parent') {
          hasFamilyAccess = true;
        } else if (requestedCalId) {
          try {
            hasFamilyAccess =
              (await repository.canEditCalendarContent(requestedCalId, user)) ||
              (await repository.hasActiveMemberAccess(requestedCalId, user.id));
          } catch {
            hasFamilyAccess = false;
          }
        } else {
          const userCals = await repository.listUserCalendars(user);
          hasFamilyAccess = userCals.length > 0;
        }
      }
      let guestViewer: {
        memberId: string;
        calendarId: string;
        memberName: string;
        invitedRole: 'viewer';
      } | null = null;
      const rawFamToken = extractFamilyToken(req);
      const parsedFam = rawFamToken ? verifyToken(rawFamToken) : null;
      const scopedCalId = requestedCalId || parsedFam?.calendarId;
      if (!user && scopedCalId) {
        const fam = await resolveValidFamilySession(req, res, scopedCalId, 'calendar');
        hasFamilyAccess = fam.valid;
        if (
          fam.valid &&
          fam.payload?.role === 'family_member' &&
          fam.payload.memberId &&
          fam.payload.calendarId
        ) {
          const activeMember = await repository.getActiveCalendarInviteMember(
            fam.payload.calendarId,
            fam.payload.memberId
          );
          if (activeMember) {
            guestViewer = {
              memberId: activeMember.id,
              calendarId: fam.payload.calendarId,
              memberName: activeMember.memberName,
              invitedRole: 'viewer',
            };
          }
        }
      } else if (!hasFamilyAccess && scopedCalId) {
        const fam = await resolveValidFamilySession(req, res, scopedCalId);
        hasFamilyAccess = fam.valid;
      }

      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json({
        authenticated: Boolean(user),
        hasAuthCookie,
        hasFamilyAccess,
        guestViewer,
        needsSetup: state.needsSetup,
        supabaseConfigured: state.supabaseConfigured,
        user,
        ...(authError ? { authError } : {}),
      });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to verify authentication status.') });
    }
  });

  app.post('/api/auth/session', async (req, res) => {
    try {
      const { accessToken, rememberMe } = (req.body || {}) as {
        accessToken?: string;
        rememberMe?: boolean;
      };
      const bearerHeader = req.headers.authorization;
      const bearerToken =
        bearerHeader && bearerHeader.startsWith('Bearer ')
          ? bearerHeader.slice(7).trim()
          : '';
      const candidateToken = (accessToken || bearerToken || '').trim();

      if (!candidateToken) {
        res.status(400).json({ error: 'Access token is required to establish session.' });
        return;
      }

      let user: UserProfile | null = null;
      const localPayload = verifyToken(candidateToken);
      if (
        localPayload &&
        ['admin', 'parent', 'editor', 'family_member'].includes(localPayload.role)
      ) {
        const stillValid = await repository.isSessionTokenValid(localPayload.sub, localPayload);
        if (stillValid) {
          user = await repository.getUserProfile(localPayload.sub);
        }
      } else if (isSupabaseBackendConfigured()) {
        user = await repository.verifySupabaseUserToken(candidateToken);
      }

      if (!user) {
        res.status(401).json({ error: 'Session token could not be verified. Please sign in again.' });
        return;
      }

      const minIatMs = await repository.getMinTokenIatMs(user.id);
      const ttlSeconds = rememberMe === false ? 60 * 60 * 24 * 7 : 60 * 60 * 24 * 30;
      const sessionToken = signToken(
        {
          sub: user.id,
          email: user.email,
          fullName: user.full_name,
          role: user.role,
        },
        ttlSeconds,
        minIatMs > 0 ? minIatMs + 1 : undefined
      );
      res.cookie(AUTH_COOKIE_NAME, sessionToken, cookieOptions(req, ttlSeconds * 1000));
      res.json({ token: sessionToken, user });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Session establishment failed.') });
    }
  });

  app.post('/api/auth/setup', async (req, res) => {
    const limit = await checkRateLimitShared(`setup:${getClientIp(req)}`, 10, 15 * 60 * 1000, {
      failClosed: true,
    });
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many setup attempts. Please wait a few minutes.' });
      return;
    }
    try {
      const { email, password, fullName } = req.body as {
        email?: string;
        password?: string;
        fullName?: string;
      };
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (!password || password.length < 8 || password.length > MAX_PASSWORD_LENGTH) {
        res.status(400).json({ error: 'Password must be between 8 and 512 characters long.' });
        return;
      }
      const admin = await repository.claimInitialAdmin(email, password, fullName);
      const token = signToken({
        sub: admin.id,
        email: admin.email,
        fullName: admin.full_name,
        role: 'admin',
      });
      res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(req, 1000 * 60 * 60 * 24 * 7));
      res.status(201).json({ token, user: admin });
    } catch (err) {
      res.status(403).json({ error: safeErrorMessage(err, 'Initial setup failed.') });
    }
  });

  // Public Registration: strictly creates 'family_member' role, never 'admin'
  app.post('/api/auth/signup', async (req, res) => {
    const limit = await checkRateLimitShared(`signup:${getClientIp(req)}`, 15, 15 * 60 * 1000, {
      failClosed: true,
    });
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many sign-up attempts. Please try again later.' });
      return;
    }

    try {
      const { fullName, email, password, acceptedTerms, inviteToken, deferInviteAccept } =
        req.body as {
          fullName?: string;
          email?: string;
          password?: string;
          acceptedTerms?: boolean;
          inviteToken?: string;
          deferInviteAccept?: boolean;
        };

      if (!fullName || fullName.trim().length < 2) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (!password || password.length < 8 || password.length > MAX_PASSWORD_LENGTH) {
        res.status(400).json({ error: 'Password must be between 8 and 512 characters long.' });
        return;
      }
      if (!acceptedTerms) {
        res.status(400).json({ error: 'Please accept the terms and privacy policy to continue.' });
        return;
      }

      const result = await repository.registerFamilyAccount({
        fullName,
        email,
        password,
        inviteToken,
        deferInviteAccept: Boolean(deferInviteAccept),
      });

      if (result.requiresEmailVerification) {
        res.status(201).json({
          user: result.user,
          requiresEmailVerification: true,
          linkedToCalendar: result.linkedToCalendar,
          token: null,
        });
        return;
      }

      const token = signToken({
        sub: result.user.id,
        email: result.user.email,
        fullName: result.user.full_name,
        role: 'family_member',
      });
      res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(req, 1000 * 60 * 60 * 24 * 7));
      res.status(201).json({
        token,
        user: result.user,
        requiresEmailVerification: false,
        linkedToCalendar: result.linkedToCalendar,
      });
    } catch (err) {
      res.status(400).json({ error: safeErrorMessage(err, 'Registration could not be completed.') });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const limit = await checkRateLimitShared(`login:${getClientIp(req)}`, 20, 15 * 60 * 1000, {
      failClosed: true,
    });
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
      return;
    }

    try {
      const { email, password, rememberMe } = req.body as {
        email?: string;
        password?: string;
        rememberMe?: boolean;
      };
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      if (password.length > MAX_PASSWORD_LENGTH) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const user = await repository.verifyUserLogin(email, password);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const minIatMs = await repository.getMinTokenIatMs(user.id);
      const ttlSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7;
      const token = signToken(
        {
          sub: user.id,
          email: user.email,
          fullName: user.full_name,
          role: user.role,
        },
        ttlSeconds,
        minIatMs > 0 ? minIatMs + 1 : undefined
      );
      res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(req, ttlSeconds * 1000));
      res.json({ token, user });
    } catch (err) {
      res.status(401).json({ error: safeErrorMessage(err, 'Authentication failed.') });
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    try {
      const { tokens } = extractAuthTokenCandidates(req);
      for (const token of tokens) {
        await repository.revokeSessionToken(token).catch(() => {});
      }
    } finally {
      clearCookieHelper(req, res, AUTH_COOKIE_NAME);
      res.json({ ok: true });
    }
  });

  app.post('/api/auth/reset-password', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { currentPassword, newPassword } = req.body as {
        currentPassword?: string;
        newPassword?: string;
      };
      if (!currentPassword || !newPassword || newPassword.length < 8 || newPassword.length > MAX_PASSWORD_LENGTH) {
        res.status(400).json({ error: 'Provide current password and a new password (8 to 512 chars).' });
        return;
      }
      const minCutoffMs = await repository.updateUserPassword(
        req.authUser!.id,
        currentPassword,
        newPassword
      );
      const token = signToken(
        {
          sub: req.authUser!.id,
          email: req.authUser!.email,
          fullName: req.authUser!.full_name,
          role: req.authUser!.role,
        },
        60 * 60 * 24 * 7,
        minCutoffMs + 1
      );
      res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(req, 1000 * 60 * 60 * 24 * 7));
      res.json({ ok: true, token });
    } catch (err) {
      res.status(400).json({ error: safeErrorMessage(err, 'Unable to update password.') });
    }
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    const limit = await checkRateLimitShared(`forgot:${getClientIp(req)}`, 8, 15 * 60 * 1000, {
      failClosed: true,
    });
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many recovery attempts. Please wait a few minutes.' });
      return;
    }

    try {
      const { email } = (req.body || {}) as { email?: string };
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const resendKey = cleanEnv(process.env.RESEND_API_KEY);
      if (!isSupabaseApiConfigured() && !resendKey) {
        res.status(503).json({
          error:
            'Password recovery email delivery is not configured on this server. Signed-in users can update their password in Account Settings, or contact an administrator.',
        });
        return;
      }

      const configuredAppUrl = cleanEnv(process.env.APP_URL);
      let appOrigin = '';
      if (configuredAppUrl && (configuredAppUrl.startsWith('https://') || configuredAppUrl.startsWith('http://'))) {
        try {
          appOrigin = new URL(configuredAppUrl).origin;
        } catch {
          appOrigin = '';
        }
      }
      if (!appOrigin) {
        const rawHost = String(req.get('host') || '').split(',')[0].trim();
        const isSafeHostSyntax =
          /^(?:localhost|127\.0\.0\.1|\[::1\]|[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)(?::\d{1,5})?$/i.test(
            rawHost
          );
        const hostOnly = rawHost.replace(/:\d+$/, '').toLowerCase();
        let originMatches = true;
        if (typeof req.headers.origin === 'string' && req.headers.origin.trim()) {
          try {
            originMatches = new URL(req.headers.origin).host.toLowerCase() === rawHost.toLowerCase();
          } catch {
            originMatches = false;
          }
        }
        const isTrustedPreviewOrLocalHost =
          hostOnly === 'localhost' ||
          hostOnly === '127.0.0.1' ||
          hostOnly === '[::1]' ||
          hostOnly.endsWith('.up.railway.app') ||
          hostOnly.endsWith('.run.app') ||
          hostOnly.endsWith('.vercel.app');
        if (
          isSafeHostSyntax &&
          originMatches &&
          (process.env.NODE_ENV !== 'production' || isTrustedPreviewOrLocalHost)
        ) {
          appOrigin = `${req.protocol}://${rawHost}`;
        }
      }
      if (!appOrigin) {
        res.status(503).json({
          error: 'Application URL is not configured safely for password recovery links.',
        });
        return;
      }

      const issued = await repository.createPasswordResetToken(email);
      if (issued.issued && issued.rawToken && resendKey) {
        const resetUrl = `${appOrigin}/reset-password?recoveryToken=${encodeURIComponent(issued.rawToken)}`;
        const fromEmail = cleanEnv(process.env.RESEND_FROM_EMAIL) || 'STORYNORA <noreply@storynora.app>';

        const emailResp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [email.trim().toLowerCase()],
            subject: 'Reset your STORYNORA password',
            html: `<p>Hello${
              issued.fullName
                ? ` ${issued.fullName.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c))}`
                : ''
            },</p><p>Click the link below to reset your password (expires in 30 minutes):</p><p><a href="${resetUrl}">Reset Password</a></p>`,
          }),
        });
        if (!emailResp.ok) {
          console.warn(`[auth] Password reset email dispatch failed with status ${emailResp.status}.`);
          res.status(502).json({
            error: 'Unable to dispatch password recovery email right now. Please try again later.',
          });
          return;
        }
      }

      res.json({
        ok: true,
        message: 'If an account matches this email, recovery instructions have been sent.',
      });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Password recovery service unavailable.') });
    }
  });

  app.post('/api/auth/recover-password', async (req, res) => {
    const limit = await checkRateLimitShared(`recover:${getClientIp(req)}`, 10, 15 * 60 * 1000, {
      failClosed: true,
    });
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many recovery attempts. Please wait a few minutes.' });
      return;
    }

    try {
      const { token, newPassword } = (req.body || {}) as {
        token?: string;
        newPassword?: string;
      };
      if (!token || !newPassword || newPassword.length < 8 || newPassword.length > MAX_PASSWORD_LENGTH) {
        res.status(400).json({ error: 'Valid recovery token and a new password (8 to 512 chars) are required.' });
        return;
      }
      await repository.consumePasswordResetToken(token, newPassword);
      clearCookieHelper(req, res, AUTH_COOKIE_NAME);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: safeErrorMessage(err, 'Invalid or expired password recovery link.') });
    }
  });

  // ---------------------------------------------------------------------------
  // Account Settings Routes (Any authenticated user)
  // ---------------------------------------------------------------------------
  app.get('/api/account', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const requestedCalId = getRequestedCalendarId(req);
      const accessibleCalId = await repository.resolveAccessibleCalendarIdForUser(
        req.authUser!,
        requestedCalId
      );
      let settings: CalendarSettings | null = null;
      let hasMemberAccess = false;
      if (accessibleCalId) {
        settings = await repository.getCalendarSettings(accessibleCalId);
        hasMemberAccess =
          req.authUser!.role === 'admin' ||
          req.authUser!.role === 'parent' ||
          (await repository.canEditCalendarContent(settings.id, req.authUser!)) ||
          (await repository.hasActiveMemberAccess(settings.id, req.authUser!.id));
      }
      res.json({
        user: req.authUser,
        hasCalendarAccess: hasMemberAccess,
        calendarTitle: settings ? settings.calendar_title : 'STORYNORA',
        sessionInfo: {
          cookieProtected: true,
          csrfProtected: true,
          timezone: settings ? settings.timezone : 'UTC',
        },
      });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load account details.') });
    }
  });

  app.patch('/api/account', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { full_name, email } = req.body as { full_name?: string; email?: string };
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const updated = await repository.updateUserProfile(req.authUser!.id, {
        full_name,
        email,
      });
      const minIatMs = await repository.getMinTokenIatMs(updated.id);
      const token = signToken(
        {
          sub: updated.id,
          email: updated.email,
          fullName: updated.full_name,
          role: updated.role,
        },
        60 * 60 * 24 * 7,
        minIatMs > 0 ? minIatMs + 1 : undefined
      );
      res.cookie(AUTH_COOKIE_NAME, token, cookieOptions(req, 1000 * 60 * 60 * 24 * 7));
      res.json({ user: updated, token });
    } catch (err) {
      res.status(400).json({ error: safeErrorMessage(err, 'Unable to update account profile.') });
    }
  });

  // ---------------------------------------------------------------------------
  // Private Family Invitation & Access Gate Routes (Rate-limited)
  // ---------------------------------------------------------------------------
  app.get('/api/invite/:token', async (req, res) => {
    const limit = await checkRateLimitShared(
      `invite-preview:${getClientIp(req)}`,
      30,
      15 * 60 * 1000,
      { failClosed: true }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many invitation checks. Please wait a moment.' });
      return;
    }

    try {
      const preview = await repository.previewInvitation(req.params.token || '');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json(preview);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to preview invitation.') });
    }
  });

  app.post('/api/invite/:token/accept', async (req, res) => {
    const limit = await checkRateLimitShared(
      `invite-accept:${getClientIp(req)}`,
      15,
      15 * 60 * 1000,
      { failClosed: true }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many invitation attempts. Please wait a moment.' });
      return;
    }

    try {
      const rawToken = (req.params.token || '').trim();
      const authUser = await resolveAuthenticatedUser(req);
      if (!authUser) {
        const preview = await repository.previewInvitation(rawToken);
        if (!preview.valid) {
          const status =
            preview.reason === 'revoked'
              ? 403
              : preview.reason === 'expired'
              ? 410
              : preview.reason === 'exhausted'
              ? 409
              : 404;
          const errMsg =
            preview.reason === 'revoked'
              ? 'This invitation link has been revoked.'
              : preview.reason === 'expired'
              ? 'This invitation link has expired.'
              : preview.reason === 'exhausted'
              ? 'This invitation link has reached its maximum number of uses.'
              : 'This invitation link is invalid.';
          res.status(status).json({ error: errMsg });
          return;
        }
        const allowAccountlessAccept =
          preview.resource_type === 'calendar' && preview.invited_role !== 'editor';
        if (!allowAccountlessAccept) {
          res.status(401).json({
            error: 'Please sign in or create a family account to accept this invitation.',
            code: 'AUTH_REQUIRED',
          });
          return;
        }
      }

      const body = (req.body || {}) as { displayName?: unknown };
      const displayName =
        typeof body.displayName === 'string' ? body.displayName : '';

      const accepted = await repository.acceptInvitation(
        rawToken,
        authUser,
        displayName
      );
      const familyToken = signToken(
        {
          sub: accepted.memberId,
          role: 'family_member',
          fullName: accepted.invitedName,
          calendarId: accepted.calendarId ?? undefined,
          memoryWallId: accepted.memoryWallId ?? undefined,
          experienceId: accepted.experienceId ?? undefined,
          invitationId: accepted.invitationId,
          memberId: accepted.memberId,
        },
        60 * 60 * 24 * 14
      );
      res.cookie(FAMILY_COOKIE_NAME, familyToken, cookieOptions(req, 1000 * 60 * 60 * 24 * 14));
      res.json({
        ok: true,
        token: familyToken,
        resourceType: accepted.resourceType,
        calendarId: accepted.calendarId,
        memoryWallId: accepted.memoryWallId,
        experienceId: accepted.experienceId ?? null,
        invitedName: accepted.invitedName,
        invitedRole: accepted.invitedRole,
        guestAccess: !authUser,
      });
    } catch (err) {
      const msg = (err as Error).message || 'Unable to accept invitation.';
      const lower = msg.toLowerCase();
      const status = lower.includes('revoked')
        ? 403
        : lower.includes('expired')
        ? 410
        : lower.includes('maximum number of uses')
        ? 409
        : lower.includes('invalid')
        ? 404
        : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/family/verify-invite', async (req, res) => {
    const limit = await checkRateLimitShared(
      `invite-accept:${getClientIp(req)}`,
      15,
      15 * 60 * 1000,
      { failClosed: true }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many invitation attempts. Please wait a moment.' });
      return;
    }

    try {
      const { inviteToken, displayName } = (req.body || {}) as {
        inviteToken?: string;
        displayName?: unknown;
      };
      if (!inviteToken) {
        res.status(400).json({ error: 'Invitation token is missing.' });
        return;
      }
      const rawToken = inviteToken.trim();
      const authUser = await resolveAuthenticatedUser(req);
      if (!authUser) {
        const preview = await repository.previewInvitation(rawToken);
        if (!preview.valid) {
          const status =
            preview.reason === 'revoked'
              ? 403
              : preview.reason === 'expired'
              ? 410
              : preview.reason === 'exhausted'
              ? 409
              : 404;
          const errMsg =
            preview.reason === 'revoked'
              ? 'This invitation link has been revoked.'
              : preview.reason === 'expired'
              ? 'This invitation link has expired.'
              : preview.reason === 'exhausted'
              ? 'This invitation link has reached its maximum number of uses.'
              : 'This invitation link is invalid.';
          res.status(status).json({ error: errMsg });
          return;
        }
        const allowAccountlessAccept =
          preview.resource_type === 'calendar' && preview.invited_role !== 'editor';
        if (!allowAccountlessAccept) {
          res.status(401).json({
            error: 'Please sign in or create a family account to accept this invitation.',
            code: 'AUTH_REQUIRED',
          });
          return;
        }
      }
      const cleanDisplayName = typeof displayName === 'string' ? displayName : '';
      const accepted = await repository.acceptInvitation(
        rawToken,
        authUser,
        cleanDisplayName
      );
      const familyToken = signToken(
        {
          sub: accepted.memberId,
          role: 'family_member',
          fullName: accepted.invitedName,
          calendarId: accepted.calendarId ?? undefined,
          memoryWallId: accepted.memoryWallId ?? undefined,
          experienceId: accepted.experienceId ?? undefined,
          invitationId: accepted.invitationId,
          memberId: accepted.memberId,
        },
        60 * 60 * 24 * 14
      );
      res.cookie(FAMILY_COOKIE_NAME, familyToken, cookieOptions(req, 1000 * 60 * 60 * 24 * 14));
      res.json({
        token: familyToken,
        resourceType: accepted.resourceType,
        calendarId: accepted.calendarId,
        memoryWallId: accepted.memoryWallId,
        experienceId: accepted.experienceId ?? null,
        invitedName: accepted.invitedName,
        invitedRole: accepted.invitedRole,
        guestAccess: !authUser,
      });
    } catch (err) {
      const msg = (err as Error).message || 'Unable to accept invitation.';
      const lower = msg.toLowerCase();
      const status = lower.includes('revoked')
        ? 403
        : lower.includes('expired')
        ? 410
        : lower.includes('maximum number of uses')
        ? 409
        : lower.includes('invalid')
        ? 404
        : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/family/unlock', async (req, res) => {
    const limit = await checkRateLimitShared(
      `family-unlock:${getClientIp(req)}`,
      20,
      15 * 60 * 1000,
      { failClosed: true }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many passphrase attempts. Please wait a moment.' });
      return;
    }

    try {
      const { password, calendarId } = req.body as { password?: string; calendarId?: string };
      if (!password) {
        res.status(400).json({ error: 'Please enter the family passphrase.' });
        return;
      }
      if (!calendarId || !calendarId.trim()) {
        res.status(400).json({ error: 'Calendar identifier is required to unlock.' });
        return;
      }
      const result = await repository.verifyFamilyPassword(password, calendarId.trim());
      if (!result.valid) {
        res.status(401).json({ error: 'Incorrect family passphrase.' });
        return;
      }
      const familyToken = signToken(
        { sub: 'family-passphrase', role: 'family', calendarId: result.calendarId },
        60 * 60 * 24 * 14
      );
      res.cookie(FAMILY_COOKIE_NAME, familyToken, cookieOptions(req, 1000 * 60 * 60 * 24 * 14));
      res.json({ token: familyToken, calendarId: result.calendarId });
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg === 'Calendar not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to verify family passphrase.') });
    }
  });

  app.post('/api/family/leave', (req, res) => {
    clearCookieHelper(req, res, FAMILY_COOKIE_NAME);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Personal Workspace, Multi-Calendar Lifecycle & Ownership Transfer Routes
  // ---------------------------------------------------------------------------
  app.get('/api/workspace', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const localDate =
        typeof req.query.localDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.localDate.trim())
          ? req.query.localDate.trim()
          : undefined;
      const [overview, exps, events, notes, entitlements, highlights] = await Promise.all([
        repository.getWorkspaceOverview(req.authUser!),
        platformStore.listUserExperiences(req.authUser!),
        platformStore.listFamilyEvents(req.authUser!),
        platformStore.listNotifications(req.authUser!.id),
        platformStore.getEntitlements(req.authUser!.id),
        platformStore.getWorkspaceHighlights(req.authUser!, localDate),
      ]);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json({
        ...overview,
        ownedExperiences: exps.owned,
        sharedExperiences: exps.shared,
        upcomingEvents: events.slice(0, 8),
        unreadNotificationsCount: notes.unreadCount,
        entitlements,
        todaysMemories: highlights.todaysMemories,
        recentMemories: highlights.recentMemories,
        recentlyOpened: platformStore.getRecentlyOpened(req.authUser!.id),
        counts: {
          ...overview.counts,
          ownedExperiences: exps.owned.length,
          sharedExperiences: exps.shared.length,
        },
      });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load workspace.') });
    }
  });

  app.get('/api/calendars', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const calendars = await repository.listUserCalendars(req.authUser!);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json({ calendars });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load calendars.') });
    }
  });

  app.post('/api/calendars', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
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
        theme_id?: ThemeId;
      };
      if (!body.calendar_title || body.calendar_title.trim().length < 2) {
        res.status(400).json({ error: 'Calendar title must be at least 2 characters.' });
        return;
      }
      const result = await repository.createCalendar(
        {
          calendar_title: body.calendar_title.trim(),
          baby_name: body.baby_name?.trim(),
          description: body.description?.trim(),
          calendar_year: body.calendar_year,
          start_date: body.start_date,
          end_date: body.end_date,
          timezone: body.timezone,
          total_days: body.total_days,
          hero_title: body.hero_title?.trim(),
          hero_subtitle: body.hero_subtitle?.trim(),
          theme_id: body.theme_id,
        },
        req.authUser!
      );
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/calendars/:id', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = req.params.id;
      const isOwner = await repository.isCalendarOwner(calId, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the calendar owner can modify lifecycle settings.' });
        return;
      }
      const body = req.body as {
        calendar_title?: string;
        description?: string;
        is_archived?: boolean;
      };
      if (body.calendar_title !== undefined && body.calendar_title.trim().length < 2) {
        res.status(400).json({ error: 'Calendar title must be at least 2 characters.' });
        return;
      }
      const calendar = await repository.updateCalendarLifecycle(calId, body, req.authUser!.id);
      res.json({ calendar });
    } catch (err) {
      const msg = (err as Error).message;
      res.status(msg === 'Calendar not found.' ? 404 : 400).json({ error: msg });
    }
  });

  app.delete('/api/calendars/:id', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = req.params.id;
      const isOwner = await repository.isCalendarOwner(calId, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the calendar owner can delete this calendar.' });
        return;
      }
      await repository.deleteCalendar(calId, req.authUser!.id);
      res.json({ ok: true });
    } catch (err) {
      const msg = (err as Error).message;
      res.status(msg === 'Calendar not found.' ? 404 : 400).json({ error: msg });
    }
  });

  app.post('/api/calendars/:id/transfer-ownership', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = req.params.id;
      const isOwner = await repository.isCalendarOwner(calId, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the calendar owner can transfer ownership.' });
        return;
      }
      const { targetIdentifier } = (req.body || {}) as { targetIdentifier?: string };
      if (!targetIdentifier || !targetIdentifier.trim()) {
        res.status(400).json({ error: 'Recipient email address or user ID is required.' });
        return;
      }
      const calendar = await repository.transferCalendarOwnership(
        calId,
        targetIdentifier,
        req.authUser!
      );
      res.json({ calendar });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // Standalone Multi-Tenant Memory Walls API & Media Routes
  // ---------------------------------------------------------------------------
  app.get('/api/memory-walls', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const result = await repository.listUserMemoryWalls(req.authUser!);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load Memory Walls.') });
    }
  });

  app.post('/api/memory-walls', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        title?: string;
        description?: string;
        theme_id?: ThemeId;
        layout_style?: MemoryWallLayout;
        access_mode?: AccessMode;
      };
      if (!body.title || body.title.trim().length < 2) {
        res.status(400).json({ error: 'Memory Wall title must be at least 2 characters.' });
        return;
      }
      if (body.layout_style && !['grid', 'masonry', 'timeline', 'scrapbook'].includes(body.layout_style)) {
        res.status(400).json({ error: 'Invalid layout style.' });
        return;
      }
      if (body.access_mode && !['public', 'password', 'invite'].includes(body.access_mode)) {
        res.status(400).json({ error: 'Invalid access mode.' });
        return;
      }
      const memoryWall = await repository.createMemoryWall(
        {
          title: body.title.trim(),
          description: body.description?.trim(),
          theme_id: body.theme_id,
          layout_style: body.layout_style,
          access_mode: body.access_mode,
        },
        req.authUser!
      );
      res.status(201).json({ memoryWall });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/memory-walls/:id', async (req, res) => {
    try {
      const wallId = req.params.id;
      const authUser = await resolveAuthenticatedUser(req);
      let hasInviteSession = false;
      if (authUser) {
        hasInviteSession = await repository.hasActiveMemoryWallMemberAccess(wallId, authUser.id);
      }
      if (!hasInviteSession) {
        const famCheck = await resolveValidFamilySession(req, res, wallId, 'memory_wall');
        hasInviteSession = famCheck.valid;
      }
      const detail = await repository.getMemoryWallDetail(wallId, authUser, hasInviteSession);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json(detail);
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg === 'Memory Wall not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load Memory Wall.') });
    }
  });

  app.patch('/api/memory-walls/:id', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const wallId = req.params.id;
      const perms = await repository.getMemoryWallPermissions(wallId, req.authUser!);
      if (!perms.role || perms.role === 'viewer') {
        res.status(403).json({ error: 'Forbidden: you do not have edit access to this Memory Wall.' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const touchesSettings = [
        'title',
        'description',
        'access_mode',
        'public_wall_enabled',
        'is_archived',
        'contribution_settings',
      ].some((k) => body[k] !== undefined);
      if (touchesSettings && perms.role !== 'owner') {
        res.status(403).json({ error: 'Forbidden: only the Memory Wall owner can change settings or archive status.' });
        return;
      }
      const touchesTheme = [
        'theme_id',
        'layout_style',
        'scrapbook_settings',
        'background_type',
        'background_preset_id',
        'background_color',
        'gradient_settings',
        'background_position',
        'background_overlay',
        'background_effects',
        'typography_settings',
        'tile_settings',
        'custom_design_settings',
        'use_same_background_on_mobile',
      ].some((k) => body[k] !== undefined);
      if (touchesTheme && !perms.canCustomizeTheme) {
        res.status(403).json({ error: 'Forbidden: you do not have permission to customize this Memory Wall theme.' });
        return;
      }
      if (typeof body.title === 'string' && body.title.trim().length < 2) {
        res.status(400).json({ error: 'Memory Wall title must be at least 2 characters.' });
        return;
      }

      const memoryWall = await repository.updateMemoryWall(wallId, body, req.authUser!.id);
      res.json({ memoryWall });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg === 'Memory Wall not found.' ? 404 : 400).json({ error: msg });
    }
  });

  app.delete('/api/memory-walls/:id', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const wallId = req.params.id;
      const isOwner = await repository.isMemoryWallOwner(wallId, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the Memory Wall owner can delete this wall.' });
        return;
      }
      await repository.deleteMemoryWall(wallId);
      res.json({ ok: true });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg === 'Memory Wall not found.' ? 404 : 400).json({ error: msg });
    }
  });

  app.post('/api/memory-walls/:id/transfer-ownership', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const wallId = req.params.id;
      const isOwner = await repository.isMemoryWallOwner(wallId, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the Memory Wall owner can transfer ownership.' });
        return;
      }
      const { targetIdentifier } = (req.body || {}) as { targetIdentifier?: string };
      if (!targetIdentifier || !targetIdentifier.trim()) {
        res.status(400).json({ error: 'Recipient email or user ID is required.' });
        return;
      }
      const memoryWall = await repository.transferMemoryWallOwnership(
        wallId,
        targetIdentifier,
        req.authUser!
      );
      res.json({ memoryWall });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/memory-walls/:id/duplicate', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const wallId = req.params.id;
      const perms = await repository.getMemoryWallPermissions(wallId, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: you do not have permission to duplicate this Memory Wall.' });
        return;
      }
      const body = (req.body || {}) as { newTitle?: string; title?: string };
      const memoryWall = await repository.duplicateMemoryWall(
        wallId,
        body.newTitle ?? body.title ?? '',
        req.authUser!
      );
      res.status(201).json({ memoryWall });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg === 'Memory Wall not found.' ? 404 : 400).json({ error: msg });
    }
  });

  app.post('/api/memory-walls/:id/entries', requireAuthenticated, (req: AuthenticatedRequest, res) => {
    upload.single('photo')(req, res, async (uploadErr) => {
      if (uploadErr) {
        handleUploadError(uploadErr, res);
        return;
      }
      try {
        const wallId = req.params.id;
        const access = await platformStore.canAccessResource(req.authUser!, 'memory_wall', wallId);
        if (!access.canContribute) {
          res.status(403).json({ error: 'Forbidden: you do not have permission to add entries to this Memory Wall.' });
          return;
        }
        const body = (req.body || {}) as {
          title?: string;
          caption?: string;
          description?: string;
          entry_date?: string;
          location?: string;
          categories?: string[] | string;
          people_tags?: string[] | string;
          media_items?: MediaAttachmentItem[] | string;
          audio_url?: string | null;
          video_url?: string | null;
        };
        const parseList = (v: unknown): string[] => {
          if (Array.isArray(v)) return v.map(String).filter(Boolean);
          if (typeof v === 'string') {
            try {
              const p = JSON.parse(v);
              if (Array.isArray(p)) return p.map(String).filter(Boolean);
            } catch {
              return v.split(',').map((s) => s.trim()).filter(Boolean);
            }
          }
          return [];
        };
        let parsedMediaItems: MediaAttachmentItem[] = [];
        if (Array.isArray(body.media_items)) parsedMediaItems = body.media_items;
        else if (typeof body.media_items === 'string') {
          try {
            const p = JSON.parse(body.media_items);
            if (Array.isArray(p)) parsedMediaItems = p;
          } catch {
            parsedMediaItems = [];
          }
        }
        const hasPhoto = Boolean(req.file && req.file.buffer);
        const hasMedia = parsedMediaItems.length > 0 || Boolean(body.audio_url || body.video_url);
        const hasText = Boolean(
          body.title?.trim() || body.caption?.trim() || body.description?.trim()
        );
        if (!hasPhoto && !hasText && !hasMedia) {
          res.status(400).json({ error: 'Please provide a photo, media attachment, or write a memory note.' });
          return;
        }
        await platformStore.validateOwnedMediaAttachments(
          'memory_wall',
          wallId,
          undefined,
          parsedMediaItems
        );
        const entry = await repository.createMemoryWallEntry(
          wallId,
          req.file?.buffer || null,
          {
            title: body.title,
            caption: body.caption,
            description: body.description,
            entry_date: body.entry_date || null,
            location: body.location,
            categories: parseList(body.categories),
            people_tags: parseList(body.people_tags),
            media_items: parsedMediaItems,
            audio_url: body.audio_url || null,
            video_url: body.video_url || null,
          },
          req.authUser!
        );
        res.status(201).json({ entry });
      } catch (err) {
        if (isStorageQuotaExceededError(err)) {
          res.status(413).json(err.toPayload());
          return;
        }
        const msg = (err as Error).message || '';
        res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
      }
    });
  });

  app.put('/api/memory-walls/:id/entries/reorder', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const wallId = req.params.id;
      const perms = await repository.getMemoryWallPermissions(wallId, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: you do not have permission to reorder entries on this Memory Wall.' });
        return;
      }
      const body = (req.body || {}) as { orderedEntryIds?: unknown; entryIds?: unknown };
      const rawIds = Array.isArray(body.orderedEntryIds)
        ? body.orderedEntryIds
        : Array.isArray(body.entryIds)
        ? body.entryIds
        : null;
      if (!rawIds || rawIds.length === 0) {
        res.status(400).json({ error: 'orderedEntryIds must be a non-empty array of memory entry IDs.' });
        return;
      }
      const orderedEntryIds = rawIds.map((id) => String(id || '').trim()).filter(Boolean);
      const entries = await repository.reorderMemoryWallEntries(wallId, orderedEntryIds, req.authUser!.id);
      res.json({ entries });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg === 'Memory Wall not found.' ? 404 : 400).json({ error: msg });
    }
  });

  app.patch('/api/memory-walls/:id/entries/:entryId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { id, entryId } = req.params;
      const perms = await repository.getMemoryWallPermissions(id, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: you do not have permission to edit entries on this Memory Wall.' });
        return;
      }
      const body = (req.body || {}) as {
        title?: string;
        caption?: string;
        description?: string;
        entry_date?: string | null;
        location?: string;
        categories?: string[];
        people_tags?: string[];
        media_items?: MediaAttachmentItem[];
      };
      await platformStore.validateOwnedMediaAttachments(
        'memory_wall',
        id,
        undefined,
        body.media_items
      );
      const entry = await repository.updateMemoryWallEntry(id, entryId, body, req.authUser!.id);
      res.json({ entry });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.post('/api/memory-walls/:id/entries/:entryId/approve', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { id, entryId } = req.params;
      const perms = await repository.getMemoryWallPermissions(id, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: only owners or editors can approve submitted memories.' });
        return;
      }
      const { decision } = (req.body || {}) as { decision?: 'approved' | 'rejected' };
      const entry = await repository.approveMemoryWallEntry(
        id,
        entryId,
        decision === 'rejected' ? 'rejected' : 'approved',
        req.authUser!.id
      );
      res.json({ entry });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/memory-walls/:id/entries/:entryId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { id, entryId } = req.params;
      const perms = await repository.getMemoryWallPermissions(id, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: you do not have permission to delete entries from this Memory Wall.' });
        return;
      }
      await repository.deleteMemoryWallEntry(id, entryId, req.authUser!.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/memory-walls/:id/background', requireAuthenticated, (req: AuthenticatedRequest, res) => {
    upload.single('image')(req, res, async (uploadErr) => {
      if (uploadErr) {
        handleUploadError(uploadErr, res);
        return;
      }
      try {
        const wallId = req.params.id;
        const perms = await repository.getMemoryWallPermissions(wallId, req.authUser!);
        if (!perms.canCustomizeTheme) {
          res.status(403).json({ error: 'Forbidden: you do not have permission to customize this Memory Wall background.' });
          return;
        }
        if (!req.file || !req.file.buffer) {
          res.status(400).json({ error: 'No background image file provided' });
          return;
        }
        const deviceRaw =
          typeof req.query.device === 'string'
            ? req.query.device
            : typeof (req.body as { device?: string })?.device === 'string'
              ? (req.body as { device?: string }).device
              : 'desktop';
        const device = deviceRaw === 'mobile' ? 'mobile' : 'desktop';
        const memoryWall = await repository.uploadMemoryWallBackground(
          wallId,
          device,
          req.file.buffer,
          req.authUser!.id
        );
        res.status(201).json({ memoryWall });
      } catch (err) {
        if (isStorageQuotaExceededError(err)) {
          res.status(413).json(err.toPayload());
          return;
        }
        res.status(400).json({ error: (err as Error).message });
      }
    });
  });

  app.delete('/api/memory-walls/:id/background', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const wallId = req.params.id;
      const perms = await repository.getMemoryWallPermissions(wallId, req.authUser!);
      if (!perms.canCustomizeTheme) {
        res.status(403).json({ error: 'Forbidden: you do not have permission to customize this Memory Wall background.' });
        return;
      }
      const device = req.query.device === 'mobile' ? 'mobile' : 'desktop';
      const memoryWall = await repository.deleteMemoryWallBackground(wallId, device);
      res.json({ memoryWall });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/memory-walls/:id/members', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const wallId = req.params.id;
      const isOwner = await repository.isMemoryWallOwner(wallId, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the Memory Wall owner can view collaborators.' });
        return;
      }
      const members = await repository.listMemoryWallMembers(wallId);
      res.json({ members });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load collaborators.') });
    }
  });

  app.patch('/api/memory-walls/:id/members/:memberId/permissions', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { id, memberId } = req.params;
      const isOwner = await repository.isMemoryWallOwner(id, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the Memory Wall owner can change collaborator permissions.' });
        return;
      }
      const body = (req.body || {}) as {
        resource_role?: 'editor' | 'viewer';
        can_upload_photos?: boolean;
        can_customize_theme?: boolean;
      };
      if (body.resource_role !== undefined && !['editor', 'viewer'].includes(body.resource_role)) {
        res.status(400).json({ error: 'Invalid collaborator role' });
        return;
      }
      await repository.updateMemoryWallMemberPermissions(id, memberId, body, req.authUser!.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/memory-walls/:id/members/:memberId/revoke', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { id, memberId } = req.params;
      const isOwner = await repository.isMemoryWallOwner(id, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the Memory Wall owner can revoke access.' });
        return;
      }
      await repository.revokeMemoryWallMemberAccess(id, memberId, req.authUser!.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/memory-walls/:id/members/:memberId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { id, memberId } = req.params;
      const isOwner = await repository.isMemoryWallOwner(id, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the Memory Wall owner can remove collaborators.' });
        return;
      }
      await repository.removeMemoryWallMember(id, memberId, req.authUser!.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/media/memory-wall/:wallId/:entryId/variant/:tier/:format', async (req, res) => {
    try {
      const { wallId, entryId, tier, format } = req.params;
      const exp = String(req.query.exp || '');
      const scope = String(req.query.scope || '');
      const sig = String(req.query.sig || '');
      if (!['avif', 'webp', 'fallback'].includes(format)) {
        res.status(400).send('Invalid media format');
        return;
      }
      if (scope !== 'public' && scope !== 'admin') {
        res.status(403).send('Forbidden');
        return;
      }
      const entry = await repository.getMemoryWallEntryById(wallId, entryId);
      if (!entry) {
        res.status(404).send('Not found');
        return;
      }
      const relPath = repository.getMemoryWallEntryVariantFilePath(
        entry,
        tier,
        format as 'avif' | 'webp' | 'fallback'
      );
      if (!relPath) {
        res.status(404).send('Image variant not found');
        return;
      }
      if (
        !verifyMemoryWallVariantSignature(
          wallId,
          entryId,
          tier,
          format as 'avif' | 'webp' | 'fallback',
          relPath,
          scope,
          exp,
          sig
        )
      ) {
        res.status(403).send('Expired or invalid media signature');
        return;
      }
      const absPath = resolveSafeUploadPath(relPath);
      if (!fs.existsSync(absPath)) {
        res.status(404).send('File missing on disk');
        return;
      }
      res.setHeader('Content-Type', getContentTypeFromPath(relPath));
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.sendFile(absPath);
    } catch {
      res.status(403).send('Forbidden');
    }
  });

  app.get('/api/media/memory-wall/:wallId/:entryId/:variant', async (req, res) => {
    try {
      const { wallId, entryId, variant } = req.params;
      const exp = String(req.query.exp || '');
      const scope = String(req.query.scope || '');
      const sig = String(req.query.sig || '');
      if (variant !== 'full' && variant !== 'thumb' && variant !== 'original') {
        res.status(400).send('Invalid media variant');
        return;
      }
      if (scope !== 'public' && scope !== 'admin') {
        res.status(403).send('Forbidden');
        return;
      }
      const entry = await repository.getMemoryWallEntryById(wallId, entryId);
      if (!entry) {
        res.status(404).send('Not found');
        return;
      }
      const relPath =
        variant === 'thumb'
          ? entry.thumbnail_path
          : variant === 'original'
          ? entry.original_path || entry.storage_path
          : entry.storage_path;
      if (!relPath) {
        res.status(404).send('Image not found');
        return;
      }
      if (!verifyMemoryWallEntryMediaSignature(wallId, entryId, variant, relPath, scope, exp, sig)) {
        res.status(403).send('Expired or invalid media signature');
        return;
      }
      const absPath = resolveSafeUploadPath(relPath);
      if (!fs.existsSync(absPath)) {
        res.status(404).send('File missing on disk');
        return;
      }
      res.setHeader('Content-Type', getContentTypeFromPath(relPath));
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.sendFile(absPath);
    } catch {
      res.status(403).send('Forbidden');
    }
  });

  app.get('/api/media/memory-wall-bg/:wallId/:variant', async (req, res) => {
    try {
      const { wallId, variant } = req.params;
      const exp = String(req.query.exp || '');
      const scope = String(req.query.scope || '');
      const sig = String(req.query.sig || '');
      const validVariants: BackgroundMediaVariant[] = [
        'desktop-webp',
        'desktop-fallback',
        'desktop-mobile',
        'mobile-webp',
        'mobile-fallback',
      ];
      if (!validVariants.includes(variant as BackgroundMediaVariant)) {
        res.status(400).send('Invalid background variant');
        return;
      }
      if (scope !== 'public' && scope !== 'admin') {
        res.status(403).send('Forbidden');
        return;
      }
      const relPath = await repository.getMemoryWallBgFilePath(wallId, variant as BackgroundMediaVariant);
      if (!relPath) {
        res.status(404).send('Background image not found');
        return;
      }
      if (!verifyMemoryWallBgMediaSignature(wallId, variant as BackgroundMediaVariant, relPath, scope, exp, sig)) {
        res.status(403).send('Expired or invalid signature');
        return;
      }
      const absPath = resolveSafeUploadPath(relPath);
      if (!fs.existsSync(absPath)) {
        res.status(404).send('File missing on disk');
        return;
      }
      res.setHeader('Content-Type', relPath.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.sendFile(absPath);
    } catch {
      res.status(403).send('Forbidden');
    }
  });

  app.get('/api/media/volume-object', (req, res) => {
    try {
      const bucket = String(req.query.bucket || '');
      const relPath = String(req.query.path || '');
      const exp = String(req.query.exp || '');
      const sig = String(req.query.sig || '');
      if (!bucket || !relPath || !verifyVolumeObjectSignature(bucket, relPath, exp, sig)) {
        res.status(403).send('Forbidden');
        return;
      }
      const absPath = resolveSafeVolumeStoragePath(bucket, relPath);
      if (!fs.existsSync(absPath)) {
        res.status(404).send('Not found');
        return;
      }
      const stat = fs.statSync(absPath);
      const mimeType = getContentTypeFromPath(relPath);
      const rangeHeader = req.headers.range;
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');

      if (rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader)) {
        const [startStr, endStr] = rangeHeader.replace(/^bytes=/i, '').split('-');
        const start = startStr ? Number(startStr) : 0;
        const end = endStr ? Math.min(Number(endStr), stat.size - 1) : stat.size - 1;
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= stat.size) {
          res.status(416).setHeader('Content-Range', `bytes */${stat.size}`).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
        res.setHeader('Content-Length', String(end - start + 1));
        res.setHeader('Content-Type', mimeType);
        fs.createReadStream(absPath, { start, end }).pipe(res);
        return;
      }

      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Content-Type', mimeType);
      fs.createReadStream(absPath).pipe(res);
    } catch {
      res.status(403).send('Forbidden');
    }
  });

  // ---------------------------------------------------------------------------
  // Private Calendar Data API (Strictly Authorized + Date-Enforced + Per-Calendar Themes)
  // ---------------------------------------------------------------------------
  const buildNeutralLockedCalendarPayload = (
    opts: {
      accessMode?: AccessMode;
      publicEnabled?: boolean;
      accessReason?: string;
      calendarId?: string;
    } = {}
  ): PublicCalendarResponse => {
    const mode: AccessMode = opts.accessMode === 'password' ? 'password' : 'invite';
    return {
      requires_access: true,
      access_mode: mode,
      public_calendar_enabled: opts.publicEnabled ?? true,
      server_today: getTodayInTimezone('UTC'),
      timezone: 'UTC',
      access_reason: opts.accessReason,
      calendar: {
        id: opts.calendarId || '',
        baby_name: '',
        calendar_title: 'STORYNORA',
        calendar_year: new Date().getFullYear(),
        start_date: '',
        end_date: '',
        timezone: 'UTC',
        total_days: 24,
        hero_title: 'Create Your Little Christmas Memories',
        hero_subtitle:
          mode === 'password'
            ? 'Enter the family passphrase to open this private Advent Calendar.'
            : 'Make every December moment special with your own personalized Advent Calendar and Memory Wall.',
        countdown_visible: false,
        music_enabled: true,
        snow_enabled: true,
      },
      theme: buildDefaultThemeConfig('elegant-christmas'),
      days: [],
    };
  };

  const handleCalendarRequest = async (req: Request, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('Vary', 'Cookie, Authorization');
      const requestedCalendarId =
        typeof req.query.calendarId === 'string' ? req.query.calendarId.trim() : '';

      const rawFamToken = extractFamilyToken(req);
      const parsedFam = rawFamToken ? verifyToken(rawFamToken) : null;
      const authUser = await resolveAuthenticatedUser(req);

      let targetCalendarId: string | undefined =
        requestedCalendarId || (parsedFam?.calendarId ? parsedFam.calendarId : undefined);

      // NEVER fall back to the first calendar in the DB for anonymous visitors or users without an explicit/owned calendar
      if (!targetCalendarId) {
        if (authUser) {
          const userList = await repository.listUserCalendars(authUser);
          const ownOrShared = userList.find(
            (c) =>
              !c.is_archived &&
              (c.owner_user_id === authUser.id ||
                c.owner_id === authUser.id ||
                (!c.owner_user_id && !c.owner_id) ||
                authUser.role !== 'admin')
          );
          targetCalendarId = ownOrShared?.id;
        }
      }

      if (!targetCalendarId) {
        const neutralPayload = buildNeutralLockedCalendarPayload({
          accessMode: 'invite',
          publicEnabled: true,
          accessReason: authUser ? 'no_calendar' : 'platform_landing',
        });
        if (req.path === '/api/calendar') {
          res.status(401).json({
            ...neutralPayload,
            error: 'Private calendar access required. Please open your invitation link or sign in.',
          });
          return;
        }
        res.json(neutralPayload);
        return;
      }

      let settings;
      try {
        settings = await repository.getCalendarSettings(targetCalendarId);
      } catch (err) {
        const msg = (err as Error).message || '';
        if (msg === 'Calendar not found.') {
          res.status(404).json({ error: msg });
          return;
        }
        throw err;
      }

      const serverToday = getTodayInTimezone(settings.timezone);
      let hasAccess = false;
      let accessReason: string | undefined;

      if (authUser) {
        const isEditorOrOwner = await repository.canEditCalendarContent(settings.id, authUser);
        if (isEditorOrOwner) {
          hasAccess = true;
        } else {
          hasAccess = await repository.hasActiveMemberAccess(settings.id, authUser.id);
        }
      }

      if (!hasAccess) {
        const famCheck = await resolveValidFamilySession(req, res, settings.id);
        hasAccess = famCheck.valid;
        if (!famCheck.valid && famCheck.reason) {
          accessReason = famCheck.reason;
        }
      }

      const canBypassDisabled =
        authUser !== null && (await repository.canEditCalendarContent(settings.id, authUser));
      const requiresAccess = !settings.public_calendar_enabled
        ? !canBypassDisabled
        : !hasAccess;

      const effectiveAccessMode: AccessMode =
        settings.access_mode === 'password' ? 'password' : 'invite';

      if (requiresAccess) {
        const lockedPayload = buildNeutralLockedCalendarPayload({
          accessMode: effectiveAccessMode,
          publicEnabled: settings.public_calendar_enabled,
          accessReason: accessReason || (authUser ? 'unauthorized' : 'invite_required'),
          calendarId: effectiveAccessMode === 'password' ? settings.id : '',
        });
        if (req.path === '/api/calendar') {
          res.status(401).json({
            ...lockedPayload,
            error: 'Private calendar access required. Please open your invitation link or sign in.',
          });
          return;
        }
        res.json(lockedPayload);
        return;
      }

      const baseCalendar = {
        id: settings.id,
        baby_name: settings.baby_name,
        calendar_title: settings.calendar_title,
        calendar_year: settings.calendar_year,
        start_date: settings.start_date,
        end_date: settings.end_date,
        timezone: settings.timezone,
        total_days: settings.total_days,
        hero_title: settings.hero_title,
        hero_subtitle: settings.hero_subtitle,
        countdown_visible: settings.countdown_visible,
        music_enabled: settings.music_enabled,
        snow_enabled: settings.snow_enabled,
        sound_effects_enabled: settings.sound_effects_enabled ?? true,
        confetti_enabled: settings.confetti_enabled ?? true,
        is_draft: Boolean(settings.is_draft),
        background_audio_url: settings.background_audio_url || null,
      };

      const fullTheme = await repository.getCalendarTheme(settings.id, 'public');

      const allDays = await repository.getPublicDaysWithSignedUrls(settings);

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

      const response: PublicCalendarResponse = {
        requires_access: false,
        access_mode: settings.access_mode,
        public_calendar_enabled: settings.public_calendar_enabled,
        server_today: serverToday,
        timezone: settings.timezone,
        calendar: baseCalendar,
        theme: fullTheme,
        days: sanitizedDays,
      };

      res.json(response);
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg === 'Calendar not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load calendar.') });
    }
  };

  app.get('/api/public/calendar', handleCalendarRequest);
  app.get('/api/calendar', handleCalendarRequest);

  // ---------------------------------------------------------------------------
  // Signed Private Media Delivery Routes (Local Persistent Mode)
  // ---------------------------------------------------------------------------
  app.get('/api/media/:dayId/:variant', async (req, res, next) => {
    try {
      const { dayId, variant } = req.params;
      if (dayId === 'asset' || dayId === 'wedding-guest' || dayId === 'wedding-cover') {
        next();
        return;
      }
      const exp = String(req.query.exp || '');
      const scope = String(req.query.scope || '');
      const sig = String(req.query.sig || '');

      if (variant !== 'full' && variant !== 'thumb' && variant !== 'original') {
        res.status(400).send('Invalid media variant');
        return;
      }
      if (scope !== 'public' && scope !== 'admin') {
        res.status(403).send('Forbidden');
        return;
      }

      const day = await repository.getAdminDayById(dayId);
      if (!day) {
        res.status(404).send('Not found');
        return;
      }

      const relPath =
        variant === 'thumb'
          ? day.thumbnail_path
          : variant === 'original'
          ? day.original_path || day.storage_path
          : day.storage_path;
      if (!relPath) {
        res.status(404).send('Image not found');
        return;
      }

      if (!verifyMediaSignature(day.id, variant, relPath, scope, exp, sig)) {
        res.status(403).send('Expired or invalid media signature');
        return;
      }

      if (scope === 'public') {
        const settings = await repository.getCalendarSettings(day.calendar_id);
        const unlocked = isDateUnlocked(day.scheduled_date, settings.timezone);
        const published = day.status === 'published' || (day.status === 'scheduled' && unlocked);
        if (!unlocked || !published) {
          res.status(403).send('This memory is not yet unlocked.');
          return;
        }
      }

      const absPath = resolveSafeUploadPath(relPath);
      if (!fs.existsSync(absPath)) {
        res.status(404).send('File missing on disk');
        return;
      }

      res.setHeader('Content-Type', getContentTypeFromPath(relPath));
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.sendFile(absPath);
    } catch {
      res.status(403).send('Forbidden');
    }
  });

  app.get('/api/media-variant/:dayId/:tier/:format', async (req, res) => {
    try {
      const { dayId, tier, format } = req.params;
      const exp = String(req.query.exp || '');
      const scope = String(req.query.scope || '');
      const sig = String(req.query.sig || '');

      if (!['avif', 'webp', 'fallback'].includes(format)) {
        res.status(400).send('Invalid media format');
        return;
      }
      if (scope !== 'public' && scope !== 'admin') {
        res.status(403).send('Forbidden');
        return;
      }

      const day = await repository.getAdminDayById(dayId);
      if (!day) {
        res.status(404).send('Not found');
        return;
      }

      const relPath = repository.getDayVariantFilePath(day, tier, format as 'avif' | 'webp' | 'fallback');
      if (!relPath) {
        res.status(404).send('Image variant not found');
        return;
      }

      if (!verifyMediaVariantSignature(day.id, tier, format as 'avif' | 'webp' | 'fallback', relPath, scope, exp, sig)) {
        res.status(403).send('Expired or invalid media signature');
        return;
      }

      if (scope === 'public') {
        const settings = await repository.getCalendarSettings(day.calendar_id);
        const unlocked = isDateUnlocked(day.scheduled_date, settings.timezone);
        const published = day.status === 'published' || (day.status === 'scheduled' && unlocked);
        if (!unlocked || !published) {
          res.status(403).send('This memory is not yet unlocked.');
          return;
        }
      }

      const absPath = resolveSafeUploadPath(relPath);
      if (!fs.existsSync(absPath)) {
        res.status(404).send('File missing on disk');
        return;
      }

      res.setHeader('Content-Type', getContentTypeFromPath(relPath));
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.sendFile(absPath);
    } catch {
      res.status(403).send('Forbidden');
    }
  });

  app.get('/api/bg-media/:calendarId/:variant', async (req, res) => {
    try {
      const { calendarId, variant } = req.params;
      const exp = String(req.query.exp || '');
      const scope = String(req.query.scope || '');
      const sig = String(req.query.sig || '');

      const validVariants: BackgroundMediaVariant[] = [
        'desktop-webp',
        'desktop-fallback',
        'desktop-mobile',
        'mobile-webp',
        'mobile-fallback',
      ];
      if (!validVariants.includes(variant as BackgroundMediaVariant)) {
        res.status(400).send('Invalid background variant');
        return;
      }
      if (scope !== 'public' && scope !== 'admin') {
        res.status(403).send('Forbidden');
        return;
      }

      const relPath = await repository.getBackgroundMediaFilePath(
        calendarId,
        variant as BackgroundMediaVariant
      );
      if (!relPath) {
        res.status(404).send('Background image not found');
        return;
      }

      if (
        !verifyBackgroundMediaSignature(
          calendarId,
          variant as BackgroundMediaVariant,
          relPath,
          scope,
          exp,
          sig
        )
      ) {
        res.status(403).send('Expired or invalid signature');
        return;
      }

      const absPath = resolveSafeUploadPath(relPath);
      if (!fs.existsSync(absPath)) {
        res.status(404).send('File missing on disk');
        return;
      }

      res.setHeader(
        'Content-Type',
        relPath.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
      );
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.sendFile(absPath);
    } catch {
      res.status(403).send('Forbidden');
    }
  });

  // ---------------------------------------------------------------------------
  // Admin Dashboard, Themes & Management API Routes (Strict RBAC + Per-Calendar Auth)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/overview', requireStudioRead, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = await repository.resolveAccessibleCalendarIdForUser(
        req.authUser!,
        getRequestedCalendarId(req)
      );
      if (!calId) {
        res.json({
          noCalendar: true,
          stats: null,
          settings: null,
          days: [],
          recentActivity: [],
          theme: null,
          canCustomizeTheme: false,
          serverToday: getTodayInTimezone('UTC'),
        });
        return;
      }
      const [stats, settings, days, recentActivity, theme] = await Promise.all([
        repository.getDashboardStats(calId),
        repository.getCalendarSettings(calId),
        repository.getAdminDays(calId),
        repository.listRecentActivity(10, calId),
        repository.getCalendarTheme(calId, 'admin'),
      ]);
      const canCustomizeTheme = await repository.canCustomizeCalendar(settings.id, req.authUser!);
      res.json({
        noCalendar: false,
        stats,
        settings,
        days,
        recentActivity,
        theme,
        canCustomizeTheme,
        serverToday: getTodayInTimezone(settings.timezone),
      });
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg === 'Calendar not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load calendar overview.') });
    }
  });

  app.get('/api/admin/days', requireStudioRead, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = await repository.resolveAccessibleCalendarIdForUser(
        req.authUser!,
        getRequestedCalendarId(req)
      );
      if (!calId) {
        res.json({ days: [] });
        return;
      }
      const days = await repository.getAdminDays(calId);
      res.json({ days });
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg === 'Calendar not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load calendar days.') });
    }
  });

  app.put('/api/admin/days/reorder', requireContentEditor, async (req: AuthenticatedRequest, res) => {
    try {
      const { orderedDayNumbers } = (req.body || {}) as { orderedDayNumbers?: number[] };
      if (!Array.isArray(orderedDayNumbers) || orderedDayNumbers.length === 0) {
        res.status(400).json({ error: 'orderedDayNumbers array is required.' });
        return;
      }
      const days = await repository.reorderCalendarDays(
        getRequestedCalendarId(req),
        orderedDayNumbers,
        req.authUser!.id
      );
      res.json({ days });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.put('/api/admin/days/:dayNumber', requireContentEditor, async (req: AuthenticatedRequest, res) => {
    try {
      const dayNumber = Number(req.params.dayNumber);
      if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 31) {
        res.status(400).json({ error: 'Invalid day number' });
        return;
      }
      const body = req.body as {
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
      };
      if (body.status && !['empty', 'draft', 'scheduled', 'published'].includes(body.status)) {
        res.status(400).json({ error: 'Invalid publication status' });
        return;
      }
      if (body.scheduled_date && !/^\d{4}-\d{2}-\d{2}$/.test(body.scheduled_date)) {
        res.status(400).json({ error: 'Invalid scheduled date format (expected YYYY-MM-DD)' });
        return;
      }
      const requestedCalId = getRequestedCalendarId(req);
      const targetCal = await repository.getCalendarSettings(requestedCalId);
      await platformStore.validateOwnedMediaAttachments(
        'calendar',
        targetCal.id,
        undefined,
        body.media_items
      );
      if (Array.isArray(body.content_blocks)) {
        for (const blk of body.content_blocks) {
          if (blk?.media_asset_id) {
            await platformStore.validateOwnedMediaAttachments('calendar', targetCal.id, blk.media_asset_id);
          }
        }
      }
      const updated = await repository.updateDayContent(
        dayNumber,
        body,
        req.authUser!.id,
        targetCal.id
      );
      res.json({ day: updated });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.post('/api/admin/days/:dayNumber/photo', requireContentEditor, (req: AuthenticatedRequest, res) => {
    const dayNumber = Number(req.params.dayNumber);
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 31) {
      res.status(400).json({ error: 'Invalid day number' });
      return;
    }
    upload.single('photo')(req, res, async (uploadErr) => {
      if (uploadErr) {
        handleUploadError(uploadErr, res);
        return;
      }
      try {
        if (!req.file || !req.file.buffer) {
          res.status(400).json({ error: 'No image file provided' });
          return;
        }
        const body = req.body as {
          photo_title?: string;
          message?: string;
          caption?: string;
          status?: DayStatus;
          allowDuplicate?: string;
        };
        const result = await repository.uploadDayPhoto(
          dayNumber,
          req.file.buffer,
          {
            photo_title: body.photo_title,
            message: body.message,
            caption: body.caption,
            status: body.status,
            allowDuplicate: body.allowDuplicate === 'true',
          },
          req.authUser!.id,
          getRequestedCalendarId(req)
        );
        res.status(201).json(result);
      } catch (err) {
        if (isStorageQuotaExceededError(err)) {
          res.status(413).json(err.toPayload());
          return;
        }
        const msg = (err as Error).message;
        if (msg.startsWith('DUPLICATE_PHOTO:')) {
          res.status(409).json({ error: msg.replace('DUPLICATE_PHOTO:', ''), code: 'DUPLICATE_PHOTO' });
          return;
        }
        res.status(400).json({ error: msg });
      }
    });
  });

  app.delete('/api/admin/days/:dayNumber/photo', requireContentEditor, async (req: AuthenticatedRequest, res) => {
    try {
      const dayNumber = Number(req.params.dayNumber);
      if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 31) {
        res.status(400).json({ error: 'Invalid day number' });
        return;
      }
      const day = await repository.deleteDayPhoto(
        dayNumber,
        req.authUser!.id,
        getRequestedCalendarId(req)
      );
      res.json({ day });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/admin/days/:dayNumber', requireContentEditor, async (req: AuthenticatedRequest, res) => {
    try {
      const dayNumber = Number(req.params.dayNumber);
      if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 31) {
        res.status(400).json({ error: 'Invalid day number' });
        return;
      }
      const day = await repository.resetDayContent(
        dayNumber,
        req.authUser!.id,
        getRequestedCalendarId(req)
      );
      res.json({ day });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/admin/settings', requireStudioRead, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = await repository.resolveAccessibleCalendarIdForUser(
        req.authUser!,
        getRequestedCalendarId(req)
      );
      if (!calId) {
        res.status(404).json({ error: 'Calendar not found.' });
        return;
      }
      const settings = await repository.getCalendarSettings(calId);
      res.json({ settings });
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg === 'Calendar not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load calendar settings.') });
    }
  });

  app.put('/api/admin/settings', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = await repository.resolveAccessibleCalendarIdForUser(
        req.authUser!,
        getRequestedCalendarId(req)
      );
      if (!calId) {
        res.status(404).json({ error: 'Calendar not found.' });
        return;
      }
      const body = req.body as {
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
      };
      if (body.access_mode && !['public', 'password', 'invite'].includes(body.access_mode)) {
        res.status(400).json({ error: 'Invalid access mode' });
        return;
      }
      const settings = await repository.updateSettings(
        body,
        req.authUser!.id,
        calId
      );
      res.json({ settings });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/calendars/:id/duplicate', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = req.params.id;
      const canAccess = await repository.canEditCalendarContent(calId, req.authUser!);
      if (!canAccess) {
        res.status(403).json({ error: 'Forbidden: you do not have permission to duplicate this calendar.' });
        return;
      }
      const body = (req.body || {}) as { newTitle?: string; title?: string };
      const duplicated = await repository.duplicateCalendar(
        calId,
        body.newTitle ?? body.title ?? '',
        req.authUser!
      );
      res.status(201).json(duplicated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/calendars/:id/audio', requireContentEditor, (req: AuthenticatedRequest, res) => {
    mediaUpload.single('audio')(req, res, async (uploadErr) => {
      if (uploadErr) {
        handleUploadError(uploadErr, res);
        return;
      }
      try {
        if (!req.file || !req.file.buffer) {
          res.status(400).json({ error: 'No audio file uploaded.' });
          return;
        }
        const detected = detectAudioOrVideoSignature(
          req.file.buffer,
          req.file.mimetype,
          req.file.originalname,
          'audio'
        );
        if (!detected || detected.mediaKind !== 'audio') {
          res.status(400).json({ error: 'Invalid audio format. Supported: MP3, WAV, WebM, OGG, M4A.' });
          return;
        }
        if (req.file.buffer.length > MAX_AUDIO_BYTES) {
          res.status(413).json({ error: 'Audio exceeds 25 MB maximum size.' });
          return;
        }
        const settings = await repository.uploadCalendarBackgroundAudio(
          req.params.id,
          req.file.buffer,
          detected.extension,
          detected.mimeType,
          req.authUser!.id
        );
        res.status(201).json({ settings });
      } catch (err) {
        if (isStorageQuotaExceededError(err)) {
          res.status(413).json(err.toPayload());
          return;
        }
        res.status(400).json({ error: (err as Error).message });
      }
    });
  });

  // ---------------------------------------------------------------------------
  // Theme & Custom Background Builder Routes
  // ---------------------------------------------------------------------------
  app.get('/api/admin/theme', requireStudioRead, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = await repository.resolveAccessibleCalendarIdForUser(
        req.authUser!,
        getRequestedCalendarId(req)
      );
      if (!calId) {
        res.status(404).json({ error: 'Calendar not found.' });
        return;
      }
      const theme = await repository.getCalendarTheme(calId, 'admin');
      const canCustomize = await repository.canCustomizeCalendar(theme.calendar_id, req.authUser!);
      res.json({ theme, canCustomize });
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg === 'Calendar not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load calendar theme.') });
    }
  });

  app.put('/api/admin/theme', requireThemeCustomizer, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = getRequestedCalendarId(req);
      const body = (req.body || {}) as Partial<CalendarThemeConfig>;
      const theme = await repository.updateCalendarTheme(calId, body, req.authUser!.id);
      res.json({ theme });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/theme/reset', requireThemeCustomizer, async (req: AuthenticatedRequest, res) => {
    try {
      const calId = getRequestedCalendarId(req);
      const { theme_id } = (req.body || {}) as { theme_id?: ThemeId };
      const theme = await repository.resetCalendarTheme(calId, theme_id, req.authUser!.id);
      res.json({ theme });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/theme/background', requireThemeCustomizer, (req: AuthenticatedRequest, res) => {
    upload.single('image')(req, res, async (uploadErr) => {
      if (uploadErr) {
        handleUploadError(uploadErr, res);
        return;
      }
      try {
        const deviceRaw =
          typeof req.query.device === 'string'
            ? req.query.device
            : typeof (req.body as { device?: string })?.device === 'string'
              ? (req.body as { device?: string }).device
              : 'desktop';
        const device = deviceRaw === 'mobile' ? 'mobile' : 'desktop';
        if (!req.file || !req.file.buffer) {
          res.status(400).json({ error: 'No background image file provided' });
          return;
        }
        const theme = await repository.uploadCalendarBackground(
          getRequestedCalendarId(req),
          device,
          req.file.buffer,
          req.authUser!.id
        );
        res.status(201).json({ theme });
      } catch (err) {
        if (isStorageQuotaExceededError(err)) {
          res.status(413).json(err.toPayload());
          return;
        }
        res.status(400).json({ error: (err as Error).message });
      }
    });
  });

  app.delete('/api/admin/theme/background', requireThemeCustomizer, async (req: AuthenticatedRequest, res) => {
    try {
      const device = req.query.device === 'mobile' ? 'mobile' : 'desktop';
      const theme = await repository.deleteCalendarBackground(
        getRequestedCalendarId(req),
        device,
        req.authUser!.id
      );
      res.json({ theme });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // Global Appearance & Brand Studio Routes (Platform Admin Only)
  // ---------------------------------------------------------------------------
  app.get('/api/global-appearance', async (_req, res) => {
    try {
      const data = await repository.getGlobalAppearance();
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=30');
      res.removeHeader('Pragma');
      res.setHeader('Vary', 'Accept-Encoding');
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load global appearance settings.') });
    }
  });

  app.get('/api/admin/global-appearance', requirePlatformAdmin, async (_req, res) => {
    try {
      const data = await repository.getAdminGlobalAppearance();
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load admin appearance settings.') });
    }
  });

  app.put('/api/admin/global-appearance', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as Partial<GlobalAppearanceConfig>;
      const updated = await repository.updateGlobalAppearance(body, req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/global-appearance/apply-theme', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { theme_id } = (req.body || {}) as { theme_id?: GlobalThemeId };
      if (!theme_id || !VALID_GLOBAL_THEME_IDS.includes(theme_id)) {
        res.status(400).json({ error: 'Please select one of the valid global themes.' });
        return;
      }
      const updated = await repository.applyGlobalTheme(theme_id, req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/global-appearance/restore-previous', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const updated = await repository.restorePreviousGlobalAppearance(req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/global-appearance/reset', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { scope, theme_id } = (req.body || {}) as {
        scope?: 'theme' | 'all';
        theme_id?: GlobalThemeId;
      };
      const updated = await repository.resetGlobalAppearance(
        scope === 'theme' ? 'theme' : 'all',
        theme_id,
        req.authUser!
      );
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // Brand Identity Studio Routes (Strictly Independent Banners & Logo Collection)
  // ---------------------------------------------------------------------------
  app.get('/api/brand-identity', async (_req, res) => {
    try {
      const data = await brandIdentityService.getPublicBrandIdentity();
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=30');
      res.removeHeader('Pragma');
      res.setHeader('Vary', 'Accept-Encoding');
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load brand identity settings.') });
    }
  });

  app.get('/api/admin/brand/banner', requirePlatformAdmin, async (_req, res) => {
    try {
      const data = await brandIdentityService.getAdminBanner();
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load brand banner settings.') });
    }
  });

  app.put('/api/admin/brand/banner', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as Partial<BrandBannerConfig>;
      const updated = await brandIdentityService.updateBanner(body, req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/brand/banner/publish', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as Partial<BrandBannerConfig>;
      const updated = await brandIdentityService.updateBanner(body, req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/brand/banner/restore-previous', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const updated = await brandIdentityService.restorePreviousBanner(req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/brand/banner/reset', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { banner_id } = (req.body || {}) as { banner_id?: BrandBannerId };
      const updated = await brandIdentityService.resetBanner(banner_id, req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/admin/brand/logo', requirePlatformAdmin, async (_req, res) => {
    try {
      const data = await brandIdentityService.getAdminLogo();
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load brand logo settings.') });
    }
  });

  app.put('/api/admin/brand/logo', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as Partial<BrandLogoConfig>;
      const updated = await brandIdentityService.updateLogo(body, req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/brand/logo/publish', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as Partial<BrandLogoConfig>;
      const updated = await brandIdentityService.updateLogo(body, req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/brand/logo/restore-previous', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const updated = await brandIdentityService.restorePreviousLogo(req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/brand/logo/reset', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { logo_id } = (req.body || {}) as { logo_id?: BrandLogoId };
      const updated = await brandIdentityService.resetLogo(logo_id, req.authUser!);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // Admin Invitations & Family Members Routes (Calendars, Memory Walls & Experiences)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/invitations', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const experienceId = getRequestedExperienceId(req);
      const memoryWallId = experienceId ? undefined : getRequestedMemoryWallId(req);
      const calId =
        experienceId || memoryWallId
          ? undefined
          : (await repository.resolveAccessibleCalendarIdForUser(
              req.authUser!,
              getRequestedCalendarId(req)
            )) || undefined;
      const invitations = await repository.listFamilyInvitations(calId, memoryWallId, experienceId);
      res.json({ invitations });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load invitations.') });
    }
  });

  app.post('/api/admin/invitations', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        invited_name?: string;
        invited_email?: string;
        expires_in_days?: number | null;
        max_uses?: number | null | 'unlimited';
        resource_type?: ResourceType;
        invited_role?: 'viewer' | 'editor';
        memoryWallId?: string;
        experienceId?: string;
      };
      if (
        body.invited_email &&
        body.invited_email.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.invited_email.trim())
      ) {
        res.status(400).json({ error: 'Please provide a valid recipient email address.' });
        return;
      }

      let normalizedMaxUses: number | null | undefined;
      if (body.max_uses === null || body.max_uses === 'unlimited') {
        normalizedMaxUses = null;
      } else if (body.max_uses === undefined) {
        normalizedMaxUses = undefined;
      } else {
        const parsed = Number(body.max_uses);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
          res.status(400).json({
            error: 'Max uses must be a whole number of at least 1, or Unlimited.',
          });
          return;
        }
        normalizedMaxUses = parsed;
      }

      const experienceId = getRequestedExperienceId(req);
      const memoryWallId = experienceId ? undefined : getRequestedMemoryWallId(req);
      const calId =
        experienceId || memoryWallId
          ? undefined
          : (await repository.resolveAccessibleCalendarIdForUser(
              req.authUser!,
              getRequestedCalendarId(req)
            )) || undefined;

      const result = await repository.createFamilyInvitation({
        calendar_id: calId,
        memory_wall_id: memoryWallId,
        experience_id: experienceId,
        resource_type: experienceId
          ? 'experience'
          : memoryWallId
          ? 'memory_wall'
          : body.resource_type || 'calendar',
        invited_role: body.invited_role === 'editor' ? 'editor' : 'viewer',
        invited_name: body.invited_name,
        invited_email: body.invited_email,
        expires_in_days: body.expires_in_days,
        max_uses: normalizedMaxUses,
        created_by: req.authUser!.id,
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/invitations/:id/resend', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const experienceId = getRequestedExperienceId(req);
      const memoryWallId = experienceId ? undefined : getRequestedMemoryWallId(req);
      const calId =
        experienceId || memoryWallId
          ? undefined
          : (await repository.resolveAccessibleCalendarIdForUser(
              req.authUser!,
              getRequestedCalendarId(req)
            )) || undefined;
      const result = await repository.resendFamilyInvitation(
        req.params.id,
        req.authUser!.id,
        calId,
        memoryWallId,
        experienceId
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/invitations/:id/revoke', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const experienceId = getRequestedExperienceId(req);
      const memoryWallId = experienceId ? undefined : getRequestedMemoryWallId(req);
      const calId =
        experienceId || memoryWallId
          ? undefined
          : (await repository.resolveAccessibleCalendarIdForUser(
              req.authUser!,
              getRequestedCalendarId(req)
            )) || undefined;
      await repository.revokeFamilyInvitation(
        req.params.id,
        req.authUser!.id,
        calId,
        memoryWallId,
        experienceId
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/admin/invitations/:id', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const experienceId = getRequestedExperienceId(req);
      const memoryWallId = experienceId ? undefined : getRequestedMemoryWallId(req);
      const calId =
        experienceId || memoryWallId
          ? undefined
          : (await repository.resolveAccessibleCalendarIdForUser(
              req.authUser!,
              getRequestedCalendarId(req)
            )) || undefined;
      await repository.revokeFamilyInvitation(
        req.params.id,
        req.authUser!.id,
        calId,
        memoryWallId,
        experienceId
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Backward-compatible legacy alias routes
  app.get('/api/admin/invites', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const calId =
        (await repository.resolveAccessibleCalendarIdForUser(
          req.authUser!,
          getRequestedCalendarId(req)
        )) || undefined;
      const invites = await repository.listFamilyInvitations(calId);
      res.json({ invites });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load invitations.') });
    }
  });

  app.post('/api/admin/invites', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const { label } = req.body as { label?: string };
      const calId =
        (await repository.resolveAccessibleCalendarIdForUser(
          req.authUser!,
          getRequestedCalendarId(req)
        )) || undefined;
      const result = await repository.createFamilyInvitation({
        calendar_id: calId,
        invited_name: label || 'Family Invitation',
        created_by: req.authUser!.id,
      });
      res.status(201).json({ invite: result.invitation, rawToken: result.rawToken });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/admin/invites/:id', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const calId =
        (await repository.resolveAccessibleCalendarIdForUser(
          req.authUser!,
          getRequestedCalendarId(req)
        )) || undefined;
      await repository.revokeFamilyInvitation(req.params.id, req.authUser!.id, calId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Family Members routes
  app.get('/api/admin/members', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const calId =
        (await repository.resolveAccessibleCalendarIdForUser(
          req.authUser!,
          getRequestedCalendarId(req)
        )) || undefined;
      const members = await repository.listCalendarMembers(calId);
      res.json({ members });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load collaborators.') });
    }
  });

  app.post('/api/admin/members/:id/revoke', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const calId =
        (await repository.resolveAccessibleCalendarIdForUser(
          req.authUser!,
          getRequestedCalendarId(req)
        )) || undefined;
      await repository.revokeMemberAccess(req.params.id, req.authUser!.id, calId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/admin/members/:id/role', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const { role } = req.body as { role?: 'parent' | 'editor' | 'family_member' };
      if (role !== 'parent' && role !== 'editor' && role !== 'family_member') {
        res.status(400).json({ error: 'Role must be parent, editor, or family_member' });
        return;
      }
      const calId =
        (await repository.resolveAccessibleCalendarIdForUser(
          req.authUser!,
          getRequestedCalendarId(req)
        )) || undefined;
      await repository.updateMemberRole(req.params.id, role, req.authUser!.id, calId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/admin/members/:id/permissions', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const { role, resource_role, can_customize_theme, can_edit_content } = req.body as {
        role?: 'parent' | 'editor' | 'family_member';
        resource_role?: 'editor' | 'viewer';
        can_customize_theme?: boolean;
        can_edit_content?: boolean;
      };
      if (role !== undefined && !['parent', 'editor', 'family_member'].includes(role)) {
        res.status(400).json({ error: 'Invalid member role' });
        return;
      }
      if (resource_role !== undefined && !['editor', 'viewer'].includes(resource_role)) {
        res.status(400).json({ error: 'Invalid resource role' });
        return;
      }
      const calId =
        (await repository.resolveAccessibleCalendarIdForUser(
          req.authUser!,
          getRequestedCalendarId(req)
        )) || undefined;
      await repository.updateMemberPermissions(
        req.params.id,
        { role, resource_role, can_customize_theme, can_edit_content },
        req.authUser!.id,
        calId
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/admin/members/:id', requireAdminOnly, async (req: AuthenticatedRequest, res) => {
    try {
      const calId =
        (await repository.resolveAccessibleCalendarIdForUser(
          req.authUser!,
          getRequestedCalendarId(req)
        )) || undefined;
      await repository.removeMember(req.params.id, req.authUser!.id, calId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // Phase 1-6 Platform API Routes (Experiences, Voice/Video, Capsules, AI, PDF, Collaboration)
  // ---------------------------------------------------------------------------
  app.get('/api/experiences', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const result = await platformStore.listUserExperiences(req.authUser!);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load experiences.') });
    }
  });

  app.post('/api/experiences', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        experience_type?: Exclude<ExperienceType, 'calendar' | 'memory_wall'>;
        title?: string;
        subtitle?: string;
        description?: string;
        event_date?: string | null;
        timezone?: string;
        theme_id?: ThemeId;
        template_id?: string | null;
        access_mode?: AccessMode;
        capsule_open_at?: string | null;
        design_config?: Partial<CalendarThemeConfig>;
      };
      const validTypes = new Set([
        'baby_first_year',
        'birthday',
        'anniversary',
        'pregnancy',
        'wedding',
        'school_day',
        'celebration',
        'time_capsule',
        'custom',
      ]);
      if (!body.experience_type || !validTypes.has(body.experience_type)) {
        res.status(400).json({ error: 'Invalid experience type.' });
        return;
      }
      if (!body.title || body.title.trim().length < 2) {
        res.status(400).json({ error: 'Experience title must be at least 2 characters.' });
        return;
      }
      const created = await platformStore.createExperience(
        {
          experience_type: body.experience_type,
          title: body.title,
          subtitle: body.subtitle,
          description: body.description,
          event_date: body.event_date,
          timezone: body.timezone,
          theme_id: body.theme_id,
          template_id: body.template_id,
          access_mode: body.access_mode,
          capsule_open_at: body.capsule_open_at,
          design_config: body.design_config,
        },
        req.authUser!
      );
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/experiences/:id', async (req, res) => {
    try {
      const id = req.params.id;
      const authUser = await resolveAuthenticatedUser(req);
      let hasInviteSession = false;
      if (authUser) {
        hasInviteSession = await platformStore.hasActiveExperienceMemberAccess(id, authUser.id);
      }
      if (!hasInviteSession) {
        const famCheck = await resolveValidFamilySession(req, res, id, 'experience');
        hasInviteSession = famCheck.valid;
      }
      const detail = await platformStore.getExperienceDetail(id, authUser, hasInviteSession);
      res.json(detail);
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg.startsWith('FORBIDDEN:')) {
        res.status(403).json({ error: msg.replace('FORBIDDEN:', '').trim() });
        return;
      }
      if (msg === 'Experience not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load experience.') });
    }
  });

  app.patch('/api/experiences/:id', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const perms = await platformStore.getExperiencePermissions(req.params.id, req.authUser!);
      if (!perms.role || perms.role === 'viewer') {
        res.status(403).json({ error: 'Forbidden: you do not have edit permission for this experience.' });
        return;
      }
      const updated = await platformStore.updateExperience(req.params.id, req.body || {}, req.authUser!);
      res.json(updated);
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg.startsWith('FORBIDDEN:')) {
        res.status(403).json({ error: msg.replace('FORBIDDEN:', '').trim() });
        return;
      }
      res.status(msg === 'Experience not found.' ? 404 : 400).json({ error: msg });
    }
  });

  app.delete('/api/experiences/:id', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const isOwner = await platformStore.isExperienceOwner(req.params.id, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the owner can delete this experience.' });
        return;
      }
      await platformStore.deleteExperience(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/experiences/:id/duplicate', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const perms = await platformStore.getExperiencePermissions(req.params.id, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: you do not have permission to duplicate this experience.' });
        return;
      }
      const body = (req.body || {}) as { newTitle?: string; title?: string };
      const duplicated = await platformStore.duplicateExperience(
        req.params.id,
        body.newTitle ?? body.title ?? '',
        req.authUser!
      );
      res.status(201).json(duplicated);
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg.startsWith('FORBIDDEN:')) {
        res.status(403).json({ error: msg.replace('FORBIDDEN:', '').trim() });
        return;
      }
      res.status(msg === 'Experience not found.' ? 404 : 400).json({ error: msg });
    }
  });

  app.put('/api/experiences/:id/chapters/reorder', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const perms = await platformStore.getExperiencePermissions(req.params.id, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: edit access required.' });
        return;
      }
      const { chapterIds } = (req.body || {}) as { chapterIds?: string[] };
      if (!Array.isArray(chapterIds)) {
        res.status(400).json({ error: 'chapterIds array is required.' });
        return;
      }
      const chapters = await platformStore.reorderExperienceChapters(req.params.id, chapterIds);
      res.json({ chapters });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.patch('/api/experiences/:id/chapters/:chapterId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const perms = await platformStore.getExperiencePermissions(req.params.id, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: edit access required.' });
        return;
      }
      const chapter = await platformStore.updateExperienceChapter(
        req.params.id,
        req.params.chapterId,
        req.body || {}
      );
      res.json({ chapter });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.post('/api/experiences/:id/entries', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const access = await platformStore.canAccessResource(req.authUser!, 'experience', req.params.id);
      if (!access.canContribute) {
        res.status(403).json({ error: 'Forbidden: you cannot add entries to this experience.' });
        return;
      }
      const entry = await platformStore.createExperienceEntry(
        req.params.id,
        req.body || {},
        req.authUser!,
        access.canEditContent
      );
      res.status(201).json({ entry });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.patch('/api/experiences/:id/entries/:entryId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const perms = await platformStore.getExperiencePermissions(req.params.id, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: edit access required.' });
        return;
      }
      const entry = await platformStore.updateExperienceEntry(
        req.params.id,
        req.params.entryId,
        req.body || {},
        req.authUser!.id
      );
      res.json({ entry });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.post('/api/experiences/:id/entries/:entryId/approve', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const perms = await platformStore.getExperiencePermissions(req.params.id, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: only owners/editors can approve entries.' });
        return;
      }
      const { decision } = (req.body || {}) as { decision?: 'approved' | 'rejected' };
      const entry = await platformStore.updateExperienceEntry(
        req.params.id,
        req.params.entryId,
        { approval_status: decision === 'rejected' ? 'rejected' : 'approved' },
        req.authUser!.id
      );
      res.json({ entry });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.delete('/api/experiences/:id/entries/:entryId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const perms = await platformStore.getExperiencePermissions(req.params.id, req.authUser!);
      if (!perms.canEditContent) {
        res.status(403).json({ error: 'Forbidden: edit access required.' });
        return;
      }
      await platformStore.deleteExperienceEntry(req.params.id, req.params.entryId);
      res.json({ ok: true });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.post('/api/experiences/:id/capsule/seal', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const isOwner = await platformStore.isExperienceOwner(req.params.id, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only the capsule owner can seal it.' });
        return;
      }
      const { capsule_open_at } = (req.body || {}) as { capsule_open_at?: string };
      if (!capsule_open_at) {
        res.status(400).json({ error: 'capsule_open_at timestamp is required to seal.' });
        return;
      }
      const detail = await platformStore.sealTimeCapsule(req.params.id, capsule_open_at, req.authUser!);
      res.json(detail);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/experiences/:id/capsule/open', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const access = await platformStore.canAccessResource(req.authUser!, 'experience', req.params.id);
      if (!access.allowed) {
        res.status(403).json({ error: 'Forbidden: you do not have access to this capsule.' });
        return;
      }
      const detail = await platformStore.openTimeCapsule(req.params.id, req.authUser!);
      res.json(detail);
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.includes('remains sealed') ? 403 : 400).json({ error: msg });
    }
  });

  // ---------------------------------------------------------------------------
  // Wedding QR Guest Photo Sharing, Print Card Designer & Guestbook Moderation
  // ---------------------------------------------------------------------------
  app.get('/api/experiences/:id/wedding-share', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const settings = await weddingGuestSharing.getShareSettings(req.params.id, req.authUser!);
      res.json({ settings });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : msg === 'Experience not found.' ? 404 : 400).json({
        error: msg.replace('FORBIDDEN:', '').trim(),
      });
    }
  });

  app.patch('/api/experiences/:id/wedding-share', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const settings = await weddingGuestSharing.updateShareSettings(
        req.params.id,
        req.body || {},
        req.authUser!
      );
      res.json({ settings });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : msg === 'Experience not found.' ? 404 : 400).json({
        error: msg.replace('FORBIDDEN:', '').trim(),
      });
    }
  });

  app.post('/api/experiences/:id/wedding-share/token', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const settings = await weddingGuestSharing.generateOrRotateShareToken(req.params.id, req.authUser!);
      res.json({ settings, rawToken: settings.rawToken });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({
        error: msg.replace('FORBIDDEN:', '').trim(),
      });
    }
  });

  app.delete('/api/experiences/:id/wedding-share/token', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const settings = await weddingGuestSharing.revokeShareToken(req.params.id, req.authUser!);
      res.json({ settings });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({
        error: msg.replace('FORBIDDEN:', '').trim(),
      });
    }
  });

  app.post('/api/experiences/:id/wedding-share/cover', requireAuthenticated, (req: AuthenticatedRequest, res) => {
    upload.single('file')(req, res, async (uploadErr) => {
      if (uploadErr) {
        handleUploadError(uploadErr, res);
        return;
      }
      if (!req.file?.buffer) {
        res.status(400).json({ error: 'Please select a cover image file to upload.' });
        return;
      }
      try {
        const settings = await weddingGuestSharing.uploadShareCoverPhoto(
          req.params.id,
          req.file.buffer,
          req.authUser!
        );
        res.json({ settings });
      } catch (err) {
        if (isStorageQuotaExceededError(err)) {
          res.status(413).json(err.toPayload());
          return;
        }
        const msg = (err as Error).message || '';
        res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({
          error: msg.replace('FORBIDDEN:', '').trim(),
        });
      }
    });
  });

  app.get('/api/experiences/:id/wedding-share/qr-card', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const ctx = await weddingGuestSharing.getActiveShareContextForQrCard(
        req.params.id,
        req.authUser!
      );
      const rawOrigin = typeof req.query.origin === 'string' ? req.query.origin.trim() : '';
      const configuredAppUrl = cleanEnv(process.env.APP_URL);
      let appUrlOrigin = '';
      let appUrlHost = '';
      if (configuredAppUrl && (configuredAppUrl.startsWith('https://') || configuredAppUrl.startsWith('http://'))) {
        try {
          const parsedAppUrl = new URL(configuredAppUrl);
          appUrlOrigin = parsedAppUrl.origin;
          appUrlHost = parsedAppUrl.host.toLowerCase();
        } catch {
          // ignore malformed APP_URL
        }
      }
      let baseOrigin = appUrlOrigin || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
      if (rawOrigin && (rawOrigin.startsWith('https://') || rawOrigin.startsWith('http://'))) {
        try {
          const parsedOrigin = new URL(rawOrigin);
          const reqHost = ((req.headers['x-forwarded-host'] || req.headers.host || '') as string)
            .split(',')[0]
            .trim()
            .toLowerCase();
          const candidateHost = parsedOrigin.host.toLowerCase();
          if ((reqHost && candidateHost === reqHost) || (appUrlHost && candidateHost === appUrlHost)) {
            baseOrigin = parsedOrigin.origin;
          }
        } catch {
          // keep server-resolved origin
        }
      }
      const shareUrl = `${baseOrigin}/wedding-share/${encodeURIComponent(ctx.rawToken)}`;
      const template =
        typeof req.query.template === 'string' &&
        ['minimal-elegant', 'romantic', 'modern-celebration'].includes(req.query.template)
          ? (req.query.template as 'minimal-elegant' | 'romantic' | 'modern-celebration')
          : ctx.settings.qr_template;
      const paperFormat =
        req.query.format === 'table-card'
          ? 'table-card'
          : req.query.format === 'a4'
          ? 'a4'
          : ctx.settings.qr_paper_format;
      const output = typeof req.query.output === 'string' ? req.query.output : 'card-png';

      const safeSlug = (ctx.coupleNames || 'wedding')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'wedding';

      if (output === 'qr-png') {
        const buf = await generateStandardQrPng(shareUrl);
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-qr-code.png"`);
        res.send(buf);
        return;
      }
      if (output === 'card-pdf') {
        const pdfBuf = await generateWeddingQrCardPdf({
          shareUrl,
          template,
          paperFormat,
          coupleNames: ctx.coupleNames,
          weddingDate: ctx.weddingDate,
          welcomeMessage: ctx.welcomeMessage,
        });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-qr-${paperFormat}.pdf"`);
        res.send(pdfBuf);
        return;
      }
      const pngBuf = await generateWeddingQrCardPng({
        shareUrl,
        template,
        paperFormat,
        coupleNames: ctx.coupleNames,
        weddingDate: ctx.weddingDate,
        welcomeMessage: ctx.welcomeMessage,
      });
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-qr-${paperFormat}.png"`);
      res.send(pngBuf);
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({
        error: msg.replace('FORBIDDEN:', '').trim(),
      });
    }
  });

  app.get('/api/experiences/:id/wedding-guest/contributions', async (req, res) => {
    try {
      const authUser = await resolveAuthenticatedUser(req);
      let hasInviteSession = false;
      if (authUser) {
        hasInviteSession = await platformStore.hasActiveExperienceMemberAccess(req.params.id, authUser.id);
      }
      if (!hasInviteSession) {
        const famCheck = await resolveValidFamilySession(req, res, req.params.id, 'experience');
        hasInviteSession = famCheck.valid;
      }
      const status = typeof req.query.status === 'string'
        ? (req.query.status as 'all' | 'approved' | 'pending' | 'rejected' | 'hidden' | 'featured')
        : 'all';
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const sort = req.query.sort === 'oldest' ? 'oldest' : 'newest';
      const data = await weddingGuestSharing.listContributions(req.params.id, authUser, {
        hasInviteSession,
        status,
        search,
        sort,
      });
      res.json(data);
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : msg === 'Experience not found.' ? 404 : 400).json({
        error: msg.replace('FORBIDDEN:', '').trim(),
      });
    }
  });

  app.patch('/api/experiences/:id/wedding-guest/contributions/:contribId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const contribution = await weddingGuestSharing.moderateContribution(
        req.params.id,
        req.params.contribId,
        req.body || {},
        req.authUser!
      );
      res.json({ contribution });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : msg.startsWith('NOT_FOUND:') ? 404 : 400).json({
        error: msg.replace(/^(FORBIDDEN:|NOT_FOUND:)/, '').trim(),
      });
    }
  });

  app.post('/api/experiences/:id/wedding-guest/contributions/bulk-approve', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { contributionIds } = (req.body || {}) as { contributionIds?: string[] };
      const result = await weddingGuestSharing.bulkApproveContributions(
        req.params.id,
        contributionIds,
        req.authUser!
      );
      res.json(result);
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({
        error: msg.replace('FORBIDDEN:', '').trim(),
      });
    }
  });

  app.delete('/api/experiences/:id/wedding-guest/contributions/:contribId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      await weddingGuestSharing.deleteContribution(
        req.params.id,
        req.params.contribId,
        req.authUser!
      );
      res.json({ ok: true });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : msg.startsWith('NOT_FOUND:') ? 404 : 400).json({
        error: msg.replace(/^(FORBIDDEN:|NOT_FOUND:)/, '').trim(),
      });
    }
  });

  app.get('/api/public/wedding-share/:token', async (req, res) => {
    const limit = await checkRateLimitShared(
      `wedding-share-info:${getClientIp(req)}`,
      90,
      15 * 60 * 1000,
      { failClosed: true }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }
    try {
      const info = await weddingGuestSharing.getPublicShareInfo(req.params.token || '');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('Vary', 'Cookie, Authorization');
      if (info.status === 'not_found') {
        res.status(404).json({ info });
        return;
      }
      if (info.status === 'revoked' || info.status === 'disabled' || info.status === 'expired') {
        res.status(403).json({ info });
        return;
      }
      res.json({ info });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load guest sharing details.') });
    }
  });

  app.post('/api/public/wedding-share/:token/contributions', async (req, res) => {
    const ip = getClientIp(req);
    try {
      const ipLimit = await checkRateLimitShared(
        `wedding-share-upload-ip:${ip}`,
        18,
        15 * 60 * 1000,
        { failClosed: true }
      );
      if (!ipLimit.allowed) {
        res.setHeader('Retry-After', String(ipLimit.retryAfterSeconds));
        res.status(429).json({ error: 'Upload rate limit reached. Please wait a few minutes and try again.' });
        return;
      }
      const tokenKey = sha256Hex(req.params.token || '').slice(0, 16);
      const tokenLimit = await checkRateLimitShared(
        `wedding-share-upload-tok:${tokenKey}:${ip}`,
        15,
        15 * 60 * 1000,
        { failClosed: true }
      );
      if (!tokenLimit.allowed) {
        res.setHeader('Retry-After', String(tokenLimit.retryAfterSeconds));
        res.status(429).json({ error: 'Too many submissions in a short time. Please wait a moment.' });
        return;
      }
    } catch {
      res.setHeader('Retry-After', '30');
      res.status(429).json({ error: 'Rate limit verification unavailable. Please wait a moment.' });
      return;
    }

    guestPhotoUpload.array('photos', 12)(req, res, async (uploadErr) => {
      if (uploadErr) {
        if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_UNEXPECTED_FILE') {
          res.status(400).json({ error: 'You can upload up to 12 photographs per submission.' });
          return;
        }
        handleUploadError(uploadErr, res);
        return;
      }
      try {
        const body = (req.body || {}) as {
          guestName?: string;
          isAnonymous?: string | boolean;
          message?: string;
          captions?: string | string[];
          consentAccepted?: string | boolean;
        };
        let parsedCaptions: string[] = [];
        if (Array.isArray(body.captions)) {
          parsedCaptions = body.captions.map((c) => String(c || ''));
        } else if (typeof body.captions === 'string' && body.captions.trim()) {
          try {
            const j = JSON.parse(body.captions);
            parsedCaptions = Array.isArray(j) ? j.map((x) => String(x || '')) : [body.captions];
          } catch {
            parsedCaptions = [body.captions];
          }
        }
        const files = Array.isArray(req.files)
          ? (req.files as Express.Multer.File[]).map((f) => ({
              buffer: f.buffer,
              originalname: f.originalname || 'guest-photo.jpg',
              mimetype: f.mimetype || 'application/octet-stream',
              size: f.size,
            }))
          : [];
        const result = await weddingGuestSharing.submitPublicGuestContribution(
          req.params.token || '',
          ip,
          {
            guestName: typeof body.guestName === 'string' ? body.guestName : '',
            isAnonymous: body.isAnonymous === true || body.isAnonymous === 'true',
            message: typeof body.message === 'string' ? body.message : '',
            captions: parsedCaptions,
            consentAccepted:
              body.consentAccepted === true ||
              body.consentAccepted === 'true' ||
              body.consentAccepted === '1',
          },
          files
        );
        res.status(201).json(result);
      } catch (err) {
        if (isStorageQuotaExceededError(err)) {
          res.status(413).json(err.toPayload('This wedding gallery has reached its storage limit.'));
          return;
        }
        const msg = (err as Error).message || '';
        const status = msg.startsWith('FORBIDDEN:')
          ? 403
          : msg.startsWith('NOT_FOUND:')
          ? 404
          : 400;
        res.status(status).json({ error: msg.replace(/^(FORBIDDEN:|NOT_FOUND:)/, '').trim() });
      }
    });
  });

  app.get('/api/media/wedding-guest/:photoId', async (req, res) => {
    try {
      const scope = typeof req.query.scope === 'string' ? req.query.scope : 'public';
      const tier = typeof req.query.tier === 'string' ? req.query.tier : 'original';
      const format = typeof req.query.format === 'string' ? req.query.format : 'original';
      const exp = typeof req.query.exp === 'string' ? req.query.exp : '';
      const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

      const resolved = await weddingGuestSharing.resolveGuestPhotoFile(
        req.params.photoId,
        scope,
        tier,
        format,
        exp,
        sig
      );
      if (resolved.signedRedirectUrl) {
        res.redirect(302, resolved.signedRedirectUrl);
        return;
      }
      if (!resolved.absPath || !fs.existsSync(resolved.absPath)) {
        res.status(404).json({ error: 'Photograph not found.' });
        return;
      }
      res.setHeader('Content-Type', resolved.mimeType);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('Vary', 'Cookie, Authorization');
      res.sendFile(resolved.absPath);
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 404).json({
        error: msg.replace(/^(FORBIDDEN:|NOT_FOUND:)/, '').trim(),
      });
    }
  });

  app.get('/api/media/wedding-cover/:experienceId', async (req, res) => {
    try {
      const scope = typeof req.query.scope === 'string' ? req.query.scope : 'public';
      const exp = typeof req.query.exp === 'string' ? req.query.exp : '';
      const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

      const resolved = await weddingGuestSharing.resolveCoverPhotoFile(
        req.params.experienceId,
        scope,
        exp,
        sig
      );
      if (resolved.signedRedirectUrl) {
        res.redirect(302, resolved.signedRedirectUrl);
        return;
      }
      if (!resolved.absPath || !fs.existsSync(resolved.absPath)) {
        res.status(404).json({ error: 'Cover photograph not found.' });
        return;
      }
      res.setHeader('Content-Type', resolved.mimeType);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('Vary', 'Cookie, Authorization');
      res.sendFile(resolved.absPath);
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 404).json({
        error: msg.replace(/^(FORBIDDEN:|NOT_FOUND:)/, '').trim(),
      });
    }
  });

  app.get('/api/experiences/:id/members', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const isOwner = await platformStore.isExperienceOwner(req.params.id, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only owner can view collaborators.' });
        return;
      }
      const members = await platformStore.listExperienceMembers(req.params.id);
      res.json({ members });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load collaborators.') });
    }
  });

  app.patch('/api/experiences/:id/members/:memberId/permissions', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const isOwner = await platformStore.isExperienceOwner(req.params.id, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only owner can update permissions.' });
        return;
      }
      await platformStore.updateExperienceMemberPermissions(req.params.id, req.params.memberId, req.body || {});
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/experiences/:id/members/:memberId/revoke', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const isOwner = await platformStore.isExperienceOwner(req.params.id, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only owner can revoke access.' });
        return;
      }
      await platformStore.revokeExperienceMember(req.params.id, req.params.memberId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/experiences/:id/members/:memberId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const isOwner = await platformStore.isExperienceOwner(req.params.id, req.authUser!);
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: only owner can remove members.' });
        return;
      }
      await platformStore.removeExperienceMember(req.params.id, req.params.memberId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // Private Media Assets Upload, Direct Presign & Range Streaming
  // ---------------------------------------------------------------------------
  app.post('/api/media/upload', requireAuthenticated, (req: AuthenticatedRequest, res) => {
    mediaUpload.single('file')(req, res, async (uploadErr) => {
      if (uploadErr) {
        handleUploadError(uploadErr, res);
        return;
      }
      try {
        if (!req.file || !req.file.buffer) {
          res.status(400).json({ error: 'No media file provided.' });
          return;
        }
        const body = (req.body || {}) as {
          resourceType?: ResourceType;
          resourceId?: string;
          expectedKind?: 'image' | 'audio' | 'video';
          title?: string;
          description?: string;
          durationSeconds?: string;
        };
        if (!body.resourceType || !body.resourceId) {
          res.status(400).json({ error: 'resourceType and resourceId are required.' });
          return;
        }
        const access = await platformStore.canAccessResource(
          req.authUser!,
          body.resourceType,
          body.resourceId
        );
        if (!access.canContribute) {
          res.status(403).json({ error: 'Forbidden: you cannot upload media to this resource.' });
          return;
        }
        const asset = await platformStore.createLocalOrSupabaseMediaAsset(
          {
            buffer: req.file.buffer,
            mimeType: req.file.mimetype,
            originalName: req.file.originalname,
            resourceType: body.resourceType,
            resourceId: body.resourceId,
            expectedKind: body.expectedKind,
            title: body.title,
            description: body.description,
            durationSeconds: body.durationSeconds ? Number(body.durationSeconds) : null,
          },
          req.authUser!
        );
        res.status(201).json({ asset });
      } catch (err) {
        if (isStorageQuotaExceededError(err)) {
          res.status(413).json(err.toPayload());
          return;
        }
        res.status(400).json({ error: (err as Error).message });
      }
    });
  });

  app.post('/api/media/presign-upload', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        resourceType?: ResourceType;
        resourceId?: string;
        mediaKind?: 'audio' | 'video';
        extension?: string;
        sizeBytes?: number;
      };
      if (!body.resourceType || !body.resourceId || !body.mediaKind) {
        res.status(400).json({ error: 'resourceType, resourceId, and mediaKind are required.' });
        return;
      }
      const access = await platformStore.canAccessResource(
        req.authUser!,
        body.resourceType,
        body.resourceId
      );
      if (!access.canContribute) {
        res.status(403).json({ error: 'Forbidden: you cannot upload media to this resource.' });
        return;
      }
      const presigned = await platformStore.presignDirectMediaUpload(
        {
          resourceType: body.resourceType,
          resourceId: body.resourceId,
          mediaKind: body.mediaKind,
          extension: body.extension || 'mp4',
          sizeBytes: Number(body.sizeBytes || 0),
        },
        req.authUser!
      );
      res.json(presigned);
    } catch (err) {
      if (isStorageQuotaExceededError(err)) {
        res.status(413).json(err.toPayload());
        return;
      }
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/media/complete-upload', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        storagePath?: string;
        resourceType?: ResourceType;
        resourceId?: string;
        mediaKind?: 'audio' | 'video';
        mimeType?: string;
        originalName?: string;
        sizeBytes?: number;
        reservationId?: string;
        durationSeconds?: number | null;
        title?: string;
        description?: string;
      };
      if (!body.storagePath || !body.resourceType || !body.resourceId || !body.mediaKind) {
        res.status(400).json({ error: 'Missing uploaded asset metadata.' });
        return;
      }
      const access = await platformStore.canAccessResource(
        req.authUser!,
        body.resourceType,
        body.resourceId
      );
      if (!access.canContribute) {
        res.status(403).json({ error: 'Forbidden: upload access denied.' });
        return;
      }
      const asset = await platformStore.completeDirectMediaUpload(
        {
          storagePath: body.storagePath,
          resourceType: body.resourceType,
          resourceId: body.resourceId,
          mediaKind: body.mediaKind,
          mimeType: body.mimeType || 'application/octet-stream',
          originalName: body.originalName || 'upload',
          sizeBytes: Number(body.sizeBytes || 0),
          reservationId: body.reservationId,
          durationSeconds: body.durationSeconds ?? null,
          title: body.title,
          description: body.description,
        },
        req.authUser!
      );
      res.status(201).json({ asset });
    } catch (err) {
      if (isStorageQuotaExceededError(err)) {
        res.status(413).json(err.toPayload());
        return;
      }
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.get('/api/media/asset/:assetId', async (req, res) => {
    try {
      const exp = String(req.query.exp || '');
      const scope = String(req.query.scope || '');
      const sig = String(req.query.sig || '');
      const variant = typeof req.query.variant === 'string' && req.query.variant ? req.query.variant : 'primary';
      const resolved = await platformStore.resolveAuthorizedMediaAssetFile(
        req.params.assetId,
        exp,
        scope,
        sig,
        variant
      );
      if (resolved.signedRedirectUrl) {
        res.redirect(302, resolved.signedRedirectUrl);
        return;
      }
      if (!resolved.absPath || !fs.existsSync(resolved.absPath)) {
        res.status(404).send('Media file not found');
        return;
      }

      const stat = fs.statSync(resolved.absPath);
      const total = stat.size;
      const range = req.headers.range;
      res.setHeader('Content-Type', resolved.mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');

      if (range && /^bytes=\d*-\d*$/i.test(range)) {
        const [startStr, endStr] = range.replace(/^bytes=/i, '').split('-');
        const start = startStr ? Number(startStr) : 0;
        const end = endStr ? Math.min(Number(endStr), total - 1) : total - 1;
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= total) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(resolved.absPath, { start, end }).pipe(res);
        return;
      }

      res.setHeader('Content-Length', String(total));
      fs.createReadStream(resolved.absPath).pipe(res);
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('NOT_FOUND:') ? 404 : 403).send(msg.startsWith('NOT_FOUND:') ? 'Media not found' : 'Forbidden');
    }
  });

  app.get('/api/media/assets', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const resourceType = String(req.query.resourceType || '') as ResourceType;
      const resourceId = String(req.query.resourceId || '');
      if (!['calendar', 'memory_wall', 'experience'].includes(resourceType) || !resourceId) {
        res.status(400).json({ error: 'resourceType and resourceId are required.' });
        return;
      }
      const assets = await platformStore.listResourceMediaAssets(resourceType, resourceId, req.authUser!);
      res.json({ assets });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.patch('/api/media/asset/:assetId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as { title?: string; description?: string };
      const asset = await platformStore.updateMediaAssetMetadata(
        req.params.assetId,
        { title: body.title, description: body.description },
        req.authUser!
      );
      res.json({ asset });
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: msg.replace('NOT_FOUND:', '').trim() });
        return;
      }
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  app.delete('/api/media/asset/:assetId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      await platformStore.deleteMediaAsset(req.params.assetId, req.authUser!);
      res.json({ ok: true });
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: msg.replace('NOT_FOUND:', '').trim() });
        return;
      }
      res.status(msg.startsWith('FORBIDDEN:') ? 403 : 400).json({ error: msg.replace('FORBIDDEN:', '').trim() });
    }
  });

  // ---------------------------------------------------------------------------
  // Templates, Favorites, Permission-Gated Search & Recently Opened
  // ---------------------------------------------------------------------------
  app.get('/api/templates', async (req, res) => {
    try {
      const authUser = await resolveAuthenticatedUser(req);
      const templates = await platformStore.listTemplates(authUser?.id);
      if (!authUser) {
        res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=60');
        res.removeHeader('Pragma');
        res.setHeader('Vary', 'Cookie, Authorization, Accept-Encoding');
      } else {
        res.setHeader('Cache-Control', 'private, no-store, max-age=0');
        res.setHeader('Vary', 'Cookie, Authorization');
      }
      res.json({ templates });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load templates.') });
    }
  });

  app.post('/api/templates', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        name?: string;
        category?: TemplateCategory;
        description?: string;
        theme_id?: ThemeId;
        supported_types?: ExperienceType[];
        design_config?: Record<string, unknown>;
        preview_image?: string;
      };
      if (!body.name || body.name.trim().length < 2) {
        res.status(400).json({ error: 'Template name must be at least 2 characters.' });
        return;
      }
      const template = await platformStore.createCustomTemplate(req.authUser!, {
        name: body.name,
        category: body.category || 'family',
        description: body.description,
        theme_id: body.theme_id || 'elegant-christmas',
        supported_types: body.supported_types,
        design_config: body.design_config,
        preview_image: body.preview_image,
      });
      res.status(201).json({ template });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/favorites', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const favorites = await platformStore.listFavorites(req.authUser!.id);
      res.json({ favorites });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load saved favorites.') });
    }
  });

  app.post('/api/favorites', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        resource_type?: ResourceType;
        resource_id?: string;
        entry_id?: string | null;
        title_snapshot?: string;
        subtitle_snapshot?: string;
        preview_url?: string | null;
      };
      if (!body.resource_type || !body.resource_id) {
        res.status(400).json({ error: 'resource_type and resource_id are required.' });
        return;
      }
      const result = await platformStore.toggleFavorite(req.authUser!, {
        resource_type: body.resource_type,
        resource_id: body.resource_id,
        entry_id: body.entry_id,
        title_snapshot: body.title_snapshot || 'Saved Memory',
        subtitle_snapshot: body.subtitle_snapshot,
        preview_url: body.preview_url,
      });
      res.json(result);
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('Forbidden:') ? 403 : 400).json({ error: msg });
    }
  });

  app.get('/api/search', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const results = await platformStore.searchAccessibleMemories(req.authUser!, {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        resourceType: (typeof req.query.resourceType === 'string' ? req.query.resourceType : 'all') as ResourceType | 'all',
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        from: typeof req.query.from === 'string' ? req.query.from : undefined,
        to: typeof req.query.to === 'string' ? req.query.to : undefined,
        sort: (typeof req.query.sort === 'string' ? req.query.sort : 'newest') as 'newest' | 'oldest' | 'title',
      });
      res.json({ results });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to search memories.') });
    }
  });

  app.get('/api/recently-opened', requireAuthenticated, (req: AuthenticatedRequest, res) => {
    res.json({ items: platformStore.getRecentlyOpened(req.authUser!.id) });
  });

  app.post('/api/recently-opened', requireAuthenticated, (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as {
      resource_type?: ResourceType;
      resource_id?: string;
      title?: string;
      subtitle?: string;
    };
    if (!body.resource_type || !body.resource_id || !body.title) {
      res.status(400).json({ error: 'resource_type, resource_id, and title are required.' });
      return;
    }
    const items = platformStore.recordRecentlyOpened(
      req.authUser!.id,
      body.resource_type,
      body.resource_id,
      body.title,
      body.subtitle
    );
    res.json({ items });
  });

  // ---------------------------------------------------------------------------
  // Collaboration: Comments, Reactions & Approval Queue
  // ---------------------------------------------------------------------------
  const resolveCollaborationContext = async (
    req: Request,
    res: Response,
    resourceType: ResourceType,
    resourceId: string
  ): Promise<{
    authUser: UserProfile | null;
    hasInviteSession: boolean;
    guestActor: { memberId: string; memberName: string; calendarId: string } | null;
  }> => {
    const authUser = await resolveAuthenticatedUser(req);
    if (authUser) {
      return { authUser, hasInviteSession: false, guestActor: null };
    }
    const fam = await resolveValidFamilySession(req, res, resourceId, resourceType);
    if (!fam.valid) {
      return { authUser: null, hasInviteSession: false, guestActor: null };
    }
    let guestActor: { memberId: string; memberName: string; calendarId: string } | null = null;
    if (
      resourceType === 'calendar' &&
      fam.payload?.role === 'family_member' &&
      fam.payload.memberId &&
      fam.payload.calendarId === resourceId
    ) {
      const activeMember = await repository.getActiveCalendarInviteMember(
        resourceId,
        fam.payload.memberId
      );
      if (activeMember) {
        guestActor = {
          memberId: activeMember.id,
          memberName: activeMember.memberName,
          calendarId: resourceId,
        };
      }
    }
    return { authUser: null, hasInviteSession: fam.valid, guestActor };
  };

  app.get('/api/collaboration/comments', async (req, res) => {
    try {
      const resourceType = String(req.query.resourceType || '') as ResourceType;
      const resourceId = String(req.query.resourceId || '');
      const entryId = typeof req.query.entryId === 'string' ? req.query.entryId : null;
      if (!resourceType || !resourceId) {
        res.status(400).json({ error: 'resourceType and resourceId are required.' });
        return;
      }
      const ctx = await resolveCollaborationContext(req, res, resourceType, resourceId);
      const result = await platformStore.listComments(
        ctx.authUser,
        resourceType,
        resourceId,
        entryId,
        ctx.hasInviteSession,
        ctx.guestActor
      );
      res.json(result);
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('Forbidden:') ? 403 : 400).json({ error: msg });
    }
  });

  app.post('/api/collaboration/comments', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        resource_type?: ResourceType;
        resource_id?: string;
        entry_id?: string | null;
        body?: string;
      };
      if (!body.resource_type || !body.resource_id || !body.body) {
        res.status(400).json({ error: 'resource_type, resource_id, and body are required.' });
        return;
      }
      const ctx = await resolveCollaborationContext(req, res, body.resource_type, body.resource_id);
      if (!ctx.authUser && !ctx.guestActor) {
        res.status(401).json({ error: 'Authentication required. Please sign in.' });
        return;
      }
      const comment = await platformStore.addComment(
        ctx.authUser,
        {
          resource_type: body.resource_type,
          resource_id: body.resource_id,
          entry_id: body.entry_id,
          body: body.body,
        },
        ctx.guestActor
      );
      res.status(201).json({ comment });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('Forbidden:') ? 403 : 400).json({ error: msg });
    }
  });

  app.delete('/api/collaboration/comments/:id', async (req, res) => {
    try {
      const authUser = await resolveAuthenticatedUser(req);
      if (!authUser && !extractFamilyToken(req)) {
        res.status(401).json({ error: 'Authentication required. Please sign in.' });
        return;
      }
      const target = await platformStore.getCommentTarget(req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Comment not found.' });
        return;
      }
      let guestActor: { memberId: string; memberName: string; calendarId: string } | null = null;
      if (!authUser) {
        const fam = await resolveValidFamilySession(
          req,
          res,
          target.resource_id,
          target.resource_type
        );
        if (
          fam.valid &&
          target.resource_type === 'calendar' &&
          fam.payload?.role === 'family_member' &&
          fam.payload.memberId &&
          fam.payload.calendarId === target.resource_id
        ) {
          const activeMember = await repository.getActiveCalendarInviteMember(
            target.resource_id,
            fam.payload.memberId
          );
          if (activeMember) {
            guestActor = {
              memberId: activeMember.id,
              memberName: activeMember.memberName,
              calendarId: target.resource_id,
            };
          }
        }
        if (!guestActor) {
          res.status(401).json({ error: 'Authentication required. Please sign in.' });
          return;
        }
      }
      await platformStore.deleteComment(authUser, req.params.id, guestActor);
      res.json({ ok: true });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('Forbidden:') ? 403 : 400).json({ error: msg });
    }
  });

  app.post('/api/collaboration/reactions', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        resource_type?: ResourceType;
        resource_id?: string;
        entry_id?: string | null;
        reaction_type?: string;
      };
      if (!body.resource_type || !body.resource_id || !body.reaction_type) {
        res.status(400).json({ error: 'resource_type, resource_id, and reaction_type are required.' });
        return;
      }
      const ctx = await resolveCollaborationContext(req, res, body.resource_type, body.resource_id);
      if (!ctx.authUser && !ctx.guestActor) {
        res.status(401).json({ error: 'Authentication required. Please sign in.' });
        return;
      }
      const reactions = await platformStore.toggleReaction(
        ctx.authUser,
        {
          resource_type: body.resource_type,
          resource_id: body.resource_id,
          entry_id: body.entry_id,
          reaction_type: body.reaction_type,
        },
        ctx.guestActor
      );
      res.json({ reactions });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('Forbidden:') ? 403 : 400).json({ error: msg });
    }
  });

  app.get('/api/collaboration/approvals', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const items = await platformStore.listPendingApprovals(req.authUser!);
      res.json({ items });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load pending approvals.') });
    }
  });

  // ---------------------------------------------------------------------------
  // Family Moments Calendar & Notifications
  // ---------------------------------------------------------------------------
  app.get('/api/family-events', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const events = await platformStore.listFamilyEvents(req.authUser!);
      res.json({ events });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load family events.') });
    }
  });

  app.post('/api/family-events', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        title?: string;
        event_type?: 'birthday' | 'anniversary' | 'milestone' | 'family_event' | 'time_capsule' | 'holiday';
        event_date?: string;
        recurring_yearly?: boolean;
        notes?: string;
        shared_with_user_ids?: string[];
        linked_resource_type?: ResourceType | null;
        linked_resource_id?: string | null;
        reminder_enabled?: boolean;
      };
      if (!body.title || !body.event_date) {
        res.status(400).json({ error: 'Title and event_date are required.' });
        return;
      }
      const event = await platformStore.createFamilyEvent(req.authUser!, {
        title: body.title,
        event_type: body.event_type,
        event_date: body.event_date,
        recurring_yearly: body.recurring_yearly,
        notes: body.notes,
        shared_with_user_ids: body.shared_with_user_ids,
        linked_resource_type: body.linked_resource_type,
        linked_resource_id: body.linked_resource_id,
        reminder_enabled: body.reminder_enabled,
      });
      res.status(201).json({ event });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/family-events/:id', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const event = await platformStore.updateFamilyEvent(req.authUser!, req.params.id, req.body || {});
      res.json({ event });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('Forbidden:') ? 403 : 400).json({ error: msg });
    }
  });

  app.delete('/api/family-events/:id', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      await platformStore.deleteFamilyEvent(req.authUser!, req.params.id);
      res.json({ ok: true });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.startsWith('Forbidden:') ? 403 : 400).json({ error: msg });
    }
  });

  app.get('/api/notifications', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const data = await platformStore.listNotifications(req.authUser!.id);
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load notifications.') });
    }
  });

  app.post('/api/notifications/read', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { ids } = (req.body || {}) as { ids?: string[] };
      await platformStore.markNotificationsRead(req.authUser!.id, ids);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/notifications/preferences', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const preferences = await platformStore.getNotificationPreferences(req.authUser!.id);
      res.json({ preferences });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load notification preferences.') });
    }
  });

  app.put('/api/notifications/preferences', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const sanitized = sanitizeNotificationPreferencesPatch(req.body || {});
      const preferences = await platformStore.updateNotificationPreferences(req.authUser!.id, sanitized);
      res.json({ preferences });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // One Memory a Day (per-user daily check-in & streak endpoints)
  // ---------------------------------------------------------------------------
  app.get('/api/daily-memory/status', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const rawDate = typeof req.query.localDate === 'string' ? req.query.localDate.trim() : '';
      if (rawDate && !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
        res.status(400).json({ error: 'Invalid localDate format (expected YYYY-MM-DD).' });
        return;
      }
      const status = await platformStore.getDailyMemoryStatus(req.authUser!.id, rawDate || undefined);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json({ status });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load daily memory status.') });
    }
  });

  app.post('/api/daily-memory/dismiss', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as { localDate?: string };
      const localDate =
        typeof body.localDate === 'string' && body.localDate.trim()
          ? body.localDate.trim()
          : new Date().toISOString().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) {
        res.status(400).json({ error: 'Invalid localDate format (expected YYYY-MM-DD).' });
        return;
      }
      const status = await platformStore.upsertDailyMemoryCheckin(req.authUser!.id, {
        localDate,
        status: 'dismissed',
      });
      res.json({ status });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/daily-memory/complete', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        localDate?: string;
        resourceType?: ResourceType | null;
        resourceId?: string | null;
        entryId?: string | null;
      };
      const localDate =
        typeof body.localDate === 'string' && body.localDate.trim()
          ? body.localDate.trim()
          : new Date().toISOString().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) {
        res.status(400).json({ error: 'Invalid localDate format (expected YYYY-MM-DD).' });
        return;
      }

      if (body.resourceType && body.resourceId) {
        if (!['calendar', 'memory_wall', 'experience'].includes(body.resourceType)) {
          res.status(400).json({ error: 'Invalid resourceType.' });
          return;
        }
        const access = await platformStore.canAccessResource(
          req.authUser!,
          body.resourceType,
          body.resourceId
        );
        if (!access.allowed) {
          res.status(403).json({ error: 'Forbidden: no access to the referenced resource.' });
          return;
        }
      }

      const status = await platformStore.upsertDailyMemoryCheckin(req.authUser!.id, {
        localDate,
        status: 'completed',
        resourceType: body.resourceType || null,
        resourceId: body.resourceId || null,
        entryId: body.entryId || null,
      });
      await maybeNotifyStreakMilestone(req.authUser!.id, status.streakCount).catch(() => {});
      res.json({ status });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // Family Recaps & Daily Memory Reminders
  // ---------------------------------------------------------------------------
  app.get('/api/family-recap', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const rawDate = typeof req.query.localDate === 'string' ? req.query.localDate.trim() : '';
      if (rawDate && !isValidIsoDate(rawDate)) {
        res.status(400).json({ error: 'Invalid localDate format (expected YYYY-MM-DD).' });
        return;
      }
      const rawDays = Number(req.query.days);
      const rangeDays = rawDays === 30 ? 30 : 7;
      const recap = await buildFamilyRecap(req.authUser!, rawDate || undefined, rangeDays);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json({ recap });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load family recap.') });
    }
  });

  app.post('/api/family-recap/send-email', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    const limit = await checkRateLimitShared(
      `family-recap-email:${req.authUser!.id}`,
      6,
      15 * 60 * 1000,
      { failClosed: false }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many recap requests. Please wait a few minutes.' });
      return;
    }
    try {
      const body = (req.body || {}) as { localDate?: string; days?: number };
      const localDate = typeof body.localDate === 'string' ? body.localDate.trim() : '';
      if (localDate && !isValidIsoDate(localDate)) {
        res.status(400).json({ error: 'Invalid localDate format (expected YYYY-MM-DD).' });
        return;
      }
      const rangeDays = Number(body.days) === 30 ? 30 : 7;
      const result = await sendFamilyRecapDigest(req.authUser!, localDate || undefined, rangeDays);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to send family recap.') });
    }
  });

  app.post('/api/daily-memory/reminders/check', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as { localDate?: string };
      const localDate = typeof body.localDate === 'string' ? body.localDate.trim() : '';
      if (localDate && !isValidIsoDate(localDate)) {
        res.status(400).json({ error: 'Invalid localDate format (expected YYYY-MM-DD).' });
        return;
      }
      const delivery = await checkAndCreateDueDailyReminder(req.authUser!, localDate || undefined);
      res.json({ delivery });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to check daily reminder.') });
    }
  });

  app.post('/api/daily-memory/reminders/send-test', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    const limit = await checkRateLimitShared(
      `daily-reminder-test:${req.authUser!.id}`,
      10,
      15 * 60 * 1000,
      { failClosed: false }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many test reminders sent. Please wait a moment.' });
      return;
    }
    try {
      const body = (req.body || {}) as { localDate?: string };
      const localDate = typeof body.localDate === 'string' ? body.localDate.trim() : '';
      if (localDate && !isValidIsoDate(localDate)) {
        res.status(400).json({ error: 'Invalid localDate format (expected YYYY-MM-DD).' });
        return;
      }
      const delivery = await sendTestDailyReminder(req.authUser!, localDate || undefined);
      res.json({ delivery });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to send test reminder.') });
    }
  });

  // ---------------------------------------------------------------------------
  // AI Memory Studio, Real PDF Memory Book Export, QR Codes, Entitlements & Referrals
  // ---------------------------------------------------------------------------
  app.get('/api/ai/status', requireAuthenticated, (_req, res) => {
    res.json({ aiAvailable: isAiStudioConfigured() });
  });

  app.post('/api/ai/assist', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    const limit = await checkRateLimitShared(
      `ai-assist:${req.authUser!.id}`,
      30,
      15 * 60 * 1000,
      { failClosed: false }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many writing assistant requests. Please wait a moment.' });
      return;
    }
    try {
      const body = (req.body || {}) as {
        task?: 'caption' | 'story' | 'album_titles' | 'book_chapter' | 'smart_organize';
        mode?: 'caption' | 'story' | 'title' | 'summary' | 'letter' | 'book_intro';
        contextTitle?: string;
        title?: string;
        notes?: string;
        contextType?: string;
        experienceType?: string;
        items?: Array<{ id: string; title: string; description: string; date: string }>;
      };
      const resolvedTask: 'caption' | 'story' | 'album_titles' | 'book_chapter' | 'smart_organize' =
        body.task ||
        (body.mode === 'title'
          ? 'album_titles'
          : body.mode === 'book_intro'
          ? 'book_chapter'
          : body.mode === 'summary'
          ? 'smart_organize'
          : body.mode === 'caption'
          ? 'caption'
          : 'story');

      const result = await generateAiMemoryAssist({
        task: resolvedTask,
        notes: body.notes,
        title: body.title || body.contextTitle,
        contextType: body.contextType || body.experienceType,
        items: body.items,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/exports/pdf/draft', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const resourceType = typeof req.query.resourceType === 'string' ? req.query.resourceType.trim() : '';
      const resourceId = typeof req.query.resourceId === 'string' ? req.query.resourceId.trim() : '';
      if (
        !resourceType ||
        !['calendar', 'memory_wall', 'experience'].includes(resourceType) ||
        !resourceId ||
        resourceId.length > 128
      ) {
        res.status(400).json({ error: 'Valid resourceType and resourceId are required.' });
        return;
      }

      const access = await platformStore.canAccessResource(
        req.authUser!,
        resourceType as ResourceType,
        resourceId
      );
      if (!access.allowed) {
        res.status(403).json({ error: 'Forbidden: you do not have access to this keepsake book.' });
        return;
      }
      if (access.capsuleLocked) {
        res.status(403).json({ error: 'Forbidden: cannot access a Time Capsule while it is sealed.' });
        return;
      }

      const payload = await buildPdfBookStudioPayload(
        resourceType as ResourceType,
        resourceId,
        req.authUser!,
        access.canEditContent
      );
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json(payload);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.put('/api/exports/pdf/draft', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const resourceType = typeof body.resourceType === 'string' ? body.resourceType.trim() : '';
      const resourceId = typeof body.resourceId === 'string' ? body.resourceId.trim() : '';
      if (
        !resourceType ||
        !['calendar', 'memory_wall', 'experience'].includes(resourceType) ||
        !resourceId ||
        resourceId.length > 128
      ) {
        res.status(400).json({ error: 'Valid resourceType and resourceId are required.' });
        return;
      }

      const access = await platformStore.canAccessResource(
        req.authUser!,
        resourceType as ResourceType,
        resourceId
      );
      if (!access.allowed) {
        res.status(403).json({ error: 'Forbidden: you do not have access to this album.' });
        return;
      }
      if (access.capsuleLocked) {
        res.status(403).json({ error: 'Forbidden: cannot edit a Time Capsule book draft while it is sealed.' });
        return;
      }
      if (!access.canEditContent) {
        res.status(403).json({ error: 'Forbidden: only album owners and editors can save book drafts.' });
        return;
      }

      const draft = await upsertPdfBookDraftRecord(
        resourceType as ResourceType,
        resourceId,
        body,
        req.authUser!.id
      );
      res.json({ draft });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/exports/pdf', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as Partial<PdfBookExportOptions> & {
        resourceType?: ResourceType;
        resourceId?: string;
        includeDates?: boolean;
      };
      const rawResourceType = typeof body.resourceType === 'string' ? body.resourceType.trim() : '';
      const rawResourceId = typeof body.resourceId === 'string' ? body.resourceId.trim() : '';
      if (
        !rawResourceType ||
        !['calendar', 'memory_wall', 'experience'].includes(rawResourceType) ||
        !rawResourceId ||
        rawResourceId.length > 128
      ) {
        res.status(400).json({ error: 'Valid resourceType and resourceId are required.' });
        return;
      }
      body.resourceType = rawResourceType as ResourceType;
      body.resourceId = rawResourceId;
      const access = await platformStore.canAccessResource(
        req.authUser!,
        body.resourceType,
        body.resourceId
      );
      if (!access.allowed) {
        res.status(403).json({ error: 'Forbidden: you do not have permission to export this resource.' });
        return;
      }
      if (access.capsuleLocked) {
        res.status(403).json({ error: 'Forbidden: cannot export a Time Capsule while it is sealed.' });
        return;
      }

      const entries: PdfBookPageEntry[] = [];
      let adventOverview: PdfAdventOverviewItem[] = [];
      let babyChapters: PdfBabyChapterSection[] = [];
      let bookKind: 'advent_calendar' | 'baby_first_year' | 'keepsake' = 'keepsake';
      let subjectName = '';
      let dateRangeLabel = '';
      let detectedExperienceType: ExperienceType | undefined = body.experienceType;

      let defaultTitle = 'STORYNORA Keepsake Book';
      let defaultSubtitle = '';
      const includeDates = body.includeDates !== false;
      const chapterOrder = Array.isArray(body.chapterOrder) ? body.chapterOrder : [];
      const reverseOrder = chapterOrder[0] === 'reverse';

      if (body.resourceType === 'calendar') {
        bookKind = 'advent_calendar';
        const settings = await repository.getCalendarSettings(body.resourceId);
        defaultTitle = settings.calendar_title;
        defaultSubtitle = settings.hero_subtitle || '';
        subjectName = settings.baby_name || '';
        dateRangeLabel = settings.calendar_year ? `December ${settings.calendar_year}` : '';
        const days = await repository.getAdminDays(settings.id);
        const orderedDays = reverseOrder ? [...days].reverse() : days;

        adventOverview = days.map((d) => {
          const isUnlocked =
            access.canEditContent ||
            (isDateUnlocked(d.scheduled_date, settings.timezone) &&
              (d.status === 'published' || d.status === 'scheduled'));
          return {
            dayNumber: d.day_number,
            date: includeDates ? d.scheduled_date : '',
            title: isUnlocked ? d.photo_title || `Day ${d.day_number}` : 'Sealed Surprise',
            unlocked: isUnlocked,
            hasPhoto: isUnlocked && Boolean(d.original_path || d.storage_path),
          };
        });

        for (const d of orderedDays) {
          const isUnlocked =
            access.canEditContent ||
            (isDateUnlocked(d.scheduled_date, settings.timezone) &&
              (d.status === 'published' || d.status === 'scheduled'));
          if (!isUnlocked) continue;
          if (!d.photo_title && !d.message && !d.caption && !d.storage_path && !d.original_path) continue;
          const imgBuf = await platformStore.loadStorageBuffer(d.original_path || d.storage_path);
          entries.push({
            sourceKey: `cal-day:${d.day_number}`,
            title: d.photo_title || `Day ${d.day_number}`,
            badgeLabel: `DAY ${String(d.day_number).padStart(2, '0')}`,
            dateLabel: includeDates ? d.scheduled_date : undefined,
            caption: d.caption,
            body: d.message,
            imageBuffer: imgBuf,
          });
        }
      } else if (body.resourceType === 'memory_wall') {
        const detail = await repository.getMemoryWallDetail(body.resourceId, req.authUser!, false);
        defaultTitle = detail.wall.title;
        defaultSubtitle = detail.wall.description;
        const orderedWallEntries = reverseOrder
          ? [...detail.entries].sort((a, b) => (b.entry_date || b.created_at).localeCompare(a.entry_date || a.created_at))
          : [...detail.entries].sort((a, b) => (a.entry_date || a.created_at).localeCompare(b.entry_date || b.created_at));
        for (const e of orderedWallEntries) {
          let imgBuf = await platformStore.loadStorageBuffer(e.original_path || e.storage_path);
          if (!imgBuf && Array.isArray(e.media_items)) {
            const firstImg = e.media_items.find((m) => m.media_kind === 'image' && m.storage_path);
            if (firstImg?.storage_path) {
              imgBuf = await platformStore.loadStorageBuffer(firstImg.storage_path);
            }
          }
          entries.push({
            sourceKey: `wall-entry:${e.id}`,
            title: e.title || 'Memory',
            dateLabel: includeDates ? e.entry_date : undefined,
            caption: e.caption,
            body: e.description,
            imageBuffer: imgBuf,
          });
        }
      } else {
        const detail = await platformStore.getExperienceDetail(body.resourceId, req.authUser!, false);
        if (
          detail.experience.experience_type === 'time_capsule' &&
          detail.experience.capsule_status !== 'opened' &&
          detail.experience.capsule_status !== 'draft'
        ) {
          res.status(403).json({
            error: 'Forbidden: cannot export a Time Capsule while it is sealed or awaiting ceremonial opening.',
          });
          return;
        }
        detectedExperienceType = detail.experience.experience_type;
        if (detail.experience.experience_type === 'baby_first_year') {
          bookKind = 'baby_first_year';
        }
        defaultTitle = detail.experience.title;
        defaultSubtitle = detail.experience.subtitle || detail.experience.description;
        dateRangeLabel = detail.experience.event_date ? String(detail.experience.event_date).slice(0, 10) : '';

        const chapterMap = new Map(detail.chapters.map((c) => [c.id, c]));
        const explicitChapterOrder =
          chapterOrder.length > 0 && chapterOrder[0] !== 'chronological' && chapterOrder[0] !== 'reverse'
            ? new Map(chapterOrder.map((cid, idx) => [cid, idx]))
            : null;

        const orderedChapters = [...detail.chapters].sort((a, b) => {
          if (explicitChapterOrder) {
            const idxA = explicitChapterOrder.get(a.id) ?? 999;
            const idxB = explicitChapterOrder.get(b.id) ?? 999;
            if (idxA !== idxB) return idxA - idxB;
          }
          return reverseOrder ? b.chapter_index - a.chapter_index : a.chapter_index - b.chapter_index;
        });

        const orderedExpEntries = [...detail.entries].sort((a, b) => {
          if (explicitChapterOrder) {
            const idxA = a.chapter_id ? (explicitChapterOrder.get(a.chapter_id) ?? 999) : 999;
            const idxB = b.chapter_id ? (explicitChapterOrder.get(b.chapter_id) ?? 999) : 999;
            if (idxA !== idxB) return idxA - idxB;
          }
          const cmp = (a.entry_date || a.created_at).localeCompare(b.entry_date || b.created_at);
          return reverseOrder ? -cmp : cmp;
        });

        const chapterEntryMap = new Map<string, PdfBookPageEntry[]>();
        for (const e of orderedExpEntries) {
          let imgBuf = await platformStore.loadMediaAssetImageBuffer(e.media_asset_id);
          if (!imgBuf && Array.isArray(e.media_items)) {
            const firstImg = e.media_items.find((m) => m.media_kind === 'image' && m.storage_path);
            if (firstImg?.storage_path) {
              imgBuf = await platformStore.loadStorageBuffer(firstImg.storage_path);
            }
          }
          const chapter = e.chapter_id ? chapterMap.get(e.chapter_id) : undefined;
          const m = chapter?.measurements;
          const measureParts = [
            m?.weight ? `Weight: ${m.weight}` : '',
            m?.height ? `Height: ${m.height}` : '',
            m?.firsts ? `Firsts: ${m.firsts}` : '',
          ].filter(Boolean);
          const chapterSubtitle = [chapter?.title || '', measureParts.join(' · ')].filter(Boolean).join(' — ');
          const mappedEntry: PdfBookPageEntry = {
            sourceKey: `exp-entry:${e.id}`,
            title: e.title || chapter?.title || 'Keepsake Chapter',
            badgeLabel: chapter ? `Month ${chapter.chapter_index}` : undefined,
            subtitle: bookKind === 'baby_first_year' ? undefined : chapterSubtitle || undefined,
            dateLabel: includeDates ? e.entry_date : undefined,
            caption: e.caption,
            body: e.body,
            imageBuffer: imgBuf,
          };

          if (bookKind === 'baby_first_year' && chapter) {
            const list = chapterEntryMap.get(chapter.id) || [];
            list.push(mappedEntry);
            chapterEntryMap.set(chapter.id, list);
          } else {
            entries.push(mappedEntry);
          }
        }

        if (bookKind === 'baby_first_year') {
          babyChapters = orderedChapters.map((c) => ({
            id: c.id,
            index: c.chapter_index,
            title: c.title,
            subtitle: c.subtitle,
            description: c.description,
            milestoneDate: includeDates ? c.milestone_date : null,
            measurements: c.measurements,
            entries: chapterEntryMap.get(c.id) || [],
          }));
        }

        // Approved Wedding QR Guest Contributions & Guestbook Wishes
        const bodyWithGuest = body as {
          includeGuestContributions?: boolean;
          selectedGuestContributionIds?: string[];
        };
        if (
          detail.experience.experience_type === 'wedding' &&
          bodyWithGuest.includeGuestContributions !== false
        ) {
          const guestItems = await weddingGuestSharing.getApprovedContributionsWithBuffersForPdf(
            body.resourceId,
            bodyWithGuest.selectedGuestContributionIds
          );
          for (const g of guestItems) {
            const guestLabel = g.contribution.guest_name || 'Wedding Guest';
            const dateStr = includeDates ? String(g.contribution.created_at || '').slice(0, 10) : undefined;
            if (g.photos.length === 0) {
              if (g.contribution.message) {
                entries.push({
                  sourceKey: `wedding-guest:${g.contribution.id}:wish`,
                  title: `Guestbook Wish · ${guestLabel}`,
                  subtitle: 'Family Wishes & Guestbook · QR Guest Upload',
                  dateLabel: dateStr,
                  caption: undefined,
                  body: g.contribution.message,
                  imageBuffer: null,
                });
              }
            } else {
              for (let idx = 0; idx < g.photos.length; idx++) {
                const p = g.photos[idx];
                entries.push({
                  sourceKey: `wedding-guest:${g.contribution.id}:photo:${idx}`,
                  title:
                    g.photos.length > 1
                      ? `Shared by ${guestLabel} (${idx + 1}/${g.photos.length})`
                      : `Shared by ${guestLabel}`,
                  subtitle: 'Family Wishes & Guestbook · QR Guest Upload',
                  dateLabel: dateStr,
                  caption: p.photo.caption || undefined,
                  body: idx === 0 ? g.contribution.message || undefined : undefined,
                  imageBuffer: p.buffer,
                });
              }
            }
          }
        }
      }

      const sanitizedOverrides = sanitizePageOverrides(body.pageOverrides);
      const finalEntries =
        sanitizedOverrides.length > 0
          ? applyPageOverridesToEntries(entries, sanitizedOverrides)
          : entries;
      const finalBabyChapters =
        sanitizedOverrides.length > 0 && babyChapters.length > 0
          ? babyChapters.map((ch) => ({
              ...ch,
              entries: applyPageOverridesToEntries(ch.entries, sanitizedOverrides),
            }))
          : babyChapters;

      const coverCrop = normalizeCoverCrop(body.coverCrop);
      const coverPhotoBuffer = body.coverPhotoKey
        ? await resolveAuthorizedCoverPhotoBuffer(
            body.resourceType,
            body.resourceId,
            body.coverPhotoKey,
            req.authUser!,
            access.canEditContent
          )
        : null;

      const exportOptions: PdfBookExportOptions = {
        resourceType: body.resourceType,
        resourceId: body.resourceId,
        templateId: body.templateId,
        experienceType: detectedExperienceType,
        previewMode: Boolean(body.previewMode),
        coverTitle:
          typeof body.coverTitle === 'string'
            ? body.coverTitle.trim().slice(0, 160) || defaultTitle
            : defaultTitle,
        coverSubtitle:
          typeof body.coverSubtitle === 'string'
            ? body.coverSubtitle.trim().slice(0, 240) || defaultSubtitle
            : defaultSubtitle,
        dedicationText:
          typeof body.dedicationText === 'string'
            ? body.dedicationText.trim().slice(0, 1500)
            : undefined,
        coverPhotoKey: body.coverPhotoKey || null,
        coverCrop,
        pageSize: body.pageSize || 'a4',
        orientation: body.orientation || 'portrait',
        fontChoice: body.fontChoice || 'cormorant',
        backgroundColor: body.backgroundColor || '',
        textColor: body.textColor || '',
        accentColor: body.accentColor || '',
        photoLayout: body.photoLayout || 'editorial',
        includeCaptions: body.includeCaptions !== false,
        includeDates,
        includePageNumbers: body.includePageNumbers !== false,
        chapterOrder: body.chapterOrder,
        pageOverrides: sanitizedOverrides.length > 0 ? sanitizedOverrides : undefined,
      };

      const { logo: activeLogoConfig } = await brandIdentityService.getLogo().catch(() => ({
        logo: { active_logo_id: 'primary' as BrandLogoId },
      }));

      const pdfBytes = await generateMemoryBookPdf({
        options: exportOptions,
        entries: finalEntries,
        collectionTitle: defaultTitle,
        collectionSubtitle: defaultSubtitle,
        bookKind,
        subjectName: subjectName || undefined,
        dateRangeLabel: dateRangeLabel || undefined,
        adventOverview,
        babyChapters: finalBabyChapters,
        brandLogoId: activeLogoConfig.active_logo_id,
        coverPhotoBuffer,
      });

      if (!body.previewMode) {
        await platformStore.recordExportUsage(req.authUser!.id);
      }
      const safeFilename = (exportOptions.coverTitle || defaultTitle)
        .replace(/[^a-z0-9-_]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase();
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader(
        'Content-Disposition',
        `${body.previewMode ? 'inline' : 'attachment'}; filename="${safeFilename || 'memory-book'}.pdf"`
      );
      res.send(pdfBytes);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/qr-code', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    const limit = await checkRateLimitShared(`qr:${req.authUser!.id}`, 60, 60 * 1000, {
      failClosed: false,
    });
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many QR code requests. Please wait a moment.' });
      return;
    }
    try {
      const targetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      if (
        !targetUrl ||
        targetUrl.length > 1024 ||
        (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://') && !targetUrl.startsWith('/'))
      ) {
        res.status(400).json({ error: 'A valid share URL (up to 1024 characters) is required.' });
        return;
      }
      const dataUrl = await QRCode.toDataURL(targetUrl, {
        width: 360,
        margin: 2,
        color: { dark: '#1f1614', light: '#ffffff' },
      });
      res.json({ dataUrl });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/entitlements', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const entitlements = await platformStore.getEntitlements(req.authUser!.id);
      res.json({ entitlements });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load entitlements.') });
    }
  });

  app.get('/api/referrals', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const referral = await platformStore.getOrCreateReferral(req.authUser!);
      res.json(referral);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load referral information.') });
    }
  });

  app.post('/api/referrals/claim', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const { code } = (req.body || {}) as { code?: string };
      if (!code) {
        res.status(400).json({ error: 'Referral code is required.' });
        return;
      }
      const result = await platformStore.claimReferral(code, req.authUser!.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // Storage Quota & Usage Endpoints (User & Platform Admin)
  // ---------------------------------------------------------------------------
  app.get('/api/storage/usage', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const usage = await getUserStorageUsage(req.authUser!.id);
      res.json({ usage });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load storage usage.') });
    }
  });

  app.get('/api/storage/usage/breakdown', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const breakdown = await getUserStorageBreakdown(req.authUser!.id);
      res.json({ breakdown });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load storage breakdown.') });
    }
  });

  app.get('/api/admin/storage/overview', requirePlatformAdmin, async (_req: AuthenticatedRequest, res) => {
    try {
      const overview = await getAdminStorageOverview();
      res.json({ overview });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load platform storage overview.') });
    }
  });

  app.get('/api/admin/storage/users', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const rawFilter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
      const filter = ['all', 'near_quota', 'over_quota', 'active'].includes(rawFilter)
        ? (rawFilter as 'all' | 'near_quota' | 'over_quota' | 'active')
        : 'all';
      const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : '';
      const limit = Number(req.query.limit || 25);
      const offset = Number(req.query.offset || 0);
      const result = await listAdminStorageUsers({ filter, search, limit, offset });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to list user storage accounts.') });
    }
  });

  app.post('/api/admin/storage/reconcile', requirePlatformAdmin, async (req: AuthenticatedRequest, res) => {
    const limit = await checkRateLimitShared(
      `storage-reconcile:${req.authUser!.id}`,
      10,
      15 * 60 * 1000,
      { failClosed: true }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many reconciliation requests. Please wait before running again.' });
      return;
    }
    try {
      const body = (req.body || {}) as {
        dryRun?: boolean;
        verifyStorage?: boolean;
        backfillFromInventory?: boolean;
        confirmProduction?: boolean;
      };
      const report = await reconcileStorageUsage({
        dryRun: body.dryRun !== false,
        verifyStorage: body.verifyStorage !== false,
        backfillFromInventory: body.backfillFromInventory !== false,
        confirmProduction: body.confirmProduction === true,
        triggeredBy: req.authUser!.id,
      });
      res.json({ report });
    } catch (err) {
      res.status(400).json({ error: safeErrorMessage(err, 'Storage reconciliation failed.') });
    }
  });

  // ---------------------------------------------------------------------------
  // Social Sharing System Endpoints (/api/shares & /api/public/share/:token)
  // ---------------------------------------------------------------------------
  const sendShareError = (res: Response, err: unknown, fallback: string) => {
    const msg = (err as Error)?.message || fallback;
    if (msg.startsWith('FORBIDDEN:')) {
      res.status(403).json({ error: msg.replace(/^FORBIDDEN:\s*/, '') });
      return;
    }
    if (msg.startsWith('NOT_FOUND:') || msg.toLowerCase().includes('not found')) {
      res.status(404).json({ error: msg.replace(/^NOT_FOUND:\s*/, '') });
      return;
    }
    res.status(400).json({ error: safeErrorMessage(err, fallback) });
  };

  app.get('/api/shares', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const resourceType = String(req.query.resourceType || '').trim() as ResourceType;
      const resourceId = String(req.query.resourceId || '').trim();
      const shares = await socialSharing.listShares(resourceType, resourceId, req.authUser!);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.json({ shares });
    } catch (err) {
      sendShareError(res, err, 'Unable to load social share links.');
    }
  });

  const ALLOWED_PREVIEW_CATEGORIES = new Set<SocialPreviewCategory>([
    'generic',
    'advent_calendar',
    'memory_wall',
    'baby_first_year',
    'time_capsule',
    'wedding',
    'birthday',
  ]);

  app.post('/api/shares', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        resource_type?: ResourceType;
        resource_id?: string;
        visibility?: SocialShareVisibility;
        password?: string | null;
        expires_at?: string | null;
        custom_message?: string;
        preferred_locale?: string | null;
        show_creator_name?: boolean;
        show_cover_photo?: boolean;
        include_comments?: boolean;
        allow_media_download?: boolean;
        allowed_platforms?: string[];
      };
      const result = await socialSharing.createShare(
        {
          resource_type: body.resource_type as ResourceType,
          resource_id: String(body.resource_id || '').trim(),
          visibility: body.visibility,
          password: body.password ?? null,
          expires_at: body.expires_at ?? null,
          custom_message: body.custom_message,
          preferred_locale: body.preferred_locale ?? null,
          show_creator_name: body.show_creator_name,
          show_cover_photo: body.show_cover_photo,
          include_comments: body.include_comments,
          allow_media_download: body.allow_media_download,
          allowed_platforms: body.allowed_platforms,
        },
        req.authUser!
      );
      res.status(201).json(result);
    } catch (err) {
      sendShareError(res, err, 'Unable to create social share link.');
    }
  });

  app.patch('/api/shares/:shareId', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        visibility?: SocialShareVisibility;
        password?: string | null;
        clear_password?: boolean;
        expires_at?: string | null;
        custom_message?: string;
        preferred_locale?: string | null;
        show_creator_name?: boolean;
        show_cover_photo?: boolean;
        include_comments?: boolean;
        allow_media_download?: boolean;
        allowed_platforms?: string[];
      };
      const share = await socialSharing.updateShare(req.params.shareId || '', body, req.authUser!);
      res.json({ share });
    } catch (err) {
      sendShareError(res, err, 'Unable to update social share link.');
    }
  });

  app.get('/api/shares/:shareId/preview', requireAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const baseOrigin = resolveBaseOriginFromRequest(req);
      const queryLang = typeof req.query.lang === 'string' ? req.query.lang : null;
      const acceptLanguage =
        typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : null;
      const result = await socialSharing.getOwnerSharePreview(
        req.params.shareId || '',
        req.authUser!,
        baseOrigin,
        { queryLang, acceptLanguage }
      );
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('Vary', 'Authorization, Accept-Language');
      res.json(result);
    } catch (err) {
      sendShareError(res, err, 'Unable to load social preview.');
    }
  });

  app.post(
    '/api/shares/:shareId/refresh-preview',
    requireAuthenticated,
    async (req: AuthenticatedRequest, res) => {
      try {
        const baseOrigin = resolveBaseOriginFromRequest(req);
        const queryLang = typeof req.query.lang === 'string' ? req.query.lang : null;
        const acceptLanguage =
          typeof req.headers['accept-language'] === 'string'
            ? req.headers['accept-language']
            : null;
        const result = await socialSharing.refreshSharePreview(
          req.params.shareId || '',
          req.authUser!,
          baseOrigin,
          { queryLang, acceptLanguage }
        );
        res.setHeader('Cache-Control', 'private, no-store, max-age=0');
        res.json(result);
      } catch (err) {
        sendShareError(res, err, 'Unable to refresh social preview.');
      }
    }
  );

  app.get('/api/social-preview/category/:categoryFile', async (req, res) => {
    const rawFile = String(req.params.categoryFile || '').trim().toLowerCase();
    if (!rawFile.endsWith('.png')) {
      res.status(404).send('Preview not found');
      return;
    }
    const rawCat = rawFile.slice(0, -4) as SocialPreviewCategory;
    if (!ALLOWED_PREVIEW_CATEGORIES.has(rawCat)) {
      res.status(404).send('Preview not found');
      return;
    }
    const limit = await checkRateLimitShared(
      `social-preview-cat:${getClientIp(req)}`,
      120,
      15 * 60 * 1000,
      { failClosed: false }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).send('Too many requests');
      return;
    }

    try {
      const queryLang = typeof req.query.lang === 'string' ? req.query.lang : null;
      const acceptLanguage =
        typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : null;
      const locale = resolveShareLocale({ queryLang, acceptLanguage });
      const pngBuffer = await renderCategoryPreviewPng(rawCat, locale);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.setHeader('Vary', 'Accept-Language');
      res.send(pngBuffer);
    } catch {
      res.status(500).send('Unable to generate preview card');
    }
  });

  app.post(
    '/api/shares/:shareId/revoke',
    requireAuthenticated,
    async (req: AuthenticatedRequest, res) => {
      try {
        const share = await socialSharing.revokeShare(req.params.shareId || '', req.authUser!);
        res.json({ share });
      } catch (err) {
        sendShareError(res, err, 'Unable to revoke social share link.');
      }
    }
  );

  app.get('/api/public/share/:token', async (req, res) => {
    const ip = getClientIp(req);
    const limit = await checkRateLimitShared(
      `social-share-read:${ip}`,
      90,
      15 * 60 * 1000,
      { failClosed: true }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    try {
      const rawToken = (req.params.token || '').trim();
      const tokenKey = sha256Hex(rawToken).slice(0, 12);
      const cookieName = `lm_share_unlock_${tokenKey}`;
      const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
      const unlockHeader =
        typeof req.headers['x-share-unlock'] === 'string'
          ? req.headers['x-share-unlock'].trim()
          : '';
      const passwordCookieToken = unlockHeader || cookies?.[cookieName] || null;
      const viewerUser = await resolveAuthenticatedUser(req).catch(() => null);

      const result = await socialSharing.getPublicSharePayload(rawToken, {
        viewerUser,
        hasInviteSessionForResource: async (resourceType, resourceId) => {
          const fam = await resolveValidFamilySession(req, res, resourceId, resourceType);
          return fam.valid;
        },
        passwordCookieToken,
        skipViewIncrement: req.query.skipCount === '1',
      });

      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('Vary', 'Cookie, Authorization, X-Share-Unlock');
      res.status(result.httpStatus).json(result.payload);
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to load shared keepsake.') });
    }
  });

  app.post('/api/public/share/:token/verify-password', async (req, res) => {
    const ip = getClientIp(req);
    const rawToken = (req.params.token || '').trim();
    const tokenKey = sha256Hex(rawToken).slice(0, 12);
    const [ipLimit, tokLimit] = await Promise.all([
      checkRateLimitShared(`social-share-pw-ip:${ip}`, 30, 15 * 60 * 1000, { failClosed: true }),
      checkRateLimitShared(`social-share-pw-tok:${tokenKey}:${ip}`, 10, 15 * 60 * 1000, {
        failClosed: true,
      }),
    ]);
    if (!ipLimit.allowed || !tokLimit.allowed) {
      const retry = Math.max(ipLimit.retryAfterSeconds, tokLimit.retryAfterSeconds);
      res.setHeader('Retry-After', String(retry));
      res.status(429).json({ error: 'Too many passphrase attempts. Please try again shortly.' });
      return;
    }

    try {
      const password =
        typeof (req.body as { password?: unknown } | undefined)?.password === 'string'
          ? (req.body as { password: string }).password
          : '';
      const result = await socialSharing.verifySharePassword(rawToken, password);
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');

      if (!result.valid) {
        const status =
          result.reason === 'not_found'
            ? 404
            : result.reason === 'revoked'
            ? 403
            : result.reason === 'expired'
            ? 410
            : 401;
        res.status(status).json({
          ok: false,
          reason: result.reason,
          error:
            result.reason === 'invalid_password'
              ? 'Incorrect passphrase. Please try again.'
              : 'This shared link is no longer available.',
        });
        return;
      }

      const cookieName = `lm_share_unlock_${tokenKey}`;
      if (result.unlockToken) {
        res.cookie(cookieName, result.unlockToken, cookieOptions(req, 1000 * 60 * 60 * 12));
      }
      res.json({ ok: true, unlockToken: result.unlockToken });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err, 'Unable to verify passphrase.') });
    }
  });

  app.get('/api/public/share/:token/metadata', async (req, res) => {
    const limit = await checkRateLimitShared(
      `social-share-meta:${getClientIp(req)}`,
      90,
      15 * 60 * 1000,
      { failClosed: true }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    try {
      const rawToken = (req.params.token || '').trim();
      const baseOrigin = resolveBaseOriginFromRequest(req);
      const queryLang = typeof req.query.lang === 'string' ? req.query.lang : null;
      const acceptLanguage =
        typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : null;
      const metadata = await socialSharing.getShareCrawlerMetadata(rawToken, baseOrigin, {
        queryLang,
        acceptLanguage,
      });
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      res.setHeader('Vary', 'Accept-Language');
      res.setHeader(
        'Cache-Control',
        metadata.isProtectedOrUnavailable
          ? 'private, no-store, max-age=0'
          : 'public, max-age=60, stale-while-revalidate=300'
      );
      res.json({ metadata });
    } catch {
      res.status(500).json({ error: 'Unable to load preview metadata.' });
    }
  });

  app.get('/api/public/share/:token/og-image', async (req, res) => {
    const limit = await checkRateLimitShared(
      `social-share-og:${getClientIp(req)}`,
      90,
      15 * 60 * 1000,
      { failClosed: true }
    );
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).send('Too many requests');
      return;
    }

    try {
      const queryLang = typeof req.query.lang === 'string' ? req.query.lang : null;
      const acceptLanguage =
        typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : null;
      const { buffer, isPublic } = await socialSharing.renderShareOgImageWithMeta(
        (req.params.token || '').trim(),
        { queryLang, acceptLanguage }
      );
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      res.setHeader('Vary', 'Accept-Language');
      res.setHeader(
        'Cache-Control',
        isPublic
          ? 'public, max-age=300, stale-while-revalidate=600'
          : 'private, no-store, max-age=0'
      );
      res.send(buffer);
    } catch {
      res.status(500).send('Unable to generate preview card');
    }
  });

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  return app;
}
