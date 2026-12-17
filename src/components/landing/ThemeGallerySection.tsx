import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Layout,
  Palette,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  DEMO_EXPERIENCE_LIST,
  STORYNORA_HERO_IMAGE,
  type DemoRouteKey,
} from '../../data/demoExperiences';
import { useI18n } from '../../lib/i18n';
import { getLandingV2Copy, type ThemeGalleryCategoryId } from '../../lib/landingV2I18n';
import {
  BACKGROUND_PRESETS,
  FONT_FAMILY_MAP,
  FONT_LABELS,
  THEME_PRESETS,
  type ThemePresetDefinition,
} from '../../lib/themes';

interface ThemeGallerySectionProps {
  isAuthenticated: boolean;
  onOpenExplorer: (route: DemoRouteKey) => void;
  onCreateAction: () => void;
}

const CATEGORY_THEME_MAP: Record<ThemeGalleryCategoryId, string[]> = {
  wall: ['family-memories', 'timeless-memories', 'minimal-elegance', 'summer-adventures'],
  baby: ['little-dreamer', 'growing-up', 'little-explorer', 'pregnancy-journey'],
  advent: ['elegant-christmas', 'scandinavian-cozy', 'winter-magic', 'midnight-christmas'],
  wedding: ['forever-together', 'golden-love', 'our-engagement', 'our-love-story'],
  birthday: ['first-birthday', 'celebration-time', 'blooming-moments', 'little-princess'],
};

const CATEGORY_PHOTO_MAP: Record<ThemeGalleryCategoryId, string> = {
  wall: DEMO_EXPERIENCE_LIST[1].image,
  baby: DEMO_EXPERIENCE_LIST[2].image,
  advent: DEMO_EXPERIENCE_LIST[0].image,
  wedding: DEMO_EXPERIENCE_LIST[4].image,
  birthday: DEMO_EXPERIENCE_LIST[5].image,
};

export function ThemeGallerySection({
  isAuthenticated,
  onOpenExplorer,
  onCreateAction,
}: ThemeGallerySectionProps) {
  const { language } = useI18n();
  const v2 = getLandingV2Copy(language);
  const tg = v2.themeGallery;
  const prefersReducedMotion = useReducedMotion();

  const [categoryId, setCategoryId] = useState<ThemeGalleryCategoryId>('wall');
  const [selectedThemeId, setSelectedThemeId] = useState<string>('family-memories');
  const [previewMode, setPreviewMode] = useState<'cover' | 'interior'>('cover');

  const activeCategory = useMemo(
    () => tg.categories.find((c) => c.id === categoryId) || tg.categories[0],
    [categoryId, tg.categories]
  );

  const categoryThemes: ThemePresetDefinition[] = useMemo(() => {
    const ids = CATEGORY_THEME_MAP[categoryId] || CATEGORY_THEME_MAP.wall;
    return ids
      .map((id) => THEME_PRESETS.find((t) => t.id === id))
      .filter((t): t is ThemePresetDefinition => Boolean(t));
  }, [categoryId]);

  const activeTheme: ThemePresetDefinition = useMemo(
    () =>
      categoryThemes.find((t) => t.id === selectedThemeId) ||
      categoryThemes[0] ||
      THEME_PRESETS[0],
    [categoryThemes, selectedThemeId]
  );

  const handleSelectCategory = (nextCat: ThemeGalleryCategoryId) => {
    setCategoryId(nextCat);
    const firstId = CATEGORY_THEME_MAP[nextCat]?.[0];
    if (firstId) {
      setSelectedThemeId(firstId);
    }
  };

  const bgPreset = BACKGROUND_PRESETS.find(
    (p) => p.id === activeTheme.defaults.background_preset_id
  );
  const surfaceBg =
    bgPreset?.backgroundCss || activeTheme.defaults.background_color || '#FAF8F3';
  const titleFontFamily =
    FONT_FAMILY_MAP[activeTheme.defaults.typography_settings.titleFont] ||
    FONT_FAMILY_MAP.cormorant;
  const bodyFontFamily =
    FONT_FAMILY_MAP[activeTheme.defaults.typography_settings.bodyFont] ||
    FONT_FAMILY_MAP['plus-jakarta'];
  const titleColor = activeTheme.defaults.typography_settings.titleColor;
  const subtitleColor = activeTheme.defaults.typography_settings.subtitleColor;
  const accentColor = activeTheme.defaults.typography_settings.accentColor;
  const cardBg = activeTheme.defaults.tile_settings.cardBg;
  const cardBorder = activeTheme.defaults.tile_settings.borderColor;
  const sampleImage = CATEGORY_PHOTO_MAP[categoryId] || STORYNORA_HERO_IMAGE;

  return (
    <section
      id="themes"
      className="border-t border-b"
      style={{
        backgroundColor: 'var(--app-background)',
        borderColor: 'var(--app-border)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-8">
        {/* Heading & Public Demo Isolation Notice */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: 'var(--app-primary)' }}
            >
              {tg.eyebrow}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl lg:text-[2.6rem] font-medium leading-tight"
              style={{ color: 'var(--app-text)', textWrap: 'balance' }}
            >
              {tg.heading}
            </h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {tg.subheading}
            </p>
          </div>
          <p className="text-xs max-w-xs" style={{ color: 'var(--app-muted)' }}>
            {tg.isolatedNotice}
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="app-scroll-row flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Theme gallery categories"
        >
          {tg.categories.map((cat) => {
            const active = cat.id === categoryId;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectCategory(cat.id)}
                className="min-h-[44px] sm:min-h-[42px] px-4 py-2 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--app-primary)',
                        borderColor: 'var(--app-primary)',
                        color: 'var(--app-primary-fg)',
                      }
                    : {
                        backgroundColor: 'var(--app-surface)',
                        borderColor: 'var(--app-border)',
                        color: 'var(--app-text)',
                      }
                }
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Gallery Workbench: Theme List (Left) + Large Live Preview Stage (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left: 4 Selectable Themes in Category */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                {tg.compareHint}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                {categoryThemes.map((themeItem) => {
                  const active = themeItem.id === activeTheme.id;
                  return (
                    <button
                      key={themeItem.id}
                      type="button"
                      onClick={() => setSelectedThemeId(themeItem.id)}
                      aria-pressed={active}
                      className="rounded-xl border p-4 text-left transition-all duration-150 flex items-start justify-between gap-3 focus-visible:outline-none focus-visible:ring-2"
                      style={{
                        backgroundColor: 'var(--app-surface)',
                        borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                        boxShadow: active
                          ? '0 12px 28px -18px color-mix(in srgb, var(--app-primary) 42%, transparent)'
                          : 'none',
                      }}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="font-serif-display text-lg font-medium truncate"
                            style={{ color: 'var(--app-text)' }}
                          >
                            {themeItem.name}
                          </span>
                          {active && (
                            <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
                          )}
                        </div>
                        <p className="text-xs line-clamp-2 leading-snug" style={{ color: 'var(--app-muted)' }}>
                          {themeItem.tagline}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 pt-1" aria-hidden="true">
                        {themeItem.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="w-3.5 h-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme Palette & Typography Inspector Card */}
            <div
              className="rounded-xl border p-4 space-y-3"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--app-text)' }}>
                  <Palette className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
                  <span>{tg.paletteLabel}</span>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeTheme.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="inline-flex items-center gap-1 text-[11px] font-mono"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 inline-block"
                        style={{ backgroundColor: hex }}
                        aria-hidden="true"
                      />
                      <span>{hex}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t flex items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--app-border)' }}>
                <span style={{ color: 'var(--app-muted)' }}>{tg.typographyLabel}</span>
                <span className="font-medium truncate" style={{ color: 'var(--app-text)' }}>
                  {FONT_LABELS[activeTheme.defaults.typography_settings.titleFont]}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Large Live Theme Preview Canvas (Cover vs. Interior Page) */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            <motion.div
              key={`${activeTheme.id}-${categoryId}-${previewMode}`}
              initial={prefersReducedMotion ? false : { opacity: 0.85, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl border p-5 sm:p-7 flex-1 flex flex-col justify-between gap-5 shadow-md"
              style={{
                background: surfaceBg,
                borderColor: cardBorder,
                fontFamily: bodyFontFamily,
              }}
            >
              {/* Preview Toolbar: Active Theme Title + Cover / Interior Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] font-semibold" style={{ color: accentColor }}>
                    {activeCategory.shortLabel} · {activeTheme.name}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: subtitleColor }}>
                    {activeTheme.description}
                  </p>
                </div>

                <div
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border max-w-full"
                  style={{
                    backgroundColor: cardBg,
                    borderColor: cardBorder,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setPreviewMode('cover')}
                    className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    style={
                      previewMode === 'cover'
                        ? { backgroundColor: accentColor, color: activeTheme.isDark ? '#0F1B17' : '#FFFFFF' }
                        : { color: titleColor }
                    }
                  >
                    <Layout className="w-3.5 h-3.5 shrink-0" />
                    <span>{tg.coverViewLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('interior')}
                    className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    style={
                      previewMode === 'interior'
                        ? { backgroundColor: accentColor, color: activeTheme.isDark ? '#0F1B17' : '#FFFFFF' }
                        : { color: titleColor }
                    }
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>{tg.interiorViewLabel}</span>
                  </button>
                </div>
              </div>

              {/* Preview Stage Body */}
              {previewMode === 'cover' ? (
                <div
                  className="rounded-xl border p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center"
                  style={{
                    backgroundColor: cardBg,
                    borderColor: cardBorder,
                  }}
                >
                  <div className="sm:col-span-6 aspect-[4/3] rounded-lg overflow-hidden border" style={{ borderColor: cardBorder }}>
                    <img
                      src={sampleImage}
                      alt={activeCategory.sampleTitle}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-6 space-y-2.5">
                    <p className="text-[11px] uppercase tracking-[0.14em]" style={{ color: accentColor }}>
                      {activeCategory.sampleDate}
                    </p>
                    <h3
                      className="text-2xl sm:text-3xl font-medium leading-tight"
                      style={{ color: titleColor, fontFamily: titleFontFamily }}
                    >
                      {activeCategory.sampleTitle}
                    </h3>
                    <p className="font-handwritten text-xl leading-snug" style={{ color: accentColor }}>
                      {activeCategory.sampleQuote}
                    </p>
                    <p className="text-xs" style={{ color: subtitleColor }}>
                      {activeCategory.sampleCaption}
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  className="rounded-xl border grid grid-cols-1 sm:grid-cols-2 overflow-hidden"
                  style={{
                    backgroundColor: cardBg,
                    borderColor: cardBorder,
                  }}
                >
                  <div
                    className="p-5 flex flex-col justify-between gap-4 border-b sm:border-b-0 sm:border-r"
                    style={{ borderColor: cardBorder }}
                  >
                    <div className="space-y-2">
                      <p className="text-[10px] uppercase tracking-[0.14em]" style={{ color: accentColor }}>
                        {tg.samplePageLabel} · {activeTheme.name}
                      </p>
                      <h4
                        className="text-2xl font-medium leading-tight"
                        style={{ color: titleColor, fontFamily: titleFontFamily }}
                      >
                        {activeCategory.sampleTitle}
                      </h4>
                      <p className="text-xs leading-relaxed" style={{ color: subtitleColor }}>
                        {activeCategory.sampleQuote}
                      </p>
                    </div>
                    <p className="text-[11px]" style={{ color: subtitleColor }}>
                      {activeCategory.sampleDate}
                    </p>
                  </div>

                  <div className="p-4 flex flex-col justify-between gap-2.5">
                    <div className="aspect-[4/3] rounded-lg overflow-hidden border p-1.5 bg-white" style={{ borderColor: cardBorder }}>
                      <img
                        src={sampleImage}
                        alt={activeCategory.sampleTitle}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-xs"
                      />
                    </div>
                    <p className="text-[11px] text-center" style={{ color: subtitleColor }}>
                      {activeCategory.sampleCaption}
                    </p>
                  </div>
                </div>
              )}

              {/* Preview Footer Actions */}
              <div className="app-btn-row app-mobile-stack justify-between gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenExplorer(activeCategory.demoRoute)}
                  className="min-h-[44px] sm:min-h-[42px] px-4 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 sm:whitespace-nowrap"
                  style={{
                    backgroundColor: cardBg,
                    borderColor: cardBorder,
                    color: titleColor,
                  }}
                >
                  <Play className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
                  <span>{tg.tryDemoCta}</span>
                </button>

                <button
                  type="button"
                  onClick={onCreateAction}
                  className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-5 py-2 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-95 sm:whitespace-nowrap shadow-xs"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAuthenticated ? v2.smartCta.openWorkspace : tg.startLookCta}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
