import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { resolveJwtSecret, resolvePersistentDataDir, resolveSupabaseServiceKey } from './env.ts';

let cachedFallbackSecret: string | null = null;

function getSigningSecret(): string {
  const explicit = resolveJwtSecret();
  if (explicit) return explicit;

  if (cachedFallbackSecret) return cachedFallbackSecret;

  const serviceSeed = resolveSupabaseServiceKey();
  if (serviceSeed) {
    cachedFallbackSecret = crypto
      .createHmac('sha256', serviceSeed)
      .update('24-little-moments-session-signing-key-v1')
      .digest('hex');
    return cachedFallbackSecret;
  }

  if (process.env.NODE_ENV === 'production') {
    console.warn(
      '[security] SESSION_SECRET or SUPABASE_JWT_SECRET is not set in production; sessions will rotate if container restarts without a persistent volume.'
    );
  }

  const secretDir = resolvePersistentDataDir();
  const secretFile = path.join(secretDir, '.session_secret');
  try {
    if (fs.existsSync(secretFile)) {
      const saved = fs.readFileSync(secretFile, 'utf8').trim();
      if (saved.length >= 32) {
        cachedFallbackSecret = saved;
        return cachedFallbackSecret;
      }
    }
    if (!fs.existsSync(secretDir)) fs.mkdirSync(secretDir, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    cachedFallbackSecret = generated;
    return cachedFallbackSecret;
  } catch {
    cachedFallbackSecret = crypto.randomBytes(32).toString('hex');
    return cachedFallbackSecret;
  }
}

export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export interface TokenPayload {
  sub: string;
  role: 'admin' | 'parent' | 'editor' | 'family_member' | 'family';
  email?: string;
  fullName?: string;
  calendarId?: string;
  memoryWallId?: string;
  experienceId?: string;
  invitationId?: string;
  memberId?: string;
  jti?: string;
  iatMs?: number;
  exp: number;
}

export function signToken(
  payload: Omit<TokenPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 7,
  minIatMs?: number
): string {
  const nowMs = Date.now();
  const effectiveIatMs = minIatMs && minIatMs > nowMs ? minIatMs : nowMs;
  const fullPayload: TokenPayload = {
    ...payload,
    jti: payload.jti || crypto.randomBytes(16).toString('hex'),
    iatMs: payload.iatMs ?? effectiveIatMs,
    exp: Math.floor(nowMs / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  try {
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function signMediaUrl(
  dayId: string,
  variant: 'full' | 'thumb' | 'original',
  storagePath: string,
  scope: 'public' | 'admin',
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const message = `${dayId}:${variant}:${storagePath}:${scope}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  return `/api/media/${encodeURIComponent(dayId)}/${variant}?exp=${exp}&scope=${scope}&sig=${sig}`;
}

export function verifyMediaSignature(
  dayId: string,
  variant: 'full' | 'thumb' | 'original',
  storagePath: string,
  scope: 'public' | 'admin',
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const message = `${dayId}:${variant}:${storagePath}:${scope}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export function signMediaVariantUrl(
  dayId: string,
  tier: string,
  format: 'avif' | 'webp' | 'fallback',
  storagePath: string,
  scope: 'public' | 'admin',
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const message = `mv:${dayId}:${tier}:${format}:${storagePath}:${scope}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  return `/api/media-variant/${encodeURIComponent(dayId)}/${encodeURIComponent(tier)}/${format}?exp=${exp}&scope=${scope}&sig=${sig}`;
}

export function verifyMediaVariantSignature(
  dayId: string,
  tier: string,
  format: 'avif' | 'webp' | 'fallback',
  storagePath: string,
  scope: 'public' | 'admin',
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const message = `mv:${dayId}:${tier}:${format}:${storagePath}:${scope}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export type BackgroundMediaVariant =
  | 'desktop-webp'
  | 'desktop-fallback'
  | 'desktop-mobile'
  | 'mobile-webp'
  | 'mobile-fallback';

export function signBackgroundMediaUrl(
  calendarId: string,
  variant: BackgroundMediaVariant,
  storagePath: string,
  scope: 'public' | 'admin',
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const message = `bg:${calendarId}:${variant}:${storagePath}:${scope}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  return `/api/bg-media/${encodeURIComponent(calendarId)}/${variant}?exp=${exp}&scope=${scope}&sig=${sig}`;
}

export function verifyBackgroundMediaSignature(
  calendarId: string,
  variant: BackgroundMediaVariant,
  storagePath: string,
  scope: 'public' | 'admin',
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const message = `bg:${calendarId}:${variant}:${storagePath}:${scope}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export function signMemoryWallEntryMediaUrl(
  wallId: string,
  entryId: string,
  variant: 'full' | 'thumb' | 'original',
  storagePath: string,
  scope: 'public' | 'admin',
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const message = `mw:${wallId}:${entryId}:${variant}:${storagePath}:${scope}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  return `/api/media/memory-wall/${encodeURIComponent(wallId)}/${encodeURIComponent(entryId)}/${variant}?exp=${exp}&scope=${scope}&sig=${sig}`;
}

export function verifyMemoryWallEntryMediaSignature(
  wallId: string,
  entryId: string,
  variant: 'full' | 'thumb' | 'original',
  storagePath: string,
  scope: 'public' | 'admin',
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const message = `mw:${wallId}:${entryId}:${variant}:${storagePath}:${scope}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export function signMemoryWallVariantUrl(
  wallId: string,
  entryId: string,
  tier: string,
  format: 'avif' | 'webp' | 'fallback',
  storagePath: string,
  scope: 'public' | 'admin',
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const message = `mwv:${wallId}:${entryId}:${tier}:${format}:${storagePath}:${scope}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  return `/api/media/memory-wall/${encodeURIComponent(wallId)}/${encodeURIComponent(entryId)}/variant/${encodeURIComponent(tier)}/${format}?exp=${exp}&scope=${scope}&sig=${sig}`;
}

export function verifyMemoryWallVariantSignature(
  wallId: string,
  entryId: string,
  tier: string,
  format: 'avif' | 'webp' | 'fallback',
  storagePath: string,
  scope: 'public' | 'admin',
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const message = `mwv:${wallId}:${entryId}:${tier}:${format}:${storagePath}:${scope}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export function signMemoryWallBgMediaUrl(
  wallId: string,
  variant: BackgroundMediaVariant,
  storagePath: string,
  scope: 'public' | 'admin',
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const message = `mwbg:${wallId}:${variant}:${storagePath}:${scope}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  return `/api/media/memory-wall-bg/${encodeURIComponent(wallId)}/${variant}?exp=${exp}&scope=${scope}&sig=${sig}`;
}

export function verifyMemoryWallBgMediaSignature(
  wallId: string,
  variant: BackgroundMediaVariant,
  storagePath: string,
  scope: 'public' | 'admin',
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const message = `mwbg:${wallId}:${variant}:${storagePath}:${scope}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export function signMediaAssetUrl(
  assetId: string,
  storagePath: string,
  scope: 'public' | 'admin',
  ttlSeconds = 900,
  variant = 'primary'
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const isPrimary = !variant || variant === 'primary';
  const message = isPrimary
    ? `asset:${assetId}:${storagePath}:${scope}:${exp}`
    : `asset:${assetId}:${storagePath}:${scope}:${variant}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  const variantQuery = isPrimary ? '' : `&variant=${encodeURIComponent(variant)}`;
  return `/api/media/asset/${encodeURIComponent(assetId)}?exp=${exp}&scope=${scope}${variantQuery}&sig=${sig}`;
}

export function verifyMediaAssetSignature(
  assetId: string,
  storagePath: string,
  scope: 'public' | 'admin',
  expStr: string,
  sig: string,
  variant = 'primary'
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const isPrimary = !variant || variant === 'primary';
  const message = isPrimary
    ? `asset:${assetId}:${storagePath}:${scope}:${exp}`
    : `asset:${assetId}:${storagePath}:${scope}:${variant}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export function signVolumeObjectUrl(
  bucket: string,
  storagePath: string,
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const message = `vol:${bucket}:${storagePath}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  return `/api/media/volume-object?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(storagePath)}&exp=${exp}&sig=${sig}`;
}

export function verifyVolumeObjectSignature(
  bucket: string,
  storagePath: string,
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const message = `vol:${bucket}:${storagePath}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

function getWeddingTokenAesKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update(`${getSigningSecret()}:wedding-share-token-aes-v1`)
    .digest();
}

export function encryptWeddingShareToken(plainToken: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getWeddingTokenAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainToken, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptWeddingShareToken(ciphertext: string | null | undefined): string | null {
  if (!ciphertext || typeof ciphertext !== 'string') return null;
  const parts = ciphertext.split('.');
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getWeddingTokenAesKey(),
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]);
    return plain.toString('utf8');
  } catch {
    return null;
  }
}

function getSocialShareTokenAesKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update(`${getSigningSecret()}:experience-social-share-token-aes-v1`)
    .digest();
}

export function encryptSocialShareToken(plainToken: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getSocialShareTokenAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainToken, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSocialShareToken(ciphertext: string | null | undefined): string | null {
  if (!ciphertext || typeof ciphertext !== 'string') return null;
  const parts = ciphertext.split('.');
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getSocialShareTokenAesKey(),
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]);
    return plain.toString('utf8');
  } catch {
    return null;
  }
}

export function signSocialShareUnlockToken(tokenHash: string, ttlSeconds = 60 * 60 * 12): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `share-unlock:${tokenHash}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  return `${exp}.${sig}`;
}

export function verifySocialShareUnlockToken(tokenHash: string, unlockToken: string | null | undefined): boolean {
  if (!unlockToken || typeof unlockToken !== 'string') return false;
  const parts = unlockToken.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const payload = `share-unlock:${tokenHash}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export function signWeddingGuestPhotoUrl(
  photoId: string,
  storagePath: string,
  scope: 'public' | 'admin',
  tier = 'original',
  format = 'original',
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const message = `wgphoto:${photoId}:${storagePath}:${scope}:${tier}:${format}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  return `/api/media/wedding-guest/${encodeURIComponent(photoId)}?exp=${exp}&scope=${scope}&tier=${encodeURIComponent(tier)}&format=${encodeURIComponent(format)}&sig=${sig}`;
}

export function verifyWeddingGuestPhotoSignature(
  photoId: string,
  storagePath: string,
  scope: 'public' | 'admin',
  tier: string,
  format: string,
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const message = `wgphoto:${photoId}:${storagePath}:${scope}:${tier}:${format}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export function signWeddingShareCoverUrl(
  experienceId: string,
  storagePath: string,
  tokenHash: string,
  scope: 'public' | 'admin',
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const message = `wgcover:${experienceId}:${storagePath}:${tokenHash}:${scope}:${exp}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  return `/api/media/wedding-cover/${encodeURIComponent(experienceId)}?exp=${exp}&scope=${scope}&sig=${sig}`;
}

export function verifyWeddingShareCoverSignature(
  experienceId: string,
  storagePath: string,
  tokenHash: string,
  scope: 'public' | 'admin',
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const message = `wgcover:${experienceId}:${storagePath}:${tokenHash}:${scope}:${exp}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(message).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

// Sliding-window in-memory rate limiter fallback for local/single-process runs
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, existing);
    return { allowed: false, retryAfterSeconds };
  }

  existing.push(now);
  rateBuckets.set(key, existing);

  // Prevent unbounded growth on long-running servers
  if (rateBuckets.size > 5000) {
    for (const [bucketKey, timestamps] of rateBuckets.entries()) {
      if (timestamps.every((ts) => ts <= cutoff)) {
        rateBuckets.delete(bucketKey);
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export interface SharedRateLimitPool {
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    values?: unknown[]
  ): Promise<{ rows: T[] }>;
}

export interface SharedRateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  backend: 'postgres' | 'memory' | 'fail-closed';
}

let sharedRateLimitPoolOverride: SharedRateLimitPool | null | undefined = undefined;

export function setSharedRateLimitPoolForTests(pool: SharedRateLimitPool | null | undefined): void {
  sharedRateLimitPoolOverride = pool;
}

export async function checkRateLimitShared(
  key: string,
  maxRequests: number,
  windowMs: number,
  options: {
    pool?: SharedRateLimitPool | null;
    failClosed?: boolean;
  } = {}
): Promise<SharedRateLimitResult> {
  let pool: SharedRateLimitPool | null = null;
  if (options.pool !== undefined) {
    pool = options.pool;
  } else if (sharedRateLimitPoolOverride !== undefined) {
    pool = sharedRateLimitPoolOverride;
  } else {
    const { getRailwayPgPool } = await import('./pgBackend.ts');
    pool = getRailwayPgPool();
  }

  if (!pool) {
    const mem = checkRateLimit(key, maxRequests, windowMs);
    return { ...mem, backend: 'memory' };
  }

  try {
    const { consumePostgresRateLimitBucket } = await import('./pgBackend.ts');
    const res = await consumePostgresRateLimitBucket(pool, key, maxRequests, windowMs);
    return {
      allowed: res.allowed,
      retryAfterSeconds: res.retryAfterSeconds,
      backend: 'postgres',
    };
  } catch (err) {
    console.error('[security] Shared PostgreSQL rate limiter error:', (err as Error).message);
    if (options.failClosed !== false) {
      return {
        allowed: false,
        retryAfterSeconds: 30,
        backend: 'fail-closed',
      };
    }
    const strictFallbackMax = Math.max(1, Math.ceil(maxRequests / 2));
    const mem = checkRateLimit(`fallback:${key}`, strictFallbackMax, windowMs);
    return { ...mem, backend: 'memory' };
  }
}
