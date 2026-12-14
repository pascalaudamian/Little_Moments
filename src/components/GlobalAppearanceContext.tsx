import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Eye, Check, X } from 'lucide-react';
import type {
  BrandBannerConfig,
  BrandBannerHistoryRecord,
  BrandBannerId,
  BrandLogoConfig,
  BrandLogoHistoryRecord,
  BrandLogoId,
  GlobalAppearanceConfig,
  GlobalAppearanceHistoryRecord,
  GlobalThemeId,
} from '../types/calendar';
import {
  buildDefaultGlobalAppearance,
  buildGlobalCssVariables,
  getGlobalThemeDefinition,
  mergeGlobalAppearance,
} from '../lib/globalThemes';
import {
  BRAND_BANNER_PRESETS,
  BRAND_LOGO_PRESETS,
  buildDefaultBrandBannerConfig,
  buildDefaultBrandLogoConfig,
  mergeBrandBannerConfig,
  mergeBrandLogoConfig,
} from '../lib/brandIdentity';
import {
  applyGlobalAppearanceTheme,
  fetchAdminBrandBanner,
  fetchAdminBrandLogo,
  fetchAdminGlobalAppearance,
  fetchGlobalAppearance,
  fetchPublicBrandIdentity,
  publishAdminBrandBanner,
  publishAdminBrandLogo,
  resetAdminBrandBanner,
  resetAdminBrandLogo,
  resetGlobalAppearance,
  restorePreviousBrandBanner,
  restorePreviousBrandLogo,
  restorePreviousGlobalAppearance,
  updateAdminGlobalAppearance,
} from '../lib/api';
import { useToast } from './ToastContext';

const CACHE_KEY = 'lm_global_appearance_cache_v1';
const CONFIG_CACHE_KEY = 'lm_global_appearance_config_v1';
const BANNER_CACHE_KEY = 'sn_brand_banner_cache_v1';
const LOGO_CACHE_KEY = 'sn_brand_logo_cache_v1';

interface GlobalAppearanceContextValue {
  // Pillar 3: Preserved Global App Theme State
  savedAppearance: GlobalAppearanceConfig;
  effectiveAppearance: GlobalAppearanceConfig;
  previewAppearance: GlobalAppearanceConfig | null;
  history: GlobalAppearanceHistoryRecord[];
  hasPrevious: boolean;
  loading: boolean;
  saving: boolean;
  refreshAppearance: () => Promise<void>;
  refreshAdminAppearance: () => Promise<void>;
  startPreview: (config: GlobalAppearanceConfig) => void;
  exitPreview: () => void;
  applyTheme: (themeId: GlobalThemeId, skipConfirm?: boolean) => Promise<boolean>;
  saveCustomAppearance: (
    payload: Partial<GlobalAppearanceConfig>
  ) => Promise<GlobalAppearanceConfig>;
  restorePrevious: () => Promise<void>;
  resetAppearance: (scope: 'theme' | 'all', themeId?: GlobalThemeId) => Promise<void>;

  // Pillar 1: Strictly Independent Brand Banner State
  savedBanner: BrandBannerConfig;
  effectiveBanner: BrandBannerConfig;
  previewBanner: BrandBannerConfig | null;
  bannerHistory: BrandBannerHistoryRecord[];
  hasPreviousBanner: boolean;
  bannerSaving: boolean;
  refreshBrandIdentity: () => Promise<void>;
  refreshAdminBanner: () => Promise<void>;
  startBannerPreview: (config: BrandBannerConfig) => void;
  exitBannerPreview: () => void;
  publishBanner: (
    payload: Partial<BrandBannerConfig>,
    skipConfirm?: boolean
  ) => Promise<boolean>;
  restorePreviousBanner: () => Promise<void>;
  resetBanner: (bannerId?: BrandBannerId) => Promise<void>;

  // Pillar 2: Strictly Independent Logo Collection State
  savedLogo: BrandLogoConfig;
  effectiveLogo: BrandLogoConfig;
  previewLogo: BrandLogoConfig | null;
  logoHistory: BrandLogoHistoryRecord[];
  hasPreviousLogo: boolean;
  logoSaving: boolean;
  refreshAdminLogo: () => Promise<void>;
  startLogoPreview: (config: BrandLogoConfig) => void;
  exitLogoPreview: () => void;
  publishLogo: (
    payload: Partial<BrandLogoConfig>,
    skipConfirm?: boolean
  ) => Promise<boolean>;
  restorePreviousLogo: () => Promise<void>;
  resetLogo: (logoId?: BrandLogoId) => Promise<void>;
}

const GlobalAppearanceContext = createContext<GlobalAppearanceContextValue | null>(null);

function applyCssVarsToDocument(config: GlobalAppearanceConfig) {
  const vars = buildGlobalCssVariables(config);
  const root = document.documentElement;
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}

function writeCache(config: GlobalAppearanceConfig) {
  try {
    const vars = buildGlobalCssVariables(config);
    localStorage.setItem(CACHE_KEY, JSON.stringify(vars));
    localStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

function readInitialCachedConfig(): GlobalAppearanceConfig {
  try {
    const raw = localStorage.getItem(CONFIG_CACHE_KEY);
    if (!raw) return buildDefaultGlobalAppearance('ruby-christmas');
    const parsed = JSON.parse(raw) as Partial<GlobalAppearanceConfig>;
    return mergeGlobalAppearance(parsed);
  } catch {
    return buildDefaultGlobalAppearance('ruby-christmas');
  }
}

function writeBannerCache(config: BrandBannerConfig) {
  try {
    localStorage.setItem(BANNER_CACHE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

function readInitialBannerCache(): BrandBannerConfig {
  try {
    const raw = localStorage.getItem(BANNER_CACHE_KEY);
    if (!raw) return buildDefaultBrandBannerConfig('story-forever');
    return mergeBrandBannerConfig(JSON.parse(raw) as Partial<BrandBannerConfig>);
  } catch {
    return buildDefaultBrandBannerConfig('story-forever');
  }
}

function writeLogoCache(config: BrandLogoConfig) {
  try {
    localStorage.setItem(LOGO_CACHE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

function readInitialLogoCache(): BrandLogoConfig {
  try {
    const raw = localStorage.getItem(LOGO_CACHE_KEY);
    if (!raw) return buildDefaultBrandLogoConfig('primary');
    return mergeBrandLogoConfig(JSON.parse(raw) as Partial<BrandLogoConfig>);
  } catch {
    return buildDefaultBrandLogoConfig('primary');
  }
}

export function GlobalAppearanceProvider({ children }: { children: React.ReactNode }) {
  const { notify, confirm } = useToast();

  // Pillar 3: Global App Theme
  const [savedAppearance, setSavedAppearance] = useState<GlobalAppearanceConfig>(() =>
    readInitialCachedConfig()
  );
  const [previewAppearance, setPreviewAppearance] = useState<GlobalAppearanceConfig | null>(null);
  const [history, setHistory] = useState<GlobalAppearanceHistoryRecord[]>([]);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Pillar 1: Independent Brand Banners
  const [savedBanner, setSavedBanner] = useState<BrandBannerConfig>(() =>
    readInitialBannerCache()
  );
  const [previewBanner, setPreviewBanner] = useState<BrandBannerConfig | null>(null);
  const [bannerHistory, setBannerHistory] = useState<BrandBannerHistoryRecord[]>([]);
  const [hasPreviousBanner, setHasPreviousBanner] = useState(false);
  const [bannerSaving, setBannerSaving] = useState(false);

  // Pillar 2: Independent Logo Collection
  const [savedLogo, setSavedLogo] = useState<BrandLogoConfig>(() =>
    readInitialLogoCache()
  );
  const [previewLogo, setPreviewLogo] = useState<BrandLogoConfig | null>(null);
  const [logoHistory, setLogoHistory] = useState<BrandLogoHistoryRecord[]>([]);
  const [hasPreviousLogo, setHasPreviousLogo] = useState(false);
  const [logoSaving, setLogoSaving] = useState(false);

  const effectiveAppearance = useMemo(
    () => previewAppearance || savedAppearance,
    [previewAppearance, savedAppearance]
  );

  const effectiveBanner = useMemo(
    () => previewBanner || savedBanner,
    [previewBanner, savedBanner]
  );

  const effectiveLogo = useMemo(
    () => previewLogo || savedLogo,
    [previewLogo, savedLogo]
  );

  useEffect(() => {
    applyCssVarsToDocument(effectiveAppearance);
  }, [effectiveAppearance]);

  const refreshAppearance = useCallback(async () => {
    try {
      const res = await fetchGlobalAppearance();
      const merged = mergeGlobalAppearance(res.appearance);
      setSavedAppearance(merged);
      setHasPrevious(Boolean(res.hasPrevious));
      writeCache(merged);
    } catch {
      // keep fallback tokens
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshBrandIdentity = useCallback(async () => {
    try {
      const res = await fetchPublicBrandIdentity();
      const mergedBanner = mergeBrandBannerConfig(res.banner);
      const mergedLogo = mergeBrandLogoConfig(res.logo);
      setSavedBanner(mergedBanner);
      setSavedLogo(mergedLogo);
      setHasPreviousBanner(Boolean(res.hasPreviousBanner));
      setHasPreviousLogo(Boolean(res.hasPreviousLogo));
      writeBannerCache(mergedBanner);
      writeLogoCache(mergedLogo);
    } catch {
      // keep cached fallback brand assets
    }
  }, []);

  const refreshAdminAppearance = useCallback(async () => {
    try {
      const res = await fetchAdminGlobalAppearance();
      const merged = mergeGlobalAppearance(res.appearance);
      setSavedAppearance(merged);
      setHistory(res.history || []);
      setHasPrevious(Boolean(res.hasPrevious));
      writeCache(merged);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  }, [notify]);

  const refreshAdminBanner = useCallback(async () => {
    try {
      const res = await fetchAdminBrandBanner();
      const merged = mergeBrandBannerConfig(res.banner);
      setSavedBanner(merged);
      setBannerHistory(res.history || []);
      setHasPreviousBanner(Boolean(res.hasPrevious));
      writeBannerCache(merged);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  }, [notify]);

  const refreshAdminLogo = useCallback(async () => {
    try {
      const res = await fetchAdminBrandLogo();
      const merged = mergeBrandLogoConfig(res.logo);
      setSavedLogo(merged);
      setLogoHistory(res.history || []);
      setHasPreviousLogo(Boolean(res.hasPrevious));
      writeLogoCache(merged);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  }, [notify]);

  useEffect(() => {
    void refreshAppearance();
    void refreshBrandIdentity();
  }, [refreshAppearance, refreshBrandIdentity]);

  // ---------------------------------------------------------------------------
  // Global Theme Actions (Zero impact on Brand Banner or Logo Collection)
  // ---------------------------------------------------------------------------
  const startPreview = useCallback((config: GlobalAppearanceConfig) => {
    setPreviewAppearance(mergeGlobalAppearance(config));
  }, []);

  const exitPreview = useCallback(() => {
    setPreviewAppearance(null);
  }, []);

  const applyTheme = useCallback(
    async (themeId: GlobalThemeId, skipConfirm = false): Promise<boolean> => {
      const themeDef = getGlobalThemeDefinition(themeId);
      if (!skipConfirm) {
        const ok = await confirm({
          title: `Apply "${themeDef.name}" Globally?`,
          description:
            'This updates only global colors, typography, and interface styling. Your selected Brand Banner, Logo Collection, and individual family experiences remain unchanged.',
          confirmLabel: `Apply ${themeDef.name}`,
        });
        if (!ok) return false;
      }

      setSaving(true);
      try {
        const res = await applyGlobalAppearanceTheme(themeId);
        const merged = mergeGlobalAppearance(res.appearance);
        setSavedAppearance(merged);
        setHistory(res.history || []);
        setHasPrevious(Boolean(res.hasPrevious));
        setPreviewAppearance(null);
        writeCache(merged);
        notify(`Global theme switched to ${themeDef.name}.`, 'success');
        return true;
      } catch (err) {
        notify((err as Error).message, 'error');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [confirm, notify]
  );

  const saveCustomAppearance = useCallback(
    async (payload: Partial<GlobalAppearanceConfig>): Promise<GlobalAppearanceConfig> => {
      setSaving(true);
      try {
        const res = await updateAdminGlobalAppearance(payload);
        const merged = mergeGlobalAppearance(res.appearance);
        setSavedAppearance(merged);
        setHistory(res.history || []);
        setHasPrevious(Boolean(res.hasPrevious));
        setPreviewAppearance(null);
        writeCache(merged);
        notify('Global appearance theme settings saved.', 'success');
        return merged;
      } finally {
        setSaving(false);
      }
    },
    [notify]
  );

  const restorePrevious = useCallback(async () => {
    const ok = await confirm({
      title: 'Restore Previous Global Theme?',
      description:
        'Revert only global colors, typography, and interface styling back to the previous snapshot. Active Brand Banner and Logo remain untouched.',
      confirmLabel: 'Restore Previous Theme',
    });
    if (!ok) return;

    setSaving(true);
    try {
      const res = await restorePreviousGlobalAppearance();
      const merged = mergeGlobalAppearance(res.appearance);
      setSavedAppearance(merged);
      setHistory(res.history || []);
      setHasPrevious(Boolean(res.hasPrevious));
      setPreviewAppearance(null);
      writeCache(merged);
      notify('Restored previous global theme.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }, [confirm, notify]);

  const resetAppearance = useCallback(
    async (scope: 'theme' | 'all', themeId?: GlobalThemeId) => {
      const ok = await confirm({
        title:
          scope === 'all'
            ? 'Reset Global Theme to Ruby Christmas?'
            : 'Reset Current Theme Customizations?',
        description:
          scope === 'all'
            ? 'Only global color tokens, fonts, and interface styles return to Ruby Christmas defaults. Your Brand Banner and Logo Collection will not change.'
            : 'All custom overrides for the active global theme reset to built-in defaults.',
        confirmLabel: 'Reset Theme',
        destructive: true,
      });
      if (!ok) return;

      setSaving(true);
      try {
        const res = await resetGlobalAppearance(scope, themeId);
        const merged = mergeGlobalAppearance(res.appearance);
        setSavedAppearance(merged);
        setHistory(res.history || []);
        setHasPrevious(Boolean(res.hasPrevious));
        setPreviewAppearance(null);
        writeCache(merged);
        notify('Global appearance theme reset to defaults.', 'success');
      } catch (err) {
        notify((err as Error).message, 'error');
      } finally {
        setSaving(false);
      }
    },
    [confirm, notify]
  );

  // ---------------------------------------------------------------------------
  // Pillar 1: Independent Brand Banner Actions
  // ---------------------------------------------------------------------------
  const startBannerPreview = useCallback((config: BrandBannerConfig) => {
    setPreviewBanner(mergeBrandBannerConfig(config));
  }, []);

  const exitBannerPreview = useCallback(() => {
    setPreviewBanner(null);
  }, []);

  const publishBanner = useCallback(
    async (payload: Partial<BrandBannerConfig>, skipConfirm = false): Promise<boolean> => {
      const targetId = payload.active_banner_id || savedBanner.active_banner_id;
      const preset = BRAND_BANNER_PRESETS[targetId];
      if (!skipConfirm) {
        const ok = await confirm({
          title: `Publish Banner "${preset.name}"?`,
          description:
            'This updates only the active visual Brand Banner across the landing showcase. Your active Logo Collection and Global App Theme remain completely unchanged.',
          confirmLabel: 'Publish Banner',
        });
        if (!ok) return false;
      }

      setBannerSaving(true);
      try {
        const res = await publishAdminBrandBanner(payload);
        const merged = mergeBrandBannerConfig(res.banner);
        setSavedBanner(merged);
        setBannerHistory(res.history || []);
        setHasPreviousBanner(Boolean(res.hasPrevious));
        setPreviewBanner(null);
        writeBannerCache(merged);
        notify(`Published Brand Banner: ${preset.name}.`, 'success');
        return true;
      } catch (err) {
        notify((err as Error).message, 'error');
        return false;
      } finally {
        setBannerSaving(false);
      }
    },
    [confirm, notify, savedBanner.active_banner_id]
  );

  const restorePreviousBanner = useCallback(async () => {
    const ok = await confirm({
      title: 'Restore Previous Brand Banner?',
      description:
        'Revert only the active Brand Banner configuration back to the previous published banner snapshot.',
      confirmLabel: 'Restore Previous Banner',
    });
    if (!ok) return;

    setBannerSaving(true);
    try {
      const res = await restorePreviousBrandBanner();
      const merged = mergeBrandBannerConfig(res.banner);
      setSavedBanner(merged);
      setBannerHistory(res.history || []);
      setHasPreviousBanner(Boolean(res.hasPrevious));
      setPreviewBanner(null);
      writeBannerCache(merged);
      notify('Restored previous Brand Banner.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBannerSaving(false);
    }
  }, [confirm, notify]);

  const resetBanner = useCallback(
    async (bannerId?: BrandBannerId) => {
      const target = BRAND_BANNER_PRESETS[bannerId || 'story-forever'];
      const ok = await confirm({
        title: `Reset Brand Banner to "${target.name}" Defaults?`,
        description:
          'This resets only Brand Banner layout, text, and artwork choices without altering Logo Collection or Global App Theme.',
        confirmLabel: 'Reset Banner',
        destructive: true,
      });
      if (!ok) return;

      setBannerSaving(true);
      try {
        const res = await resetAdminBrandBanner(bannerId);
        const merged = mergeBrandBannerConfig(res.banner);
        setSavedBanner(merged);
        setBannerHistory(res.history || []);
        setHasPreviousBanner(Boolean(res.hasPrevious));
        setPreviewBanner(null);
        writeBannerCache(merged);
        notify('Brand Banner reset to defaults.', 'success');
      } catch (err) {
        notify((err as Error).message, 'error');
      } finally {
        setBannerSaving(false);
      }
    },
    [confirm, notify]
  );

  // ---------------------------------------------------------------------------
  // Pillar 2: Independent Logo Collection Actions
  // ---------------------------------------------------------------------------
  const startLogoPreview = useCallback((config: BrandLogoConfig) => {
    setPreviewLogo(mergeBrandLogoConfig(config));
  }, []);

  const exitLogoPreview = useCallback(() => {
    setPreviewLogo(null);
  }, []);

  const publishLogo = useCallback(
    async (payload: Partial<BrandLogoConfig>, skipConfirm = false): Promise<boolean> => {
      const targetId = payload.active_logo_id || savedLogo.active_logo_id;
      const preset = BRAND_LOGO_PRESETS[targetId];
      if (!skipConfirm) {
        const ok = await confirm({
          title: `Publish Logo "${preset.name}"?`,
          description:
            'This updates only the platform vector logo mark and lockup settings across headers, login screens, shared pages, and PDFs. Brand Banner and Global App Theme remain untouched.',
          confirmLabel: 'Publish Logo',
        });
        if (!ok) return false;
      }

      setLogoSaving(true);
      try {
        const res = await publishAdminBrandLogo(payload);
        const merged = mergeBrandLogoConfig(res.logo);
        setSavedLogo(merged);
        setLogoHistory(res.history || []);
        setHasPreviousLogo(Boolean(res.hasPrevious));
        setPreviewLogo(null);
        writeLogoCache(merged);
        notify(`Published Logo Variation: ${preset.name}.`, 'success');
        return true;
      } catch (err) {
        notify((err as Error).message, 'error');
        return false;
      } finally {
        setLogoSaving(false);
      }
    },
    [confirm, notify, savedLogo.active_logo_id]
  );

  const restorePreviousLogo = useCallback(async () => {
    const ok = await confirm({
      title: 'Restore Previous Platform Logo?',
      description:
        'Revert only the platform Logo Collection configuration back to the previous published logo variation.',
      confirmLabel: 'Restore Previous Logo',
    });
    if (!ok) return;

    setLogoSaving(true);
    try {
      const res = await restorePreviousBrandLogo();
      const merged = mergeBrandLogoConfig(res.logo);
      setSavedLogo(merged);
      setLogoHistory(res.history || []);
      setHasPreviousLogo(Boolean(res.hasPrevious));
      setPreviewLogo(null);
      writeLogoCache(merged);
      notify('Restored previous Logo Collection setting.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLogoSaving(false);
    }
  }, [confirm, notify]);

  const resetLogo = useCallback(
    async (logoId?: BrandLogoId) => {
      const target = BRAND_LOGO_PRESETS[logoId || 'primary'];
      const ok = await confirm({
        title: `Reset Logo to "${target.name}" Defaults?`,
        description:
          'This resets only platform Logo Collection settings without modifying your Brand Banner or Global App Theme.',
        confirmLabel: 'Reset Logo',
        destructive: true,
      });
      if (!ok) return;

      setLogoSaving(true);
      try {
        const res = await resetAdminBrandLogo(logoId);
        const merged = mergeBrandLogoConfig(res.logo);
        setSavedLogo(merged);
        setLogoHistory(res.history || []);
        setHasPreviousLogo(Boolean(res.hasPrevious));
        setPreviewLogo(null);
        writeLogoCache(merged);
        notify('Logo Collection reset to defaults.', 'success');
      } catch (err) {
        notify((err as Error).message, 'error');
      } finally {
        setLogoSaving(false);
      }
    },
    [confirm, notify]
  );

  const previewDef = previewAppearance
    ? getGlobalThemeDefinition(previewAppearance.active_theme_id)
    : null;

  return (
    <GlobalAppearanceContext.Provider
      value={{
        savedAppearance,
        effectiveAppearance,
        previewAppearance,
        history,
        hasPrevious,
        loading,
        saving,
        refreshAppearance,
        refreshAdminAppearance,
        startPreview,
        exitPreview,
        applyTheme,
        saveCustomAppearance,
        restorePrevious,
        resetAppearance,

        savedBanner,
        effectiveBanner,
        previewBanner,
        bannerHistory,
        hasPreviousBanner,
        bannerSaving,
        refreshBrandIdentity,
        refreshAdminBanner,
        startBannerPreview,
        exitBannerPreview,
        publishBanner,
        restorePreviousBanner,
        resetBanner,

        savedLogo,
        effectiveLogo,
        previewLogo,
        logoHistory,
        hasPreviousLogo,
        logoSaving,
        refreshAdminLogo,
        startLogoPreview,
        exitLogoPreview,
        publishLogo,
        restorePreviousLogo,
        resetLogo,
      }}
    >
      {children}

      {/* Non-intrusive Live Theme Preview Floating Bar */}
      {previewAppearance && previewDef && (
        <div
          role="region"
          aria-label="Global theme preview controls"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[65] w-[calc(100%-2rem)] max-w-2xl rounded-2xl border px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--app-text)',
            color: '#FFFFFF',
            borderColor: 'var(--app-highlight)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--app-primary)',
                color: 'var(--app-primary-fg)',
              }}
            >
              <Eye className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium truncate">
                Previewing Global Theme: {previewDef.name}
              </p>
              <p className="text-[11px] opacity-80 truncate">
                Draft preview active in your browser only — banner &amp; logo stay separate.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={exitPreview}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Exit Preview</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                await saveCustomAppearance({
                  active_theme_id: previewAppearance.active_theme_id,
                  custom_color_tokens: previewAppearance.custom_color_tokens,
                  typography_settings: previewAppearance.typography_settings,
                  interface_settings: previewAppearance.interface_settings,
                }).catch((err) => notify((err as Error).message, 'error'));
              }}
              className="min-h-[38px] px-4 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors"
              style={{
                backgroundColor: 'var(--app-highlight)',
                color: '#1B1714',
                borderRadius: 'var(--app-btn-radius)',
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Applying...' : 'Apply Theme'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Independent Live Logo Preview Floating Bar */}
      {previewLogo && !previewAppearance && (
        <div
          role="region"
          aria-label="Logo collection preview controls"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[64] w-[calc(100%-2rem)] max-w-2xl rounded-2xl border px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: '#2B201E',
            color: '#FFFFFF',
            borderColor: '#B99162',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#7D243B] text-white flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium truncate">
                Previewing Logo: {BRAND_LOGO_PRESETS[previewLogo.active_logo_id].name}
              </p>
              <p className="text-[11px] opacity-80 truncate">
                Local preview across headers — banner &amp; global theme remain unchanged.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={logoSaving}
              onClick={exitLogoPreview}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Exit Preview</span>
            </button>
            <button
              type="button"
              disabled={logoSaving}
              onClick={() => void publishLogo(previewLogo)}
              className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-medium bg-[#B99162] text-[#1B1714] flex items-center gap-1.5 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{logoSaving ? 'Publishing...' : 'Publish Logo'}</span>
            </button>
          </div>
        </div>
      )}
    </GlobalAppearanceContext.Provider>
  );
}

export function useGlobalAppearance(): GlobalAppearanceContextValue {
  const ctx = useContext(GlobalAppearanceContext);
  if (!ctx) {
    throw new Error('useGlobalAppearance must be used within GlobalAppearanceProvider');
  }
  return ctx;
}

/**
 * Optional safe accessor so shared components like BrandMark can render gracefully even
 * inside isolated routes or unit harnesses mounted outside GlobalAppearanceProvider.
 */
export function useOptionalGlobalAppearance(): GlobalAppearanceContextValue | null {
  return useContext(GlobalAppearanceContext);
}
