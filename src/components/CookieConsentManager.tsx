import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';

type Consent = { necessary: true; preferences: boolean; analytics: boolean; marketing: boolean };
type Language = 'en' | 'ro' | 'es' | 'fr';

const POLICY_VERSION = '2026-01';
const STATE_COOKIE = 'storynora_consent';
const ID_COOKIE = 'storynora_consent_id';
const COPY: Record<Language, Record<string, string>> = {
  en: {
    title: 'Your privacy matters.',
    intro: 'We use essential cookies to keep STORYNORA secure and working. Optional categories stay off unless you choose them.',
    accept: 'Accept all', reject: 'Reject optional', customize: 'Customize', save: 'Save choices', close: 'Close settings',
    necessary: 'Strictly necessary', necessaryHelp: 'Security, authentication, and saving your privacy choices. Always on.',
    preferences: 'Preferences', preferencesHelp: 'Remember optional interface and personalization choices.',
    analytics: 'Analytics', analyticsHelp: 'Optional, privacy-conscious usage measurement. No analytics service is active.',
    marketing: 'Marketing', marketingHelp: 'Optional campaign measurement. No marketing tracker is active.',
    inventory: 'Cookie inventory', inventoryText: 'lm_admin_session and lm_family_session: essential authentication and access cookies. storynora_consent_id: essential anonymous preference record key. storynora_consent: your optional-category choices. No analytics or marketing cookies are currently set by STORYNORA.',
    settings: 'Cookie settings', localOnly: 'Saved on this device. Server-side consent storage is unavailable right now.',
  },
  ro: {
    title: 'Confidențialitatea ta contează.',
    intro: 'Folosim cookie-uri esențiale pentru securitatea și funcționarea STORYNORA. Categoriile opționale rămân dezactivate până alegi tu.',
    accept: 'Acceptă toate', reject: 'Respinge opționalele', customize: 'Personalizează', save: 'Salvează opțiunile', close: 'Închide setările',
    necessary: 'Strict necesare', necessaryHelp: 'Securitate, autentificare și salvarea alegerilor tale. Mereu active.',
    preferences: 'Preferințe', preferencesHelp: 'Rețin preferințele opționale ale interfeței.',
    analytics: 'Analiză', analyticsHelp: 'Măsurare opțională și discretă. Nu este activ niciun serviciu de analiză.',
    marketing: 'Marketing', marketingHelp: 'Măsurarea opțională a campaniilor. Nu este activ niciun instrument de marketing.',
    inventory: 'Lista cookie-urilor', inventoryText: 'lm_admin_session și lm_family_session: cookie-uri esențiale pentru autentificare și acces. storynora_consent_id: cheie anonimă pentru preferințe. storynora_consent: alegerile tale opționale. STORYNORA nu setează cookie-uri de analiză sau marketing.',
    settings: 'Setări cookie', localOnly: 'Salvat pe acest dispozitiv. Salvarea pe server nu este disponibilă acum.',
  },
  es: {
    title: 'Tu privacidad importa.',
    intro: 'Usamos cookies esenciales para que STORYNORA sea segura y funcione. Las categorías opcionales permanecen desactivadas hasta que las elijas.',
    accept: 'Aceptar todo', reject: 'Rechazar opcionales', customize: 'Personalizar', save: 'Guardar opciones', close: 'Cerrar ajustes',
    necessary: 'Estrictamente necesarias', necessaryHelp: 'Seguridad, autenticación y guardado de tus opciones. Siempre activas.',
    preferences: 'Preferencias', preferencesHelp: 'Recordar opciones opcionales de interfaz y personalización.',
    analytics: 'Analítica', analyticsHelp: 'Medición opcional y respetuosa. No hay ningún servicio de analítica activo.',
    marketing: 'Marketing', marketingHelp: 'Medición opcional de campañas. No hay ningún rastreador de marketing activo.',
    inventory: 'Inventario de cookies', inventoryText: 'lm_admin_session y lm_family_session: cookies esenciales de autenticación y acceso. storynora_consent_id: clave anónima para preferencias. storynora_consent: tus opciones opcionales. STORYNORA no establece cookies de analítica ni marketing.',
    settings: 'Ajustes de cookies', localOnly: 'Guardado en este dispositivo. El almacenamiento en servidor no está disponible ahora.',
  },
  fr: {
    title: 'Votre vie privée compte.',
    intro: 'Nous utilisons des cookies essentiels pour sécuriser STORYNORA et assurer son fonctionnement. Les catégories facultatives restent désactivées jusqu’à votre choix.',
    accept: 'Tout accepter', reject: 'Refuser les options', customize: 'Personnaliser', save: 'Enregistrer mes choix', close: 'Fermer les réglages',
    necessary: 'Strictement nécessaires', necessaryHelp: 'Sécurité, authentification et enregistrement de vos choix. Toujours actifs.',
    preferences: 'Préférences', preferencesHelp: 'Mémoriser les choix facultatifs de l’interface.',
    analytics: 'Analytique', analyticsHelp: 'Mesure facultative et respectueuse. Aucun service analytique n’est actif.',
    marketing: 'Marketing', marketingHelp: 'Mesure facultative des campagnes. Aucun traceur marketing n’est actif.',
    inventory: 'Inventaire des cookies', inventoryText: 'lm_admin_session et lm_family_session : cookies essentiels d’authentification et d’accès. storynora_consent_id : identifiant anonyme de préférences. storynora_consent : vos choix facultatifs. STORYNORA ne dépose actuellement aucun cookie analytique ou marketing.',
    settings: 'Réglages des cookies', localOnly: 'Enregistré sur cet appareil. Le stockage serveur est indisponible pour le moment.',
  },
};

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const value = document.cookie.split('; ').find((part) => part.startsWith(prefix));
  return value ? decodeURIComponent(value.slice(prefix.length)) : null;
}

function writeCookie(name: string, value: string): void {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

function initialConsent(): Consent | null {
  try {
    const value = readCookie(STATE_COOKIE);
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<Consent>;
    if (typeof parsed.preferences !== 'boolean' || typeof parsed.analytics !== 'boolean' || typeof parsed.marketing !== 'boolean') return null;
    return { necessary: true, preferences: parsed.preferences, analytics: parsed.analytics, marketing: parsed.marketing };
  } catch {
    return null;
  }
}

export function CookieConsentManager() {
  const { language } = useI18n();
  const [consent, setConsent] = useState<Consent | null>(null);
  const [open, setOpen] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [draft, setDraft] = useState<Consent>({ necessary: true, preferences: false, analytics: false, marketing: false });
  const [serverUnavailable, setServerUnavailable] = useState(false);
  const copy = COPY[language];

  useEffect(() => {
    const saved = initialConsent();
    setConsent(saved);
    if (saved) setDraft(saved);
  }, []);

  const save = async (next: Consent, source: 'banner' | 'settings') => {
    const consentId = readCookie(ID_COOKIE) || crypto.randomUUID();
    writeCookie(ID_COOKIE, consentId);
    writeCookie(STATE_COOKIE, JSON.stringify(next));
    setConsent(next);
    setDraft(next);
    setOpen(false);
    setCustomize(false);
    setServerUnavailable(false);
    try {
      const response = await fetch('/api/privacy/consent', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ consentId, ...next, policyVersion: POLICY_VERSION, source }),
      });
      if (!response.ok) setServerUnavailable(true);
    } catch {
      setServerUnavailable(true);
    }
  };

  if (consent && !open) {
    return (
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col items-end gap-2">
        {serverUnavailable && <span className="max-w-xs rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2 text-xs text-[var(--app-muted)]" role="status">{copy.localOnly}</span>}
        <button type="button" onClick={() => { setDraft(consent); setOpen(true); setCustomize(true); }} className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-sm font-medium text-[var(--app-text)] shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={copy.settings}>{copy.settings}</button>
      </div>
    );
  }

  return (
    <section className="fixed inset-x-0 bottom-0 z-[100] border-t border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] shadow-[0_-12px_40px_rgba(40,30,25,0.16)]" aria-labelledby="cookie-consent-title">
      <div className="mx-auto flex max-h-[88vh] max-w-6xl flex-col gap-4 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6">
        <div className="flex items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--app-primary)]">STORYNORA · PRIVACY</p>
            <h2 id="cookie-consent-title" className="font-serif-display text-2xl sm:text-3xl">{copy.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--app-muted)]">{copy.intro}</p>
          </div>
          {open && <button type="button" onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-sm underline underline-offset-4 focus-visible:outline focus-visible:outline-2">{copy.close}</button>}
        </div>

        {customize && (
          <div className="grid gap-3 sm:grid-cols-2">
            {(['necessary', 'preferences', 'analytics', 'marketing'] as const).map((key) => {
              const disabled = key === 'necessary';
              const descriptions = { necessary: copy.necessaryHelp, preferences: copy.preferencesHelp, analytics: copy.analyticsHelp, marketing: copy.marketingHelp };
              return <label key={key} className="flex items-start gap-3 rounded-lg border border-[var(--app-border)] p-3">
                <input type="checkbox" className="mt-1 size-4 accent-[var(--app-primary)]" checked={draft[key]} disabled={disabled} onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.checked }))} />
                <span><span className="block text-sm font-semibold">{copy[key]}</span><span className="mt-1 block text-xs leading-relaxed text-[var(--app-muted)]">{descriptions[key]}</span></span>
              </label>;
            })}
          </div>
        )}

        <details className="text-sm">
          <summary className="w-fit cursor-pointer underline underline-offset-4">{copy.inventory}</summary>
          <p className="mt-2 max-w-4xl text-xs leading-relaxed text-[var(--app-muted)]">{copy.inventoryText}</p>
        </details>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          {!customize && <>
            <button type="button" onClick={() => void save({ necessary: true, preferences: true, analytics: true, marketing: true }, 'banner')} className="min-h-11 rounded-md bg-[var(--app-primary)] px-5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{copy.accept}</button>
            <button type="button" onClick={() => void save({ necessary: true, preferences: false, analytics: false, marketing: false }, 'banner')} className="min-h-11 rounded-md border border-[var(--app-border)] px-5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{copy.reject}</button>
            <button type="button" onClick={() => { setCustomize(true); setOpen(true); }} className="min-h-11 rounded-md border border-[var(--app-border)] px-5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{copy.customize}</button>
          </>}
          {customize && <>
            <button type="button" onClick={() => void save(draft, 'settings')} className="min-h-11 rounded-md bg-[var(--app-primary)] px-5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{copy.save}</button>
            <button type="button" onClick={() => void save({ necessary: true, preferences: false, analytics: false, marketing: false }, 'settings')} className="min-h-11 rounded-md border border-[var(--app-border)] px-5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{copy.reject}</button>
          </>}
        </div>
      </div>
    </section>
  );
}
