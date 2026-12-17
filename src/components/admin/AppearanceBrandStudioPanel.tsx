import React, { useEffect, useMemo, useState } from 'react';
import {
  Palette,
  Sparkles,
  Sliders,
  Type,
  LayoutTemplate,
  Eye,
  Settings2,
  Check,
  RotateCcw,
  History,
  AlertTriangle,
  ShieldCheck,
  Undo2,
  Layers,
  Image as ImageIcon,
  Stamp,
  MonitorSmartphone,
} from 'lucide-react';
import type {
  BrandBannerConfig,
  BrandLogoConfig,
  FontChoice,
  GlobalAppearanceConfig,
  GlobalBorderStyle,
  GlobalButtonRadius,
  GlobalButtonStyle,
  GlobalCardRadius,
  GlobalColorTokens,
  GlobalInterfaceDensity,
  GlobalShadowIntensity,
  GlobalThemeId,
} from '../../types/calendar';
import {
  BRAND_BANNER_PRESETS,
  BRAND_LOGO_PRESETS,
  mergeBrandBannerConfig,
  mergeBrandLogoConfig,
} from '../../lib/brandIdentity';
import {
  GLOBAL_THEMES,
  buildDefaultGlobalAppearance,
  evaluateGlobalContrastIssues,
  getGlobalThemeDefinition,
  getReadableForegroundForBg,
  isValidHexColor,
  mergeGlobalAppearance,
} from '../../lib/globalThemes';
import { FONT_FAMILY_MAP, FONT_LABELS } from '../../lib/themes';
import { useI18n } from '../../lib/i18n';
import { getBrandStudioCopy } from '../../lib/brandStudioI18n';
import { useGlobalAppearance } from '../GlobalAppearanceContext';
import { useToast } from '../ToastContext';
import { GlobalThemeInteractivePreview } from './GlobalThemeInteractivePreview';
import { BrandBannersSection } from './BrandBannersSection';
import { LogoCollectionSection } from './LogoCollectionSection';
import { BrandIdentityPreviewStudio } from './BrandIdentityPreviewStudio';
import { BrandLogoArtwork } from '../brand/BrandLogoArtwork';
import { GoldenMemoryThread } from '../brand/GoldenMemoryThread';

type BrandPillar =
  | 'overview'
  | 'banners'
  | 'logos'
  | 'global-theme'
  | 'live-preview';

type ThemeSubSection =
  | 'themes'
  | 'colors'
  | 'typography'
  | 'interface'
  | 'preview'
  | 'settings';

const THEME_SUB_TABS: Array<{
  id: ThemeSubSection;
  label: string;
  icon: typeof Palette;
}> = [
  { id: 'themes', label: 'Global Color Themes', icon: Palette },
  { id: 'colors', label: 'Custom Colors', icon: Sliders },
  { id: 'typography', label: 'Typography', icon: Type },
  { id: 'interface', label: 'Interface Styling', icon: LayoutTemplate },
  { id: 'preview', label: 'Theme Preview', icon: Eye },
  { id: 'settings', label: 'Theme Recovery & Audit', icon: Settings2 },
];

const COLOR_TOKEN_FIELDS: Array<{
  key: keyof GlobalColorTokens;
  label: string;
  purpose: string;
}> = [
  { key: 'primary', label: 'Primary Brand', purpose: 'Primary buttons, active navigation, key focus accents' },
  { key: 'secondary', label: 'Secondary / Hover', purpose: 'Hover states, secondary CTAs, interactive fills' },
  { key: 'accent', label: 'Festive Accent', purpose: 'Badges, highlights, soft decorative trims' },
  { key: 'softAccent', label: 'Soft Accent Surface', purpose: 'Tinted chips, soft callout fills, active badge backdrops' },
  { key: 'highlight', label: 'Golden Highlight', purpose: 'Small decorative icons, star sparks, featured callouts' },
  { key: 'christmasGreen', label: 'Christmas Green', purpose: 'Seasonal evergreen accents and positive confirmations' },
  { key: 'background', label: 'Canvas Background', purpose: 'Main dashboard, login, and studio page background' },
  { key: 'surface', label: 'Card Surface', purpose: 'Cards, sidebars, modals, and elevated containers' },
  { key: 'text', label: 'Deep Text', purpose: 'Primary headings and body copy' },
  { key: 'muted', label: 'Muted Text', purpose: 'Helper labels, captions, and secondary metadata' },
  { key: 'border', label: 'Border Token', purpose: 'Dividers, card outlines, and form borders' },
  { key: 'success', label: 'Success State', purpose: 'Saved states and positive toast notifications' },
  { key: 'warning', label: 'Warning State', purpose: 'Notices and WCAG readability reminders' },
  { key: 'error', label: 'Error / Destructive', purpose: 'Validation errors and revoke actions' },
];

const GLOBAL_FONT_CHOICES: FontChoice[] = [
  'cormorant',
  'playfair',
  'fraunces',
  'lora',
  'plus-jakarta',
  'dm-sans',
  'outfit',
];

export function AppearanceBrandStudioPanel() {
  const { language } = useI18n();
  const studioCopy = getBrandStudioCopy(language);
  const { notify } = useToast();
  const {
    savedAppearance,
    previewAppearance,
    history,
    hasPrevious,
    saving,
    refreshAdminAppearance,
    startPreview,
    exitPreview,
    applyTheme,
    saveCustomAppearance,
    restorePrevious,
    resetAppearance,

    savedBanner,
    refreshAdminBanner,
    savedLogo,
    refreshAdminLogo,
  } = useGlobalAppearance();

  const [pillar, setPillar] = useState<BrandPillar>('overview');
  const [section, setSection] = useState<ThemeSubSection>('themes');

  // Strict state isolation between Pillar 1 (Banner), Pillar 2 (Logo), Pillar 3 (Global Theme)
  const [draftBanner, setDraftBanner] = useState<BrandBannerConfig>(() =>
    mergeBrandBannerConfig(savedBanner)
  );
  const [draftLogo, setDraftLogo] = useState<BrandLogoConfig>(() =>
    mergeBrandLogoConfig(savedLogo)
  );
  const [draft, setDraft] = useState<GlobalAppearanceConfig>(() =>
    mergeGlobalAppearance(savedAppearance)
  );
  const [hexInputs, setHexInputs] = useState<Record<keyof GlobalColorTokens, string>>(
    () => ({
      ...savedAppearance.custom_color_tokens,
      softAccent: savedAppearance.custom_color_tokens.softAccent || savedAppearance.custom_color_tokens.accent,
    })
  );
  const [previewModeTarget, setPreviewModeTarget] = useState<GlobalThemeId | 'draft'>('draft');
  const [themeFilter, setThemeFilter] = useState('');

  useEffect(() => {
    void refreshAdminAppearance();
    void refreshAdminBanner();
    void refreshAdminLogo();
  }, [refreshAdminAppearance, refreshAdminBanner, refreshAdminLogo]);

  useEffect(() => {
    const merged = mergeGlobalAppearance(savedAppearance);
    setDraft(merged);
    setHexInputs({
      ...merged.custom_color_tokens,
      softAccent: merged.custom_color_tokens.softAccent || merged.custom_color_tokens.accent,
    });
  }, [savedAppearance]);

  useEffect(() => {
    setDraftBanner(mergeBrandBannerConfig(savedBanner));
  }, [savedBanner]);

  useEffect(() => {
    setDraftLogo(mergeBrandLogoConfig(savedLogo));
  }, [savedLogo]);

  const activeThemeDef = useMemo(
    () => getGlobalThemeDefinition(savedAppearance.active_theme_id),
    [savedAppearance.active_theme_id]
  );

  const draftThemeDef = useMemo(
    () => getGlobalThemeDefinition(draft.active_theme_id),
    [draft.active_theme_id]
  );

  const invalidHexKeys = useMemo(() => {
    return (Object.keys(hexInputs) as Array<keyof GlobalColorTokens>).filter(
      (k) => !isValidHexColor(hexInputs[k] || '')
    );
  }, [hexInputs]);

  const contrastWarnings = useMemo(
    () => evaluateGlobalContrastIssues(draft.custom_color_tokens),
    [draft.custom_color_tokens]
  );

  const hasUnsavedDraftChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedAppearance),
    [draft, savedAppearance]
  );

  const handleColorInputChange = (key: keyof GlobalColorTokens, rawValue: string) => {
    const normalizedInput = rawValue.startsWith('#') ? rawValue : `#${rawValue}`;
    setHexInputs((prev) => ({ ...prev, [key]: normalizedInput.toUpperCase() }));
    if (isValidHexColor(normalizedInput)) {
      setDraft((prev) => ({
        ...prev,
        custom_color_tokens: {
          ...prev.custom_color_tokens,
          [key]: normalizedInput.toUpperCase(),
        },
      }));
    }
  };

  const handleResetSingleToken = (key: keyof GlobalColorTokens) => {
    const themeDefault = draftThemeDef.colors[key] || draftThemeDef.colors.accent;
    setHexInputs((prev) => ({ ...prev, [key]: themeDefault }));
    setDraft((prev) => ({
      ...prev,
      custom_color_tokens: {
        ...prev.custom_color_tokens,
        [key]: themeDefault,
      },
    }));
  };

  const handleSaveCustomColorsOrSettings = async () => {
    if (invalidHexKeys.length > 0) {
      notify(
        `Please enter valid 6-digit HEX colors (e.g. #8F1238) for: ${invalidHexKeys.join(', ')}.`,
        'error'
      );
      return;
    }
    try {
      await saveCustomAppearance({
        active_theme_id: draft.active_theme_id,
        custom_color_tokens: draft.custom_color_tokens,
        typography_settings: draft.typography_settings,
        interface_settings: draft.interface_settings,
      });
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const previewConfigForPlayground: GlobalAppearanceConfig = useMemo(() => {
    if (previewModeTarget === 'draft') return draft;
    return buildDefaultGlobalAppearance(previewModeTarget);
  }, [draft, previewModeTarget]);

  const openThemeSubsection = (sub: ThemeSubSection) => {
    setPillar('global-theme');
    setSection(sub);
  };

  const activeBannerPreset = BRAND_BANNER_PRESETS[savedBanner.active_banner_id];
  const activeLogoPreset = BRAND_LOGO_PRESETS[savedLogo.active_logo_id];

  const PILLAR_TABS: Array<{
    id: BrandPillar;
    label: string;
    icon: typeof Layers;
  }> = [
    { id: 'overview', label: studioCopy.pillars.overview, icon: Layers },
    { id: 'banners', label: studioCopy.pillars.banners, icon: ImageIcon },
    { id: 'logos', label: studioCopy.pillars.logos, icon: Stamp },
    { id: 'global-theme', label: studioCopy.pillars.themes, icon: Palette },
    { id: 'live-preview', label: studioCopy.pillars.preview, icon: MonitorSmartphone },
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* Studio Header */}
      <div
        className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
          <p
            className="text-xs font-medium flex items-center gap-1.5"
            style={{ color: 'var(--app-primary)' }}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{studioCopy.studioBadge}</span>
          </p>
          <h1
            className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium"
            style={{ color: 'var(--app-text)' }}
          >
            {studioCopy.studioTitle}
          </h1>
          <p className="mt-1 text-sm max-w-2xl" style={{ color: 'var(--app-muted)' }}>
            {studioCopy.studioSubtitle}
          </p>
        </div>

        <div className="app-btn-row shrink-0">
          <button
            type="button"
            onClick={() => setPillar('live-preview')}
            className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
          >
            <MonitorSmartphone className="w-3.5 h-3.5" />
            <span>{studioCopy.pillars.preview}</span>
          </button>
        </div>
      </div>

      {/* Top-Level 3-Pillar Independent Navigation */}
      <nav
        aria-label="Brand Identity Management Sections"
        className="app-scroll-row sm:flex-wrap max-w-full p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        {PILLAR_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pillar === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPillar(tab.id)}
              className="min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              style={{
                borderRadius: 'var(--app-btn-radius)',
                backgroundColor: active ? 'var(--app-primary)' : 'transparent',
                color: active ? 'var(--app-primary-fg)' : 'var(--app-muted)',
              }}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ===================================================================== */}
      {/* OVERVIEW: 3 Strictly Independent Pillars Summary                      */}
      {/* ===================================================================== */}
      {pillar === 'overview' && (
        <div className="space-y-6">
          {/* 3 Independent Subsystem Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Pillar 1 Card: Brand Banners */}
            <div className="app-card p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                    1 · {studioCopy.pillars.banners}
                  </span>
                  <span className="font-mono text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    {activeBannerPreset.indexLabel}
                  </span>
                </div>
                <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                  {activeBannerPreset.name}
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  {studioCopy.independenceBannerNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPillar('banners')}
                className="app-btn-secondary w-full min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Manage Brand Banners</span>
              </button>
            </div>

            {/* Pillar 2 Card: Logo Collection */}
            <div className="app-card p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                    2 · {studioCopy.pillars.logos}
                  </span>
                  <span className="font-mono text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    Var {activeLogoPreset.codeLabel}
                  </span>
                </div>
                <div className="py-1">
                  <BrandLogoArtwork
                    logoId={savedLogo.active_logo_id}
                    tone="dark"
                    size="sm"
                    displayMode={savedLogo.display_mode}
                  />
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  {activeLogoPreset.name} — {studioCopy.independenceLogoNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPillar('logos')}
                className="app-btn-secondary w-full min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Stamp className="w-3.5 h-3.5" />
                <span>Manage Logo Collection</span>
              </button>
            </div>

            {/* Pillar 3 Card: Global App Theme */}
            <div className="app-card p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                    3 · {studioCopy.pillars.themes}
                  </span>
                  <span className="font-mono text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    {activeThemeDef.id}
                  </span>
                </div>
                <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                  {activeThemeDef.name}
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  {studioCopy.independenceThemeNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openThemeSubsection('themes')}
                className="app-btn-secondary w-full min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Manage Global Theme</span>
              </button>
            </div>
          </div>

          <div className="w-48 mx-auto py-1">
            <GoldenMemoryThread variant="divider" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Active Theme Summary Card */}
            <div className="lg:col-span-7 app-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                    Active Global Brand Theme
                  </p>
                  <h2
                    className="mt-1 font-serif-display text-3xl font-medium"
                    style={{ color: 'var(--app-text)' }}
                  >
                    {activeThemeDef.name}
                  </h2>
                  <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
                    {activeThemeDef.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openThemeSubsection('themes')}
                  className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-1.5"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Switch Global Theme</span>
                </button>
              </div>

              {/* Active Color Swatches */}
              <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-5 gap-2.5">
                {(
                  [
                    { key: 'primary', label: 'Primary' },
                    { key: 'secondary', label: 'Secondary' },
                    { key: 'accent', label: 'Accent' },
                    { key: 'highlight', label: 'Highlight' },
                    { key: 'christmasGreen', label: 'Evergreen' },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="p-2.5 rounded-xl border space-y-1.5"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <div
                      className="h-7 rounded-lg border border-black/10"
                      style={{
                        backgroundColor: savedAppearance.custom_color_tokens[item.key],
                      }}
                    />
                    <p className="text-[11px] font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {item.label}
                    </p>
                    <p className="text-[10px] font-mono tabular-nums" style={{ color: 'var(--app-muted)' }}>
                      {savedAppearance.custom_color_tokens[item.key]}
                    </p>
                  </div>
                ))}
              </div>

              {/* Quick Studio Shortcuts */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                {[
                  { id: 'themes' as const, label: `${GLOBAL_THEMES.length} Global Themes`, icon: Palette },
                  { id: 'colors' as const, label: 'Edit Custom Colors', icon: Sliders },
                  { id: 'typography' as const, label: 'Typography Pairings', icon: Type },
                  { id: 'preview' as const, label: 'Interactive Preview', icon: Eye },
                ].map((shortcut) => {
                  const Icon = shortcut.icon;
                  return (
                    <button
                      key={shortcut.id}
                      type="button"
                      onClick={() => openThemeSubsection(shortcut.id)}
                      className="app-btn-secondary p-3 text-left flex flex-col gap-2"
                    >
                      <Icon className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                      <span className="text-xs font-medium">{shortcut.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Strict Architectural Separation Card */}
            <div className="lg:col-span-5 app-card p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <p className="text-xs font-medium" style={{ color: 'var(--app-christmas-green)' }}>
                  System Architecture Separation
                </p>
                <h3
                  className="font-serif-display text-2xl font-medium"
                  style={{ color: 'var(--app-text)' }}
                >
                  Global Branding vs. Calendar Designs
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  Your global appearance theme styles the shared platform shell while strictly protecting every family&apos;s bespoke Advent Calendar design.
                </p>

                <div className="space-y-2.5 pt-1">
                  <div
                    className="p-3 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--app-primary-soft)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <p className="text-xs font-semibold" style={{ color: 'var(--app-primary)' }}>
                      Global Application Branding (--app-*)
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--app-text)' }}>
                      Applies to Admin Panel, Navigation, Login, Sign Up, Invitation Landing, Modals &amp; Notifications.
                    </p>
                  </div>

                  <div
                    className="p-3 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <p className="text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                      Individual Calendar Themes (--calendar-*)
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--app-muted)' }}>
                      Controlled per calendar under Design &amp; Themes. Custom backgrounds, door tiles, and typography never overwrite.
                    </p>
                  </div>
                </div>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between text-xs"
                style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
              >
                <span>Typography: {FONT_LABELS[savedAppearance.typography_settings.headingFont]}</span>
                <span className="capitalize">{savedAppearance.interface_settings.density}</span>
              </div>
            </div>
          </div>

          {/* Recent Audit History */}
          <div className="app-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                  Recent Branding Changes
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openThemeSubsection('settings')}
                className="text-xs font-medium"
                style={{ color: 'var(--app-primary)' }}
              >
                Full Audit Log
              </button>
            </div>
            {history.length === 0 ? (
              <p className="text-xs py-4" style={{ color: 'var(--app-muted)' }}>
                No global branding switches recorded yet. Apply a theme or save custom tokens to record history for one-click restore.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
                {history.slice(0, 4).map((entry) => {
                  const newDef = getGlobalThemeDefinition(entry.new_theme_id);
                  const prevDef = entry.previous_theme_id
                    ? getGlobalThemeDefinition(entry.previous_theme_id)
                    : null;
                  const summaryLabel =
                    prevDef && entry.previous_theme_id !== entry.new_theme_id
                      ? `Switched ${prevDef.name} → ${newDef.name}`
                      : `Updated ${newDef.name}`;
                  return (
                    <div
                      key={entry.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      style={{ borderColor: 'var(--app-border)' }}
                    >
                      <div>
                        <span className="font-medium" style={{ color: 'var(--app-text)' }}>
                          {summaryLabel}
                        </span>
                        {entry.changed_by_email && (
                          <span style={{ color: 'var(--app-muted)' }}>
                            {' '}
                            · {entry.changed_by_email}
                          </span>
                        )}
                      </div>
                      <span className="tabular-nums" style={{ color: 'var(--app-muted)' }}>
                        {String(entry.changed_at || '').slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PILLAR 1: BRAND BANNERS                                               */}
      {/* ===================================================================== */}
      {pillar === 'banners' && (
        <BrandBannersSection
          draftBanner={draftBanner}
          onChangeDraft={setDraftBanner}
          onOpenCombinedPreview={() => setPillar('live-preview')}
        />
      )}

      {/* ===================================================================== */}
      {/* PILLAR 2: LOGO COLLECTION                                             */}
      {/* ===================================================================== */}
      {pillar === 'logos' && (
        <LogoCollectionSection draftLogo={draftLogo} onChangeDraft={setDraftLogo} />
      )}

      {/* ===================================================================== */}
      {/* COMBINED LIVE PREVIEW STUDIO                                          */}
      {/* ===================================================================== */}
      {pillar === 'live-preview' && (
        <BrandIdentityPreviewStudio
          draftBanner={draftBanner}
          draftLogo={draftLogo}
          draftTheme={draft}
        />
      )}

      {/* ===================================================================== */}
      {/* PILLAR 3: GLOBAL APP THEME (Sub-tabs Preserved 100%)                  */}
      {/* ===================================================================== */}
      {pillar === 'global-theme' && (
        <div className="space-y-6">
          <div className="app-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                Section 3 · Independent Global Colors, Typography &amp; Interface System
              </p>
              <h2 className="font-serif-display text-2xl sm:text-3xl" style={{ color: 'var(--app-text)' }}>
                {studioCopy.pillars.themes}
              </h2>
              <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--app-muted)' }}>
                {studioCopy.independenceThemeNote} Switching or customizing the Global App Theme never replaces your Brand Banner or Logo Collection.
              </p>
            </div>
            <div className="app-btn-row shrink-0">
              {hasPrevious && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void restorePrevious()}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Restore Previous Theme</span>
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void resetAppearance('all', 'ruby-christmas')}
                className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Theme</span>
              </button>
            </div>
          </div>

          <nav
            aria-label="Global theme settings tabs"
            className="app-scroll-row sm:flex-wrap max-w-full p-1.5 rounded-2xl border"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
            }}
          >
            {THEME_SUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  style={{
                    borderRadius: 'var(--app-btn-radius)',
                    backgroundColor: active ? 'var(--app-primary-soft)' : 'transparent',
                    color: active ? 'var(--app-primary)' : 'var(--app-muted)',
                    border: active ? '1px solid var(--app-border)' : '1px solid transparent',
                  }}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* 2. GLOBAL COLOR THEMES (15 Built-in WCAG-verified Themes) */}
          {section === 'themes' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h3 className="font-serif-display text-2xl sm:text-3xl" style={{ color: 'var(--app-text)' }}>
                    Built-In Global Color Themes ({GLOBAL_THEMES.length})
                  </h3>
                  <p className="text-xs sm:text-sm mt-0.5 max-w-2xl" style={{ color: 'var(--app-muted)' }}>
                    Preview any theme safely across the homepage, demos, and workspace before saving, or apply directly across the entire platform. Individual calendars and Memory Walls keep their own independent themes.
                  </p>
                </div>
                <div className="app-btn-row w-full sm:w-auto">
                  <input
                    type="search"
                    value={themeFilter}
                    onChange={(e) => setThemeFilter(e.target.value)}
                    placeholder="Filter themes (e.g. sage, rose, nordic)..."
                    aria-label="Filter global themes"
                    className="app-input min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-base sm:text-xs w-full sm:w-64"
                  />
                  {previewAppearance && (
                    <button
                      type="button"
                      onClick={exitPreview}
                      className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium"
                    >
                      Exit Active Preview
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {GLOBAL_THEMES.filter((theme) => {
                  const q = themeFilter.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    theme.name.toLowerCase().includes(q) ||
                    theme.id.toLowerCase().includes(q) ||
                    theme.tagline.toLowerCase().includes(q) ||
                    theme.personality.some((p) => p.toLowerCase().includes(q))
                  );
                }).map((theme) => {
                  const isActive = savedAppearance.active_theme_id === theme.id;
                  const isPreviewing = previewAppearance?.active_theme_id === theme.id;
                  const c = theme.colors;
                  const softAccent = c.softAccent || c.accent;
                  const primaryFg = getReadableForegroundForBg(c.primary, c.text);
                  const secondaryFg = getReadableForegroundForBg(c.secondary, c.text);
                  const softAccentFg = getReadableForegroundForBg(softAccent, c.text);

                  return (
                    <article
                      key={theme.id}
                      data-theme-card={theme.id}
                      className="app-card overflow-hidden flex flex-col justify-between transition-all"
                      style={{
                        borderColor: isActive
                          ? c.primary
                          : isPreviewing
                          ? c.highlight
                          : 'var(--app-border)',
                        boxShadow: isActive ? `0 0 0 2px ${c.primary}33, var(--app-shadow)` : 'var(--app-shadow)',
                      }}
                    >
                      {/* Mini-UI Realistic Preview Specimen */}
                      <div
                        className="p-4 border-b space-y-2.5"
                        style={{
                          backgroundColor: c.background,
                          borderColor: c.border,
                        }}
                      >
                        {/* Mini Navbar Strip */}
                        <div
                          className="px-3 py-2 rounded-xl border flex items-center justify-between gap-2"
                          style={{ backgroundColor: c.surface, borderColor: c.border }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-semibold shrink-0"
                              style={{ backgroundColor: c.primary, color: primaryFg }}
                            >
                              SN
                            </span>
                            <span
                              className="text-xs font-medium truncate"
                              style={{
                                fontFamily: FONT_FAMILY_MAP[theme.typography.headingFont],
                                color: c.text,
                              }}
                            >
                              {theme.name}
                            </span>
                          </div>
                          {isActive ? (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0"
                              style={{ backgroundColor: c.primary, color: primaryFg }}
                            >
                              <Check className="w-2.5 h-2.5" />
                              Active
                            </span>
                          ) : isPreviewing ? (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0"
                              style={{ backgroundColor: softAccent, color: softAccentFg }}
                            >
                              <Eye className="w-2.5 h-2.5" />
                              Preview
                            </span>
                          ) : (
                            <span
                              className="px-2 py-0.5 rounded-md text-[10px] font-medium shrink-0"
                              style={{ backgroundColor: softAccent, color: softAccentFg }}
                            >
                              Storynora
                            </span>
                          )}
                        </div>

                        {/* Mini Card Surface + Sample Field + Buttons + Badges */}
                        <div
                          className="p-3 rounded-xl border space-y-2"
                          style={{ backgroundColor: c.surface, borderColor: c.border }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p
                                className="text-xs font-semibold leading-tight"
                                style={{
                                  fontFamily: FONT_FAMILY_MAP[theme.typography.headingFont],
                                  color: c.text,
                                }}
                              >
                                Family Memory Showcase
                              </p>
                              <p
                                className="text-[10px] mt-0.5"
                                style={{
                                  fontFamily: FONT_FAMILY_MAP[theme.typography.bodyFont],
                                  color: c.muted,
                                }}
                              >
                                Heading &amp; subtle caption pairing
                              </p>
                            </div>
                            <span
                              className="px-2 py-0.5 rounded-md text-[10px] font-medium shrink-0"
                              style={{ backgroundColor: softAccent, color: softAccentFg }}
                            >
                              Keepsake
                            </span>
                          </div>

                          {/* Simulated Input Field */}
                          <div
                            className="px-2.5 py-1.5 rounded-lg border text-[10px] flex items-center justify-between"
                            style={{
                              backgroundColor: c.background,
                              borderColor: c.border,
                              color: c.muted,
                            }}
                          >
                            <span>Search family albums...</span>
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: c.primary }}
                            />
                          </div>

                          <div className="flex items-center gap-1.5 pt-0.5">
                            <span
                              className="flex-1 py-1.5 rounded-lg text-[10px] font-medium text-center"
                              style={{ backgroundColor: c.primary, color: primaryFg }}
                            >
                              Primary CTA
                            </span>
                            <span
                              className="px-2.5 py-1.5 rounded-lg text-[10px] font-medium text-center"
                              style={{
                                backgroundColor: c.secondary,
                                color: secondaryFg,
                              }}
                            >
                              Hover
                            </span>
                            <span
                              className="px-2 py-1.5 rounded-lg border text-[10px] font-medium text-center"
                              style={{
                                backgroundColor: c.surface,
                                borderColor: c.border,
                                color: c.text,
                              }}
                            >
                              Outline
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Card Details & Actions */}
                      <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                        <div className="space-y-3">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h3
                                className="font-serif-display text-2xl font-medium"
                                style={{ color: 'var(--app-text)' }}
                              >
                                {theme.name}
                              </h3>
                              <span
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded border"
                                style={{
                                  color: 'var(--app-muted)',
                                  borderColor: 'var(--app-border)',
                                  backgroundColor: 'var(--app-background)',
                                }}
                              >
                                {theme.id}
                              </span>
                            </div>
                            <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--app-primary)' }}>
                              {theme.tagline}
                            </p>
                            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                              {theme.description}
                            </p>
                          </div>

                          {/* Complete 8-Swatch Palette Strip */}
                          <div className="grid grid-cols-4 min-[400px]:grid-cols-8 gap-1.5 pt-1">
                            {[
                              { label: 'Primary', hex: c.primary },
                              { label: 'Secondary', hex: c.secondary },
                              { label: 'Background', hex: c.background },
                              { label: 'Surface', hex: c.surface },
                              { label: 'Soft Accent', hex: softAccent },
                              { label: 'Text', hex: c.text },
                              { label: 'Muted', hex: c.muted },
                              { label: 'Border', hex: c.border },
                            ].map((sw) => (
                              <div key={sw.label} className="flex flex-col items-center gap-1">
                                <div
                                  title={`${sw.label}: ${sw.hex}`}
                                  className="w-full aspect-square rounded-md border border-black/15"
                                  style={{ backgroundColor: sw.hex }}
                                />
                                <span
                                  className="text-[9px] leading-none truncate max-w-full"
                                  style={{ color: 'var(--app-muted)' }}
                                >
                                  {sw.label.split(' ')[0]}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="app-btn-row pt-2">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => {
                              if (isPreviewing) {
                                exitPreview();
                                notify(`Exited preview of ${theme.name}.`, 'info');
                                return;
                              }
                              const previewCfg = buildDefaultGlobalAppearance(theme.id);
                              startPreview(previewCfg);
                              setPreviewModeTarget(theme.id);
                              notify(`Previewing ${theme.name} across the app.`, 'info');
                            }}
                            className="app-btn-secondary flex-1 min-h-[44px] sm:min-h-[42px] px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isPreviewing ? 'Exit Preview' : 'Preview'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={saving || isActive}
                            onClick={() => void applyTheme(theme.id)}
                            className="app-btn-primary flex-1 min-h-[44px] sm:min-h-[42px] px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-60"
                          >
                            {isActive ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Active Theme</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Apply Theme</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

      {/* ===================================================================== */}
      {/* 3. CUSTOM COLORS                                                      */}
      {/* ===================================================================== */}
      {section === 'colors' && (
        <div className="space-y-6">
          <div className="app-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif-display text-2xl sm:text-3xl" style={{ color: 'var(--app-text)' }}>
                  Custom Color Tokens
                </h2>
                <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--app-muted)' }}>
                  Fine-tune any HEX token for {draftThemeDef.name} with live WCAG 2.1 contrast auditing.
                </p>
              </div>

              <div className="app-btn-row">
                <button
                  type="button"
                  onClick={() => {
                    if (invalidHexKeys.length > 0) {
                      notify('Fix invalid HEX colors before previewing.', 'error');
                      return;
                    }
                    startPreview(draft);
                    notify('Live draft preview enabled.', 'info');
                  }}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview Draft</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void resetAppearance('theme', draft.active_theme_id)}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Theme</span>
                </button>
                <button
                  type="button"
                  disabled={saving || invalidHexKeys.length > 0}
                  onClick={() => void handleSaveCustomColorsOrSettings()}
                  className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save Custom Theme'}</span>
                </button>
              </div>
            </div>

            {/* WCAG Contrast Warnings */}
            {contrastWarnings.length > 0 ? (
              <div
                role="status"
                className="p-4 rounded-xl border space-y-2"
                style={{
                  backgroundColor: 'var(--app-warning-soft)',
                  borderColor: 'var(--app-warning)',
                }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--app-warning)' }}>
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Accessibility Contrast Advisory ({contrastWarnings.length} pair
                    {contrastWarnings.length > 1 ? 's' : ''} below WCAG target)
                  </span>
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs" style={{ color: 'var(--app-text)' }}>
                  {contrastWarnings.map((w) => (
                    <li key={w.id} className="tabular-nums">
                      • {w.label}: <strong>{w.ratio}:1</strong> (recommended &ge; {w.required}:1)
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div
                className="p-3.5 rounded-xl border flex items-center gap-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--app-success-soft)',
                  borderColor: 'var(--app-success)',
                  color: 'var(--app-success)',
                }}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>All foreground, muted text, and CTA button pairs pass WCAG readability checks.</span>
              </div>
            )}

            {/* Color Token Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {COLOR_TOKEN_FIELDS.map((field) => {
                const rawHex = hexInputs[field.key] || '';
                const valid = isValidHexColor(rawHex);
                const defaultHex = draftThemeDef.colors[field.key] || draftThemeDef.colors.accent;
                const currentHex = draft.custom_color_tokens[field.key] || defaultHex;
                const isModified = currentHex.toUpperCase() !== defaultHex.toUpperCase();

                return (
                  <div
                    key={field.key}
                    className="p-4 rounded-xl border space-y-2.5"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: valid ? 'var(--app-border)' : 'var(--app-error)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
                          {field.label}
                        </p>
                        <p className="text-[11px] leading-snug" style={{ color: 'var(--app-muted)' }}>
                          {field.purpose}
                        </p>
                      </div>
                      {isModified && (
                        <button
                          type="button"
                          onClick={() => handleResetSingleToken(field.key)}
                          title={`Reset ${field.label} to ${defaultHex}`}
                          className="text-[11px] font-medium shrink-0 underline"
                          style={{ color: 'var(--app-primary)' }}
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <input
                        type="color"
                        aria-label={`${field.label} color picker`}
                        value={
                          isValidHexColor(currentHex)
                            ? currentHex
                            : defaultHex
                        }
                        onChange={(e) => handleColorInputChange(field.key, e.target.value)}
                        className="w-11 h-10 rounded-lg border cursor-pointer shrink-0"
                        style={{ borderColor: 'var(--app-border)' }}
                      />
                      <input
                        type="text"
                        aria-label={`${field.label} HEX code`}
                        value={rawHex}
                        onChange={(e) => handleColorInputChange(field.key, e.target.value)}
                        maxLength={7}
                        placeholder="#8F1238"
                        className="app-input flex-1 min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-xs font-mono uppercase"
                      />
                    </div>
                    {!valid && (
                      <p className="text-[11px]" style={{ color: 'var(--app-error)' }}>
                        Enter a valid 6-digit HEX code (e.g. {defaultHex}).
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 4. TYPOGRAPHY                                                         */}
      {/* ===================================================================== */}
      {section === 'typography' && (
        <div className="app-card p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif-display text-2xl sm:text-3xl" style={{ color: 'var(--app-text)' }}>
                Global Typography Pairings
              </h2>
              <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--app-muted)' }}>
                Select heading and body fonts for the Admin Studio, navigation, login, and global cards. Calendar fonts remain per-calendar.
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveCustomColorsOrSettings()}
              className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-5 py-2 text-xs font-medium flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Typography'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Global Heading Font
              </label>
              <select
                value={draft.typography_settings.headingFont}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    typography_settings: {
                      ...prev.typography_settings,
                      headingFont: e.target.value as FontChoice,
                    },
                  }))
                }
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
              >
                {GLOBAL_FONT_CHOICES.map((f) => (
                  <option key={f} value={f}>
                    {FONT_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Global Body Font
              </label>
              <select
                value={draft.typography_settings.bodyFont}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    typography_settings: {
                      ...prev.typography_settings,
                      bodyFont: e.target.value as FontChoice,
                    },
                  }))
                }
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
              >
                {GLOBAL_FONT_CHOICES.map((f) => (
                  <option key={f} value={f}>
                    {FONT_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live Typographic Specimen */}
          <div
            className="p-6 rounded-2xl border space-y-2"
            style={{
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-border)',
            }}
          >
            <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
              Typographic Specimen Preview
            </p>
            <h3
              className="text-3xl sm:text-4xl font-medium leading-tight"
              style={{
                fontFamily: FONT_FAMILY_MAP[draft.typography_settings.headingFont],
                color: 'var(--app-text)',
              }}
            >
              STORYNORA – Heirloom Keepsake Studio
            </h3>
            <p
              className="text-sm leading-relaxed max-w-2xl"
              style={{
                fontFamily: FONT_FAMILY_MAP[draft.typography_settings.bodyFont],
                color: 'var(--app-muted)',
              }}
            >
              Thoughtfully curated typography ensures administrative controls, family invitations, and onboarding screens feel warm, legible, and unmistakably crafted for heirloom holiday keepsakes.
            </p>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 5. INTERFACE STYLING                                                  */}
      {/* ===================================================================== */}
      {section === 'interface' && (
        <div className="app-card p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif-display text-2xl sm:text-3xl" style={{ color: 'var(--app-text)' }}>
                Interface Geometry &amp; Surface Controls
              </h2>
              <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--app-muted)' }}>
                Customize global button corners, card radii, borders, elevation shadows, button fill style, and spacing density.
              </p>
            </div>
            <div className="app-btn-row">
              <button
                type="button"
                onClick={() => {
                  startPreview(draft);
                  notify('Previewing interface styling.', 'info');
                }}
                className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveCustomColorsOrSettings()}
                className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-5 py-2 text-xs font-medium flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Interface Style'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Button Corner Radius
              </label>
              <select
                value={draft.interface_settings.buttonRadius}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    interface_settings: {
                      ...prev.interface_settings,
                      buttonRadius: e.target.value as GlobalButtonRadius,
                    },
                  }))
                }
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
              >
                <option value="none">Sharp Square (0px)</option>
                <option value="sm">Crisp Small (6px)</option>
                <option value="md">Balanced Medium (10px)</option>
                <option value="lg">Soft Rounded (12px)</option>
                <option value="full">Capsule Pill (Full)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Card Corner Radius
              </label>
              <select
                value={draft.interface_settings.cardRadius}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    interface_settings: {
                      ...prev.interface_settings,
                      cardRadius: e.target.value as GlobalCardRadius,
                    },
                  }))
                }
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
              >
                <option value="none">Architectural (0px)</option>
                <option value="md">Modern Medium (12px)</option>
                <option value="lg">Rounded (16px)</option>
                <option value="xl">Luxury Soft (22px)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Border Style
              </label>
              <select
                value={draft.interface_settings.borderStyle}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    interface_settings: {
                      ...prev.interface_settings,
                      borderStyle: e.target.value as GlobalBorderStyle,
                    },
                  }))
                }
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
              >
                <option value="subtle">Subtle Hairline</option>
                <option value="crisp">Crisp Contrast</option>
                <option value="bold">Bold Framed (2px)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Shadow Intensity
              </label>
              <select
                value={draft.interface_settings.shadowIntensity}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    interface_settings: {
                      ...prev.interface_settings,
                      shadowIntensity: e.target.value as GlobalShadowIntensity,
                    },
                  }))
                }
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
              >
                <option value="none">Flat (No Shadow)</option>
                <option value="soft">Soft Ambient</option>
                <option value="elevated">Elevated Depth</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Primary Button Style
              </label>
              <select
                value={draft.interface_settings.buttonStyle}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    interface_settings: {
                      ...prev.interface_settings,
                      buttonStyle: e.target.value as GlobalButtonStyle,
                    },
                  }))
                }
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
              >
                <option value="solid">Solid Brand Fill</option>
                <option value="soft">Soft Tinted Surface</option>
                <option value="outline">Minimal Bordered Outline</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                Interface Spacing Density
              </label>
              <select
                value={draft.interface_settings.density}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    interface_settings: {
                      ...prev.interface_settings,
                      density: e.target.value as GlobalInterfaceDensity,
                    },
                  }))
                }
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-sm"
              >
                <option value="compact">Compact</option>
                <option value="comfortable">Comfortable</option>
                <option value="spacious">Spacious</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 6. THEME PREVIEW                                                      */}
      {/* ===================================================================== */}
      {section === 'preview' && (
        <div className="space-y-4">
          <div className="app-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="app-btn-row w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setPreviewModeTarget('draft')}
                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium transition-colors"
                style={{
                  borderRadius: 'var(--app-btn-radius)',
                  backgroundColor:
                    previewModeTarget === 'draft'
                      ? 'var(--app-primary)'
                      : 'var(--app-background)',
                  color:
                    previewModeTarget === 'draft'
                      ? 'var(--app-primary-fg)'
                      : 'var(--app-text)',
                  border: `1px solid ${
                    previewModeTarget === 'draft'
                      ? 'var(--app-primary)'
                      : 'var(--app-border)'
                  }`,
                }}
              >
                Current Draft
              </button>

              <label className="sr-only" htmlFor="studio-preview-theme-select">
                Select built-in global theme to preview
              </label>
              <select
                id="studio-preview-theme-select"
                value={previewModeTarget}
                onChange={(e) => setPreviewModeTarget(e.target.value as GlobalThemeId | 'draft')}
                className="app-input flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-base sm:text-xs font-medium"
              >
                <option value="draft">Custom Draft ({draftThemeDef.name})</option>
                {GLOBAL_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="app-btn-row">
              <button
                type="button"
                onClick={() => {
                  startPreview(previewConfigForPlayground);
                  notify('Applied to live browser preview.', 'info');
                }}
                className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Test Live Across App</span>
              </button>
              {previewModeTarget !== 'draft' ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void applyTheme(previewModeTarget)}
                  className="app-btn-primary min-h-[44px] sm:min-h-[38px] px-4 py-1.5 text-xs font-medium flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply {getGlobalThemeDefinition(previewModeTarget).name}</span>
                </button>
              ) : (
                hasUnsavedDraftChanges && (
                  <button
                    type="button"
                    disabled={saving || invalidHexKeys.length > 0}
                    onClick={() => void handleSaveCustomColorsOrSettings()}
                    className="app-btn-primary min-h-[44px] sm:min-h-[38px] px-4 py-1.5 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Draft Globally</span>
                  </button>
                )
              )}
            </div>
          </div>

          <GlobalThemeInteractivePreview config={previewConfigForPlayground} />
        </div>
      )}

      {/* ===================================================================== */}
      {/* 7. APPEARANCE SETTINGS & AUDIT HISTORY                                */}
      {/* ===================================================================== */}
      {section === 'settings' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="app-card p-6 space-y-4">
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Recovery &amp; Defaults
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                Safely restore the previous global theme snapshot or return the platform shell to Ruby Christmas defaults. Existing users, calendars, photos, invitations, and per-calendar themes are never touched.
              </p>

              <div className="app-btn-row pt-1">
                <button
                  type="button"
                  disabled={saving || !hasPrevious}
                  onClick={() => void restorePrevious()}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Restore Previous Theme</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void resetAppearance('all', 'ruby-christmas')}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Ruby Christmas</span>
                </button>
              </div>
            </div>

            <div className="app-card p-6 space-y-3">
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Scope &amp; Isolation Guarantees
              </h2>
              <ul className="space-y-2 text-xs" style={{ color: 'var(--app-muted)' }}>
                <li>
                  • <strong style={{ color: 'var(--app-text)' }}>Role Guard:</strong> Only platform administrators (<code className="font-mono">role = admin</code>) can access or modify Global Appearance &amp; Brand Studio.
                </li>
                <li>
                  • <strong style={{ color: 'var(--app-text)' }}>Cross-Session Persistence:</strong> Saved in <code className="font-mono">global_appearance_settings</code> and synced to all visitors on load.
                </li>
                <li>
                  • <strong style={{ color: 'var(--app-text)' }}>Calendar Independence:</strong> Individual calendars keep their own <code className="font-mono">calendar_settings</code> themes, uploaded desktop/mobile backgrounds, fonts, and snow/star effects.
                </li>
              </ul>
            </div>
          </div>

          <div className="app-card overflow-hidden">
            <div
              className="px-5 py-4 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Global Appearance Change History
              </h3>
              <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                {history.length} recorded event{history.length === 1 ? '' : 's'}
              </span>
            </div>

            {history.length === 0 ? (
              <p className="p-6 text-xs text-center" style={{ color: 'var(--app-muted)' }}>
                No global appearance history entries yet.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
                {history.map((entry) => {
                  const def = getGlobalThemeDefinition(entry.new_theme_id);
                  const prevDef = entry.previous_theme_id
                    ? getGlobalThemeDefinition(entry.previous_theme_id)
                    : null;
                  return (
                    <div
                      key={entry.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      style={{ borderColor: 'var(--app-border)' }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-4 h-4 rounded border border-black/15 shrink-0"
                          style={{
                            backgroundColor:
                              entry.new_snapshot?.custom_color_tokens?.primary ||
                              entry.previous_snapshot?.custom_color_tokens?.primary ||
                              def.colors.primary,
                          }}
                        />
                        <div className="min-w-0">
                          <p className="font-medium" style={{ color: 'var(--app-text)' }}>
                            {prevDef && entry.previous_theme_id !== entry.new_theme_id
                              ? `${prevDef.name} → ${def.name}`
                              : `Updated ${def.name}`}
                          </p>
                          <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                            ID: {entry.new_theme_id} · Previous snapshot preserved
                            {entry.changed_by_email ? ` · by ${entry.changed_by_email}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="tabular-nums" style={{ color: 'var(--app-muted)' }}>
                        {String(entry.changed_at || '').slice(0, 19).replace('T', ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
        </div>
      )}
    </div>
  );
}
