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
    'brand.name': 'STORYNORA',
    'brand.tagline': 'YOUR FAMILY. YOUR STORIES. FOREVER.',
    'nav.home': 'Home',
    'nav.publicAdvent': 'Advent Calendars',
    'nav.publicWalls': 'Memory Walls',
    'nav.lifeExperiences': 'Life Experiences',
    'nav.signIn': 'Sign In',
    'nav.playDemo': 'Play Demo',
    'nav.myWorkspace': 'My Workspace',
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
    'cta.createAccount': 'Create Your Account',
    'cta.exploreLiveDemo': 'Explore Live Demo',
    'cta.exploreExperiences': 'Explore Experiences',
    'cta.openWorkspace': 'Open My Workspace',
    'cta.exploreDemo': 'Explore Demo',
    'hero.eyebrow': "STORYNORA · A HOME FOR YOUR FAMILY'S STORIES",
    'hero.headline': 'Every family has a story worth keeping.',
    'hero.description':
      "Create beautiful experiences. Celebrate life's milestones. Preserve your most meaningful memories.",
    'hero.trust1': 'Private by design',
    'hero.trust2': 'Timeless memories',
    'hero.trust3': 'Your family, forever',
    'hero.caption': 'Moments today. Memories forever.',
    'hero.studioCaption': 'STORYNORA Keepsake Studio',
    'landing.expEyebrow': 'CRAFT KEEPSAKES FOR EVERY SEASON OF FAMILY LIFE',
    'landing.expHeading': 'Craft keepsakes for every season of family life.',
    'landing.expSubheading':
      'Explore six interactive family experiences designed to celebrate milestones and preserve them across generations.',
    'landing.howEyebrow': 'HOW STORYNORA WORKS',
    'landing.howHeading': 'From your first keepsake photo to a family archive that endures',
    'landing.storyEyebrow': 'EMOTIONAL FAMILY STORYTELLING',
    'landing.storyHeading': 'Designed for parents, grandparents, and generations to come.',
    'landing.storyBody':
      'Social media feeds bury fleeting milestones beneath noise and advertising. STORYNORA gives your family an intimate digital keepsake home—where photographs, voice wishes, letters, and celebrations live privately by role and remain ready to print as heirloom books.',
    'landing.trustEyebrow': 'PRIVACY & TRUST BY DESIGN',
    'landing.trustHeading': 'Your private family sanctuary, never a public feed.',
    'landing.finalEyebrow': 'BEGIN YOUR STORYNORA ARCHIVE',
    'landing.finalHeading': "Your family's story deserves a beautiful home.",
    'landing.finalBody':
      'Start a private family experience in your personal workspace, or try all six interactive demos first.',
    'footer.about': 'About STORYNORA',
    'footer.copyright': 'Private Family Memories Platform',
    'footer.demoNote': 'Private by invitation · Demo experiences use isolated fictional sample content',
    'exp.advent.title': 'Advent Calendars',
    'exp.advent.desc': '24 timed doors with photos, voice wishes, quizzes and music.',
    'exp.wall.title': 'Memory Walls',
    'exp.wall.desc': 'Gallery, Timeline and Polaroid Scrapbook keepsake boards.',
    'exp.baby.title': "Baby's First Year",
    'exp.baby.desc': '12 monthly chapters with weight, height and first milestones.',
    'exp.capsule.title': 'Digital Time Capsules',
    'exp.capsule.desc': 'Seal letters and recordings until an unforgettable reveal date.',
    'exp.wedding.title': 'Weddings & Pregnancy',
    'exp.wedding.desc': 'Trimester journals, ceremony albums and private family tributes.',
    'exp.birthday.title': 'Birthdays & Anniversaries',
    'exp.birthday.desc': 'Interactive countdowns, video toasts and printable PDF books.',
    'workspace.welcome': 'Welcome to Your STORYNORA Studio',
    'workspace.subtitle':
      'YOUR FAMILY. YOUR STORIES. FOREVER. Create and share private Advent Calendars, Memory Walls, Milestones, and Time Capsules.',
    'capsule.sealed': 'Time Capsule Sealed',
    'capsule.openNow': 'Open Time Capsule',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.exportPdf': 'Export PDF Book',
    'common.slideshow': 'Play Slideshow',
    'common.aiStudio': 'AI Writing Assistant',
    'common.share': 'Share',
    'a11y.languageLabel': 'Select Language',
    'a11y.skipToMain': 'Skip to main content',
    'a11y.skipToNav': 'Open Accessibility & Navigation',
    'a11y.menuButton': 'Accessibility',
    'a11y.menuAria': 'Accessibility settings and assistive navigation',
    'a11y.panelTitle': 'Accessibility & Easy Navigation',
    'a11y.panelSubtitle':
      'Adjust visual comfort, reduce motion, or jump directly to any section using keyboard or touch.',
    'a11y.quickNavHeading': 'Direct Section Navigation',
    'a11y.comfortHeading': 'Visual & Comfort Controls',
    'a11y.reduceMotionTitle': 'Reduce Motion & Pause Effects',
    'a11y.reduceMotionDesc':
      'Stops 3D card flips, confetti bursts, falling snow, and floating animations.',
    'a11y.highContrastTitle': 'High Contrast Mode',
    'a11y.highContrastDesc':
      'Increases text contrast, solidifies borders, and underlines links for clearer reading.',
    'a11y.largeTextTitle': 'Larger Readable Text',
    'a11y.largeTextDesc': 'Increases base text size across cards, buttons, and story notes.',
    'a11y.readableFontTitle': 'Dyslexia-Friendly Font & Spacing',
    'a11y.readableFontDesc':
      'Uses clean sans-serif lettering with wider character and line spacing instead of cursive.',
    'a11y.strongFocusTitle': 'Enhanced Keyboard Focus',
    'a11y.strongFocusDesc':
      'Highlights active buttons and links with a bold outline for switch and keyboard navigation.',
    'a11y.jumpMain': 'Main Content',
    'a11y.jumpExperiences': 'Interactive Experiences',
    'a11y.jumpHow': 'How STORYNORA Works',
    'a11y.jumpStory': 'Family Storytelling',
    'a11y.jumpPrivacy': 'Privacy & Security',
    'a11y.jumpDoors': 'All 24 Calendar Doors',
    'a11y.resetAll': 'Reset Comfort Settings',
    'a11y.closePanel': 'Close Accessibility Panel',
  },
  ro: {
    'brand.name': 'STORYNORA',
    'brand.tagline': 'FAMILIA TA. POVEȘTILE VOASTRE. PENTRU TOTDEAUNA.',
    'nav.home': 'Acasă',
    'nav.publicAdvent': 'Calendare Advent',
    'nav.publicWalls': 'Pereți de Amintiri',
    'nav.lifeExperiences': 'Experiențe de Viață',
    'nav.signIn': 'Autentificare',
    'nav.playDemo': 'Vezi Demo',
    'nav.myWorkspace': 'Spațiul meu',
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
    'cta.createAccount': 'Creează-ți contul',
    'cta.exploreLiveDemo': 'Explorează demo interactiv',
    'cta.exploreExperiences': 'Explorează experiențele',
    'cta.openWorkspace': 'Deschide spațiul meu',
    'cta.exploreDemo': 'Vezi Demo',
    'hero.eyebrow': 'STORYNORA · ACASĂ PENTRU POVEȘTILE FAMILIEI TALE',
    'hero.headline': 'Fiecare familie are o poveste care merită păstrată.',
    'hero.description':
      'Creează experiențe memorabile. Sărbătorește reperele vieții. Păstrează cele mai dragi amintiri.',
    'hero.trust1': 'Privat prin design',
    'hero.trust2': 'Amintiri atemporale',
    'hero.trust3': 'Familia ta, pentru totdeauna',
    'hero.caption': 'Clipe de azi. Amintiri pentru totdeauna.',
    'hero.studioCaption': 'Atelier de Amintiri STORYNORA',
    'landing.expEyebrow': 'CREEAZĂ AMINTIRI PENTRU FIECARE ANOTIMP AL VIEȚII DE FAMILIE',
    'landing.expHeading': 'Creează amintiri pentru fiecare anotimp al vieții de familie.',
    'landing.expSubheading':
      'Explorează șase experiențe interactive gândite să celebreze etapele importante și să le păstreze peste generații.',
    'landing.howEyebrow': 'CUM FUNCȚIONEAZĂ STORYNORA',
    'landing.howHeading': 'De la prima fotografie la o arhivă de familie care dăinuie',
    'landing.storyEyebrow': 'POVEȘTI DE FAMILIE CU SUFLET',
    'landing.storyHeading': 'Gândit pentru părinți, bunici și generațiile ce vor urma.',
    'landing.storyBody':
      'Rețelele sociale îngroapă clipele prețioase sub zgomot și reclame. STORYNORA oferă familiei tale un cămin digital intim—unde fotografiile, mesajele vocale, scrisorile și aniversările sunt protejate pe roluri și gata de tipărit în cărți de colecție.',
    'landing.trustEyebrow': 'CONFIDENȚIALITATE ȘI ÎNCREDERE',
    'landing.trustHeading': 'Sanctuarul privat al familiei tale, niciodată un flux public.',
    'landing.finalEyebrow': 'ÎNCEPE ARHIVA STORYNORA',
    'landing.finalHeading': 'Povestea familiei tale merită un cămin frumos.',
    'landing.finalBody':
      'Începe o experiență privată în spațiul tău personal sau explorează mai întâi cele șase demonstrații interactive.',
    'footer.about': 'Despre STORYNORA',
    'footer.copyright': 'Platformă Privată de Amintiri de Familie',
    'footer.demoNote': 'Privat prin invitație · Demonstrațiile folosesc conținut fictiv izolat',
    'exp.advent.title': 'Calendare Advent',
    'exp.advent.desc': '24 de ferestre programate cu fotografii, urări vocale, quiz-uri și muzică.',
    'exp.wall.title': 'Pereți de Amintiri',
    'exp.wall.desc': 'Colecții tip Galerie, Cronologie și Scrapbook Polaroid.',
    'exp.baby.title': 'Primul an al bebelușului',
    'exp.baby.desc': '12 capitole lunare cu greutate, înălțime și primele repere.',
    'exp.capsule.title': 'Capsule ale timpului',
    'exp.capsule.desc': 'Sigilează scrisori și înregistrări până la data marii deschideri.',
    'exp.wedding.title': 'Nunți și Sarcină',
    'exp.wedding.desc': 'Jurnale pe trimestre, albume de ceremonie și urări din familie.',
    'exp.birthday.title': 'Aniversări și Zile de naștere',
    'exp.birthday.desc': 'Numărători interactive, toasturi video și cărți PDF de tipărit.',
    'workspace.welcome': 'Bun venit în studioul tău STORYNORA',
    'workspace.subtitle':
      'FAMILIA TA. POVEȘTILE VOASTRE. PENTRU TOTDEAUNA. Creează și păstrează calendare Advent, pereți de amintiri, repere și capsule ale timpului.',
    'capsule.sealed': 'Capsulă sigilată',
    'capsule.openNow': 'Deschide capsula timpului',
    'common.save': 'Salvează',
    'common.cancel': 'Anulează',
    'common.exportPdf': 'Exportă carte PDF',
    'common.slideshow': 'Pornește slideshow',
    'common.aiStudio': 'Asistent AI de scriere',
    'common.share': 'Împărtășește',
    'a11y.languageLabel': 'Selectează limba',
    'a11y.skipToMain': 'Sari la conținutul principal',
    'a11y.skipToNav': 'Deschide Accesibilitate și Navigare',
    'a11y.menuButton': 'Accesibilitate',
    'a11y.menuAria': 'Setări de accesibilitate și navigare asistată',
    'a11y.panelTitle': 'Accesibilitate și Navigare Ușoară',
    'a11y.panelSubtitle':
      'Ajustează confortul vizual, redu animațiile sau sari direct la orice secțiune.',
    'a11y.quickNavHeading': 'Navigare Directă pe Secțiuni',
    'a11y.comfortHeading': 'Confort Vizual și Motor',
    'a11y.reduceMotionTitle': 'Redu Mișcarea și Efectele',
    'a11y.reduceMotionDesc':
      'Oprește rotația 3D, confetti, ninsoarea și animațiile de fundal.',
    'a11y.highContrastTitle': 'Mod Contrast Ridicat',
    'a11y.highContrastDesc':
      'Crește contrastul textului, întărește contururile și subliniază linkurile.',
    'a11y.largeTextTitle': 'Text Mai Mare și Lizibil',
    'a11y.largeTextDesc': 'Mărește dimensiunea textului în carduri, butoane și notițe.',
    'a11y.readableFontTitle': 'Font Clar și Spațiere Largă',
    'a11y.readableFontDesc':
      'Folosește caractere sans-serif clare cu spațiere generoasă în locul fontului cursiv.',
    'a11y.strongFocusTitle': 'Contur Puternic pentru Tastatură',
    'a11y.strongFocusDesc':
      'Evidențiază clar elementul activ pentru navigare prin tastatură sau dispozitive asistive.',
    'a11y.jumpMain': 'Conținut Principal',
    'a11y.jumpExperiences': 'Experiențe Interactive',
    'a11y.jumpHow': 'Cum Funcționează STORYNORA',
    'a11y.jumpStory': 'Povești de Familie',
    'a11y.jumpPrivacy': 'Confidențialitate și Securitate',
    'a11y.jumpDoors': 'Toate cele 24 de Ferestre',
    'a11y.resetAll': 'Resetează Setările de Confort',
    'a11y.closePanel': 'Închide Panoul de Accesibilitate',
  },
  es: {
    'brand.name': 'STORYNORA',
    'brand.tagline': 'TU FAMILIA. TUS HISTORIAS. PARA SIEMPRE.',
    'nav.home': 'Inicio',
    'nav.publicAdvent': 'Calendarios de Adviento',
    'nav.publicWalls': 'Muros de Recuerdos',
    'nav.lifeExperiences': 'Experiencias de Vida',
    'nav.signIn': 'Iniciar Sesión',
    'nav.playDemo': 'Ver Demo',
    'nav.myWorkspace': 'Mi Estudio',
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
    'cta.createAccount': 'Crea tu cuenta',
    'cta.exploreLiveDemo': 'Explorar demo en vivo',
    'cta.exploreExperiences': 'Explorar experiencias',
    'cta.openWorkspace': 'Abrir mi estudio',
    'cta.exploreDemo': 'Explorar Demo',
    'hero.eyebrow': 'STORYNORA · UN HOGAR PARA LAS HISTORIAS DE TU FAMILIA',
    'hero.headline': 'Cada familia tiene una historia que merece ser guardada.',
    'hero.description':
      'Crea experiencias hermosas. Celebra los hitos de la vida. Conserva tus recuerdos más valiosos.',
    'hero.trust1': 'Privado por diseño',
    'hero.trust2': 'Recuerdos eternos',
    'hero.trust3': 'Tu familia, para siempre',
    'hero.caption': 'Momentos hoy. Recuerdos para siempre.',
    'hero.studioCaption': 'Estudio de Recuerdos STORYNORA',
    'landing.expEyebrow': 'CREA RECUERDOS PARA CADA ETAPA FAMILIAR',
    'landing.expHeading': 'Crea recuerdos para cada etapa de la vida familiar.',
    'landing.expSubheading':
      'Explora seis experiencias interactivas creadas para celebrar momentos únicos y preservarlos entre generaciones.',
    'landing.howEyebrow': 'CÓMO FUNCIONA STORYNORA',
    'landing.howHeading': 'De tu primera fotografía a un archivo familiar que perdura',
    'landing.storyEyebrow': 'NARRATIVA FAMILIAR CON ALMA',
    'landing.storyHeading': 'Diseñado para padres, abuelos y futuras generaciones.',
    'landing.storyBody':
      'Las redes sociales entierran los grandes hitos entre ruido y anuncios. STORYNORA ofrece a tu familia un refugio privado donde fotos, notas de voz, cartas y celebraciones viven seguras por roles y listas para imprimir.',
    'landing.trustEyebrow': 'PRIVACIDAD Y CONFIANZA',
    'landing.trustHeading': 'Tu santuario familiar privado, nunca un muro público.',
    'landing.finalEyebrow': 'COMIENZA TU ARCHIVO STORYNORA',
    'landing.finalHeading': 'La historia de tu familia merece un hogar hermoso.',
    'landing.finalBody':
      'Comienza una experiencia privada en tu espacio personal o prueba primero los seis demos interactivos.',
    'footer.about': 'Sobre STORYNORA',
    'footer.copyright': 'Plataforma Privada de Recuerdos Familiares',
    'footer.demoNote': 'Privado por invitación · Las demos usan contenido ficticio aislado',
    'exp.advent.title': 'Calendarios de Adviento',
    'exp.advent.desc': '24 puertas programadas con fotos, deseos de voz, quizzes y música.',
    'exp.wall.title': 'Muros de Recuerdos',
    'exp.wall.desc': 'Tableros en Galería, Línea de Tiempo y Álbum Polaroid.',
    'exp.baby.title': 'Primer Año del Bebé',
    'exp.baby.desc': '12 capítulos mensuales con peso, altura y primeros hitos.',
    'exp.capsule.title': 'Cápsulas del Tiempo',
    'exp.capsule.desc': 'Sella cartas y grabaciones hasta una fecha inolvidable.',
    'exp.wedding.title': 'Bodas y Embarazo',
    'exp.wedding.desc': 'Diarios por trimestre, álbumes de boda y dedicatorias.',
    'exp.birthday.title': 'Cumpleaños y Aniversarios',
    'exp.birthday.desc': 'Cuentas atrás interactivas, brindis en vídeo y libros PDF.',
    'workspace.welcome': 'Bienvenido a tu estudio STORYNORA',
    'workspace.subtitle':
      'TU FAMILIA. TUS HISTORIAS. PARA SIEMPRE. Crea y comparte calendarios, muros de recuerdos, hitos y cápsulas del tiempo.',
    'capsule.sealed': 'Cápsula del tiempo sellada',
    'capsule.openNow': 'Abrir cápsula del tiempo',
    'common.save': 'Guardar',
    'common.cancel': 'Cancelar',
    'common.exportPdf': 'Exportar libro PDF',
    'common.slideshow': 'Reproducir presentación',
    'common.aiStudio': 'Asistente de escritura AI',
    'common.share': 'Compartir',
    'a11y.languageLabel': 'Seleccionar idioma',
    'a11y.skipToMain': 'Ir al contenido principal',
    'a11y.skipToNav': 'Abrir Accesibilidad y Navegación',
    'a11y.menuButton': 'Accesibilidad',
    'a11y.menuAria': 'Ajustes de accesibilidad y navegación asistida',
    'a11y.panelTitle': 'Accesibilidad y Navegación Fácil',
    'a11y.panelSubtitle':
      'Ajusta la comodidad visual, reduce el movimiento o salta directamente a cualquier sección.',
    'a11y.quickNavHeading': 'Navegación Directa por Secciones',
    'a11y.comfortHeading': 'Controles Visuales y de Confort',
    'a11y.reduceMotionTitle': 'Reducir Movimiento y Efectos',
    'a11y.reduceMotionDesc':
      'Detiene giros 3D, confeti, nieve y animaciones flotantes.',
    'a11y.highContrastTitle': 'Modo Alto Contraste',
    'a11y.highContrastDesc':
      'Aumenta el contraste de texto, refuerza bordes y subraya los enlaces.',
    'a11y.largeTextTitle': 'Texto Más Grande y Legible',
    'a11y.largeTextDesc': 'Amplía el tamaño de texto en tarjetas, botones y recuerdos.',
    'a11y.readableFontTitle': 'Tipografía Clara y Espaciado Amplio',
    'a11y.readableFontDesc':
      'Usa fuente sans-serif limpia con mayor espaciado en lugar de letra cursiva.',
    'a11y.strongFocusTitle': 'Foco de Teclado Reforzado',
    'a11y.strongFocusDesc':
      'Resalta el botón o enlace activo con un contorno visible para navegación asistida.',
    'a11y.jumpMain': 'Contenido Principal',
    'a11y.jumpExperiences': 'Experiencias Interactivas',
    'a11y.jumpHow': 'Cómo Funciona STORYNORA',
    'a11y.jumpStory': 'Historias Familiares',
    'a11y.jumpPrivacy': 'Privacidad y Seguridad',
    'a11y.jumpDoors': 'Las 24 Puertas del Calendario',
    'a11y.resetAll': 'Restablecer Ajustes',
    'a11y.closePanel': 'Cerrar Panel de Accesibilidad',
  },
  fr: {
    'brand.name': 'STORYNORA',
    'brand.tagline': 'VOTRE FAMILLE. VOS HISTOIRES. POUR TOUJOURS.',
    'nav.home': 'Accueil',
    'nav.publicAdvent': 'Calendriers de l’Avent',
    'nav.publicWalls': 'Murs de Souvenirs',
    'nav.lifeExperiences': 'Expériences de Vie',
    'nav.signIn': 'Connexion',
    'nav.playDemo': 'Voir la Démo',
    'nav.myWorkspace': 'Mon Espace',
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
    'cta.createAccount': 'Créer votre compte',
    'cta.exploreLiveDemo': 'Explorer la démo',
    'cta.exploreExperiences': 'Explorer les expériences',
    'cta.openWorkspace': 'Ouvrir mon espace',
    'cta.exploreDemo': 'Voir la Démo',
    'hero.eyebrow': 'STORYNORA · UN FOYER POUR LES HISTOIRES DE VOTRE FAMILLE',
    'hero.headline': 'Chaque famille a une histoire qui mérite d’être préservée.',
    'hero.description':
      'Créez de belles expériences. Célébrez chaque étape de la vie. Préservez vos souvenirs les plus précieux.',
    'hero.trust1': 'Privé par conception',
    'hero.trust2': 'Souvenirs intemporels',
    'hero.trust3': 'Votre famille, pour toujours',
    'hero.caption': 'Moments d’aujourd’hui. Souvenirs pour toujours.',
    'hero.studioCaption': 'Atelier Souvenirs STORYNORA',
    'landing.expEyebrow': 'DES SOUVENIRS POUR CHAQUE SAISON DE LA VIE FAMILIALE',
    'landing.expHeading': 'Créez des souvenirs pour chaque saison de la vie familiale.',
    'landing.expSubheading':
      'Découvrez six expériences interactives pensées pour célébrer chaque étape et la transmettre aux générations futures.',
    'landing.howEyebrow': 'COMMENT FONCTIONNE STORYNORA',
    'landing.howHeading': 'De votre première photo à des archives familiales durables',
    'landing.storyEyebrow': 'RÉCITS FAMILIAUX ÉMOTIONNELS',
    'landing.storyHeading': 'Conçu pour les parents, les grands-parents et les générations à venir.',
    'landing.storyBody':
      'Les réseaux sociaux noyent les moments précieux sous le bruit et la publicité. STORYNORA offre à votre famille un sanctuaire privé où photos, messages vocaux, lettres et célébrations restent protégés et prêts à imprimer en livres souvenirs.',
    'landing.trustEyebrow': 'CONFIDENTIALITÉ ET CONFIANCE',
    'landing.trustHeading': 'Votre sanctuaire familial privé, jamais un fil public.',
    'landing.finalEyebrow': 'COMMENCEZ VOS ARCHIVES STORYNORA',
    'landing.finalHeading': 'L’histoire de votre famille mérite un bel écrin.',
    'landing.finalBody':
      'Lancez une expérience privée dans votre espace personnel ou essayez d’abord nos six démos interactives.',
    'footer.about': 'À propos de STORYNORA',
    'footer.copyright': 'Plateforme Privée de Souvenirs Familiaux',
    'footer.demoNote': 'Privé sur invitation · Les démos utilisent un contenu fictif isolé',
    'exp.advent.title': 'Calendriers de l’Avent',
    'exp.advent.desc': '24 fenêtres datées avec photos, vœux vocaux, quiz et musique.',
    'exp.wall.title': 'Murs de Souvenirs',
    'exp.wall.desc': 'Tableaux Galerie, Chronologie et Scrapbook Polaroid.',
    'exp.baby.title': 'Première Année de Bébé',
    'exp.baby.desc': '12 chapitres mensuels avec poids, taille et premières fois.',
    'exp.capsule.title': 'Capsules Temporelles',
    'exp.capsule.desc': 'Scellez lettres et enregistrements jusqu’au jour de révélation.',
    'exp.wedding.title': 'Mariages et Grossesse',
    'exp.wedding.desc': 'Journaux par trimestre, albums de cérémonie et vœux.',
    'exp.birthday.title': 'Anniversaires et Fêtes',
    'exp.birthday.desc': 'Comptes à rebours interactifs, vœux vidéo et livres PDF.',
    'workspace.welcome': 'Bienvenue dans votre studio STORYNORA',
    'workspace.subtitle':
      'VOTRE FAMILLE. VOS HISTOIRES. POUR TOUJOURS. Créez et partagez calendriers de l’Avent, murs de souvenirs et capsules temporelles.',
    'capsule.sealed': 'Capsule temporelle scellée',
    'capsule.openNow': 'Ouvrir la capsule temporelle',
    'common.save': 'Enregistrer',
    'common.cancel': 'Annuler',
    'common.exportPdf': 'Exporter en livre PDF',
    'common.slideshow': 'Lancer le diaporama',
    'common.aiStudio': 'Assistant d’écriture IA',
    'common.share': 'Partager',
    'a11y.languageLabel': 'Choisir la langue',
    'a11y.skipToMain': 'Aller au contenu principal',
    'a11y.skipToNav': 'Ouvrir Accessibilité et Navigation',
    'a11y.menuButton': 'Accessibilité',
    'a11y.menuAria': 'Paramètres d’accessibilité et navigation assistée',
    'a11y.panelTitle': 'Accessibilité et Navigation Simplifiée',
    'a11y.panelSubtitle':
      'Adaptez le confort visuel, réduisez les animations ou accédez directement à chaque section.',
    'a11y.quickNavHeading': 'Accès Direct aux Sections',
    'a11y.comfortHeading': 'Confort Visuel et Moteur',
    'a11y.reduceMotionTitle': 'Réduire les Animations et Effets',
    'a11y.reduceMotionDesc':
      'Désactive les rotations 3D, confettis, neige et effets visuels animés.',
    'a11y.highContrastTitle': 'Mode Contraste Élevé',
    'a11y.highContrastDesc':
      'Renforce le contraste, solidifie les bordures et souligne les liens.',
    'a11y.largeTextTitle': 'Texte Agrandi et Lisible',
    'a11y.largeTextDesc': 'Augmente la taille du texte sur les cartes, boutons et notes.',
    'a11y.readableFontTitle': 'Police Lisible et Espacement Large',
    'a11y.readableFontDesc':
      'Remplace les polices cursives par une écriture sans-serif claire et aérée.',
    'a11y.strongFocusTitle': 'Indicateur de Focus Renforcé',
    'a11y.strongFocusDesc':
      'Affiche un contour net sur chaque élément sélectionné au clavier ou contacteur.',
    'a11y.jumpMain': 'Contenu Principal',
    'a11y.jumpExperiences': 'Expériences Interactives',
    'a11y.jumpHow': 'Comment Fonctionne STORYNORA',
    'a11y.jumpStory': 'Récits Familiaux',
    'a11y.jumpPrivacy': 'Confidentialité et Sécurité',
    'a11y.jumpDoors': 'Les 24 Fenêtres du Calendrier',
    'a11y.resetAll': 'Réinitialiser le Confort',
    'a11y.closePanel': 'Fermer le Panneau d’Accessibilité',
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
      if (saved && saved in DICTIONARY) {
        if (typeof document !== 'undefined') {
          document.documentElement.lang = saved;
        }
        return saved;
      }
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
