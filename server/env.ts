import fs from 'node:fs';
import path from 'node:path';

export interface S3StorageConfig {
  bucket: string;
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
  directUploadEnabled: boolean;
}

export type RuntimeStorageMode = 'supabase' | 's3' | 'volume' | 'local';

export function cleanEnv(value: string | undefined | null): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (
    lower === 'null' ||
    lower === 'undefined' ||
    lower === 'none' ||
    lower === 'nil' ||
    lower === 'n/a'
  ) {
    return '';
  }
  return trimmed;
}

export function isValidHttpUrl(candidate: string): boolean {
  if (!candidate) return false;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return Boolean(host) && host !== 'null' && host !== 'undefined' && host !== 'base';
  } catch {
    return false;
  }
}

export function resolveSupabaseUrl(): string {
  const candidates = [
    process.env.SUPABASE_URL,
    process.env.VITE_SUPABASE_URL,
    process.env.NEXT_PUBLIC_ADVENT_SUPABASE_URL,
    process.env.ADVENT_SUPABASE_URL,
  ];
  for (const raw of candidates) {
    const cleaned = cleanEnv(raw);
    if (cleaned && isValidHttpUrl(cleaned)) {
      return cleaned;
    }
  }
  const projectRef = cleanEnv(process.env.ADVENT_SUPABASE_PROJECT_REF);
  if (projectRef && /^[a-z0-9-]+$/i.test(projectRef)) {
    const derived = `https://${projectRef}.supabase.co`;
    if (isValidHttpUrl(derived)) {
      return derived;
    }
  }
  return '';
}

export function resolveSupabaseAnonKey(): string {
  const candidates = [
    process.env.SUPABASE_ANON_KEY,
    process.env.VITE_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_ADVENT_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_ADVENT_SUPABASE_PUBLISHABLE_KEY,
    process.env.ADVENT_SUPABASE_PUBLISHABLE_KEY,
    process.env.ADVENT_SUPABASE_ANON_KEY,
  ];
  for (const raw of candidates) {
    const cleaned = cleanEnv(raw);
    if (cleaned) return cleaned;
  }
  return '';
}

export function resolveSupabaseServiceKey(): string {
  const candidates = [
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.ADVENT_SUPABASE_SERVICE_ROLE_KEY,
    process.env.ADVENT_SUPABASE_SECRET_KEY,
  ];
  for (const raw of candidates) {
    const cleaned = cleanEnv(raw);
    if (cleaned) return cleaned;
  }
  return '';
}

export function isSupabaseApiConfigured(): boolean {
  return Boolean(resolveSupabaseUrl() && resolveSupabaseServiceKey());
}

export function resolveJwtSecret(): string {
  const candidates = [
    process.env.SESSION_SECRET,
    process.env.SUPABASE_JWT_SECRET,
    process.env.ADVENT_SUPABASE_JWT_SECRET,
  ];
  for (const raw of candidates) {
    const cleaned = cleanEnv(raw);
    if (cleaned) return cleaned;
  }
  return '';
}

export function isValidPostgresConnectionString(candidate: string): boolean {
  if (!candidate || !/^(postgres|postgresql):\/\//i.test(candidate)) {
    return false;
  }
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    return Boolean(host) && host !== 'base' && host !== 'null' && host !== 'undefined';
  } catch {
    return false;
  }
}

export function resolvePostgresConnectionString(): string | null {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.DATABASE_PRIVATE_URL,
    process.env.SUPABASE_DB_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.ADVENT_POSTGRES_URL_NON_POOLING,
    process.env.ADVENT_POSTGRES_URL,
    process.env.ADVENT_POSTGRES_PRISMA_URL,
  ];
  for (const raw of candidates) {
    const cleaned = cleanEnv(raw);
    if (isValidPostgresConnectionString(cleaned)) {
      return cleaned;
    }
  }

  const host = cleanEnv(
    process.env.PGHOST ||
      process.env.POSTGRES_HOST ||
      process.env.ADVENT_POSTGRES_POOLER_HOST ||
      process.env.ADVENT_POSTGRES_HOST
  );
  const password = cleanEnv(
    process.env.PGPASSWORD || process.env.POSTGRES_PASSWORD || process.env.ADVENT_POSTGRES_PASSWORD
  );
  const user =
    cleanEnv(process.env.PGUSER || process.env.POSTGRES_USER || process.env.ADVENT_POSTGRES_USER) ||
    'postgres';
  const database =
    cleanEnv(
      process.env.PGDATABASE ||
        process.env.POSTGRES_DATABASE ||
        process.env.POSTGRES_DB ||
        process.env.ADVENT_POSTGRES_DATABASE
    ) || 'postgres';
  const rawPort = cleanEnv(
    process.env.PGPORT || process.env.POSTGRES_PORT || process.env.ADVENT_POSTGRES_PORT
  );
  const port = /^\d+$/.test(rawPort) ? rawPort : '5432';
  const explicitSsl = cleanEnv(process.env.POSTGRES_SSL_MODE).toLowerCase();

  const hostLower = host.toLowerCase();
  if (host && password && hostLower !== 'base' && !/[\s/@]/.test(host)) {
    const isInternalOrLocal =
      hostLower === 'localhost' ||
      hostLower === '127.0.0.1' ||
      hostLower === 'db' ||
      hostLower === 'supabase-db' ||
      hostLower.endsWith('.railway.internal') ||
      hostLower.endsWith('.internal') ||
      hostLower.endsWith('.local');
    const sslMode = explicitSsl || (isInternalOrLocal ? 'disable' : 'require');
    return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(database)}?sslmode=${encodeURIComponent(sslMode)}`;
  }
  return null;
}

const unreachableInternalHosts = new Set<string>();

export function isAiStudioOrCloudRunRuntime(): boolean {
  return Boolean(
    cleanEnv(process.env.APPLET_ID) ||
      cleanEnv(process.env.K_SERVICE) ||
      cleanEnv(process.env.K_REVISION)
  );
}

export function isInternalRailwayHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  return lower === 'postgres.railway.internal' || lower.endsWith('.railway.internal');
}

export function markInternalPostgresHostUnreachable(hostname: string): void {
  const normalized = hostname.trim().toLowerCase();
  if (normalized) {
    unreachableInternalHosts.add(normalized);
  }
}

export function resolveActivePostgresConnectionString(): string | null {
  const connStr = resolvePostgresConnectionString();
  if (!connStr) return null;
  try {
    const parsed = new URL(connStr);
    const host = parsed.hostname.toLowerCase();
    if (
      isInternalRailwayHost(host) &&
      (isAiStudioOrCloudRunRuntime() || unreachableInternalHosts.has(host))
    ) {
      return null;
    }
  } catch {
    return null;
  }
  return connStr;
}

export function resolvePostgresSslOption(connStr: string): false | { rejectUnauthorized: boolean } {
  const modeEnv = cleanEnv(process.env.POSTGRES_SSL_MODE).toLowerCase();
  if (modeEnv === 'disable' || modeEnv === 'false' || modeEnv === 'off') {
    return false;
  }
  if (modeEnv === 'verify-full' || modeEnv === 'verify-ca' || modeEnv === 'strict') {
    return { rejectUnauthorized: true };
  }
  if (modeEnv === 'require' || modeEnv === 'no-verify' || modeEnv === 'prefer') {
    return { rejectUnauthorized: false };
  }

  try {
    const parsed = new URL(connStr);
    const param = (parsed.searchParams.get('sslmode') || '').toLowerCase();
    if (param === 'disable') return false;
    if (param === 'verify-full' || param === 'verify-ca') return { rejectUnauthorized: true };
    const host = parsed.hostname.toLowerCase();
    if (
      !param &&
      (host === 'localhost' ||
        host === '127.0.0.1' ||
        host === 'db' ||
        host === 'supabase-db' ||
        host.endsWith('.railway.internal') ||
        host.endsWith('.internal'))
    ) {
      return false;
    }
  } catch {
    // Fallback below
  }
  return { rejectUnauthorized: false };
}

export function resolveActiveRailwayVolumeMount(): string {
  const railwayMount = cleanEnv(process.env.RAILWAY_VOLUME_MOUNT_PATH);
  if (!railwayMount) return '';
  if (
    isAiStudioOrCloudRunRuntime() &&
    Boolean(cleanEnv(process.env.RAILWAY_SERVICE_ID)) &&
    !fs.existsSync(railwayMount)
  ) {
    return '';
  }
  return railwayMount;
}

export function resolvePersistentDataDir(): string {
  const explicit = cleanEnv(process.env.LITTLE_MOMENTS_DATA_DIR);
  if (explicit) return path.resolve(explicit);

  const railwayMount = resolveActiveRailwayVolumeMount();
  if (railwayMount) {
    return path.resolve(railwayMount, 'little-moments');
  }

  return path.resolve(process.cwd(), '.data');
}

export function hasPersistentVolumeConfigured(): boolean {
  return Boolean(
    resolveActiveRailwayVolumeMount() ||
      cleanEnv(process.env.LITTLE_MOMENTS_DATA_DIR)
  );
}

export function resolveS3Config(): S3StorageConfig | null {
  const bucket =
    cleanEnv(process.env.S3_BUCKET) ||
    cleanEnv(process.env.RAILWAY_BUCKET_NAME) ||
    cleanEnv(process.env.AWS_S3_BUCKET);
  const accessKeyId =
    cleanEnv(process.env.S3_ACCESS_KEY_ID) ||
    cleanEnv(process.env.RAILWAY_BUCKET_ACCESS_KEY_ID) ||
    cleanEnv(process.env.AWS_ACCESS_KEY_ID);
  const secretAccessKey =
    cleanEnv(process.env.S3_SECRET_ACCESS_KEY) ||
    cleanEnv(process.env.RAILWAY_BUCKET_SECRET_ACCESS_KEY) ||
    cleanEnv(process.env.AWS_SECRET_ACCESS_KEY);

  if (!bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  const endpoint =
    cleanEnv(process.env.S3_ENDPOINT) || cleanEnv(process.env.RAILWAY_BUCKET_ENDPOINT) || '';
  if (endpoint && !isValidHttpUrl(endpoint)) {
    return null;
  }

  const region =
    cleanEnv(process.env.S3_REGION) ||
    cleanEnv(process.env.RAILWAY_BUCKET_REGION) ||
    cleanEnv(process.env.AWS_REGION) ||
    'auto';

  const forcePathStyleRaw = cleanEnv(process.env.S3_FORCE_PATH_STYLE).toLowerCase();
  const forcePathStyle = forcePathStyleRaw === 'true' || Boolean(endpoint);
  const directUploadEnabled =
    cleanEnv(process.env.S3_DIRECT_UPLOAD_ENABLED).toLowerCase() === 'true';

  return {
    bucket,
    endpoint,
    region,
    accessKeyId,
    secretAccessKey,
    forcePathStyle,
    directUploadEnabled,
  };
}

export function resolveRuntimeStorageMode(): RuntimeStorageMode {
  if (isSupabaseApiConfigured()) return 'supabase';
  if (resolveS3Config()) return 's3';
  const railwayMount = resolveActiveRailwayVolumeMount();
  if (
    railwayMount ||
    (resolveActivePostgresConnectionString() && hasPersistentVolumeConfigured())
  ) {
    return 'volume';
  }
  return 'local';
}
