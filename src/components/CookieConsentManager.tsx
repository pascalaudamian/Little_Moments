import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useI18n } from '../lib/i18n';
import {
  clearOptionalConsentStorage,
  CONSENT_ID_COOKIE,
  CONSENT_STATE_COOKIE,
  COOKIE_INVENTORY_HEADERS,
  emitConsentUpdated,
  fetchServerPrivacyConsent,
  getCookieInventoryRows,
  PRIVACY_POLICY_VERSION,
  readBrowserCookie,
  readStoredConsent,
  subscribeOpenCookieSettings,
  writeBrowserCookie,
  type ConsentPreferences,
} from '../lib/privacyConsent';

type Language = 'en' | 'ro' | 'es' | 'fr';

const POLICY_VERSION = PRIVACY_POLICY_VERSION;
const STATE_COOKIE = CONSENT_STATE_COOKIE;
const ID_COOKIE = CONSENT_ID_COOKIE;
const COPY: Record<Language, Record<string, string>> = {
  en: {
    title: 'Your privacy matters.',
    intro: 'We use essential cookies to keep STORYNORA secure and working. Optional categories stay off unless you choose them.',
    accept: 'Accept all', reject: 'Reject optional', customize: 'Customize', save: 'Save choices', close: 'Close settings',
    necessary: 'Strictly necessary', necessaryHelp: 'Security, authentication, and saving your privacy choices. Always on.',
    preferences: 'Preferences', preferencesHelp: 'Remember optional interface and personalization choices.',
    analytics: 'Analytics', analyticsHelp: 'Optional, privacy-conscious usage measurement. No analytics service is active.',
    marketing: 'Marketing', marketingHelp: 'Optional campaign measurement. No marketing tracker is active.',
    inventory: 'Cookie & storage inventory',
    inventoryText: 'lm_admin_session and lm_family_session: essential authentication and access cookies. storynora_consent_id: essential anonymous preference record key. storynora_consent: your optional-category choices. No analytics or marketing cookies are currently set by STORYNORA.',
    settings: 'Cookie settings', localOnly: 'Saved on this device. Server-side consent storage is unavailable right now.',
    policyLabel: 'Policy version', withdrawnNote: 'Optional categories withdrawn — only strictly necessary cookies are active.',
  },
  ro: {
    title: 'Confidențialitatea ta contează.',
    intro: 'Folosim cookie-uri esențiale pentru securitatea și funcționarea STORYNORA. Categoriile opționale rămân dezactivate până alegi tu.',
    accept: 'Acceptă toate', reject: 'Respinge opționalele', customize: 'Personalizează', save: 'Salvează opțiunile', close: 'Închide setările',
    necessary: 'Strict necesare', necessaryHelp: 'Securitate, autentificare și salvarea alegerilor tale. Mereu active.',
    preferences: 'Preferințe', preferencesHelp: 'Rețin preferințele opționale ale interfeței.',
    analytics: 'Analiză', analyticsHelp: 'Măsurare opțională și discretă. Nu este activ niciun serviciu de analiză.',
    marketing: 'Marketing', marketingHelp: 'Măsurarea opțională a campaniilor. Nu este activ niciun instrument de marketing.',
    inventory: 'Inventar cookie-uri și stocare',
    inventoryText: 'lm_admin_session și lm_family_session: cookie-uri esențiale pentru autentificare și acces. storynora_consent_id: cheie anonimă pentru preferințe. storynora_consent: alegerile tale opționale. STORYNORA nu setează cookie-uri de analiză sau marketing.',
    settings: 'Setări cookie', localOnly: 'Salvat pe acest dispozitiv. Salvarea pe server nu este disponibilă acum.',
    policyLabel: 'Versiune politică', withdrawnNote: 'Categoriile opționale sunt retrase — sunt active doar cookie-urile strict necesare.',
  },
  es: {
    title: 'Tu privacidad importa.',
    intro: 'Usamos cookies esenciales para que STORYNORA sea segura y funcione. Las categorías opcionales permanecen desactivadas hasta que las elijas.',
    accept: 'Aceptar todo', reject: 'Rechazar opcionales', customize: 'Personalizar', save: 'Guardar opciones', close: 'Cerrar ajustes',
    necessary: 'Estrictamente necesarias', necessaryHelp: 'Seguridad, autenticación y guardado de tus opciones. Siempre activas.',
    preferences: 'Preferencias', preferencesHelp: 'Recordar opciones opcionales de interfaz y personalización.',
    analytics: 'Analítica', analyticsHelp: 'Medición opcional y respetuosa. No hay ningún servicio de analítica activo.',
    marketing: 'Marketing', marketingHelp: 'Medición opcional de campañas. No hay ningún rastreador de marketing activo.',
    inventory: 'Inventario de cookies y almacenamiento',
    inventoryText: 'lm_admin_session y lm_family_session: cookies esenciales de autenticación y acceso. storynora_consent_id: clave anónima para preferencias. storynora_consent: tus opciones opcionales. STORYNORA no establece cookies de analítica ni marketing.',
    settings: 'Ajustes de cookies', localOnly: 'Guardado en este dispositivo. El almacenamiento en servidor no está disponible ahora.',
    policyLabel: 'Versión de política', withdrawnNote: 'Categorías opcionales retiradas — solo permanecen activas las cookies necesarias.',
  },
  fr: {
    title: 'Votre vie privée compte.',
    intro: 'Nous utilisons des cookies essentiels pour sécuriser STORYNORA et assurer son fonctionnement. Les catégories facultatives restent désactivées jusqu’à votre choix.',
    accept: 'Tout accepter', reject: 'Refuser les options', customize: 'Personnaliser', save: 'Enregistrer mes choix', close: 'Fermer les réglages',
    necessary: 'Strictement nécessaires', necessaryHelp: 'Sécurité, authentification et enregistrement de vos choix. Toujours actifs.',
    preferences: 'Préférences', preferencesHelp: 'Mémoriser les choix facultatifs de l’interface.',
    analytics: 'Analytique', analyticsHelp: 'Mesure facultative et respectueuse. Aucun service analytique n’est actif.',
    marketing: 'Marketing', marketingHelp: 'Mesure facultative des campagnes. Aucun traceur marketing n’est actif.',
    inventory: 'Inventaire des cookies et du stockage',
    inventoryText: 'lm_admin_session et lm_family_session : cookies essentiels d’authentification et d’accès. storynora_consent_id : identifiant anonyme de préférences. storynora_consent : vos choix facultatifs. STORYNORA ne dépose actuellement aucun cookie analytique ou marketing.',
    settings: 'Réglages des cookies', localOnly: 'Enregistré sur cet appareil. Le stockage serveur est indisponible pour le moment.',
    policyLabel: 'Version de politique', withdrawnNote: 'Catégories facultatives retirées — seuls les cookies nécessaires restent actifs.',
  },
};

export function CookieConsentManager() {
  const { language } = useI18n();
  const prefersReducedMotion = useReducedMotion();
  const [consent, setConsent] = useState<ConsentPreferences | null>(null);
  const [open, setOpen] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [draft, setDraft] = useState<ConsentPreferences>({
    necessary: true,
    preferences: false,
    analytics: false,
    marketing: false,
  });
  const [withdrawnAt, setWithdrawnAt] = useState<string | null>(null);
  const [serverUnavailable, setServerUnavailable] = useState(false);
  const userInteractedRef = useRef(false);
  const copy = COPY[language];
  const inventoryHeaders = COOKIE_INVENTORY_HEADERS[language] || COOKIE_INVENTORY_HEADERS.en;
  const inventoryRows = getCookieInventoryRows(language);

  useEffect(() => {
    const saved = readStoredConsent();
    if (saved) {
      setConsent(saved);
      setDraft(saved);
      if (!saved.preferences && !saved.analytics && !saved.marketing) {
        clearOptionalConsentStorage(saved);
      }
    }

    let cancelled = false;
    void fetchServerPrivacyConsent().then((serverRecord) => {
      if (cancelled || !serverRecord || userInteractedRef.current) return;
      if (serverRecord.consentId && !readBrowserCookie(ID_COOKIE)) {
        writeBrowserCookie(ID_COOKIE, serverRecord.consentId);
      }
      const next: ConsentPreferences = {
        necessary: true,
        preferences: serverRecord.preferences,
        analytics: serverRecord.analytics,
        marketing: serverRecord.marketing,
      };
      if (!readStoredConsent()) {
        writeBrowserCookie(STATE_COOKIE, JSON.stringify(next));
      }
      setConsent(next);
      setDraft(next);
      setWithdrawnAt(serverRecord.withdrawnAt);
      emitConsentUpdated(serverRecord);
    });

    const unsubscribeOpen = subscribeOpenCookieSettings(() => {
      const current = readStoredConsent() ?? {
        necessary: true,
        preferences: false,
        analytics: false,
        marketing: false,
      };
      setDraft(current);
      setOpen(true);
      setCustomize(true);
    });

    return () => {
      cancelled = true;
      unsubscribeOpen();
    };
  }, []);

  useEffect(() => {
    if (!serverUnavailable) return;
    const timer = window.setTimeout(() => setServerUnavailable(false), 4500);
    return () => window.clearTimeout(timer);
  }, [serverUnavailable]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const save = async (next: ConsentPreferences, source: 'banner' | 'settings') => {
    userInteractedRef.current = true;
    const consentId = readBrowserCookie(ID_COOKIE) || crypto.randomUUID();
    writeBrowserCookie(ID_COOKIE, consentId);
    writeBrowserCookie(STATE_COOKIE, JSON.stringify(next));
    clearOptionalConsentStorage(next);
    setConsent(next);
    setDraft(next);
    setOpen(false);
    setCustomize(false);
    setServerUnavailable(false);

    const allOptionalOff = !next.preferences && !next.analytics && !next.marketing;
    const nowIso = new Date().toISOString();
    const optimisticWithdrawn = allOptionalOff ? nowIso : null;
    setWithdrawnAt(optimisticWithdrawn);

    emitConsentUpdated({
      consentId,
      ...next,
      policyVersion: POLICY_VERSION,
      updatedAt: nowIso,
      withdrawnAt: optimisticWithdrawn,
    });

    try {
      const response = await fetch('/api/privacy/consent', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ consentId, ...next, policyVersion: POLICY_VERSION, source }),
      });
      if (!response.ok) {
        setServerUnavailable(true);
        return;
      }
      const data = (await response.json().catch(() => null)) as {
        consent?: { updatedAt?: string | null; withdrawnAt?: string | null };
      } | null;
      const confirmedWithdrawn = data?.consent?.withdrawnAt ?? optimisticWithdrawn;
      setWithdrawnAt(confirmedWithdrawn);
      emitConsentUpdated({
        consentId,
        ...next,
        policyVersion: POLICY_VERSION,
        updatedAt: data?.consent?.updatedAt ?? nowIso,
        withdrawnAt: confirmedWithdrawn,
      });
    } catch {
      setServerUnavailable(true);
    }
  };

  const showDialog = !consent || open;
  const showLocalNotice = Boolean(consent && !open && serverUnavailable);

  return (
    <AnimatePresence>
      {showLocalNotice && (
        <motion.div
          key="cookie-local-notice"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-4 right-3 left-3 sm:left-auto sm:right-4 z-[60] pointer-events-none flex flex-col items-end gap-2"
        >
          <span
            className="max-w-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2 text-xs text-[var(--app-muted)] shadow-md"
            role="status"
          >
            {copy.localOnly}
          </span>
        </motion.div>
      )}
      {showDialog && (
        <motion.section
          key="cookie-consent-dialog"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 bottom-0 z-[100] border-t border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] shadow-[0_-12px_40px_rgba(40,30,25,0.16)] pb-safe"
          aria-labelledby="cookie-consent-title"
          role="dialog"
          aria-modal={open ? 'true' : 'false'}
        >
      <div className="mx-auto flex max-h-[80dvh] sm:max-h-[88vh] max-w-6xl flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0 flex-1 max-w-3xl">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--app-primary)]">
              STORYNORA · PRIVACY · {copy.policyLabel}: {POLICY_VERSION}
            </p>
            <h2 id="cookie-consent-title" className="font-serif-display text-2xl sm:text-3xl">
              {copy.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--app-muted)]">{copy.intro}</p>
            {withdrawnAt && (
              <p className="mt-1.5 text-xs font-medium text-[var(--app-primary)]">
                {copy.withdrawnNote}
              </p>
            )}
          </div>
          {open && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[44px] sm:min-h-[38px] rounded-md px-3 py-2 text-sm underline underline-offset-4 shrink-0 focus-visible:outline focus-visible:outline-2"
            >
              {copy.close}
            </button>
          )}
        </div>

        {customize && (
          <div className="grid gap-3 sm:grid-cols-2">
            {(['necessary', 'preferences', 'analytics', 'marketing'] as const).map((key) => {
              const disabled = key === 'necessary';
              const descriptions = {
                necessary: copy.necessaryHelp,
                preferences: copy.preferencesHelp,
                analytics: copy.analyticsHelp,
                marketing: copy.marketingHelp,
              };
              return (
                <label
                  key={key}
                  className="flex items-start gap-3 rounded-lg border border-[var(--app-border)] p-3"
                >
                  <input
                    type="checkbox"
                    className="mt-1 size-4 accent-[var(--app-primary)]"
                    checked={draft[key]}
                    disabled={disabled}
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, [key]: event.target.checked }))
                    }
                  />
                  <span>
                    <span className="block text-sm font-semibold">{copy[key]}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-[var(--app-muted)]">
                      {descriptions[key]}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        )}

        <details className="text-sm">
          <summary className="w-fit cursor-pointer font-medium underline underline-offset-4">
            {copy.inventory}
          </summary>
          <p className="mt-2 max-w-4xl text-xs leading-relaxed text-[var(--app-muted)]">
            {copy.inventoryText}
          </p>
          <div className="mt-3 overflow-x-auto rounded-lg border border-[var(--app-border)]">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[var(--app-border)] bg-[var(--app-background)] text-[var(--app-text)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">{inventoryHeaders.name}</th>
                  <th className="px-3 py-2 font-semibold">{inventoryHeaders.provider}</th>
                  <th className="px-3 py-2 font-semibold">{inventoryHeaders.purpose}</th>
                  <th className="px-3 py-2 font-semibold">{inventoryHeaders.category}</th>
                  <th className="px-3 py-2 font-semibold">{inventoryHeaders.expiration}</th>
                  <th className="px-3 py-2 font-semibold">{inventoryHeaders.party}</th>
                  <th className="px-3 py-2 font-semibold">{inventoryHeaders.consentRequired}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)] text-[var(--app-muted)]">
                {inventoryRows.map((row) => (
                  <tr key={row.name}>
                    <td className="px-3 py-2 font-mono text-[11px] font-medium text-[var(--app-text)]">
                      {row.name}
                    </td>
                    <td className="px-3 py-2">{row.provider}</td>
                    <td className="px-3 py-2">{row.purpose}</td>
                    <td className="px-3 py-2">{row.category}</td>
                    <td className="px-3 py-2">{row.expiration}</td>
                    <td className="px-3 py-2">{row.party}</td>
                    <td className="px-3 py-2">{row.consentRequired}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          {!customize && (
            <>
              <button
                type="button"
                onClick={() =>
                  void save(
                    { necessary: true, preferences: true, analytics: true, marketing: true },
                    'banner'
                  )
                }
                className="min-h-11 rounded-md bg-[var(--app-primary)] px-5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {copy.accept}
              </button>
              <button
                type="button"
                onClick={() =>
                  void save(
                    { necessary: true, preferences: false, analytics: false, marketing: false },
                    'banner'
                  )
                }
                className="min-h-11 rounded-md border border-[var(--app-border)] px-5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {copy.reject}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomize(true);
                  setOpen(true);
                }}
                className="min-h-11 rounded-md border border-[var(--app-border)] px-5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {copy.customize}
              </button>
            </>
          )}
          {customize && (
            <>
              <button
                type="button"
                onClick={() => void save(draft, 'settings')}
                className="min-h-11 rounded-md bg-[var(--app-primary)] px-5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {copy.save}
              </button>
              <button
                type="button"
                onClick={() =>
                  void save(
                    { necessary: true, preferences: false, analytics: false, marketing: false },
                    'settings'
                  )
                }
                className="min-h-11 rounded-md border border-[var(--app-border)] px-5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {copy.reject}
              </button>
            </>
          )}
        </div>
      </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
