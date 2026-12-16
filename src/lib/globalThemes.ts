import type {
  FontChoice,
  GlobalAppearanceConfig,
  GlobalBorderStyle,
  GlobalButtonRadius,
  GlobalButtonStyle,
  GlobalCardRadius,
  GlobalColorTokens,
  GlobalInterfaceDensity,
  GlobalInterfaceSettings,
  GlobalShadowIntensity,
  GlobalThemeId,
  GlobalTypographySettings,
} from '../types/calendar';
import { FONT_FAMILY_MAP } from './themes';

export interface GlobalThemeDefinition {
  id: GlobalThemeId;
  name: string;
  tagline: string;
  description: string;
  personality: string[];
  colors: GlobalColorTokens;
  typography: GlobalTypographySettings;
  interface: GlobalInterfaceSettings;
}

export const GLOBAL_THEMES: GlobalThemeDefinition[] = [
  {
    id: 'ruby-christmas',
    name: 'STORYNORA Heritage',
    tagline: 'Warm Ivory, Soft Blush, Champagne Gold & Deep Burgundy',
    description:
      'Signature STORYNORA editorial palette pairing Deep Burgundy primary actions with Warm Ivory canvases, Soft Blush accents, Champagne Gold hairlines, and Warm Charcoal typography.',
    personality: ['Editorial', 'Timeless', 'Warm', 'International'],
    colors: {
      primary: '#7D243B',
      secondary: '#99314B',
      accent: '#B99162',
      softAccent: '#E9D5C5',
      highlight: '#B99162',
      christmasGreen: '#176B50',
      background: '#FBF5EE',
      surface: '#FFFFFF',
      text: '#40312F',
      muted: '#6E5D59',
      border: '#E5D4C6',
      success: '#176B50',
      warning: '#B37117',
      error: '#A61C3C',
    },
    typography: {
      headingFont: 'cormorant',
      bodyFont: 'plus-jakarta',
    },
    interface: {
      buttonRadius: 'lg',
      cardRadius: 'xl',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'nordic-festive',
    name: 'Nordic Festive',
    tagline: 'Calm Scandinavian modern',
    description:
      'Deep winter teal navigation, bright spruce secondary accents, cool mint highlights, soft brushed gold borders, and snow-cream surfaces.',
    personality: ['Sophisticated', 'Fresh', 'Scandinavian', 'Calm'],
    colors: {
      primary: '#173F46',
      secondary: '#087E78',
      accent: '#54B8A7',
      softAccent: '#DDE8E4',
      highlight: '#E9B96E',
      christmasGreen: '#087E78',
      background: '#F5F0E7',
      surface: '#FFFFFF',
      text: '#173F46',
      muted: '#64736F',
      border: '#DCE2DE',
      success: '#087E78',
      warning: '#B87616',
      error: '#B4233C',
    },
    typography: {
      headingFont: 'playfair',
      bodyFont: 'dm-sans',
    },
    interface: {
      buttonRadius: 'md',
      cardRadius: 'lg',
      borderStyle: 'crisp',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'candy-christmas',
    name: 'Candy Christmas',
    tagline: 'Joyful, playful & warm',
    description:
      'Cheerful raspberry primary actions with bubblegum pink highlights, soft blush snow backdrops, candy gold sparkles, and fresh peppermint green states.',
    personality: ['Joyful', 'Playful', 'Colorful', 'Family-Oriented'],
    colors: {
      primary: '#C51F55',
      secondary: '#FF5277',
      accent: '#F5A6B8',
      softAccent: '#FCE3EA',
      highlight: '#FFD166',
      christmasGreen: '#50A878',
      background: '#FFF7F5',
      surface: '#FFFFFF',
      text: '#542A3B',
      muted: '#856A77',
      border: '#F0D7DF',
      success: '#2E7D54',
      warning: '#B97212',
      error: '#C51F55',
    },
    typography: {
      headingFont: 'fraunces',
      bodyFont: 'outfit',
    },
    interface: {
      buttonRadius: 'full',
      cardRadius: 'xl',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'soft-champagne',
    name: 'Soft Champagne',
    tagline: 'Warm Linen, Golden Sand & Sunlit Heritage',
    description:
      'Sunlit cream canvases paired with toasted champagne primary actions, warm oat soft accents, and comforting espresso ink.',
    personality: ['Warm', 'Refined', 'Airy', 'Timeless'],
    colors: {
      primary: '#8E6B47',
      secondary: '#C9A987',
      accent: '#C9A987',
      softAccent: '#EADCCB',
      highlight: '#C9A987',
      christmasGreen: '#2F6B55',
      background: '#FAF7F1',
      surface: '#FFFFFF',
      text: '#403832',
      muted: '#776D64',
      border: '#E8DED2',
      success: '#2E6B53',
      warning: '#9D6618',
      error: '#A62B3A',
    },
    typography: {
      headingFont: 'cormorant',
      bodyFont: 'plus-jakarta',
    },
    interface: {
      buttonRadius: 'lg',
      cardRadius: 'xl',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'blush-serenity',
    name: 'Blush Serenity',
    tagline: 'Soft Rose Clay, Satin Ivory & Gentle Warmth',
    description:
      'Delicate heirloom rosewood primary accents layered over porcelain blush surfaces and gentle mauve-tinted typography.',
    personality: ['Romantic', 'Gentle', 'Heirloom', 'Calm'],
    colors: {
      primary: '#A45D6D',
      secondary: '#D5A5AA',
      accent: '#D5A5AA',
      softAccent: '#F1DEDF',
      highlight: '#C9A27E',
      christmasGreen: '#3B6F5B',
      background: '#FCF6F5',
      surface: '#FFFFFF',
      text: '#46383B',
      muted: '#7A6B6E',
      border: '#EBDCDD',
      success: '#2E6E58',
      warning: '#9F6419',
      error: '#A62344',
    },
    typography: {
      headingFont: 'playfair',
      bodyFont: 'plus-jakarta',
    },
    interface: {
      buttonRadius: 'lg',
      cardRadius: 'xl',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'sage-linen',
    name: 'Sage & Linen',
    tagline: 'Botanical Sage, Natural Oat & Quiet Peace',
    description:
      'Restorative botanical sage tones framed by sunlit linen backgrounds, organic eucalyptus highlights, and crisp deep forest charcoal.',
    personality: ['Organic', 'Botanical', 'Serene', 'Balanced'],
    colors: {
      primary: '#5F7866',
      secondary: '#A0B09C',
      accent: '#93A58F',
      softAccent: '#E3E9DD',
      highlight: '#B9A378',
      christmasGreen: '#3C6F56',
      background: '#F7F8F2',
      surface: '#FFFFFF',
      text: '#354139',
      muted: '#677068',
      border: '#DEE4D9',
      success: '#2E6B4F',
      warning: '#996617',
      error: '#A8323B',
    },
    typography: {
      headingFont: 'lora',
      bodyFont: 'dm-sans',
    },
    interface: {
      buttonRadius: 'lg',
      cardRadius: 'lg',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'coastal-calm',
    name: 'Coastal Calm',
    tagline: 'Sea Glass Slate, Mist Aqua & Morning Tide',
    description:
      'Cool sea-glass mineral tones balanced with misty ice-water washes and crisp slate ink for effortless everyday reading.',
    personality: ['Fresh', 'Minimal', 'Clarifying', 'Modern'],
    colors: {
      primary: '#4E7781',
      secondary: '#97B8BC',
      accent: '#89AEB3',
      softAccent: '#DCEBED',
      highlight: '#C2A87A',
      christmasGreen: '#2E6D64',
      background: '#F4F8F8',
      surface: '#FFFFFF',
      text: '#35464A',
      muted: '#627173',
      border: '#DCE7E8',
      success: '#276A5F',
      warning: '#9B6518',
      error: '#AA2F42',
    },
    typography: {
      headingFont: 'fraunces',
      bodyFont: 'plus-jakarta',
    },
    interface: {
      buttonRadius: 'md',
      cardRadius: 'lg',
      borderStyle: 'crisp',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'lavender-mist',
    name: 'Lavender Mist',
    tagline: 'Dusty Iris, Moonlit Silk & Poetic Quiet',
    description:
      'Velvety lavender-iris primary controls paired with airy lilac tinting and soft plum-charcoal editorial typography.',
    personality: ['Dreamy', 'Poetic', 'Gentle', 'Elevated'],
    colors: {
      primary: '#786B91',
      secondary: '#B2A5C0',
      accent: '#A89AB8',
      softAccent: '#EAE4F0',
      highlight: '#C4A582',
      christmasGreen: '#356E5D',
      background: '#F8F6FA',
      surface: '#FFFFFF',
      text: '#403B49',
      muted: '#716C79',
      border: '#E6E0EB',
      success: '#2E6D5A',
      warning: '#9A6518',
      error: '#A82A4D',
    },
    typography: {
      headingFont: 'cormorant',
      bodyFont: 'dm-sans',
    },
    interface: {
      buttonRadius: 'lg',
      cardRadius: 'xl',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'morning-light',
    name: 'Morning Light',
    tagline: 'Amber Honey, Warm Cream & Golden Sun',
    description:
      'Golden hour warmth across cream parchment surfaces, toasted honey primary buttons, and soft sandstone borders.',
    personality: ['Radiant', 'Inviting', 'Sunlit', 'Storybook'],
    colors: {
      primary: '#8E6B43',
      secondary: '#D4B58B',
      accent: '#D4B58B',
      softAccent: '#F0E7D5',
      highlight: '#D4B58B',
      christmasGreen: '#316C52',
      background: '#FBF8F1',
      surface: '#FFFFFF',
      text: '#463F35',
      muted: '#766E64',
      border: '#EAE2D5',
      success: '#2F6A4E',
      warning: '#966114',
      error: '#A83232',
    },
    typography: {
      headingFont: 'playfair',
      bodyFont: 'outfit',
    },
    interface: {
      buttonRadius: 'lg',
      cardRadius: 'xl',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'olive-heritage',
    name: 'Olive Heritage',
    tagline: 'Tuscan Olive, Parchment Stone & Heirloom Craft',
    description:
      'Grounded olive-grove green balanced by warm parchment canvases, dry sage secondary tints, and archival stone borders.',
    personality: ['Archival', 'Grounded', 'Classic', 'Mediterranean'],
    colors: {
      primary: '#626B45',
      secondary: '#AFB190',
      accent: '#9A9C73',
      softAccent: '#E8E8D8',
      highlight: '#B7A270',
      christmasGreen: '#3C6B49',
      background: '#F8F7F0',
      surface: '#FFFFFF',
      text: '#3F4233',
      muted: '#6F6F60',
      border: '#E3E3D7',
      success: '#326A46',
      warning: '#966415',
      error: '#A63131',
    },
    typography: {
      headingFont: 'cormorant',
      bodyFont: 'plus-jakarta',
    },
    interface: {
      buttonRadius: 'md',
      cardRadius: 'lg',
      borderStyle: 'crisp',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'dusty-rose',
    name: 'Dusty Rose',
    tagline: 'Vintage Mauve, Alabaster Rose & Soft Nostalgia',
    description:
      'Muted antique rose tones paired with porcelain blush surfaces and comforting espresso-plum ink for keepsake storytelling.',
    personality: ['Nostalgic', 'Tender', 'Soft', 'Sentimental'],
    colors: {
      primary: '#956468',
      secondary: '#C99F9F',
      accent: '#C79B9B',
      softAccent: '#EBDDD9',
      highlight: '#C29D7A',
      christmasGreen: '#366D59',
      background: '#FAF5F3',
      surface: '#FFFFFF',
      text: '#453A39',
      muted: '#786B69',
      border: '#E8DCD8',
      success: '#2F6A56',
      warning: '#9B6517',
      error: '#A6263E',
    },
    typography: {
      headingFont: 'lora',
      bodyFont: 'plus-jakarta',
    },
    interface: {
      buttonRadius: 'lg',
      cardRadius: 'xl',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'forest-cream',
    name: 'Forest & Cream',
    tagline: 'Deep Pine, Meadow Mist & Ivory Linen',
    description:
      'Rich heritage pine greens contrasted against crisp ivory linen cards, misty woodland greens, and natural bark ink.',
    personality: ['Evergreen', 'Crisp', 'Classic', 'Festive'],
    colors: {
      primary: '#355C4C',
      secondary: '#637967',
      accent: '#75917C',
      softAccent: '#DEE7DD',
      highlight: '#B99B67',
      christmasGreen: '#28644B',
      background: '#F6F7F1',
      surface: '#FFFFFF',
      text: '#303F36',
      muted: '#647068',
      border: '#DDE5DC',
      success: '#25674A',
      warning: '#986314',
      error: '#A62C37',
    },
    typography: {
      headingFont: 'playfair',
      bodyFont: 'dm-sans',
    },
    interface: {
      buttonRadius: 'md',
      cardRadius: 'lg',
      borderStyle: 'crisp',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'blue-horizon',
    name: 'Blue Horizon',
    tagline: 'Nordic Slate Blue, Cloud Mist & Clear Sky',
    description:
      'Serene slate blue navigation and crisp sky-tinted surfaces designed for clean clarity across albums, walls, and time capsules.',
    personality: ['Trustworthy', 'Structured', 'Clean', 'Architectural'],
    colors: {
      primary: '#536E8A',
      secondary: '#9FB3C4',
      accent: '#8EA5BA',
      softAccent: '#DFE8F0',
      highlight: '#C2A472',
      christmasGreen: '#2F6B5D',
      background: '#F5F7FA',
      surface: '#FFFFFF',
      text: '#354353',
      muted: '#646E7C',
      border: '#E0E7ED',
      success: '#286A5A',
      warning: '#9A6518',
      error: '#A82E42',
    },
    typography: {
      headingFont: 'fraunces',
      bodyFont: 'dm-sans',
    },
    interface: {
      buttonRadius: 'md',
      cardRadius: 'lg',
      borderStyle: 'crisp',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'terracotta-earth',
    name: 'Terracotta Earth',
    tagline: 'Sunbaked Clay, Warm Sand & Hearth Glow',
    description:
      'Artisanal baked clay hues, sandstone warmth, and cream-linen canvases evocative of handwritten journals and heirloom keepsakes.',
    personality: ['Artisanal', 'Earthy', 'Cozy', 'Storyteller'],
    colors: {
      primary: '#A0614A',
      secondary: '#CDA08B',
      accent: '#C38D73',
      softAccent: '#EEDFD2',
      highlight: '#C89D6C',
      christmasGreen: '#376C54',
      background: '#FAF5EF',
      surface: '#FFFFFF',
      text: '#483A34',
      muted: '#796B64',
      border: '#E8DCD1',
      success: '#2F6A50',
      warning: '#9A6315',
      error: '#A82B36',
    },
    typography: {
      headingFont: 'cormorant',
      bodyFont: 'outfit',
    },
    interface: {
      buttonRadius: 'lg',
      cardRadius: 'xl',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
  {
    id: 'midnight-plum',
    name: 'Midnight Plum',
    tagline: 'Velvet Fig, Twilight Mauve & Candlelit Linen',
    description:
      'Sophisticated fig-plum primary tones set against pale lilac-ivory surfaces and softened charcoal ink for evening-warm elegance.',
    personality: ['Sophisticated', 'Editorial', 'Velvet', 'Luminous'],
    colors: {
      primary: '#76546F',
      secondary: '#BBA3B4',
      accent: '#A8899F',
      softAccent: '#E8DFE8',
      highlight: '#C5A276',
      christmasGreen: '#336C5B',
      background: '#F7F4F7',
      surface: '#FFFFFF',
      text: '#423A43',
      muted: '#736A75',
      border: '#E5DEE6',
      success: '#2D6B57',
      warning: '#996417',
      error: '#A62447',
    },
    typography: {
      headingFont: 'playfair',
      bodyFont: 'plus-jakarta',
    },
    interface: {
      buttonRadius: 'lg',
      cardRadius: 'xl',
      borderStyle: 'subtle',
      shadowIntensity: 'soft',
      buttonStyle: 'solid',
      density: 'comfortable',
    },
  },
];

export const VALID_GLOBAL_THEME_IDS: GlobalThemeId[] = GLOBAL_THEMES.map((t) => t.id);

export const DEFAULT_GLOBAL_THEME_ID: GlobalThemeId = 'ruby-christmas';

export function getGlobalThemeDefinition(id?: string | null): GlobalThemeDefinition {
  return GLOBAL_THEMES.find((t) => t.id === id) || GLOBAL_THEMES[0];
}

export function buildDefaultGlobalAppearance(
  themeId: GlobalThemeId = DEFAULT_GLOBAL_THEME_ID
): GlobalAppearanceConfig {
  const def = getGlobalThemeDefinition(themeId);
  return {
    active_theme_id: def.id,
    custom_color_tokens: { ...def.colors },
    typography_settings: { ...def.typography },
    interface_settings: { ...def.interface },
  };
}

export function isValidHexColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test((value || '').trim());
}

export function normalizeHexColor(value: string, fallback: string): string {
  const trimmed = (value || '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^[0-9A-Fa-f]{6}$/.test(trimmed)) return `#${trimmed.toUpperCase()}`;
  return fallback.toUpperCase();
}

export function mergeGlobalAppearance(
  partial?: Partial<GlobalAppearanceConfig> | null
): GlobalAppearanceConfig {
  const base = buildDefaultGlobalAppearance(partial?.active_theme_id || DEFAULT_GLOBAL_THEME_ID);
  if (!partial) return base;

  const rawColors = (partial.custom_color_tokens || {}) as Partial<GlobalColorTokens>;
  const custom_color_tokens: GlobalColorTokens = {
    primary: normalizeHexColor(rawColors.primary || '', base.custom_color_tokens.primary),
    secondary: normalizeHexColor(rawColors.secondary || '', base.custom_color_tokens.secondary),
    accent: normalizeHexColor(rawColors.accent || '', base.custom_color_tokens.accent),
    softAccent: normalizeHexColor(
      rawColors.softAccent || '',
      base.custom_color_tokens.softAccent || base.custom_color_tokens.accent
    ),
    highlight: normalizeHexColor(rawColors.highlight || '', base.custom_color_tokens.highlight),
    christmasGreen: normalizeHexColor(
      rawColors.christmasGreen || '',
      base.custom_color_tokens.christmasGreen
    ),
    background: normalizeHexColor(rawColors.background || '', base.custom_color_tokens.background),
    surface: normalizeHexColor(rawColors.surface || '', base.custom_color_tokens.surface),
    text: normalizeHexColor(rawColors.text || '', base.custom_color_tokens.text),
    muted: normalizeHexColor(rawColors.muted || '', base.custom_color_tokens.muted),
    border: normalizeHexColor(rawColors.border || '', base.custom_color_tokens.border),
    success: normalizeHexColor(rawColors.success || '', base.custom_color_tokens.success),
    warning: normalizeHexColor(rawColors.warning || '', base.custom_color_tokens.warning),
    error: normalizeHexColor(rawColors.error || '', base.custom_color_tokens.error),
  };

  const validFonts: FontChoice[] = [
    'cormorant',
    'playfair',
    'fraunces',
    'outfit',
    'dm-sans',
    'plus-jakarta',
    'lora',
  ];

  const rawTypo = partial.typography_settings;
  const typography_settings: GlobalTypographySettings = {
    headingFont:
      rawTypo?.headingFont && validFonts.includes(rawTypo.headingFont)
        ? rawTypo.headingFont
        : base.typography_settings.headingFont,
    bodyFont:
      rawTypo?.bodyFont && validFonts.includes(rawTypo.bodyFont)
        ? rawTypo.bodyFont
        : base.typography_settings.bodyFont,
  };

  const rawIface = partial.interface_settings;
  const interface_settings: GlobalInterfaceSettings = {
    buttonRadius: (['none', 'sm', 'md', 'lg', 'full'].includes(
      String(rawIface?.buttonRadius)
    )
      ? rawIface?.buttonRadius
      : base.interface_settings.buttonRadius) as GlobalButtonRadius,
    cardRadius: (['none', 'md', 'lg', 'xl'].includes(String(rawIface?.cardRadius))
      ? rawIface?.cardRadius
      : base.interface_settings.cardRadius) as GlobalCardRadius,
    borderStyle: (['subtle', 'crisp', 'bold'].includes(String(rawIface?.borderStyle))
      ? rawIface?.borderStyle
      : base.interface_settings.borderStyle) as GlobalBorderStyle,
    shadowIntensity: (['none', 'soft', 'elevated'].includes(
      String(rawIface?.shadowIntensity)
    )
      ? rawIface?.shadowIntensity
      : base.interface_settings.shadowIntensity) as GlobalShadowIntensity,
    buttonStyle: (['solid', 'soft', 'outline'].includes(String(rawIface?.buttonStyle))
      ? rawIface?.buttonStyle
      : base.interface_settings.buttonStyle) as GlobalButtonStyle,
    density: (['compact', 'comfortable', 'spacious'].includes(String(rawIface?.density))
      ? rawIface?.density
      : base.interface_settings.density) as GlobalInterfaceDensity,
  };

  return {
    id: partial.id,
    active_theme_id: base.active_theme_id,
    custom_color_tokens,
    typography_settings,
    interface_settings,
    updated_by: partial.updated_by,
    updated_at: partial.updated_at,
  };
}

// -----------------------------------------------------------------------------
// WCAG 2.1 Luminance & Contrast Checking
// -----------------------------------------------------------------------------
export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = hex.trim().replace(/^#/, '');
  if (!/^[0-9A-Fa-f]{6}$/.test(normalized)) return null;
  const intVal = parseInt(normalized, 16);
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(143, 18, 56, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const transform = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(rgb.r) + 0.7152 * transform(rgb.g) + 0.0722 * transform(rgb.b);
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

export function getReadableForegroundForBg(bgHex: string, darkFallback = '#1C1917'): string {
  const whiteContrast = getContrastRatio('#FFFFFF', bgHex);
  const darkContrast = getContrastRatio(darkFallback, bgHex);
  return whiteContrast >= darkContrast ? '#FFFFFF' : darkFallback;
}

export interface ContrastWarningItem {
  id: string;
  label: string;
  ratio: number;
  required: number;
  foreground: string;
  background: string;
}

export function evaluateGlobalContrastIssues(
  tokens: GlobalColorTokens
): ContrastWarningItem[] {
  const primaryFg = getReadableForegroundForBg(tokens.primary, tokens.text);
  const secondaryFg = getReadableForegroundForBg(tokens.secondary, tokens.text);

  const checks: Array<{
    id: string;
    label: string;
    fg: string;
    bg: string;
    min: number;
  }> = [
    {
      id: 'text-surface',
      label: 'Deep Text on Surface Cards',
      fg: tokens.text,
      bg: tokens.surface,
      min: 4.5,
    },
    {
      id: 'text-bg',
      label: 'Deep Text on Page Background',
      fg: tokens.text,
      bg: tokens.background,
      min: 4.5,
    },
    {
      id: 'muted-surface',
      label: 'Muted Text on Surface Cards',
      fg: tokens.muted,
      bg: tokens.surface,
      min: 4.5,
    },
    {
      id: 'muted-bg',
      label: 'Muted Text on Page Background',
      fg: tokens.muted,
      bg: tokens.background,
      min: 4.5,
    },
    {
      id: 'primary-contrast',
      label: 'Primary Button Label Readability',
      fg: primaryFg,
      bg: tokens.primary,
      min: 4.5,
    },
    {
      id: 'secondary-contrast',
      label: 'Secondary Button Label Readability',
      fg: secondaryFg,
      bg: tokens.secondary,
      min: 4.5,
    },
    {
      id: 'primary-on-surface',
      label: 'Primary Links on Surface Cards',
      fg: tokens.primary,
      bg: tokens.surface,
      min: 3.0,
    },
  ];

  const warnings: ContrastWarningItem[] = [];
  for (const c of checks) {
    const ratio = getContrastRatio(c.fg, c.bg);
    if (ratio < c.min) {
      warnings.push({
        id: c.id,
        label: c.label,
        ratio,
        required: c.min,
        foreground: c.fg,
        background: c.bg,
      });
    }
  }
  return warnings;
}

// -----------------------------------------------------------------------------
// Global CSS Variable Mapping (--app-* and --color-*)
// -----------------------------------------------------------------------------
export function getGlobalButtonRadiusCss(r: GlobalButtonRadius): string {
  if (r === 'none') return '0px';
  if (r === 'sm') return '6px';
  if (r === 'md') return '10px';
  if (r === 'full') return '9999px';
  return '12px';
}

export function getGlobalCardRadiusCss(r: GlobalCardRadius): string {
  if (r === 'none') return '0px';
  if (r === 'md') return '12px';
  if (r === 'lg') return '16px';
  return '22px';
}

export function getGlobalShadowCss(
  intensity: GlobalShadowIntensity,
  textHex: string
): string {
  if (intensity === 'none') return 'none';
  if (intensity === 'elevated') {
    return `0 22px 48px -22px ${hexToRgba(textHex, 0.24)}, 0 4px 12px -4px ${hexToRgba(textHex, 0.08)}`;
  }
  return `0 14px 34px -20px ${hexToRgba(textHex, 0.16)}, 0 2px 6px -2px ${hexToRgba(textHex, 0.05)}`;
}

export function getGlobalBorderWidthCss(style: GlobalBorderStyle): string {
  if (style === 'bold') return '2px';
  return '1px';
}

export function buildGlobalCssVariables(
  config: GlobalAppearanceConfig
): Record<string, string> {
  const c = config.custom_color_tokens;
  const iface = config.interface_settings;
  const typo = config.typography_settings;

  const primaryFg = getReadableForegroundForBg(c.primary, c.text);
  const secondaryFg = getReadableForegroundForBg(c.secondary, c.text);

  const btnBg =
    iface.buttonStyle === 'solid'
      ? c.primary
      : iface.buttonStyle === 'soft'
      ? hexToRgba(c.primary, 0.12)
      : 'transparent';
  const btnText =
    iface.buttonStyle === 'solid' ? primaryFg : c.primary;
  const btnBorder =
    iface.buttonStyle === 'outline'
      ? c.primary
      : iface.buttonStyle === 'soft'
      ? hexToRgba(c.primary, 0.25)
      : c.primary;

  const densityPad =
    iface.density === 'compact'
      ? '0.875rem'
      : iface.density === 'spacious'
      ? '1.65rem'
      : '1.25rem';

  const borderColorResolved =
    iface.borderStyle === 'crisp'
      ? hexToRgba(c.text, 0.2)
      : iface.borderStyle === 'bold'
      ? hexToRgba(c.primary, 0.32)
      : c.border;

  const softAccentHex = normalizeHexColor(
    c.softAccent || '',
    getGlobalThemeDefinition(config.active_theme_id).colors.softAccent || c.accent
  );
  const softAccentFg = getReadableForegroundForBg(softAccentHex, c.text);

  return {
    '--app-theme-id': config.active_theme_id,
    '--app-primary': c.primary,
    '--app-primary-fg': primaryFg,
    '--app-primary-soft': hexToRgba(c.primary, 0.1),
    '--app-secondary': c.secondary,
    '--app-secondary-fg': secondaryFg,
    '--app-secondary-soft': hexToRgba(c.secondary, 0.14),
    '--app-accent': c.accent,
    '--app-accent-soft': hexToRgba(c.accent, 0.16),
    '--app-soft-accent': softAccentHex,
    '--app-soft-accent-fg': softAccentFg,
    '--app-highlight': c.highlight,
    '--app-highlight-soft': hexToRgba(c.highlight, 0.2),
    '--app-christmas-green': c.christmasGreen,
    '--app-background': c.background,
    '--app-surface': c.surface,
    '--app-surface-tint': hexToRgba(c.background, 0.72),
    '--app-nav-bg': hexToRgba(c.background, 0.92),
    '--app-nav-surface': hexToRgba(c.surface, 0.94),
    '--app-scrim': hexToRgba(c.text, 0.56),
    '--app-text': c.text,
    '--app-muted': c.muted,
    '--app-border': borderColorResolved,
    '--app-border-width': getGlobalBorderWidthCss(iface.borderStyle),
    '--app-success': c.success,
    '--app-success-soft': hexToRgba(c.success, 0.12),
    '--app-warning': c.warning,
    '--app-warning-soft': hexToRgba(c.warning, 0.14),
    '--app-error': c.error,
    '--app-error-soft': hexToRgba(c.error, 0.12),
    '--app-heading-font': FONT_FAMILY_MAP[typo.headingFont],
    '--app-body-font': FONT_FAMILY_MAP[typo.bodyFont],
    '--app-btn-radius': getGlobalButtonRadiusCss(iface.buttonRadius),
    '--app-card-radius': getGlobalCardRadiusCss(iface.cardRadius),
    '--app-shadow': getGlobalShadowCss(iface.shadowIntensity, c.text),
    '--app-btn-bg': btnBg,
    '--app-btn-text': btnText,
    '--app-btn-border': btnBorder,
    '--app-density-pad': densityPad,
    // Semantic aliases (--color-*) strictly bound to --app-* (never --calendar-*)
    '--color-primary': c.primary,
    '--color-secondary': c.secondary,
    '--color-accent': c.accent,
    '--color-soft-accent': softAccentHex,
    '--color-highlight': c.highlight,
    '--color-background': c.background,
    '--color-surface': c.surface,
    '--color-text': c.text,
    '--color-muted': c.muted,
    '--color-border': borderColorResolved,
    '--color-success': c.success,
    '--color-warning': c.warning,
    '--color-error': c.error,
  };
}
