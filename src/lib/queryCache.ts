interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  scope: string;
}

const DEFAULT_MAX_CLIENT_CACHE_ENTRIES = 120;
const cacheStore = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
let currentScope = 'anon';

function notifyServiceWorkerClearPrivateCaches(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    navigator.serviceWorker.controller?.postMessage({ type: 'CLEAR_PRIVATE_CACHES' });
  } catch {
    // ignore SW postMessage errors
  }
}

export function getClientQueryCacheScope(): string {
  return currentScope;
}

export function setClientQueryCacheScope(nextScope: string | null | undefined): void {
  const normalized = (nextScope || '').trim() || 'anon';
  if (normalized === currentScope) return;
  // Clear previous user's cached entries immediately when switching accounts or signing out.
  cacheStore.clear();
  inFlightRequests.clear();
  currentScope = normalized;
  if (normalized === 'anon') {
    notifyServiceWorkerClearPrivateCaches();
  }
}

export function clearAllClientQueryCaches(): void {
  cacheStore.clear();
  inFlightRequests.clear();
  notifyServiceWorkerClearPrivateCaches();
}

export function invalidateClientQueryPrefix(prefix: string, scopeOverride?: string): void {
  const targetScope = scopeOverride ?? currentScope;
  const scopedPrefix = `${targetScope}::${prefix}`;
  for (const key of cacheStore.keys()) {
    if (key.startsWith(scopedPrefix)) {
      cacheStore.delete(key);
    }
  }
  for (const key of inFlightRequests.keys()) {
    if (key.startsWith(scopedPrefix)) {
      inFlightRequests.delete(key);
    }
  }
}

export async function getScopedCachedQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: { ttlMs?: number; scope?: string } = {}
): Promise<T> {
  const ttlMs = Math.max(0, options.ttlMs ?? 15_000);
  const scope = options.scope || currentScope;
  const scopedKey = `${scope}::${key}`;
  const now = Date.now();

  if (ttlMs > 0) {
    const existing = cacheStore.get(scopedKey);
    if (existing) {
      if (existing.expiresAt > now) {
        // Maintain LRU order on read
        cacheStore.delete(scopedKey);
        cacheStore.set(scopedKey, existing);
        return existing.value as T;
      }
      cacheStore.delete(scopedKey);
    }
  }

  const inflight = inFlightRequests.get(scopedKey);
  if (inflight) {
    return inflight as Promise<T>;
  }

  const capturedScope = scope;
  const promise = fetcher()
    .then((result) => {
      // Only commit to cache if scope has not changed mid-flight (prevents cross-account leak).
      if (ttlMs > 0 && (capturedScope === 'public' || currentScope === capturedScope)) {
        if (cacheStore.size >= DEFAULT_MAX_CLIENT_CACHE_ENTRIES) {
          const oldestKey = cacheStore.keys().next().value;
          if (oldestKey !== undefined) {
            cacheStore.delete(oldestKey);
          }
        }
        cacheStore.set(scopedKey, {
          value: result,
          expiresAt: Date.now() + ttlMs,
          scope: capturedScope,
        });
      }
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(scopedKey);
    });

  inFlightRequests.set(scopedKey, promise);
  return promise;
}

export function getClientQueryCacheStats(): { entries: number; inFlight: number; scope: string } {
  return {
    entries: cacheStore.size,
    inFlight: inFlightRequests.size,
    scope: currentScope,
  };
}
