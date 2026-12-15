import type { SupportedLanguage } from './i18n';

export interface InstallPopupCopy {
  desktopInstallNow: string;
  androidTitle: string;
  androidSubtitle: string;
  androidDownloadingNote: string;
  androidDownloadAction: string;
  androidInstallNote: string;
}

const COPY: Record<SupportedLanguage, InstallPopupCopy> = {
  en: {
    desktopInstallNow: 'Install STORYNORA',
    androidTitle: 'Install STORYNORA on Android',
    androidSubtitle: 'Get the mobile app for your Android phone.',
    androidDownloadingNote:
      'You are about to download the latest version of the STORYNORA mobile app (APK).',
    androidDownloadAction: 'Download latest APK',
    androidInstallNote:
      'When the download finishes, open the file and tap Install. Android may ask you to allow installs from this browser.',
  },
  ro: {
    desktopInstallNow: 'Instalează STORYNORA',
    androidTitle: 'Instalează STORYNORA pe Android',
    androidSubtitle: 'Obține aplicația mobilă pentru telefonul tău Android.',
    androidDownloadingNote:
      'Urmează să descarci ultima versiune a aplicației mobile STORYNORA (APK).',
    androidDownloadAction: 'Descarcă ultimul APK',
    androidInstallNote:
      'Când descărcarea se termină, deschide fișierul și apasă Instalează. Android poate cere permisiunea de a instala din acest browser.',
  },
  es: {
    desktopInstallNow: 'Instalar STORYNORA',
    androidTitle: 'Instalar STORYNORA en Android',
    androidSubtitle: 'Obtén la aplicación móvil para tu teléfono Android.',
    androidDownloadingNote:
      'Estás a punto de descargar la última versión de la aplicación móvil de STORYNORA (APK).',
    androidDownloadAction: 'Descargar el APK más reciente',
    androidInstallNote:
      'Cuando termine la descarga, abre el archivo y toca Instalar. Android puede pedirte permiso para instalar desde este navegador.',
  },
  fr: {
    desktopInstallNow: 'Installer STORYNORA',
    androidTitle: 'Installer STORYNORA sur Android',
    androidSubtitle: "Obtenez l'application mobile pour votre téléphone Android.",
    androidDownloadingNote:
      "Vous êtes sur le point de télécharger la dernière version de l'application mobile STORYNORA (APK).",
    androidDownloadAction: 'Télécharger le dernier APK',
    androidInstallNote:
      "Une fois le téléchargement terminé, ouvrez le fichier et appuyez sur Installer. Android peut demander l'autorisation d'installer depuis ce navigateur.",
  },
};

export function getInstallPopupStrings(language: SupportedLanguage): InstallPopupCopy {
  return COPY[language] ?? COPY.en;
}
