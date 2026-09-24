// ============================================================
//  Cache con TTL para no agotar el rate limit de la Graph API y para
//  que el dashboard cargue rápido en vez de recalcular todo en cada
//  visita. Se puede forzar refresco puntual con ?refresh=1 (botón
//  "Actualizar datos").
//
//  Dos capas:
//   - Memoria (Map): lectura instantánea dentro del mismo proceso.
//   - Disco (accounts/{igUserId}/cache-*.json, vía jsonStore): sobrevive
//     reinicios del servidor — en dev, `node --watch` reinicia el proceso
//     en cada guardado de archivo, así que sin esta capa el cache en
//     memoria se perdía todo el tiempo y terminaba pegándole a Instagram
//     de nuevo aunque hubieran pasado 30 segundos desde el ultimo fetch.
//
//  TTL por defecto: 24h — las metricas de la cuenta se traen una vez al
//  dia, no en cada refresh de pantalla (antes eran 5 min).
// ============================================================

import { loadJson, saveJson } from "./jsonStore.js";

const memStore = new Map(); // key -> { value, expiresAt }

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

// Las claves siempre vienen como "tipo:igUserId[:extra]" (ver index.js,
// ej. "account:178414..." o "media:178414...:50") — de ahi sacamos el
// igUserId para namespacear el archivo de cache dentro de esa cuenta.
function igUserIdOf(key) {
  return key.split(":")[1] || "shared";
}

function fileNameOf(key) {
  return `cache-${key.replace(/[^a-zA-Z0-9_-]/g, "_")}.json`;
}

/** Devuelve el valor cacheado si sigue vigente (memoria o disco), o null. */
export function cacheGet(key) {
  const hit = memStore.get(key);
  if (hit && Date.now() <= hit.expiresAt) return hit.value;
  memStore.delete(key);

  const onDisk = loadJson(igUserIdOf(key), fileNameOf(key), null);
  if (onDisk && Date.now() <= onDisk.expiresAt) {
    memStore.set(key, onDisk); // repuebla la capa rapida para la proxima lectura
    return onDisk.value;
  }
  return null;
}

/** Guarda un valor con TTL (por defecto 24h), en memoria y en disco. */
export function cacheSet(key, value, ttlMs = DEFAULT_TTL_MS) {
  const entry = { value, expiresAt: Date.now() + ttlMs };
  memStore.set(key, entry);
  saveJson(igUserIdOf(key), fileNameOf(key), entry);
  return value;
}

/**
 * Envuelve una funcion async con cache.
 * @param {string} key      clave de cache (formato "tipo:igUserId[:extra]")
 * @param {boolean} refresh si es true, ignora la cache y recalcula
 * @param {Function} fn      funcion async que produce el valor
 * @param {number} ttlMs    vigencia del cache (por defecto 24h)
 * @param {object} opts
 * @param {boolean} opts.allowStale si hay un valor VENCIDO en disco, lo devuelve
 *   marcado stale:true en vez de recalcular. Es lo que permite abrir el
 *   dashboard al instante con los datos de ayer y actualizar en segundo plano.
 */
export async function withCache(key, refresh, fn, ttlMs = DEFAULT_TTL_MS, { allowStale = false } = {}) {
  if (!refresh) {
    const hit = cacheGet(key);
    if (hit) return { ...hit, cached: true };
    if (allowStale) {
      const old = loadJson(igUserIdOf(key), fileNameOf(key), null);
      if (old?.value) return { ...old.value, cached: true, stale: true };
    }
  }
  const value = await fn();
  cacheSet(key, value, ttlMs);
  return { ...value, cached: false };
}
