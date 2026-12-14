import type { CSSProperties } from 'react';
import type {
  BackgroundEffectsSettings,
  BackgroundOverlaySettings,
  BackgroundPatternId,
  BackgroundPositionSettings,
  ButtonStyleChoice,
  CalendarThemeConfig,
  CustomDesignSettings,
  FontChoice,
  GradientSettings,
  PhotoFrameStyle,
  ThemeCategory,
  ThemeId,
  TileSettings,
  TypographySettings,
} from '../types/calendar';
import type { ThemeMotionMood } from './motion';

export type ThemeOccasionGroup =
  | 'baby'
  | 'wedding'
  | 'family'
  | 'celebration'
  | 'travel'
  | 'seasonal';

export type ThemeBackdropMotif =
  | 'clouds-stars'
  | 'floral-silk'
  | 'archival-paper'
  | 'celebration-float'
  | 'coastal-horizon'
  | 'botanical-petals'
  | 'autumn-canopy'
  | 'winter-aurora'
  | 'minimal-hairline';

export type ThemeCardTreatment =
  | 'nursery-pillow'
  | 'editorial-mat'
  | 'polaroid-tactile'
  | 'archival-heirloom'
  | 'celebration-pop'
  | 'minimal-gallery';

export interface ThemeExperienceProfile {
  mood: ThemeMotionMood;
  occasionGroup: ThemeOccasionGroup;
  backdropMotif: ThemeBackdropMotif;
  cardTreatment: ThemeCardTreatment;
  heroBadgeLabel: string;
  celebrationPop: boolean;
  parallaxFactor: number;
}

export interface ThemePresetDefinition {
  id: ThemeId;
  name: string;
  category: ThemeCategory;
  tagline: string;
  description: string;
  searchKeywords: string[];
  swatches: [string, string, string];
  isDark: boolean;
  defaults: {
    background_type: CalendarThemeConfig['background_type'];
    background_preset_id: string | null;
    background_color: string;
    gradient_settings: GradientSettings;
    background_position: BackgroundPositionSettings;
    background_overlay: BackgroundOverlaySettings;
    background_effects: BackgroundEffectsSettings;
    typography_settings: TypographySettings;
    tile_settings: TileSettings;
    custom_design_settings: CustomDesignSettings;
  };
}

export interface BackgroundPresetOption {
  id: string;
  name: string;
  description: string;
  backgroundCss: string;
  pattern: BackgroundPatternId;
  patternOpacity: number;
  isDark: boolean;
}

export const THEME_CATEGORIES: ThemeCategory[] = [
  'Baby',
  'Birthday',
  'Wedding & Love',
  'Family',
  'Travel',
  'Seasonal',
  'Other Celebrations',
];

export const DEFAULT_NEUTRAL_THEME_ID: ThemeId = 'family-memories';
const LEGACY_COMPAT_THEME_ID: ThemeId = 'elegant-christmas';

export const FONT_FAMILY_MAP: Record<FontChoice, string> = {
  cormorant: '"Cormorant Garamond", Georgia, serif',
  playfair: '"Playfair Display", Georgia, serif',
  fraunces: '"Fraunces", Georgia, serif',
  outfit: '"Outfit", "Plus Jakarta Sans", sans-serif',
  'dm-sans': '"DM Sans", "Plus Jakarta Sans", sans-serif',
  'plus-jakarta': '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  lora: '"Lora", Georgia, serif',
};

export const FONT_LABELS: Record<FontChoice, string> = {
  cormorant: 'Cormorant Garamond (Luxury Serif)',
  playfair: 'Playfair Display (Classic Editorial)',
  fraunces: 'Fraunces (Soft Warm Serif)',
  outfit: 'Outfit (Clean Geometric)',
  'dm-sans': 'DM Sans (Modern Neutral)',
  'plus-jakarta': 'Plus Jakarta Sans (Crisp Sans)',
  lora: 'Lora (Storybook Serif)',
};

export const BACKGROUND_PRESETS: BackgroundPresetOption[] = [
  {
    id: 'warm-scrapbook-paper',
    name: 'Warm Scrapbook Paper',
    description: 'Tactile cream cotton paper tailored for everyday family albums',
    backgroundCss: 'linear-gradient(150deg, #F9F5ED 0%, #EFE7D9 100%)',
    pattern: 'linen',
    patternOpacity: 11,
    isDark: false,
  },
  {
    id: 'blush-champagne-silk',
    name: 'Blush & Champagne Silk',
    description: 'Delicate ivory rose glow crafted for weddings and engagements',
    backgroundCss: 'linear-gradient(145deg, #FCF9F5 0%, #F7ECE9 55%, #F2E2DB 100%)',
    pattern: 'hearts',
    patternOpacity: 8,
    isDark: false,
  },
  {
    id: 'coastal-sunlit-sand',
    name: 'Coastal Sunlit Sand',
    description: 'Breezy ocean mist fading gently into sunlit warm sand',
    backgroundCss: 'linear-gradient(155deg, #EEF8FB 0%, #F7FAF8 52%, #FDF3E2 100%)',
    pattern: 'waves',
    patternOpacity: 10,
    isDark: false,
  },
  {
    id: 'spring-sage-meadow',
    name: 'Spring Sage & Blossom',
    description: 'Fresh sage greens and petal blush for garden celebrations',
    backgroundCss: 'linear-gradient(145deg, #F4FAF5 0%, #F9F5F6 55%, #FCEFF2 100%)',
    pattern: 'petals',
    patternOpacity: 11,
    isDark: false,
  },
  {
    id: 'sepia-heirloom-album',
    name: 'Sepia Heirloom Album',
    description: 'Archival parchment tones inspired by classic leather photo books',
    backgroundCss: 'linear-gradient(160deg, #F5EEDC 0%, #EADEC4 55%, #DFCFAF 100%)',
    pattern: 'vintage-frame',
    patternOpacity: 10,
    isDark: false,
  },
  {
    id: 'autumn-amber-grove',
    name: 'Autumn Amber Grove',
    description: 'Cozy maple cream and golden harvest warmth',
    backgroundCss: 'linear-gradient(145deg, #FCF6EE 0%, #F6E9D7 55%, #EEDAC1 100%)',
    pattern: 'leaves',
    patternOpacity: 10,
    isDark: false,
  },
  {
    id: 'champagne-parchment',
    name: 'Champagne Parchment',
    description: 'Soft ivory warmth with delicate golden shimmer',
    backgroundCss: 'linear-gradient(145deg, #FAF8F3 0%, #F4ECE1 55%, #EBE0D0 100%)',
    pattern: 'stars',
    patternOpacity: 8,
    isDark: false,
  },
  {
    id: 'nordic-pine-linen',
    name: 'Nordic Pine & Linen',
    description: 'Natural oat cream with woven Scandinavian texture',
    backgroundCss: 'linear-gradient(155deg, #F6F2EA 0%, #EAE3D5 100%)',
    pattern: 'linen',
    patternOpacity: 14,
    isDark: false,
  },
  {
    id: 'pastel-cloud-nursery',
    name: 'Pastel Nursery Clouds',
    description: 'Blush rose fading softly into baby sky blue',
    backgroundCss: 'linear-gradient(135deg, #FDF5F8 0%, #F8F6FC 50%, #EEF5FB 100%)',
    pattern: 'clouds',
    patternOpacity: 14,
    isDark: false,
  },
  {
    id: 'frosted-glacier',
    name: 'Frosted Glacier Mist',
    description: 'Crisp winter ice gradients with crystal sparkle',
    backgroundCss: 'linear-gradient(160deg, #F4F9FD 0%, #E5F0FA 55%, #D7E7F5 100%)',
    pattern: 'frost',
    patternOpacity: 12,
    isDark: false,
  },
  {
    id: 'midnight-evergreen',
    name: 'Midnight Evergreen Sky',
    description: 'Deep pine forest night illuminated by warm brass stars',
    backgroundCss: 'radial-gradient(circle at 20% 20%, #1C3A30 0%, #0F231C 55%, #091612 100%)',
    pattern: 'stars',
    patternOpacity: 14,
    isDark: true,
  },
  {
    id: 'peppermint-cream',
    name: 'Peppermint Sugar Cream',
    description: 'Warm gingerbread cream with playful candy accents',
    backgroundCss: 'linear-gradient(145deg, #FFF9F6 0%, #FDEEEB 55%, #F5FBF8 100%)',
    pattern: 'dots',
    patternOpacity: 12,
    isDark: false,
  },
];

const DEFAULT_BG_POSITION: BackgroundPositionSettings = {
  size: 'cover',
  alignment: 'center center',
  repeat: 'no-repeat',
  blur: 0,
  brightness: 100,
  contrast: 100,
};

export const THEME_PRESETS: ThemePresetDefinition[] = [
  // ---------------------------------------------------------------------------
  // 20 NEW UNIVERSAL & OCCASION-FOCUSED THEMES (DEFAULT GALLERY ORDER)
  // ---------------------------------------------------------------------------
  {
    id: 'little-dreamer',
    name: 'Little Dreamer',
    category: 'Baby',
    tagline: 'Pastel clouds, stars & teddy bear warmth',
    description:
      'Dreamy newborn keepsake styling with pillowy clouds, twinkling stars, soft lavender mist, and cozy nursery tones.',
    searchKeywords: ['baby', 'newborn', 'clouds', 'stars', 'teddy bear', 'nursery', 'pastel'],
    swatches: ['#F6F2FA', '#8A79B8', '#E9C98E'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'pastel-cloud-nursery',
      background_color: '#F6F2FA',
      gradient_settings: { angle: 145, colors: ['#F9F4FB', '#F2EFFA', '#EAF2FA'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: true,
        bokeh: false,
        particles: true,
        intensity: 'subtle',
        pattern: 'clouds',
        patternOpacity: 13,
      },
      typography_settings: {
        titleFont: 'fraunces',
        bodyFont: 'plus-jakarta',
        numberFont: 'fraunces',
        titleSize: 'lg',
        titleColor: '#3E334C',
        subtitleColor: '#6D617D',
        accentColor: '#8A79B8',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#EDE7F6',
        borderColor: '#DDD3EC',
        borderWidth: 1,
        radius: 'xl',
        shadow: 'soft',
        numberColor: '#564770',
        lockedNumberColor: '#85779B',
        photoFrameStyle: 'rounded-mat',
        buttonStyle: 'pill',
      },
      custom_design_settings: {
        decorativeAccents: 'celestial',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'first-birthday',
    name: 'First Birthday',
    category: 'Birthday',
    tagline: 'Pastel balloons, birthday cake & gentle confetti',
    description:
      'Celebratory buttercream ivory with pastel coral balloons, playful confetti touches, and Polaroid milestone cards.',
    searchKeywords: ['birthday', 'one', 'cake', 'balloons', 'confetti', 'baby', 'party'],
    swatches: ['#FFF9F2', '#DF6F7E', '#F0B67F'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'peppermint-cream',
      background_color: '#FFF9F2',
      gradient_settings: { angle: 140, colors: ['#FFF9F2', '#FDF0EC', '#F6F4FB'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFF9F2', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: false,
        particles: true,
        intensity: 'medium',
        pattern: 'confetti',
        patternOpacity: 13,
      },
      typography_settings: {
        titleFont: 'fraunces',
        bodyFont: 'dm-sans',
        numberFont: 'fraunces',
        titleSize: 'lg',
        titleColor: '#44322B',
        subtitleColor: '#765F56',
        accentColor: '#D65F71',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#FBEAE6',
        borderColor: '#F0D0C8',
        borderWidth: 1,
        radius: 'xl',
        shadow: 'soft',
        numberColor: '#C44D61',
        lockedNumberColor: '#987A73',
        photoFrameStyle: 'polaroid',
        buttonStyle: 'pill',
      },
      custom_design_settings: {
        decorativeAccents: 'confetti',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'forever-together',
    name: 'Forever Together',
    category: 'Wedding & Love',
    tagline: 'Romantic ivory, blush rose & champagne gold',
    description:
      'Timeless wedding keepsake styling blending silk ivory, soft blush petals, and refined gilded gold borders.',
    searchKeywords: ['wedding', 'bride', 'groom', 'ivory', 'blush', 'champagne', 'romantic'],
    swatches: ['#FCF9F5', '#C29A6A', '#D8A2A8'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'blush-champagne-silk',
      background_color: '#FCF9F5',
      gradient_settings: { angle: 145, colors: ['#FCF9F5', '#F9EFEF', '#F3E7DF'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FCF9F5', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: true,
        particles: false,
        intensity: 'subtle',
        pattern: 'hearts',
        patternOpacity: 8,
      },
      typography_settings: {
        titleFont: 'cormorant',
        bodyFont: 'plus-jakarta',
        numberFont: 'cormorant',
        titleSize: 'xl',
        titleColor: '#3A2E2B',
        subtitleColor: '#72615D',
        accentColor: '#B48B57',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F5EAE4',
        borderColor: '#E8D6CA',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'soft',
        numberColor: '#6D5239',
        lockedNumberColor: '#9B877A',
        photoFrameStyle: 'gilded',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'hearts',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'golden-love',
    name: 'Golden Love',
    category: 'Wedding & Love',
    tagline: 'Burgundy romance, candlelight & champagne gold',
    description:
      'Rich anniversary styling pairing deep velvety burgundy accents, champagne shimmer, and classic heirloom typography.',
    searchKeywords: ['anniversary', 'burgundy', 'champagne', 'romantic', 'couple', 'dinner'],
    swatches: ['#FAF4F0', '#7C1D33', '#C7A167'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'champagne-parchment',
      background_color: '#FAF4F0',
      gradient_settings: { angle: 150, colors: ['#FAF4F0', '#F5EAE3', '#EFE0D5'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FAF4F0', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: true,
        particles: true,
        intensity: 'subtle',
        pattern: 'dots',
        patternOpacity: 9,
      },
      typography_settings: {
        titleFont: 'playfair',
        bodyFont: 'lora',
        numberFont: 'playfair',
        titleSize: 'lg',
        titleColor: '#3B1D24',
        subtitleColor: '#6E4F55',
        accentColor: '#821D35',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F2E3DF',
        borderColor: '#DFC5BA',
        borderWidth: 1,
        radius: 'md',
        shadow: 'elevated',
        numberColor: '#821D35',
        lockedNumberColor: '#8C6E73',
        photoFrameStyle: 'gilded',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'heirloom',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'family-memories',
    name: 'Family Memories',
    category: 'Family',
    tagline: 'Polaroid frames, linen paper & everyday warmth',
    description:
      'Warm scrapbook aesthetic built for everyday family stories, Sunday gatherings, and collaborative keepsake walls.',
    searchKeywords: ['family', 'polaroid', 'scrapbook', 'home', 'everyday', 'memories', 'album'],
    swatches: ['#F8F3EB', '#B76A48', '#3E332A'],
    isDark: false,
    defaults: {
      background_type: 'theme',
      background_preset_id: 'warm-scrapbook-paper',
      background_color: '#F8F3EB',
      gradient_settings: { angle: 150, colors: ['#F9F5ED', '#EFE7D9'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#F8F3EB', opacity: 0 },
      background_effects: {
        enabled: false,
        snow: false,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'linen',
        patternOpacity: 11,
      },
      typography_settings: {
        titleFont: 'fraunces',
        bodyFont: 'dm-sans',
        numberFont: 'fraunces',
        titleSize: 'lg',
        titleColor: '#3E332A',
        subtitleColor: '#6E6155',
        accentColor: '#A95D3D',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#ECE2D3',
        borderColor: '#DDD0BD',
        borderWidth: 1,
        radius: 'md',
        shadow: 'soft',
        numberColor: '#4F3D2F',
        lockedNumberColor: '#87786A',
        photoFrameStyle: 'polaroid',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'classic',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'summer-adventures',
    name: 'Summer Adventures',
    category: 'Travel',
    tagline: 'Coastal sky blue, sunlit sand & beach breeze',
    description:
      'Sun-drenched coastal palette combining bright sea turquoise, warm sand tones, and airy wave motifs.',
    searchKeywords: ['summer', 'vacation', 'beach', 'sea', 'coastal', 'holiday', 'sunshine'],
    swatches: ['#F2FAFC', '#237A91', '#E2B46D'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'coastal-sunlit-sand',
      background_color: '#F2FAFC',
      gradient_settings: { angle: 155, colors: ['#ECF7FA', '#F7FAF8', '#FCF2E0'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: false,
        particles: true,
        intensity: 'subtle',
        pattern: 'waves',
        patternOpacity: 11,
      },
      typography_settings: {
        titleFont: 'outfit',
        bodyFont: 'plus-jakarta',
        numberFont: 'outfit',
        titleSize: 'lg',
        titleColor: '#1B3E4B',
        subtitleColor: '#4D6F7C',
        accentColor: '#237A91',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#E3F0F4',
        borderColor: '#C5E0E8',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'soft',
        numberColor: '#1E6A7F',
        lockedNumberColor: '#698A95',
        photoFrameStyle: 'rounded-mat',
        buttonStyle: 'pill',
      },
      custom_design_settings: {
        decorativeAccents: 'coastal',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'blooming-moments',
    name: 'Blooming Moments',
    category: 'Seasonal',
    tagline: 'Spring blossoms, sage botanical green & soft blush',
    description:
      'Fresh springtime palette layered with garden sage greens, delicate floral petals, and storybook serif headings.',
    searchKeywords: ['spring', 'flowers', 'floral', 'sage green', 'garden', 'pastel', 'blossom'],
    swatches: ['#F5FAF5', '#5C856B', '#D991A2'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'spring-sage-meadow',
      background_color: '#F5FAF5',
      gradient_settings: { angle: 145, colors: ['#F4FAF5', '#F9F5F6', '#FBEFF2'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: false,
        particles: true,
        intensity: 'subtle',
        pattern: 'petals',
        patternOpacity: 12,
      },
      typography_settings: {
        titleFont: 'lora',
        bodyFont: 'plus-jakarta',
        numberFont: 'lora',
        titleSize: 'lg',
        titleColor: '#2C4234',
        subtitleColor: '#5B7062',
        accentColor: '#527E62',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#E9F2EB',
        borderColor: '#CFE1D3',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'soft',
        numberColor: '#436E52',
        lockedNumberColor: '#789180',
        photoFrameStyle: 'minimal-mat',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'floral',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'timeless-memories',
    name: 'Timeless Memories',
    category: 'Family',
    tagline: 'Vintage sepia parchment & classic heritage frames',
    description:
      'Archival keepsake styling inspired by heritage linen photo albums, warm sepia tones, and editorial serif prose.',
    searchKeywords: ['vintage', 'sepia', 'classic', 'heritage', 'retro', 'grandparents', 'album'],
    swatches: ['#F4ECD9', '#7D5A38', '#3C2D1E'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'sepia-heirloom-album',
      background_color: '#F4ECD9',
      gradient_settings: { angle: 160, colors: ['#F6EEDF', '#E9DCC2', '#DFCEAE'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#F4ECD9', opacity: 0 },
      background_effects: {
        enabled: false,
        snow: false,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'vintage-frame',
        patternOpacity: 10,
      },
      typography_settings: {
        titleFont: 'playfair',
        bodyFont: 'lora',
        numberFont: 'playfair',
        titleSize: 'lg',
        titleColor: '#3B2C1D',
        subtitleColor: '#695541',
        accentColor: '#7D5A38',
      },
      tile_settings: {
        cardBg: '#FCF8EE',
        lockedBg: '#E6D9C0',
        borderColor: '#CDBB9B',
        borderWidth: 1,
        radius: 'sm',
        shadow: 'elevated',
        numberColor: '#5B4025',
        lockedNumberColor: '#8A765D',
        photoFrameStyle: 'gallery-border',
        buttonStyle: 'sharp',
      },
      custom_design_settings: {
        decorativeAccents: 'vintage',
        headerStyle: 'solid',
        isDark: false,
      },
    },
  },
  {
    id: 'minimal-elegance',
    name: 'Minimal Elegance',
    category: 'Family',
    tagline: 'Pure ivory, soft stone & fine editorial lines',
    description:
      'Quietly sophisticated neutral ivory palette with generous museum margins, delicate hairlines, and crisp typography.',
    searchKeywords: ['minimal', 'neutral', 'ivory', 'clean', 'editorial', 'universal', 'modern'],
    swatches: ['#FAF9F6', '#2B2622', '#8C7762'],
    isDark: false,
    defaults: {
      background_type: 'solid',
      background_preset_id: null,
      background_color: '#FAF9F6',
      gradient_settings: { angle: 180, colors: ['#FAF9F6', '#F2EFEA'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: false,
        snow: false,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'none',
        patternOpacity: 6,
      },
      typography_settings: {
        titleFont: 'cormorant',
        bodyFont: 'dm-sans',
        numberFont: 'cormorant',
        titleSize: 'xl',
        titleColor: '#262320',
        subtitleColor: '#645E58',
        accentColor: '#7B6754',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F1EEE8',
        borderColor: '#E3DDD4',
        borderWidth: 1,
        radius: 'sm',
        shadow: 'none',
        numberColor: '#262320',
        lockedNumberColor: '#7C756E',
        photoFrameStyle: 'minimal-mat',
        buttonStyle: 'outline',
      },
      custom_design_settings: {
        decorativeAccents: 'minimal',
        headerStyle: 'minimal',
        isDark: false,
      },
    },
  },
  {
    id: 'celebration-time',
    name: 'Celebration Time',
    category: 'Birthday',
    tagline: 'Festive balloons, joyful color & party confetti',
    description:
      'Energetic celebration design with warm ivory backdrops, joyful coral-tangerine accents, and playful confetti shimmer.',
    searchKeywords: ['party', 'birthday', 'confetti', 'balloons', 'celebration', 'colorful'],
    swatches: ['#FFFDF6', '#DE564B', '#4B8EA8'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'peppermint-cream',
      background_color: '#FFFDF6',
      gradient_settings: { angle: 135, colors: ['#FFFDF6', '#FEF1EA', '#EFF6FB'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: true,
        particles: true,
        intensity: 'festive',
        pattern: 'confetti',
        patternOpacity: 15,
      },
      typography_settings: {
        titleFont: 'outfit',
        bodyFont: 'plus-jakarta',
        numberFont: 'outfit',
        titleSize: 'lg',
        titleColor: '#2E233F',
        subtitleColor: '#655A77',
        accentColor: '#D64D43',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F9ECE9',
        borderColor: '#EAD0CA',
        borderWidth: 1,
        radius: 'xl',
        shadow: 'soft',
        numberColor: '#C9443B',
        lockedNumberColor: '#8B7985',
        photoFrameStyle: 'rounded-mat',
        buttonStyle: 'pill',
      },
      custom_design_settings: {
        decorativeAccents: 'confetti',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'growing-up',
    name: 'Growing Up',
    category: 'Baby',
    tagline: 'First year milestones, crescent moon & starlight',
    description:
      'Gentle sky-ivory palette crafted for baby’s twelve monthly milestones, complete with crescent moon & starry details.',
    searchKeywords: ['baby', 'first year', 'milestones', 'monthly', 'moon', 'stars', 'growth'],
    swatches: ['#F3F6FB', '#44638D', '#C29547'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'frosted-glacier',
      background_color: '#F3F6FB',
      gradient_settings: { angle: 155, colors: ['#F6F8FC', '#EBF1F9', '#F4F1FA'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: true,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'stars',
        patternOpacity: 12,
      },
      typography_settings: {
        titleFont: 'fraunces',
        bodyFont: 'plus-jakarta',
        numberFont: 'fraunces',
        titleSize: 'lg',
        titleColor: '#283850',
        subtitleColor: '#5B6C82',
        accentColor: '#B58536',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#E6EEF8',
        borderColor: '#CEDBED',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'soft',
        numberColor: '#36527A',
        lockedNumberColor: '#7689A2',
        photoFrameStyle: 'polaroid',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'celestial',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'golden-seasons',
    name: 'Golden Seasons',
    category: 'Seasonal',
    tagline: 'Autumn foliage, amber spice & cozy gatherings',
    description:
      'Warm harvest cream accented with burnt amber, chestnut brown, and drifting autumn leaf contours.',
    searchKeywords: ['autumn', 'fall', 'leaves', 'amber', 'cozy', 'harvest', 'thanksgiving'],
    swatches: ['#FCF6EE', '#B0532C', '#432B1D'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'autumn-amber-grove',
      background_color: '#FCF6EE',
      gradient_settings: { angle: 145, colors: ['#FCF6EE', '#F6E8D6', '#EEDAC2'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FCF6EE', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: true,
        particles: false,
        intensity: 'subtle',
        pattern: 'leaves',
        patternOpacity: 11,
      },
      typography_settings: {
        titleFont: 'lora',
        bodyFont: 'dm-sans',
        numberFont: 'lora',
        titleSize: 'lg',
        titleColor: '#432B1D',
        subtitleColor: '#755846',
        accentColor: '#B0532C',
      },
      tile_settings: {
        cardBg: '#FFFDF9',
        lockedBg: '#F1E1CE',
        borderColor: '#E2C9AE',
        borderWidth: 1,
        radius: 'md',
        shadow: 'soft',
        numberColor: '#9C4521',
        lockedNumberColor: '#8B705D',
        photoFrameStyle: 'polaroid',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'autumn',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'pregnancy-journey',
    name: 'Pregnancy Journey',
    category: 'Baby',
    tagline: 'Tender rose-ivory, maternity keepsakes & countdown',
    description:
      'Intimate, calming rose-cream palette designed for ultrasound milestones, weekly bump notes, and letters to baby.',
    searchKeywords: ['pregnancy', 'maternity', 'ultrasound', 'bump', 'expecting', 'baby', 'countdown'],
    swatches: ['#FDF7F5', '#B06A6C', '#473633'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'blush-champagne-silk',
      background_color: '#FDF7F5',
      gradient_settings: { angle: 145, colors: ['#FDF7F5', '#F8ECE8', '#F2E2DC'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: true,
        particles: false,
        intensity: 'subtle',
        pattern: 'hearts',
        patternOpacity: 8,
      },
      typography_settings: {
        titleFont: 'cormorant',
        bodyFont: 'lora',
        numberFont: 'cormorant',
        titleSize: 'xl',
        titleColor: '#453330',
        subtitleColor: '#76615D',
        accentColor: '#A86265',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F4E6E2',
        borderColor: '#E5CFC9',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'soft',
        numberColor: '#8E4E52',
        lockedNumberColor: '#957C78',
        photoFrameStyle: 'frosted',
        buttonStyle: 'pill',
      },
      custom_design_settings: {
        decorativeAccents: 'hearts',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'our-engagement',
    name: 'Our Engagement',
    category: 'Wedding & Love',
    tagline: 'Pearl ivory, rose gold & botanical wedding blooms',
    description:
      'Luminous engagement styling celebrating the proposal story, portraits, and floral rose-gold elegance.',
    searchKeywords: ['engagement', 'proposal', 'ring', 'flowers', 'rose gold', 'romantic'],
    swatches: ['#FCFBF9', '#B3746E', '#352C30'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'blush-champagne-silk',
      background_color: '#FCFBF9',
      gradient_settings: { angle: 140, colors: ['#FCFBF9', '#F8EEEC', '#F4E6E4'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: true,
        particles: true,
        intensity: 'subtle',
        pattern: 'petals',
        patternOpacity: 9,
      },
      typography_settings: {
        titleFont: 'cormorant',
        bodyFont: 'plus-jakarta',
        numberFont: 'cormorant',
        titleSize: 'xl',
        titleColor: '#352C30',
        subtitleColor: '#6E6167',
        accentColor: '#A86862',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F5EAE8',
        borderColor: '#E6D4D0',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'glow',
        numberColor: '#8F5650',
        lockedNumberColor: '#94817E',
        photoFrameStyle: 'gilded',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'floral',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'our-love-story',
    name: 'Our Love Story',
    category: 'Wedding & Love',
    tagline: 'Couple milestones, dusk claret & timeless letters',
    description:
      'Storybook romance crafted for couple timelines, shared adventures, and love notes saved over the years.',
    searchKeywords: ['couple', 'love story', 'relationship', 'romance', 'date', 'memories'],
    swatches: ['#FAF5F7', '#94405A', '#3B212E'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'blush-champagne-silk',
      background_color: '#FAF5F7',
      gradient_settings: { angle: 150, colors: ['#FAF5F7', '#F4E9EE', '#ECE0E6'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FAF5F7', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: true,
        particles: false,
        intensity: 'subtle',
        pattern: 'hearts',
        patternOpacity: 10,
      },
      typography_settings: {
        titleFont: 'playfair',
        bodyFont: 'lora',
        numberFont: 'playfair',
        titleSize: 'lg',
        titleColor: '#3B212E',
        subtitleColor: '#6D525F',
        accentColor: '#94405A',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F2E5EA',
        borderColor: '#E1CCD4',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'soft',
        numberColor: '#893650',
        lockedNumberColor: '#917480',
        photoFrameStyle: 'polaroid',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'hearts',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'little-princess',
    name: 'Little Princess',
    category: 'Baby',
    tagline: 'Soft petal pink, delicate florals & heirloom lace',
    description:
      'Delicate floral keepsake design with soft blush pink hues, dreamy rounded frames, and gentle sparkle.',
    searchKeywords: ['baby', 'girl', 'princess', 'pink', 'floral', 'flowers', 'nursery'],
    swatches: ['#FFF6F9', '#C65D81', '#543242'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'spring-sage-meadow',
      background_color: '#FFF6F9',
      gradient_settings: { angle: 140, colors: ['#FFF7FA', '#FCEEF3', '#F8E5ED'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: false,
        particles: true,
        intensity: 'subtle',
        pattern: 'petals',
        patternOpacity: 11,
      },
      typography_settings: {
        titleFont: 'fraunces',
        bodyFont: 'plus-jakarta',
        numberFont: 'fraunces',
        titleSize: 'lg',
        titleColor: '#543242',
        subtitleColor: '#805D6D',
        accentColor: '#C2597D',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F9E7EE',
        borderColor: '#ECCFD9',
        borderWidth: 1,
        radius: 'xl',
        shadow: 'glow',
        numberColor: '#B54A6F',
        lockedNumberColor: '#967281',
        photoFrameStyle: 'rounded-mat',
        buttonStyle: 'pill',
      },
      custom_design_settings: {
        decorativeAccents: 'floral',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'little-explorer',
    name: 'Little Explorer',
    category: 'Baby',
    tagline: 'Gender-neutral sage woodland & gentle adventure',
    description:
      'Earthy botanical sage and warm oat tones celebrating curious little steps, nature walks, and gender-neutral nursery charm.',
    searchKeywords: ['baby', 'gender neutral', 'nature', 'woodland', 'sage', 'adventure', 'explorer'],
    swatches: ['#F6F8F3', '#527358', '#B77F47'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'nordic-pine-linen',
      background_color: '#F6F8F3',
      gradient_settings: { angle: 155, colors: ['#F7F9F4', '#EEF3E7', '#E6ECDC'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: false,
        particles: true,
        intensity: 'subtle',
        pattern: 'leaves',
        patternOpacity: 11,
      },
      typography_settings: {
        titleFont: 'fraunces',
        bodyFont: 'dm-sans',
        numberFont: 'fraunces',
        titleSize: 'lg',
        titleColor: '#2B3D2F',
        subtitleColor: '#596C5D',
        accentColor: '#527358',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#E7EEE1',
        borderColor: '#CDD9C5',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'soft',
        numberColor: '#3F6046',
        lockedNumberColor: '#738576',
        photoFrameStyle: 'minimal-mat',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'botanical',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'graduation-day',
    name: 'Graduation Day',
    category: 'Other Celebrations',
    tagline: 'Academic navy, laurel gold & milestone pride',
    description:
      'Dignified celebratory palette uniting classic oxford navy, warm laurel gold accents, and crisp gallery framing.',
    searchKeywords: ['graduation', 'school', 'university', 'achievement', 'milestone', 'academic'],
    swatches: ['#F6F7FA', '#1E3154', '#B58833'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'champagne-parchment',
      background_color: '#F6F7FA',
      gradient_settings: { angle: 155, colors: ['#F8F9FC', '#EEF1F7', '#E5EAF2'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: true,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'stars',
        patternOpacity: 8,
      },
      typography_settings: {
        titleFont: 'playfair',
        bodyFont: 'plus-jakarta',
        numberFont: 'playfair',
        titleSize: 'lg',
        titleColor: '#1C2A44',
        subtitleColor: '#52607A',
        accentColor: '#A97C28',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#E7ECF4',
        borderColor: '#CED7E6',
        borderWidth: 1,
        radius: 'sm',
        shadow: 'elevated',
        numberColor: '#1E3154',
        lockedNumberColor: '#6C7A93',
        photoFrameStyle: 'gallery-border',
        buttonStyle: 'sharp',
      },
      custom_design_settings: {
        decorativeAccents: 'academic',
        headerStyle: 'solid',
        isDark: false,
      },
    },
  },
  {
    id: 'pet-memories',
    name: 'Pet Memories',
    category: 'Other Celebrations',
    tagline: 'Warm honey-oat, playful paws & joyful snapshots',
    description:
      'Heartwarming pet keepsake theme featuring cozy honey cream, amber collar accents, playful paw textures, and Polaroid cards.',
    searchKeywords: ['pet', 'dog', 'cat', 'puppy', 'kitten', 'animal', 'paws'],
    swatches: ['#FFF9F2', '#BF7234', '#423124'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'warm-scrapbook-paper',
      background_color: '#FFF9F2',
      gradient_settings: { angle: 145, colors: ['#FFF9F2', '#F8ECDD', '#F2DFC8'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFF9F2', opacity: 0 },
      background_effects: {
        enabled: false,
        snow: false,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'paws',
        patternOpacity: 11,
      },
      typography_settings: {
        titleFont: 'outfit',
        bodyFont: 'dm-sans',
        numberFont: 'outfit',
        titleSize: 'lg',
        titleColor: '#423124',
        subtitleColor: '#735F4F',
        accentColor: '#BF7234',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F4E5D4',
        borderColor: '#E4CEB4',
        borderWidth: 1,
        radius: 'xl',
        shadow: 'soft',
        numberColor: '#9E5822',
        lockedNumberColor: '#8C7460',
        photoFrameStyle: 'polaroid',
        buttonStyle: 'pill',
      },
      custom_design_settings: {
        decorativeAccents: 'pets',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'travel-diary',
    name: 'Travel Diary',
    category: 'Travel',
    tagline: 'Atlas cream, passport terracotta & postcard stamps',
    description:
      'Editorial travelogue styling with vintage map parchment, deep compass navy, terracotta route stamps, and Polaroid postcards.',
    searchKeywords: ['travel', 'trip', 'vacation', 'passport', 'stamps', 'map', 'diary', 'adventure'],
    swatches: ['#F8F4EC', '#B65B3E', '#243847'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'warm-scrapbook-paper',
      background_color: '#F8F4EC',
      gradient_settings: { angle: 155, colors: ['#F9F5EE', '#EFE7D8', '#E6DCC9'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#F8F4EC', opacity: 0 },
      background_effects: {
        enabled: false,
        snow: false,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'stamps',
        patternOpacity: 12,
      },
      typography_settings: {
        titleFont: 'lora',
        bodyFont: 'dm-sans',
        numberFont: 'lora',
        titleSize: 'lg',
        titleColor: '#243847',
        subtitleColor: '#5B6A75',
        accentColor: '#B65B3E',
      },
      tile_settings: {
        cardBg: '#FFFEFA',
        lockedBg: '#EAE1D0',
        borderColor: '#D6CAB5',
        borderWidth: 1,
        radius: 'md',
        shadow: 'soft',
        numberColor: '#9C462C',
        lockedNumberColor: '#7C7467',
        photoFrameStyle: 'polaroid',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'travel',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },

  // ---------------------------------------------------------------------------
  // EXISTING PRESERVED THEMES (NON-SEASONAL FIRST, THEN SEASONAL CHRISTMAS)
  // ---------------------------------------------------------------------------
  {
    id: 'minimal-modern',
    name: 'Minimal Modern',
    category: 'Family',
    tagline: 'Crisp gallery white & architectural lines',
    description: 'Clean white canvas, refined hairline borders, bold geometric sans typography, and distraction-free focus.',
    searchKeywords: ['minimal', 'modern', 'white', 'gallery', 'clean', 'architectural'],
    swatches: ['#FAFAFA', '#18181B', '#E4E4E7'],
    isDark: false,
    defaults: {
      background_type: 'solid',
      background_preset_id: null,
      background_color: '#FAFAFA',
      gradient_settings: { angle: 180, colors: ['#FFFFFF', '#F4F4F5'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: false,
        snow: false,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'grid',
        patternOpacity: 8,
      },
      typography_settings: {
        titleFont: 'outfit',
        bodyFont: 'dm-sans',
        numberFont: 'outfit',
        titleSize: 'lg',
        titleColor: '#18181B',
        subtitleColor: '#52525B',
        accentColor: '#18181B',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F1F1F4',
        borderColor: '#E4E4E7',
        borderWidth: 1,
        radius: 'sm',
        shadow: 'none',
        numberColor: '#18181B',
        lockedNumberColor: '#71717A',
        photoFrameStyle: 'gallery-border',
        buttonStyle: 'sharp',
      },
      custom_design_settings: {
        decorativeAccents: 'minimal',
        headerStyle: 'solid',
        isDark: false,
      },
    },
  },
  {
    id: 'baby-wonderland',
    name: 'Baby Wonderland',
    category: 'Baby',
    tagline: 'Pastel blush, sky blue & starry clouds',
    description: 'Dreamy nursery palette with cloud wisps, twinkling stars, rounded keepsake cards, and soft rose-blue hues.',
    searchKeywords: ['baby', 'nursery', 'pastel', 'blush', 'clouds', 'stars'],
    swatches: ['#FDF5F8', '#D98CA3', '#7EA8C9'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'pastel-cloud-nursery',
      background_color: '#FBF7FA',
      gradient_settings: { angle: 135, colors: ['#FDF5F8', '#F8F6FC', '#EDF5FC'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: true,
        bokeh: false,
        particles: true,
        intensity: 'subtle',
        pattern: 'clouds',
        patternOpacity: 14,
      },
      typography_settings: {
        titleFont: 'fraunces',
        bodyFont: 'plus-jakarta',
        numberFont: 'fraunces',
        titleSize: 'lg',
        titleColor: '#483D4A',
        subtitleColor: '#746777',
        accentColor: '#C97B95',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#F1EAF3',
        borderColor: '#E4D7E8',
        borderWidth: 1,
        radius: 'xl',
        shadow: 'glow',
        numberColor: '#5B495F',
        lockedNumberColor: '#8B7B90',
        photoFrameStyle: 'rounded-mat',
        buttonStyle: 'pill',
      },
      custom_design_settings: {
        decorativeAccents: 'celestial',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'elegant-christmas',
    name: 'Elegant Christmas',
    category: 'Seasonal',
    tagline: 'Ivory, champagne & heirloom gold',
    description: 'Warm ivory paper, champagne gold borders, editorial serif typography, and gentle falling snowflakes.',
    searchKeywords: ['christmas', 'winter', 'holiday', 'ivory', 'champagne', 'gold'],
    swatches: ['#FAF8F3', '#C4A477', '#51483F'],
    isDark: false,
    defaults: {
      background_type: 'theme',
      background_preset_id: 'champagne-parchment',
      background_color: '#FAF8F3',
      gradient_settings: { angle: 145, colors: ['#FAF8F3', '#F5EFE5', '#ECE2D3'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FAF8F3', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: true,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'none',
        patternOpacity: 10,
      },
      typography_settings: {
        titleFont: 'cormorant',
        bodyFont: 'plus-jakarta',
        numberFont: 'cormorant',
        titleSize: 'lg',
        titleColor: '#51483F',
        subtitleColor: '#7B7065',
        accentColor: '#C4A477',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#EFE7DB',
        borderColor: '#E8DED0',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'soft',
        numberColor: '#51483F',
        lockedNumberColor: '#8B7F73',
        photoFrameStyle: 'polaroid',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'classic',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'scandinavian-cozy',
    name: 'Scandinavian Cozy',
    category: 'Seasonal',
    tagline: 'Oat cream, forest pine & natural wood',
    description: 'Calm Nordic beige tones, subtle linen texture, deep pine accents, and tactile wooden warmth.',
    searchKeywords: ['nordic', 'scandinavian', 'christmas', 'winter', 'pine', 'cozy', 'linen'],
    swatches: ['#F4EFE6', '#2F5D46', '#B5633F'],
    isDark: false,
    defaults: {
      background_type: 'theme',
      background_preset_id: 'nordic-pine-linen',
      background_color: '#F4EFE6',
      gradient_settings: { angle: 160, colors: ['#F6F2EA', '#EBE3D5'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#F4EFE6', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: true,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'linen',
        patternOpacity: 14,
      },
      typography_settings: {
        titleFont: 'fraunces',
        bodyFont: 'dm-sans',
        numberFont: 'fraunces',
        titleSize: 'lg',
        titleColor: '#312B25',
        subtitleColor: '#635A50',
        accentColor: '#2F5D46',
      },
      tile_settings: {
        cardBg: '#FFFDF9',
        lockedBg: '#E8DFD1',
        borderColor: '#D6CCB9',
        borderWidth: 1,
        radius: 'md',
        shadow: 'soft',
        numberColor: '#2F5D46',
        lockedNumberColor: '#7A7064',
        photoFrameStyle: 'minimal-mat',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'botanical',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'classic-christmas',
    name: 'Classic Christmas',
    category: 'Seasonal',
    tagline: 'Holly crimson, evergreen & antique gold',
    description: 'Heritage holiday warmth pairing rich holly red, spruce green, parchment cream, and gilded accents.',
    searchKeywords: ['christmas', 'holly', 'crimson', 'plaid', 'traditional', 'holiday'],
    swatches: ['#FBF6EE', '#9E2A2B', '#1F4E3D'],
    isDark: false,
    defaults: {
      background_type: 'theme',
      background_preset_id: 'champagne-parchment',
      background_color: '#FBF6EE',
      gradient_settings: { angle: 150, colors: ['#FBF6EE', '#F3E8D8'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FBF6EE', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: true,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'medium',
        pattern: 'plaid',
        patternOpacity: 9,
      },
      typography_settings: {
        titleFont: 'playfair',
        bodyFont: 'lora',
        numberFont: 'playfair',
        titleSize: 'lg',
        titleColor: '#33241D',
        subtitleColor: '#675245',
        accentColor: '#9E2A2B',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#EFE3D3',
        borderColor: '#DEC9AD',
        borderWidth: 1,
        radius: 'md',
        shadow: 'elevated',
        numberColor: '#9E2A2B',
        lockedNumberColor: '#7E6B5D',
        photoFrameStyle: 'gilded',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'heirloom',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'winter-magic',
    name: 'Winter Magic',
    category: 'Seasonal',
    tagline: 'Icy glacier blue, silver & frost',
    description: 'Luminous winter sky palette with crisp frost patterns, shimmering snowflakes, and silver-blue elegance.',
    searchKeywords: ['winter', 'snow', 'frost', 'ice', 'blue', 'seasonal'],
    swatches: ['#EFF6FC', '#4B84B4', '#1F354D'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'frosted-glacier',
      background_color: '#EFF6FC',
      gradient_settings: { angle: 160, colors: ['#F5FAFE', '#E3EFF9', '#D6E7F5'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFFFFF', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: true,
        stars: true,
        bokeh: false,
        particles: false,
        intensity: 'medium',
        pattern: 'frost',
        patternOpacity: 12,
      },
      typography_settings: {
        titleFont: 'cormorant',
        bodyFont: 'plus-jakarta',
        numberFont: 'cormorant',
        titleSize: 'lg',
        titleColor: '#1F354D',
        subtitleColor: '#4E6882',
        accentColor: '#4B84B4',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#E1EDF7',
        borderColor: '#C6DCEE',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'glow',
        numberColor: '#2B567D',
        lockedNumberColor: '#69839D',
        photoFrameStyle: 'frosted',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'snowflake',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
  {
    id: 'midnight-christmas',
    name: 'Midnight Christmas',
    category: 'Seasonal',
    tagline: 'Deep forest night & luminous gold stars',
    description: 'Evening luxury featuring deep evergreen twilight, warm bokeh lights, gold starlight, and crisp ivory type.',
    searchKeywords: ['midnight', 'christmas', 'dark', 'evening', 'gold', 'stars', 'bokeh'],
    swatches: ['#0E1F1A', '#D8B36A', '#F5EFE2'],
    isDark: true,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'midnight-evergreen',
      background_color: '#0E1F1A',
      gradient_settings: { angle: 155, colors: ['#18342B', '#0E1F1A', '#091410'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#091410', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: true,
        bokeh: true,
        particles: false,
        intensity: 'medium',
        pattern: 'stars',
        patternOpacity: 12,
      },
      typography_settings: {
        titleFont: 'cormorant',
        bodyFont: 'plus-jakarta',
        numberFont: 'cormorant',
        titleSize: 'lg',
        titleColor: '#F5EFE2',
        subtitleColor: '#B8C6BD',
        accentColor: '#D8B36A',
      },
      tile_settings: {
        cardBg: '#152C25',
        lockedBg: '#10221C',
        borderColor: '#2B4E42',
        borderWidth: 1,
        radius: 'lg',
        shadow: 'glow',
        numberColor: '#E7C988',
        lockedNumberColor: '#7C9589',
        photoFrameStyle: 'gilded',
        buttonStyle: 'rounded',
      },
      custom_design_settings: {
        decorativeAccents: 'celestial',
        headerStyle: 'frosted',
        isDark: true,
      },
    },
  },
  {
    id: 'candy-christmas',
    name: 'Candy Christmas',
    category: 'Seasonal',
    tagline: 'Peppermint berry, mint & sugar cream',
    description: 'Cheerful holiday confection with pastel candy hues, subtle stripe texture, floating shimmer, and playful charm.',
    searchKeywords: ['candy', 'christmas', 'peppermint', 'mint', 'playful', 'holiday'],
    swatches: ['#FFF8F5', '#D95F76', '#4E9A81'],
    isDark: false,
    defaults: {
      background_type: 'gradient',
      background_preset_id: 'peppermint-cream',
      background_color: '#FFF8F5',
      gradient_settings: { angle: 135, colors: ['#FFF8F5', '#FDEEEC', '#F2FAF6'] },
      background_position: { ...DEFAULT_BG_POSITION },
      background_overlay: { color: '#FFF8F5', opacity: 0 },
      background_effects: {
        enabled: true,
        snow: false,
        stars: false,
        bokeh: false,
        particles: true,
        intensity: 'medium',
        pattern: 'candystripe',
        patternOpacity: 9,
      },
      typography_settings: {
        titleFont: 'fraunces',
        bodyFont: 'plus-jakarta',
        numberFont: 'fraunces',
        titleSize: 'lg',
        titleColor: '#4A2E2B',
        subtitleColor: '#7A5954',
        accentColor: '#D95F76',
      },
      tile_settings: {
        cardBg: '#FFFFFF',
        lockedBg: '#FCEBE7',
        borderColor: '#F2C9C2',
        borderWidth: 1,
        radius: 'xl',
        shadow: 'soft',
        numberColor: '#C94B63',
        lockedNumberColor: '#9E7B75',
        photoFrameStyle: 'rounded-mat',
        buttonStyle: 'pill',
      },
      custom_design_settings: {
        decorativeAccents: 'playful',
        headerStyle: 'frosted',
        isDark: false,
      },
    },
  },
];

export const THEME_EXPERIENCE_PROFILES: Record<ThemeId, ThemeExperienceProfile> = {
  'little-dreamer': {
    mood: 'gentle',
    occasionGroup: 'baby',
    backdropMotif: 'clouds-stars',
    cardTreatment: 'nursery-pillow',
    heroBadgeLabel: 'Nursery Dreamscape',
    celebrationPop: false,
    parallaxFactor: 0.12,
  },
  'first-birthday': {
    mood: 'playful',
    occasionGroup: 'celebration',
    backdropMotif: 'celebration-float',
    cardTreatment: 'celebration-pop',
    heroBadgeLabel: '1st Milestone Party',
    celebrationPop: true,
    parallaxFactor: 0.14,
  },
  'forever-together': {
    mood: 'editorial',
    occasionGroup: 'wedding',
    backdropMotif: 'floral-silk',
    cardTreatment: 'editorial-mat',
    heroBadgeLabel: 'Editorial Romance',
    celebrationPop: false,
    parallaxFactor: 0.1,
  },
  'golden-love': {
    mood: 'cinematic',
    occasionGroup: 'wedding',
    backdropMotif: 'floral-silk',
    cardTreatment: 'editorial-mat',
    heroBadgeLabel: 'Golden Anniversary',
    celebrationPop: false,
    parallaxFactor: 0.1,
  },
  'family-memories': {
    mood: 'gentle',
    occasionGroup: 'family',
    backdropMotif: 'archival-paper',
    cardTreatment: 'polaroid-tactile',
    heroBadgeLabel: 'Family Scrapbook',
    celebrationPop: false,
    parallaxFactor: 0.1,
  },
  'summer-adventures': {
    mood: 'gentle',
    occasionGroup: 'travel',
    backdropMotif: 'coastal-horizon',
    cardTreatment: 'nursery-pillow',
    heroBadgeLabel: 'Coastal Sunlit',
    celebrationPop: false,
    parallaxFactor: 0.16,
  },
  'blooming-moments': {
    mood: 'gentle',
    occasionGroup: 'seasonal',
    backdropMotif: 'botanical-petals',
    cardTreatment: 'editorial-mat',
    heroBadgeLabel: 'Spring Botanicals',
    celebrationPop: false,
    parallaxFactor: 0.14,
  },
  'timeless-memories': {
    mood: 'editorial',
    occasionGroup: 'family',
    backdropMotif: 'archival-paper',
    cardTreatment: 'archival-heirloom',
    heroBadgeLabel: 'Archival Sepia',
    celebrationPop: false,
    parallaxFactor: 0.08,
  },
  'minimal-elegance': {
    mood: 'crisp',
    occasionGroup: 'family',
    backdropMotif: 'minimal-hairline',
    cardTreatment: 'minimal-gallery',
    heroBadgeLabel: 'Architectural Gallery',
    celebrationPop: false,
    parallaxFactor: 0.06,
  },
  'celebration-time': {
    mood: 'playful',
    occasionGroup: 'celebration',
    backdropMotif: 'celebration-float',
    cardTreatment: 'celebration-pop',
    heroBadgeLabel: 'Party Celebration',
    celebrationPop: true,
    parallaxFactor: 0.15,
  },
  'growing-up': {
    mood: 'gentle',
    occasionGroup: 'baby',
    backdropMotif: 'clouds-stars',
    cardTreatment: 'nursery-pillow',
    heroBadgeLabel: 'Monthly Milestones',
    celebrationPop: false,
    parallaxFactor: 0.12,
  },
  'golden-seasons': {
    mood: 'cinematic',
    occasionGroup: 'seasonal',
    backdropMotif: 'autumn-canopy',
    cardTreatment: 'polaroid-tactile',
    heroBadgeLabel: 'Autumn Harvest',
    celebrationPop: false,
    parallaxFactor: 0.14,
  },
  'pregnancy-journey': {
    mood: 'editorial',
    occasionGroup: 'baby',
    backdropMotif: 'clouds-stars',
    cardTreatment: 'editorial-mat',
    heroBadgeLabel: 'Maternity Journal',
    celebrationPop: false,
    parallaxFactor: 0.1,
  },
  'our-engagement': {
    mood: 'editorial',
    occasionGroup: 'wedding',
    backdropMotif: 'floral-silk',
    cardTreatment: 'editorial-mat',
    heroBadgeLabel: 'Engagement Chapter',
    celebrationPop: false,
    parallaxFactor: 0.1,
  },
  'our-love-story': {
    mood: 'cinematic',
    occasionGroup: 'wedding',
    backdropMotif: 'floral-silk',
    cardTreatment: 'editorial-mat',
    heroBadgeLabel: 'Love Story Editorial',
    celebrationPop: false,
    parallaxFactor: 0.11,
  },
  'little-princess': {
    mood: 'gentle',
    occasionGroup: 'baby',
    backdropMotif: 'floral-silk',
    cardTreatment: 'nursery-pillow',
    heroBadgeLabel: 'Delicate Floral Baby',
    celebrationPop: false,
    parallaxFactor: 0.12,
  },
  'little-explorer': {
    mood: 'playful',
    occasionGroup: 'baby',
    backdropMotif: 'autumn-canopy',
    cardTreatment: 'polaroid-tactile',
    heroBadgeLabel: 'Nature Explorer',
    celebrationPop: false,
    parallaxFactor: 0.14,
  },
  'graduation-day': {
    mood: 'crisp',
    occasionGroup: 'celebration',
    backdropMotif: 'celebration-float',
    cardTreatment: 'editorial-mat',
    heroBadgeLabel: 'Academic Milestone',
    celebrationPop: true,
    parallaxFactor: 0.08,
  },
  'pet-memories': {
    mood: 'playful',
    occasionGroup: 'family',
    backdropMotif: 'archival-paper',
    cardTreatment: 'polaroid-tactile',
    heroBadgeLabel: 'Paw-Print Keepsake',
    celebrationPop: false,
    parallaxFactor: 0.12,
  },
  'travel-diary': {
    mood: 'editorial',
    occasionGroup: 'travel',
    backdropMotif: 'coastal-horizon',
    cardTreatment: 'archival-heirloom',
    heroBadgeLabel: 'Passport Journal',
    celebrationPop: false,
    parallaxFactor: 0.14,
  },
  'minimal-modern': {
    mood: 'crisp',
    occasionGroup: 'family',
    backdropMotif: 'minimal-hairline',
    cardTreatment: 'minimal-gallery',
    heroBadgeLabel: 'Modern Studio',
    celebrationPop: false,
    parallaxFactor: 0.06,
  },
  'baby-wonderland': {
    mood: 'gentle',
    occasionGroup: 'baby',
    backdropMotif: 'clouds-stars',
    cardTreatment: 'nursery-pillow',
    heroBadgeLabel: 'Soft Pastel Nursery',
    celebrationPop: false,
    parallaxFactor: 0.12,
  },
  'elegant-christmas': {
    mood: 'editorial',
    occasionGroup: 'seasonal',
    backdropMotif: 'winter-aurora',
    cardTreatment: 'editorial-mat',
    heroBadgeLabel: 'Heirloom Holiday',
    celebrationPop: false,
    parallaxFactor: 0.1,
  },
  'scandinavian-cozy': {
    mood: 'gentle',
    occasionGroup: 'seasonal',
    backdropMotif: 'archival-paper',
    cardTreatment: 'polaroid-tactile',
    heroBadgeLabel: 'Nordic Cabin',
    celebrationPop: false,
    parallaxFactor: 0.1,
  },
  'classic-christmas': {
    mood: 'editorial',
    occasionGroup: 'seasonal',
    backdropMotif: 'winter-aurora',
    cardTreatment: 'archival-heirloom',
    heroBadgeLabel: 'Heritage Holiday',
    celebrationPop: false,
    parallaxFactor: 0.1,
  },
  'winter-magic': {
    mood: 'cinematic',
    occasionGroup: 'seasonal',
    backdropMotif: 'winter-aurora',
    cardTreatment: 'nursery-pillow',
    heroBadgeLabel: 'Crystal Frost',
    celebrationPop: false,
    parallaxFactor: 0.13,
  },
  'midnight-christmas': {
    mood: 'cinematic',
    occasionGroup: 'seasonal',
    backdropMotif: 'winter-aurora',
    cardTreatment: 'editorial-mat',
    heroBadgeLabel: 'Midnight Pine',
    celebrationPop: false,
    parallaxFactor: 0.12,
  },
  'candy-christmas': {
    mood: 'playful',
    occasionGroup: 'celebration',
    backdropMotif: 'celebration-float',
    cardTreatment: 'celebration-pop',
    heroBadgeLabel: 'Festive Confectionery',
    celebrationPop: true,
    parallaxFactor: 0.14,
  },
};

export function getThemeExperienceProfile(themeId?: string | null): ThemeExperienceProfile {
  const preset = getThemePreset(themeId);
  return (
    THEME_EXPERIENCE_PROFILES[preset.id] || THEME_EXPERIENCE_PROFILES['family-memories']
  );
}

export function getThemePreset(themeId?: string | null): ThemePresetDefinition {
  return (
    THEME_PRESETS.find((t) => t.id === themeId) ||
    THEME_PRESETS.find((t) => t.id === LEGACY_COMPAT_THEME_ID) ||
    THEME_PRESETS[0]
  );
}

export function buildDefaultThemeConfig(
  themeId: ThemeId = LEGACY_COMPAT_THEME_ID,
  calendarId = '',
  ownerId: string | null = null
): CalendarThemeConfig {
  const preset = getThemePreset(themeId);
  return {
    calendar_id: calendarId,
    owner_id: ownerId,
    theme_id: preset.id,
    background_type: preset.defaults.background_type,
    background_preset_id: preset.defaults.background_preset_id,
    use_same_background_on_mobile: true,
    background_color: preset.defaults.background_color,
    gradient_settings: {
      angle: preset.defaults.gradient_settings.angle,
      colors: [...preset.defaults.gradient_settings.colors],
    },
    background_position: { ...preset.defaults.background_position },
    background_overlay: { ...preset.defaults.background_overlay },
    background_effects: { ...preset.defaults.background_effects },
    typography_settings: { ...preset.defaults.typography_settings },
    tile_settings: { ...preset.defaults.tile_settings },
    custom_design_settings: { ...preset.defaults.custom_design_settings },
  };
}

export function mergeThemeConfig(
  stored?: Partial<CalendarThemeConfig> | null,
  calendarId = ''
): CalendarThemeConfig {
  const base = buildDefaultThemeConfig(
    stored?.theme_id || LEGACY_COMPAT_THEME_ID,
    calendarId || stored?.calendar_id || ''
  );
  if (!stored) return base;
  return {
    ...base,
    ...stored,
    calendar_id: calendarId || stored.calendar_id || base.calendar_id,
    theme_id: getThemePreset(stored.theme_id).id,
    gradient_settings: {
      ...base.gradient_settings,
      ...(stored.gradient_settings || {}),
      colors:
        Array.isArray(stored.gradient_settings?.colors) && stored.gradient_settings.colors.length >= 2
          ? stored.gradient_settings.colors
          : base.gradient_settings.colors,
    },
    background_position: {
      ...base.background_position,
      ...(stored.background_position || {}),
    },
    background_overlay: {
      ...base.background_overlay,
      ...(stored.background_overlay || {}),
    },
    background_effects: {
      ...base.background_effects,
      ...(stored.background_effects || {}),
    },
    typography_settings: {
      ...base.typography_settings,
      ...(stored.typography_settings || {}),
    },
    tile_settings: {
      ...base.tile_settings,
      ...(stored.tile_settings || {}),
    },
    custom_design_settings: {
      ...base.custom_design_settings,
      ...(stored.custom_design_settings || {}),
    },
  };
}

export function getRadiusPx(radius: TileSettings['radius']): string {
  switch (radius) {
    case 'none':
      return '2px';
    case 'sm':
      return '8px';
    case 'md':
      return '12px';
    case 'xl':
      return '24px';
    case 'lg':
    default:
      return '16px';
  }
}

export function getButtonRadiusPx(style: ButtonStyleChoice): string {
  switch (style) {
    case 'pill':
      return '9999px';
    case 'sharp':
      return '6px';
    case 'outline':
    case 'rounded':
    default:
      return '12px';
  }
}

export function getShadowStyle(shadow: TileSettings['shadow'], isDark = false): string {
  switch (shadow) {
    case 'none':
      return 'none';
    case 'elevated':
      return isDark
        ? '0 16px 36px -14px rgba(0, 0, 0, 0.6)'
        : '0 14px 32px -12px rgba(45, 38, 30, 0.22)';
    case 'glow':
      return isDark
        ? '0 12px 32px -10px rgba(216, 179, 106, 0.28)'
        : '0 12px 28px -10px rgba(196, 164, 119, 0.35)';
    case 'soft':
    default:
      return isDark
        ? '0 8px 22px -12px rgba(0, 0, 0, 0.45)'
        : '0 8px 22px -14px rgba(81, 72, 63, 0.16)';
  }
}

export function getHoverShadowStyle(shadow: TileSettings['shadow'], isDark = false): string {
  switch (shadow) {
    case 'none':
      return isDark
        ? '0 12px 28px -12px rgba(0, 0, 0, 0.48)'
        : '0 10px 24px -12px rgba(81, 72, 63, 0.16)';
    case 'elevated':
      return isDark
        ? '0 22px 44px -12px rgba(0, 0, 0, 0.72)'
        : '0 20px 40px -12px rgba(45, 38, 30, 0.28)';
    case 'glow':
      return isDark
        ? '0 18px 40px -10px rgba(216, 179, 106, 0.4)'
        : '0 18px 36px -10px rgba(196, 164, 119, 0.46)';
    case 'soft':
    default:
      return isDark
        ? '0 16px 34px -12px rgba(0, 0, 0, 0.58)'
        : '0 16px 34px -12px rgba(81, 72, 63, 0.24)';
  }
}

export function getPhotoFrameStyles(
  frame: PhotoFrameStyle,
  tile: TileSettings,
  accentColor: string,
  isDark = false
): {
  containerStyle: CSSProperties;
  imageRadius: string;
} {
  switch (frame) {
    case 'minimal-mat':
      return {
        containerStyle: {
          backgroundColor: tile.cardBg,
          border: `1px solid ${tile.borderColor}`,
          padding: '10px',
          borderRadius: getRadiusPx(tile.radius),
        },
        imageRadius: '6px',
      };
    case 'gilded':
      return {
        containerStyle: {
          backgroundColor: tile.cardBg,
          border: `2px solid ${accentColor}`,
          boxShadow: `0 10px 30px -12px ${accentColor}55`,
          padding: '14px',
          borderRadius: getRadiusPx(tile.radius),
        },
        imageRadius: '8px',
      };
    case 'frosted':
      return {
        containerStyle: {
          backgroundColor: isDark ? 'rgba(21, 44, 37, 0.85)' : 'rgba(255, 255, 255, 0.86)',
          backdropFilter: 'blur(10px)',
          border: `1.5px solid ${tile.borderColor}`,
          padding: '14px',
          borderRadius: getRadiusPx(tile.radius),
        },
        imageRadius: '10px',
      };
    case 'gallery-border':
      return {
        containerStyle: {
          backgroundColor: tile.cardBg,
          border: `1px solid ${tile.borderColor}`,
          padding: '6px',
          borderRadius: '6px',
        },
        imageRadius: '2px',
      };
    case 'rounded-mat':
      return {
        containerStyle: {
          backgroundColor: tile.cardBg,
          border: `2px solid ${tile.borderColor}`,
          padding: '14px 14px 20px',
          borderRadius: '24px',
        },
        imageRadius: '16px',
      };
    case 'polaroid':
    default:
      return {
        containerStyle: {
          backgroundColor: tile.cardBg,
          border: `1px solid ${tile.borderColor}`,
          padding: '14px 14px 22px',
          borderRadius: getRadiusPx(tile.radius),
        },
        imageRadius: '10px',
      };
  }
}

export function getHeroTitleClass(size: TypographySettings['titleSize']): string {
  switch (size) {
    case 'sm':
      return 'text-[1.85rem] sm:text-4xl lg:text-[2.75rem]';
    case 'md':
      return 'text-[2.1rem] sm:text-[2.75rem] lg:text-[3.1rem]';
    case 'xl':
      return 'text-[2.5rem] sm:text-[3.4rem] lg:text-[4rem]';
    case 'lg':
    default:
      return 'text-[2.25rem] sm:text-5xl lg:text-[3.5rem]';
  }
}

export function getPatternDataUri(
  pattern: BackgroundPatternId,
  strokeHex: string
): string | null {
  const color = encodeURIComponent(strokeHex);
  switch (pattern) {
    case 'snowflakes':
      return `url("data:image/svg+xml,%3Csvg width='64' height='64' viewBox='0 0 64 64' xmlns='http://www.w3.org/2000/svg'%3E%3Cg stroke='${color}' stroke-width='1.2' fill='none' stroke-linecap='round'%3E%3Cpath d='M16 8v16M9 12l14 8M23 12L9 20'/%3E%3Cpath d='M48 40v12M43 43l10 6M53 43l-10 6'/%3E%3Ccircle cx='48' cy='16' r='1.5' fill='${color}'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'stars':
      return `url("data:image/svg+xml,%3Csvg width='72' height='72' viewBox='0 0 72 72' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='${color}'%3E%3Cpath d='M18 10l1.6 4.4L24 16l-4.4 1.6L18 22l-1.6-4.4L12 16l4.4-1.6L18 10z'/%3E%3Cpath d='M52 44l1.2 3.2 3.2 1.2-3.2 1.2L52 53l-1.2-3.4-3.2-1.2 3.2-1.2L52 44z'/%3E%3Ccircle cx='54' cy='18' r='1.3'/%3E%3Ccircle cx='20' cy='54' r='1.1'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'linen':
      return `url("data:image/svg+xml,%3Csvg width='24' height='24' viewBox='0 0 24 24' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 6h24M0 18h24M6 0v24M18 0v24' stroke='${color}' stroke-width='0.75' opacity='0.7'/%3E%3C/svg%3E")`;
    case 'plaid':
      return `url("data:image/svg+xml,%3Csvg width='48' height='48' viewBox='0 0 48 48' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 12h48M0 36h48M12 0v48M36 0v48' stroke='${color}' stroke-width='1.5' opacity='0.55'/%3E%3Cpath d='M0 24h48M24 0v48' stroke='${color}' stroke-width='0.7' opacity='0.4'/%3E%3C/svg%3E")`;
    case 'candystripe':
      return `url("data:image/svg+xml,%3Csvg width='32' height='32' viewBox='0 0 32 32' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M-8 8L8-8M0 32L32 0M24 40L40 24' stroke='${color}' stroke-width='3' opacity='0.45'/%3E%3C/svg%3E")`;
    case 'dots':
      return `url("data:image/svg+xml,%3Csvg width='28' height='28' viewBox='0 0 28 28' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='7' cy='7' r='1.5' fill='${color}'/%3E%3Ccircle cx='21' cy='21' r='1.5' fill='${color}'/%3E%3C/svg%3E")`;
    case 'grid':
      return `url("data:image/svg+xml,%3Csvg width='32' height='32' viewBox='0 0 32 32' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M32 0H0v32' fill='none' stroke='${color}' stroke-width='0.8'/%3E%3C/svg%3E")`;
    case 'clouds':
      return `url("data:image/svg+xml,%3Csvg width='96' height='64' viewBox='0 0 96 64' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M18 32a7 7 0 0113-3 6 6 0 019 4 5 5 0 01-2 9H19a5 5 0 01-1-10zm46-12a6 6 0 0111-2 5 5 0 017 3 4 4 0 01-1 7H65a4 4 0 01-1-8z' fill='none' stroke='${color}' stroke-width='1.1'/%3E%3C/svg%3E")`;
    case 'frost':
      return `url("data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cg stroke='${color}' stroke-width='1' fill='none'%3E%3Cpath d='M20 10v20M11 15l18 10M29 15L11 25M20 10l-3 3M20 10l3 3M20 30l-3-3M20 30l3-3'/%3E%3Cpath d='M60 48v16M53 52l14 8M67 52l-14 8'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'petals':
      return `url("data:image/svg+xml,%3Csvg width='84' height='84' viewBox='0 0 84 84' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='${color}' stroke-width='1.1'%3E%3Cpath d='M22 18c4-5 10-4 10 2s-6 8-10 4c-4 4-10 2-10-4s6-7 10-2z'/%3E%3Ccircle cx='22' cy='20' r='1.6' fill='${color}'/%3E%3Cpath d='M62 56c3-4 8-3 8 1.5s-5 6.5-8 3c-3 3.5-8 1.5-8-3s5-5.5 8-1.5z'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'leaves':
      return `url("data:image/svg+xml,%3Csvg width='84' height='84' viewBox='0 0 84 84' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='${color}' stroke-width='1.1' stroke-linecap='round'%3E%3Cpath d='M18 30c0-10 9-16 16-16 0 9-6 16-16 16zm0 0l12-12'/%3E%3Cpath d='M56 64c0-8 7-13 13-13 0 7-5 13-13 13zm0 0l10-10'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'confetti':
      return `url("data:image/svg+xml,%3Csvg width='72' height='72' viewBox='0 0 72 72' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='${color}' stroke-width='1.4' stroke-linecap='round'%3E%3Cpath d='M14 16l4 5M54 14l-5 4M36 42l5-3M18 54l4-4'/%3E%3Ccircle cx='34' cy='18' r='1.6' fill='${color}'/%3E%3Ccircle cx='58' cy='52' r='1.6' fill='${color}'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'waves':
      return `url("data:image/svg+xml,%3Csvg width='80' height='40' viewBox='0 0 80 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 14c10-6 20-6 30 0s20 6 30 0 20-6 20 0M0 32c10-6 20-6 30 0s20 6 30 0 20-6 20 0' fill='none' stroke='${color}' stroke-width='1' opacity='0.75'/%3E%3C/svg%3E")`;
    case 'stamps':
      return `url("data:image/svg+xml,%3Csvg width='96' height='96' viewBox='0 0 96 96' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='${color}' stroke-width='1'%3E%3Crect x='14' y='16' width='22' height='16' rx='2' stroke-dasharray='3 2'/%3E%3Ccircle cx='68' cy='62' r='11' stroke-dasharray='4 2'/%3E%3Cpath d='M60 62h16'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'hearts':
      return `url("data:image/svg+xml,%3Csvg width='76' height='76' viewBox='0 0 76 76' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='${color}' stroke-width='1.1'%3E%3Cpath d='M22 26c-3-4-9-3-9 2 0 4 5 7.5 9 10.5 4-3 9-6.5 9-10.5 0-5-6-6-9-2z'/%3E%3Cpath d='M56 54c-2.2-3-6.5-2.2-6.5 1.4 0 3 3.5 5.4 6.5 7.6 3-2.2 6.5-4.6 6.5-7.6 0-3.6-4.3-4.4-6.5-1.4z'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'paws':
      return `url("data:image/svg+xml,%3Csvg width='84' height='84' viewBox='0 0 84 84' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='${color}' opacity='0.75'%3E%3Cellipse cx='24' cy='28' rx='4.2' ry='3.4'/%3E%3Ccircle cx='19' cy='21' r='1.7'/%3E%3Ccircle cx='24' cy='19' r='1.7'/%3E%3Ccircle cx='29' cy='21' r='1.7'/%3E%3Cellipse cx='60' cy='62' rx='3.8' ry='3'/%3E%3Ccircle cx='55' cy='56' r='1.5'/%3E%3Ccircle cx='60' cy='54' r='1.5'/%3E%3Ccircle cx='65' cy='56' r='1.5'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'vintage-frame':
      return `url("data:image/svg+xml,%3Csvg width='64' height='64' viewBox='0 0 64 64' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='${color}' stroke-width='0.9'%3E%3Crect x='8' y='8' width='48' height='48' opacity='0.55'/%3E%3Cpath d='M8 14h6V8M50 8v6h6M8 50h6v6M50 56v-6h6'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'none':
    default:
      return null;
  }
}

export function isHexLight(hex: string): boolean {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length !== 3 && clean.length !== 6) return true;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return true;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55;
}
