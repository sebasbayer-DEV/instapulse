// ============================================================
//  Cache en memoria muy simple con TTL, para no agotar el rate
//  limit de la Graph API. Se puede forzar refresco con ?refresh=1.
// ============================================================

const store = new Map(); // key -> { value, expiresAt }

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutos

/**
 * Devuelve el valor cacheado si sigue vigente, o null.
 */
export function cacheGet(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

/**
 * Guarda un valor con un TTL (por defecto 5 min).
 */
export function cacheSet(key, value, ttlMs = DEFAULT_TTL_MS) {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

/**
 * Envuelve una funcion async con cache.
 * @param {string} key      clave de cache
 * @param {boolean} refresh si es true, ignora la cache y recalcula
 * @param {Function} fn      funcion async que produce el valor
 */
export async function withCache(key, refresh, fn, ttlMs = DEFAULT_TTL_MS) {
  if (!refresh) {
    const hit = cacheGet(key);
    if (hit) return { ...hit, cached: true };
  }
  const value = await fn();
  cacheSet(key, value, ttlMs);
  return { ...value, cached: false };
}
