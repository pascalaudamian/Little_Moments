import type { SupportedLanguage } from './i18n';

export interface PwaCopy {
  navButton: string;
  navButtonCompact: string;
  heroButton: string;
  workspaceHeaderButton: string;
  workspaceBannerTitle: string;
  workspaceBannerSubtitle: string;
  workspaceBannerAction: string;
  workspaceBannerDismiss: string;
  installedBadge: string;
  iosTitle: string;
  iosSubtitle: string;
  iosChromeNote: string;
  iosSteps: Array<{ title: string; detail: string }>;
  desktopTitle: string;
  desktopSubtitle: string;
  desktopChromeEdge: string;
  desktopSafariMac: string;
  desktopFirefoxNote: string;
  gotIt: string;
  close: string;
  updateAvailableTitle: string;
  updateAvailableBody: string;
  updateAction: string;
  updateLater: string;
  updateBusyNote: string;
  offlineBanner: string;
  offlineUploadError: string;
}

export const PWA_TRANSLATIONS: Record<SupportedLanguage, PwaCopy> = {
  en: {
    navButton: 'Install STORYNORA',
    navButtonCompact: 'Install',
    heroButton: 'Install STORYNORA',
    workspaceHeaderButton: 'Install App',
    workspaceBannerTitle: 'Install STORYNORA on your phone',
    workspaceBannerSubtitle: 'Keep your family memories close, wherever you go.',
    workspaceBannerAction: 'Install App',
    workspaceBannerDismiss: 'Dismiss install banner',
    installedBadge: 'App installed',
    iosTitle: 'Install STORYNORA on iPhone or iPad',
    iosSubtitle: 'Add STORYNORA to your Home Screen in four quick steps—no App Store needed.',
    iosChromeNote:
      'Using Chrome or another browser on iPhone? Apple requires web apps to be added from Safari. Open STORYNORA in Safari first to install it.',
    iosSteps: [
      {
        title: '1. Open STORYNORA in Safari',
        detail: 'Make sure you are viewing this page in Apple Safari on your iPhone or iPad.',
      },
      {
        title: '2. Tap the Share button',
        detail: 'Tap the square-with-arrow Share icon at the bottom or top toolbar of Safari.',
      },
      {
        title: '3. Choose "Add to Home Screen"',
        detail: 'Scroll down the share sheet and tap "Add to Home Screen".',
      },
      {
        title: '4. Tap "Add" to launch full-screen',
        detail: 'Confirm the STORYNORA name and open it anytime directly from your Home Screen.',
      },
    ],
    desktopTitle: 'Install STORYNORA Desktop App',
    desktopSubtitle: 'Open your private family archive in a calm, distraction-free app window.',
    desktopChromeEdge:
      'In Google Chrome or Microsoft Edge: click the install icon on the right side of the address bar, or open the browser menu and select "Install STORYNORA".',
    desktopSafariMac:
      'In Safari on Mac: choose File -> Add to Dock from the menu bar, or click Share and select Add to Dock.',
    desktopFirefoxNote:
      'If your current desktop browser does not support direct app installation, bookmark this page or open STORYNORA in Chrome, Edge, or Safari.',
    gotIt: 'Got it',
    close: 'Close',
    updateAvailableTitle: 'A new version of STORYNORA is ready',
    updateAvailableBody: 'Update when you are ready to load the newest improvements.',
    updateAction: 'Update STORYNORA',
    updateLater: 'Later',
    updateBusyNote: 'Please finish your active upload or save before updating.',
    offlineBanner: 'You are offline. Reconnect to sync photos, stories, and invitations.',
    offlineUploadError:
      'You are currently offline. Your selected files are still safe here—please reconnect to the internet and try uploading again.',
  },
  ro: {
    navButton: 'Instalează STORYNORA',
    navButtonCompact: 'Instalează',
    heroButton: 'Instalează STORYNORA',
    workspaceHeaderButton: 'Instalează aplicația',
    workspaceBannerTitle: 'Instalează STORYNORA pe telefon',
    workspaceBannerSubtitle: 'Păstrează amintirile familiei aproape, oriunde te-ai afla.',
    workspaceBannerAction: 'Instalează aplicația',
    workspaceBannerDismiss: 'Ascunde bannerul de instalare',
    installedBadge: 'Aplicație instalată',
    iosTitle: 'Instalează STORYNORA pe iPhone sau iPad',
    iosSubtitle: 'Adaugă STORYNORA pe ecranul principal în patru pași simpli—fără App Store.',
    iosChromeNote:
      'Folosești Chrome sau alt browser pe iPhone? Apple permite instalarea aplicațiilor web doar din Safari. Deschide STORYNORA în Safari pentru a o adăuga.',
    iosSteps: [
      {
        title: '1. Deschide STORYNORA în Safari',
        detail: 'Asigură-te că accesezi pagina din Apple Safari pe iPhone sau iPad.',
      },
      {
        title: '2. Apasă butonul Share (Partajare)',
        detail: 'Apasă pictograma cu pătrat și săgeată în sus din bara de jos sau de sus din Safari.',
      },
      {
        title: '3. Alege „Add to Home Screen”',
        detail: 'Derulează meniul și selectează „Add to Home Screen” (Adaugă pe ecranul principal).',
      },
      {
        title: '4. Apasă „Add” pentru confirmare',
        detail: 'Confirmă numele STORYNORA și deschide aplicația direct de pe ecranul principal.',
      },
    ],
    desktopTitle: 'Instalează aplicația STORYNORA pe desktop',
    desktopSubtitle: 'Deschide arhiva privată a familiei într-o fereastră dedicată, fără distrageri.',
    desktopChromeEdge:
      'În Google Chrome sau Microsoft Edge: apasă pictograma de instalare din dreapta barei de adrese sau deschide meniul browserului și alege „Install STORYNORA”.',
    desktopSafariMac:
      'În Safari pe Mac: alege File -> Add to Dock din meniul de sus, sau apasă Share și selectează Add to Dock.',
    desktopFirefoxNote:
      'Dacă browserul actual nu suportă instalarea directă pe desktop, salvează pagina la favorite sau deschide STORYNORA în Chrome, Edge ori Safari.',
    gotIt: 'Am înțeles',
    close: 'Închide',
    updateAvailableTitle: 'Este disponibilă o versiune nouă STORYNORA',
    updateAvailableBody: 'Actualizează când ești pregătit pentru a încărca cele mai noi îmbunătățiri.',
    updateAction: 'Actualizează STORYNORA',
    updateLater: 'Mai târziu',
    updateBusyNote: 'Finalizează încărcarea sau salvarea activă înainte de actualizare.',
    offlineBanner: 'Ești offline. Reconectează-te pentru a sincroniza fotografii, povești și invitații.',
    offlineUploadError:
      'Ești offline momentan. Fișierele selectate au rămas în siguranță aici—reconectează-te la internet și încearcă din nou.',
  },
  es: {
    navButton: 'Instalar STORYNORA',
    navButtonCompact: 'Instalar',
    heroButton: 'Instalar STORYNORA',
    workspaceHeaderButton: 'Instalar app',
    workspaceBannerTitle: 'Instala STORYNORA en tu teléfono',
    workspaceBannerSubtitle: 'Lleva los recuerdos de tu familia contigo, vayas donde vayas.',
    workspaceBannerAction: 'Instalar app',
    workspaceBannerDismiss: 'Ocultar aviso de instalación',
    installedBadge: 'App instalada',
    iosTitle: 'Instala STORYNORA en iPhone o iPad',
    iosSubtitle: 'Añade STORYNORA a tu pantalla de inicio en cuatro pasos sencillos, sin App Store.',
    iosChromeNote:
      '¿Usas Chrome u otro navegador en iPhone? Apple exige instalar las apps web desde Safari. Abre STORYNORA en Safari primero para añadirla.',
    iosSteps: [
      {
        title: '1. Abre STORYNORA en Safari',
        detail: 'Asegúrate de estar viendo esta página en Apple Safari desde tu iPhone o iPad.',
      },
      {
        title: '2. Toca el botón Compartir',
        detail: 'Toca el icono del cuadrado con una flecha hacia arriba en la barra de Safari.',
      },
      {
        title: '3. Elige «Añadir a pantalla de inicio»',
        detail: 'Desliza hacia abajo en el menú y pulsa «Añadir a pantalla de inicio».',
      },
      {
        title: '4. Toca «Añadir» para confirmar',
        detail: 'Confirma el nombre STORYNORA y ábrela cuando quieras desde tu pantalla de inicio.',
      },
    ],
    desktopTitle: 'Instala STORYNORA en tu ordenador',
    desktopSubtitle: 'Abre tu archivo familiar privado en una ventana dedicada y serena.',
    desktopChromeEdge:
      'En Google Chrome o Microsoft Edge: haz clic en el icono de instalación a la derecha de la barra de direcciones, o abre el menú y selecciona «Instalar STORYNORA».',
    desktopSafariMac:
      'En Safari para Mac: abre Archivo -> Añadir al Dock en la barra superior, o pulsa Compartir y elige Añadir al Dock.',
    desktopFirefoxNote:
      'Si tu navegador actual no permite instalación directa en escritorio, guarda la página en marcadores o abre STORYNORA en Chrome, Edge o Safari.',
    gotIt: 'Entendido',
    close: 'Cerrar',
    updateAvailableTitle: 'Hay una nueva versión de STORYNORA lista',
    updateAvailableBody: 'Actualiza cuando termines para disfrutar de las últimas mejoras.',
    updateAction: 'Actualizar STORYNORA',
    updateLater: 'Más tarde',
    updateBusyNote: 'Termina tu subida o guardado activo antes de actualizar.',
    offlineBanner: 'Estás sin conexión. Vuelve a conectarte para sincronizar fotos, historias e invitaciones.',
    offlineUploadError:
      'Estás sin conexión. Tus archivos seleccionados siguen aquí a salvo: vuelve a conectarte a internet e intenta subirlos de nuevo.',
  },
  fr: {
    navButton: 'Installer STORYNORA',
    navButtonCompact: 'Installer',
    heroButton: 'Installer STORYNORA',
    workspaceHeaderButton: "Installer l'app",
    workspaceBannerTitle: 'Installez STORYNORA sur votre téléphone',
    workspaceBannerSubtitle: 'Gardez les souvenirs de votre famille près de vous, partout.',
    workspaceBannerAction: "Installer l'app",
    workspaceBannerDismiss: "Masquer la bannière d'installation",
    installedBadge: 'Application installée',
    iosTitle: 'Installer STORYNORA sur iPhone ou iPad',
    iosSubtitle: "Ajoutez STORYNORA à l'écran d'accueil en quatre étapes rapides, sans App Store.",
    iosChromeNote:
      "Vous utilisez Chrome ou un autre navigateur sur iPhone ? Apple impose l'ajout des applications web depuis Safari. Ouvrez STORYNORA dans Safari pour l'installer.",
    iosSteps: [
      {
        title: '1. Ouvrez STORYNORA dans Safari',
        detail: 'Assurez-vous de consulter cette page dans Apple Safari sur votre iPhone ou iPad.',
      },
      {
        title: '2. Touchez le bouton Partager',
        detail: "Touchez l'icône carrée avec une flèche vers le haut dans la barre d'outils Safari.",
      },
      {
        title: "3. Choisissez « Sur l'écran d'accueil »",
        detail: "Faites défiler la feuille de partage et touchez « Sur l'écran d'accueil ».",
      },
      {
        title: '4. Touchez « Ajouter » pour confirmer',
        detail: "Confirmez le nom STORYNORA et lancez l'application directement depuis votre écran d'accueil.",
      },
    ],
    desktopTitle: "Installer l'application STORYNORA",
    desktopSubtitle: 'Ouvrez vos archives familiales privées dans une fenêtre dédiée et apaisée.',
    desktopChromeEdge:
      'Dans Google Chrome ou Microsoft Edge : cliquez sur l’icône d’installation à droite de la barre d’adresse, ou ouvrez le menu et choisissez « Installer STORYNORA ».',
    desktopSafariMac:
      'Dans Safari sur Mac : ouvrez Fichier -> Ajouter au Dock dans la barre des menus, ou cliquez sur Partager puis Ajouter au Dock.',
    desktopFirefoxNote:
      "Si votre navigateur actuel ne prend pas en charge l'installation sur ordinateur, ajoutez cette page en favori ou ouvrez STORYNORA dans Chrome, Edge ou Safari.",
    gotIt: 'Compris',
    close: 'Fermer',
    updateAvailableTitle: 'Une nouvelle version de STORYNORA est prête',
    updateAvailableBody: 'Mettez à jour quand vous le souhaitez pour profiter des dernières améliorations.',
    updateAction: 'Mettre à jour STORYNORA',
    updateLater: 'Plus tard',
    updateBusyNote: 'Veuillez terminer votre envoi ou enregistrement en cours avant de mettre à jour.',
    offlineBanner: 'Vous êtes hors ligne. Reconnectez-vous pour synchroniser photos, récits et invitations.',
    offlineUploadError:
      'Vous êtes actuellement hors ligne. Vos fichiers sélectionnés restent conservés ici en sécurité : reconnectez-vous à internet et réessayez.',
  },
};

export function getPwaStrings(language: SupportedLanguage): PwaCopy {
  return PWA_TRANSLATIONS[language] || PWA_TRANSLATIONS.en;
}
