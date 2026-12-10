import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { Client } from 'pg';
import { resolvePostgresConnectionString, resolvePostgresSslOption } from '../server/env.ts';

dotenv.config({ path: ['.env.development.local', '.env'] });

export interface MigrationFileDescriptor {
  filename: string;
  fullPath: string;
  orderNumber: number;
  tieBreak: number;
  checksum: string;
}

const TIE_BREAK_PRIORITY: Record<string, number> = {
  '006_themes_and_backgrounds.sql': 1,
  '006_responsive_images_and_variants.sql': 2,
};

export function sortAndLoadMigrationFiles(migrationsDir: string): MigrationFileDescriptor[] {
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .map((filename) => {
      const fullPath = path.join(migrationsDir, filename);
      const match = /^(\d+)_/.exec(filename);
      const orderNumber = match ? Number(match[1]) : 999999;
      const tieBreak = TIE_BREAK_PRIORITY[filename] ?? 50;
      const content = fs.readFileSync(fullPath, 'utf8');
      const checksum = crypto.createHash('sha256').update(content, 'utf8').digest('hex');
      return { filename, fullPath, orderNumber, tieBreak, checksum };
    });

  files.sort((a, b) => {
    if (a.orderNumber !== b.orderNumber) return a.orderNumber - b.orderNumber;
    if (a.tieBreak !== b.tieBreak) return a.tieBreak - b.tieBreak;
    return a.filename.localeCompare(b.filename);
  });

  return files;
}

const ADVISORY_LOCK_KEY = 24024024;

async function detectPreTrackerBaselineApplied(client: Client): Promise<Set<string>> {
  const res = await client.query<{
    has_calendars: boolean;
    has_is_admin: boolean;
    has_bucket: boolean;
    has_view: boolean;
    has_invitations: boolean;
    has_cal_settings: boolean;
    has_variants_col: boolean;
    has_global_app: boolean;
    has_unlimited_invites: boolean;
    has_memory_walls: boolean;
    has_invited_role_fn: boolean;
    has_anon_view_priv: boolean;
    has_experiences: boolean;
    has_platform_templates: boolean;
    has_protect_trigger: boolean;
    has_password_reset_tokens: boolean;
    has_phase6_marketplace: boolean;
    has_wedding_qr_sharing: boolean;
    has_rate_limit_buckets: boolean;
    has_guest_reactions_and_notes: boolean;
  }>(`
    SELECT
      (to_regclass('public.calendars') IS NOT NULL) AS has_calendars,
      (to_regprocedure('public.is_admin()') IS NOT NULL) AS has_is_admin,
      EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'advent-photos') AS has_bucket,
      (to_regclass('public.public_calendar_view') IS NOT NULL) AS has_view,
      (to_regclass('public.family_invitations') IS NOT NULL) AS has_invitations,
      (to_regclass('public.calendar_settings') IS NOT NULL) AS has_cal_settings,
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'calendar_days' AND column_name = 'image_variants'
      ) AS has_variants_col,
      (to_regclass('public.global_appearance_settings') IS NOT NULL) AS has_global_app,
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'family_invitations'
          AND column_name = 'max_uses' AND is_nullable = 'YES'
      ) AS has_unlimited_invites,
      (to_regclass('public.memory_walls') IS NOT NULL) AS has_memory_walls,
      COALESCE((
        SELECT pg_get_functiondef(p.oid) LIKE '%invited_role%'
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'accept_family_invitation_atomic'
        LIMIT 1
      ), FALSE) AS has_invited_role_fn,
      CASE
        WHEN to_regclass('public.public_calendar_view') IS NOT NULL
        THEN has_table_privilege('anon', 'public.public_calendar_view', 'SELECT')
        ELSE TRUE
      END AS has_anon_view_priv,
      (to_regclass('public.experiences') IS NOT NULL) AS has_experiences,
      (to_regclass('public.platform_templates') IS NOT NULL) AS has_platform_templates,
      EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'trg_protect_experience_columns_and_capsule'
      ) AS has_protect_trigger,
      (to_regclass('public.password_reset_tokens') IS NOT NULL) AS has_password_reset_tokens,
      (to_regclass('public.marketplace_templates') IS NOT NULL) AS has_phase6_marketplace,
      (to_regclass('public.wedding_guest_share_settings') IS NOT NULL) AS has_wedding_qr_sharing,
      (to_regclass('public.rate_limit_buckets') IS NOT NULL) AS has_rate_limit_buckets,
      (
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'resource_comments' AND column_name = 'author_member_id'
        )
        AND EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'resource_reactions' AND column_name = 'member_id'
        )
      ) AS has_guest_reactions_and_notes
  `);

  const r = res.rows[0];
  const satisfied = new Set<string>();
  if (!r || !r.has_calendars) return satisfied;

  if (r.has_calendars) satisfied.add('001_initial_schema.sql');
  if (r.has_is_admin) satisfied.add('002_rls_policies.sql');
  if (r.has_bucket) satisfied.add('003_storage_buckets.sql');
  if (r.has_view) satisfied.add('004_complete_schema_and_sync.sql');
  if (r.has_invitations) satisfied.add('005_auth_invitations_rbac.sql');
  if (r.has_cal_settings) satisfied.add('006_themes_and_backgrounds.sql');
  if (r.has_variants_col) satisfied.add('006_responsive_images_and_variants.sql');
  if (r.has_global_app) satisfied.add('007_global_appearance_studio.sql');
  if (r.has_unlimited_invites) satisfied.add('008_unlimited_invites_and_atomic_accept.sql');
  if (r.has_memory_walls) satisfied.add('009_multi_tenant_workspaces_and_memory_walls.sql');
  if (r.has_invited_role_fn) satisfied.add('010_audit_rpc_and_storage_fixes.sql');
  if (r.has_cal_settings && r.has_invitations) satisfied.add('011_preserve_legacy_calendars.sql');
  if (!r.has_anon_view_priv) satisfied.add('012_strict_privacy_rls_and_views.sql');
  if (r.has_experiences) satisfied.add('013_platform_experiences_and_studio.sql');
  if (r.has_platform_templates && r.has_protect_trigger) {
    satisfied.add('014_rls_storage_and_infra_hardening.sql');
  }
  if (r.has_password_reset_tokens) {
    satisfied.add('015_railway_pg_auth_and_recovery.sql');
  }
  if (r.has_phase6_marketplace) {
    satisfied.add('016_phase6_growth_marketplace_referrals_print_i18n.sql');
  }
  if (r.has_wedding_qr_sharing) {
    satisfied.add('017_wedding_qr_guest_sharing.sql');
  }
  if (r.has_rate_limit_buckets) {
    satisfied.add('018_shared_rate_limits_and_security.sql');
  }
  if (r.has_guest_reactions_and_notes) {
    satisfied.add('019_guest_invite_reactions_and_notes.sql');
  }
  return satisfied;
}

/**
 * Ensures baseline roles, pgcrypto, `auth`, and `storage` compatibility
 * tables exist when running on vanilla Railway Managed PostgreSQL (where
 * GoTrue and Supabase Storage containers are not present). Completely
 * idempotent and a non-destructive no-op when Supabase schemas already exist.
 */
export async function ensureRailwayCompatibilitySchemas(client: Client): Promise<void> {
  await client.query(`
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN;
      END IF;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
    $$;

    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE IF NOT EXISTS auth.users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      instance_id UUID DEFAULT '00000000-0000-0000-0000-000000000000',
      aud TEXT DEFAULT 'authenticated',
      role TEXT DEFAULT 'authenticated',
      email TEXT UNIQUE,
      encrypted_password TEXT,
      email_confirmed_at TIMESTAMPTZ,
      raw_app_meta_data JSONB NOT NULL DEFAULT '{"provider":"email","providers":["email"]}'::jsonb,
      raw_user_meta_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    DO $$
    BEGIN
      ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS instance_id UUID DEFAULT '00000000-0000-0000-0000-000000000000';
      ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS aud TEXT DEFAULT 'authenticated';
      ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'authenticated';
      ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS raw_app_meta_data JSONB NOT NULL DEFAULT '{"provider":"email","providers":["email"]}'::jsonb;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
    $$;

    DO $authfn$
    BEGIN
      IF to_regprocedure('auth.uid()') IS NULL THEN
        EXECUTE $fn$
          CREATE FUNCTION auth.uid()
          RETURNS UUID
          LANGUAGE sql
          STABLE
          AS $body$
            SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
          $body$;
        $fn$;
      END IF;
      IF to_regprocedure('auth.role()') IS NULL THEN
        EXECUTE $fn$
          CREATE FUNCTION auth.role()
          RETURNS TEXT
          LANGUAGE sql
          STABLE
          AS $body$
            SELECT NULLIF(current_setting('request.jwt.claim.role', true), '');
          $body$;
        $fn$;
      END IF;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
    $authfn$;

    CREATE SCHEMA IF NOT EXISTS storage;
    CREATE TABLE IF NOT EXISTS storage.buckets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      public BOOLEAN NOT NULL DEFAULT FALSE,
      file_size_limit BIGINT,
      allowed_mime_types TEXT[],
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS storage.objects (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      bucket_id TEXT REFERENCES storage.buckets(id) ON DELETE CASCADE,
      name TEXT,
      owner UUID,
      metadata JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT uq_storage_bucket_name UNIQUE (bucket_id, name)
    );

    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

    DO $storagefn$
    BEGIN
      IF to_regprocedure('storage.foldername(text)') IS NULL THEN
        EXECUTE $fn$
          CREATE FUNCTION storage.foldername(name text)
          RETURNS text[]
          LANGUAGE sql
          IMMUTABLE
          AS $body$
            SELECT CASE
              WHEN name IS NULL THEN NULL
              ELSE (string_to_array(name, '/'))[1:GREATEST(0, COALESCE(array_length(string_to_array(name, '/'), 1), 0) - 1)]
            END;
          $body$;
        $fn$;
      END IF;
      IF to_regprocedure('storage.filename(text)') IS NULL THEN
        EXECUTE $fn$
          CREATE FUNCTION storage.filename(name text)
          RETURNS text
          LANGUAGE sql
          IMMUTABLE
          AS $body$
            SELECT CASE
              WHEN name IS NULL THEN NULL
              ELSE (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)]
            END;
          $body$;
        $fn$;
      END IF;
      IF to_regprocedure('storage.extension(text)') IS NULL THEN
        EXECUTE $fn$
          CREATE FUNCTION storage.extension(name text)
          RETURNS text
          LANGUAGE sql
          IMMUTABLE
          AS $body$
            SELECT CASE
              WHEN name IS NULL OR position('.' in COALESCE((string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)], '')) = 0 THEN ''
              ELSE lower(split_part(
                (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)],
                '.',
                array_length(string_to_array((string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)], '.'), 1)
              ))
            END;
          $body$;
        $fn$;
      END IF;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
    $storagefn$;

    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
  `);
}

export async function runControlledMigrations(options: {
  statusOnly?: boolean;
  migrationsDir?: string;
} = {}): Promise<{ applied: string[]; baselineAdopted: string[]; total: number }> {
  const connStr = resolvePostgresConnectionString();
  if (!connStr) {
    throw new Error(
      'PostgreSQL connection string is not configured. Set DATABASE_URL (or POSTGRES_HOST + POSTGRES_PASSWORD) before running db:migrate.'
    );
  }

  const migrationsDir =
    options.migrationsDir || path.resolve(process.cwd(), 'supabase', 'migrations');
  const files = sortAndLoadMigrationFiles(migrationsDir);

  const client = new Client({
    connectionString: connStr,
    ssl: resolvePostgresSslOption(connStr),
    connectionTimeoutMillis: 8000,
  });

  await client.connect();
  try {
    // 1. Preflight & Railway compatibility schema bootstrap (idempotent on existing Supabase DBs)
    const preflightBefore = await client.query<{
      has_auth_users: boolean;
      has_storage_buckets: boolean;
      has_auth_instance_id: boolean;
      has_storage_foldername: boolean;
    }>(`
      SELECT
        (to_regclass('auth.users') IS NOT NULL) AS has_auth_users,
        (to_regclass('storage.buckets') IS NOT NULL) AS has_storage_buckets,
        (to_regprocedure('storage.foldername(text)') IS NOT NULL) AS has_foldername,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'instance_id'
        ) AS has_auth_instance_id,
        (to_regprocedure('storage.foldername(text)') IS NOT NULL) AS has_storage_foldername
    `);
    const pfBefore = preflightBefore.rows[0];
    if (
      !pfBefore?.has_auth_users ||
      !pfBefore?.has_storage_buckets ||
      !pfBefore?.has_auth_instance_id ||
      !pfBefore?.has_storage_foldername
    ) {
      if (!options.statusOnly) {
        console.log('Bootstrapping Railway PostgreSQL compatibility schemas (auth, storage, roles)...');
        await ensureRailwayCompatibilitySchemas(client);
      }
    }

    const preflight = await client.query<{
      has_auth_users: boolean;
      has_storage_buckets: boolean;
    }>(`
      SELECT
        (to_regclass('auth.users') IS NOT NULL) AS has_auth_users,
        (to_regclass('storage.buckets') IS NOT NULL) AS has_storage_buckets
    `);
    const pf = preflight.rows[0];
    if ((!pf?.has_auth_users || !pf?.has_storage_buckets) && !options.statusOnly) {
      throw new Error(
        'Preflight failed: auth.users or storage.buckets could not be initialized.'
      );
    }

    if (options.statusOnly) {
      const tbl = await client.query<{ exists: boolean }>(
        `SELECT (to_regclass('public.schema_migrations') IS NOT NULL) AS exists`
      );
      const tracked = new Map<string, string>();
      if (tbl.rows[0]?.exists) {
        const rows = await client.query<{ filename: string; checksum: string; applied_at: string }>(
          'SELECT filename, checksum, applied_at::text FROM public.schema_migrations ORDER BY applied_at ASC'
        );
        for (const r of rows.rows) tracked.set(r.filename, r.checksum);
      }
      for (const f of files) {
        const stored = tracked.get(f.filename);
        const state = !stored
          ? 'PENDING'
          : stored === f.checksum
            ? 'APPLIED'
            : 'CHECKSUM_DRIFT';
        console.log(`${state.padEnd(16)} ${f.filename}`);
      }
      return { applied: [], baselineAdopted: [], total: files.length };
    }

    // 2. Acquire session advisory lock to serialize migrations across replicas/CI jobs
    await client.query('SELECT pg_advisory_lock($1)', [ADVISORY_LOCK_KEY]);

    try {
      await client.query(`
        CREATE TABLE IF NOT EXISTS public.schema_migrations (
          filename TEXT PRIMARY KEY,
          checksum TEXT NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          execution_ms INTEGER NOT NULL DEFAULT 0
        )
      `);

      const existingRes = await client.query<{ filename: string; checksum: string }>(
        'SELECT filename, checksum FROM public.schema_migrations'
      );
      const tracked = new Map(existingRes.rows.map((r) => [r.filename, r.checksum]));
      const baselineAdopted: string[] = [];

      // 3. Baseline adopt previously applied legacy migrations on existing DBs
      if (tracked.size === 0) {
        const preSatisfied = await detectPreTrackerBaselineApplied(client);
        if (preSatisfied.size > 0) {
          await client.query('BEGIN');
          try {
            for (const f of files) {
              if (preSatisfied.has(f.filename)) {
                await client.query(
                  `INSERT INTO public.schema_migrations (filename, checksum, execution_ms)
                   VALUES ($1, $2, 0)
                   ON CONFLICT (filename) DO NOTHING`,
                  [f.filename, f.checksum]
                );
                tracked.set(f.filename, f.checksum);
                baselineAdopted.push(f.filename);
              }
            }
            await client.query('COMMIT');
            console.log(
              `Adopted ${baselineAdopted.length} pre-existing migration(s) into public.schema_migrations cleanly.`
            );
          } catch (err) {
            await client.query('ROLLBACK');
            throw err;
          }
        }
      }

      // 4. Verify checksums for tracked migrations & execute pending migrations transactionally
      const applied: string[] = [];
      for (const f of files) {
        const prevChecksum = tracked.get(f.filename);
        if (prevChecksum) {
          if (prevChecksum !== f.checksum) {
            throw new Error(
              `Checksum mismatch for already-applied migration "${f.filename}". Never edit applied SQL files; add a new numbered migration instead.`
            );
          }
          continue;
        }

        const sql = fs.readFileSync(f.fullPath, 'utf8');
        const started = Date.now();
        console.log(`Applying migration: ${f.filename} ...`);
        await client.query('BEGIN');
        try {
          await client.query(sql);
          const elapsed = Date.now() - started;
          await client.query(
            `INSERT INTO public.schema_migrations (filename, checksum, execution_ms)
             VALUES ($1, $2, $3)`,
            [f.filename, f.checksum, elapsed]
          );
          await client.query('COMMIT');
          applied.push(f.filename);
          console.log(`Applied ${f.filename} (${elapsed} ms).`);
        } catch (err) {
          await client.query('ROLLBACK');
          throw new Error(`Migration ${f.filename} failed and rolled back: ${(err as Error).message}`);
        }
      }

      if (applied.length > 0) {
        await client.query(`NOTIFY pgrst, 'reload schema';`).catch(() => {});
      }

      return { applied, baselineAdopted, total: files.length };
    } finally {
      await client.query('SELECT pg_advisory_unlock($1)', [ADVISORY_LOCK_KEY]).catch(() => {});
    }
  } finally {
    await client.end().catch(() => {});
  }
}

const isCli =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.basename(process.argv[1]).includes('migrate');

if (isCli) {
  const statusOnly = process.argv.includes('--status');
  runControlledMigrations({ statusOnly })
    .then((res) => {
      if (!statusOnly) {
        console.log(
          `Database migrations up to date (${res.applied.length} newly applied, ${res.baselineAdopted.length} adopted, ${res.total} total).`
        );
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error('Migration failed:', (err as Error).message);
      process.exit(1);
    });
}
