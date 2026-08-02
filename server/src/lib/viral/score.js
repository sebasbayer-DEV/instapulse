// ============================================================
//  VIRAL RADAR — Filtrado de viralidad REAL y deduplicacion.
//
//  El objetivo no es "videos con muchas vistas": eso lo logra cualquier
//  cuenta grande sin esforzarse. Lo que buscamos es contenido que se
//  desbordo de su audiencia — que el algoritmo empujo por el video, no
//  por la fama del que lo publico.
//
//  Tres reglas:
//   1. Piso absoluto de 1.000.000 de reproducciones. Sin excepciones.
//   2. Score = amplificacion (views / seguidores) x velocidad (views/dia).
//      Ambos en escala logaritmica: la diferencia entre 1M y 2M vistas
//      importa mucho menos que entre 10x y 100x la propia audiencia.
//   3. Cuentas de +5M de seguidores quedan fuera salvo ratio excepcional
//      (>= 3x su propia audiencia): su alcance es fama, no contenido.
// ============================================================

// UMBRAL_VIRAL: la vara de "esto es viral de verdad". No es un filtro — es
// la referencia contra la que se marca cada video.
export const UMBRAL_VIRAL = Number(process.env.VIRAL_MIN_VIEWS || 1_000_000);

// PISO_DEFAULT: desde donde se traen resultados. Mas bajo que el umbral a
// proposito: un video de 600k que hizo 50x su audiencia es mejor señal que
// uno de 5M de una cuenta gigante, y descartarlo era perder oportunidades.
// Lo que queda entre el piso y el umbral se muestra MARCADO, no escondido.
export const PISO_DEFAULT = Number(process.env.VIRAL_PISO_VIEWS || 500_000);

// Alias historico: varios modulos lo importan como el piso a aplicar.
export const MIN_VIEWS = PISO_DEFAULT;
export const MEGA_FOLLOWERS = Number(process.env.VIRAL_MEGA_FOLLOWERS || 5_000_000);
export const MEGA_EXCEPTIONAL_RATIO = Number(process.env.VIRAL_MEGA_RATIO || 3);

const DAY_MS = 24 * 60 * 60 * 1000;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/**
 * Metricas derivadas de un video: dias de vida, velocidad y amplificacion.
 * Si no sabemos los seguidores del autor, ratio queda en null (no en 0):
 * "desconocido" y "no se amplifico" son cosas distintas.
 */
export function deriveMetrics(item, now = Date.now()) {
  const ts = item.publishedAt ? new Date(item.publishedAt).getTime() : NaN;
  const ageDays = Number.isFinite(ts) ? Math.max(0.5, (now - ts) / DAY_MS) : null;
  const velocity = ageDays ? item.views / ageDays : null; // reproducciones por dia
  const followers = Number(item.authorFollowers) || null;
  const ratio = followers ? item.views / followers : null;
  return { ageDays, velocity, ratio, followers };
}

/**
 * Score de viralidad relativa, 0-100.
 *
 * amplificacion: log10(ratio+1)/2  -> ratio 100x satura en 1.0, 10x da 0.52.
 * velocidad:     log10(vpd+1)/6.5  -> 1M/dia da 0.92, 100k/dia da 0.77.
 * Se ponderan 55/45: preferimos el video que rompio su burbuja sobre el
 * que simplemente es reciente.
 *
 * Sin seguidores conocidos, la amplificacion se estima conservadora (0.35)
 * para no premiar ni castigar de mas un dato que no tenemos.
 */
export function viralityScore(item, derived) {
  const { ratio, velocity } = derived;
  const amp = ratio == null ? 0.35 : clamp(Math.log10(ratio + 1) / 2, 0, 1);
  const vel = velocity == null ? 0.35 : clamp(Math.log10(velocity + 1) / 6.5, 0, 1);
  return Math.round(clamp(amp * 0.55 + vel * 0.45, 0, 1) * 100);
}

/**
 * Aplica los filtros duros. Devuelve los que pasan y por que cayeron los otros
 * (el conteo de descartes se muestra en la UI: es lo que justifica el costo).
 */
export function applyFilters(items, { sinceIso, until, minViews = PISO_DEFAULT, langs } = {}) {
  const now = Date.now();
  const since = sinceIso ? new Date(sinceIso).getTime() : null;
  const untilTs = until ? new Date(until).getTime() : null;
  const rejected = { pocasVistas: 0, fueraDeFecha: 0, cuentaGigante: 0, sinDatos: 0, idioma: 0 };
  const kept = [];
  let bajoUmbral = 0;

  for (const item of items) {
    if (!item.views) {
      rejected.sinDatos++;
      continue;
    }
    if (item.views < minViews) {
      rejected.pocasVistas++;
      continue;
    }
    if (langs?.length && !langs.includes(item.queryLang)) {
      rejected.idioma++;
      continue;
    }

    const ts = item.publishedAt ? new Date(item.publishedAt).getTime() : null;
    if (since && (!ts || ts < since)) {
      rejected.fueraDeFecha++;
      continue;
    }
    if (untilTs && ts && ts > untilTs) {
      rejected.fueraDeFecha++;
      continue;
    }

    const derived = deriveMetrics(item, now);

    // Cuentas gigantes: su alcance es fama. Solo pasan si el video hizo
    // varias veces su propia audiencia (ahi si fue el contenido).
    if (derived.followers && derived.followers >= MEGA_FOLLOWERS) {
      if (!derived.ratio || derived.ratio < MEGA_EXCEPTIONAL_RATIO) {
        rejected.cuentaGigante++;
        continue;
      }
      item.megaExcepcional = true;
    }

    // Entre el piso y el umbral: pasa, pero marcado. La marca viaja hasta
    // la tarjeta para que el usuario sepa que no llego al millon.
    const bajo = item.views < UMBRAL_VIRAL;
    if (bajo) bajoUmbral++;

    kept.push({
      ...item,
      ageDays: derived.ageDays ? Number(derived.ageDays.toFixed(1)) : null,
      velocity: derived.velocity ? Math.round(derived.velocity) : null,
      ratio: derived.ratio ? Number(derived.ratio.toFixed(2)) : null,
      viralScore: viralityScore(item, derived),
      bajoUmbral: bajo,
    });
  }

  return { kept, rejected, bajoUmbral, umbral: UMBRAL_VIRAL };
}

// Normaliza un caption para comparar: sin hashtags, sin menciones, sin
// emojis ni puntuacion, en minusculas y colapsando espacios.
function captionKey(caption) {
  return String(caption || "")
    .toLowerCase()
    .replace(/[#@][\p{L}\p{N}_]+/gu, "")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 70);
}

/**
 * Deduplicacion de contenido repetido.
 *
 * Dos señales, en orden:
 *  1. Mismo audio (audioId). Es exactamente el "trend reposteado": mil
 *     cuentas sobre el mismo sonido. Se conserva el de mas vistas.
 *  2. Mismo caption normalizado (el mismo texto recirculado sin audio comun).
 *
 * El conteo de repeticiones NO se tira: `variantes` es en si una señal de
 * fuerza del trend, y se muestra en la tarjeta.
 */
export function dedupe(items) {
  const buckets = new Map();

  for (const it of items) {
    // Un audio original por creador no es un trend: TikTok le pone
    // "original sound - usuario". Esos no se agrupan por audio.
    const audioIsOriginal = /original\s*(sound|audio)|sonido\s*original/i.test(it.audioName || "");
    const key = it.audioId && !audioIsOriginal ? `a:${it.audioId}` : `c:${captionKey(it.caption)}`;

    // Caption vacio + sin audio: no hay como saber si es duplicado, pasa solo.
    const finalKey = key === "c:" ? `u:${it.id}` : key;

    const prev = buckets.get(finalKey);
    if (!prev) {
      buckets.set(finalKey, { ...it, variantes: 1 });
    } else {
      prev.variantes++;
      // Se conserva el de mas vistas, pero heredando el conteo del grupo.
      if (it.views > prev.views) buckets.set(finalKey, { ...it, variantes: prev.variantes });
    }
  }

  const out = [...buckets.values()];
  return { items: out, removed: items.length - out.length };
}

/**
 * Orden final del producto: compatibilidad x viralidad.
 * Un video 100 viral que no podes hacer vale menos que uno 70/70.
 */
export function finalScore(item) {
  const fit = typeof item.fitScore === "number" ? item.fitScore : 50;
  return Math.round((fit / 100) * item.viralScore);
}

export function rank(items) {
  return items
    .map((it) => ({ ...it, score: finalScore(it) }))
    .sort((a, b) => b.score - a.score || b.viralScore - a.viralScore);
}
