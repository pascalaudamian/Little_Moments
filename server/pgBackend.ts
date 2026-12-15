import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Pool, types as pgTypes } from 'pg';
import {
  resolveActivePostgresConnectionString,
  resolveJwtSecret,
  resolvePostgresSslOption,
} from './env.ts';
import { hashSecret, verifySecret, verifyToken } from './security.ts';
import { createRailwayObjectStorageAdapter } from './s3Storage.ts';

export function normalizeDateOnlyString(value: unknown): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
  }
  const str = String(value ?? '').trim();
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(str);
  return match ? match[1] : str;
}

function parsePgTimestampToIso(value: string, assumeUtcIfNoOffset: boolean): string {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return trimmed;
  let candidate = trimmed;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(candidate)) {
    candidate = candidate.replace(' ', 'T');
  }
  if (assumeUtcIfNoOffset && !/(Z|[+-]\d{2}(:?\d{2})?)$/i.test(candidate)) {
    candidate = `${candidate}Z`;
  }
  const parsed = new Date(candidate);
  return Number.isNaN(parsed.getTime()) ? trimmed : parsed.toISOString();
}

export function registerPgStringDateParsers(): void {
  // OID 1082 = DATE -> always keep as 'yyyy-MM-dd' string (never JS Date)
  pgTypes.setTypeParser(1082, (value: string) => normalizeDateOnlyString(value));
  // OID 1114 = TIMESTAMP WITHOUT TIME ZONE -> ISO-8601 UTC string
  pgTypes.setTypeParser(1114, (value: string) => parsePgTimestampToIso(value, true));
  // OID 1184 = TIMESTAMPTZ -> ISO-8601 UTC string
  pgTypes.setTypeParser(1184, (value: string) => parsePgTimestampToIso(value, false));
}

registerPgStringDateParsers();

export function normalizePgRow<T>(row: T): T {
  if (row === null || row === undefined) return row;
  if (row instanceof Date) {
    return (Number.isNaN(row.getTime()) ? '' : row.toISOString()) as unknown as T;
  }
  if (Array.isArray(row)) {
    return row.map((item) => normalizePgRow(item)) as unknown as T;
  }
  if (typeof row === 'object' && !Buffer.isBuffer(row)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
      if (v instanceof Date) {
        out[k] = Number.isNaN(v.getTime()) ? '' : v.toISOString();
      } else {
        out[k] = v;
      }
    }
    return out as T;
  }
  return row;
}

const ALLOWED_TABLES = new Set([
  'profiles',
  'calendars',
  'calendar_settings',
  'calendar_days',
  'calendar_members',
  'settings',
  'days',
  'invitation_links',
  'family_invitations',
  'activity_logs',
  'global_appearance_settings',
  'global_appearance_history',
  'brand_banner_settings',
  'brand_banner_history',
  'brand_logo_settings',
  'brand_logo_history',
  'memory_walls',
  'memory_wall_entries',
  'memory_wall_members',
  'experiences',
  'experience_chapters',
  'experience_entries',
  'experience_members',
  'media_assets',
  'favorites',
  'resource_favorites',
  'resource_comments',
  'resource_reactions',
  'family_events',
  'notifications',
  'notification_preferences',
  'templates',
  'platform_templates',
  'user_entitlements',
  'referrals',
  'recently_opened',
  'password_reset_tokens',
  'pdf_exports',
  'user_session_controls',
  'revoked_tokens',
  'schema_migrations',
  'creator_profiles',
  'template_categories',
  'marketplace_templates',
  'template_versions',
  'template_assets',
  'template_favorites',
  'template_applications',
  'template_reviews',
  'template_moderation_logs',
  'referral_reward_rules',
  'referral_events',
  'referral_reward_ledger',
  'referral_fraud_logs',
  'seasonal_campaigns',
  'seasonal_campaign_events',
  'print_book_projects',
  'print_book_pages',
  'print_orders',
  'print_order_events',
  'growth_telemetry_events',
  'wedding_guest_share_settings',
  'wedding_guest_contributions',
  'wedding_guest_photos',
  'rate_limit_buckets',
  'user_storage_usage',
  'media_storage_objects',
  'storage_upload_reservations',
  'storage_reconciliation_runs',
  'privacy_consent_preferences',
  'experience_social_shares',
  'daily_memory_checkins',
]);

const IDENTIFIER_RE = /^[a-z_][a-z0-9_]*$/i;

function assertSafeTable(table: string): string {
  const clean = (table || '').trim();
  if (!ALLOWED_TABLES.has(clean)) {
    throw new Error(`Unsupported database table identifier: ${clean}`);
  }
  return `"public"."${clean}"`;
}

function assertSafeColumn(col: string): string {
  const clean = (col || '').trim();
  if (!IDENTIFIER_RE.test(clean)) {
    throw new Error(`Invalid SQL column identifier: ${clean}`);
  }
  return `"${clean}"`;
}

export function serializeParamValue(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null) return null;
  if (Buffer.isBuffer(value) || value instanceof Date) return value;
  if (Array.isArray(value)) return JSON.stringify(value);
  if (typeof value === 'object') return JSON.stringify(value);
  return value;
}

function normalizePgError(err: unknown): { message: string; code?: string } {
  const e = err as { message?: string; code?: string };
  const raw = String(e?.message || 'Database query error');
  const lower = raw.toLowerCase();
  if (
    e?.code === 'ECONNREFUSED' ||
    e?.code === 'ENOTFOUND' ||
    e?.code === 'EAI_AGAIN' ||
    e?.code === 'ETIMEDOUT' ||
    e?.code === '28P01' ||
    e?.code === '57P03' ||
    lower.includes('connect ') ||
    lower.includes('getaddrinfo') ||
    lower.includes('password authentication failed') ||
    lower.includes('postgresql://') ||
    lower.includes('postgres://')
  ) {
    // Log only error codes, never the message: it can contain the connection string.
    const inner = Array.isArray((e as { errors?: unknown[] })?.errors)
      ? ((e as { errors: { code?: string }[] }).errors.map((x) => x?.code).join(','))
      : '';
    console.error('[db] connection error code=%s syscall=%s inner=%s', e?.code ?? 'none', (e as { syscall?: string })?.syscall ?? 'none', inner || 'none');
    return {
      message: 'Database service temporarily unavailable.',
      code: e?.code,
    };
  }
  return {
    message: raw,
    code: e?.code,
  };
}

export interface CompiledSql {
  text: string;
  values: unknown[];
}

interface FilterCondition {
  type: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'is' | 'in' | 'ilike' | 'like' | 'or';
  column?: string;
  value?: unknown;
  rawOr?: string;
}

export function parsePostgrestOrExpression(
  expr: string,
  values: unknown[]
): string {
  // Parse comma-separated expressions while respecting parentheses in col.in.(a,b,c)
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    if (ch === ',' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());

  const sqlParts: string[] = [];
  for (const part of parts) {
    const firstDot = part.indexOf('.');
    if (firstDot <= 0) continue;
    const col = assertSafeColumn(part.slice(0, firstDot));
    const rest = part.slice(firstDot + 1);
    const secondDot = rest.indexOf('.');
    if (secondDot <= 0) continue;
    const op = rest.slice(0, secondDot).toLowerCase();
    const rawVal = rest.slice(secondDot + 1);

    if (op === 'is') {
      if (rawVal.toLowerCase() === 'null') {
        sqlParts.push(`${col} IS NULL`);
      } else if (rawVal.toLowerCase() === 'true') {
        sqlParts.push(`${col} IS TRUE`);
      } else if (rawVal.toLowerCase() === 'false') {
        sqlParts.push(`${col} IS FALSE`);
      }
      continue;
    }

    if (op === 'eq') {
      const coerced =
        rawVal === 'true' ? true : rawVal === 'false' ? false : rawVal;
      values.push(coerced);
      sqlParts.push(`${col} = $${values.length}`);
      continue;
    }

    if (op === 'neq') {
      const coerced =
        rawVal === 'true' ? true : rawVal === 'false' ? false : rawVal;
      values.push(coerced);
      sqlParts.push(`${col} IS DISTINCT FROM $${values.length}`);
      continue;
    }

    if (op === 'ilike') {
      values.push(rawVal.replace(/\*/g, '%'));
      sqlParts.push(`${col} ILIKE $${values.length}`);
      continue;
    }

    if (op === 'in') {
      const inner =
        rawVal.startsWith('(') && rawVal.endsWith(')')
          ? rawVal.slice(1, -1)
          : rawVal;
      const items = inner
        .split(',')
        .map((s) => s.trim().replace(/^"(.*)"$/, '$1'))
        .filter(Boolean);
      if (items.length === 0) {
        sqlParts.push('FALSE');
      } else {
        const placeholders: string[] = [];
        for (const item of items) {
          values.push(item);
          placeholders.push(`$${values.length}`);
        }
        sqlParts.push(`${col} IN (${placeholders.join(', ')})`);
      }
    }
  }

  return sqlParts.length > 0 ? `(${sqlParts.join(' OR ')})` : 'TRUE';
}

export function compileWhereClause(
  filters: FilterCondition[],
  values: unknown[]
): string {
  if (filters.length === 0) return '';
  const clauses: string[] = [];

  for (const f of filters) {
    if (f.type === 'or' && f.rawOr) {
      clauses.push(parsePostgrestOrExpression(f.rawOr, values));
      continue;
    }
    const col = assertSafeColumn(f.column || '');
    switch (f.type) {
      case 'eq':
        values.push(serializeParamValue(f.value));
        clauses.push(`${col} = $${values.length}`);
        break;
      case 'neq':
        values.push(serializeParamValue(f.value));
        clauses.push(`${col} IS DISTINCT FROM $${values.length}`);
        break;
      case 'gt':
        values.push(serializeParamValue(f.value));
        clauses.push(`${col} > $${values.length}`);
        break;
      case 'gte':
        values.push(serializeParamValue(f.value));
        clauses.push(`${col} >= $${values.length}`);
        break;
      case 'lt':
        values.push(serializeParamValue(f.value));
        clauses.push(`${col} < $${values.length}`);
        break;
      case 'lte':
        values.push(serializeParamValue(f.value));
        clauses.push(`${col} <= $${values.length}`);
        break;
      case 'ilike':
        values.push(String(f.value ?? '').replace(/\*/g, '%'));
        clauses.push(`${col} ILIKE $${values.length}`);
        break;
      case 'like':
        values.push(String(f.value ?? '').replace(/\*/g, '%'));
        clauses.push(`${col} LIKE $${values.length}`);
        break;
      case 'is':
        if (f.value === null) clauses.push(`${col} IS NULL`);
        else if (f.value === true) clauses.push(`${col} IS TRUE`);
        else if (f.value === false) clauses.push(`${col} IS FALSE`);
        else {
          values.push(f.value);
          clauses.push(`${col} IS NOT DISTINCT FROM $${values.length}`);
        }
        break;
      case 'in': {
        const arr = Array.isArray(f.value) ? f.value : [];
        if (arr.length === 0) {
          clauses.push('FALSE');
        } else {
          const placeholders: string[] = [];
          for (const item of arr) {
            values.push(serializeParamValue(item));
            placeholders.push(`$${values.length}`);
          }
          clauses.push(`${col} IN (${placeholders.join(', ')})`);
        }
        break;
      }
    }
  }

  return clauses.length > 0 ? ` WHERE ${clauses.join(' AND ')}` : '';
}

function compileSelectProjection(rawCols?: string): string {
  const clean = (rawCols || '*').trim();
  if (!clean || clean === '*') return '*';
  return clean
    .split(',')
    .map((c) => assertSafeColumn(c))
    .join(', ');
}

interface QueryResult<T = Record<string, unknown>> {
  data: T | null;
  error: { message: string; code?: string } | null;
  count?: number | null;
}

class RailwayQueryBuilder implements PromiseLike<QueryResult<unknown>> {
  private pool: Pool;
  private tableRef: string;
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private selectCols = '*';
  private selectOptions: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean } = {};
  private returning = false;
  private payloadRows: Array<Record<string, unknown>> = [];
  private updatePatch: Record<string, unknown> | null = null;
  private upsertOpts: { onConflict?: string; ignoreDuplicates?: boolean } = {};
  private filters: FilterCondition[] = [];
  private orders: Array<{ column: string; ascending: boolean }> = [];
  private limitVal: number | null = null;
  private offsetVal: number | null = null;
  private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';

  constructor(pool: Pool, table: string) {
    this.pool = pool;
    this.tableRef = assertSafeTable(table);
  }

  select(
    columns = '*',
    options: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean } = {}
  ): this {
    this.selectCols = columns;
    this.selectOptions = options;
    if (this.op !== 'select') {
      this.returning = true;
    }
    return this;
  }

  insert(rows: Record<string, unknown> | Array<Record<string, unknown>>): this {
    this.op = 'insert';
    this.payloadRows = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  update(patch: Record<string, unknown>): this {
    this.op = 'update';
    this.updatePatch = patch;
    return this;
  }

  upsert(
    rows: Record<string, unknown> | Array<Record<string, unknown>>,
    opts: { onConflict?: string; ignoreDuplicates?: boolean } = {}
  ): this {
    this.op = 'upsert';
    this.payloadRows = Array.isArray(rows) ? rows : [rows];
    this.upsertOpts = opts;
    return this;
  }

  delete(): this {
    this.op = 'delete';
    return this;
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ type: 'eq', column, value });
    return this;
  }
  neq(column: string, value: unknown): this {
    this.filters.push({ type: 'neq', column, value });
    return this;
  }
  gt(column: string, value: unknown): this {
    this.filters.push({ type: 'gt', column, value });
    return this;
  }
  gte(column: string, value: unknown): this {
    this.filters.push({ type: 'gte', column, value });
    return this;
  }
  lt(column: string, value: unknown): this {
    this.filters.push({ type: 'lt', column, value });
    return this;
  }
  lte(column: string, value: unknown): this {
    this.filters.push({ type: 'lte', column, value });
    return this;
  }
  is(column: string, value: unknown): this {
    this.filters.push({ type: 'is', column, value });
    return this;
  }
  in(column: string, values: unknown[]): this {
    this.filters.push({ type: 'in', column, value: values });
    return this;
  }
  ilike(column: string, pattern: string): this {
    this.filters.push({ type: 'ilike', column, value: pattern });
    return this;
  }
  like(column: string, pattern: string): this {
    this.filters.push({ type: 'like', column, value: pattern });
    return this;
  }
  or(expression: string): this {
    this.filters.push({ type: 'or', rawOr: expression });
    return this;
  }

  order(column: string, opts: { ascending?: boolean } = {}): this {
    this.orders.push({ column, ascending: opts.ascending !== false });
    return this;
  }

  limit(n: number): this {
    this.limitVal = Math.max(0, Math.floor(n));
    return this;
  }

  range(from: number, to: number): this {
    const start = Math.max(0, Math.floor(from));
    const end = Math.max(start, Math.floor(to));
    this.offsetVal = start;
    this.limitVal = end - start + 1;
    return this;
  }

  single(): this {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle(): this {
    this.singleMode = 'maybeSingle';
    return this;
  }

  private async execute(): Promise<QueryResult<unknown>> {
    const values: unknown[] = [];
    try {
      if (this.op === 'select') {
        const whereSql = compileWhereClause(this.filters, values);
        if (this.selectOptions.head && this.selectOptions.count) {
          const countSql = `SELECT COUNT(*)::bigint AS total FROM ${this.tableRef}${whereSql}`;
          const res = await this.pool.query<{ total: string }>(countSql, values);
          return { data: null, count: Number(res.rows[0]?.total || 0), error: null };
        }

        const proj = compileSelectProjection(this.selectCols);
        let sql = `SELECT ${proj} FROM ${this.tableRef}${whereSql}`;
        if (this.orders.length > 0) {
          const orderSql = this.orders
            .map((o) => `${assertSafeColumn(o.column)} ${o.ascending ? 'ASC' : 'DESC'}`)
            .join(', ');
          sql += ` ORDER BY ${orderSql}`;
        }
        if (this.limitVal !== null) {
          values.push(this.limitVal);
          sql += ` LIMIT $${values.length}`;
        } else if (this.singleMode !== 'none') {
          values.push(2);
          sql += ` LIMIT $${values.length}`;
        }
        if (this.offsetVal !== null) {
          values.push(this.offsetVal);
          sql += ` OFFSET $${values.length}`;
        }

        const res = await this.pool.query(sql, values);
        let totalCount: number | null = null;
        if (this.selectOptions.count) {
          const cntVals: unknown[] = [];
          const cntWhere = compileWhereClause(this.filters, cntVals);
          const cntRes = await this.pool.query<{ total: string }>(
            `SELECT COUNT(*)::bigint AS total FROM ${this.tableRef}${cntWhere}`,
            cntVals
          );
          totalCount = Number(cntRes.rows[0]?.total || 0);
        }

        if (this.singleMode === 'single') {
          if (res.rows.length === 0) {
            return { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' } };
          }
          return { data: normalizePgRow(res.rows[0]), count: totalCount, error: null };
        }
        if (this.singleMode === 'maybeSingle') {
          return { data: res.rows[0] ? normalizePgRow(res.rows[0]) : null, count: totalCount, error: null };
        }
        return { data: res.rows.map((r) => normalizePgRow(r)), count: totalCount, error: null };
      }

      if (this.op === 'insert' || this.op === 'upsert') {
        if (this.payloadRows.length === 0) {
          return { data: this.returning ? [] : null, error: null };
        }
        const colSet = new Set<string>();
        for (const r of this.payloadRows) {
          for (const k of Object.keys(r)) {
            if (r[k] !== undefined) colSet.add(k);
          }
        }
        const cols = Array.from(colSet);
        const colSql = cols.map((c) => assertSafeColumn(c)).join(', ');

        const rowPlaceholders: string[] = [];
        for (const r of this.payloadRows) {
          const ph: string[] = [];
          for (const c of cols) {
            values.push(serializeParamValue(r[c] ?? null));
            ph.push(`$${values.length}`);
          }
          rowPlaceholders.push(`(${ph.join(', ')})`);
        }

        let sql = `INSERT INTO ${this.tableRef} (${colSql}) VALUES ${rowPlaceholders.join(', ')}`;

        if (this.op === 'upsert') {
          const conflictCols = (this.upsertOpts.onConflict || 'id')
            .split(',')
            .map((c) => assertSafeColumn(c))
            .join(', ');
          if (this.upsertOpts.ignoreDuplicates) {
            sql += ` ON CONFLICT (${conflictCols}) DO NOTHING`;
          } else {
            const conflictSet = new Set(
              (this.upsertOpts.onConflict || 'id').split(',').map((c) => c.trim())
            );
            const updates = cols
              .filter((c) => !conflictSet.has(c))
              .map((c) => `${assertSafeColumn(c)} = EXCLUDED.${assertSafeColumn(c)}`);
            sql += updates.length > 0
              ? ` ON CONFLICT (${conflictCols}) DO UPDATE SET ${updates.join(', ')}`
              : ` ON CONFLICT (${conflictCols}) DO NOTHING`;
          }
        }

        if (this.returning) {
          sql += ` RETURNING ${compileSelectProjection(this.selectCols)}`;
        }

        const res = await this.pool.query(sql, values);
        if (!this.returning) return { data: null, error: null };
        if (this.singleMode === 'single') {
          if (res.rows.length === 0) {
            return { data: null, error: { message: 'No row returned', code: 'PGRST116' } };
          }
          return { data: normalizePgRow(res.rows[0]), error: null };
        }
        if (this.singleMode === 'maybeSingle') {
          return { data: res.rows[0] ? normalizePgRow(res.rows[0]) : null, error: null };
        }
        return { data: res.rows.map((r) => normalizePgRow(r)), error: null };
      }

      if (this.op === 'update') {
        const patch = this.updatePatch || {};
        const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
        if (entries.length === 0) {
          return { data: this.returning ? [] : null, error: null };
        }
        const setParts = entries.map(([col, val]) => {
          values.push(serializeParamValue(val));
          return `${assertSafeColumn(col)} = $${values.length}`;
        });
        const whereSql = compileWhereClause(this.filters, values);
        let sql = `UPDATE ${this.tableRef} SET ${setParts.join(', ')}${whereSql}`;
        if (this.returning) {
          sql += ` RETURNING ${compileSelectProjection(this.selectCols)}`;
        }
        const res = await this.pool.query(sql, values);
        if (!this.returning) return { data: null, error: null };
        if (this.singleMode === 'single') {
          if (res.rows.length === 0) {
            return { data: null, error: { message: 'No matching row found', code: 'PGRST116' } };
          }
          return { data: normalizePgRow(res.rows[0]), error: null };
        }
        if (this.singleMode === 'maybeSingle') {
          return { data: res.rows[0] ? normalizePgRow(res.rows[0]) : null, error: null };
        }
        return { data: res.rows.map((r) => normalizePgRow(r)), error: null };
      }

      if (this.op === 'delete') {
        const whereSql = compileWhereClause(this.filters, values);
        let sql = `DELETE FROM ${this.tableRef}${whereSql}`;
        if (this.returning) {
          sql += ` RETURNING ${compileSelectProjection(this.selectCols)}`;
        }
        const res = await this.pool.query(sql, values);
        if (!this.returning) return { data: null, error: null };
        return { data: res.rows.map((r) => normalizePgRow(r)), error: null };
      }

      return { data: null, error: null };
    } catch (err) {
      return { data: null, error: normalizePgError(err) };
    }
  }

  then<TResult1 = QueryResult<unknown>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<unknown>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

let cachedPool: { connStr: string; pool: Pool } | null = null;

export function getRailwayPgPool(): Pool | null {
  const connStr = resolveActivePostgresConnectionString();
  if (!connStr) return null;
  if (cachedPool && cachedPool.connStr === connStr) {
    return cachedPool.pool;
  }
  const poolMax = Math.min(50, Math.max(2, Number(process.env.PG_POOL_MAX || 12) || 12));
  const statementTimeoutMs = Math.min(
    60000,
    Math.max(2000, Number(process.env.PG_STATEMENT_TIMEOUT_MS || 15000) || 15000)
  );
  const pool = new Pool({
    connectionString: connStr,
    ssl: resolvePostgresSslOption(connStr),
    max: poolMax,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 8000,
    keepAlive: true,
    statement_timeout: statementTimeoutMs,
    query_timeout: statementTimeoutMs,
  });
  pool.on('error', (err) => {
    console.error('[pgBackend] Unexpected idle pool client error:', (err as Error).message);
  });
  cachedPool = { connStr, pool };
  return pool;
}

export async function closeRailwayPgPool(): Promise<void> {
  if (!cachedPool) return;
  const toClose = cachedPool.pool;
  cachedPool = null;
  await toClose.end().catch(() => {});
}

export interface PostgresRateLimitPool {
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    values?: unknown[]
  ): Promise<{ rows: T[] }>;
}

export async function consumePostgresRateLimitBucket(
  pool: PostgresRateLimitPool,
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSeconds: number; requestCount: number }> {
  const safeWindowMs = Math.max(1000, Math.floor(windowMs));
  const safeMax = Math.max(1, Math.floor(maxRequests));
  const sql = `
    INSERT INTO public.rate_limit_buckets (bucket_key, window_start, request_count, expires_at)
    VALUES ($1, clock_timestamp(), 1, clock_timestamp() + ($2::bigint * interval '1 millisecond'))
    ON CONFLICT (bucket_key) DO UPDATE SET
      window_start = CASE
        WHEN public.rate_limit_buckets.expires_at <= clock_timestamp() THEN clock_timestamp()
        ELSE public.rate_limit_buckets.window_start
      END,
      request_count = CASE
        WHEN public.rate_limit_buckets.expires_at <= clock_timestamp() THEN 1
        ELSE public.rate_limit_buckets.request_count + 1
      END,
      expires_at = CASE
        WHEN public.rate_limit_buckets.expires_at <= clock_timestamp() THEN clock_timestamp() + ($2::bigint * interval '1 millisecond')
        ELSE public.rate_limit_buckets.expires_at
      END
    RETURNING
      request_count,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (expires_at - clock_timestamp()))))::integer AS retry_after_seconds
  `;
  const res = await pool.query<{ request_count: number; retry_after_seconds: number }>(sql, [
    bucketKey,
    safeWindowMs,
  ]);
  const row = res.rows[0];
  const requestCount = Number(row?.request_count ?? 1);
  const retryAfterSeconds = Math.max(
    1,
    Number(row?.retry_after_seconds ?? Math.ceil(safeWindowMs / 1000))
  );
  const allowed = requestCount <= safeMax;

  if (Math.random() < 0.02) {
    void pool
      .query(
        `DELETE FROM public.rate_limit_buckets WHERE expires_at < clock_timestamp() - interval '5 minutes'`
      )
      .catch(() => {});
  }

  return {
    allowed,
    retryAfterSeconds: allowed ? 0 : retryAfterSeconds,
    requestCount,
  };
}

const MAX_PASSWORD_LENGTH = 512;
const DUMMY_BCRYPT_HASH = bcrypt.hashSync('little-moments-timing-guard', 10);

function hashPasswordCompat(password: string): string {
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error('Password exceeds maximum allowed length.');
  }
  return bcrypt.hashSync(password, 10);
}

export function verifyPasswordCompat(password: string, storedHash: string): boolean {
  if (!password || !storedHash || password.length > MAX_PASSWORD_LENGTH) return false;
  if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$') || storedHash.startsWith('$2y$')) {
    return bcrypt.compareSync(password, storedHash);
  }
  if (storedHash.includes(':')) {
    return verifySecret(password, storedHash);
  }
  return false;
}

function verifyHs256Jwt(token: string, secret: string): { sub?: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [hdr, payload, sig] = parts;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${hdr}.${payload}`)
      .digest('base64url');
    const sBuf = Buffer.from(sig);
    const eBuf = Buffer.from(expected);
    if (sBuf.length !== eBuf.length || !crypto.timingSafeEqual(sBuf, eBuf)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function createRailwayPgClient() {
  const pool = getRailwayPgPool();
  if (!pool) return null;
  const storage = createRailwayObjectStorageAdapter();

  return {
    from(table: string) {
      return new RailwayQueryBuilder(pool, table);
    },

    async rpc(
      fnName: string,
      params: Record<string, unknown> = {}
    ): Promise<{ data: unknown; error: { message: string; code?: string } | null }> {
      try {
        if (fnName === 'accept_family_invitation_atomic') {
          const res = await pool.query<{ result: unknown }>(
            `SELECT public.accept_family_invitation_atomic($1, $2::uuid, $3, $4, $5) AS result`,
            [
              params.p_token_hash ?? null,
              params.p_user_id ?? null,
              params.p_preferred_name ?? null,
              params.p_profile_name ?? null,
              params.p_user_email ?? null,
            ]
          );
          return { data: res.rows[0]?.result ?? null, error: null };
        }
        return {
          data: null,
          error: { message: `Function ${fnName} not found`, code: 'PGRST202' },
        };
      } catch (err) {
        return { data: null, error: normalizePgError(err) };
      }
    },

    auth: {
      admin: {
        async createUser(input: {
          email: string;
          password: string;
          email_confirm?: boolean;
          user_metadata?: Record<string, unknown>;
        }) {
          const normalizedEmail = input.email.trim().toLowerCase();
          try {
            const existing = await pool.query<{ id: string }>(
              'SELECT id FROM auth.users WHERE LOWER(email) = $1 LIMIT 1',
              [normalizedEmail]
            );
            if (existing.rows.length > 0) {
              return {
                data: { user: null },
                error: { message: 'User already registered' },
              };
            }
            const id = crypto.randomUUID();
            const pwHash = hashPasswordCompat(input.password);
            const now = new Date().toISOString();
            const meta = JSON.stringify(input.user_metadata || {});
            await pool.query(
              `INSERT INTO auth.users (
                id, instance_id, aud, role, email, encrypted_password,
                email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                created_at, updated_at
              ) VALUES (
                $1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
                $2, $3, $4, '{"provider":"email","providers":["email"]}'::jsonb, $5::jsonb, $6, $6
              )`,
              [
                id,
                normalizedEmail,
                pwHash,
                input.email_confirm === false ? null : now,
                meta,
                now,
              ]
            );
            return {
              data: {
                user: {
                  id,
                  email: normalizedEmail,
                  user_metadata: input.user_metadata || {},
                },
              },
              error: null,
            };
          } catch (err) {
            return { data: { user: null }, error: normalizePgError(err) };
          }
        },

        async updateUserById(
          userId: string,
          attrs: { password?: string; email?: string; user_metadata?: Record<string, unknown> }
        ) {
          try {
            const updates: string[] = [];
            const vals: unknown[] = [];
            if (attrs.password) {
              vals.push(hashPasswordCompat(attrs.password));
              updates.push(`encrypted_password = $${vals.length}`);
            }
            if (attrs.email) {
              vals.push(attrs.email.trim().toLowerCase());
              updates.push(`email = $${vals.length}`);
            }
            if (attrs.user_metadata) {
              vals.push(JSON.stringify(attrs.user_metadata));
              updates.push(`raw_user_meta_data = $${vals.length}::jsonb`);
            }
            updates.push(`updated_at = now()`);
            vals.push(userId);
            const res = await pool.query<{ id: string; email: string }>(
              `UPDATE auth.users SET ${updates.join(', ')} WHERE id = $${vals.length}::uuid RETURNING id, email`,
              vals
            );
            if (res.rows.length === 0) {
              return { data: { user: null }, error: { message: 'User not found' } };
            }
            return { data: { user: res.rows[0] }, error: null };
          } catch (err) {
            return { data: { user: null }, error: normalizePgError(err) };
          }
        },

        async deleteUser(userId: string) {
          try {
            await pool.query('DELETE FROM auth.users WHERE id = $1::uuid', [userId]);
            return { data: { user: null }, error: null };
          } catch (err) {
            return { data: { user: null }, error: normalizePgError(err) };
          }
        },
      },

      async signInWithPassword(input: { email: string; password: string }) {
        const normalizedEmail = input.email.trim().toLowerCase();
        if (!input.password || input.password.length > MAX_PASSWORD_LENGTH) {
          return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
        }
        try {
          const res = await pool.query<{
            id: string;
            email: string;
            encrypted_password: string | null;
            email_confirmed_at: string | null;
            raw_user_meta_data: Record<string, unknown> | null;
          }>(
            `SELECT id, email, encrypted_password, email_confirmed_at::text, raw_user_meta_data
             FROM auth.users WHERE LOWER(email) = $1 LIMIT 1`,
            [normalizedEmail]
          );
          const row = res.rows[0];
          if (!row || !row.encrypted_password) {
            bcrypt.compareSync(input.password, DUMMY_BCRYPT_HASH);
            return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
          }
          if (!verifyPasswordCompat(input.password, row.encrypted_password)) {
            return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
          }
          return {
            data: {
              user: {
                id: row.id,
                email: row.email,
                user_metadata: row.raw_user_meta_data || {},
              },
              session: null,
            },
            error: null,
          };
        } catch (err) {
          return { data: { user: null, session: null }, error: normalizePgError(err) };
        }
      },

      async getUser(jwt: string) {
        try {
          let userId = '';
          const localPayload = verifyToken(jwt);
          if (localPayload?.sub) {
            userId = localPayload.sub;
          } else {
            const secret = resolveJwtSecret();
            if (secret) {
              const verified = verifyHs256Jwt(jwt, secret);
              if (verified?.sub) userId = verified.sub;
            }
          }
          if (!userId) {
            return { data: { user: null }, error: { message: 'Invalid JWT' } };
          }
          const res = await pool.query<{
            id: string;
            email: string;
            raw_user_meta_data: Record<string, unknown> | null;
          }>(
            'SELECT id, email, raw_user_meta_data FROM auth.users WHERE id = $1::uuid LIMIT 1',
            [userId]
          );
          const row = res.rows[0];
          if (!row) return { data: { user: null }, error: { message: 'User not found' } };
          return {
            data: {
              user: {
                id: row.id,
                email: row.email,
                user_metadata: row.raw_user_meta_data || {},
              },
            },
            error: null,
          };
        } catch (err) {
          return { data: { user: null }, error: normalizePgError(err) };
        }
      },
    },

    storage,
  };
}
