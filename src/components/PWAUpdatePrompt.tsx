import { RefreshCw, X } from 'lucide-react';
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
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-50 rounded-2xl border p-4 shadow-xl"
      style={{
        backgroundColor: 'var(--app-surface)',
        borderColor: 'var(--app-border)',
        color: 'var(--app-text)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold" style={{ color: 'var(--app-text)' }}>
            {copy.updateAvailableTitle}
          </p>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
            {hasActiveBusyOperation ? copy.updateBusyNote : copy.updateAvailableBody}
          </p>
        </div>
        <button
          type="button"
          onClick={dismissUpdatePrompt}
          aria-label={copy.close}
          className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] -mt-1.5 -mr-1.5 rounded-lg flex items-center justify-center hover:bg-black/5 shrink-0"
          style={{ color: 'var(--app-muted)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 app-btn-row app-mobile-stack gap-2">
        <button
          type="button"
          disabled={isApplyingUpdate || hasActiveBusyOperation}
          onClick={() => applyAppUpdate()}
          className="app-btn-primary min-h-[44px] px-4 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-95 disabled:opacity-55"
        >
          <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isApplyingUpdate ? 'animate-spin' : ''}`} />
          <span>{copy.updateAction}</span>
        </button>
        <button
          type="button"
          onClick={dismissUpdatePrompt}
          className="app-btn-secondary min-h-[44px] px-3.5 rounded-xl border text-xs font-medium transition-colors"
        >
          {copy.updateLater}
        </button>
      </div>
    </div>
  );
}
