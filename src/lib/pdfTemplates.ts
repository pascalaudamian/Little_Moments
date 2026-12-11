import type {
  ExperienceType,
  FontChoice,
  PdfBookExportOptions,
  PdfTemplateCategory,
  PdfTemplateId,
  ResourceType,
} from '../types/calendar.ts';

export type PdfMotifStyle =
  | 'wonderland-ornaments'
  | 'candy-sweets'
  | 'winter-aurora'
  | 'heirloom-scrapbook'
  | 'storybook-sleigh'
  | 'nordic-folk'
  | 'rainbow-clouds'
  | 'woodland-explorer'
  | 'happy-geometric'
  | 'botanical-blooms'
  | 'dreamy-moon'
  | 'storybook-bunting'
  | 'classic-border';

export interface PdfTemplatePalette {
  paper: string;
  secondaryTint: string;
  coverSurface: string;
  ink: string;
  mutedInk: string;
  primaryAccent: string;
  secondaryAccent: string;
  highlightAccent: string;
  frameBg: string;
  frameBorder: string;
  bannerBg: string;
  bannerText: string;
}

export interface PdfBookTemplateDefinition {
  id: PdfTemplateId;
  name: string;
  category: PdfTemplateCategory;
  categoryLabel: string;
  tagline: string;
  description: string;
  styleTags: [string, string, string];
  defaultFont: FontChoice;
  defaultPhotoLayout: PdfBookExportOptions['photoLayout'];
  motif: PdfMotifStyle;
  isDarkCover?: boolean;
  palette: PdfTemplatePalette;
}

export const ADVENT_PDF_TEMPLATES: PdfBookTemplateDefinition[] = [
  {
    id: 'christmas-wonderland',
    name: 'Christmas Wonderland',
    category: 'advent_calendar',
    categoryLabel: 'Advent Calendar',
    tagline: 'Festive ornaments, holly garlands & golden snowflakes',
    description:
      'Classic red, forest green, and champagne gold frames with crisp snowflakes, hanging ornaments, and decorative borders.',
    styleTags: ['Festive Red & Green', 'Gold Borders', 'Snowflakes'],
    defaultFont: 'cormorant',
    defaultPhotoLayout: 'editorial',
    motif: 'wonderland-ornaments',
    palette: {
      paper: '#FDF9F2',
      secondaryTint: '#F4ECE0',
      coverSurface: '#184A32',
      ink: '#241B18',
      mutedInk: '#64544C',
      primaryAccent: '#B51F2E',
      secondaryAccent: '#1B5E3C',
      highlightAccent: '#D4A53E',
      frameBg: '#FFFFFF',
      frameBorder: '#D4A53E',
      bannerBg: '#B51F2E',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'candy-christmas',
    name: 'Candy Christmas',
    category: 'advent_calendar',
    categoryLabel: 'Advent Calendar',
    tagline: 'Peppermint pink, mint, lavender & cheerful holiday sweets',
    description:
      'Playful pastel pink, mint green, and lavender accents paired with striped candy canes, twinkling stars, and sweet ribbons.',
    styleTags: ['Pastel Pink & Mint', 'Candy Stripes', 'Cheerful'],
    defaultFont: 'outfit',
    defaultPhotoLayout: 'editorial',
    motif: 'candy-sweets',
    palette: {
      paper: '#FFF8FB',
      secondaryTint: '#F2FBF8',
      coverSurface: '#FFEAF2',
      ink: '#35222E',
      mutedInk: '#745B6B',
      primaryAccent: '#E35181',
      secondaryAccent: '#48B397',
      highlightAccent: '#9A7AD6',
      frameBg: '#FFFFFF',
      frameBorder: '#F2A3BE',
      bannerBg: '#E35181',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'winter-magic',
    name: 'Winter Magic',
    category: 'advent_calendar',
    categoryLabel: 'Advent Calendar',
    tagline: 'Ice blue aurora skies, snowy hills & silver frost',
    description:
      'Cool glacier blues, turquoise aurora ribbons, crystalline snowflakes, and frosted silver framing for snowy winter memories.',
    styleTags: ['Ice Blue & Silver', 'Snowy Hills', 'Aurora Frost'],
    defaultFont: 'playfair',
    defaultPhotoLayout: 'editorial',
    motif: 'winter-aurora',
    isDarkCover: true,
    palette: {
      paper: '#F4FAFD',
      secondaryTint: '#E5F2F8',
      coverSurface: '#184766',
      ink: '#162C3D',
      mutedInk: '#546E82',
      primaryAccent: '#257AA6',
      secondaryAccent: '#3BAEAC',
      highlightAccent: '#9CC5DC',
      frameBg: '#FFFFFF',
      frameBorder: '#9CC5DC',
      bannerBg: '#257AA6',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'christmas-memories',
    name: 'Christmas Memories',
    category: 'advent_calendar',
    categoryLabel: 'Advent Calendar',
    tagline: 'Burgundy, emerald, warm gold & Polaroid scrapbook keepsake',
    description:
      'Rich burgundy and deep emerald borders with archival ivory pages, gilded photo corners, and heirloom scrapbook styling.',
    styleTags: ['Burgundy & Emerald', 'Scrapbook Corners', 'Warm Gold'],
    defaultFont: 'lora',
    defaultPhotoLayout: 'editorial',
    motif: 'heirloom-scrapbook',
    isDarkCover: true,
    palette: {
      paper: '#FAF5EB',
      secondaryTint: '#F1E8D8',
      coverSurface: '#63162D',
      ink: '#2A1D1B',
      mutedInk: '#6A5852',
      primaryAccent: '#7D1B38',
      secondaryAccent: '#18523A',
      highlightAccent: '#C99A3B',
      frameBg: '#FFFDF9',
      frameBorder: '#C99A3B',
      bannerBg: '#7D1B38',
      bannerText: '#FFFDF9',
    },
  },
  {
    id: 'santas-storybook',
    name: "Santa's Storybook",
    category: 'advent_calendar',
    categoryLabel: 'Advent Calendar',
    tagline: 'Whimsical holiday tales, bells, stars & festive storybook arches',
    description:
      'Warm parchment pages framed in story arches, golden sleigh bells, evergreen silhouettes, and cozy crimson ribbons.',
    styleTags: ['Storybook Arches', 'Crimson & Gold', 'Illustrated'],
    defaultFont: 'fraunces',
    defaultPhotoLayout: 'editorial',
    motif: 'storybook-sleigh',
    palette: {
      paper: '#FFF9EF',
      secondaryTint: '#FDF0DB',
      coverSurface: '#B92927',
      ink: '#2C1D19',
      mutedInk: '#6E584D',
      primaryAccent: '#C32C2A',
      secondaryAccent: '#235E40',
      highlightAccent: '#E09D2C',
      frameBg: '#FFFFFF',
      frameBorder: '#E09D2C',
      bannerBg: '#C32C2A',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'nordic-christmas',
    name: 'Nordic Christmas',
    category: 'advent_calendar',
    categoryLabel: 'Advent Calendar',
    tagline: 'Scandinavian folk stars, warm oat linen & pine motifs',
    description:
      'Warm oatmeal paper, muted cranberry red, forest moss green, and geometric Scandinavian folk diamonds and pine trees.',
    styleTags: ['Scandinavian Linen', 'Folk Stars', 'Natural Wood'],
    defaultFont: 'dm-sans',
    defaultPhotoLayout: 'editorial',
    motif: 'nordic-folk',
    palette: {
      paper: '#F7F1E8',
      secondaryTint: '#EDE3D5',
      coverSurface: '#EDE3D5',
      ink: '#2B2420',
      mutedInk: '#6B5E55',
      primaryAccent: '#A6342E',
      secondaryAccent: '#2E5442',
      highlightAccent: '#BFA282',
      frameBg: '#FCF9F4',
      frameBorder: '#BFA282',
      bannerBg: '#2E5442',
      bannerText: '#FAF7F2',
    },
  },
];

export const BABY_FIRST_YEAR_PDF_TEMPLATES: PdfBookTemplateDefinition[] = [
  {
    id: 'rainbow-baby',
    name: 'Rainbow Baby',
    category: 'baby_first_year',
    categoryLabel: "Baby's First Year",
    tagline: 'Pastel rainbow arches, soft clouds & sunny stars',
    description:
      'Gentle pastel rainbow arcs, fluffy cloud corners, golden stars, and sunlit monthly milestone banners on cloud cream paper.',
    styleTags: ['Pastel Rainbow', 'Clouds & Stars', 'Warm Joy'],
    defaultFont: 'outfit',
    defaultPhotoLayout: 'editorial',
    motif: 'rainbow-clouds',
    palette: {
      paper: '#FFFDF8',
      secondaryTint: '#F4F8FC',
      coverSurface: '#FFF6EE',
      ink: '#312A36',
      mutedInk: '#6D6575',
      primaryAccent: '#E37A70',
      secondaryAccent: '#65B29A',
      highlightAccent: '#E4AC45',
      frameBg: '#FFFFFF',
      frameBorder: '#7BAEDB',
      bannerBg: '#E37A70',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'little-explorer',
    name: 'Little Explorer',
    category: 'baby_first_year',
    categoryLabel: "Baby's First Year",
    tagline: 'Woodland fox, forest leaves & nature milestone trails',
    description:
      'Earthy sage, warm terracotta, and meadow parchment adorned with woodland leaves, evergreen trees, and adorable forest critters.',
    styleTags: ['Woodland Animals', 'Sage & Terracotta', 'Nature Trail'],
    defaultFont: 'fraunces',
    defaultPhotoLayout: 'editorial',
    motif: 'woodland-explorer',
    palette: {
      paper: '#FBF7EF',
      secondaryTint: '#EFF4EA',
      coverSurface: '#EFF4EA',
      ink: '#293026',
      mutedInk: '#626B5C',
      primaryAccent: '#C8683C',
      secondaryAccent: '#3E6E4E',
      highlightAccent: '#C69542',
      frameBg: '#FFFFFF',
      frameBorder: '#8FB08D',
      bannerBg: '#3E6E4E',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'happy-little-days',
    name: 'Happy Little Days',
    category: 'baby_first_year',
    categoryLabel: "Baby's First Year",
    tagline: 'Bold sunny colors, playful shapes & modern editorial energy',
    description:
      'Vibrant marigold, cobalt blue, coral, and mint color-blocked frames with joyful modern typography for lively first-year memories.',
    styleTags: ['Bold & Cheerful', 'Modern Shapes', 'Colorful'],
    defaultFont: 'plus-jakarta',
    defaultPhotoLayout: 'editorial',
    motif: 'happy-geometric',
    palette: {
      paper: '#FFFFFF',
      secondaryTint: '#FFF7E0',
      coverSurface: '#F4B938',
      ink: '#1F2536',
      mutedInk: '#59637A',
      primaryAccent: '#E25A4E',
      secondaryAccent: '#2C6AB4',
      highlightAccent: '#33A27D',
      frameBg: '#FFFFFF',
      frameBorder: '#2C6AB4',
      bannerBg: '#2C6AB4',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'blooming-memories',
    name: 'Blooming Memories',
    category: 'baby_first_year',
    categoryLabel: "Baby's First Year",
    tagline: 'Watercolor blossoms, delicate butterflies & sage petals',
    description:
      'Blush pink, warm peach, and sage botanical petals with fluttering butterflies and romantic floral garlands.',
    styleTags: ['Floral Petals', 'Butterflies', 'Blush & Sage'],
    defaultFont: 'cormorant',
    defaultPhotoLayout: 'editorial',
    motif: 'botanical-blooms',
    palette: {
      paper: '#FFF8FA',
      secondaryTint: '#F8ECF0',
      coverSurface: '#FCEEF2',
      ink: '#36232B',
      mutedInk: '#745B66',
      primaryAccent: '#D66B86',
      secondaryAccent: '#699776',
      highlightAccent: '#EA9D74',
      frameBg: '#FFFFFF',
      frameBorder: '#E7B2C0',
      bannerBg: '#D66B86',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'little-dreamer',
    name: 'Little Dreamer',
    category: 'baby_first_year',
    categoryLabel: "Baby's First Year",
    tagline: 'Crescent moon, starlight lavender & dreamy clouds',
    description:
      'Soft lavender twilight, powder blue, crescent moon illustrations, hanging stars, and soothing dreamlike nursery warmth.',
    styleTags: ['Moon & Stars', 'Soft Lavender', 'Dreamy Nursery'],
    defaultFont: 'playfair',
    defaultPhotoLayout: 'editorial',
    motif: 'dreamy-moon',
    palette: {
      paper: '#FAF9FF',
      secondaryTint: '#EEEBFA',
      coverSurface: '#EAE5FA',
      ink: '#292442',
      mutedInk: '#645E80',
      primaryAccent: '#7564B0',
      secondaryAccent: '#628BC7',
      highlightAccent: '#DBA0B3',
      frameBg: '#FFFFFF',
      frameBorder: '#B9AFDF',
      bannerBg: '#7564B0',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'storybook-adventure',
    name: 'Storybook Adventure',
    category: 'baby_first_year',
    categoryLabel: "Baby's First Year",
    tagline: 'Illustrated picture-book scenes, bunting flags & sunlit hills',
    description:
      'Cheerful picture-book arches, festive bunting flags, warm teal and berry ribbons, and cozy illustrated landscape accents.',
    styleTags: ['Picture Book', 'Bunting Flags', 'Teal & Ochre'],
    defaultFont: 'lora',
    defaultPhotoLayout: 'editorial',
    motif: 'storybook-bunting',
    palette: {
      paper: '#FFFBF2',
      secondaryTint: '#EEF6F7',
      coverSurface: '#E5F2F4',
      ink: '#233136',
      mutedInk: '#5C6C72',
      primaryAccent: '#257B89',
      secondaryAccent: '#C94B6D',
      highlightAccent: '#DF9B31',
      frameBg: '#FFFFFF',
      frameBorder: '#DF9B31',
      bannerBg: '#257B89',
      bannerText: '#FFFFFF',
    },
  },
];

export const CLASSIC_KEEPSAKE_PDF_TEMPLATE: PdfBookTemplateDefinition = {
  id: 'classic-heirloom',
  name: 'Classic Heirloom',
  category: 'keepsake',
  categoryLabel: 'Classic Keepsake',
  tagline: 'Timeless archival ivory with customizable Paper, Ink & Accent',
  description:
    'Preserves the clean minimal archival border with full control over custom Paper, Ink, and Accent color pickers.',
  styleTags: ['Minimal Ivory', 'Custom Palette', 'Archival'],
  defaultFont: 'cormorant',
  defaultPhotoLayout: 'editorial',
  motif: 'classic-border',
  palette: {
    paper: '#FAF7F2',
    secondaryTint: '#F3EDE3',
    coverSurface: '#FAF7F2',
    ink: '#2E2420',
    mutedInk: '#6F635B',
    primaryAccent: '#8F1238',
    secondaryAccent: '#B98C47',
    highlightAccent: '#C4A477',
    frameBg: '#FFFFFF',
    frameBorder: '#E0D9CE',
    bannerBg: '#8F1238',
    bannerText: '#FFFFFF',
  },
};

export const ALL_PDF_TEMPLATES: PdfBookTemplateDefinition[] = [
  ...ADVENT_PDF_TEMPLATES,
  ...BABY_FIRST_YEAR_PDF_TEMPLATES,
  CLASSIC_KEEPSAKE_PDF_TEMPLATE,
];

const TEMPLATE_MAP = new Map<PdfTemplateId, PdfBookTemplateDefinition>(
  ALL_PDF_TEMPLATES.map((t) => [t.id, t])
);

export function getPdfTemplate(id?: string | null): PdfBookTemplateDefinition {
  if (id && TEMPLATE_MAP.has(id as PdfTemplateId)) {
    return TEMPLATE_MAP.get(id as PdfTemplateId)!;
  }
  return CLASSIC_KEEPSAKE_PDF_TEMPLATE;
}

export function getRecommendedPdfCategory(
  resourceType: ResourceType,
  experienceType?: ExperienceType
): PdfTemplateCategory {
  if (resourceType === 'calendar' || experienceType === 'calendar') {
    return 'advent_calendar';
  }
  if (experienceType === 'baby_first_year') {
    return 'baby_first_year';
  }
  return 'keepsake';
}

export function getDefaultPdfTemplateForContext(
  resourceType: ResourceType,
  experienceType?: ExperienceType
): PdfBookTemplateDefinition {
  const category = getRecommendedPdfCategory(resourceType, experienceType);
  if (category === 'advent_calendar') return ADVENT_PDF_TEMPLATES[0];
  if (category === 'baby_first_year') return BABY_FIRST_YEAR_PDF_TEMPLATES[0];
  return CLASSIC_KEEPSAKE_PDF_TEMPLATE;
}

export function getTemplatesForCategory(
  category: PdfTemplateCategory | 'all'
): PdfBookTemplateDefinition[] {
  if (category === 'all') return ALL_PDF_TEMPLATES;
  if (category === 'keepsake') return ALL_PDF_TEMPLATES;
  return ALL_PDF_TEMPLATES.filter((t) => t.category === category);
}
