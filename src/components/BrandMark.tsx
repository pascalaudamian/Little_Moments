import type { BrandLogoConfig, BrandLogoId } from '../types/calendar';
import { buildDefaultBrandLogoConfig } from '../lib/brandIdentity';
import { useOptionalGlobalAppearance } from './GlobalAppearanceContext';
import {
  BrandLogoArtwork,
  BrandLogoGlyph,
  resolveContextualLogoProps,
} from './brand/BrandLogoArtwork';

interface BrandMarkProps {
  variant?: 'wordmark' | 'compact' | 'icon';
  tone?: 'dark' | 'light' | 'burgundy';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  allowStacked?: boolean;
  overrideLogoConfig?: BrandLogoConfig;
  disableDynamicConfig?: boolean;
}

export function StorynoraSymbol({
  className = 'w-6 h-6',
  tone = 'burgundy',
  logoId,
}: {
  className?: string;
  tone?: 'dark' | 'light' | 'burgundy';
  logoId?: BrandLogoId;
}) {
  const appearanceCtx = useOptionalGlobalAppearance();
  const resolvedId = logoId || appearanceCtx?.effectiveLogo?.active_logo_id || 'primary';
  return <BrandLogoGlyph logoId={resolvedId} tone={tone} className={className} />;
}

export function BrandMark({
  variant = 'wordmark',
  tone = 'dark',
  size = 'md',
  className = '',
  allowStacked = false,
  overrideLogoConfig,
  disableDynamicConfig = false,
}: BrandMarkProps) {
  const appearanceCtx = useOptionalGlobalAppearance();
  const activeLogoConfig: BrandLogoConfig = disableDynamicConfig
    ? buildDefaultBrandLogoConfig('primary')
    : overrideLogoConfig || appearanceCtx?.effectiveLogo || buildDefaultBrandLogoConfig('primary');

  const resolved = resolveContextualLogoProps(activeLogoConfig, {
    contextVariant: variant,
    localTone: tone,
    localSize: variant === 'compact' ? (size === 'lg' ? 'md' : 'sm') : size,
    allowStacked,
  });

  return (
    <BrandLogoArtwork
      logoId={resolved.logoId}
      tone={resolved.tone}
      size={resolved.size}
      displayMode={resolved.displayMode}
      className={className}
    />
  );
}
