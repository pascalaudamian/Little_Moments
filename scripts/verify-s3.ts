import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { HeadBucketCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { resolveS3Config } from '../server/env.ts';
import { createRailwayObjectStorageAdapter } from '../server/s3Storage.ts';

dotenv.config({ path: ['.env.development.local', '.env'] });

async function main() {
  const cfg = resolveS3Config();
  if (!cfg) {
    throw new Error(
      'S3 storage credentials are not configured. Set S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY (and S3_ENDPOINT / S3_REGION if applicable).'
    );
  }

  console.log(`1. Probing private S3 bucket "${cfg.bucket}" (endpoint=${cfg.endpoint || 'aws-default'}, region=${cfg.region})...`);
  const adapter = createRailwayObjectStorageAdapter();
  const bucketCheck = await adapter.getBucket(cfg.bucket);
  if (bucketCheck.error || !bucketCheck.data) {
    throw new Error(`Bucket connectivity failed: ${bucketCheck.error?.message || 'Bucket not reachable'}`);
  }
  if (bucketCheck.data.public !== false) {
    throw new Error(`Security guardrail failed: bucket "${cfg.bucket}" must remain private.`);
  }

  const probeKey = `_health_probes/staging-probe-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.txt`;
  const payload = Buffer.from('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-LM-S3-PROBE', 'utf8');

  try {
    console.log(`2. Uploading synthetic test object (${probeKey})...`);
    const up = await adapter.from(cfg.bucket).upload(probeKey, payload, {
      contentType: 'text/plain',
      upsert: true,
    });
    if (up.error) {
      throw new Error(`S3 upload failed: ${up.error.message}`);
    }

    console.log('3. Generating presigned GET URL (120s TTL) & verifying HTTP 200 + HTTP 206 Range...');
    const signedGet = await adapter.from(cfg.bucket).createSignedUrl(probeKey, 120);
    if (signedGet.error || !signedGet.data?.signedUrl) {
      throw new Error(`Presigned GET generation failed: ${signedGet.error?.message || 'missing url'}`);
    }
    const getUrl = signedGet.data.signedUrl;
    if (!getUrl.includes('X-Amz-Expires=120') && !getUrl.includes('Expires=')) {
      console.warn('Warning: Presigned GET URL did not include expected expiration parameter:', getUrl);
    }

    const fullResp = await fetch(getUrl);
    if (fullResp.status !== 200) {
      throw new Error(`Presigned GET returned HTTP ${fullResp.status}`);
    }
    const bodyText = await fullResp.text();
    if (bodyText !== payload.toString('utf8')) {
      throw new Error('Presigned GET payload mismatch.');
    }

    const rangeResp = await fetch(getUrl, { headers: { Range: 'bytes=0-9' } });
    if (rangeResp.status !== 206) {
      throw new Error(`Expected HTTP 206 Partial Content for Range header, got HTTP ${rangeResp.status}`);
    }
    const rangeBody = await rangeResp.text();
    if (rangeBody !== '0123456789') {
      throw new Error(`HTTP 206 Range body mismatch: got "${rangeBody}"`);
    }

    if (cfg.directUploadEnabled) {
      console.log('4. Testing presigned PUT direct upload URL...');
      const putKey = `${probeKey}.direct`;
      const signedPut = await adapter.from(cfg.bucket).createSignedUploadUrl(putKey);
      if (signedPut.error || !signedPut.data?.signedUrl) {
        throw new Error(`Presigned PUT failed: ${signedPut.error?.message || 'missing url'}`);
      }
      const putResp = await fetch(signedPut.data.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'text/plain' },
        body: 'direct-upload-ok',
      });
      if (!putResp.ok) {
        throw new Error(`Presigned PUT execution returned HTTP ${putResp.status}`);
      }
      await adapter.from(cfg.bucket).remove([putKey]).catch(() => {});
    } else {
      console.log('4. Direct browser PUT presign disabled (S3_DIRECT_UPLOAD_ENABLED != true); server multipart upload active.');
    }

    // Also verify unsigned direct URL (stripping signature query string) is denied (HTTP 403/401/400)
    const unsignedUrl = getUrl.split('?')[0];
    const unauthResp = await fetch(unsignedUrl);
    if (unauthResp.status === 200) {
      throw new Error(`SECURITY ALERT: Object "${unsignedUrl}" is publicly readable without signature!`);
    }
    console.log(`5. Verified unsigned object request is blocked (HTTP ${unauthResp.status}).`);
  } finally {
    await adapter.from(cfg.bucket).remove([probeKey]).catch(() => {});
  }

  // Unused imports guard for strict TS
  void HeadBucketCommand;
  void HeadObjectCommand;
  console.log('ALL S3 PRIVATE OBJECT STORAGE, PRESIGNED URL & HTTP 206 RANGE CHECKS PASSED.');
}

main().catch((err) => {
  console.error('S3 verification failed:', (err as Error).message);
  process.exit(1);
});
