import fs from 'fs';
import path from 'path';
import { Client } from 'pg';
import { resolveActivePostgresConnectionString, resolvePostgresSslOption } from './env.ts';

export interface PostgresHealthStatus {
  dbConfigured: boolean;
  dbConnected: boolean | null;
  schemaReady: boolean;
  migrationsTracked: number;
  error?: string;
}

export async function checkPostgresHealthStatus(): Promise<PostgresHealthStatus> {
  const connStr = resolveActivePostgresConnectionString();
  if (!connStr) {
    return {
      dbConfigured: false,
      dbConnected: null,
      schemaReady: true,
      migrationsTracked: 0,
    };
  }

  const client = new Client({
    connectionString: connStr,
    ssl: resolvePostgresSslOption(connStr),
    connectionTimeoutMillis: 3000,
    query_timeout: 3000,
  });

  try {
    await client.connect();
    await client.query('SELECT 1');
    const res = await client.query<{
      cal_tbl: string | null;
      mig_tbl: string | null;
    }>(`
      SELECT
        to_regclass('public.calendars')::text AS cal_tbl,
        to_regclass('public.schema_migrations')::text AS mig_tbl
    `);
    const row = res.rows[0];
    let migrationsTracked = 0;
    if (row?.mig_tbl) {
      const cnt = await client.query<{ c: string }>('SELECT COUNT(*)::text AS c FROM public.schema_migrations');
      migrationsTracked = Number(cnt.rows[0]?.c || 0);
    }
    return {
      dbConfigured: true,
      dbConnected: true,
      schemaReady: Boolean(row?.cal_tbl),
      migrationsTracked,
    };
  } catch (err) {
    return {
      dbConfigured: true,
      dbConnected: false,
      schemaReady: false,
      migrationsTracked: 0,
      error: (err as Error).message,
    };
  } finally {
    await client.end().catch(() => {});
  }
}

export async function ensureSupabaseSchemaMigrated(): Promise<void> {
  const connStr = resolveActivePostgresConnectionString();
  if (!connStr) return;

  const client = new Client({
    connectionString: connStr,
    ssl: resolvePostgresSslOption(connStr),
    connectionTimeoutMillis: 4000,
  });

  try {
    await client.connect();

    const check = await client.query<{
      calendars_tbl: string | null;
      calendar_view: string | null;
      invitations_tbl: string | null;
      members_tbl: string | null;
      activity_tbl: string | null;
      calendar_settings_tbl: string | null;
      global_appearance_tbl: string | null;
      global_appearance_hist_tbl: string | null;
      max_uses_nullable: string | null;
      accept_atomic_fn: string | null;
      memory_walls_tbl: string | null;
      memory_wall_entries_tbl: string | null;
      memory_wall_members_tbl: string | null;
      calendar_owner_user_col: string | null;
      day_variants_col: string | null;
      accept_fn_def: string | null;
    }>(`
      SELECT
        to_regclass('public.calendars')::text AS calendars_tbl,
        to_regclass('public.public_calendar_view')::text AS calendar_view,
        to_regclass('public.family_invitations')::text AS invitations_tbl,
        to_regclass('public.calendar_members')::text AS members_tbl,
        to_regclass('public.activity_logs')::text AS activity_tbl,
        to_regclass('public.calendar_settings')::text AS calendar_settings_tbl,
        to_regclass('public.global_appearance_settings')::text AS global_appearance_tbl,
        to_regclass('public.global_appearance_history')::text AS global_appearance_hist_tbl,
        (
          SELECT c.is_nullable
          FROM information_schema.columns c
          WHERE c.table_schema = 'public'
            AND c.table_name = 'family_invitations'
            AND c.column_name = 'max_uses'
        ) AS max_uses_nullable,
        to_regprocedure('public.accept_family_invitation_atomic(text,uuid,text,text,text)')::text AS accept_atomic_fn,
        to_regclass('public.memory_walls')::text AS memory_walls_tbl,
        to_regclass('public.memory_wall_entries')::text AS memory_wall_entries_tbl,
        to_regclass('public.memory_wall_members')::text AS memory_wall_members_tbl,
        (
          SELECT c.column_name
          FROM information_schema.columns c
          WHERE c.table_schema = 'public'
            AND c.table_name = 'calendars'
            AND c.column_name = 'owner_user_id'
        ) AS calendar_owner_user_col,
        (
          SELECT c.column_name
          FROM information_schema.columns c
          WHERE c.table_schema = 'public'
            AND c.table_name = 'calendar_days'
            AND c.column_name = 'image_variants'
        ) AS day_variants_col,
        (
          SELECT pg_get_functiondef(p.oid)
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public'
            AND p.proname = 'accept_family_invitation_atomic'
          LIMIT 1
        ) AS accept_fn_def
    `);

    const row = check.rows[0];
    if (!row?.calendars_tbl || !row?.calendar_view) {
      const m004 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '004_complete_schema_and_sync.sql'
      );
      if (fs.existsSync(m004)) {
        const sql = fs.readFileSync(m004, 'utf8');
        await client.query(sql);
      }
    }

    if (!row?.invitations_tbl || !row?.members_tbl || !row?.activity_tbl) {
      const m005 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '005_auth_invitations_rbac.sql'
      );
      if (fs.existsSync(m005)) {
        const sql = fs.readFileSync(m005, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase auth, invitations & RBAC migration (005) applied.');
      }
    }

    if (!row?.calendar_settings_tbl) {
      const m006 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '006_themes_and_backgrounds.sql'
      );
      if (fs.existsSync(m006)) {
        const sql = fs.readFileSync(m006, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase themes & backgrounds migration (006) applied.');
      }
    }

    if (!row?.day_variants_col) {
      const m006Variants = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '006_responsive_images_and_variants.sql'
      );
      if (fs.existsSync(m006Variants)) {
        const sql = fs.readFileSync(m006Variants, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase responsive image variants migration (006) applied.');
      }
    }

    if (!row?.global_appearance_tbl || !row?.global_appearance_hist_tbl) {
      const m007 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '007_global_appearance_studio.sql'
      );
      if (fs.existsSync(m007)) {
        const sql = fs.readFileSync(m007, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase global appearance studio migration (007) applied.');
      }
    }

    if (row?.max_uses_nullable !== 'YES' || !row?.accept_atomic_fn) {
      const m008 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '008_unlimited_invites_and_atomic_accept.sql'
      );
      if (fs.existsSync(m008)) {
        const sql = fs.readFileSync(m008, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase unlimited invitations & atomic accept migration (008) applied.');
      }
    }

    if (
      !row?.memory_walls_tbl ||
      !row?.memory_wall_entries_tbl ||
      !row?.memory_wall_members_tbl ||
      !row?.calendar_owner_user_col
    ) {
      const m009 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '009_multi_tenant_workspaces_and_memory_walls.sql'
      );
      if (fs.existsSync(m009)) {
        const sql = fs.readFileSync(m009, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase multi-tenant workspaces & memory walls migration (009) applied.');
      }
    }

    if (!row?.accept_fn_def || !row.accept_fn_def.includes('invited_role')) {
      const m010 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '010_audit_rpc_and_storage_fixes.sql'
      );
      if (fs.existsSync(m010)) {
        const sql = fs.readFileSync(m010, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase audit RPC & storage migration (010) applied.');
      }
    }

    // Migration 011: Non-destructive backfill & preservation of legacy calendars, settings, zero-day grids & invites
    const legacyCheck = await client.query<{
      missing_settings_cnt: string;
      missing_days_cals_cnt: string;
      unmigrated_invites_cnt: string;
    }>(`
      SELECT
        (
          SELECT CASE
            WHEN to_regclass('public.calendars') IS NULL OR to_regclass('public.calendar_settings') IS NULL THEN '0'
            ELSE (
              SELECT COUNT(*)::text
              FROM public.calendars c
              WHERE NOT EXISTS (
                SELECT 1 FROM public.calendar_settings cs WHERE cs.calendar_id = c.id
              )
            )
          END
        ) AS missing_settings_cnt,
        (
          SELECT CASE
            WHEN to_regclass('public.calendars') IS NULL OR to_regclass('public.calendar_days') IS NULL THEN '0'
            ELSE (
              SELECT COUNT(*)::text
              FROM public.calendars c
              WHERE NOT EXISTS (
                SELECT 1 FROM public.calendar_days cd WHERE cd.calendar_id = c.id
              )
            )
          END
        ) AS missing_days_cals_cnt,
        (
          SELECT CASE
            WHEN to_regclass('public.invitation_links') IS NULL OR to_regclass('public.family_invitations') IS NULL THEN '0'
            ELSE (
              SELECT COUNT(*)::text
              FROM public.invitation_links il
              WHERE NOT EXISTS (
                SELECT 1 FROM public.family_invitations fi WHERE fi.token_hash = il.token_hash
              )
            )
          END
        ) AS unmigrated_invites_cnt
    `);
    const leg = legacyCheck.rows[0];
    if (
      Number(leg?.missing_settings_cnt || 0) > 0 ||
      Number(leg?.missing_days_cals_cnt || 0) > 0 ||
      Number(leg?.unmigrated_invites_cnt || 0) > 0
    ) {
      const m011 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '011_preserve_legacy_calendars.sql'
      );
      if (fs.existsSync(m011)) {
        const sql = fs.readFileSync(m011, 'utf8');
        await client.query(sql);
        console.log('Supabase legacy calendar preservation migration (011) applied.');
      }
    }

    // Migration 012: Strict privacy RLS & revoke anon SELECT on public_calendar_view
    const privCheck = await client.query<{
      anon_view_priv: boolean;
      experiences_tbl: string | null;
      media_assets_tbl: string | null;
    }>(`
      SELECT
        CASE
          WHEN to_regclass('public.public_calendar_view') IS NOT NULL
          THEN has_table_privilege('anon', 'public.public_calendar_view', 'SELECT')
          ELSE FALSE
        END AS anon_view_priv,
        to_regclass('public.experiences')::text AS experiences_tbl,
        to_regclass('public.media_assets')::text AS media_assets_tbl
    `);
    if (privCheck.rows[0]?.anon_view_priv) {
      const m012 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '012_strict_privacy_rls_and_views.sql'
      );
      if (fs.existsSync(m012)) {
        const sql = fs.readFileSync(m012, 'utf8');
        await client.query(sql);
        console.log('Supabase strict privacy RLS migration (012) applied.');
      }
    }

    if (!privCheck.rows[0]?.experiences_tbl || !privCheck.rows[0]?.media_assets_tbl) {
      const m013 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '013_platform_experiences_and_studio.sql'
      );
      if (fs.existsSync(m013)) {
        const sql = fs.readFileSync(m013, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase platform experiences & studio migration (013) applied.');
      }
    }

    const guestColCheck = await client.query<{
      has_author_member: boolean;
      has_reaction_member: boolean;
    }>(`
      SELECT
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'resource_comments' AND column_name = 'author_member_id'
        ) AS has_author_member,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'resource_reactions' AND column_name = 'member_id'
        ) AS has_reaction_member
    `);
    if (!guestColCheck.rows[0]?.has_author_member || !guestColCheck.rows[0]?.has_reaction_member) {
      const m019 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '019_guest_invite_reactions_and_notes.sql'
      );
      if (fs.existsSync(m019)) {
        const sql = fs.readFileSync(m019, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Guest reactions & notes migration (019) applied.');
      }
    }

    const brandCheck = await client.query<{
      brand_banner_tbl: string | null;
      brand_logo_tbl: string | null;
    }>(`
      SELECT
        to_regclass('public.brand_banner_settings')::text AS brand_banner_tbl,
        to_regclass('public.brand_logo_settings')::text AS brand_logo_tbl
    `);
    if (!brandCheck.rows[0]?.brand_banner_tbl || !brandCheck.rows[0]?.brand_logo_tbl) {
      const m025 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '025_brand_identity_studio.sql'
      );
      if (fs.existsSync(m025)) {
        const sql = fs.readFileSync(m025, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase Brand Identity Studio migration (025) applied.');
      }
    }

    const dailyCheck = await client.query<{ daily_tbl: string | null }>(`
      SELECT to_regclass('public.daily_memory_checkins')::text AS daily_tbl
    `);
    if (!dailyCheck.rows[0]?.daily_tbl) {
      const m026 = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '026_one_memory_a_day.sql'
      );
      if (fs.existsSync(m026)) {
        const sql = fs.readFileSync(m026, 'utf8');
        await client.query(sql);
        await client.query(`NOTIFY pgrst, 'reload schema';`);
        console.log('Supabase One Memory a Day migration (026) applied.');
      }
    }
  } catch (err) {
    console.warn('Postgres auto-migration skipped or failed:', (err as Error).message);
  } finally {
    await client.end().catch(() => {});
  }
}
