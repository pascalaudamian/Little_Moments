import fs from 'node:fs';
import path from 'node:path';
import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  resolvePersistentDataDir,
  resolveS3Config,
  type S3StorageConfig,
} from './env.ts';
import { getContentTypeFromPath } from './images.ts';
import { signVolumeObjectUrl } from './security.ts';

export interface StorageObjectListItem {
  id: string | null;
  name: string;
  metadata?: { size?: number; mimetype?: string };
}

export interface StorageBucketInfo {
  id: string;
  name: string;
  public: boolean;
  file_size_limit?: number;
  allowed_mime_types?: string[];
}

export function sanitizeObjectKey(rawPath: string): string {
  const normalized = String(rawPath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
  if (!normalized || normalized.includes('\0')) {
    throw new Error('Invalid storage object path.');
  }
  const segments = normalized.split('/');
  if (segments.some((s) => !s || s === '.' || s === '..')) {
    throw new Error('Invalid storage object path traversal attempt.');
  }
  return normalized;
}

export function resolveSafeVolumeStoragePath(bucket: string, storagePath: string): string {
  const safeBucket = sanitizeObjectKey(bucket).replace(/\//g, '_');
  const safeKey = sanitizeObjectKey(storagePath);
  const rootDir = path.resolve(resolvePersistentDataDir(), 'storage', safeBucket);
  const abs = path.resolve(rootDir, safeKey);
  if (abs !== rootDir && !abs.startsWith(rootDir + path.sep)) {
    throw new Error('Invalid persistent volume storage path.');
  }
  return abs;
}

let cachedS3Client: { key: string; client: S3Client; config: S3StorageConfig } | null = null;

function getS3Client(): { client: S3Client; config: S3StorageConfig } | null {
  const cfg = resolveS3Config();
  if (!cfg) return null;
  const cacheKey = `${cfg.endpoint}|${cfg.region}|${cfg.bucket}|${cfg.accessKeyId}|${cfg.forcePathStyle}`;
  if (cachedS3Client && cachedS3Client.key === cacheKey) {
    return { client: cachedS3Client.client, config: cachedS3Client.config };
  }
  const client = new S3Client({
    region: cfg.region,
    ...(cfg.endpoint ? { endpoint: cfg.endpoint } : {}),
    forcePathStyle: cfg.forcePathStyle,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  cachedS3Client = { key: cacheKey, client, config: cfg };
  return { client, config: cfg };
}

function buildS3Key(logicalBucket: string, objectPath: string, configuredBucket: string): string {
  const safeKey = sanitizeObjectKey(objectPath);
  // Namespace logical buckets cleanly inside single configured S3 bucket if names differ
  if (logicalBucket && logicalBucket !== configuredBucket) {
    return `${sanitizeObjectKey(logicalBucket)}/${safeKey}`;
  }
  return safeKey;
}

async function streamBodyToBuffer(body: unknown): Promise<Buffer> {
  if (!body) return Buffer.alloc(0);
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body);
  const withTransform = body as { transformToByteArray?: () => Promise<Uint8Array> };
  if (typeof withTransform.transformToByteArray === 'function') {
    const arr = await withTransform.transformToByteArray();
    return Buffer.from(arr);
  }
  const chunks: Buffer[] = [];
  for await (const chunk of body as AsyncIterable<Uint8Array | string>) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export interface StorageObjectHeadInfo {
  exists: boolean;
  sizeBytes: number;
  contentType?: string;
  etag?: string;
}

export interface StorageRecursiveObjectItem {
  path: string;
  sizeBytes: number;
  contentType?: string;
  etag?: string;
}

export function resolveSafeLegacyUploadPath(relPath: string): string {
  const safeKey = sanitizeObjectKey(relPath);
  const rootDir = path.resolve(resolvePersistentDataDir(), 'uploads');
  const abs = path.resolve(rootDir, safeKey);
  if (abs !== rootDir && !abs.startsWith(rootDir + path.sep)) {
    throw new Error('Invalid local upload path.');
  }
  return abs;
}

function walkDirectoryRecursive(
  baseDir: string,
  subDir: string,
  out: StorageRecursiveObjectItem[],
  maxObjects = 100000
): void {
  if (out.length >= maxObjects) return;
  const currentDir = subDir ? path.join(baseDir, subDir) : baseDir;
  if (!fs.existsSync(currentDir)) return;
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const ent of entries) {
    if (out.length >= maxObjects) break;
    if (ent.isSymbolicLink()) continue;
    const rel = subDir ? `${subDir}/${ent.name}` : ent.name;
    const fullPath = path.join(baseDir, rel);
    if (ent.isDirectory()) {
      walkDirectoryRecursive(baseDir, rel, out, maxObjects);
    } else if (ent.isFile()) {
      const stat = fs.statSync(fullPath);
      out.push({
        path: rel.replace(/\\/g, '/'),
        sizeBytes: stat.size,
        contentType: getContentTypeFromPath(rel),
      });
    }
  }
}

export function listLocalUploadFallbackObjects(prefix = ''): StorageRecursiveObjectItem[] {
  const uploadsRoot = path.resolve(resolvePersistentDataDir(), 'uploads');
  if (!fs.existsSync(uploadsRoot)) return [];
  const cleanPrefix = prefix ? sanitizeObjectKey(prefix) : '';
  const all: StorageRecursiveObjectItem[] = [];
  walkDirectoryRecursive(uploadsRoot, cleanPrefix, all);
  return all;
}

export async function statStoredObjectBytes(
  bucket: string,
  objectPath: string
): Promise<StorageObjectHeadInfo> {
  const safeKey = sanitizeObjectKey(objectPath);
  const adapter = createRailwayObjectStorageAdapter();
  const head = await adapter.from(bucket).headObject(safeKey);
  if (head.data?.exists) {
    return head.data;
  }
  // Check local fallback uploads directory in non-S3 local mode
  if (!getS3Client()) {
    try {
      const legacyPath = resolveSafeLegacyUploadPath(safeKey);
      if (fs.existsSync(legacyPath)) {
        const st = fs.statSync(legacyPath);
        if (st.isFile()) {
          return {
            exists: true,
            sizeBytes: st.size,
            contentType: getContentTypeFromPath(safeKey),
          };
        }
      }
    } catch {
      // ignore invalid legacy paths
    }
  }
  return { exists: false, sizeBytes: 0 };
}

export function createRailwayObjectStorageAdapter() {
  return {
    async getBucket(bucket: string): Promise<{ data: StorageBucketInfo | null; error: { message: string } | null }> {
      const s3 = getS3Client();
      if (s3) {
        try {
          await s3.client.send(new HeadBucketCommand({ Bucket: s3.config.bucket }));
          return {
            data: {
              id: bucket,
              name: bucket,
              public: false,
              file_size_limit: 52428800,
            },
            error: null,
          };
        } catch (err) {
          return { data: null, error: { message: (err as Error).message } };
        }
      }

      const dir = path.resolve(resolvePersistentDataDir(), 'storage', sanitizeObjectKey(bucket));
      if (!fs.existsSync(dir)) {
        return { data: null, error: null };
      }
      return {
        data: {
          id: bucket,
          name: bucket,
          public: false,
          file_size_limit: 52428800,
        },
        error: null,
      };
    },

    async createBucket(
      bucket: string,
      _options?: Record<string, unknown>
    ): Promise<{ data: StorageBucketInfo | null; error: { message: string } | null }> {
      const s3 = getS3Client();
      if (s3) {
        try {
          await s3.client.send(new HeadBucketCommand({ Bucket: s3.config.bucket }));
        } catch {
          try {
            await s3.client.send(new CreateBucketCommand({ Bucket: s3.config.bucket }));
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        }
        return { data: { id: bucket, name: bucket, public: false, file_size_limit: 52428800 }, error: null };
      }

      const dir = path.resolve(resolvePersistentDataDir(), 'storage', sanitizeObjectKey(bucket));
      fs.mkdirSync(dir, { recursive: true });
      return { data: { id: bucket, name: bucket, public: false, file_size_limit: 52428800 }, error: null };
    },

    async updateBucket(
      bucket: string,
      _options?: Record<string, unknown>
    ): Promise<{ data: StorageBucketInfo | null; error: { message: string } | null }> {
      return {
        data: { id: bucket, name: bucket, public: false, file_size_limit: 52428800 },
        error: null,
      };
    },

    from(bucket: string) {
      return {
        async upload(
          objectPath: string,
          data: Buffer | Uint8Array | Blob | string,
          options?: { contentType?: string; upsert?: boolean; cacheControl?: string }
        ): Promise<{ data: { path: string } | null; error: { message: string } | null }> {
          try {
            const safeKey = sanitizeObjectKey(objectPath);
            let buf: Buffer;
            if (Buffer.isBuffer(data)) {
              buf = data;
            } else if (data instanceof Uint8Array) {
              buf = Buffer.from(data);
            } else if (typeof Blob !== 'undefined' && data instanceof Blob) {
              buf = Buffer.from(await data.arrayBuffer());
            } else {
              buf = Buffer.from(String(data));
            }
            const contentType = options?.contentType || getContentTypeFromPath(safeKey);

            const s3 = getS3Client();
            if (s3) {
              const key = buildS3Key(bucket, safeKey, s3.config.bucket);
              if (options?.upsert === false) {
                try {
                  await s3.client.send(new HeadObjectCommand({ Bucket: s3.config.bucket, Key: key }));
                  return { data: null, error: { message: 'The resource already exists' } };
                } catch {
                  // Object does not exist yet — proceed
                }
              }
              await s3.client.send(
                new PutObjectCommand({
                  Bucket: s3.config.bucket,
                  Key: key,
                  Body: buf,
                  ContentType: contentType,
                  CacheControl: options?.cacheControl ? `max-age=${options.cacheControl}` : 'private, max-age=0',
                })
              );
              return { data: { path: safeKey }, error: null };
            }

            const abs = resolveSafeVolumeStoragePath(bucket, safeKey);
            if (options?.upsert === false && fs.existsSync(abs)) {
              return { data: null, error: { message: 'The resource already exists' } };
            }
            fs.mkdirSync(path.dirname(abs), { recursive: true });
            fs.writeFileSync(abs, buf);
            return { data: { path: safeKey }, error: null };
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        },

        async headObject(
          objectPath: string
        ): Promise<{ data: StorageObjectHeadInfo | null; error: { message: string } | null }> {
          try {
            const safeKey = sanitizeObjectKey(objectPath);
            const s3 = getS3Client();
            if (s3) {
              const key = buildS3Key(bucket, safeKey, s3.config.bucket);
              try {
                const res = await s3.client.send(
                  new HeadObjectCommand({ Bucket: s3.config.bucket, Key: key })
                );
                return {
                  data: {
                    exists: true,
                    sizeBytes: Number(res.ContentLength || 0),
                    contentType: res.ContentType || getContentTypeFromPath(safeKey),
                    etag: res.ETag || undefined,
                  },
                  error: null,
                };
              } catch (err) {
                const meta = err as { $metadata?: { httpStatusCode?: number }; name?: string };
                if (meta?.$metadata?.httpStatusCode === 404 || meta?.name === 'NotFound') {
                  return { data: { exists: false, sizeBytes: 0 }, error: null };
                }
                return { data: null, error: { message: (err as Error).message } };
              }
            }

            const abs = resolveSafeVolumeStoragePath(bucket, safeKey);
            if (!fs.existsSync(abs)) {
              return { data: { exists: false, sizeBytes: 0 }, error: null };
            }
            const stat = fs.statSync(abs);
            if (!stat.isFile()) {
              return { data: { exists: false, sizeBytes: 0 }, error: null };
            }
            return {
              data: {
                exists: true,
                sizeBytes: stat.size,
                contentType: getContentTypeFromPath(safeKey),
              },
              error: null,
            };
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        },

        async downloadRange(
          objectPath: string,
          start = 0,
          end = 65535
        ): Promise<{ data: Buffer | null; error: { message: string } | null }> {
          try {
            const safeKey = sanitizeObjectKey(objectPath);
            const safeStart = Math.max(0, Math.floor(start));
            const safeEnd = Math.max(safeStart, Math.floor(end));
            const s3 = getS3Client();
            if (s3) {
              const key = buildS3Key(bucket, safeKey, s3.config.bucket);
              const res = await s3.client.send(
                new GetObjectCommand({
                  Bucket: s3.config.bucket,
                  Key: key,
                  Range: `bytes=${safeStart}-${safeEnd}`,
                })
              );
              const buf = await streamBodyToBuffer(res.Body);
              return { data: buf, error: null };
            }

            const abs = resolveSafeVolumeStoragePath(bucket, safeKey);
            if (!fs.existsSync(abs)) {
              return { data: null, error: { message: 'Object not found' } };
            }
            const fd = fs.openSync(abs, 'r');
            try {
              const stat = fs.fstatSync(fd);
              const length = Math.max(0, Math.min(safeEnd - safeStart + 1, stat.size - safeStart));
              const buf = Buffer.alloc(length);
              if (length > 0) {
                fs.readSync(fd, buf, 0, length, safeStart);
              }
              return { data: buf, error: null };
            } finally {
              fs.closeSync(fd);
            }
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        },

        async download(
          objectPath: string
        ): Promise<{ data: Blob | null; error: { message: string } | null }> {
          try {
            const safeKey = sanitizeObjectKey(objectPath);
            const s3 = getS3Client();
            if (s3) {
              const key = buildS3Key(bucket, safeKey, s3.config.bucket);
              const res = await s3.client.send(new GetObjectCommand({ Bucket: s3.config.bucket, Key: key }));
              const buf = await streamBodyToBuffer(res.Body);
              return {
                data: new Blob([new Uint8Array(buf)], {
                  type: res.ContentType || getContentTypeFromPath(safeKey),
                }),
                error: null,
              };
            }

            const abs = resolveSafeVolumeStoragePath(bucket, safeKey);
            if (!fs.existsSync(abs)) {
              return { data: null, error: { message: 'Object not found' } };
            }
            const buf = fs.readFileSync(abs);
            return {
              data: new Blob([new Uint8Array(buf)], { type: getContentTypeFromPath(safeKey) }),
              error: null,
            };
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        },

        async remove(
          paths: string[]
        ): Promise<{ data: Array<{ name: string }> | null; error: { message: string } | null }> {
          try {
            const cleaned = (paths || []).filter(Boolean).map((p) => sanitizeObjectKey(p));
            if (cleaned.length === 0) return { data: [], error: null };

            const s3 = getS3Client();
            if (s3) {
              await s3.client.send(
                new DeleteObjectsCommand({
                  Bucket: s3.config.bucket,
                  Delete: {
                    Objects: cleaned.map((p) => ({
                      Key: buildS3Key(bucket, p, s3.config.bucket),
                    })),
                    Quiet: true,
                  },
                })
              );
              return { data: cleaned.map((name) => ({ name })), error: null };
            }

            for (const p of cleaned) {
              const abs = resolveSafeVolumeStoragePath(bucket, p);
              if (fs.existsSync(abs)) fs.unlinkSync(abs);
            }
            return { data: cleaned.map((name) => ({ name })), error: null };
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        },

        async list(
          prefix = '',
          opts?: { limit?: number }
        ): Promise<{ data: StorageObjectListItem[] | null; error: { message: string } | null }> {
          try {
            const cleanPrefix = prefix ? sanitizeObjectKey(prefix) : '';
            const limit = Math.min(Math.max(opts?.limit ?? 100, 1), 1000);
            const s3 = getS3Client();
            if (s3) {
              const basePrefix =
                bucket && bucket !== s3.config.bucket ? `${sanitizeObjectKey(bucket)}/` : '';
              const fullPrefix = `${basePrefix}${cleanPrefix ? `${cleanPrefix.replace(/\/$/, '')}/` : ''}`;
              const out = await s3.client.send(
                new ListObjectsV2Command({
                  Bucket: s3.config.bucket,
                  Prefix: fullPrefix || undefined,
                  Delimiter: '/',
                  MaxKeys: limit,
                })
              );
              const items: StorageObjectListItem[] = [];
              for (const cp of out.CommonPrefixes || []) {
                const raw = (cp.Prefix || '').slice(fullPrefix.length).replace(/\/$/, '');
                if (raw) items.push({ id: null, name: raw });
              }
              for (const obj of out.Contents || []) {
                const raw = (obj.Key || '').slice(fullPrefix.length);
                if (raw) {
                  items.push({
                    id: obj.ETag || raw,
                    name: raw,
                    metadata: { size: obj.Size || 0 },
                  });
                }
              }
              return { data: items.slice(0, limit), error: null };
            }

            const rootDir = cleanPrefix
              ? resolveSafeVolumeStoragePath(bucket, cleanPrefix)
              : path.resolve(resolvePersistentDataDir(), 'storage', sanitizeObjectKey(bucket));
            if (!fs.existsSync(rootDir)) return { data: [], error: null };
            const entries = fs.readdirSync(rootDir, { withFileTypes: true }).slice(0, limit);
            return {
              data: entries.map((ent) => {
                if (ent.isDirectory()) return { id: null, name: ent.name };
                const stat = fs.statSync(path.join(rootDir, ent.name));
                return {
                  id: ent.name,
                  name: ent.name,
                  metadata: { size: stat.size, mimetype: getContentTypeFromPath(ent.name) },
                };
              }),
              error: null,
            };
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        },

        async listAllObjects(
          prefix = '',
          opts?: { maxObjects?: number }
        ): Promise<{ data: StorageRecursiveObjectItem[] | null; error: { message: string } | null }> {
          try {
            const cleanPrefix = prefix ? sanitizeObjectKey(prefix) : '';
            const maxObjects = Math.min(Math.max(opts?.maxObjects ?? 100000, 1), 500000);
            const s3 = getS3Client();
            if (s3) {
              const basePrefix =
                bucket && bucket !== s3.config.bucket ? `${sanitizeObjectKey(bucket)}/` : '';
              const fullPrefix = `${basePrefix}${cleanPrefix ? `${cleanPrefix.replace(/\/$/, '')}/` : ''}`;
              const outItems: StorageRecursiveObjectItem[] = [];
              let continuationToken: string | undefined = undefined;
              do {
                const res: ListObjectsV2CommandOutput = await s3.client.send(
                  new ListObjectsV2Command({
                    Bucket: s3.config.bucket,
                    Prefix: fullPrefix || undefined,
                    MaxKeys: Math.min(1000, maxObjects - outItems.length),
                    ...(continuationToken ? { ContinuationToken: continuationToken } : {}),
                  })
                );
                for (const obj of res.Contents || []) {
                  const key = obj.Key || '';
                  if (!key || key.endsWith('/')) continue;
                  const relPath = basePrefix && key.startsWith(basePrefix) ? key.slice(basePrefix.length) : key;
                  outItems.push({
                    path: relPath,
                    sizeBytes: Number(obj.Size || 0),
                    contentType: getContentTypeFromPath(relPath),
                    etag: obj.ETag || undefined,
                  });
                  if (outItems.length >= maxObjects) break;
                }
                continuationToken =
                  res.IsTruncated && res.NextContinuationToken && outItems.length < maxObjects
                    ? res.NextContinuationToken
                    : undefined;
              } while (continuationToken);
              return { data: outItems, error: null };
            }

            const bucketRoot = path.resolve(
              resolvePersistentDataDir(),
              'storage',
              sanitizeObjectKey(bucket).replace(/\//g, '_')
            );
            const allItems: StorageRecursiveObjectItem[] = [];
            walkDirectoryRecursive(bucketRoot, cleanPrefix, allItems, maxObjects);
            return { data: allItems, error: null };
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        },

        async createSignedUrl(
          objectPath: string,
          expiresIn = 900
        ): Promise<{ data: { signedUrl: string } | null; error: { message: string } | null }> {
          try {
            const safeKey = sanitizeObjectKey(objectPath);
            const ttl = Math.min(Math.max(Number(expiresIn) || 900, 30), 86400);
            const s3 = getS3Client();
            if (s3) {
              const key = buildS3Key(bucket, safeKey, s3.config.bucket);
              const cmd = new GetObjectCommand({
                Bucket: s3.config.bucket,
                Key: key,
                ResponseContentType: getContentTypeFromPath(safeKey),
              });
              const signedUrl = await getSignedUrl(s3.client, cmd, { expiresIn: ttl });
              return { data: { signedUrl }, error: null };
            }

            const signedUrl = signVolumeObjectUrl(bucket, safeKey, ttl);
            return { data: { signedUrl }, error: null };
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        },

        async createSignedUploadUrl(
          objectPath: string
        ): Promise<{ data: { signedUrl: string; path: string; token: string } | null; error: { message: string } | null }> {
          try {
            const safeKey = sanitizeObjectKey(objectPath);
            const s3 = getS3Client();
            if (!s3 || !s3.config.directUploadEnabled) {
              // Fall back cleanly to server-side multipart upload (/api/media/upload)
              return { data: null, error: { message: 'Direct S3 presigned upload not enabled.' } };
            }
            const key = buildS3Key(bucket, safeKey, s3.config.bucket);
            const cmd = new PutObjectCommand({
              Bucket: s3.config.bucket,
              Key: key,
              ContentType: getContentTypeFromPath(safeKey),
            });
            const signedUrl = await getSignedUrl(s3.client, cmd, { expiresIn: 300 });
            return { data: { signedUrl, path: safeKey, token: '' }, error: null };
          } catch (err) {
            return { data: null, error: { message: (err as Error).message } };
          }
        },
      };
    },
  };
}
