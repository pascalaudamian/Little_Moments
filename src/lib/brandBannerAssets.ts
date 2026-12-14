import storynoraFamilyHeroImg from '../assets/images/storynora_family_hero_1796720872756.webp';
import bannerStorybookDesktopImg from '../assets/images/banner_storybook_desktop_1797236255935.jpg';
import bannerStorybookMobileImg from '../assets/images/banner_storybook_mobile_1797236256573.jpg';
import bannerConnectedDesktopImg from '../assets/images/banner_connected_desktop_1797236256761.jpg';
import bannerConnectedMobileImg from '../assets/images/banner_connected_mobile_1797236258465.jpg';
import christmasKeepsakeImg from '../assets/images/hero_christmas_keepsake_1796115383770.webp';
import memoryWallAlbumImg from '../assets/images/exp_memory_wall_1796465956584.webp';
import babyMilestoneImg from '../assets/images/exp_baby_first_year_1796465957332.webp';
import weddingKeepsakeImg from '../assets/images/exp_wedding_pregnancy_1796465958530.webp';
import type { BrandBannerId } from '../types/calendar';
import { BRAND_BANNER_PRESETS } from './brandIdentity';

export type BrandBannerViewport = 'desktop' | 'tablet' | 'mobile';

export interface ResolvedBannerVisuals {
  mainImage: string | null;
  mainAlt: string;
  collageThumbnails: Array<{ src: string; alt: string }>;
}

const ARTWORK_MAP: Record<
  string,
  { desktop: string; tablet: string; mobile: string; alt: string }
> = {
  'family-sofa': {
    desktop: storynoraFamilyHeroImg,
    tablet: storynoraFamilyHeroImg,
    mobile: storynoraFamilyHeroImg,
    alt: 'Warm multi-generational family laughing together on a sunlit linen sofa',
  },
  'storybook-open': {
    desktop: bannerStorybookDesktopImg,
    tablet: bannerStorybookDesktopImg,
    mobile: bannerStorybookMobileImg,
    alt: 'Open linen-bound heirloom family storybook bathed in warm sunlit shadows',
  },
  'connected-flatlay': {
    desktop: bannerConnectedDesktopImg,
    tablet: bannerConnectedDesktopImg,
    mobile: bannerConnectedMobileImg,
    alt: 'Heirloom printed family photographs united by a continuous champagne-gold memory thread',
  },
  'christmas-keepsake': {
    desktop: christmasKeepsakeImg,
    tablet: christmasKeepsakeImg,
    mobile: christmasKeepsakeImg,
    alt: 'Warm heirloom holiday keepsake resting on natural winter wool',
  },
  'memory-wall-album': {
    desktop: memoryWallAlbumImg,
    tablet: memoryWallAlbumImg,
    mobile: memoryWallAlbumImg,
    alt: 'Curated family photographs arranged inside a warm keepsake album',
  },
};

export function resolveBannerArtworkForViewport(
  bannerId: BrandBannerId,
  artworkKey: string,
  viewport: BrandBannerViewport
): { src: string | null; alt: string } {
  const preset = BRAND_BANNER_PRESETS[bannerId];
  const effectiveKey =
    !artworkKey || artworkKey === 'preset'
      ? viewport === 'desktop'
        ? preset.recommendedDesktopArtwork
        : viewport === 'tablet'
        ? preset.recommendedTabletArtwork
        : preset.recommendedMobileArtwork
      : artworkKey;

  if (effectiveKey === 'minimal-ivory') {
    return {
      src: null,
      alt: preset.name,
    };
  }

  if (effectiveKey.startsWith('/assets/') || effectiveKey.startsWith('/src/assets/')) {
    return {
      src: effectiveKey,
      alt: preset.name,
    };
  }

  const mapped = ARTWORK_MAP[effectiveKey] || ARTWORK_MAP[preset.recommendedDesktopArtwork];
  return {
    src: mapped[viewport],
    alt: mapped.alt,
  };
}

export function getBannerCollageAccents(bannerId: BrandBannerId): Array<{ src: string; alt: string }> {
  if (bannerId === 'living-storybook') {
    return [
      { src: memoryWallAlbumImg, alt: 'Memory Wall keepsake chapter' },
      { src: babyMilestoneImg, alt: "Baby's First Year keepsake portrait" },
    ];
  }
  if (bannerId === 'connected-memories') {
    return [
      { src: storynoraFamilyHeroImg, alt: 'Family keepsake portrait' },
      { src: weddingKeepsakeImg, alt: 'Celebration & wedding chapter' },
    ];
  }
  return [
    { src: babyMilestoneImg, alt: 'Baby milestone moment' },
    { src: weddingKeepsakeImg, alt: 'Wedding keepsake moment' },
  ];
}
