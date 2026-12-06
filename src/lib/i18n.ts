import { createContext, createElement, useContext, useState, type ReactNode } from 'react';

export type SupportedLanguage = 'en' | 'ro' | 'es' | 'fr';

export const LANGUAGE_OPTIONS: Array<{ code: SupportedLanguage; label: string; nativeLabel: string }> = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'ro', label: 'Romanian', nativeLabel: 'Română' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
  { code: 'fr', label: 'French', nativeLabel: 'Français' },
];

const STORAGE_KEY = 'lm_ui_language_v1';

const DICTIONARY: Record<SupportedLanguage, Record<string, string>> = {
  en: {
    'brand.tagline': 'Every Little Moment Matters. Create. Celebrate. Remember. Forever.',
    'nav.home': 'Home',
    'nav.calendars': 'My Advent Calendars',
    'nav.walls': 'My Memory Walls',
    'nav.milestones': 'My Milestones',
    'nav.capsules': 'My Time Capsules',
    'nav.shared': 'Shared With Me',
    'nav.favorites': 'Favorites',
    'nav.templates': 'Templates',
    'nav.family': 'Family & Collaborators',
    'nav.moments': 'Family Moments',
    'nav.notifications': 'Notifications',
    'nav.account': 'Account Settings',
    'cta.createMemory': 'Create New Memory',
    'cta.exploreExperiences': 'Explore Experiences',
    'workspace.welcome': 'Welcome to Your Studio',
    'workspace.subtitle':
      'Create, preserve, and share meaningful Advent Calendars, Memory Walls, Baby Milestones, and Time Capsules.',
    'capsule.sealed': 'Time Capsule Sealed',
    'capsule.openNow': 'Open Time Capsule',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.exportPdf': 'Export PDF Book',
    'common.slideshow': 'Play Slideshow',
    'common.aiStudio': 'AI Writing Assistant',
    'common.share': 'Share',
  },
  ro: {
    'brand.tagline': 'Fiecare mic moment contează. Creează. Sărbătorește. Păstrează pentru totdeauna.',
    'nav.home': 'Acasă',
    'nav.calendars': 'Calendarele mele Advent',
    'nav.walls': 'Pereții mei de amintiri',
    'nav.milestones': 'Repere și momente',
    'nav.capsules': 'Capsulele mele ale timpului',
    'nav.shared': 'Împărtășite cu mine',
    'nav.favorites': 'Favorite',
    'nav.templates': 'Șabloane',
    'nav.family': 'Familie și colaboratori',
    'nav.moments': 'Calendarul familiei',
    'nav.notifications': 'Notificări',
    'nav.account': 'Setări cont',
    'cta.createMemory': 'Creează o amintire nouă',
    'cta.exploreExperiences': 'Explorează experiențele',
    'workspace.welcome': 'Bun venit în studioul tău',
    'workspace.subtitle':
      'Creează, păstrează și împărtășește calendare Advent, pereți de amintiri, repere pentru bebe și capsule ale timpului.',
    'capsule.sealed': 'Capsulă sigilată',
    'capsule.openNow': 'Deschide capsula timpului',
    'common.save': 'Salvează',
    'common.cancel': 'Anulează',
    'common.exportPdf': 'Exportă carte PDF',
    'common.slideshow': 'Pornește slideshow',
    'common.aiStudio': 'Asistent AI de scriere',
    'common.share': 'Împărtășește',
  },
  es: {
    'brand.tagline': 'Cada pequeño momento importa. Crea. Celebra. Recuerda para siempre.',
    'nav.home': 'Inicio',
    'nav.calendars': 'Mis calendarios de Adviento',
    'nav.walls': 'Mis muros de recuerdos',
    'nav.milestones': 'Mis hitos',
    'nav.capsules': 'Mis cápsulas del tiempo',
    'nav.shared': 'Compartido conmigo',
    'nav.favorites': 'Favoritos',
    'nav.templates': 'Plantillas',
    'nav.family': 'Familia y colaboradores',
    'nav.moments': 'Momentos familiares',
    'nav.notifications': 'Notificaciones',
    'nav.account': 'Configuración de cuenta',
    'cta.createMemory': 'Crear nuevo recuerdo',
    'cta.exploreExperiences': 'Explorar experiencias',
    'workspace.welcome': 'Bienvenido a tu estudio',
    'workspace.subtitle':
      'Crea, conserva y comparte calendarios de Adviento, muros de recuerdos, hitos del bebé y cápsulas del tiempo.',
    'capsule.sealed': 'Cápsula del tiempo sellada',
    'capsule.openNow': 'Abrir cápsula del tiempo',
    'common.save': 'Guardar',
    'common.cancel': 'Cancelar',
    'common.exportPdf': 'Exportar libro PDF',
    'common.slideshow': 'Reproducir presentación',
    'common.aiStudio': 'Asistente de escritura AI',
    'common.share': 'Compartir',
  },
  fr: {
    'brand.tagline': 'Chaque petit instant compte. Créez. Célébrez. Gardez ces souvenirs pour toujours.',
    'nav.home': 'Accueil',
    'nav.calendars': 'Mes calendriers de l’Avent',
    'nav.walls': 'Mes murs de souvenirs',
    'nav.milestones': 'Mes moments clés',
    'nav.capsules': 'Mes capsules temporelles',
    'nav.shared': 'Partagés avec moi',
    'nav.favorites': 'Favoris',
    'nav.templates': 'Modèles',
    'nav.family': 'Famille et collaborateurs',
    'nav.moments': 'Calendrier familial',
    'nav.notifications': 'Notifications',
    'nav.account': 'Paramètres du compte',
    'cta.createMemory': 'Créer un nouveau souvenir',
    'cta.exploreExperiences': 'Explorer les expériences',
    'workspace.welcome': 'Bienvenue dans votre studio',
    'workspace.subtitle':
      'Créez, préservez et partagez des calendriers de l’Avent, murs de souvenirs, premières années et capsules temporelles.',
    'capsule.sealed': 'Capsule temporelle scellée',
    'capsule.openNow': 'Ouvrir la capsule temporelle',
    'common.save': 'Enregistrer',
    'common.cancel': 'Annuler',
    'common.exportPdf': 'Exporter en livre PDF',
    'common.slideshow': 'Lancer le diaporama',
    'common.aiStudio': 'Assistant d’écriture IA',
    'common.share': 'Partager',
  },
};

interface I18nContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  language: 'en',
  setLanguage: () => {},
  t: (key, fallback) => DICTIONARY.en[key] || fallback || key,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as SupportedLanguage | null;
      if (saved && saved in DICTIONARY) return saved;
    } catch {
      // ignore
    }
    return 'en';
  });

  const setLanguage = (lang: SupportedLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    } catch {
      // ignore
    }
  };

  const t = (key: string, fallback?: string): string => {
    return DICTIONARY[language]?.[key] || DICTIONARY.en[key] || fallback || key;
  };

  return createElement(I18nContext.Provider, { value: { language, setLanguage, t } }, children);
}

export function useI18n() {
  return useContext(I18nContext);
}
