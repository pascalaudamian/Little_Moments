import type { BrandBannerId, BrandLogoId } from '../types/calendar';
import type { SupportedLanguage } from './i18n';

export interface BrandStudioTranslation {
  studioTitle: string;
  studioBadge: string;
  studioSubtitle: string;
  pillars: {
    overview: string;
    banners: string;
    logos: string;
    themes: string;
    preview: string;
  };
  independenceTitle: string;
  independenceBannerNote: string;
  independenceLogoNote: string;
  independenceThemeNote: string;
  currentlyPublished: string;
  draftPreviewBadge: string;
  publishedMatchBadge: string;
  confirmPublishTitle: string;
  confirmRestoreTitle: string;
  actions: {
    preview: string;
    previewing: string;
    exitPreview: string;
    publishBanner: string;
    publishLogo: string;
    applyTheme: string;
    restorePrevious: string;
    resetDefault: string;
    cancel: string;
    confirm: string;
  };
  viewport: {
    desktop: string;
    tablet: string;
    mobile: string;
  };
  banners: Record<
    BrandBannerId,
    {
      title: string;
      headline: string;
      supporting: string;
      caption: string;
      description: string;
    }
  >;
  logos: Record<
    BrandLogoId,
    {
      title: string;
      subtitle: string;
      usage: string;
    }
  >;
}

const EN: BrandStudioTranslation = {
  studioTitle: 'Appearance & Brand Studio',
  studioBadge: 'Platform Admin Exclusive · Independent Brand Identity System',
  studioSubtitle:
    'Manage Brand Banners, Logo Collection, and Global App Themes independently. Publishing a banner never alters your logo or colors, and switching themes never replaces your banner or logo.',
  pillars: {
    overview: 'Brand Overview',
    banners: 'Brand Banners',
    logos: 'Logo Collection',
    themes: 'Global App Theme',
    preview: 'Live Preview Studio',
  },
  independenceTitle: 'Strict Subsystem Isolation',
  independenceBannerNote: 'Updates only the visual brand banner and hero composition.',
  independenceLogoNote: 'Updates only the STORYNORA vector logo variation and header lockup.',
  independenceThemeNote: 'Updates only global color tokens, typography, and interface geometry.',
  currentlyPublished: 'Currently Published',
  draftPreviewBadge: 'Proposed Draft (Unpublished)',
  publishedMatchBadge: 'Matches Published',
  confirmPublishTitle: 'Publish Brand Change Globally?',
  confirmRestoreTitle: 'Restore Previous Brand Configuration?',
  actions: {
    preview: 'Preview',
    previewing: 'Previewing',
    exitPreview: 'Exit Preview',
    publishBanner: 'Publish Banner',
    publishLogo: 'Publish Logo',
    applyTheme: 'Apply Theme',
    restorePrevious: 'Restore Previous',
    resetDefault: 'Reset to Default',
    cancel: 'Cancel',
    confirm: 'Publish Now',
  },
  viewport: {
    desktop: 'Desktop',
    tablet: 'Tablet',
    mobile: 'Mobile',
  },
  banners: {
    'story-forever': {
      title: 'A Story That Lives Forever',
      headline: 'Every family has a story worth keeping.',
      supporting: 'Your Family. Your Stories. Forever.',
      caption: 'Signature Editorial Hero',
      description: 'Warm ivory frame with collage depth, golden memory thread curves, and sunlit family warmth.',
    },
    'living-storybook': {
      title: 'The Living Storybook',
      headline: 'Your memories. Your chapters. Your forever.',
      supporting: "Turn life's most beautiful moments into stories that last forever.",
      caption: 'Heirloom Storybook Edition',
      description: 'Open linen heirloom book with layered family photographs, soft sunlight, and champagne ribbon accents.',
    },
    'connected-memories': {
      title: 'Connected By Memories',
      headline: 'One place. A lifetime of stories.',
      supporting: "Keep every chapter of your family's story together.",
      caption: 'Golden Memory Thread Signature',
      description: 'Clean warm ivory composition linking multi-generational keepsakes with the Golden Memory Thread.',
    },
  },
  logos: {
    primary: {
      title: 'Primary Logo',
      subtitle: 'Horizontal wordmark + keepsake heart mark',
      usage: 'Website header, authentication pages, editorial footer',
    },
    stacked: {
      title: 'Stacked Logo',
      subtitle: 'Centered emblem above serif wordmark',
      usage: 'Auth cards, keepsake covers, promotional centerpieces',
    },
    'eternal-heart': {
      title: 'Eternal Heart',
      subtitle: 'Interlocking burgundy & champagne-gold lines',
      usage: 'Favicons, mobile headers, app badge icons',
    },
    'story-heart': {
      title: 'Story Heart',
      subtitle: 'Open keepsake volume integrated into a heart',
      usage: 'Keepsake PDF covers, brand seals, welcome banners',
    },
    'sn-monogram': {
      title: 'SN Monogram',
      subtitle: 'Intertwined S & N framing a subtle heart',
      usage: 'Watermarks, compact headers, mobile icon lockups',
    },
  },
};

const RO: BrandStudioTranslation = {
  studioTitle: 'Studio Identitate & Aspect',
  studioBadge: 'Exclusiv Administrator · Sistem Independent de Identitate',
  studioSubtitle:
    'Administrează separat Bannerele de Brand, Colecția de Logo-uri și Temele Globale. Publicarea unui banner nu modifică logo-ul sau tema, iar schimbarea temei păstrează bannerul și logo-ul intacte.',
  pillars: {
    overview: 'Prezentare Brand',
    banners: 'Bannere de Brand',
    logos: 'Colecție Logo-uri',
    themes: 'Temă Globală',
    preview: 'Studio Previzualizare Live',
  },
  independenceTitle: 'Izolare Strictă între Secțiuni',
  independenceBannerNote: 'Actualizează doar bannerul vizual și compoziția editorială.',
  independenceLogoNote: 'Actualizează doar variația vectorială a logo-ului STORYNORA.',
  independenceThemeNote: 'Actualizează doar culorile globale, tipografia și geometria UI.',
  currentlyPublished: 'Publicat Activ',
  draftPreviewBadge: 'Propunere Nepublicată',
  publishedMatchBadge: 'Identic cu Versiunea Publicată',
  confirmPublishTitle: 'Publici această modificare de brand?',
  confirmRestoreTitle: 'Restaurezi configurația anterioară?',
  actions: {
    preview: 'Previzualizează',
    previewing: 'În previzualizare',
    exitPreview: 'Închide Previzualizarea',
    publishBanner: 'Publică Bannerul',
    publishLogo: 'Publică Logo-ul',
    applyTheme: 'Aplică Tema',
    restorePrevious: 'Restaurează Anteriorul',
    resetDefault: 'Resetează la Implicit',
    cancel: 'Anulează',
    confirm: 'Publică Acum',
  },
  viewport: {
    desktop: 'Desktop',
    tablet: 'Tabletă',
    mobile: 'Mobil',
  },
  banners: {
    'story-forever': {
      title: 'O Poveste Care Dăinuie Mereu',
      headline: 'Fiecare familie are o poveste ce merită păstrată.',
      supporting: 'Familia Ta. Poveștile Tale. Pentru Totdeauna.',
      caption: 'Hero Editorial Semnătură',
      description: 'Fundal cald de fildeș, colaj subtil și firul auriu al amintirilor.',
    },
    'living-storybook': {
      title: 'Cartea Vie a Amintirilor',
      headline: 'Amintirile tale. Capitolele tale. Pentru totdeauna.',
      supporting: 'Transformă cele mai frumoase clipe ale vieții în povești ce rămân vii.',
      caption: 'Ediție Carte de Familie',
      description: 'Album deschis cu fotografii de familie, lumină caldă și panglică șampanie.',
    },
    'connected-memories': {
      title: 'Uniți Prin Amintiri',
      headline: 'Un singur loc. O viață întreagă de povești.',
      supporting: 'Păstrează împreună fiecare capitol al poveștii familiei tale.',
      caption: 'Semnătura Firului Auriu',
      description: 'Compoziție minimală pe fildeș care leagă amintirile prin firul auriu și vișiniu.',
    },
  },
  logos: {
    primary: {
      title: 'Logo Principal',
      subtitle: 'Logotip orizontal + simbol inimă-carte',
      usage: 'Antet principal, pagini de autentificare, subsol',
    },
    stacked: {
      title: 'Logo Stivuit',
      subtitle: 'Simbol centrat deasupra numelui STORYNORA',
      usage: 'Carduri autentificare, coperți PDF, secțiuni promo',
    },
    'eternal-heart': {
      title: 'Inima Eternă',
      subtitle: 'Linii continue vișinii și aurii unite în inimă',
      usage: 'Iconiță aplicație, favicon, antet mobil compact',
    },
    'story-heart': {
      title: 'Inima Poveștii',
      subtitle: 'Carte deschisă integrată delicat într-o inimă',
      usage: 'Coperți albume PDF, sigilii editoriale',
    },
    'sn-monogram': {
      title: 'Monogramă SN',
      subtitle: 'Inițiale S și N împletite cu spațiu negativ',
      usage: 'Filigran discret, antet compact, insignă PWA',
    },
  },
};

const ES: BrandStudioTranslation = {
  studioTitle: 'Estudio de Apariencia y Marca',
  studioBadge: 'Exclusivo de Administración · Sistema Independiente',
  studioSubtitle:
    'Gestiona Banners de Marca, Colección de Logotipos y Temas Globales de forma independiente. Publicar un banner nunca modifica el logotipo ni los colores globales.',
  pillars: {
    overview: 'Resumen de Marca',
    banners: 'Banners de Marca',
    logos: 'Colección de Logos',
    themes: 'Tema Global',
    preview: 'Vista Previa en Vivo',
  },
  independenceTitle: 'Separación Estricta de Sistemas',
  independenceBannerNote: 'Actualiza únicamente el banner principal y su composición visual.',
  independenceLogoNote: 'Actualiza únicamente el logotipo vectorial STORYNORA.',
  independenceThemeNote: 'Actualiza únicamente los colores globales, tipografía e interfaz.',
  currentlyPublished: 'Publicado Actualmente',
  draftPreviewBadge: 'Borrador Propuesto (Sin Publicar)',
  publishedMatchBadge: 'Coincide con Publicado',
  confirmPublishTitle: '¿Publicar Cambio de Marca?',
  confirmRestoreTitle: '¿Restaurar Configuración Anterior?',
  actions: {
    preview: 'Previsualizar',
    previewing: 'Previsualizando',
    exitPreview: 'Salir de Vista Previa',
    publishBanner: 'Publicar Banner',
    publishLogo: 'Publicar Logotipo',
    applyTheme: 'Aplicar Tema',
    restorePrevious: 'Restaurar Anterior',
    resetDefault: 'Restablecer Predeterminado',
    cancel: 'Cancelar',
    confirm: 'Publicar Ahora',
  },
  viewport: {
    desktop: 'Escritorio',
    tablet: 'Tableta',
    mobile: 'Móvil',
  },
  banners: {
    'story-forever': {
      title: 'Una Historia Para Siempre',
      headline: 'Cada familia tiene una historia que vale la pena guardar.',
      supporting: 'Tu Familia. Tus Historias. Para Siempre.',
      caption: 'Portada Editorial Insignia',
      description: 'Fondo cálido marfil, acentos de collage y el Hilo Dorado de la Memoria.',
    },
    'living-storybook': {
      title: 'El Libro Vivo de Recuerdos',
      headline: 'Tus recuerdos. Tus capítulos. Tu eternidad.',
      supporting: 'Convierte los momentos más hermosos en historias que perduran para siempre.',
      caption: 'Edición Libro Familiar',
      description: 'Álbum de lino abierto con fotografías en capas, luz dorada y cinta champán.',
    },
    'connected-memories': {
      title: 'Conectados Por Recuerdos',
      headline: 'Un solo lugar. Toda una vida de historias.',
      supporting: 'Mantén unido cada capítulo de la historia de tu familia.',
      caption: 'Firma Hilo Dorado',
      description: 'Composición minimalista conectando fotografías familiares con líneas continuas.',
    },
  },
  logos: {
    primary: {
      title: 'Logo Principal',
      subtitle: 'Logotipo horizontal + símbolo corazón-libro',
      usage: 'Cabecera principal, inicio de sesión, pie de página',
    },
    stacked: {
      title: 'Logo Apilado',
      subtitle: 'Símbolo centrado sobre el nombre STORYNORA',
      usage: 'Tarjetas de acceso, portadas PDF, secciones editoriales',
    },
    'eternal-heart': {
      title: 'Corazón Eterno',
      subtitle: 'Trazos entrelazados en burdeos y oro champán',
      usage: 'Icono de app, favicon, cabecera móvil',
    },
    'story-heart': {
      title: 'Corazón Historia',
      subtitle: 'Libro abierto integrado sutilmente en un corazón',
      usage: 'Portadas PDF, sellos de recuerdo',
    },
    'sn-monogram': {
      title: 'Monograma SN',
      subtitle: 'Iniciales S y N entrelazadas con corazón negativo',
      usage: 'Marcas de agua, cabeceras compactas, icono PWA',
    },
  },
};

const FR: BrandStudioTranslation = {
  studioTitle: 'Studio Apparence & Identité',
  studioBadge: 'Administrateur Plateforme · Identité Indépendante',
  studioSubtitle:
    'Gérez séparément les Bannières de Marque, la Collection de Logos et les Thèmes Globaux. Publier une bannière ne modifie jamais votre logo ni vos couleurs.',
  pillars: {
    overview: 'Aperçu Marque',
    banners: 'Bannières de Marque',
    logos: 'Collection de Logos',
    themes: 'Thème Global',
    preview: 'Studio Aperçu Direct',
  },
  independenceTitle: 'Isolation Stricte des Systèmes',
  independenceBannerNote: 'Met à jour uniquement la bannière visuelle et son texte.',
  independenceLogoNote: 'Met à jour uniquement la variante vectorielle du logo STORYNORA.',
  independenceThemeNote: 'Met à jour uniquement les couleurs globales, la typographie et le style UI.',
  currentlyPublished: 'Publié Actuellement',
  draftPreviewBadge: 'Brouillon Proposé (Non Publié)',
  publishedMatchBadge: 'Identique au Publié',
  confirmPublishTitle: 'Publier ce changement de marque ?',
  confirmRestoreTitle: 'Restaurer la configuration précédente ?',
  actions: {
    preview: 'Aperçu',
    previewing: 'En aperçu',
    exitPreview: "Quitter l'aperçu",
    publishBanner: 'Publier la Bannière',
    publishLogo: 'Publier le Logo',
    applyTheme: 'Appliquer le Thème',
    restorePrevious: 'Restaurer Précédent',
    resetDefault: 'Réinitialiser',
    cancel: 'Annuler',
    confirm: 'Publier Maintenant',
  },
  viewport: {
    desktop: 'Ordinateur',
    tablet: 'Tablette',
    mobile: 'Mobile',
  },
  banners: {
    'story-forever': {
      title: 'Une Histoire Pour Toujours',
      headline: 'Chaque famille a une histoire qui mérite d’être préservée.',
      supporting: 'Votre Famille. Vos Histoires. Pour Toujours.',
      caption: 'Éditorial Signature',
      description: 'Fond ivoire chaleureux, touches de collage et le Fil d’Or des Souvenirs.',
    },
    'living-storybook': {
      title: 'Le Livre Vivant des Souvenirs',
      headline: 'Vos souvenirs. Vos chapitres. Votre éternité.',
      supporting: 'Transformez les plus beaux instants de vie en histoires éternelles.',
      caption: 'Édition Livre de Famille',
      description: 'Album en lin ouvert baigné de lumière dorée avec ruban champagne.',
    },
    'connected-memories': {
      title: 'Unis Par les Souvenirs',
      headline: 'Un seul lieu. Toute une vie d’histoires.',
      supporting: 'Gardez chaque chapitre de l’histoire familiale réuni ensemble.',
      caption: 'Signature Fil d’Or',
      description: 'Composition épurée reliant les générations par un fil bordeaux et or.',
    },
  },
  logos: {
    primary: {
      title: 'Logo Principal',
      subtitle: 'Logotype horizontal + cœur-livre délicat',
      usage: 'En-tête du site, connexion, pied de page',
    },
    stacked: {
      title: 'Logo Empilé',
      subtitle: 'Emblème centré au-dessus de STORYNORA',
      usage: 'Cartes d’accueil, couvertures PDF, vitrines',
    },
    'eternal-heart': {
      title: 'Cœur Éternel',
      subtitle: 'Courbes entrelacées bordeaux et or champagne',
      usage: 'Icône app, favicon, en-tête mobile',
    },
    'story-heart': {
      title: 'Cœur Histoire',
      subtitle: 'Livre ouvert fondu dans la silhouette d’un cœur',
      usage: 'Couvertures PDF, sceaux éditoriaux',
    },
    'sn-monogram': {
      title: 'Monogramme SN',
      subtitle: 'Lettres S et N entrelacées autour d’un cœur',
      usage: 'Filigranes, en-têtes compacts, icône PWA',
    },
  },
};

export const BRAND_STUDIO_TRANSLATIONS: Record<SupportedLanguage, BrandStudioTranslation> = {
  en: EN,
  ro: RO,
  es: ES,
  fr: FR,
};

export function getBrandStudioCopy(language: SupportedLanguage): BrandStudioTranslation {
  return BRAND_STUDIO_TRANSLATIONS[language] || EN;
}
