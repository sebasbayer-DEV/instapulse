// ============================================================
//  Señales de contenido para el sub-indice "Contenido" (paso 3):
//
//  - Fatiga tematica: un tema que antes rendia y ahora rinde menos, sobre
//    todo si sigues publicandolo mucho ("la audiencia se canso de X, no de ti").
//    Lo mismo con los hooks. Usa las categorias del analisis con IA; sin ese
//    analisis no hay fatiga que medir.
//  - Retencion por hook: que tipo de arranque hace que la gente se quede.
//  - Repeticion: que tan parecidos son tus Reels recientes entre si (se
//    calcula con embeddings en el analisis con IA, lib/repetition.js; aca
//    solo se lee el resultado).
//  El rendimiento de cada post es su alcance ajustado por formato (ver
//  formatResiduals), asi un tema no "cae" solo porque pasaste a carruseles.
// ============================================================

import { median, formatResiduals } from "./health.js";

const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const ts = (m) => new Date(m.timestamp).getTime();
const DAY = 86400000;

export const FATIGUE = {
  minPosts: 4, // posts del tema para medir su evolucion
  minRecent: 2, // y que lo sigas publicando
  recentDays: 30,
  maxRatio: 0.75, // lo reciente del tema rinde <=75% de lo que rendia antes
  shrinkK: 2, // con pocos posts el cambio se encoge hacia 0 (puede ser ruido)
  flat: 0.92,
  severe: 0.5,
  weightShare: 0.3, // si el tema es >=30% de lo que publicas, pesa completo
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const scoreHigherBetter = (v, good, bad) => (v >= good ? 0 : v <= bad ? 100 : (100 * (good - v)) / (good - bad));

/** Fatiga de cada grupo (tema u hook): [{ id, nombre, ratio, changePct, posts, recentPosts, recentShare, severity, recentPostIds }] */
function fatigueOf(groups, residById, byId, recentIds) {
  const totalRecent = recentIds.size || 1;
  const out = [];
  for (const g of groups || []) {
    const posts = (g.postIds || []).filter((id) => residById[id] != null).map((id) => byId[id]).sort((a, b) => ts(a) - ts(b));
    if (posts.length < FATIGUE.minPosts) continue;
    const recent = posts.filter((p) => recentIds.has(p.id));
    if (recent.length < FATIGUE.minRecent) continue;
    // Lo que publicaste del tema en el ultimo mes vs lo que publicabas antes.
    const early = posts.filter((p) => !recentIds.has(p.id)).map((p) => residById[p.id]);
    const late = recent.map((p) => residById[p.id]);
    if (early.length < 2) continue;
    const n = Math.min(early.length, late.length);
    const ratio = Math.exp((median(late) - median(early)) * (n / (n + FATIGUE.shrinkK)));
    const recentShare = recent.length / totalRecent;
    const severity = Math.round(scoreHigherBetter(ratio, FATIGUE.flat, FATIGUE.severe) * clamp01(recentShare / FATIGUE.weightShare));
    out.push({
      id: g.id,
      nombre: g.nombre,
      ratio: Number(ratio.toFixed(2)),
      changePct: Math.round((ratio - 1) * 100),
      posts: posts.length,
      recentPosts: recent.length,
      recentShare: Number(recentShare.toFixed(2)),
      severity,
      fatigued: ratio <= FATIGUE.maxRatio,
      recentPostIds: recent.map((p) => p.id),
    });
  }
  return out.sort((a, b) => b.severity - a.severity);
}

/** Retencion mediana por hook (solo Reels con duracion y tiempo visto). */
function hookRetention(hooks, byId) {
  const out = [];
  for (const h of hooks || []) {
    const shares = (h.postIds || [])
      .map((id) => byId[id])
      .filter((p) => p && p.mediaProductType === "REELS" && num(p.durationSec) > 0 && num(p.insights?.ig_reels_avg_watch_time) > 0)
      .map((p) => Math.min(1.5, num(p.insights.ig_reels_avg_watch_time) / 1000 / p.durationSec));
    if (shares.length >= 2) out.push({ id: h.id, nombre: h.nombre, watchShare: Number(median(shares).toFixed(2)), reels: shares.length });
  }
  return out.sort((a, b) => b.watchShare - a.watchShare);
}

/**
 * @param {object} p
 * @param {array}  p.media           posts (con insights, timestamp, durationSec)
 * @param {object} [p.categorization] analisis con IA (categorias/hooks con postIds)
 * @param {object} [p.repetition]    resultado cacheado de lib/repetition.js
 * @param {number} [p.now]
 */
export function computeContentSignals({ media = [], categorization = null, repetition = null, now = Date.now() }) {
  const valid = media.filter((m) => m.insights && typeof m.insights.reach === "number" && !m.insightsError).sort((a, b) => ts(a) - ts(b));
  const resid = formatResiduals(valid);
  const residById = Object.fromEntries(valid.map((m, i) => [m.id, resid[i]]));
  const byId = Object.fromEntries(valid.map((m) => [m.id, m]));
  // "Reciente" = ultimos 30 dias, con un minimo de 6 posts.
  let recent = valid.filter((m) => ts(m) >= now - FATIGUE.recentDays * DAY);
  if (recent.length < 6) recent = valid.slice(-6);
  const recentIds = new Set(recent.map((m) => m.id));

  const hasAi = !!categorization?.categorias?.length;
  return {
    hasAi,
    topicFatigue: hasAi ? fatigueOf(categorization.categorias, residById, byId, recentIds) : [],
    hookFatigue: hasAi ? fatigueOf(categorization.hooks, residById, byId, recentIds) : [],
    hookRetention: hasAi ? hookRetention(categorization.hooks, byId) : [],
    repetition: repetition?.ok ? repetition : null,
  };
}
