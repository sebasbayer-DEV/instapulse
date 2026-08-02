// ============================================================
//  VIRAL RADAR — Control de gasto y rate limiting.
//
//  Cada busqueda le pega a un proveedor pago. Sin freno, un usuario
//  impaciente que aprieta "Buscar" ocho veces quema los creditos del mes
//  en un minuto. Aca viven los tres frenos:
//
//   1. Tope de RESULTADOS traidos por dia (por cuenta). Este es el freno
//      principal: se paga por resultado, asi que acotar resultados es
//      acotar plata de forma directa y entendible.
//   2. Tope de busquedas por dia (por cuenta).
//   3. Un candado en memoria: una sola busqueda a la vez por cuenta
//      (evita que el doble clic dispare dos corridas de 60s en paralelo).
//
//  El registro de gasto es una ESTIMACION basada en el precio por resultado
//  configurado. La factura real la manda Apify; esto sirve para que el
//  usuario vea el orden de magnitud antes y despues de cada busqueda.
// ============================================================

import { loadJson, saveJson } from "../jsonStore.js";

const FILE = "viral-usage.json";

// SIN TOPES por defecto (decision explicita del usuario, 2026-08-01).
// Los limites siguen existiendo pero apagados: poner VIRAL_MAX_RESULTS_PER_DAY
// o VIRAL_MAX_SEARCHES_PER_DAY en el .env los vuelve a activar. 0 o ausente
// = ilimitado.
//
// Lo que NO se apago: el registro de gasto y el costo estimado que se muestra
// antes de cada busqueda. Eso no es un freno, es informacion — y sin topes es
// mas importante todavia. Tampoco el candado de una busqueda a la vez, que
// evita que el doble clic pague dos veces por lo mismo.
const limitOf = (env) => {
  const n = Number(env);
  return Number.isFinite(n) && n > 0 ? n : Infinity;
};

export const LIMITS = {
  resultsPerDay: limitOf(process.env.VIRAL_MAX_RESULTS_PER_DAY),
  searchesPerDay: limitOf(process.env.VIRAL_MAX_SEARCHES_PER_DAY),
};

export const SIN_TOPES = LIMITS.resultsPerDay === Infinity && LIMITS.searchesPerDay === Infinity;

// Los dos modos de busqueda que ofrece la UI, en resultados totales.
export const MODES = {
  normal: Number(process.env.VIRAL_BUDGET_NORMAL || 100),
  economico: Number(process.env.VIRAL_BUDGET_ECO || 20),
};

const today = () => new Date().toISOString().slice(0, 10);

function read(igUserId) {
  const data = loadJson(igUserId, FILE, null);
  if (!data || data.date !== today()) return { date: today(), searches: 0, results: 0, usd: 0, log: [] };
  return { results: 0, ...data }; // `results` no existia en archivos viejos
}

/**
 * Costo real por resultado, aprendido de las corridas ya medidas.
 *
 * La tarifa de lista ($1,50/1.000) subestima: Apify cobra compute ademas de
 * resultados, y una busqueda partida en muchas consultas chicas paga ese
 * overhead varias veces. Medido: 20 resultados en 4 consultas costaron
 * USD 0,082 (~$4,10/1.000), 2,7x lo estimado.
 *
 * En vez de hardcodear otro numero que tambien va a estar mal, se promedia
 * lo que REALMENTE se pago en las ultimas corridas. Se ignoran las gratis
 * (cache) y hace falta un minimo de muestra para no calibrar con ruido.
 */
export function costoRealPorResultado(igUserId) {
  const u = read(igUserId);
  const reales = (u.log || []).filter((l) => l.usd > 0 && l.results > 0);
  if (reales.length < 2) return null;

  const ultimas = reales.slice(-8);
  const usd = ultimas.reduce((s, l) => s + l.usd, 0);
  const res = ultimas.reduce((s, l) => s + l.results, 0);
  return res ? Number(((usd / res) * 1000).toFixed(2)) : null;
}

/** Uso de hoy + lo que queda disponible. */
export function getUsage(igUserId) {
  const u = read(igUserId);
  return {
    date: u.date,
    searches: u.searches,
    results: u.results,
    usd: Number(u.usd.toFixed(3)),
    // JSON no serializa Infinity (queda null): se manda como `null` a
    // proposito y la UI lo lee como "sin tope".
    limits: {
      resultsPerDay: LIMITS.resultsPerDay === Infinity ? null : LIMITS.resultsPerDay,
      searchesPerDay: LIMITS.searchesPerDay === Infinity ? null : LIMITS.searchesPerDay,
    },
    sinTopes: SIN_TOPES,
    modes: MODES,
    searchesLeft: LIMITS.searchesPerDay === Infinity ? null : Math.max(0, LIMITS.searchesPerDay - u.searches),
    resultsLeft: LIMITS.resultsPerDay === Infinity ? null : Math.max(0, LIMITS.resultsPerDay - u.results),
    log: u.log.slice(-15),
  };
}

/**
 * ¿Alcanza el presupuesto de hoy para traer `estimatedResults`?
 * Se chequea ANTES de llamar al proveedor.
 */
export function checkBudget(igUserId, estimatedResults = 0) {
  const u = read(igUserId);
  if (u.searches >= LIMITS.searchesPerDay) {
    return {
      ok: false,
      reason: `Llegaste al tope de ${LIMITS.searchesPerDay} búsquedas por día. Se reinicia mañana (o subí VIRAL_MAX_SEARCHES_PER_DAY en el .env).`,
    };
  }
  if (u.results + estimatedResults > LIMITS.resultsPerDay) {
    const left = LIMITS.resultsPerDay - u.results;
    return {
      ok: false,
      reason:
        `Esta búsqueda pide ${estimatedResults} resultados y hoy te quedan ${left} de ${LIMITS.resultsPerDay}. ` +
        (left >= MODES.economico
          ? "Probá con la versión económica, o subí VIRAL_MAX_RESULTS_PER_DAY en el .env."
          : "Se reinicia mañana, o subí VIRAL_MAX_RESULTS_PER_DAY en el .env."),
    };
  }
  return { ok: true };
}

/** Registra lo gastado despues de una corrida real. */
export function recordUsage(igUserId, { concepto, usd = 0, results = 0, countsAsSearch = true }) {
  const u = read(igUserId);
  if (countsAsSearch) u.searches += 1;
  u.results += results;
  u.usd += usd;
  u.log.push({ at: new Date().toISOString(), concepto, usd: Number(usd.toFixed(3)), results });
  if (u.log.length > 50) u.log = u.log.slice(-50);
  saveJson(igUserId, FILE, u);
  return getUsage(igUserId);
}

// --- Candado por cuenta (en memoria, por proceso) ---
const running = new Set();

export function acquireLock(igUserId) {
  if (running.has(igUserId)) return false;
  running.add(igUserId);
  return true;
}

export function releaseLock(igUserId) {
  running.delete(igUserId);
}
