import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Eye,
  History,
  Image as ImageIcon,
  Layers,
  RotateCcw,
  Sparkles,
  Undo2,
} from 'lucide-react';
import type {
  BrandBannerConfig,
  BrandBannerFocalPoint,
  BrandBannerId,
  BrandBannerOverlayStyle,
  BrandBannerTextAlignment,
  BrandBannerTextPlacement,
} from '../../types/calendar';
import {
  BRAND_BANNER_IDS,
  BRAND_BANNER_PRESETS,
  buildDefaultBrandBannerConfig,
  mergeBrandBannerConfig,
} from '../../lib/brandIdentity';
import { resolveBannerArtworkForViewport } from '../../lib/brandBannerAssets';
import { useI18n } from '../../lib/i18n';
import { getBrandStudioCopy } from '../../lib/brandStudioI18n';
import { useGlobalAppearance } from '../GlobalAppearanceContext';
import { useToast } from '../ToastContext';
import { BrandBannerStage } from '../brand/BrandBannerStage';
import { GoldenMemoryThread } from '../brand/GoldenMemoryThread';

const ARTWORK_OPTIONS = [
  { value: 'preset', label: 'Concept Recommended Artwork' },
  { value: 'family-sofa', label: 'Warm Multi-Generational Family' },
  { value: 'storybook-open', label: 'Open Heirloom Linen Storybook' },
  { value: 'connected-flatlay', label: 'Connected Photographs & Gold Thread' },
  { value: 'christmas-keepsake', label: 'Woven Winter Keepsake Ornament' },
  { value: 'memory-wall-album', label: 'Curated Memory Wall Album' },
  { value: 'minimal-ivory', label: 'Minimal Ivory & Thread Canvas' },
] as const;

interface BrandBannersSectionProps {
  draftBanner: BrandBannerConfig;
  onChangeDraft: (next: BrandBannerConfig) => void;
  onOpenCombinedPreview?: () => void;
}

export function BrandBannersSection({
  draftBanner,
  onChangeDraft,
  onOpenCombinedPreview,
}: BrandBannersSectionProps) {
  const { language } = useI18n();
  const studioCopy = getBrandStudioCopy(language);
  const { notify } = useToast();
  const {
    savedBanner,
    effectiveLogo,
    bannerHistory,
    hasPreviousBanner,
    bannerSaving,
    refreshAdminBanner,
    publishBanner,
    restorePreviousBanner,
    resetBanner,
  } = useGlobalAppearance();

  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  useEffect(() => {
    void refreshAdminBanner();
  }, [refreshAdminBanner]);

  const hasUnsavedChanges = useMemo(
    () =>
      JSON.stringify(mergeBrandBannerConfig(draftBanner)) !==
      JSON.stringify(mergeBrandBannerConfig(savedBanner)),
    [draftBanner, savedBanner]
  );

  const selectedPreset = BRAND_BANNER_PRESETS[draftBanner.active_banner_id];

  const handleSelectConcept = (bannerId: BrandBannerId) => {
    const base = buildDefaultBrandBannerConfig(bannerId);
    onChangeDraft({
      ...base,
      show_headline: draftBanner.show_headline,
      show_supporting_text: draftBanner.show_supporting_text,
      show_logo_badge: draftBanner.show_logo_badge,
      show_golden_thread: draftBanner.show_golden_thread,
      text_alignment: draftBanner.text_alignment,
    });
    notify(`Loaded draft preview for "${BRAND_BANNER_PRESETS[bannerId].name}" — click Publish Banner when ready.`, 'info');
  };

  return (
    <div className="space-y-6">
      {/* Header & Isolation Reminder */}
      <div className="app-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
            Section 1 · Independent Visual Banner System
          </p>
          <h2 className="font-serif-display text-2xl sm:text-3xl" style={{ color: 'var(--app-text)' }}>
            {studioCopy.pillars.banners}
          </h2>
          <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--app-muted)' }}>
            {studioCopy.independenceBannerNote} Switching or publishing a banner never alters the platform Logo Collection or Global App Theme.
          </p>
        </div>

        <div className="app-btn-row">
          {hasPreviousBanner && (
            <button
              type="button"
              disabled={bannerSaving}
              onClick={() => void restorePreviousBanner()}
              className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Restore Previous Banner</span>
            </button>
          )}
          <button
            type="button"
            disabled={bannerSaving}
            onClick={() => void resetBanner('story-forever')}
            className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Banner</span>
          </button>
          <button
            type="button"
            disabled={bannerSaving}
            onClick={() => void publishBanner(draftBanner)}
            className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center gap-1.5 disabled:opacity-60"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{bannerSaving ? 'Publishing...' : studioCopy.actions.publishBanner}</span>
          </button>
        </div>
      </div>

      {/* 3 Curated Banner Concepts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {BRAND_BANNER_IDS.map((bannerId) => {
          const preset = BRAND_BANNER_PRESETS[bannerId];
          const localized = studioCopy.banners[bannerId];
          const thumb = resolveBannerArtworkForViewport(bannerId, 'preset', 'desktop');
          const isPublished = savedBanner.active_banner_id === bannerId;
          const isSelectedDraft = draftBanner.active_banner_id === bannerId;

          return (
            <article
              key={bannerId}
              className="app-card overflow-hidden flex flex-col justify-between transition-all"
              style={{
                borderColor: isSelectedDraft
                  ? 'var(--app-primary)'
                  : isPublished
                  ? 'var(--app-highlight)'
                  : 'var(--app-border)',
                borderWidth: isSelectedDraft || isPublished ? '2px' : '1px',
              }}
            >
              <div className="relative aspect-[16/9] overflow-hidden bg-[#FBF5EE] border-b" style={{ borderColor: 'var(--app-border)' }}>
                {thumb.src && (
                  <img
                    src={thumb.src}
                    alt={thumb.alt}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                )}
                <div
                  className="absolute inset-0 flex flex-col justify-between p-4"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(31,21,19,0.16) 0%, rgba(31,21,19,0.78) 100%)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#FBF5EE]">
                    <span className="tracking-[0.14em] uppercase">
                      Banner {preset.indexLabel}
                    </span>
                    <span>
                      {isPublished
                        ? 'Published'
                        : isSelectedDraft
                        ? 'Draft Selected'
                        : 'Available'}
                    </span>
                  </div>
                  <div>
                    <p className="font-serif-display text-lg font-medium text-[#FBF5EE] leading-tight">
                      {localized.title}
                    </p>
                    <p className="text-[11px] text-[#E9D5C5] mt-0.5 line-clamp-1">
                      {localized.headline}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif-display text-xl font-medium" style={{ color: 'var(--app-text)' }}>
                      {localized.title}
                    </h3>
                  </div>
                  <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                    “{localized.headline}”
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {localized.description}
                  </p>
                </div>

                <div className="app-btn-row pt-2">
                  <button
                    type="button"
                    onClick={() => handleSelectConcept(bannerId)}
                    className="app-btn-secondary flex-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{isSelectedDraft ? 'Selected Draft' : 'Select & Preview'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={bannerSaving}
                    onClick={() => {
                      const nextCfg = {
                        ...buildDefaultBrandBannerConfig(bannerId),
                        show_headline: draftBanner.show_headline,
                        show_supporting_text: draftBanner.show_supporting_text,
                        show_logo_badge: draftBanner.show_logo_badge,
                        show_golden_thread: draftBanner.show_golden_thread,
                      };
                      onChangeDraft(nextCfg);
                      void publishBanner(nextCfg);
                    }}
                    className="app-btn-primary flex-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isPublished ? 'Re-Publish' : 'Publish'}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Independent Banner Customization Controls */}
      <div className="app-card p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Customize Banner Layout, Artwork &amp; Copy
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
              Active Draft: <strong>{selectedPreset.name}</strong> ·{' '}
              {hasUnsavedChanges ? 'Unpublished draft changes ready to preview or publish' : 'Matches published banner'}
            </p>
          </div>
          {onOpenCombinedPreview && (
            <button
              type="button"
              onClick={onOpenCombinedPreview}
              className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Open Full Preview Studio</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Desktop Artwork (16:9 / Split)
            </label>
            <select
              value={draftBanner.desktop_artwork_key}
              onChange={(e) =>
                onChangeDraft({ ...draftBanner, desktop_artwork_key: e.target.value })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              {ARTWORK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Tablet Artwork (4:3)
            </label>
            <select
              value={draftBanner.tablet_artwork_key}
              onChange={(e) =>
                onChangeDraft({ ...draftBanner, tablet_artwork_key: e.target.value })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              {ARTWORK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Mobile Artwork (Portrait / 4:3)
            </label>
            <select
              value={draftBanner.mobile_artwork_key}
              onChange={(e) =>
                onChangeDraft({ ...draftBanner, mobile_artwork_key: e.target.value })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              {ARTWORK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Image Focal Point
            </label>
            <select
              value={draftBanner.focal_point}
              onChange={(e) =>
                onChangeDraft({
                  ...draftBanner,
                  focal_point: e.target.value as BrandBannerFocalPoint,
                })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="center">Center Balanced (50% 50%)</option>
              <option value="top">Upper Focus (50% 20%)</option>
              <option value="bottom">Lower Focus (50% 80%)</option>
              <option value="left">Left Focus (22% 50%)</option>
              <option value="right">Right Focus (78% 50%)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Contrast Scrim Overlay
            </label>
            <select
              value={draftBanner.overlay_style}
              onChange={(e) =>
                onChangeDraft({
                  ...draftBanner,
                  overlay_style: e.target.value as BrandBannerOverlayStyle,
                })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="soft">Soft Warm Gradient</option>
              <option value="editorial">Editorial Vignette Scrim</option>
              <option value="warm-scrim">Deep Burgundy Warm Scrim</option>
              <option value="none">Minimal Clear Lighting</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Composition &amp; Text Placement
            </label>
            <select
              value={draftBanner.text_placement}
              onChange={(e) =>
                onChangeDraft({
                  ...draftBanner,
                  text_placement: e.target.value as BrandBannerTextPlacement,
                })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="split-left">Editorial Split (Text + Framed Art)</option>
              <option value="overlay-bottom">Full-Bleed Overlay (Lower Text)</option>
              <option value="overlay-center">Full-Bleed Center Showcase</option>
            </select>
          </div>
        </div>

        {/* Custom Headline / Supporting Text + Alignment */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5">
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Headline Copy Override (Optional)
            </label>
            <input
              type="text"
              maxLength={140}
              value={draftBanner.custom_headline}
              onChange={(e) =>
                onChangeDraft({ ...draftBanner, custom_headline: e.target.value })
              }
              placeholder={selectedPreset.headline}
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            />
          </div>

          <div className="lg:col-span-5">
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Supporting Description Override (Optional)
            </label>
            <input
              type="text"
              maxLength={220}
              value={draftBanner.custom_supporting_text}
              onChange={(e) =>
                onChangeDraft({ ...draftBanner, custom_supporting_text: e.target.value })
              }
              placeholder={selectedPreset.supportingText}
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Text Alignment
            </label>
            <select
              value={draftBanner.text_alignment}
              onChange={(e) =>
                onChangeDraft({
                  ...draftBanner,
                  text_alignment: e.target.value as BrandBannerTextAlignment,
                })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
            </select>
          </div>
        </div>

        {/* Visibility Toggles */}
        <div className="flex flex-wrap items-center gap-4 pt-1">
          {(
            [
              { key: 'show_headline', label: 'Show Headline' },
              { key: 'show_supporting_text', label: 'Show Supporting Copy' },
              { key: 'show_logo_badge', label: 'Show Logo Inside Banner' },
              { key: 'show_golden_thread', label: 'Show Golden Memory Thread' },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="inline-flex items-center gap-2 text-xs cursor-pointer select-none"
              style={{ color: 'var(--app-text)' }}
            >
              <input
                type="checkbox"
                checked={draftBanner[item.key]}
                onChange={(e) =>
                  onChangeDraft({ ...draftBanner, [item.key]: e.target.checked })
                }
                className="w-4 h-4 accent-[#7D243B] rounded"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Inline Multi-Viewport Banner Preview */}
      <div className="app-card overflow-hidden">
        <div
          className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--app-text)' }}>
            <ImageIcon className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <span>Isolated Banner Draft Preview (Unpublished until confirmed)</span>
          </div>

          <div className="app-btn-row">
            {(['desktop', 'tablet', 'mobile'] as const).map((vp) => {
              const active = previewViewport === vp;
              return (
                <button
                  key={vp}
                  type="button"
                  onClick={() => setPreviewViewport(vp)}
                  className="min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium capitalize transition-colors"
                  style={{
                    borderRadius: 'var(--app-btn-radius)',
                    backgroundColor: active ? 'var(--app-primary)' : 'var(--app-background)',
                    color: active ? 'var(--app-primary-fg)' : 'var(--app-text)',
                    border: `1px solid ${active ? 'var(--app-primary)' : 'var(--app-border)'}`,
                  }}
                >
                  {studioCopy.viewport[vp]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 sm:p-6 bg-[#F3ECE3] flex justify-center">
          <div
            className="w-full transition-all duration-300 rounded-2xl overflow-hidden border shadow-md bg-[#FBF5EE]"
            style={{
              maxWidth:
                previewViewport === 'mobile'
                  ? '390px'
                  : previewViewport === 'tablet'
                  ? '768px'
                  : '100%',
              borderColor: 'var(--app-border)',
            }}
          >
            <BrandBannerStage
              bannerConfig={draftBanner}
              logoConfig={effectiveLogo}
              viewportMode={previewViewport}
              trustItems={['Private Family Sanctuary', '24-Door Advent & Keepsakes', 'Heirloom PDF Books']}
            />
          </div>
        </div>
      </div>

      {/* Golden Memory Thread Signature Note */}
      <div className="app-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
            The Golden Memory Thread
          </p>
          <p className="text-xs leading-relaxed max-w-xl" style={{ color: 'var(--app-muted)' }}>
            A subtle continuous champagne-gold &amp; burgundy vector curve uniting an open book and heart—woven calmly across STORYNORA banners, dividers, shared stories, and keepsake covers.
          </p>
        </div>
        <div className="w-full max-w-[14rem] shrink-0">
          <GoldenMemoryThread variant="ribbon" />
        </div>
      </div>

      {/* Independent Banner Audit History */}
      <div className="app-card overflow-hidden">
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="flex items-center gap-2">
            <History className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h3 className="font-serif-display text-xl" style={{ color: 'var(--app-text)' }}>
              Brand Banner Change History
            </h3>
          </div>
          <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
            {bannerHistory.length} event{bannerHistory.length === 1 ? '' : 's'}
          </span>
        </div>

        {bannerHistory.length === 0 ? (
          <p className="p-5 text-xs text-center" style={{ color: 'var(--app-muted)' }}>
            No brand banner publications recorded yet.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
            {bannerHistory.slice(0, 8).map((entry) => {
              const nextPreset = BRAND_BANNER_PRESETS[entry.new_banner_id];
              const prevPreset = entry.previous_banner_id
                ? BRAND_BANNER_PRESETS[entry.previous_banner_id]
                : null;
              return (
                <div
                  key={entry.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <div>
                    <p className="font-medium" style={{ color: 'var(--app-text)' }}>
                      {prevPreset && entry.previous_banner_id !== entry.new_banner_id
                        ? `${prevPreset.name} → ${nextPreset.name}`
                        : `Published ${nextPreset.name}`}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      ID: {entry.new_banner_id} · Previous banner preserved
                      {entry.changed_by_email ? ` · by ${entry.changed_by_email}` : ''}
                    </p>
                  </div>
                  <span className="tabular-nums text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    {String(entry.changed_at || '').slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
