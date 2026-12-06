import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanClientEnv(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower === 'null' || lower === 'undefined' || lower === 'none' || lower === 'nil') {
    return '';
  }
  return trimmed;
}

function isValidHttpUrl(candidate: string): boolean {
  if (!candidate) return false;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(host) &&
      host !== 'null' &&
      host !== 'undefined' &&
      host !== 'base'
    );
  } catch {
    return false;
  }
}

const initialUrlCandidates = [
  import.meta.env.NEXT_PUBLIC_ADVENT_SUPABASE_URL as string | undefined,
  import.meta.env.VITE_SUPABASE_URL as string | undefined,
].map(cleanClientEnv);

let runtimeUrl = initialUrlCandidates.find((u) => isValidHttpUrl(u)) || '';

let runtimeAnonKey =
  [
    import.meta.env.NEXT_PUBLIC_ADVENT_SUPABASE_ANON_KEY as string | undefined,
    import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  ]
    .map(cleanClientEnv)
    .find(Boolean) || '';

let clientInstance: SupabaseClient | null = null;
let initPromise: Promise<void> | null = null;

export function isSupabaseClientConfigured(): boolean {
  return Boolean(runtimeUrl && runtimeAnonKey && isValidHttpUrl(runtimeUrl));
}

export async function initSupabaseClient(): Promise<void> {
  if (isSupabaseClientConfigured()) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const res = await fetch('/api/config/public');
      if (!res.ok) {
        initPromise = null;
        return;
      }
      const data = (await res.json()) as {
        supabaseUrl?: string;
        supabaseAnonKey?: string;
      };
      const cleanedUrl = cleanClientEnv(data.supabaseUrl);
      const cleanedKey = cleanClientEnv(data.supabaseAnonKey);
      if (cleanedUrl && cleanedKey && isValidHttpUrl(cleanedUrl)) {
        runtimeUrl = cleanedUrl;
        runtimeAnonKey = cleanedKey;
      } else {
        initPromise = null;
      }
    } catch {
      initPromise = null;
    }
  })();

  return initPromise;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseClientConfigured()) {
    return null;
  }
  if (!clientInstance) {
    try {
      clientInstance = createClient(runtimeUrl, runtimeAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
    } catch {
      return null;
    }
  }
  return clientInstance;
}

export async function ensureSupabaseClient(): Promise<SupabaseClient | null> {
  await initSupabaseClient();
  return getSupabaseClient();
}
