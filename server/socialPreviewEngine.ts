import crypto from 'node:crypto';
import sharp from 'sharp';

export type SocialPreviewLocale = 'en' | 'ro' | 'es' | 'fr';

export type SocialPreviewCategory =
  | 'generic'
  | 'advent_calendar'
  | 'memory_wall'
  | 'baby_first_year'
  | 'time_capsule'
  | 'wedding'
  | 'birthday';

export const SOCIAL_PREVIEW_WIDTH = 1200;
export const SOCIAL_PREVIEW_HEIGHT = 630;
export const SUPPORTED_PREVIEW_LOCALES: readonly SocialPreviewLocale[] = ['en', 'ro', 'es', 'fr'] as const;

export const OG_LOCALE_BY_LANG: Record<SocialPreviewLocale, string> = {
  en: 'en_US',
  ro: 'ro_RO',
  es: 'es_ES',
  fr: 'fr_FR',
};

export interface CategoryTemplateCopy {
  badge: string;
  title: string;
  description: string;
  imageAlt: string;
  footerTagline: string;
  memoriesLabel: (count: number) => string;
  sealedLabel: string;
}

export interface RichSocialMetadata {
  title: string;
  description: string;
  ogImageUrl: string;
  ogImageSecureUrl: string | null;
  ogImageWidth: number;
  ogImageHeight: number;
  ogImageAlt: string;
  canonicalUrl: string;
  ogType: 'website';
  ogSiteName: 'STORYNORA';
  ogLocale: string;
  ogLocaleAlternates: string[];
  twitterCard: 'summary_large_image';
  locale: SocialPreviewLocale;
  category: SocialPreviewCategory;
  isProtectedOrUnavailable: boolean;
  includeCanonical: boolean;
  cacheVersion: string;
  metaDebuggerUrl: string;
}

export interface CategoryThemePalette {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  primary: string;
  accent: string;
  blush: string;
  ink: string;
  muted: string;
}

const CATEGORY_PALETTES: Record<SocialPreviewCategory, CategoryThemePalette> = {
  generic: {
    bgStart: '#FBF5EE',
    bgMid: '#F5EAE0',
    bgEnd: '#E9D5C5',
    primary: '#7D243B',
    accent: '#B99162',
    blush: '#E9D5C5',
    ink: '#40312F',
    muted: '#6E5A55',
  },
  advent_calendar: {
    bgStart: '#FBF5EE',
    bgMid: '#F6E8DE',
    bgEnd: '#E9D5C5',
    primary: '#7D243B',
    accent: '#B99162',
    blush: '#E4C5B6',
    ink: '#40312F',
    muted: '#6A4E48',
  },
  memory_wall: {
    bgStart: '#FBF5EE',
    bgMid: '#F3EAE1',
    bgEnd: '#E7D6C8',
    primary: '#7D243B',
    accent: '#B99162',
    blush: '#E9D5C5',
    ink: '#40312F',
    muted: '#6C5A55',
  },
  baby_first_year: {
    bgStart: '#FCF8F2',
    bgMid: '#F7EDE3',
    bgEnd: '#EEDCC9',
    primary: '#7D243B',
    accent: '#C49A6C',
    blush: '#EBD9C8',
    ink: '#40312F',
    muted: '#746058',
  },
  time_capsule: {
    bgStart: '#FBF5EE',
    bgMid: '#EFE4D8',
    bgEnd: '#E3D0BD',
    primary: '#7D243B',
    accent: '#B99162',
    blush: '#DEC7B2',
    ink: '#40312F',
    muted: '#65524B',
  },
  wedding: {
    bgStart: '#FDF9F5',
    bgMid: '#F6ECE4',
    bgEnd: '#EBDAD0',
    primary: '#7D243B',
    accent: '#B99162',
    blush: '#E9D5C5',
    ink: '#40312F',
    muted: '#6D5854',
  },
  birthday: {
    bgStart: '#FBF5EE',
    bgMid: '#F8EAE0',
    bgEnd: '#ECD4C1',
    primary: '#7D243B',
    accent: '#B99162',
    blush: '#EBD0BF',
    ink: '#40312F',
    muted: '#6C544E',
  },
};

export const SOCIAL_PREVIEW_TEMPLATES: Record<
  SocialPreviewLocale,
  Record<SocialPreviewCategory, CategoryTemplateCopy>
> = {
  en: {
    generic: {
      badge: 'PRIVATE FAMILY KEEPSAKE',
      title: 'STORYNORA — Your Family. Your Stories. Forever.',
      description:
        'A private digital home for family stories, Advent Calendars, Memory Walls, Baby Milestones, Weddings, and Time Capsules.',
      imageAlt: 'STORYNORA — Private family keepsakes and digital stories',
      footerTagline: 'Your Family. Your Stories. Forever.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'MEMORY' : 'MEMORIES'}`,
      sealedLabel: 'PRIVATE KEEPSAKE',
    },
    advent_calendar: {
      badge: 'ADVENT CALENDAR',
      title: 'Christmas Memories — A Special Countdown',
      description:
        'Create a magical Christmas countdown filled with family photos, personal messages and little surprises. Every day becomes a memory worth keeping.',
      imageAlt: 'STORYNORA Advent Calendar — Christmas Memories countdown card',
      footerTagline: 'Every day becomes a memory worth keeping.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'DOOR' : 'DOORS'} OPEN`,
      sealedLabel: 'SEASONAL COUNTDOWN',
    },
    memory_wall: {
      badge: 'MEMORY WALL',
      title: 'Our Family Memories — STORYNORA',
      description:
        'Bring your favorite family moments together in one beautiful place. Preserve photos, stories and memories that your family can treasure forever.',
      imageAlt: 'STORYNORA Memory Wall — Family photo keepsake collection',
      footerTagline: 'Photos, stories and moments treasured forever.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'MEMORY' : 'MEMORIES'}`,
      sealedLabel: 'FAMILY COLLECTION',
    },
    baby_first_year: {
      badge: "BABY'S FIRST YEAR",
      title: "Baby's First Year — 12 Months of Memories",
      description:
        "Celebrate every little milestone, smile and special moment from your baby's first year. Create a beautiful family keepsake.",
      imageAlt: "STORYNORA Baby's First Year — Twelve months of milestones",
      footerTagline: 'Twelve months of milestones, smiles and love.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'MILESTONE' : 'MILESTONES'}`,
      sealedLabel: 'FIRST YEAR KEEPSAKE',
    },
    time_capsule: {
      badge: 'DIGITAL TIME CAPSULE',
      title: 'A Message for the Future — STORYNORA',
      description:
        'Save heartfelt letters, photos and personal messages for a future moment. Some memories are even more special when they are opened later.',
      imageAlt: 'STORYNORA Digital Time Capsule — A message sealed for the future',
      footerTagline: 'Saved today, treasured when the moment arrives.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'LETTER' : 'LETTERS'}`,
      sealedLabel: 'SEALED CAPSULE',
    },
    wedding: {
      badge: 'WEDDINGS & PREGNANCY',
      title: 'Our Beautiful Beginning — STORYNORA',
      description:
        'Preserve the emotions, photographs and unforgettable moments of your wedding or pregnancy journey in a beautiful digital keepsake.',
      imageAlt: 'STORYNORA Weddings & Pregnancy — Romantic digital keepsake',
      footerTagline: 'Emotions, photographs and unforgettable beginnings.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'MOMENT' : 'MOMENTS'}`,
      sealedLabel: 'KEEPSAKE ALBUM',
    },
    birthday: {
      badge: 'BIRTHDAYS & ANNIVERSARIES',
      title: 'A Celebration Worth Remembering — STORYNORA',
      description:
        'Bring together photos, wishes, messages and special moments to celebrate the people and milestones that matter most.',
      imageAlt: 'STORYNORA Birthdays & Anniversaries — Celebration keepsake',
      footerTagline: 'Photos, wishes and milestones that matter most.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'WISH' : 'WISHES'}`,
      sealedLabel: 'CELEBRATION ALBUM',
    },
  },
  ro: {
    generic: {
      badge: 'AMINTIRE PRIVATĂ DE FAMILIE',
      title: 'STORYNORA — Familia Ta. Poveștile Tale. Pentru Totdeauna.',
      description:
        'Un spațiu digital privat pentru povești de familie, Calendare Advent, Pereți de Amintiri, etapele bebelușului, nunți și Capsule ale Timpului.',
      imageAlt: 'STORYNORA — Amintiri private și povești de familie',
      footerTagline: 'Familia Ta. Poveștile Tale. Pentru Totdeauna.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'AMINTIRE' : 'AMINTIRI'}`,
      sealedLabel: 'AMINTIRE PRIVATĂ',
    },
    advent_calendar: {
      badge: 'CALENDAR ADVENT',
      title: 'Amintiri de Crăciun — O Numărătoare Specială',
      description:
        'Creează o numărătoare magică de Crăciun plină de fotografii de familie, mesaje personale și mici surprize. Fiecare zi devine o amintire de păstrat.',
      imageAlt: 'STORYNORA Calendar Advent — Amintiri de Crăciun',
      footerTagline: 'Fiecare zi devine o amintire de păstrat.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'ZI DESCHISĂ' : 'ZILE DESCHISE'}`,
      sealedLabel: 'NUMĂRĂTOARE DE CRĂCIUN',
    },
    memory_wall: {
      badge: 'PERETE DE AMINTIRI',
      title: 'Amintirile Familiei Noastre — STORYNORA',
      description:
        'Adună cele mai dragi momente ale familiei într-un singur loc frumos. Păstrează fotografii, povești și amintiri prețioase pentru totdeauna.',
      imageAlt: 'STORYNORA Perete de Amintiri — Colecție de fotografii de familie',
      footerTagline: 'Fotografii, povești și momente păstrate pentru totdeauna.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'AMINTIRE' : 'AMINTIRI'}`,
      sealedLabel: 'COLECȚIE DE FAMILIE',
    },
    baby_first_year: {
      badge: 'PRIMUL AN AL BEBELUȘULUI',
      title: 'Primul An al Bebelușului — 12 Luni de Amintiri',
      description:
        'Sărbătorește fiecare mică etapă, zâmbet și moment special din primul an al bebelușului. Creează o amintire minunată de familie.',
      imageAlt: 'STORYNORA Primul An al Bebelușului — 12 luni de etape',
      footerTagline: 'Douăsprezece luni de etape, zâmbete și iubire.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'ETAPĂ' : 'ETAPE'}`,
      sealedLabel: 'JURNALUL PRIMULUI AN',
    },
    time_capsule: {
      badge: 'CAPSULĂ A TIMPULUI',
      title: 'Un Mesaj pentru Viitor — STORYNORA',
      description:
        'Păstrează scrisori din suflet, fotografii și mesaje personale pentru un moment viitor. Unele amintiri devin și mai speciale când sunt deschise mai târziu.',
      imageAlt: 'STORYNORA Capsulă a Timpului — Un mesaj sigilat pentru viitor',
      footerTagline: 'Păstrat azi, prețuit când vine momentul potrivit.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'SCRISOARE' : 'SCRISORI'}`,
      sealedLabel: 'CAPSULĂ SIGILATĂ',
    },
    wedding: {
      badge: 'NUNȚI & SARCINĂ',
      title: 'Frumosul Nostru Început — STORYNORA',
      description:
        'Păstrează emoțiile, fotografiile și momentele de neuitat ale nunții sau sarcinii tale într-un album digital elegant.',
      imageAlt: 'STORYNORA Nunți & Sarcină — Album digital romantic',
      footerTagline: 'Emoții, fotografii și începuturi de neuitat.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'MOMENT' : 'MOMENTE'}`,
      sealedLabel: 'ALBUM DE AMINTIRI',
    },
    birthday: {
      badge: 'ANIVERSĂRI & SĂRBĂTORI',
      title: 'O Sărbătoare de Neuitat — STORYNORA',
      description:
        'Reunește fotografii, urări, mesaje și momente speciale pentru a sărbători oamenii și etapele care contează cel mai mult.',
      imageAlt: 'STORYNORA Aniversări — Album de sărbătoare',
      footerTagline: 'Fotografii, urări și etape care contează.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'URARE' : 'URĂRI'}`,
      sealedLabel: 'ALBUM ANIVERSAR',
    },
  },
  es: {
    generic: {
      badge: 'RECUERDO FAMILIAR PRIVADO',
      title: 'STORYNORA — Tu Familia. Tus Historias. Para Siempre.',
      description:
        'Un hogar digital privado para historias familiares, Calendarios de Adviento, Muros de Recuerdos, hitos del bebé, bodas y Cápsulas del Tiempo.',
      imageAlt: 'STORYNORA — Recuerdos familiares privados e historias digitales',
      footerTagline: 'Tu Familia. Tus Historias. Para Siempre.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'RECUERDO' : 'RECUERDOS'}`,
      sealedLabel: 'RECUERDO PRIVADO',
    },
    advent_calendar: {
      badge: 'CALENDARIO DE ADVIENTO',
      title: 'Recuerdos de Navidad — Una Cuenta Atrás Especial',
      description:
        'Crea una mágica cuenta atrás navideña llena de fotos familiares, mensajes personales y pequeñas sorpresas. Cada día se convierte en un recuerdo inolvidable.',
      imageAlt: 'STORYNORA Calendario de Adviento — Recuerdos de Navidad',
      footerTagline: 'Cada día se convierte en un recuerdo para guardar.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'DÍA ABIERTO' : 'DÍAS ABIERTOS'}`,
      sealedLabel: 'CUENTA ATRÁS NAVIDEÑA',
    },
    memory_wall: {
      badge: 'MURO DE RECUERDOS',
      title: 'Nuestros Recuerdos Familiares — STORYNORA',
      description:
        'Reúne tus momentos familiares favoritos en un solo lugar especial. Conserva fotos, historias y recuerdos que tu familia atesorará para siempre.',
      imageAlt: 'STORYNORA Muro de Recuerdos — Colección de fotos familiares',
      footerTagline: 'Fotos, historias y momentos guardados para siempre.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'RECUERDO' : 'RECUERDOS'}`,
      sealedLabel: 'COLECCIÓN FAMILIAR',
    },
    baby_first_year: {
      badge: 'PRIMER AÑO DEL BEBÉ',
      title: 'Primer Año del Bebé — 12 Meses de Recuerdos',
      description:
        'Celebra cada pequeño logro, sonrisa y momento especial del primer año de tu bebé. Crea un hermoso recuerdo familiar.',
      imageAlt: 'STORYNORA Primer Año del Bebé — 12 meses de recuerdos',
      footerTagline: 'Doce meses de logros, sonrisas y amor.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'LOGRO' : 'LOGROS'}`,
      sealedLabel: 'ÁLBUM DEL PRIMER AÑO',
    },
    time_capsule: {
      badge: 'CÁPSULA DEL TIEMPO',
      title: 'Un Mensaje para el Futuro — STORYNORA',
      description:
        'Guarda cartas sinceras, fotos y mensajes personales para un momento futuro. Algunos recuerdos son aún más especiales cuando se abren más tarde.',
      imageAlt: 'STORYNORA Cápsula del Tiempo — Un mensaje sellado para el futuro',
      footerTagline: 'Guardado hoy, atesorado cuando llegue el momento.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'CARTA' : 'CARTAS'}`,
      sealedLabel: 'CÁPSULA SELLADA',
    },
    wedding: {
      badge: 'BODAS Y EMBARAZO',
      title: 'Nuestro Hermoso Comienzo — STORYNORA',
      description:
        'Preserva las emociones, fotografías y momentos inolvidables de tu boda o embarazo en un hermoso recuerdo digital.',
      imageAlt: 'STORYNORA Bodas y Embarazo — Recuerdo digital romántico',
      footerTagline: 'Emociones, fotografías y comienzos inolvidables.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'MOMENTO' : 'MOMENTOS'}`,
      sealedLabel: 'ÁLBUM DE RECUERDOS',
    },
    birthday: {
      badge: 'CUMPLEAÑOS Y ANIVERSARIOS',
      title: 'Una Celebración para Recordar — STORYNORA',
      description:
        'Reúne fotos, deseos, mensajes y momentos especiales para celebrar a las personas y etapas que más importan.',
      imageAlt: 'STORYNORA Cumpleaños y Aniversarios — Álbum de celebración',
      footerTagline: 'Fotos, deseos y momentos que más importan.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'DESEO' : 'DESEOS'}`,
      sealedLabel: 'ÁLBUM DE CELEBRACIÓN',
    },
  },
  fr: {
    generic: {
      badge: 'SOUVENIR FAMILIAL PRIVÉ',
      title: 'STORYNORA — Votre Famille. Vos Histoires. Pour Toujours.',
      description:
        "Un espace numérique privé pour les histoires de famille, Calendriers de l'Avent, Murs de Souvenirs, étapes de bébé, mariages et Capsules Temporelles.",
      imageAlt: 'STORYNORA — Souvenirs familiaux privés et histoires numériques',
      footerTagline: 'Votre Famille. Vos Histoires. Pour Toujours.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'SOUVENIR' : 'SOUVENIRS'}`,
      sealedLabel: 'SOUVENIR PRIVÉ',
    },
    advent_calendar: {
      badge: "CALENDRIER DE L'AVENT",
      title: 'Souvenirs de Noël — Un Compte à Rebours Spécial',
      description:
        "Créez un compte à rebours magique de Noël rempli de photos de famille, de messages personnels et de petites surprises. Chaque jour devient un souvenir précieux.",
      imageAlt: "STORYNORA Calendrier de l'Avent — Souvenirs de Noël",
      footerTagline: 'Chaque jour devient un souvenir à conserver.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'JOUR OUVERT' : 'JOURS OUVERTS'}`,
      sealedLabel: 'COMPTE À REBOURS DE NOËL',
    },
    memory_wall: {
      badge: 'MUR DE SOUVENIRS',
      title: 'Nos Souvenirs de Famille — STORYNORA',
      description:
        'Rassemblez vos moments de famille préférés dans un bel espace unique. Préservez photos, récits et souvenirs pour toujours.',
      imageAlt: 'STORYNORA Mur de Souvenirs — Collection photo de famille',
      footerTagline: 'Photos, récits et instants précieux pour toujours.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'SOUVENIR' : 'SOUVENIRS'}`,
      sealedLabel: 'COLLECTION FAMILIALE',
    },
    baby_first_year: {
      badge: 'PREMIÈRE ANNÉE DE BÉBÉ',
      title: 'Première Année de Bébé — 12 Mois de Souvenirs',
      description:
        "Célébrez chaque petite étape, sourire et instant précieux de la première année de votre bébé. Créez un magnifique souvenir de famille.",
      imageAlt: 'STORYNORA Première Année de Bébé — 12 mois de souvenirs',
      footerTagline: "Douze mois d'étapes, de sourires et d'amour.",
      memoriesLabel: (n) => `${n} ${n === 1 ? 'ÉTAPE' : 'ÉTAPES'}`,
      sealedLabel: 'ALBUM DE PREMIÈRE ANNÉE',
    },
    time_capsule: {
      badge: 'CAPSULE TEMPORELLE',
      title: 'Un Message pour le Futur — STORYNORA',
      description:
        "Conservez lettres sincères, photos et messages personnels pour un moment futur. Certains souvenirs sont encore plus précieux lorsqu'ils s'ouvrent plus tard.",
      imageAlt: 'STORYNORA Capsule Temporelle — Un message scellé pour le futur',
      footerTagline: 'Gardé aujourd’hui, chéri le moment venu.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'LETTRE' : 'LETTRES'}`,
      sealedLabel: 'CAPSULE SCELLÉE',
    },
    wedding: {
      badge: 'MARIAGES & GROSSESSE',
      title: 'Notre Beau Début — STORYNORA',
      description:
        'Préservez les émotions, photographies et instants inoubliables de votre mariage ou grossesse dans un élégant album numérique.',
      imageAlt: 'STORYNORA Mariages & Grossesse — Album numérique romantique',
      footerTagline: 'Émotions, photos et débuts inoubliables.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'INSTANT' : 'INSTANTS'}`,
      sealedLabel: 'ALBUM SOUVENIR',
    },
    birthday: {
      badge: 'ANNIVERSAIRES & CÉLÉBRATIONS',
      title: 'Une Célébration Inoubliable — STORYNORA',
      description:
        'Réunissez photos, vœux, messages et instants précieux pour célébrer les personnes et les étapes qui comptent le plus.',
      imageAlt: 'STORYNORA Anniversaires — Album de célébration',
      footerTagline: 'Photos, vœux et étapes qui comptent le plus.',
      memoriesLabel: (n) => `${n} ${n === 1 ? 'VŒU' : 'VŒUX'}`,
      sealedLabel: 'ALBUM DE FÊTE',
    },
  },
};

export function normalizePreviewLocale(raw: unknown): SocialPreviewLocale | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase().slice(0, 5);
  if (clean === 'en' || clean.startsWith('en-') || clean.startsWith('en_')) return 'en';
  if (clean === 'ro' || clean.startsWith('ro-') || clean.startsWith('ro_')) return 'ro';
  if (clean === 'es' || clean.startsWith('es-') || clean.startsWith('es_')) return 'es';
  if (clean === 'fr' || clean.startsWith('fr-') || clean.startsWith('fr_')) return 'fr';
  return null;
}

export function resolveShareLocale(opts: {
  explicitLocale?: string | null;
  queryLang?: string | null;
  acceptLanguage?: string | null;
}): SocialPreviewLocale {
  // Priority 1: Explicit saved resource/share language
  const explicit = normalizePreviewLocale(opts.explicitLocale);
  if (explicit) return explicit;

  // Priority 2: Public page URL locale (?lang=)
  const query = normalizePreviewLocale(opts.queryLang);
  if (query) return query;

  // Priority 3: Request Accept-Language header
  if (typeof opts.acceptLanguage === 'string' && opts.acceptLanguage.trim()) {
    const parts = opts.acceptLanguage.split(',');
    for (const part of parts) {
      const tag = part.split(';')[0]?.trim();
      const matched = normalizePreviewLocale(tag);
      if (matched) return matched;
    }
  }

  // Priority 4: English fallback
  return 'en';
}

export function mapSubtypeToCategory(subtype?: string | null): SocialPreviewCategory {
  const clean = String(subtype || '').trim().toLowerCase();
  switch (clean) {
    case 'calendar':
    case 'advent':
    case 'advent_calendar':
    case 'advent-calendar':
      return 'advent_calendar';
    case 'memory_wall':
    case 'memory-wall':
    case 'school_day':
      return 'memory_wall';
    case 'baby_first_year':
    case 'babys-first-year':
    case 'baby':
      return 'baby_first_year';
    case 'time_capsule':
    case 'time-capsule':
      return 'time_capsule';
    case 'wedding':
    case 'weddings':
    case 'weddings-pregnancy':
    case 'pregnancy':
      return 'wedding';
    case 'birthday':
    case 'birthdays':
    case 'birthdays-anniversaries':
    case 'anniversary':
    case 'celebration':
      return 'birthday';
    default:
      return 'generic';
  }
}

export function mapDemoSlugToCategory(slug?: string | null): SocialPreviewCategory | null {
  const clean = String(slug || '').trim().toLowerCase();
  switch (clean) {
    case 'advent-calendar':
      return 'advent_calendar';
    case 'memory-wall':
      return 'memory_wall';
    case 'babys-first-year':
      return 'baby_first_year';
    case 'time-capsule':
      return 'time_capsule';
    case 'weddings-pregnancy':
      return 'wedding';
    case 'birthdays-anniversaries':
      return 'birthday';
    default:
      return null;
  }
}

export function buildCategoryTemplateCopy(
  category: SocialPreviewCategory,
  locale: SocialPreviewLocale
): CategoryTemplateCopy {
  return SOCIAL_PREVIEW_TEMPLATES[locale]?.[category] || SOCIAL_PREVIEW_TEMPLATES.en[category];
}

export function buildMetaDebuggerUrl(targetUrl: string): string {
  return `https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(targetUrl)}`;
}

export function buildRichMetadata(params: {
  title: string;
  description: string;
  ogImageUrl: string;
  ogImageAlt: string;
  canonicalUrl: string;
  locale: SocialPreviewLocale;
  category: SocialPreviewCategory;
  isProtectedOrUnavailable: boolean;
  includeCanonical?: boolean;
  cacheVersion?: string;
}): RichSocialMetadata {
  const ogLocale = OG_LOCALE_BY_LANG[params.locale] || 'en_US';
  const alternates = SUPPORTED_PREVIEW_LOCALES.filter((l) => l !== params.locale).map(
    (l) => OG_LOCALE_BY_LANG[l]
  );
  const ogImageSecureUrl = params.ogImageUrl.startsWith('https://') ? params.ogImageUrl : null;
  return {
    title: params.title.slice(0, 140),
    description: params.description.slice(0, 260),
    ogImageUrl: params.ogImageUrl,
    ogImageSecureUrl,
    ogImageWidth: SOCIAL_PREVIEW_WIDTH,
    ogImageHeight: SOCIAL_PREVIEW_HEIGHT,
    ogImageAlt: params.ogImageAlt.slice(0, 180),
    canonicalUrl: params.canonicalUrl,
    ogType: 'website',
    ogSiteName: 'STORYNORA',
    ogLocale,
    ogLocaleAlternates: alternates,
    twitterCard: 'summary_large_image',
    locale: params.locale,
    category: params.category,
    isProtectedOrUnavailable: params.isProtectedOrUnavailable,
    includeCanonical: params.includeCanonical !== false,
    cacheVersion: params.cacheVersion || 'v1',
    metaDebuggerUrl: buildMetaDebuggerUrl(params.canonicalUrl),
  };
}

export function buildGenericProtectedMetadata(
  baseOrigin: string,
  canonicalUrl: string,
  locale: SocialPreviewLocale
): RichSocialMetadata {
  const cleanOrigin = baseOrigin.replace(/\/+$/, '');
  const title =
    locale === 'ro'
      ? 'Amintire Privată de Familie · STORYNORA'
      : locale === 'es'
      ? 'Recuerdo Familiar Privado · STORYNORA'
      : locale === 'fr'
      ? 'Souvenir Familial Privé · STORYNORA'
      : 'Private Family Keepsake · STORYNORA';
  const description =
    locale === 'ro'
      ? 'O amintire privată păstrată în siguranță cu STORYNORA. Deschide acest link pentru a o vizualiza sau debloca.'
      : locale === 'es'
      ? 'Un recuerdo familiar privado protegido en STORYNORA. Abre este enlace para verlo o desbloquearlo.'
      : locale === 'fr'
      ? 'Un souvenir familial privé préservé avec STORYNORA. Ouvrez ce lien pour le consulter ou le déverrouiller.'
      : 'A private family memory preserved with STORYNORA. Open this keepsake link to view or unlock.';
  const ogImageUrl = `${cleanOrigin}/api/social-preview/category/generic.png?lang=${locale}`;
  return buildRichMetadata({
    title,
    description,
    ogImageUrl,
    ogImageAlt: SOCIAL_PREVIEW_TEMPLATES[locale].generic.imageAlt,
    canonicalUrl,
    locale,
    category: 'generic',
    isProtectedOrUnavailable: true,
    includeCanonical: false,
    cacheVersion: 'protected',
  });
}

export function buildPublicCategoryMetadata(
  baseOrigin: string,
  pathname: string,
  category: SocialPreviewCategory,
  locale: SocialPreviewLocale
): RichSocialMetadata {
  const cleanOrigin = baseOrigin.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const canonicalUrl = `${cleanOrigin}${cleanPath}${locale !== 'en' ? `?lang=${locale}` : ''}`;
  const tpl = buildCategoryTemplateCopy(category, locale);
  const ogImageUrl = `${cleanOrigin}/api/social-preview/category/${category}.png?lang=${locale}`;
  return buildRichMetadata({
    title: tpl.title,
    description: tpl.description,
    ogImageUrl,
    ogImageAlt: tpl.imageAlt,
    canonicalUrl,
    locale,
    category,
    isProtectedOrUnavailable: false,
    includeCanonical: true,
    cacheVersion: `${category}-${locale}`,
  });
}

export function computeMetadataCacheVersion(parts: Array<string | number | boolean | null | undefined>): string {
  return crypto
    .createHash('sha256')
    .update(parts.map((p) => String(p ?? '')).join('|'))
    .digest('hex')
    .slice(0, 10);
}

// -----------------------------------------------------------------------------
// Bounded In-Memory LRU Cache for Rendered 1200x630 PNG Social Preview Cards
// -----------------------------------------------------------------------------
const MAX_OG_CACHE_ENTRIES = 80;
const ogImageCache = new Map<string, { buffer: Buffer; shareId?: string }>();

function getCachedOg(key: string): Buffer | null {
  const entry = ogImageCache.get(key);
  if (!entry) return null;
  ogImageCache.delete(key);
  ogImageCache.set(key, entry);
  return entry.buffer;
}

function setCachedOg(key: string, buffer: Buffer, shareId?: string): void {
  if (ogImageCache.has(key)) {
    ogImageCache.delete(key);
  }
  while (ogImageCache.size >= MAX_OG_CACHE_ENTRIES) {
    const oldestKey = ogImageCache.keys().next().value;
    if (!oldestKey) break;
    ogImageCache.delete(oldestKey);
  }
  ogImageCache.set(key, { buffer, shareId });
}

export function invalidateShareOgCache(shareId?: string): void {
  if (!shareId) {
    ogImageCache.clear();
    return;
  }
  for (const [k, v] of ogImageCache.entries()) {
    if (v.shareId === shareId || k.startsWith(`share:${shareId}:`)) {
      ogImageCache.delete(k);
    }
  }
}

// -----------------------------------------------------------------------------
// Editorial SVG + Sharp 1200×630 Artwork Renderer
// -----------------------------------------------------------------------------
function escapeXml(input: string): string {
  return String(input || '').replace(/[<>&"']/g, (ch) => {
    switch (ch) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case '"':
        return '&quot;';
      case "'":
        return '&apos;';
      default:
        return ch;
    }
  });
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, maxChars - 1).trimEnd()}…` : last;
        return lines;
      }
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function buildCategoryMotifSvg(category: SocialPreviewCategory, p: CategoryThemePalette, cx: number, cy: number): string {
  switch (category) {
    case 'advent_calendar':
      return `
        <g transform="translate(${cx}, ${cy})" opacity="0.28" stroke="${p.accent}" fill="none" stroke-width="2">
          <circle cx="0" cy="0" r="110" stroke-dasharray="6 8"/>
          <path d="M0 -95 L0 95 M-95 0 L95 0 M-67 -67 L67 67 M-67 67 L67 -67"/>
          <path d="M0 -60 L14 -14 L60 0 L14 14 L0 60 L-14 14 L-60 0 L-14 -14 Z" fill="${p.primary}" fill-opacity="0.12" stroke="${p.primary}"/>
        </g>`;
    case 'memory_wall':
      return `
        <g transform="translate(${cx}, ${cy})" opacity="0.32">
          <rect x="-110" y="-90" width="125" height="145" rx="8" fill="#FFFFFF" stroke="${p.accent}" stroke-width="2" transform="rotate(-8)"/>
          <rect x="-98" y="-76" width="101" height="96" rx="4" fill="${p.blush}" transform="rotate(-8)"/>
          <rect x="-5" y="-65" width="125" height="145" rx="8" fill="#FFFFFF" stroke="${p.accent}" stroke-width="2" transform="rotate(7)"/>
          <rect x="7" y="-51" width="101" height="96" rx="4" fill="${p.primary}" fill-opacity="0.18" transform="rotate(7)"/>
        </g>`;
    case 'baby_first_year':
      return `
        <g transform="translate(${cx}, ${cy})" opacity="0.34">
          <circle cx="0" cy="0" r="92" fill="${p.blush}" fill-opacity="0.55" stroke="${p.accent}" stroke-width="1.5"/>
          <path d="M-12 -52 A46 46 0 1 0 42 18 A36 36 0 1 1 -12 -52 Z" fill="${p.accent}" fill-opacity="0.55"/>
          <circle cx="48" cy="-42" r="5" fill="${p.primary}" fill-opacity="0.55"/>
          <circle cx="-54" cy="36" r="4" fill="${p.accent}"/>
          <circle cx="32" cy="54" r="3.5" fill="${p.primary}" fill-opacity="0.45"/>
        </g>`;
    case 'time_capsule':
      return `
        <g transform="translate(${cx}, ${cy})" opacity="0.34">
          <rect x="-105" y="-68" width="210" height="136" rx="14" fill="#FFFFFF" fill-opacity="0.82" stroke="${p.accent}" stroke-width="2"/>
          <path d="M-105 -56 L0 18 L105 -56" fill="none" stroke="${p.accent}" stroke-width="2"/>
          <circle cx="0" cy="18" r="24" fill="${p.primary}" fill-opacity="0.85"/>
          <circle cx="0" cy="18" r="16" fill="none" stroke="#FBF5EE" stroke-width="1.5"/>
        </g>`;
    case 'wedding':
      return `
        <g transform="translate(${cx}, ${cy})" opacity="0.32" fill="none" stroke="${p.accent}" stroke-width="3">
          <circle cx="-30" cy="0" r="62"/>
          <circle cx="30" cy="0" r="62" stroke="${p.primary}" stroke-opacity="0.65"/>
          <path d="M-105 90 Q0 45 105 90" stroke-width="1.5"/>
          <circle cx="0" cy="-62" r="5" fill="${p.accent}" stroke="none"/>
        </g>`;
    case 'birthday':
      return `
        <g transform="translate(${cx}, ${cy})" opacity="0.32">
          <circle cx="0" cy="0" r="88" fill="none" stroke="${p.accent}" stroke-width="1.5" stroke-dasharray="5 9"/>
          <path d="M0 -72 L10 -18 L64 -24 L18 6 L44 58 L0 24 L-44 58 L-18 6 L-64 -24 L-10 -18 Z" fill="${p.accent}" fill-opacity="0.28" stroke="${p.primary}" stroke-width="1.5"/>
          <circle cx="-68" cy="-54" r="6" fill="${p.primary}" fill-opacity="0.45"/>
          <circle cx="72" cy="40" r="5" fill="${p.accent}"/>
        </g>`;
    default:
      return `
        <g transform="translate(${cx}, ${cy})" opacity="0.25" fill="none" stroke="${p.accent}" stroke-width="1.8">
          <circle cx="0" cy="0" r="95"/>
          <circle cx="0" cy="0" r="65" stroke-dasharray="4 8"/>
          <path d="M0 -42 L10 -10 L42 0 L10 10 L0 42 L-10 10 L-42 0 L-10 -10 Z" fill="${p.primary}" fill-opacity="0.16" stroke="${p.primary}"/>
        </g>`;
  }
}

export async function renderCategoryPreviewPng(
  category: SocialPreviewCategory,
  locale: SocialPreviewLocale
): Promise<Buffer> {
  const cacheKey = `cat:${category}:${locale}`;
  const hit = getCachedOg(cacheKey);
  if (hit) return hit;

  const palette = CATEGORY_PALETTES[category];
  const tpl = buildCategoryTemplateCopy(category, locale);
  const titleLines = wrapLines(tpl.title, 28, 3);
  const descLines = wrapLines(tpl.description, 48, 3);

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="92" y="${250 + idx * 62}" font-family="Cormorant Garamond, Georgia, serif" font-size="54" font-weight="600" fill="${palette.ink}">${escapeXml(line)}</text>`
    )
    .join('');

  const descStartY = 266 + titleLines.length * 62;
  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="92" y="${descStartY + idx * 32}" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="22" fill="${palette.muted}">${escapeXml(line)}</text>`
    )
    .join('');

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${palette.bgStart}"/>
          <stop offset="56%" stop-color="${palette.bgMid}"/>
          <stop offset="100%" stop-color="${palette.bgEnd}"/>
        </linearGradient>
        <radialGradient id="glow" cx="0.82" cy="0.45" r="0.45">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.65"/>
          <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1200" height="630" fill="url(#bg)"/>
      <rect width="1200" height="630" fill="url(#glow)"/>
      <rect x="34" y="34" width="1132" height="562" rx="28" fill="none" stroke="${palette.accent}" stroke-opacity="0.52" stroke-width="2"/>
      <rect x="46" y="46" width="1108" height="538" rx="22" fill="none" stroke="${palette.primary}" stroke-opacity="0.14" stroke-width="1"/>
      ${buildCategoryMotifSvg(category, palette, 965, 305)}
      <text x="92" y="128" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="16" font-weight="600" letter-spacing="4" fill="${palette.primary}">${escapeXml(tpl.badge)}</text>
      <line x1="92" y1="150" x2="210" y2="150" stroke="${palette.accent}" stroke-width="2"/>
      ${titleSvg}
      ${descSvg}
      <line x1="92" y1="504" x2="1108" y2="504" stroke="${palette.accent}" stroke-opacity="0.4" stroke-width="1.5"/>
      <text x="92" y="550" font-family="Cormorant Garamond, Georgia, serif" font-size="26" font-weight="600" letter-spacing="6" fill="${palette.primary}">STORYNORA</text>
      <text x="1108" y="548" text-anchor="end" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="17" fill="${palette.muted}">${escapeXml(tpl.footerTagline)}</text>
    </svg>
  `;

  const buf = await sharp(Buffer.from(svg))
    .resize(SOCIAL_PREVIEW_WIDTH, SOCIAL_PREVIEW_HEIGHT)
    .png({ compressionLevel: 8 })
    .toBuffer();

  setCachedOg(cacheKey, buf);
  return buf;
}

export async function renderDynamicSharePreviewPng(params: {
  cacheKey: string;
  shareId: string;
  category: SocialPreviewCategory;
  locale: SocialPreviewLocale;
  title: string;
  subtitle: string;
  badgeText?: string;
  footerRightText: string;
  coverBytes?: Buffer | null;
}): Promise<Buffer> {
  const hit = getCachedOg(params.cacheKey);
  if (hit) return hit;

  const palette = CATEGORY_PALETTES[params.category];
  const tpl = buildCategoryTemplateCopy(params.category, params.locale);
  const badge = (params.badgeText || tpl.badge).toUpperCase();

  if (params.coverBytes && params.coverBytes.length > 0) {
    try {
      const preparedPhoto = await sharp(params.coverBytes)
        .rotate()
        .resize(496, 496, { fit: 'cover', position: 'attention' })
        .composite([
          {
            input: Buffer.from(
              '<svg width="496" height="496" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="496" height="496" rx="22" ry="22" fill="#FFFFFF"/></svg>'
            ),
            blend: 'dest-in',
          },
        ])
        .png()
        .toBuffer();

      const titleLines = wrapLines(params.title, 20, 3);
      const subLines = wrapLines(params.subtitle, 34, 3);

      const titleSvg = titleLines
        .map(
          (line, idx) =>
            `<text x="618" y="${224 + idx * 58}" font-family="Cormorant Garamond, Georgia, serif" font-size="49" font-weight="600" fill="${palette.ink}">${escapeXml(line)}</text>`
        )
        .join('');

      const subStartY = 242 + titleLines.length * 58;
      const subSvg = subLines
        .map(
          (line, idx) =>
            `<text x="618" y="${subStartY + idx * 30}" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="21" fill="${palette.muted}">${escapeXml(line)}</text>`
        )
        .join('');

      const layoutSvg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
          <defs>
            <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="${palette.bgStart}"/>
              <stop offset="60%" stop-color="${palette.bgMid}"/>
              <stop offset="100%" stop-color="${palette.bgEnd}"/>
            </linearGradient>
          </defs>
          <rect width="1200" height="630" fill="url(#bg)"/>
          <rect x="30" y="30" width="1140" height="570" rx="28" fill="none" stroke="${palette.accent}" stroke-opacity="0.48" stroke-width="2"/>
          <rect x="64" y="64" width="504" height="504" rx="24" fill="#FFFFFF" fill-opacity="0.92" stroke="${palette.accent}" stroke-opacity="0.45" stroke-width="1.5"/>
          <text x="618" y="128" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="16" font-weight="600" letter-spacing="4" fill="${palette.primary}">${escapeXml(badge)}</text>
          <line x1="618" y1="148" x2="720" y2="148" stroke="${palette.accent}" stroke-width="2"/>
          ${titleSvg}
          ${subSvg}
          <line x1="618" y1="490" x2="1110" y2="490" stroke="${palette.accent}" stroke-opacity="0.42" stroke-width="1.5"/>
          <text x="618" y="538" font-family="Cormorant Garamond, Georgia, serif" font-size="26" font-weight="600" letter-spacing="5" fill="${palette.primary}">STORYNORA</text>
          <text x="1110" y="536" text-anchor="end" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="15" font-weight="600" letter-spacing="2" fill="${palette.muted}">${escapeXml(params.footerRightText)}</text>
        </svg>
      `;

      const buf = await sharp(Buffer.from(layoutSvg))
        .composite([{ input: preparedPhoto, left: 68, top: 68 }])
        .png({ compressionLevel: 8 })
        .toBuffer();

      setCachedOg(params.cacheKey, buf, params.shareId);
      return buf;
    } catch {
      // Fall through cleanly to editorial typographic card without crashing crawler responses
    }
  }

  const titleLines = wrapLines(params.title, 28, 3);
  const subLines = wrapLines(params.subtitle, 46, 3);

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="92" y="${248 + idx * 62}" font-family="Cormorant Garamond, Georgia, serif" font-size="54" font-weight="600" fill="${palette.ink}">${escapeXml(line)}</text>`
    )
    .join('');

  const subStartY = 266 + titleLines.length * 62;
  const subSvg = subLines
    .map(
      (line, idx) =>
        `<text x="92" y="${subStartY + idx * 32}" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="22" fill="${palette.muted}">${escapeXml(line)}</text>`
    )
    .join('');

  const typographicSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
      <defs>
        <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${palette.bgStart}"/>
          <stop offset="56%" stop-color="${palette.bgMid}"/>
          <stop offset="100%" stop-color="${palette.bgEnd}"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="630" fill="url(#bg2)"/>
      <rect x="34" y="34" width="1132" height="562" rx="28" fill="none" stroke="${palette.accent}" stroke-opacity="0.52" stroke-width="2"/>
      ${buildCategoryMotifSvg(params.category, palette, 965, 305)}
      <text x="92" y="128" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="16" font-weight="600" letter-spacing="4" fill="${palette.primary}">${escapeXml(badge)}</text>
      <line x1="92" y1="150" x2="210" y2="150" stroke="${palette.accent}" stroke-width="2"/>
      ${titleSvg}
      ${subSvg}
      <line x1="92" y1="504" x2="1108" y2="504" stroke="${palette.accent}" stroke-opacity="0.4" stroke-width="1.5"/>
      <text x="92" y="550" font-family="Cormorant Garamond, Georgia, serif" font-size="26" font-weight="600" letter-spacing="6" fill="${palette.primary}">STORYNORA</text>
      <text x="1108" y="548" text-anchor="end" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="16" font-weight="600" letter-spacing="2" fill="${palette.muted}">${escapeXml(params.footerRightText)}</text>
    </svg>
  `;

  const buf = await sharp(Buffer.from(typographicSvg))
    .resize(SOCIAL_PREVIEW_WIDTH, SOCIAL_PREVIEW_HEIGHT)
    .png({ compressionLevel: 8 })
    .toBuffer();

  setCachedOg(params.cacheKey, buf, params.shareId);
  return buf;
}
