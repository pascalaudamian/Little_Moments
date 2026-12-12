# STORYNORA — Per-User Storage Quota & Cloudflare R2 Architecture

## 1. Fixed Storage Quota Policy

- Every registered STORYNORA user receives **1.00 GiB (`1,073,741,824` bytes)** of total media storage (`DEFAULT_STORAGE_QUOTA_BYTES` in `server/storageQuota.ts`).
- `STORAGE_QUOTA_BYTES` can override this globally for controlled testing/staging (must be a positive safe integer; invalid values safely fall back to `1073741824`).
- Combined usage is tracked across **all** resources owned by the user:
  - **Advent Calendars**: day photos + generated WebP/AVIF/JPEG variants, desktop/mobile custom backgrounds + variants, background audio.
  - **Memory Walls**: uploaded entry photos + variants, desktop/mobile backgrounds + variants, attached audio/video media.
  - **Experiences (Milestones, Baby's First Year, Time Capsules, Engagements, Weddings)**: attached `media_assets` (originals, generated variants, voice recordings, video files).
  - **Wedding QR Guest Sharing**: share cover photo + all guest-uploaded photos & generated variants, attributed directly to `experiences.owner_user_id`.
- **When quota is exceeded (`used + reserved + requested > quota`)**:
  - Authenticated uploads fail with HTTP `413` (`code: "STORAGE_QUOTA_EXCEEDED"`) and exact byte feedback (`usedBytes`, `quotaBytes`, `requestedBytes`, `availableBytes`).
  - Public anonymous Wedding QR guest uploads fail with HTTP `413` and a **sanitized** message (`"This wedding gallery has reached its storage limit."`) without exposing the owner's account usage numbers.
  - Over-quota users can still **view**, **export**, and **delete** existing media to free space and resume uploading.

---

## 2. Database Schema & Concurrency Control (`022_storage_quota_and_usage.sql`)

1. **`user_storage_usage`**: Per-user ledger storing `used_bytes`, `reserved_bytes`, `quota_bytes`, per-type breakdown (`images_bytes`, `videos_bytes`, `audio_bytes`, `documents_bytes`, `other_bytes`), `is_over_quota`, and `last_reconciled_at`.
2. **`media_storage_objects`**: Canonical inventory of every stored object key (`owner_user_id`, `uploaded_by_user_id`, `resource_type`, `resource_id`, `media_asset_id`, `bucket`, `object_key`, `object_type`, `variant_role`, `size_bytes`, `is_original`, `is_derivative`, `parent_object_id`, `status`).
3. **`storage_upload_reservations`**: Short-lived upload reservations (15-minute TTL, optional `idempotency_key`) committed atomically once storage writes succeed or rolled back on error.
4. **`storage_reconciliation_runs`**: Audit history of dry-run, apply, and backfill reconciliation runs.

### Concurrency & Rollback Guarantees
- On PostgreSQL, `reserveStorageQuota` and `commitStorageReservation` lock `user_storage_usage` with `SELECT ... FOR UPDATE` inside a transaction (`BEGIN ... COMMIT`), auto-expiring stale pending reservations older than 15 minutes.
- In local/test mode, an in-process per-user mutex queue (`withUserStorageLock`) serializes parallel requests for the same owner.
- Deleting media removes the object from storage **first** (`removeStoragePathsWithQuotaAccount`); `used_bytes` is only decremented for keys whose storage deletion succeeded, and `used_bytes` is clamped at `>= 0`.
- Transferring ownership of a calendar or memory wall (`transferResourceStorageOwner`) atomically updates `media_storage_objects.owner_user_id` and rebalances usage between old and new owners.

---

## 3. Direct S3 / Cloudflare R2 Upload Flow

1. Client calls `POST /api/media/presign-upload` with `{ resourceType, resourceId, mediaKind, extension, sizeBytes }`.
2. Backend checks membership/edit permissions, reserves `sizeBytes` against the resource owner's quota, and returns `{ directUpload, signedUrl, storagePath, reservationId }`.
3. Client uploads bytes directly to R2/S3 via signed `PUT` URL.
4. Client calls `POST /api/media/complete-upload` with `{ storagePath, reservationId, ... }`.
5. Backend verifies the stored object's **actual** byte size via `HEAD` / range download (`headObject` + `downloadRange(0, 63)`), **ignores any forged client `sizeBytes`**, validates magic bytes, inserts `media_assets`, and commits the exact byte size with `enforceHardLimitOnCommit: true`. If actual stored bytes exceed quota, the newly uploaded object is immediately deleted, the reservation is released, and HTTP `413` is returned.

### Safe Cloudflare R2 Configuration (Non-Secret Template)
Configure these in Railway Staging / Production service variables (never commit real secrets):

```env
S3_BUCKET=storynora-media-staging
S3_ENDPOINT=https://<CLOUDFLARE_ACCOUNT_ID>.r2.cloudflarestorage.com
S3_REGION=auto
S3_ACCESS_KEY_ID=<R2_ACCESS_KEY_ID>
S3_SECRET_ACCESS_KEY=<R2_SECRET_ACCESS_KEY>
S3_FORCE_PATH_STYLE=true
S3_DIRECT_UPLOAD_ENABLED=true
STORAGE_QUOTA_BYTES=1073741824
```

Verify connectivity safely with:
```bash
npm run storage:verify
```

---

## 4. Storage Reconciliation CLI & Admin Tools

Run safely in dry-run mode first (zero writes):
```bash
npm run storage:reconcile -- --dry-run
```

Backfill existing pre-quota media and synchronize user counters in staging/local:
```bash
npm run storage:reconcile -- --apply --backfill
```

In production (`NODE_ENV=production`), live writes require explicit confirmation:
```bash
npm run storage:reconcile -- --apply --backfill --confirm-production
```

Platform admins can also inspect usage per user, filter `Near Quota` (`>= 75%`) and `Over Quota` (`> 100%`) accounts, and trigger safe dry-run checks from **Platform & Account -> Storage & Quotas** in the workspace UI.
