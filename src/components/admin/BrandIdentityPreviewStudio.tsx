import { useState } from 'react';
import { Check, Columns, Monitor, Smartphone, Tablet } from 'lucide-react';
import type {
  BrandBannerConfig,
  BrandLogoConfig,
  GlobalAppearanceConfig,
} from '../../types/calendar';
import { BRAND_BANNER_PRESETS, BRAND_LOGO_PRESETS } from '../../lib/brandIdentity';
import { getGlobalThemeDefinition, buildGlobalCssVariables } from '../../lib/globalThemes';
import { BrandBannerStage } from '../brand/BrandBannerStage';
import { BrandLogoArtwork } from '../brand/BrandLogoArtwork';
import { GoldenMemoryThread } from '../brand/GoldenMemoryThread';
import { useGlobalAppearance } from '../GlobalAppearanceContext';

interface BrandIdentityPreviewStudioProps {
  draftBanner: BrandBannerConfig;
  draftLogo: BrandLogoConfig;
  draftTheme: GlobalAppearanceConfig;
}

export function BrandIdentityPreviewStudio({
  draftBanner,
  draftLogo,
  draftTheme,
}: BrandIdentityPreviewStudioProps) {
  const {
    savedBanner,
    savedLogo,
    savedAppearance,
    publishBanner,
    publishLogo,
    bannerSaving,
    logoSaving,
  } = useGlobalAppearance();

  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [comparePublished, setComparePublished] = useState(false);

  const renderCanvas = (
    titleLabel: string,
    badgeLabel: string,
    bannerCfg: BrandBannerConfig,
    logoCfg: BrandLogoConfig,
    themeCfg: GlobalAppearanceConfig
  ) => {
    const vars = buildGlobalCssVariables(themeCfg);
    const themeDef = getGlobalThemeDefinition(themeCfg.active_theme_id);
    const bannerPreset = BRAND_BANNER_PRESETS[bannerCfg.active_banner_id];
    const logoPreset = BRAND_LOGO_PRESETS[logoCfg.active_logo_id];

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
              {titleLabel}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
              Banner: {bannerPreset.name} · Logo: {logoPreset.name} · Theme: {themeDef.name}
            </p>
          </div>
          <span
            className="text-[11px] font-medium"
            style={{ color: 'var(--app-primary)' }}
          >
            {badgeLabel}
          </span>
        </div>

        <div
          className="p-3 sm:p-5 rounded-2xl border flex justify-center"
          style={{
            backgroundColor: 'var(--app-surface-tint)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div
            className="w-full rounded-2xl overflow-hidden border shadow-md transition-all duration-300"
            style={{
              ...(vars as React.CSSProperties),
              maxWidth:
                viewport === 'mobile'
                  ? '390px'
                  : viewport === 'tablet'
                  ? '768px'
                  : '100%',
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-border)',
            }}
          >
            {/* Simulated Header with Active/Proposed Vector Logo */}
            <div
              className="px-4 sm:px-6 h-14 border-b flex items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div
                className={`flex items-center flex-1 ${
                  logoCfg.alignment === 'center'
                    ? 'justify-center'
                    : logoCfg.alignment === 'right'
                    ? 'justify-end'
                    : 'justify-start'
                }`}
              >
                <BrandLogoArtwork
                  logoId={
                    logoCfg.active_logo_id === 'stacked' ? 'primary' : logoCfg.active_logo_id
                  }
                  tone={logoCfg.tone_mode === 'auto' ? 'dark' : logoCfg.tone_mode}
                  size={viewport === 'mobile' && logoCfg.compact_mobile ? 'sm' : logoCfg.logo_size === 'xl' ? 'lg' : logoCfg.logo_size}
                  displayMode={logoCfg.display_mode}
                />
              </div>

              {viewport !== 'mobile' && (
                <div className="flex items-center gap-3 text-xs shrink-0" style={{ color: 'var(--app-muted)' }}>
                  <span>Home</span>
                  <span>Experiences</span>
                  <span
                    className="px-3 py-1.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: 'var(--app-primary)',
                      color: 'var(--app-primary-fg)',
                      borderRadius: 'var(--app-btn-radius)',
                    }}
                  >
                    Open Studio
                  </span>
                </div>
              )}
            </div>

            {/* Banner Stage Preview */}
            <BrandBannerStage
              bannerConfig={bannerCfg}
              logoConfig={logoCfg}
              viewportMode={viewport}
              trustItems={['Private Sanctuary', 'Memory Walls', 'Keepsake Books']}
            />

            {/* Global App Theme + Golden Memory Thread Surface Preview */}
            <div
              className="p-5 sm:p-6 space-y-4"
              style={{
                backgroundColor: 'var(--app-background)',
                color: 'var(--app-text)',
                fontFamily: 'var(--app-body-font)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4
                    className="text-xl font-medium"
                    style={{ fontFamily: 'var(--app-heading-font)' }}
                  >
                    Global App Theme &amp; Empty State Card
                  </h4>
                  <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                    Demonstrates global color tokens, typography, and buttons independently from banner &amp; logo.
                  </p>
                </div>
                <span
                  className="px-3 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--app-primary)',
                    color: 'var(--app-primary-fg)',
                    borderRadius: 'var(--app-btn-radius)',
                  }}
                >
                  Primary CTA
                </span>
              </div>

              <div
                className="p-4 border text-center space-y-2"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                  borderRadius: 'var(--app-card-radius)',
                }}
              >
                <div className="w-40 mx-auto">
                  <GoldenMemoryThread variant="divider" />
                </div>
                <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                  “Keep every chapter of your family’s story together.”
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const bannerDiffers =
    JSON.stringify(draftBanner) !== JSON.stringify(savedBanner);
  const logoDiffers =
    JSON.stringify(draftLogo) !== JSON.stringify(savedLogo);

  return (
    <div className="space-y-6">
      {/* Controls Toolbar */}
      <div className="app-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="app-btn-row">
          {(
            [
              { id: 'desktop', label: 'Desktop', icon: Monitor },
              { id: 'tablet', label: 'Tablet', icon: Tablet },
              { id: 'mobile', label: 'Mobile', icon: Smartphone },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = viewport === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setViewport(item.id)}
                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors"
                style={{
                  borderRadius: 'var(--app-btn-radius)',
                  backgroundColor: active ? 'var(--app-primary)' : 'var(--app-background)',
                  color: active ? 'var(--app-primary-fg)' : 'var(--app-text)',
                  border: `1px solid ${active ? 'var(--app-primary)' : 'var(--app-border)'}`,
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setComparePublished((v) => !v)}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors"
            style={{
              borderRadius: 'var(--app-btn-radius)',
              backgroundColor: comparePublished ? 'var(--app-primary-soft)' : 'var(--app-background)',
              color: comparePublished ? 'var(--app-primary)' : 'var(--app-text)',
              border: `1px solid ${comparePublished ? 'var(--app-primary)' : 'var(--app-border)'}`,
            }}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>{comparePublished ? 'Comparing Side-by-Side' : 'Compare Published vs Draft'}</span>
          </button>
        </div>

        {/* Independent Explicit Publish Buttons */}
        <div className="app-btn-row">
          <button
            type="button"
            disabled={bannerSaving || !bannerDiffers}
            onClick={() => void publishBanner(draftBanner)}
            className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{bannerSaving ? 'Publishing Banner...' : 'Publish Proposed Banner'}</span>
          </button>
          <button
            type="button"
            disabled={logoSaving || !logoDiffers}
            onClick={() => void publishLogo(draftLogo)}
            className="app-btn-primary min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{logoSaving ? 'Publishing Logo...' : 'Publish Proposed Logo'}</span>
          </button>
        </div>
      </div>

      {/* Preview Render Container */}
      <div className={`grid gap-6 ${comparePublished ? 'grid-cols-1 2xl:grid-cols-2' : 'grid-cols-1'}`}>
        {comparePublished &&
          renderCanvas(
            'Currently Published Live Brand Identity',
            'Published Active',
            savedBanner,
            savedLogo,
            savedAppearance
          )}
        {renderCanvas(
          'Proposed Brand Identity Preview (Draft Only)',
          bannerDiffers || logoDiffers ? 'Unpublished Draft' : 'Matches Published',
          draftBanner,
          draftLogo,
          draftTheme
        )}
      </div>
    </div>
  );
}
