import crypto from 'node:crypto';
import type {
  BrandBannerAdminResponse,
  BrandBannerConfig,
  BrandBannerHistoryRecord,
  BrandBannerId,
  BrandIdentityPublicResponse,
  BrandLogoAdminResponse,
  BrandLogoConfig,
  BrandLogoHistoryRecord,
  BrandLogoId,
  UserProfile,
} from '../src/types/calendar.ts';
import {
  buildDefaultBrandBannerConfig,
  buildDefaultBrandLogoConfig,
  isSafeBrandArtworkInput,
  isValidBrandBannerId,
  isValidBrandLogoId,
  mergeBrandBannerConfig,
  mergeBrandLogoConfig,
} from '../src/lib/brandIdentity.ts';
import { publicResponseCache } from './cache.ts';
import { getSupabaseAdminClient, readLocalDb, writeLocalDb } from './store.ts';

const PUBLIC_BRAND_CACHE_KEY = 'public:brand-identity';

function isMissingBrandRelationError(err?: { message?: string; code?: string } | null): boolean {
  if (!err) return false;
  const msg = String(err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

function validateBannerPayload(updates: Partial<BrandBannerConfig>): void {
  if (updates.active_banner_id !== undefined && !isValidBrandBannerId(updates.active_banner_id)) {
    throw new Error('Please choose a valid brand banner concept.');
  }
  if (
    updates.desktop_artwork_key !== undefined &&
    !isSafeBrandArtworkInput(updates.desktop_artwork_key)
  ) {
    throw new Error('Invalid desktop banner artwork reference.');
  }
  if (
    updates.tablet_artwork_key !== undefined &&
    !isSafeBrandArtworkInput(updates.tablet_artwork_key)
  ) {
    throw new Error('Invalid tablet banner artwork reference.');
  }
  if (
    updates.mobile_artwork_key !== undefined &&
    !isSafeBrandArtworkInput(updates.mobile_artwork_key)
  ) {
    throw new Error('Invalid mobile banner artwork reference.');
  }
  if (
    updates.focal_point !== undefined &&
    !['center', 'top', 'bottom', 'left', 'right'].includes(updates.focal_point)
  ) {
    throw new Error('Invalid banner focal point.');
  }
  if (
    updates.overlay_style !== undefined &&
    !['none', 'soft', 'editorial', 'warm-scrim'].includes(updates.overlay_style)
  ) {
    throw new Error('Invalid banner contrast overlay style.');
  }
  if (
    updates.text_alignment !== undefined &&
    !['left', 'center'].includes(updates.text_alignment)
  ) {
    throw new Error('Invalid banner text alignment.');
  }
  if (
    updates.text_placement !== undefined &&
    !['split-left', 'overlay-bottom', 'overlay-center'].includes(updates.text_placement)
  ) {
    throw new Error('Invalid banner text placement.');
  }
}

function validateLogoPayload(updates: Partial<BrandLogoConfig>): void {
  if (updates.active_logo_id !== undefined && !isValidBrandLogoId(updates.active_logo_id)) {
    throw new Error('Please choose a valid logo variation.');
  }
  if (
    updates.logo_size !== undefined &&
    !['sm', 'md', 'lg', 'xl'].includes(updates.logo_size)
  ) {
    throw new Error('Invalid logo size.');
  }
  if (
    updates.alignment !== undefined &&
    !['left', 'center', 'right'].includes(updates.alignment)
  ) {
    throw new Error('Invalid logo alignment.');
  }
  if (
    updates.display_mode !== undefined &&
    !['symbol-wordmark', 'symbol-only', 'wordmark-only'].includes(updates.display_mode)
  ) {
    throw new Error('Invalid logo display mode.');
  }
  if (
    updates.tone_mode !== undefined &&
    !['auto', 'light', 'dark', 'burgundy'].includes(updates.tone_mode)
  ) {
    throw new Error('Invalid logo contrast tone mode.');
  }
  if (
    updates.header_size !== undefined &&
    !['compact', 'balanced', 'prominent'].includes(updates.header_size)
  ) {
    throw new Error('Invalid header logo size.');
  }
}

export class BrandIdentityService {
  async getBanner(): Promise<{ banner: BrandBannerConfig; hasPrevious: boolean }> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const [{ data: row, error }, { count }] = await Promise.all([
          sb
            .from('brand_banner_settings')
            .select('*')
            .eq('singleton_key', 'default')
            .maybeSingle(),
          sb.from('brand_banner_history').select('id', { count: 'exact', head: true }),
        ]);

        if (!error && row) {
          return {
            banner: mergeBrandBannerConfig(row as Partial<BrandBannerConfig>),
            hasPrevious: (count || 0) > 0,
          };
        }
        if (error && !isMissingBrandRelationError(error)) {
          throw new Error(error.message);
        }
      } catch (err) {
        if (!isMissingBrandRelationError(err as { message?: string; code?: string })) {
          throw err;
        }
      }
    }

    const db = readLocalDb();
    return {
      banner: mergeBrandBannerConfig(db.brandBanner),
      hasPrevious: (db.brandBannerHistory || []).length > 0,
    };
  }

  async getLogo(): Promise<{ logo: BrandLogoConfig; hasPrevious: boolean }> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const [{ data: row, error }, { count }] = await Promise.all([
          sb
            .from('brand_logo_settings')
            .select('*')
            .eq('singleton_key', 'default')
            .maybeSingle(),
          sb.from('brand_logo_history').select('id', { count: 'exact', head: true }),
        ]);

        if (!error && row) {
          return {
            logo: mergeBrandLogoConfig(row as Partial<BrandLogoConfig>),
            hasPrevious: (count || 0) > 0,
          };
        }
        if (error && !isMissingBrandRelationError(error)) {
          throw new Error(error.message);
        }
      } catch (err) {
        if (!isMissingBrandRelationError(err as { message?: string; code?: string })) {
          throw err;
        }
      }
    }

    const db = readLocalDb();
    return {
      logo: mergeBrandLogoConfig(db.brandLogo),
      hasPrevious: (db.brandLogoHistory || []).length > 0,
    };
  }

  async getPublicBrandIdentity(): Promise<BrandIdentityPublicResponse> {
    const cached = publicResponseCache.get<BrandIdentityPublicResponse>(PUBLIC_BRAND_CACHE_KEY);
    if (cached) return cached;

    const [{ banner, hasPrevious: hasPreviousBanner }, { logo, hasPrevious: hasPreviousLogo }] =
      await Promise.all([this.getBanner(), this.getLogo()]);

    const result: BrandIdentityPublicResponse = {
      banner,
      logo,
      hasPreviousBanner,
      hasPreviousLogo,
    };
    publicResponseCache.set(PUBLIC_BRAND_CACHE_KEY, result, 60_000);
    return result;
  }

  // ---------------------------------------------------------------------------
  // Section 1: Independent Brand Banner Administration
  // ---------------------------------------------------------------------------
  async getAdminBanner(): Promise<BrandBannerAdminResponse> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const [{ banner, hasPrevious }, histRes] = await Promise.all([
          this.getBanner(),
          sb
            .from('brand_banner_history')
            .select('*')
            .order('changed_at', { ascending: false })
            .limit(20),
        ]);
        if (!histRes.error) {
          return {
            banner,
            history: (histRes.data || []) as BrandBannerHistoryRecord[],
            hasPrevious,
          };
        }
      } catch {
        // Fallback to local store below
      }
    }

    const db = readLocalDb();
    const history = (db.brandBannerHistory || []).slice(0, 20);
    return {
      banner: mergeBrandBannerConfig(db.brandBanner),
      history,
      hasPrevious: history.length > 0,
    };
  }

  async updateBanner(
    updates: Partial<BrandBannerConfig>,
    actor?: UserProfile | null
  ): Promise<BrandBannerAdminResponse> {
    validateBannerPayload(updates);

    const { banner: current } = await this.getBanner();
    const nextMerged = mergeBrandBannerConfig({
      ...current,
      ...updates,
      active_banner_id: (updates.active_banner_id || current.active_banner_id) as BrandBannerId,
    });

    const now = new Date().toISOString();
    const safeActorId = actor?.id && actor.id !== 'env-admin' ? actor.id : null;
    const actorEmail = actor?.email || 'platform-admin';

    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data: savedRow, error } = await sb
          .from('brand_banner_settings')
          .upsert(
            {
              singleton_key: 'default',
              active_banner_id: nextMerged.active_banner_id,
              desktop_artwork_key: nextMerged.desktop_artwork_key,
              tablet_artwork_key: nextMerged.tablet_artwork_key,
              mobile_artwork_key: nextMerged.mobile_artwork_key,
              focal_point: nextMerged.focal_point,
              overlay_style: nextMerged.overlay_style,
              show_headline: nextMerged.show_headline,
              show_supporting_text: nextMerged.show_supporting_text,
              show_logo_badge: nextMerged.show_logo_badge,
              text_alignment: nextMerged.text_alignment,
              text_placement: nextMerged.text_placement,
              custom_headline: nextMerged.custom_headline,
              custom_supporting_text: nextMerged.custom_supporting_text,
              show_golden_thread: nextMerged.show_golden_thread,
              updated_by: safeActorId,
              updated_at: now,
            },
            { onConflict: 'singleton_key' }
          )
          .select('*')
          .single();

        if (!error && savedRow) {
          const savedBanner = mergeBrandBannerConfig(savedRow as Partial<BrandBannerConfig>);
          await sb.from('brand_banner_history').insert({
            previous_banner_id: current.active_banner_id,
            new_banner_id: savedBanner.active_banner_id,
            previous_snapshot: current,
            new_snapshot: savedBanner,
            changed_by: safeActorId,
            changed_by_email: actorEmail,
            changed_at: now,
          });
          publicResponseCache.delete(PUBLIC_BRAND_CACHE_KEY);
          return this.getAdminBanner();
        }
        if (error && !isMissingBrandRelationError(error)) {
          throw new Error(error.message);
        }
      } catch (err) {
        if (!isMissingBrandRelationError(err as { message?: string; code?: string })) {
          throw err;
        }
      }
    }

    const db = readLocalDb();
    const savedBanner: BrandBannerConfig = {
      ...nextMerged,
      id: current.id || 'default',
      updated_by: safeActorId,
      updated_at: now,
    };
    const historyEntry: BrandBannerHistoryRecord = {
      id: crypto.randomUUID(),
      previous_banner_id: current.active_banner_id,
      new_banner_id: savedBanner.active_banner_id,
      previous_snapshot: current,
      new_snapshot: savedBanner,
      changed_by: safeActorId,
      changed_by_email: actorEmail,
      changed_at: now,
    };
    db.brandBanner = savedBanner;
    db.brandBannerHistory = [historyEntry, ...(db.brandBannerHistory || [])].slice(0, 30);
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: safeActorId,
        calendar_id: null,
        memory_wall_id: null,
        action: 'brand_banner_published',
        details: {
          previous_banner_id: current.active_banner_id,
          new_banner_id: savedBanner.active_banner_id,
          actor_email: actorEmail,
        },
        created_at: now,
      },
      ...(db.activityLogs || []),
    ].slice(0, 300);
    writeLocalDb(db);
    publicResponseCache.delete(PUBLIC_BRAND_CACHE_KEY);
    return this.getAdminBanner();
  }

  async restorePreviousBanner(actor?: UserProfile | null): Promise<BrandBannerAdminResponse> {
    const { history } = await this.getAdminBanner();
    const latest = history[0];
    if (!latest || !latest.previous_snapshot) {
      throw new Error('No previous brand banner history is available to restore.');
    }
    const prev = mergeBrandBannerConfig(latest.previous_snapshot);
    return this.updateBanner(
      {
        active_banner_id: prev.active_banner_id,
        desktop_artwork_key: prev.desktop_artwork_key,
        tablet_artwork_key: prev.tablet_artwork_key,
        mobile_artwork_key: prev.mobile_artwork_key,
        focal_point: prev.focal_point,
        overlay_style: prev.overlay_style,
        show_headline: prev.show_headline,
        show_supporting_text: prev.show_supporting_text,
        show_logo_badge: prev.show_logo_badge,
        text_alignment: prev.text_alignment,
        text_placement: prev.text_placement,
        custom_headline: prev.custom_headline,
        custom_supporting_text: prev.custom_supporting_text,
        show_golden_thread: prev.show_golden_thread,
      },
      actor
    );
  }

  async resetBanner(
    bannerId?: BrandBannerId,
    actor?: UserProfile | null
  ): Promise<BrandBannerAdminResponse> {
    const defaults = buildDefaultBrandBannerConfig(bannerId || 'story-forever');
    return this.updateBanner(defaults, actor);
  }

  // ---------------------------------------------------------------------------
  // Section 2: Independent Logo Collection Administration
  // ---------------------------------------------------------------------------
  async getAdminLogo(): Promise<BrandLogoAdminResponse> {
    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const [{ logo, hasPrevious }, histRes] = await Promise.all([
          this.getLogo(),
          sb
            .from('brand_logo_history')
            .select('*')
            .order('changed_at', { ascending: false })
            .limit(20),
        ]);
        if (!histRes.error) {
          return {
            logo,
            history: (histRes.data || []) as BrandLogoHistoryRecord[],
            hasPrevious,
          };
        }
      } catch {
        // Fallback to local store below
      }
    }

    const db = readLocalDb();
    const history = (db.brandLogoHistory || []).slice(0, 20);
    return {
      logo: mergeBrandLogoConfig(db.brandLogo),
      history,
      hasPrevious: history.length > 0,
    };
  }

  async updateLogo(
    updates: Partial<BrandLogoConfig>,
    actor?: UserProfile | null
  ): Promise<BrandLogoAdminResponse> {
    validateLogoPayload(updates);

    const { logo: current } = await this.getLogo();
    const nextMerged = mergeBrandLogoConfig({
      ...current,
      ...updates,
      active_logo_id: (updates.active_logo_id || current.active_logo_id) as BrandLogoId,
    });

    const now = new Date().toISOString();
    const safeActorId = actor?.id && actor.id !== 'env-admin' ? actor.id : null;
    const actorEmail = actor?.email || 'platform-admin';

    const sb = getSupabaseAdminClient();
    if (sb) {
      try {
        const { data: savedRow, error } = await sb
          .from('brand_logo_settings')
          .upsert(
            {
              singleton_key: 'default',
              active_logo_id: nextMerged.active_logo_id,
              logo_size: nextMerged.logo_size,
              alignment: nextMerged.alignment,
              display_mode: nextMerged.display_mode,
              tone_mode: nextMerged.tone_mode,
              header_size: nextMerged.header_size,
              compact_mobile: nextMerged.compact_mobile,
              updated_by: safeActorId,
              updated_at: now,
            },
            { onConflict: 'singleton_key' }
          )
          .select('*')
          .single();

        if (!error && savedRow) {
          const savedLogo = mergeBrandLogoConfig(savedRow as Partial<BrandLogoConfig>);
          await sb.from('brand_logo_history').insert({
            previous_logo_id: current.active_logo_id,
            new_logo_id: savedLogo.active_logo_id,
            previous_snapshot: current,
            new_snapshot: savedLogo,
            changed_by: safeActorId,
            changed_by_email: actorEmail,
            changed_at: now,
          });
          publicResponseCache.delete(PUBLIC_BRAND_CACHE_KEY);
          return this.getAdminLogo();
        }
        if (error && !isMissingBrandRelationError(error)) {
          throw new Error(error.message);
        }
      } catch (err) {
        if (!isMissingBrandRelationError(err as { message?: string; code?: string })) {
          throw err;
        }
      }
    }

    const db = readLocalDb();
    const savedLogo: BrandLogoConfig = {
      ...nextMerged,
      id: current.id || 'default',
      updated_by: safeActorId,
      updated_at: now,
    };
    const historyEntry: BrandLogoHistoryRecord = {
      id: crypto.randomUUID(),
      previous_logo_id: current.active_logo_id,
      new_logo_id: savedLogo.active_logo_id,
      previous_snapshot: current,
      new_snapshot: savedLogo,
      changed_by: safeActorId,
      changed_by_email: actorEmail,
      changed_at: now,
    };
    db.brandLogo = savedLogo;
    db.brandLogoHistory = [historyEntry, ...(db.brandLogoHistory || [])].slice(0, 30);
    db.activityLogs = [
      {
        id: crypto.randomUUID(),
        user_id: safeActorId,
        calendar_id: null,
        memory_wall_id: null,
        action: 'brand_logo_published',
        details: {
          previous_logo_id: current.active_logo_id,
          new_logo_id: savedLogo.active_logo_id,
          actor_email: actorEmail,
        },
        created_at: now,
      },
      ...(db.activityLogs || []),
    ].slice(0, 300);
    writeLocalDb(db);
    publicResponseCache.delete(PUBLIC_BRAND_CACHE_KEY);
    return this.getAdminLogo();
  }

  async restorePreviousLogo(actor?: UserProfile | null): Promise<BrandLogoAdminResponse> {
    const { history } = await this.getAdminLogo();
    const latest = history[0];
    if (!latest || !latest.previous_snapshot) {
      throw new Error('No previous platform logo history is available to restore.');
    }
    const prev = mergeBrandLogoConfig(latest.previous_snapshot);
    return this.updateLogo(
      {
        active_logo_id: prev.active_logo_id,
        logo_size: prev.logo_size,
        alignment: prev.alignment,
        display_mode: prev.display_mode,
        tone_mode: prev.tone_mode,
        header_size: prev.header_size,
        compact_mobile: prev.compact_mobile,
      },
      actor
    );
  }

  async resetLogo(
    logoId?: BrandLogoId,
    actor?: UserProfile | null
  ): Promise<BrandLogoAdminResponse> {
    const defaults = buildDefaultBrandLogoConfig(logoId || 'primary');
    return this.updateLogo(defaults, actor);
  }
}

export const brandIdentityService = new BrandIdentityService();
