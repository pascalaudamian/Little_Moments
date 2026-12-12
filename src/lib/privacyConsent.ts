import type { SupportedLanguage } from './i18n';

export type ConsentPreferences = {
  necessary: true;
  preferences: boolean;
  analytics: boolean;
  marketing: boolean;
};

export interface PrivacyConsentRecord {
  consentId: string | null;
  necessary: true;
  preferences: boolean;
  analytics: boolean;
  marketing: boolean;
  policyVersion: string;
  updatedAt: string | null;
  withdrawnAt: string | null;
}

export interface CookieInventoryRow {
  name: string;
  provider: string;
  purpose: string;
  category: string;
  expiration: string;
  party: string;
  consentRequired: string;
}

export const PRIVACY_POLICY_VERSION = '2026-01';
export const CONSENT_STATE_COOKIE = 'storynora_consent';
export const CONSENT_ID_COOKIE = 'storynora_consent_id';

const OPEN_SETTINGS_EVENT = 'storynora:open-cookie-settings';
const CONSENT_UPDATED_EVENT = 'storynora:consent-updated';

const OPTIONAL_STORAGE_PREFIXES = [
  'storynora_optional_',
  'storynora_pref_',
  'storynora_analytics_',
  'storynora_marketing_',
];

export function readBrowserCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const value = document.cookie.split('; ').find((part) => part.startsWith(prefix));
  return value ? decodeURIComponent(value.slice(prefix.length)) : null;
}

export function writeBrowserCookie(name: string, value: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function readStoredConsent(): ConsentPreferences | null {
  try {
    const value = readBrowserCookie(CONSENT_STATE_COOKIE);
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<ConsentPreferences>;
    if (
      typeof parsed.preferences !== 'boolean' ||
      typeof parsed.analytics !== 'boolean' ||
      typeof parsed.marketing !== 'boolean'
    ) {
      return null;
    }
    return {
      necessary: true,
      preferences: parsed.preferences,
      analytics: parsed.analytics,
      marketing: parsed.marketing,
    };
  } catch {
    return null;
  }
}

export function clearOptionalConsentStorage(next: ConsentPreferences): void {
  if (typeof window === 'undefined') return;
  if (next.preferences && next.analytics && next.marketing) return;
  try {
    for (const store of [window.localStorage, window.sessionStorage]) {
      const keysToDelete: string[] = [];
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        if (!key) continue;
        if (OPTIONAL_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
          keysToDelete.push(key);
        }
      }
      for (const key of keysToDelete) {
        store.removeItem(key);
      }
    }
  } catch {
    // Storage access may be restricted in hardened browser modes.
  }
}

export function openCookieSettings(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_SETTINGS_EVENT));
}

export function emitConsentUpdated(record: PrivacyConsentRecord): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<PrivacyConsentRecord>(CONSENT_UPDATED_EVENT, { detail: record }));
}

export function subscribeOpenCookieSettings(handler: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(OPEN_SETTINGS_EVENT, handler);
  return () => window.removeEventListener(OPEN_SETTINGS_EVENT, handler);
}

export function subscribeConsentChange(
  handler: (record: PrivacyConsentRecord) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<PrivacyConsentRecord>).detail;
    if (detail) handler(detail);
  };
  window.addEventListener(CONSENT_UPDATED_EVENT, listener);
  return () => window.removeEventListener(CONSENT_UPDATED_EVENT, listener);
}

export async function fetchServerPrivacyConsent(): Promise<PrivacyConsentRecord | null> {
  try {
    const response = await fetch('/api/privacy/consent', {
      method: 'GET',
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      consent?: {
        consentId?: string;
        necessary?: boolean;
        preferences?: boolean;
        analytics?: boolean;
        marketing?: boolean;
        policyVersion?: string;
        updatedAt?: string | null;
        withdrawnAt?: string | null;
      } | null;
    };
    if (!payload.consent) return null;
    return {
      consentId: payload.consent.consentId ?? null,
      necessary: true,
      preferences: Boolean(payload.consent.preferences),
      analytics: Boolean(payload.consent.analytics),
      marketing: Boolean(payload.consent.marketing),
      policyVersion: payload.consent.policyVersion || PRIVACY_POLICY_VERSION,
      updatedAt: payload.consent.updatedAt ?? null,
      withdrawnAt: payload.consent.withdrawnAt ?? null,
    };
  } catch {
    return null;
  }
}

export const COOKIE_INVENTORY_HEADERS: Record<
  SupportedLanguage,
  {
    name: string;
    provider: string;
    purpose: string;
    category: string;
    expiration: string;
    party: string;
    consentRequired: string;
  }
> = {
  en: {
    name: 'Name',
    provider: 'Provider',
    purpose: 'Purpose',
    category: 'Category',
    expiration: 'Expiration',
    party: 'Party',
    consentRequired: 'Consent',
  },
  ro: {
    name: 'Nume',
    provider: 'Furnizor',
    purpose: 'Scop',
    category: 'Categorie',
    expiration: 'Expirare',
    party: 'Parte',
    consentRequired: 'Consimțământ',
  },
  es: {
    name: 'Nombre',
    provider: 'Proveedor',
    purpose: 'Finalidad',
    category: 'Categoría',
    expiration: 'Expiración',
    party: 'Parte',
    consentRequired: 'Consentimiento',
  },
  fr: {
    name: 'Nom',
    provider: 'Fournisseur',
    purpose: 'Finalité',
    category: 'Catégorie',
    expiration: 'Expiration',
    party: 'Partie',
    consentRequired: 'Consentement',
  },
};

export function getCookieInventoryRows(language: SupportedLanguage): CookieInventoryRow[] {
  const rows: Record<SupportedLanguage, CookieInventoryRow[]> = {
    en: [
      {
        name: 'lm_admin_session',
        provider: 'STORYNORA',
        purpose: 'Authenticated account session (HttpOnly, signed)',
        category: 'Strictly necessary',
        expiration: '7 days',
        party: 'First-party',
        consentRequired: 'No (Essential)',
      },
      {
        name: 'lm_family_session',
        provider: 'STORYNORA',
        purpose: 'Invited family & milestone access session (HttpOnly, signed)',
        category: 'Strictly necessary',
        expiration: '30 days',
        party: 'First-party',
        consentRequired: 'No (Essential)',
      },
      {
        name: 'storynora_consent_id',
        provider: 'STORYNORA',
        purpose: 'Anonymous consent record key for audit & withdrawal',
        category: 'Strictly necessary',
        expiration: '12 months',
        party: 'First-party',
        consentRequired: 'No (Essential)',
      },
      {
        name: 'storynora_consent',
        provider: 'STORYNORA',
        purpose: 'Stores your optional cookie category choices',
        category: 'Strictly necessary',
        expiration: '12 months',
        party: 'First-party',
        consentRequired: 'No (Essential)',
      },
      {
        name: 'Analytics / Marketing scripts',
        provider: 'None active',
        purpose: 'No third-party analytics or ad trackers are loaded',
        category: 'Analytics / Marketing',
        expiration: 'N/A',
        party: 'None (0 trackers)',
        consentRequired: 'Optional (Off by default)',
      },
    ],
    ro: [
      {
        name: 'lm_admin_session',
        provider: 'STORYNORA',
        purpose: 'Sesiune autentificată de cont (HttpOnly, semnată)',
        category: 'Strict necesare',
        expiration: '7 zile',
        party: 'Prima parte',
        consentRequired: 'Nu (Esențial)',
      },
      {
        name: 'lm_family_session',
        provider: 'STORYNORA',
        purpose: 'Acces familie prin invitație (HttpOnly, semnată)',
        category: 'Strict necesare',
        expiration: '30 zile',
        party: 'Prima parte',
        consentRequired: 'Nu (Esențial)',
      },
      {
        name: 'storynora_consent_id',
        provider: 'STORYNORA',
        purpose: 'Cheie anonimă pentru audit și retragerea acordului',
        category: 'Strict necesare',
        expiration: '12 luni',
        party: 'Prima parte',
        consentRequired: 'Nu (Esențial)',
      },
      {
        name: 'storynora_consent',
        provider: 'STORYNORA',
        purpose: 'Reține opțiunile tale pentru categoriile opționale',
        category: 'Strict necesare',
        expiration: '12 luni',
        party: 'Prima parte',
        consentRequired: 'Nu (Esențial)',
      },
      {
        name: 'Scripturi Analiză / Marketing',
        provider: 'Niciunul activ',
        purpose: 'Nu se încarcă servicii de analiză sau publicitate terțe',
        category: 'Analiză / Marketing',
        expiration: 'N/A',
        party: 'Niciuna (0 trackere)',
        consentRequired: 'Opțional (Dezactivat implicit)',
      },
    ],
    es: [
      {
        name: 'lm_admin_session',
        provider: 'STORYNORA',
        purpose: 'Sesión autenticada de cuenta (HttpOnly, firmada)',
        category: 'Estrictamente necesarias',
        expiration: '7 días',
        party: 'Propia',
        consentRequired: 'No (Esencial)',
      },
      {
        name: 'lm_family_session',
        provider: 'STORYNORA',
        purpose: 'Sesión familiar por invitación (HttpOnly, firmada)',
        category: 'Estrictamente necesarias',
        expiration: '30 días',
        party: 'Propia',
        consentRequired: 'No (Esencial)',
      },
      {
        name: 'storynora_consent_id',
        provider: 'STORYNORA',
        purpose: 'Clave anónima de registro y retirada de consentimiento',
        category: 'Estrictamente necesarias',
        expiration: '12 meses',
        party: 'Propia',
        consentRequired: 'No (Esencial)',
      },
      {
        name: 'storynora_consent',
        provider: 'STORYNORA',
        purpose: 'Guarda tus elecciones de categorías opcionales',
        category: 'Estrictamente necesarias',
        expiration: '12 meses',
        party: 'Propia',
        consentRequired: 'No (Esencial)',
      },
      {
        name: 'Scripts Analítica / Marketing',
        provider: 'Ninguno activo',
        purpose: 'No se cargan rastreadores de analítica ni publicidad',
        category: 'Analítica / Marketing',
        expiration: 'N/A',
        party: 'Ninguna (0 rastreadores)',
        consentRequired: 'Opcional (Desactivado por defecto)',
      },
    ],
    fr: [
      {
        name: 'lm_admin_session',
        provider: 'STORYNORA',
        purpose: 'Session de compte authentifiée (HttpOnly, signée)',
        category: 'Strictement nécessaires',
        expiration: '7 jours',
        party: 'Interne',
        consentRequired: 'Non (Essentiel)',
      },
      {
        name: 'lm_family_session',
        provider: 'STORYNORA',
        purpose: 'Accès famille invité (HttpOnly, signée)',
        category: 'Strictement nécessaires',
        expiration: '30 jours',
        party: 'Interne',
        consentRequired: 'Non (Essentiel)',
      },
      {
        name: 'storynora_consent_id',
        provider: 'STORYNORA',
        purpose: 'Identifiant anonyme de preuve et de retrait du choix',
        category: 'Strictement nécessaires',
        expiration: '12 mois',
        party: 'Interne',
        consentRequired: 'Non (Essentiel)',
      },
      {
        name: 'storynora_consent',
        provider: 'STORYNORA',
        purpose: 'Mémorise vos choix pour les catégories facultatives',
        category: 'Strictement nécessaires',
        expiration: '12 mois',
        party: 'Interne',
        consentRequired: 'Non (Essentiel)',
      },
      {
        name: 'Scripts Analytique / Marketing',
        provider: 'Aucun actif',
        purpose: 'Aucun traceur analytique ou publicitaire n’est chargé',
        category: 'Analytique / Marketing',
        expiration: 'N/A',
        party: 'Aucune (0 traceur)',
        consentRequired: 'Facultatif (Désactivé par défaut)',
      },
    ],
  };

  return rows[language] || rows.en;
}
