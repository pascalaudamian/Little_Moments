-- =============================================================================
-- 24 Little Moments – Phase 6: Growth & International Expansion
-- Migration 016: Template Marketplace, Referrals Engine & Fraud Controls,
--   Multi-Language Locale Support, Seasonal Campaigns, Print-on-Demand Books,
--   and Privacy-Safe Growth Telemetry.
-- Strictly additive & idempotent. Preserves all existing data & RLS policies.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Profile Locale Preference
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS preferred_locale TEXT NOT NULL DEFAULT 'en';

-- -----------------------------------------------------------------------------
-- 2. Template Marketplace, Creator Profiles & Moderation
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.creator_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_creator_profiles_updated_at ON public.creator_profiles;
CREATE TRIGGER trg_creator_profiles_updated_at
  BEFORE UPDATE ON public.creator_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.template_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  localized_names JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.marketplace_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  creator_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  category_slug TEXT NOT NULL DEFAULT 'family',
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  localized_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  experience_type TEXT NOT NULL DEFAULT 'memory_wall',
  supported_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  theme_id TEXT NOT NULL DEFAULT 'elegant-christmas',
  design_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  starter_chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  starter_prompts JSONB NOT NULL DEFAULT '[]'::jsonb,
  preview_image TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_review', 'approved', 'published', 'rejected', 'archived')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_editors_pick BOOLEAN NOT NULL DEFAULT FALSE,
  is_seasonal BOOLEAN NOT NULL DEFAULT FALSE,
  seasonal_slug TEXT,
  is_free BOOLEAN NOT NULL DEFAULT TRUE,
  tier_required TEXT NOT NULL DEFAULT 'free' CHECK (tier_required IN ('free', 'premium', 'family')),
  version INTEGER NOT NULL DEFAULT 1,
  views_count INTEGER NOT NULL DEFAULT 0,
  preview_count INTEGER NOT NULL DEFAULT 0,
  apply_count INTEGER NOT NULL DEFAULT 0,
  favorites_count INTEGER NOT NULL DEFAULT 0,
  rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  moderation_notes TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_templates_status_cat
  ON public.marketplace_templates(status, category_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_templates_creator
  ON public.marketplace_templates(creator_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_templates_featured
  ON public.marketplace_templates(is_featured, is_editors_pick, apply_count DESC);

DROP TRIGGER IF EXISTS trg_marketplace_templates_updated_at ON public.marketplace_templates;
CREATE TRIGGER trg_marketplace_templates_updated_at
  BEFORE UPDATE ON public.marketplace_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.template_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.marketplace_templates(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  changelog TEXT NOT NULL DEFAULT '',
  design_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  starter_chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (template_id, version)
);

CREATE TABLE IF NOT EXISTS public.template_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.marketplace_templates(id) ON DELETE CASCADE,
  asset_kind TEXT NOT NULL DEFAULT 'preview' CHECK (asset_kind IN ('preview', 'sticker', 'cover', 'sample_photo')),
  url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.template_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.marketplace_templates(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (template_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.template_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.marketplace_templates(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  target_resource_type TEXT NOT NULL CHECK (target_resource_type IN ('calendar', 'memory_wall', 'experience')),
  target_resource_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_template_applications_tpl
  ON public.template_applications(template_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.template_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.marketplace_templates(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'Family Creator',
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (template_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.template_moderation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.marketplace_templates(id) ON DELETE CASCADE,
  moderator_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  previous_status TEXT,
  next_status TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 3. Referral Lifecycle, Anti-Fraud & Immutable Reward Ledger
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_reward_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  reward_type TEXT NOT NULL CHECK (reward_type IN ('storage_bonus_mb', 'bonus_pdf_exports', 'experience_slot', 'keepsake_badge')),
  reward_value INTEGER NOT NULL DEFAULT 100 CHECK (reward_value > 0),
  qualifying_event TEXT NOT NULL DEFAULT 'first_experience_created',
  max_per_user INTEGER NOT NULL DEFAULT 5 CHECK (max_per_user >= 1),
  max_global INTEGER,
  expiry_days INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_referral_reward_rules_updated_at ON public.referral_reward_rules;
CREATE TRIGGER trg_referral_reward_rules_updated_at
  BEFORE UPDATE ON public.referral_reward_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.referral_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code TEXT NOT NULL,
  referrer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  referred_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  referred_email TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'clicked', 'registered', 'pending_qualification', 'qualified', 'reward_granted', 'rejected', 'expired')),
  fraud_score INTEGER NOT NULL DEFAULT 0,
  fraud_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  ip_hash TEXT,
  device_hash TEXT,
  qualifying_resource_id UUID,
  reward_rule_id UUID REFERENCES public.referral_reward_rules(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_events_code ON public.referral_events(referral_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referral_events_referrer ON public.referral_events(referrer_user_id, status);
CREATE INDEX IF NOT EXISTS idx_referral_events_referred ON public.referral_events(referred_user_id);

DROP TRIGGER IF EXISTS trg_referral_events_updated_at ON public.referral_events;
CREATE TRIGGER trg_referral_events_updated_at
  BEFORE UPDATE ON public.referral_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.referral_reward_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_event_id UUID REFERENCES public.referral_events(id) ON DELETE SET NULL,
  rule_id UUID REFERENCES public.referral_reward_rules(id) ON DELETE SET NULL,
  reward_type TEXT NOT NULL,
  reward_value INTEGER NOT NULL DEFAULT 0,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'granted' CHECK (status IN ('granted', 'revoked', 'expired')),
  expires_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_reward_ledger_user ON public.referral_reward_ledger(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.referral_fraud_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code TEXT NOT NULL DEFAULT '',
  referrer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  ip_hash TEXT,
  device_hash TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 4. Seasonal Experiences & Campaign Scheduler
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.seasonal_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  season_key TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  localized_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  hero_image TEXT NOT NULL DEFAULT '',
  banner_palette JSONB NOT NULL DEFAULT '{"bg":"#FFF8F3","accent":"#8F1238","text":"#3D2B2E"}'::jsonb,
  stickers JSONB NOT NULL DEFAULT '[]'::jsonb,
  suggested_prompts JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured_template_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'active', 'ended', 'archived')),
  is_preview_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_seasonal_campaigns_status_window
  ON public.seasonal_campaigns(status, starts_at, ends_at);

DROP TRIGGER IF EXISTS trg_seasonal_campaigns_updated_at ON public.seasonal_campaigns;
CREATE TRIGGER trg_seasonal_campaigns_updated_at
  BEFORE UPDATE ON public.seasonal_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.seasonal_campaign_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.seasonal_campaigns(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('impression', 'preview', 'apply', 'creation', 'favorite')),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  template_id UUID REFERENCES public.marketplace_templates(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_seasonal_campaign_events_campaign
  ON public.seasonal_campaign_events(campaign_id, event_type, created_at DESC);

-- -----------------------------------------------------------------------------
-- 5. Print-on-Demand Memory Books & Sandbox Order Pipeline
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.print_book_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_resource_type TEXT NOT NULL CHECK (source_resource_type IN ('calendar', 'memory_wall', 'experience')),
  source_resource_id UUID NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL DEFAULT 'square_8x8' CHECK (format IN ('square_8x8', 'portrait_8x10', 'landscape_11x8')),
  cover_style TEXT NOT NULL DEFAULT 'linen_foil',
  cover_color TEXT NOT NULL DEFAULT '#FAF6F0',
  accent_color TEXT NOT NULL DEFAULT '#8F1238',
  cover_image_url TEXT,
  paper_finish TEXT NOT NULL DEFAULT 'matte_archival' CHECK (paper_finish IN ('matte_archival', 'silk_satin')),
  binding_type TEXT NOT NULL DEFAULT 'hardcover_layflat' CHECK (binding_type IN ('hardcover_layflat', 'softcover_perfect')),
  preflight_status TEXT NOT NULL DEFAULT 'pending' CHECK (preflight_status IN ('pending', 'ready', 'warnings', 'failed')),
  preflight_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  page_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'preview_ready', 'ordered', 'archived')),
  draft_version INTEGER NOT NULL DEFAULT 1,
  client_idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_print_book_projects_owner
  ON public.print_book_projects(owner_user_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_print_book_projects_updated_at ON public.print_book_projects;
CREATE TRIGGER trg_print_book_projects_updated_at
  BEFORE UPDATE ON public.print_book_projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.print_book_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.print_book_projects(id) ON DELETE CASCADE,
  page_index INTEGER NOT NULL,
  layout_type TEXT NOT NULL DEFAULT 'photo_caption'
    CHECK (layout_type IN ('cover', 'single_photo', 'photo_caption', 'two_up', 'text_tribute', 'collage_grid')),
  title TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  date_label TEXT NOT NULL DEFAULT '',
  photo_storage_path TEXT,
  photo_url TEXT,
  photo_crop JSONB NOT NULL DEFAULT '{"x":0,"y":0,"scale":1}'::jsonb,
  background_color TEXT NOT NULL DEFAULT '#FAF6F0',
  text_color TEXT NOT NULL DEFAULT '#2F2623',
  source_entry_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_print_book_pages_project
  ON public.print_book_pages(project_id, page_index ASC);

DROP TRIGGER IF EXISTS trg_print_book_pages_updated_at ON public.print_book_pages;
CREATE TRIGGER trg_print_book_pages_updated_at
  BEFORE UPDATE ON public.print_book_pages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.print_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.print_book_projects(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_key TEXT NOT NULL DEFAULT 'sandbox_manual',
  provider_order_ref TEXT,
  is_sandbox BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'preview_ready', 'awaiting_confirmation', 'submitted', 'processing', 'printed', 'shipped', 'delivered', 'cancelled', 'failed')),
  format TEXT NOT NULL DEFAULT 'square_8x8',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 50),
  estimated_cents INTEGER NOT NULL DEFAULT 0 CHECK (estimated_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'EUR',
  shipping_recipient JSONB NOT NULL DEFAULT '{}'::jsonb,
  print_pdf_storage_path TEXT,
  cover_spec JSONB NOT NULL DEFAULT '{}'::jsonb,
  tracking_code TEXT NOT NULL DEFAULT '',
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_print_orders_owner ON public.print_orders(owner_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_print_orders_status ON public.print_orders(status, created_at DESC);

DROP TRIGGER IF EXISTS trg_print_orders_updated_at ON public.print_orders;
CREATE TRIGGER trg_print_orders_updated_at
  BEFORE UPDATE ON public.print_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.print_order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.print_orders(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  previous_status TEXT,
  next_status TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 6. Privacy-Safe Growth Telemetry (PWA installs, Locale changes, Offline syncs)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.growth_telemetry_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  platform TEXT NOT NULL DEFAULT 'web',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_growth_telemetry_name_date
  ON public.growth_telemetry_events(event_name, created_at DESC);

-- -----------------------------------------------------------------------------
-- 7. Row-Level Security Policies
-- -----------------------------------------------------------------------------
ALTER TABLE public.creator_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_moderation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_reward_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_reward_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_fraud_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasonal_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasonal_campaign_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.print_book_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.print_book_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.print_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.print_order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.growth_telemetry_events ENABLE ROW LEVEL SECURITY;

-- Public marketplace & categories read access (only published templates!)
DROP POLICY IF EXISTS "Public view active categories" ON public.template_categories;
CREATE POLICY "Public view active categories"
  ON public.template_categories FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage categories" ON public.template_categories;
CREATE POLICY "Admins manage categories"
  ON public.template_categories FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public view published marketplace templates" ON public.marketplace_templates;
CREATE POLICY "Public view published marketplace templates"
  ON public.marketplace_templates FOR SELECT TO anon, authenticated
  USING (status = 'published' OR creator_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Creators manage own marketplace templates" ON public.marketplace_templates;
CREATE POLICY "Creators manage own marketplace templates"
  ON public.marketplace_templates FOR ALL TO authenticated
  USING (creator_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (creator_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Public view creator profiles" ON public.creator_profiles;
CREATE POLICY "Public view creator profiles"
  ON public.creator_profiles FOR SELECT TO anon, authenticated
  USING (status = 'active' OR user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users manage own creator profile" ON public.creator_profiles;
CREATE POLICY "Users manage own creator profile"
  ON public.creator_profiles FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Read versions of visible templates" ON public.template_versions;
CREATE POLICY "Read versions of visible templates"
  ON public.template_versions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_templates t
      WHERE t.id = template_id AND (t.status = 'published' OR t.creator_user_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Public view template assets for published" ON public.template_assets;
CREATE POLICY "Public view template assets for published"
  ON public.template_assets FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_templates t
      WHERE t.id = template_id AND (t.status = 'published' OR t.creator_user_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Users manage own template favorites" ON public.template_favorites;
CREATE POLICY "Users manage own template favorites"
  ON public.template_favorites FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own template applications" ON public.template_applications;
CREATE POLICY "Users manage own template applications"
  ON public.template_applications FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Public read template reviews" ON public.template_reviews;
CREATE POLICY "Public read template reviews"
  ON public.template_reviews FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Users write own template reviews" ON public.template_reviews;
CREATE POLICY "Users write own template reviews"
  ON public.template_reviews FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Creators and admins read moderation logs" ON public.template_moderation_logs;
CREATE POLICY "Creators and admins read moderation logs"
  ON public.template_moderation_logs FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.marketplace_templates t
      WHERE t.id = template_id AND t.creator_user_id = auth.uid()
    )
  );

-- Referrals strict RLS
DROP POLICY IF EXISTS "Authenticated view active reward rules" ON public.referral_reward_rules;
CREATE POLICY "Authenticated view active reward rules"
  ON public.referral_reward_rules FOR SELECT TO authenticated
  USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage reward rules" ON public.referral_reward_rules;
CREATE POLICY "Admins manage reward rules"
  ON public.referral_reward_rules FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users view own referral events" ON public.referral_events;
CREATE POLICY "Users view own referral events"
  ON public.referral_events FOR SELECT TO authenticated
  USING (referrer_user_id = auth.uid() OR referred_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users view own reward ledger" ON public.referral_reward_ledger;
CREATE POLICY "Users view own reward ledger"
  ON public.referral_reward_ledger FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins view fraud logs" ON public.referral_fraud_logs;
CREATE POLICY "Admins view fraud logs"
  ON public.referral_fraud_logs FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.referral_fraud_logs FROM anon;

-- Seasonal Campaigns RLS
DROP POLICY IF EXISTS "Public view active seasonal campaigns" ON public.seasonal_campaigns;
CREATE POLICY "Public view active seasonal campaigns"
  ON public.seasonal_campaigns FOR SELECT TO anon, authenticated
  USING (status = 'active' OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage seasonal campaigns" ON public.seasonal_campaigns;
CREATE POLICY "Admins manage seasonal campaigns"
  ON public.seasonal_campaigns FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins read seasonal campaign events" ON public.seasonal_campaign_events;
CREATE POLICY "Admins read seasonal campaign events"
  ON public.seasonal_campaign_events FOR SELECT TO authenticated
  USING (public.is_admin());

-- Print Book Projects & Orders strict owner/admin RLS
DROP POLICY IF EXISTS "Owners manage own print book projects" ON public.print_book_projects;
CREATE POLICY "Owners manage own print book projects"
  ON public.print_book_projects FOR ALL TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Owners manage own print book pages" ON public.print_book_pages;
CREATE POLICY "Owners manage own print book pages"
  ON public.print_book_pages FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.print_book_projects p
      WHERE p.id = project_id AND (p.owner_user_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.print_book_projects p
      WHERE p.id = project_id AND (p.owner_user_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Owners view own print orders" ON public.print_orders;
CREATE POLICY "Owners view own print orders"
  ON public.print_orders FOR ALL TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Owners view own print order events" ON public.print_order_events;
CREATE POLICY "Owners view own print order events"
  ON public.print_order_events FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.print_orders o
      WHERE o.id = order_id AND (o.owner_user_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Admins read growth telemetry" ON public.growth_telemetry_events;
CREATE POLICY "Admins read growth telemetry"
  ON public.growth_telemetry_events FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.print_book_projects, public.print_book_pages, public.print_orders, public.print_order_events, public.growth_telemetry_events FROM anon;

NOTIFY pgrst, 'reload schema';
