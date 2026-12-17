import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, Search, Sparkles, X } from 'lucide-react';
import type { ThemeCategory, ThemeId } from '../../types/calendar';
import { AnimatePresence, motion } from 'motion/react';
import {
  THEME_CATEGORIES,
  THEME_PRESETS,
  buildDefaultThemeConfig,
  getThemeExperienceProfile,
  getThemePreset,
  type ThemePresetDefinition,
} from '../../lib/themes';
import { useAccessibility } from '../../lib/accessibility';
import { lightboxBackdropVariants, lightboxModalVariants, useCanHover } from '../../lib/motion';
import { ThemePreviewArtwork } from './ThemePreviewArtwork';
import { LiveThemePreview } from './LiveThemePreview';

interface ThemeGalleryGridProps {
  selectedThemeId: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  disabled?: boolean;
  compact?: boolean;
  defaultCategory?: 'All' | ThemeCategory;
  showSearchAndFilters?: boolean;
}

export function ThemeGalleryGrid({
  selectedThemeId,
  onSelectTheme,
  disabled = false,
  compact = false,
  defaultCategory = 'All',
  showSearchAndFilters = true,
}: ThemeGalleryGridProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | ThemeCategory>(defaultCategory);
  const [previewPreset, setPreviewPreset] = useState<ThemePresetDefinition | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const { effectiveReducedMotion } = useAccessibility();
  const canHover = useCanHover();

  useEffect(() => {
    setActiveCategory(defaultCategory);
  }, [defaultCategory]);

  useEffect(() => {
    if (!previewPreset) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setPreviewPreset(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewPreset]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: THEME_PRESETS.length };
    for (const cat of THEME_CATEGORIES) counts[cat] = 0;
    for (const preset of THEME_PRESETS) {
      counts[preset.category] = (counts[preset.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return THEME_PRESETS.filter((preset) => {
      if (activeCategory !== 'All' && preset.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        preset.name,
        preset.category,
        preset.tagline,
        preset.description,
        ...preset.searchKeywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeCategory, searchQuery]);

  const selectedPreset = useMemo(() => getThemePreset(selectedThemeId), [selectedThemeId]);

  const previewThemeConfig = useMemo(() => {
    if (!previewPreset) return null;
    return buildDefaultThemeConfig(previewPreset.id, 'theme-gallery-preview');
  }, [previewPreset]);

  return (
    <div className="space-y-4">
      {showSearchAndFilters && (
        <div className="space-y-3">
          {/* Search + Active Theme Summary */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--app-muted)' }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search themes by occasion, mood, or color..."
                aria-label="Search themes"
                className="app-input w-full min-h-[44px] sm:min-h-[40px] pl-9 pr-8 py-2 text-base sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear theme search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center p-1 rounded"
                  style={{ color: 'var(--app-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div
              className="text-xs px-3 py-2 rounded-xl border flex items-center gap-2 shrink-0"
              style={{
                borderColor: 'var(--app-border)',
                backgroundColor: 'var(--app-surface-tint)',
                color: 'var(--app-text)',
              }}
            >
              <span style={{ color: 'var(--app-muted)' }}>Selected:</span>
              <span className="font-medium truncate max-w-[160px]">{selectedPreset.name}</span>
              <button
                type="button"
                onClick={() => setPreviewPreset(selectedPreset)}
                className="min-h-[36px] sm:min-h-0 px-1 text-[11px] font-medium hover:underline ml-1 shrink-0"
                style={{ color: 'var(--app-primary)' }}
              >
                Preview
              </button>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div
            className="app-scroll-row sm:flex-wrap max-w-full gap-1.5"
            role="tablist"
            aria-label="Filter themes by occasion category"
          >
            {(['All', ...THEME_CATEGORIES] as const).map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat)}
                  className="relative min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors overflow-hidden"
                  style={
                    active
                      ? {
                          borderColor: 'var(--app-primary)',
                          color: 'var(--app-primary)',
                        }
                      : {
                          borderColor: 'var(--app-border)',
                          backgroundColor: 'var(--app-surface)',
                          color: 'var(--app-muted)',
                        }
                  }
                >
                  {active && (
                    <motion.span
                      layoutId="theme-gallery-cat-pill"
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{ backgroundColor: 'var(--app-primary-soft)' }}
                      transition={
                        effectiveReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 34 }
                      }
                    />
                  )}
                  <span className="relative">
                    {cat} ({categoryCounts[cat] ?? 0})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {filteredPresets.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center space-y-2"
          style={{
            borderColor: 'var(--app-border)',
            backgroundColor: 'var(--app-background)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
            No matching themes found
          </p>
          <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
            Try another occasion keyword or switch back to all categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('All');
            }}
            className="app-btn-secondary min-h-[36px] px-4 py-1.5 text-xs font-medium mt-1"
          >
            Show All {THEME_PRESETS.length} Themes
          </button>
        </div>
      ) : (
        <div
          className={`grid gap-4 ${
            compact
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
          }`}
        >
          {filteredPresets.map((preset) => {
            const active = preset.id === selectedThemeId;
            const profile = getThemeExperienceProfile(preset.id);

            return (
              <motion.div
                key={preset.id}
                onClick={() => !disabled && onSelectTheme(preset.id)}
                onKeyDown={(e) => {
                  if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectTheme(preset.id);
                  }
                }}
                whileHover={
                  !disabled && canHover && !effectiveReducedMotion ? { y: -3 } : undefined
                }
                whileTap={!disabled && !effectiveReducedMotion ? { scale: 0.99 } : undefined}
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-pressed={active}
                className={`group rounded-2xl border overflow-hidden text-left transition-colors flex flex-col relative ${
                  disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  active
                    ? 'border-[#C4A477] ring-2 ring-[#C4A477]/35 shadow-md bg-white'
                    : 'border-[#E8DED0] hover:border-[#C4A477] bg-white'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold shadow-xs"
                    style={{
                      backgroundColor: 'var(--app-primary)',
                      color: 'var(--app-primary-fg)',
                    }}
                  >
                    <Check className="w-2.5 h-2.5" />
                    Selected
                  </span>
                )}

                <ThemePreviewArtwork preset={preset} />

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif-display text-lg font-medium text-[#3D352E] leading-tight">
                        {preset.name}
                      </h3>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#FAF6EF] border border-[#E8DED0] text-[#7D664D] capitalize shrink-0">
                        {profile.mood}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-[#8E6F4E]">
                      {profile.heroBadgeLabel} · {preset.tagline}
                    </p>
                    <p className="mt-1.5 text-xs text-[#6F655B] line-clamp-2 leading-relaxed">
                      {preset.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewPreset(preset);
                      }}
                      className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors hover:bg-[#FAF8F3] shrink-0"
                      style={{
                        borderColor: '#E2D6C5',
                        color: '#51483F',
                      }}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!disabled) onSelectTheme(preset.id);
                      }}
                      className={`flex-1 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-[#FAF8F3] border border-[#C4A477] text-[#51483F]'
                          : 'bg-[#C4A477] hover:bg-[#A98B68] text-white'
                      }`}
                    >
                      {active ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#A98B68]" />
                          <span>Selected</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Select</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Interactive Theme Preview Modal */}
      <AnimatePresence>
        {previewPreset && previewThemeConfig && (
          <motion.div
            key="theme-preview-backdrop"
            variants={lightboxBackdropVariants}
            initial={effectiveReducedMotion ? false : 'hidden'}
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewPreset(null);
            }}
          >
            <motion.div
              key="theme-preview-dialog"
              variants={lightboxModalVariants}
              initial={effectiveReducedMotion ? false : 'hidden'}
              animate="visible"
              exit="exit"
              className="app-surface w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
              style={{ borderColor: 'var(--app-border)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="px-5 py-4 border-b flex items-center justify-between gap-4 shrink-0"
                style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface-tint)' }}
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                    {previewPreset.category} · {getThemeExperienceProfile(previewPreset.id).heroBadgeLabel}
                  </p>
                  <h3
                    className="font-serif-display text-2xl sm:text-3xl font-medium truncate"
                    style={{ color: 'var(--app-text)' }}
                  >
                    {previewPreset.name}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewPreset(null)}
                  aria-label="Close theme preview"
                  className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-xl border flex items-center justify-center shrink-0"
                  style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
                <p className="text-xs sm:text-sm" style={{ color: 'var(--app-muted)' }}>
                  {previewPreset.description}
                </p>

                <LiveThemePreview
                  theme={previewThemeConfig}
                  calendarTitle={`${previewPreset.name} Collection`}
                  heroTitle={previewPreset.name}
                  heroSubtitle={previewPreset.tagline}
                  device={previewDevice}
                  onChangeDevice={setPreviewDevice}
                />
              </div>

              <div
                className="px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-3 shrink-0"
                style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
              >
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--app-muted)' }}>
                  <span>Palette:</span>
                  {previewPreset.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="w-4 h-4 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>

                <div className="app-btn-row">
                  <button
                    type="button"
                    onClick={() => setPreviewPreset(null)}
                    className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (!disabled) {
                        onSelectTheme(previewPreset.id);
                        setPreviewPreset(null);
                      }
                    }}
                    className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-5 py-2 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {previewPreset.id === selectedThemeId ? 'Keep Selected Theme' : 'Use This Theme'}
                    </span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
