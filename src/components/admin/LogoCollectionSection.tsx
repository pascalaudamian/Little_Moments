import { useEffect, useMemo } from 'react';
import {
  Check,
  Eye,
  History,
  RotateCcw,
  Sparkles,
  Undo2,
} from 'lucide-react';
import type {
  BrandLogoAlignment,
  BrandLogoConfig,
  BrandLogoDisplayMode,
  BrandLogoHeaderSize,
  BrandLogoId,
  BrandLogoSize,
  BrandLogoToneMode,
} from '../../types/calendar';
import {
  BRAND_LOGO_IDS,
  BRAND_LOGO_PRESETS,
  buildDefaultBrandLogoConfig,
  mergeBrandLogoConfig,
} from '../../lib/brandIdentity';
import { useI18n } from '../../lib/i18n';
import { getBrandStudioCopy } from '../../lib/brandStudioI18n';
import { useGlobalAppearance } from '../GlobalAppearanceContext';
import { useToast } from '../ToastContext';
import { BrandLogoArtwork, BrandLogoGlyph } from '../brand/BrandLogoArtwork';

interface LogoCollectionSectionProps {
  draftLogo: BrandLogoConfig;
  onChangeDraft: (next: BrandLogoConfig) => void;
}

export function LogoCollectionSection({
  draftLogo,
  onChangeDraft,
}: LogoCollectionSectionProps) {
  const { language } = useI18n();
  const studioCopy = getBrandStudioCopy(language);
  const { notify } = useToast();
  const {
    savedLogo,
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
  } = useGlobalAppearance();

  useEffect(() => {
    void refreshAdminLogo();
  }, [refreshAdminLogo]);

  const hasUnsavedChanges = useMemo(
    () =>
      JSON.stringify(mergeBrandLogoConfig(draftLogo)) !==
      JSON.stringify(mergeBrandLogoConfig(savedLogo)),
    [draftLogo, savedLogo]
  );

  const selectedPreset = BRAND_LOGO_PRESETS[draftLogo.active_logo_id];

  const handleSelectLogo = (logoId: BrandLogoId) => {
    onChangeDraft({
      ...draftLogo,
      active_logo_id: logoId,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Isolation Guarantee */}
      <div className="app-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
            Section 2 · Independent Vector SVG Brand Marks
          </p>
          <h2 className="font-serif-display text-2xl sm:text-3xl" style={{ color: 'var(--app-text)' }}>
            {studioCopy.pillars.logos}
          </h2>
          <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--app-muted)' }}>
            {studioCopy.independenceLogoNote} All 5 logo variations are crisp vector SVG artwork—never emojis—and leave your active Brand Banner and Global App Theme intact.
          </p>
        </div>

        <div className="app-btn-row">
          <button
            type="button"
            onClick={() => {
              if (previewLogo) {
                exitLogoPreview();
                notify('Exited live logo preview.', 'info');
              } else {
                startLogoPreview(draftLogo);
                notify(`Previewing ${selectedPreset.name} in header bars (not published).`, 'info');
              }
            }}
            className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{previewLogo ? studioCopy.actions.exitPreview : 'Preview in Header'}</span>
          </button>
          {hasPreviousLogo && (
            <button
              type="button"
              disabled={logoSaving}
              onClick={() => void restorePreviousLogo()}
              className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Restore Previous Logo</span>
            </button>
          )}
          <button
            type="button"
            disabled={logoSaving}
            onClick={() => void resetLogo('primary')}
            className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Logo</span>
          </button>
          <button
            type="button"
            disabled={logoSaving}
            onClick={() => void publishLogo(draftLogo)}
            className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center gap-1.5 disabled:opacity-60"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{logoSaving ? 'Publishing...' : studioCopy.actions.publishLogo}</span>
          </button>
        </div>
      </div>

      {/* 5 Original SVG Logo Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {BRAND_LOGO_IDS.map((logoId) => {
          const preset = BRAND_LOGO_PRESETS[logoId];
          const localized = studioCopy.logos[logoId];
          const isPublished = savedLogo.active_logo_id === logoId;
          const isSelected = draftLogo.active_logo_id === logoId;

          return (
            <article
              key={logoId}
              className="app-card overflow-hidden flex flex-col justify-between transition-all"
              style={{
                borderColor: isSelected
                  ? 'var(--app-primary)'
                  : isPublished
                  ? 'var(--app-highlight)'
                  : 'var(--app-border)',
                borderWidth: isSelected || isPublished ? '2px' : '1px',
              }}
            >
              {/* Dual Light / Dark Contrast Showcase */}
              <div className="grid grid-cols-2 border-b" style={{ borderColor: 'var(--app-border)' }}>
                <div className="p-3 sm:p-5 flex flex-col items-center justify-center min-h-[120px] bg-[#FBF5EE] overflow-hidden">
                  <BrandLogoArtwork
                    logoId={logoId}
                    tone="dark"
                    size={logoId === 'stacked' ? 'md' : 'md'}
                    displayMode={draftLogo.display_mode}
                  />
                  <span className="mt-2.5 text-[10px] uppercase tracking-wider text-[#6E5D59]">
                    Warm Ivory
                  </span>
                </div>
                <div className="p-3 sm:p-5 flex flex-col items-center justify-center min-h-[120px] bg-[#531727] overflow-hidden">
                  <BrandLogoArtwork
                    logoId={logoId}
                    tone="light"
                    size={logoId === 'stacked' ? 'md' : 'md'}
                    displayMode={draftLogo.display_mode}
                  />
                  <span className="mt-2.5 text-[10px] uppercase tracking-wider text-[#E9D5C5]">
                    Burgundy Night
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono uppercase text-[11px]" style={{ color: 'var(--app-primary)' }}>
                      Variation {preset.codeLabel}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      {isPublished ? 'Published' : isSelected ? 'Selected' : 'Available'}
                    </span>
                  </div>
                  <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                    {localized.title}
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {localized.subtitle}
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    Recommended: {localized.usage}
                  </p>
                </div>

                <div className="app-btn-row pt-2">
                  <button
                    type="button"
                    onClick={() => handleSelectLogo(logoId)}
                    className="app-btn-secondary flex-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{isSelected ? 'Selected' : 'Select'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={logoSaving}
                    onClick={() => {
                      const nextCfg = { ...draftLogo, active_logo_id: logoId };
                      onChangeDraft(nextCfg);
                      void publishLogo(nextCfg);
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

      {/* Logo Customization Controls */}
      <div className="app-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Logo Lockup, Display Mode &amp; Sizing Controls
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
              Active Draft: <strong>{selectedPreset.name}</strong> ·{' '}
              {hasUnsavedChanges ? 'Unpublished draft changes ready to preview or publish' : 'Matches published logo'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--app-muted)' }}>App Badge Emblem:</span>
            <span className="w-9 h-9 rounded-xl bg-[#7D243B] flex items-center justify-center shadow-xs">
              <BrandLogoGlyph logoId={draftLogo.active_logo_id} tone="light" className="w-5 h-5" />
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Logo Display Mode
            </label>
            <select
              value={draftLogo.display_mode}
              onChange={(e) =>
                onChangeDraft({
                  ...draftLogo,
                  display_mode: e.target.value as BrandLogoDisplayMode,
                })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="symbol-wordmark">Symbol + STORYNORA Wordmark</option>
              <option value="symbol-only">Vector Symbol Only</option>
              <option value="wordmark-only">Wordmark Only</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Global Logo Scale
            </label>
            <select
              value={draftLogo.logo_size}
              onChange={(e) =>
                onChangeDraft({
                  ...draftLogo,
                  logo_size: e.target.value as BrandLogoSize,
                })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="sm">Small (Compact Editorial)</option>
              <option value="md">Medium (Standard)</option>
              <option value="lg">Large (Feature Display)</option>
              <option value="xl">Extra Large (Showcase)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Header Proportions
            </label>
            <select
              value={draftLogo.header_size}
              onChange={(e) =>
                onChangeDraft({
                  ...draftLogo,
                  header_size: e.target.value as BrandLogoHeaderSize,
                })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="compact">Compact Header Lockup</option>
              <option value="balanced">Balanced Header Lockup</option>
              <option value="prominent">Prominent Editorial Lockup</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Lockup Surface Tone Preference
            </label>
            <select
              value={draftLogo.tone_mode}
              onChange={(e) =>
                onChangeDraft({
                  ...draftLogo,
                  tone_mode: e.target.value as BrandLogoToneMode,
                })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="auto">Context-Aware Automatic Contrast</option>
              <option value="burgundy">Rich Burgundy + Champagne Gold</option>
              <option value="dark">Warm Charcoal + Champagne Gold</option>
              <option value="light">Cream Ivory (Dark Backgrounds)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Hero / Centerpiece Alignment
            </label>
            <select
              value={draftLogo.alignment}
              onChange={(e) =>
                onChangeDraft({
                  ...draftLogo,
                  alignment: e.target.value as BrandLogoAlignment,
                })
              }
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="left">Left Aligned</option>
              <option value="center">Center Aligned</option>
              <option value="right">Right Aligned</option>
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label
              className="inline-flex items-center gap-2 text-xs cursor-pointer select-none"
              style={{ color: 'var(--app-text)' }}
            >
              <input
                type="checkbox"
                checked={draftLogo.compact_mobile}
                onChange={(e) =>
                  onChangeDraft({ ...draftLogo, compact_mobile: e.target.checked })
                }
                className="w-4 h-4 accent-[#7D243B] rounded"
              />
              <span>Compact Mobile Header Proportions</span>
            </label>
          </div>
        </div>

        {/* Live Context Lockup Strip */}
        <div
          className="p-5 rounded-xl border flex flex-wrap items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--app-background)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div>
            <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--app-muted)' }}>
              Proposed Navigation Lockup Specimen
            </p>
            <div className="mt-2">
              <BrandLogoArtwork
                logoId={draftLogo.active_logo_id}
                tone={draftLogo.tone_mode === 'auto' ? 'dark' : draftLogo.tone_mode}
                size={draftLogo.logo_size}
                displayMode={draftLogo.display_mode}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onChangeDraft(buildDefaultBrandLogoConfig(draftLogo.active_logo_id))}
              className="min-h-[44px] sm:min-h-0 flex items-center text-xs underline"
              style={{ color: 'var(--app-primary)' }}
            >
              Reset lockup sizing
            </button>
          </div>
        </div>
      </div>

      {/* Independent Logo Audit History */}
      <div className="app-card overflow-hidden">
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="flex items-center gap-2">
            <History className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h3 className="font-serif-display text-xl" style={{ color: 'var(--app-text)' }}>
              Logo Collection Change History
            </h3>
          </div>
          <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
            {logoHistory.length} event{logoHistory.length === 1 ? '' : 's'}
          </span>
        </div>

        {logoHistory.length === 0 ? (
          <p className="p-5 text-xs text-center" style={{ color: 'var(--app-muted)' }}>
            No logo variation changes recorded yet.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
            {logoHistory.slice(0, 8).map((entry) => {
              const nextPreset = BRAND_LOGO_PRESETS[entry.new_logo_id];
              const prevPreset = entry.previous_logo_id
                ? BRAND_LOGO_PRESETS[entry.previous_logo_id]
                : null;
              return (
                <div
                  key={entry.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <BrandLogoGlyph logoId={entry.new_logo_id} tone="burgundy" className="w-4 h-4 shrink-0" />
                    <div>
                      <p className="font-medium" style={{ color: 'var(--app-text)' }}>
                        {prevPreset && entry.previous_logo_id !== entry.new_logo_id
                          ? `${prevPreset.name} → ${nextPreset.name}`
                          : `Published ${nextPreset.name}`}
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        ID: {entry.new_logo_id} · Previous logo preserved
                        {entry.changed_by_email ? ` · by ${entry.changed_by_email}` : ''}
                      </p>
                    </div>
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
