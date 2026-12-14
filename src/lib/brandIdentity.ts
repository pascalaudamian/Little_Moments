import type {
  BrandBannerConfig,
  BrandBannerFocalPoint,
  BrandBannerId,
  BrandBannerOverlayStyle,
  BrandBannerTextAlignment,
  BrandBannerTextPlacement,
  BrandLogoAlignment,
  BrandLogoConfig,
  BrandLogoDisplayMode,
  BrandLogoHeaderSize,
  BrandLogoId,
  BrandLogoSize,
  BrandLogoToneMode,
} from '../types/calendar';

export const BRAND_BANNER_IDS: readonly BrandBannerId[] = [
  'story-forever',
  'living-storybook',
  'connected-memories',
] as const;

export const BRAND_LOGO_IDS: readonly BrandLogoId[] = [
  'primary',
  'stacked',
  'eternal-heart',
  'story-heart',
  'sn-monogram',
] as const;

export const BRAND_ARTWORK_KEYS = [
  'preset',
  'family-sofa',
  'storybook-open',
  'connected-flatlay',
  'christmas-keepsake',
  'memory-wall-album',
  'minimal-ivory',
] as const;

export type BrandArtworkKey = (typeof BRAND_ARTWORK_KEYS)[number];

export interface BrandBannerPresetDefinition {
  id: BrandBannerId;
  indexLabel: string;
  name: string;
  headline: string;
  supportingText: string;
  captionLabel: string;
  moodSummary: string;
  recommendedDesktopArtwork: BrandArtworkKey;
  recommendedTabletArtwork: BrandArtworkKey;
  recommendedMobileArtwork: BrandArtworkKey;
  recommendedOverlay: BrandBannerOverlayStyle;
  recommendedPlacement: BrandBannerTextPlacement;
  accentGradient: string;
  desktopRatioLabel: string;
  tabletRatioLabel: string;
  mobileRatioLabel: string;
}

export const BRAND_BANNER_PRESETS: Record<BrandBannerId, BrandBannerPresetDefinition> = {
  'story-forever': {
    id: 'story-forever',
    indexLabel: '01',
    name: 'A Story That Lives Forever',
    headline: 'Every family has a story worth keeping.',
    supportingText: 'Your Family. Your Stories. Forever.',
    captionLabel: 'Signature Editorial Hero',
    moodSummary:
      'Warm ivory background with subtle collage accents, champagne-gold Golden Memory Thread curves, and sunlit family warmth.',
    recommendedDesktopArtwork: 'family-sofa',
    recommendedTabletArtwork: 'family-sofa',
    recommendedMobileArtwork: 'family-sofa',
    recommendedOverlay: 'soft',
    recommendedPlacement: 'split-left',
    accentGradient: 'radial-gradient(circle at 86% 14%, rgba(233, 213, 197, 0.62) 0%, rgba(251, 245, 238, 0) 60%)',
    desktopRatioLabel: '16:9 Split Editorial',
    tabletRatioLabel: '4:3 Balanced Showcase',
    mobileRatioLabel: '4:3 Vertical Story Frame',
  },
  'living-storybook': {
    id: 'living-storybook',
    indexLabel: '02',
    name: 'The Living Storybook',
    headline: 'Your memories. Your chapters. Your forever.',
    supportingText: "Turn life's most beautiful moments into stories that last forever.",
    captionLabel: 'Heirloom Storybook Edition',
    moodSummary:
      'Open linen heirloom storybook bathed in golden light with layered photographs, champagne ribbon details, and delicate page accents.',
    recommendedDesktopArtwork: 'storybook-open',
    recommendedTabletArtwork: 'storybook-open',
    recommendedMobileArtwork: 'storybook-open',
    recommendedOverlay: 'editorial',
    recommendedPlacement: 'split-left',
    accentGradient: 'radial-gradient(circle at 80% 22%, rgba(185, 145, 98, 0.24) 0%, rgba(251, 245, 238, 0) 62%)',
    desktopRatioLabel: '16:9 Open Book Composition',
    tabletRatioLabel: '4:3 Heirloom Layout',
    mobileRatioLabel: '4:3 Keepsake Frame',
  },
  'connected-memories': {
    id: 'connected-memories',
    indexLabel: '03',
    name: 'Connected By Memories',
    headline: 'One place. A lifetime of stories.',
    supportingText: "Keep every chapter of your family's story together.",
    captionLabel: 'Golden Memory Thread Signature',
    moodSummary:
      'Clean ivory canvas centered around multi-generational keepsakes linked by continuous burgundy and champagne-gold memory threads.',
    recommendedDesktopArtwork: 'connected-flatlay',
    recommendedTabletArtwork: 'connected-flatlay',
    recommendedMobileArtwork: 'connected-flatlay',
    recommendedOverlay: 'warm-scrim',
    recommendedPlacement: 'split-left',
    accentGradient: 'radial-gradient(circle at 84% 20%, rgba(125, 36, 59, 0.14) 0%, rgba(233, 213, 197, 0.34) 40%, rgba(251, 245, 238, 0) 70%)',
    desktopRatioLabel: '16:9 Thread Flatlay',
    tabletRatioLabel: '4:3 Thread Arc',
    mobileRatioLabel: '4:3 Connected Portrait',
  },
};

export interface BrandLogoPresetDefinition {
  id: BrandLogoId;
  codeLabel: string;
  name: string;
  subtitle: string;
  usageRecommendation: string;
  supportsWordmark: boolean;
  defaultDisplayMode: BrandLogoDisplayMode;
}

export const BRAND_LOGO_PRESETS: Record<BrandLogoId, BrandLogoPresetDefinition> = {
  primary: {
    id: 'primary',
    codeLabel: 'A',
    name: 'Primary Logo',
    subtitle: 'Horizontal STORYNORA wordmark + refined heart mark',
    usageRecommendation: 'Main website header, authentication pages, editorial footers',
    supportsWordmark: true,
    defaultDisplayMode: 'symbol-wordmark',
  },
  stacked: {
    id: 'stacked',
    codeLabel: 'B',
    name: 'Stacked Logo',
    subtitle: 'Heart symbol centered above refined STORYNORA wordmark',
    usageRecommendation: 'Login cards, keepsake covers, celebratory landing sections',
    supportsWordmark: true,
    defaultDisplayMode: 'symbol-wordmark',
  },
  'eternal-heart': {
    id: 'eternal-heart',
    codeLabel: 'C',
    name: 'Eternal Heart',
    subtitle: 'Two continuous interlocking gold & burgundy lines forming a heart',
    usageRecommendation: 'App icon, favicons, compact navigation, mobile headers',
    supportsWordmark: true,
    defaultDisplayMode: 'symbol-wordmark',
  },
  'story-heart': {
    id: 'story-heart',
    codeLabel: 'D',
    name: 'Story Heart',
    subtitle: 'Minimal open keepsake book softly integrated into a heart silhouette',
    usageRecommendation: 'PDF cover seals, editorial sections, promotional lockups',
    supportsWordmark: true,
    defaultDisplayMode: 'symbol-wordmark',
  },
  'sn-monogram': {
    id: 'sn-monogram',
    codeLabel: 'E',
    name: 'SN Monogram',
    subtitle: 'Intertwined S and N letterforms framing a delicate negative-space heart',
    usageRecommendation: 'Compact header seal, photo watermarks, mobile drawer & PWA marks',
    supportsWordmark: true,
    defaultDisplayMode: 'symbol-wordmark',
  },
};

const VALID_FOCAL_POINTS = new Set<BrandBannerFocalPoint>([
  'center',
  'top',
  'bottom',
  'left',
  'right',
]);

const VALID_OVERLAY_STYLES = new Set<BrandBannerOverlayStyle>([
  'none',
  'soft',
  'editorial',
  'warm-scrim',
]);

const VALID_TEXT_ALIGNMENTS = new Set<BrandBannerTextAlignment>(['left', 'center']);

const VALID_TEXT_PLACEMENTS = new Set<BrandBannerTextPlacement>([
  'split-left',
  'overlay-bottom',
  'overlay-center',
]);

const VALID_LOGO_SIZES = new Set<BrandLogoSize>(['sm', 'md', 'lg', 'xl']);
const VALID_LOGO_ALIGNMENTS = new Set<BrandLogoAlignment>(['left', 'center', 'right']);
const VALID_LOGO_DISPLAY_MODES = new Set<BrandLogoDisplayMode>([
  'symbol-wordmark',
  'symbol-only',
  'wordmark-only',
]);
const VALID_LOGO_TONES = new Set<BrandLogoToneMode>(['auto', 'light', 'dark', 'burgundy']);
const VALID_HEADER_SIZES = new Set<BrandLogoHeaderSize>(['compact', 'balanced', 'prominent']);

export function isValidBrandBannerId(value: unknown): value is BrandBannerId {
  return typeof value === 'string' && (BRAND_BANNER_IDS as readonly string[]).includes(value);
}

export function isValidBrandLogoId(value: unknown): value is BrandLogoId {
  return typeof value === 'string' && (BRAND_LOGO_IDS as readonly string[]).includes(value);
}

export function isSafeBrandArtworkInput(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 280) return false;
  if ((BRAND_ARTWORK_KEYS as readonly string[]).includes(trimmed)) {
    return true;
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('//') ||
    trimmed.includes('..') ||
    trimmed.includes('<') ||
    trimmed.includes('>')
  ) {
    return false;
  }
  return /^\/(assets|src\/assets)\/[a-z0-9_./-]+\.(webp|jpg|jpeg|png|svg)$/i.test(trimmed);
}

export function sanitizeBannerCopyInput(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function buildDefaultBrandBannerConfig(
  bannerId: BrandBannerId = 'story-forever'
): BrandBannerConfig {
  const validId = isValidBrandBannerId(bannerId) ? bannerId : 'story-forever';
  const preset = BRAND_BANNER_PRESETS[validId];
  return {
    active_banner_id: validId,
    desktop_artwork_key: 'preset',
    tablet_artwork_key: 'preset',
    mobile_artwork_key: 'preset',
    focal_point: 'center',
    overlay_style: preset.recommendedOverlay,
    show_headline: true,
    show_supporting_text: true,
    show_logo_badge: false,
    text_alignment: 'left',
    text_placement: preset.recommendedPlacement,
    custom_headline: '',
    custom_supporting_text: '',
    show_golden_thread: true,
  };
}

export function mergeBrandBannerConfig(
  partial?: Partial<BrandBannerConfig> | null
): BrandBannerConfig {
  const bannerId = isValidBrandBannerId(partial?.active_banner_id)
    ? partial!.active_banner_id
    : 'story-forever';
  const base = buildDefaultBrandBannerConfig(bannerId);

  return {
    id: partial?.id,
    active_banner_id: bannerId,
    desktop_artwork_key: isSafeBrandArtworkInput(partial?.desktop_artwork_key)
      ? String(partial!.desktop_artwork_key).trim()
      : base.desktop_artwork_key,
    tablet_artwork_key: isSafeBrandArtworkInput(partial?.tablet_artwork_key)
      ? String(partial!.tablet_artwork_key).trim()
      : base.tablet_artwork_key,
    mobile_artwork_key: isSafeBrandArtworkInput(partial?.mobile_artwork_key)
      ? String(partial!.mobile_artwork_key).trim()
      : base.mobile_artwork_key,
    focal_point: VALID_FOCAL_POINTS.has(partial?.focal_point as BrandBannerFocalPoint)
      ? (partial!.focal_point as BrandBannerFocalPoint)
      : base.focal_point,
    overlay_style: VALID_OVERLAY_STYLES.has(partial?.overlay_style as BrandBannerOverlayStyle)
      ? (partial!.overlay_style as BrandBannerOverlayStyle)
      : base.overlay_style,
    show_headline:
      typeof partial?.show_headline === 'boolean' ? partial.show_headline : base.show_headline,
    show_supporting_text:
      typeof partial?.show_supporting_text === 'boolean'
        ? partial.show_supporting_text
        : base.show_supporting_text,
    show_logo_badge:
      typeof partial?.show_logo_badge === 'boolean'
        ? partial.show_logo_badge
        : base.show_logo_badge,
    text_alignment: VALID_TEXT_ALIGNMENTS.has(partial?.text_alignment as BrandBannerTextAlignment)
      ? (partial!.text_alignment as BrandBannerTextAlignment)
      : base.text_alignment,
    text_placement: VALID_TEXT_PLACEMENTS.has(partial?.text_placement as BrandBannerTextPlacement)
      ? (partial!.text_placement as BrandBannerTextPlacement)
      : base.text_placement,
    custom_headline:
      typeof partial?.custom_headline === 'string'
        ? sanitizeBannerCopyInput(partial.custom_headline, 140)
        : base.custom_headline,
    custom_supporting_text:
      typeof partial?.custom_supporting_text === 'string'
        ? sanitizeBannerCopyInput(partial.custom_supporting_text, 220)
        : base.custom_supporting_text,
    show_golden_thread:
      typeof partial?.show_golden_thread === 'boolean'
        ? partial.show_golden_thread
        : base.show_golden_thread,
    updated_by: partial?.updated_by ?? null,
    updated_at: partial?.updated_at,
  };
}

export function buildDefaultBrandLogoConfig(logoId: BrandLogoId = 'primary'): BrandLogoConfig {
  const validId = isValidBrandLogoId(logoId) ? logoId : 'primary';
  return {
    active_logo_id: validId,
    logo_size: 'md',
    alignment: 'left',
    display_mode: 'symbol-wordmark',
    tone_mode: 'auto',
    header_size: 'balanced',
    compact_mobile: true,
  };
}

export function mergeBrandLogoConfig(
  partial?: Partial<BrandLogoConfig> | null
): BrandLogoConfig {
  const logoId = isValidBrandLogoId(partial?.active_logo_id)
    ? partial!.active_logo_id
    : 'primary';
  const base = buildDefaultBrandLogoConfig(logoId);

  return {
    id: partial?.id,
    active_logo_id: logoId,
    logo_size: VALID_LOGO_SIZES.has(partial?.logo_size as BrandLogoSize)
      ? (partial!.logo_size as BrandLogoSize)
      : base.logo_size,
    alignment: VALID_LOGO_ALIGNMENTS.has(partial?.alignment as BrandLogoAlignment)
      ? (partial!.alignment as BrandLogoAlignment)
      : base.alignment,
    display_mode: VALID_LOGO_DISPLAY_MODES.has(partial?.display_mode as BrandLogoDisplayMode)
      ? (partial!.display_mode as BrandLogoDisplayMode)
      : base.display_mode,
    tone_mode: VALID_LOGO_TONES.has(partial?.tone_mode as BrandLogoToneMode)
      ? (partial!.tone_mode as BrandLogoToneMode)
      : base.tone_mode,
    header_size: VALID_HEADER_SIZES.has(partial?.header_size as BrandLogoHeaderSize)
      ? (partial!.header_size as BrandLogoHeaderSize)
      : base.header_size,
    compact_mobile:
      typeof partial?.compact_mobile === 'boolean'
        ? partial.compact_mobile
        : base.compact_mobile,
    updated_by: partial?.updated_by ?? null,
    updated_at: partial?.updated_at,
  };
}

export function getBrandBannerFocalObjectPosition(focal: BrandBannerFocalPoint): string {
  switch (focal) {
    case 'top':
      return '50% 20%';
    case 'bottom':
      return '50% 80%';
    case 'left':
      return '22% 50%';
    case 'right':
      return '78% 50%';
    case 'center':
    default:
      return '50% 50%';
  }
}
