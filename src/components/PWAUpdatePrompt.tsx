import { RefreshCw, X } from 'lucide-react';
import { BRAND } from '../lib/brand';
import { useI18n } from '../lib/i18n';
import { getPwaStrings } from '../lib/pwaI18n';
import { usePWA } from './PWAContext';

export function PWAUpdatePrompt() {
  const {
    updateAvailable,
    isApplyingUpdate,
    hasActiveBusyOperation,
    applyAppUpdate,
    dismissUpdatePrompt,
  } = usePWA();
  const { language } = useI18n();
  const copy = getPwaStrings(language);

  if (!updateAvailable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-50 rounded-2xl border p-4 shadow-xl pb-safe"
      style={{
        backgroundColor: '#FFFFFF',
        borderColor: 'rgba(185, 145, 98, 0.5)',
        color: BRAND.palette.charcoal,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold" style={{ color: BRAND.palette.charcoal }}>
            {copy.updateAvailableTitle}
          </p>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: BRAND.palette.muted }}>
            {hasActiveBusyOperation ? copy.updateBusyNote : copy.updateAvailableBody}
          </p>
        </div>
        <button
          type="button"
          onClick={dismissUpdatePrompt}
          aria-label={copy.close}
          className="min-h-[36px] min-w-[36px] -mt-1 -mr-1 rounded-lg flex items-center justify-center hover:bg-black/5 shrink-0"
          style={{ color: BRAND.palette.muted }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          disabled={isApplyingUpdate || hasActiveBusyOperation}
          onClick={() => applyAppUpdate()}
          className="min-h-[42px] px-4 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 disabled:opacity-55"
          style={{ backgroundColor: BRAND.palette.burgundy }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isApplyingUpdate ? 'animate-spin' : ''}`} />
          <span>{copy.updateAction}</span>
        </button>
        <button
          type="button"
          onClick={dismissUpdatePrompt}
          className="min-h-[42px] px-3.5 rounded-xl border text-xs font-medium transition-colors hover:bg-black/5"
          style={{
            borderColor: 'rgba(185, 145, 98, 0.42)',
            color: BRAND.palette.charcoal,
          }}
        >
          {copy.updateLater}
        </button>
      </div>
    </div>
  );
}
