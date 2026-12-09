import dotenv from 'dotenv';
import { Client } from 'pg';
import { createClient } from '@supabase/supabase-js';
import {
  resolvePostgresConnectionString,
  resolvePostgresSslOption,
  resolveS3Config,
  resolveRuntimeStorageMode,
} from '../server/env.ts';
import { createRailwayObjectStorageAdapter } from '../server/s3Storage.ts';

dotenv.config({ path: ['.env.development.local', '.env'] });

const CRITICAL_TABLES = [
  'auth.users',
  'public.profiles',
  'public.calendars',
  'public.calendar_settings',
  'public.calendar_days',
  'public.calendar_members',
  'public.memory_walls',
  'public.memory_wall_entries',
  'public.memory_wall_members',
  'public.family_invitations',
  'public.experiences',
  'public.experience_chapters',
  'public.experience_entries',
  'public.media_assets',
  'public.platform_templates',
  'public.family_events',
  'public.resource_comments',
  'public.resource_reactions',
  'public.global_appearance_settings',
  'public.password_reset_tokens',
  'public.pdf_exports',
  'public.marketplace_templates',
  'public.referral_events',
  'public.referral_reward_ledger',
  'public.seasonal_campaigns',
  'public.print_book_projects',
  'public.print_orders',
  'public.wedding_guest_share_settings',
  'public.wedding_guest_contributions',
  'public.wedding_guest_photos',
  'public.rate_limit_buckets',
  'storage.objects',
];

const RLS_REQUIRED_TABLES = [
  'calendars',
  'calendar_settings',
  'calendar_days',
  'calendar_members',
  'memory_walls',
  'memory_wall_entries',
  'memory_wall_members',
  'family_invitations',
  'experiences',
  'experience_chapters',
  'experience_entries',
  'media_assets',
  'platform_templates',
  'family_events',
  'resource_comments',
  'resource_reactions',
  'marketplace_templates',
  'referral_events',
  'referral_reward_ledger',
  'seasonal_campaigns',
  'print_book_projects',
  'print_orders',
  'wedding_guest_share_settings',
  'wedding_guest_contributions',
  'wedding_guest_photos',
  'rate_limit_buckets',
];

async function collectCounts(connStr: string): Promise<Record<string, number>> {
  const client = new Client({
    connectionString: connStr,
    ssl: resolvePostgresSslOption(connStr),
    connectionTimeoutMillis: 8000,
  });
  await client.connect();
  try {
    const out: Record<string, number> = {};
    for (const tbl of CRITICAL_TABLES) {
      const exists = await client.query<{ ok: string | null }>(`SELECT to_regclass($1)::text AS ok`, [tbl]);
      if (!exists.rows[0]?.ok) {
        out[tbl] = -1;
        continue;
      }
      const cnt = await client.query<{ c: string }>(`SELECT COUNT(*)::text AS c FROM ${tbl}`);
      out[tbl] = Number(cnt.rows[0]?.c || 0);
    }

    // Check referential integrity (no orphaned calendar_settings or calendar_days)
    const orphanRes = await client.query<{ orphaned_settings: string; orphaned_days: string }>(`
      SELECT
        (SELECT COUNT(*)::text FROM public.calendar_settings cs WHERE NOT EXISTS (SELECT 1 FROM public.calendars c WHERE c.id = cs.calendar_id)) AS orphaned_settings,
        (SELECT COUNT(*)::text FROM public.calendar_days cd WHERE NOT EXISTS (SELECT 1 FROM public.calendars c WHERE c.id = cd.calendar_id)) AS orphaned_days
    `);
    out['_orphaned_calendar_settings'] = Number(orphanRes.rows[0]?.orphaned_settings || 0);
    out['_orphaned_calendar_days'] = Number(orphanRes.rows[0]?.orphaned_days || 0);
    return out;
  } finally {
    await client.end().catch(() => {});
  }
}

async function verifySchemaSecurityAndMigration014(connStr: string, bucket: string): Promise<void> {
  const client = new Client({
    connectionString: connStr,
    ssl: resolvePostgresSslOption(connStr),
    connectionTimeoutMillis: 8000,
  });
  await client.connect();
  try {
    const migRes = await client.query<{
      c: string;
      has_014: boolean;
      has_015: boolean;
      has_016: boolean;
      has_017: boolean;
      has_018: boolean;
      has_019: boolean;
    }>(`
      SELECT
        CASE WHEN to_regclass('public.schema_migrations') IS NULL THEN '0'
             ELSE (SELECT COUNT(*)::text FROM public.schema_migrations)
        END AS c,
        CASE WHEN to_regclass('public.schema_migrations') IS NULL THEN FALSE
             ELSE EXISTS (SELECT 1 FROM public.schema_migrations WHERE filename = '014_rls_storage_and_infra_hardening.sql')
        END AS has_014,
        CASE WHEN to_regclass('public.schema_migrations') IS NULL THEN FALSE
             ELSE EXISTS (SELECT 1 FROM public.schema_migrations WHERE filename = '015_railway_pg_auth_and_recovery.sql')
        END AS has_015,
        CASE WHEN to_regclass('public.schema_migrations') IS NULL THEN FALSE
             ELSE EXISTS (SELECT 1 FROM public.schema_migrations WHERE filename = '016_phase6_growth_marketplace_referrals_print_i18n.sql')
        END AS has_016,
        CASE WHEN to_regclass('public.schema_migrations') IS NULL THEN FALSE
             ELSE EXISTS (SELECT 1 FROM public.schema_migrations WHERE filename = '017_wedding_qr_guest_sharing.sql')
        END AS has_017,
        CASE WHEN to_regclass('public.schema_migrations') IS NULL THEN FALSE
             ELSE EXISTS (SELECT 1 FROM public.schema_migrations WHERE filename = '018_shared_rate_limits_and_security.sql')
        END AS has_018,
        CASE WHEN to_regclass('public.schema_migrations') IS NULL THEN FALSE
             ELSE EXISTS (SELECT 1 FROM public.schema_migrations WHERE filename = '019_guest_invite_reactions_and_notes.sql')
        END AS has_019
    `);
    const migRow = migRes.rows[0];
    if (!migRow?.has_014) {
      throw new Error('Migration 014 (014_rls_storage_and_infra_hardening.sql) is not recorded in public.schema_migrations.');
    }
    if (!migRow?.has_015) {
      throw new Error('Migration 015 (015_railway_pg_auth_and_recovery.sql) is not recorded in public.schema_migrations.');
    }
    if (!migRow?.has_016) {
      throw new Error('Migration 016 (016_phase6_growth_marketplace_referrals_print_i18n.sql) is not recorded in public.schema_migrations.');
    }
    if (!migRow?.has_017) {
      throw new Error('Migration 017 (017_wedding_qr_guest_sharing.sql) is not recorded in public.schema_migrations.');
    }
    if (!migRow?.has_018) {
      throw new Error('Migration 018 (018_shared_rate_limits_and_security.sql) is not recorded in public.schema_migrations.');
    }
    if (!migRow?.has_019) {
      throw new Error('Migration 019 (019_guest_invite_reactions_and_notes.sql) is not recorded in public.schema_migrations.');
    }
    console.log(`Tracked migrations in public.schema_migrations: ${migRow.c} (includes 014..019).`);

    // Verify required trigger & security helper functions
    const secCheck = await client.query<{
      has_trigger: boolean;
      has_resource_fn: boolean;
      has_pgcrypto: boolean;
      has_template_idx: boolean;
      rls_disabled: string[];
      bucket_public: boolean | null;
      bucket_limit: number | null;
    }>(
      `
      SELECT
        EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_protect_experience_columns_and_capsule') AS has_trigger,
        (to_regprocedure('public.has_resource_access(text,uuid)') IS NOT NULL) AS has_resource_fn,
        EXISTS (SELECT 1 FROM pg_extension WHERE extname IN ('pgcrypto', 'uuid-ossp')) AS has_pgcrypto,
        (to_regclass('public.idx_platform_templates_owner') IS NOT NULL) AS has_template_idx,
        ARRAY(
          SELECT c.relname::text
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public'
            AND c.relname = ANY($1::text[])
            AND NOT c.relrowsecurity
        ) AS rls_disabled,
        (SELECT public FROM storage.buckets WHERE id = $2 LIMIT 1) AS bucket_public,
        (SELECT file_size_limit::bigint FROM storage.buckets WHERE id = $2 LIMIT 1) AS bucket_limit
      `,
      [RLS_REQUIRED_TABLES, bucket]
    );

    const s = secCheck.rows[0];
    if (!s?.has_trigger) throw new Error('Missing trigger trg_protect_experience_columns_and_capsule on public.experiences.');
    if (!s?.has_resource_fn) throw new Error('Missing helper function public.has_resource_access(text, uuid).');
    if (!s?.has_pgcrypto) throw new Error('Missing pgcrypto or uuid-ossp PostgreSQL extension.');
    if (!s?.has_template_idx) throw new Error('Missing index public.idx_platform_templates_owner.');
    if (s.rls_disabled && s.rls_disabled.length > 0) {
      throw new Error(`RLS is NOT enabled on tables: ${s.rls_disabled.join(', ')}`);
    }
    if (bucket === 'advent-photos' && (s.bucket_public !== false || (s.bucket_limit || 0) < 52428800)) {
      throw new Error(`Storage bucket "${bucket}" must be private with file_size_limit >= 52428800.`);
    }

    console.log('Verified RLS policies, trigger protection, extensions, indexes, and bucket guardrails cleanly.');
  } finally {
    await client.end().catch(() => {});
  }
}

async function verifyStorageBucket(url: string, serviceKey: string, bucket: string): Promise<{ ok: boolean; sampleCount: number }> {
  if (!url || !serviceKey) return { ok: false, sampleCount: 0 };
  const sb = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.storage.from(bucket).list('', { limit: 20 });
  if (error) {
    throw new Error(`Storage bucket verification failed (${bucket}): ${error.message}`);
  }
  return { ok: true, sampleCount: data?.length || 0 };
}

async function main() {
  const targetDbUrl = process.env.TARGET_DATABASE_URL || resolvePostgresConnectionString();
  const sourceDbUrl = process.env.SOURCE_DATABASE_URL || '';
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'advent-photos';

  if (!targetDbUrl) {
    throw new Error('Set DATABASE_URL (or TARGET_DATABASE_URL) before running db:verify.');
  }

  console.log('Checking target PostgreSQL integrity & row counts...');
  const targetCounts = await collectCounts(targetDbUrl);
  console.table(targetCounts);

  const missingTables = CRITICAL_TABLES.filter((tbl) => targetCounts[tbl] < 0);
  if (missingTables.length > 0) {
    throw new Error(`Missing critical tables: ${missingTables.join(', ')}`);
  }
  if (targetCounts['_orphaned_calendar_settings'] > 0 || targetCounts['_orphaned_calendar_days'] > 0) {
    throw new Error('Orphaned calendar_settings or calendar_days records detected!');
  }

  await verifySchemaSecurityAndMigration014(targetDbUrl, bucket);

  if (sourceDbUrl) {
    console.log('Comparing target row counts against SOURCE_DATABASE_URL...');
    const sourceCounts = await collectCounts(sourceDbUrl);
    for (const tbl of CRITICAL_TABLES) {
      if (sourceCounts[tbl] !== targetCounts[tbl]) {
        throw new Error(
          `Row count mismatch on ${tbl}: source=${sourceCounts[tbl]}, target=${targetCounts[tbl]}`
        );
      }
    }
    console.log('All critical table row counts match between source and target PostgreSQL!');
  }

  const targetSbUrl = process.env.TARGET_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const targetSbKey =
    process.env.TARGET_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const s3Config = resolveS3Config();
  const storageMode = resolveRuntimeStorageMode();

  if (targetSbUrl && targetSbKey) {
    const storageCheck = await verifyStorageBucket(targetSbUrl, targetSbKey, bucket);
    console.log(`Target Supabase Storage bucket "${bucket}" reachable (${storageCheck.sampleCount} top-level entries).`);
  } else if (s3Config || storageMode === 'volume') {
    const storageAdapter = createRailwayObjectStorageAdapter();
    const { data, error } = await storageAdapter.from(bucket).list('', { limit: 20 });
    if (error) {
      throw new Error(`Railway ${storageMode.toUpperCase()} storage verification failed (${bucket}): ${error.message}`);
    }
    console.log(`Target Railway ${storageMode.toUpperCase()} bucket "${bucket}" reachable (${data?.length || 0} top-level entries).`);
  }

  console.log('Migration verification passed cleanly.');
}

main().catch((err) => {
  console.error('Verification failed:', (err as Error).message);
  process.exit(1);
});
