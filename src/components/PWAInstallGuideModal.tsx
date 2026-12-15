import { useEffect } from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { BRAND } from '../lib/brand';
import { useI18n } from '../lib/i18n';
import { getPwaStrings } from '../lib/pwaI18n';
import { getInstallPopupStrings } from '../lib/installPopupI18n';
import { usePWA } from './PWAContext';

export const ANDROID_APK_URL = '/downloads/storynora-latest.apk';

export function PWAInstallGuideModal() {
  const { guideMode, closeGuide, isSafariIOS, canPromptNatively, triggerInstall } = usePWA();
  const { language } = useI18n();
  const copy = getPwaStrings(language);
  const popup = getInstallPopupStrings(language);

  useEffect(() => {
    if (!guideMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeGuide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideMode, closeGuide]);

  if (!guideMode) return null;

  const isIos = guideMode === 'ios';
  const isAndroid = guideMode === 'android';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-guide-modal-title"
      onClick={closeGuide}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden pb-safe"
        style={{
          backgroundColor: '#FBF5EE',
          borderColor: 'rgba(185, 145, 98, 0.42)',
          color: BRAND.palette.charcoal,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 sm:px-6 sm:py-5 border-b flex items-start justify-between gap-3"
          style={{
            backgroundColor: '#FFFFFF',
            borderColor: 'rgba(185, 145, 98, 0.25)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: BRAND.palette.burgundy,
                color: '#FBF5EE',
              }}
              aria-hidden="true"
            >
              {isIos || isAndroid ? <Smartphone className="w-5 h-5" /> : <Monitor className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2
                id="pwa-guide-modal-title"
                className="font-serif-display text-xl sm:text-2xl font-medium leading-tight"
                style={{ color: BRAND.palette.charcoal }}
              >
                {isAndroid ? popup.androidTitle : isIos ? copy.iosTitle : copy.desktopTitle}
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm" style={{ color: BRAND.palette.muted }}>
                {isAndroid ? popup.androidSubtitle : isIos ? copy.iosSubtitle : copy.desktopSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeGuide}
            aria-label={copy.close}
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center transition-colors hover:bg-black/5 shrink-0"
            style={{ color: BRAND.palette.muted }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 max-h-[75dvh] overflow-y-auto">
          {isAndroid ? (
            <div className="space-y-3">
              <div
                className="rounded-2xl border p-4 text-sm leading-relaxed"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: 'rgba(185, 145, 98, 0.28)',
                  color: BRAND.palette.charcoal,
                }}
              >
                {popup.androidDownloadingNote}
              </div>
              <a
                href={ANDROID_APK_URL}
                download
                className="w-full min-h-[46px] rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95"
                style={{ backgroundColor: BRAND.palette.burgundy }}
              >
                <Download className="w-4 h-4" />
                {popup.androidDownloadAction}
              </a>
              <p className="text-xs leading-relaxed" style={{ color: BRAND.palette.muted }}>
                {popup.androidInstallNote}
              </p>
            </div>
          ) : isIos ? (
            <>
              <div
                className="rounded-2xl border p-3.5 text-xs sm:text-sm leading-relaxed"
                style={{
                  backgroundColor: isSafariIOS
                    ? 'rgba(185, 145, 98, 0.12)'
                    : 'rgba(125, 36, 59, 0.08)',
                  borderColor: isSafariIOS
                    ? 'rgba(185, 145, 98, 0.36)'
                    : 'rgba(125, 36, 59, 0.28)',
                  color: BRAND.palette.charcoal,
                }}
              >
                {copy.iosChromeNote}
              </div>

              <ol className="space-y-2.5">
                {copy.iosSteps.map((step, index) => (
                  <li
                    key={step.title}
                    className="rounded-2xl border p-3.5 flex items-start gap-3"
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderColor: 'rgba(185, 145, 98, 0.28)',
                    }}
                  >
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5"
                      style={{
                        backgroundColor: index === 1 ? BRAND.palette.burgundy : '#F5ECE2',
                        color: index === 1 ? '#FBF5EE' : BRAND.palette.burgundy,
                      }}
                      aria-hidden="true"
                    >
                      {index === 1 ? <Share className="w-3.5 h-3.5" /> : index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold" style={{ color: BRAND.palette.charcoal }}>
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed" style={{ color: BRAND.palette.muted }}>
                        {step.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            canPromptNatively ? (
              <button
                type="button"
                onClick={() => {
                  void triggerInstall().then(() => closeGuide());
                }}
                className="w-full min-h-[46px] rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95"
                style={{ backgroundColor: BRAND.palette.burgundy }}
              >
                <Download className="w-4 h-4" />
                {popup.desktopInstallNow}
              </button>
            ) : (
            <div className="space-y-3">
              <div
                className="rounded-2xl border p-4 text-sm leading-relaxed"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: 'rgba(185, 145, 98, 0.28)',
                  color: BRAND.palette.charcoal,
                }}
              >
                {copy.desktopChromeEdge}
              </div>
              <div
                className="rounded-2xl border p-4 text-sm leading-relaxed"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: 'rgba(185, 145, 98, 0.28)',
                  color: BRAND.palette.charcoal,
                }}
              >
                {copy.desktopSafariMac}
              </div>
              <div
                className="rounded-2xl border p-3.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'rgba(185, 145, 98, 0.12)',
                  borderColor: 'rgba(185, 145, 98, 0.34)',
                  color: BRAND.palette.muted,
                }}
              >
                {copy.desktopFirefoxNote}
              </div>
            </div>
            )
          )}

          <button
            type="button"
            onClick={closeGuide}
            className="w-full min-h-[46px] rounded-xl text-sm font-medium text-white transition-opacity hover:opacity-95"
            style={{ backgroundColor: BRAND.palette.burgundy }}
          >
            {copy.gotIt}
          </button>
        </div>
      </div>
    </div>
  );
}

export default PWAInstallGuideModal;
