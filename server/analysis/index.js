// ============================================================
//  Motor de analisis: "indice de quemado" (0 = sana, 100 = quemada, ver
//  health.js) + etiquetas de color por post + problemas + plan de
//  rehabilitacion. Los umbrales viven en config/thresholds.js.
// ============================================================

import { POSTING, POST_LABELS } from "../config/thresholds.js";
import { getBenchmark, evaluateAgainstRange } from "../config/benchmarks.js";
import { buildSolution } from "../config/solutions.js";
import { extractTopics, analyzeTiming } from "./content-intelligence.js";
import { analyzeFormats, analyzeCaptions, analyzeHashtags } from "./deep-content.js";
import { winningFormula, abTests } from "./replicate.js";
import { analyzeMentions } from "./mentions.js";
import { tx } from "../src/lib/lang.js";
import { computeHealth, computeER, median } from "./health.js";

// ---------- utilidades numericas ----------
const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

// ---------- etiquetas de color por post ----------
function labelPosts(posts, medianReach, medianSaveShare, avgER, lang = "es") {
  return posts.map((p) => {
    const reach = p.insights?.reach;
    const saveShare = num(p.insights?.saved) + num(p.insights?.shares);

    if (reach == null || p.insightsError) {
      return { ...p, color: "gris", reason: tx(lang, "Sin datos de insights para este post.", "No insights data for this post."), engagementRate: null, erVsAvg: null };
    }

    // Engagement rate del post y su comparacion contra el promedio de la cuenta.
    const er = computeER(p.insights, p.likeCount, p.commentsCount);
    const erRounded = er != null ? Number(er.toFixed(1)) : null;
    let erVsAvg = null; // "arriba" | "abajo" | "promedio"
    if (er != null && avgER > 0) {
      if (er >= avgER * 1.05) erVsAvg = "arriba";
      else if (er <= avgER * 0.95) erVsAvg = "abajo";
      else erVsAvg = "promedio";
    }

    const reachRatio = medianReach > 0 ? reach / medianReach : 1;
    // Guardados/compartidos "fuertes": muy por encima de la mediana Y con un
    // minimo absoluto, para que 2-5 guardados no cuenten como senal fuerte.
    const strongSaves =
      medianSaveShare > 0 &&
      saveShare >= POST_LABELS.greenSaveShareRatio * medianSaveShare &&
      saveShare >= POST_LABELS.greenSaveShareMin;

    let color, reason;
    if (reachRatio >= POST_LABELS.greenReachRatio) {
      // Verde por alcance (razon principal). Si ademas tiene buenos guardados,
      // se menciona como refuerzo.
      color = "verde";
      const pct = Math.round((reachRatio - 1) * 100);
      reason = tx(
        lang,
        `Alcance ${pct}% por encima de tu promedio${strongSaves ? ` y ${saveShare} guardados/compartidos` : ""}.`,
        `Reach ${pct}% above your average${strongSaves ? ` and ${saveShare} saves/shares` : ""}.`
      );
    } else if (reachRatio <= POST_LABELS.redReachRatio) {
      color = "rojo";
      const pct = Math.round((1 - reachRatio) * 100);
      reason = tx(
        lang,
        `Alcance ${pct}% por debajo de tu promedio${saveShare === 0 ? " y 0 guardados/compartidos" : ""}.`,
        `Reach ${pct}% below your average${saveShare === 0 ? " and 0 saves/shares" : ""}.`
      );
    } else if (strongSaves) {
      // Alcance normal, pero genera guardados/compartidos de sobra: senal buena.
      color = "verde";
      reason = tx(lang, `Alcance normal, pero genera ${saveShare} guardados/compartidos (el algoritmo lo premia).`, `Normal reach, but it drives ${saveShare} saves/shares (the algorithm rewards that).`);
    } else {
      color = "amarillo";
      reason = tx(lang, `Rendimiento cercano a tu promedio (alcance ${reach}).`, `Performance close to your average (reach ${reach}).`);
    }
    return {
      ...p,
      color,
      reason,
      reachRatio: Number(reachRatio.toFixed(2)),
      engagementRate: erRounded,
      erVsAvg,
    };
  });
}

// ---------- plan de rehabilitacion (derivado de datos reales) ----------
function buildRehabPlan(posts, rules, byFormat, lang = "es") {
  const plan = [];

  // 1) Mejor formato segun mediana de alcance.
  const formats = Object.entries(byFormat)
    .filter(([, v]) => v.reaches.length > 0)
    .map(([fmt, v]) => ({ fmt, medianReach: median(v.reaches), count: v.reaches.length }))
    .sort((a, b) => b.medianReach - a.medianReach);
  if (formats.length >= 2) {
    const best = formats[0];
    const worst = formats[formats.length - 1];
    plan.push(
      tx(
        lang,
        `Prioriza ${best.fmt} (mediana de alcance ${Math.round(best.medianReach)}) sobre ${worst.fmt} (${Math.round(
          worst.medianReach
        )}). Es tu formato mas fuerte hoy.`,
        `Prioritize ${best.fmt} (median reach ${Math.round(best.medianReach)}) over ${worst.fmt} (${Math.round(
          worst.medianReach
        )}). It's your strongest format today.`
      )
    );
  } else if (formats.length === 1) {
    plan.push(tx(lang, `Tu formato principal es ${formats[0].fmt}; prueba variar formatos para comparar rendimiento.`, `Your main format is ${formats[0].fmt}; try other formats to compare performance.`));
  }

  // 2) Frecuencia sugerida.
  const ppw = rules.postingRegularity.detail.postsPerWeek;
  if (ppw != null) {
    if (ppw > POSTING.idealMaxPerWeek) {
      plan.push(tx(lang, `Baja la frecuencia a ${POSTING.idealMinPerWeek}-${POSTING.idealMaxPerWeek} posts/semana y cuida mas cada pieza.`, `Lower your frequency to ${POSTING.idealMinPerWeek}-${POSTING.idealMaxPerWeek} posts/week and put more care into each piece.`));
    } else if (ppw < POSTING.idealMinPerWeek) {
      plan.push(tx(lang, `Sube a al menos ${POSTING.idealMinPerWeek} posts/semana con ritmo constante.`, `Increase to at least ${POSTING.idealMinPerWeek} posts/week at a steady pace.`));
    } else {
      plan.push(tx(lang, `Manten tu frecuencia (${ppw.toFixed(1)}/semana), que esta en un buen rango.`, `Keep your frequency (${ppw.toFixed(1)}/week); it's in a good range.`));
    }
  }

  // 3) Hashtags.
  const topTags = rules.hashtagRepetition.detail.topTags || [];
  if (rules.hashtagRepetition.score > 40 && topTags.length) {
    plan.push(
      tx(
        lang,
        `Rota tus hashtags: dejas de variar y repites "${topTags[0].tag}". Arma 3-4 grupos y altérnalos.`,
        `Rotate your hashtags: you keep repeating "${topTags[0].tag}". Build 3-4 sets and alternate them.`
      )
    );
  }

  // 4) Que dejar de publicar: formato mas debil si arrastra.
  if (formats.length >= 2 && rules.reachTrend.score > 40) {
    plan.push(tx(lang, `Reduce el contenido tipo ${formats[formats.length - 1].fmt} mientras recuperas alcance.`, `Cut back on ${formats[formats.length - 1].fmt} content while you recover reach.`));
  }

  // 5) Guardados/compartidos.
  if (rules.savesShares.score > 40) {
    plan.push(tx(lang, "Crea contenido mas 'guardable' (tips, guias, listas) y pide compartir; suben la distribucion.", "Create more 'saveable' content (tips, guides, lists) and ask people to share; it boosts distribution."));
  }

  return plan;
}

// ---------- analisis profundo: indicadores con rango sano + tendencia ----------
function buildIndicator({ key, label, unit, series, range, influence }) {
  const clean = series.filter((x) => typeof x === "number" && !isNaN(x));
  const current = mean(clean);

  // Tendencia: mitad reciente vs mitad antigua (series en orden cronologico).
  let trend = "estable";
  let trendPct = 0;
  if (clean.length >= 4) {
    const half = Math.floor(clean.length / 2);
    const older = mean(clean.slice(0, half));
    const newer = mean(clean.slice(half));
    trendPct = older > 0 ? ((newer - older) / older) * 100 : 0;
    // En todas estas metricas, mas alto = mejor.
    trend = trendPct > 5 ? "mejorando" : trendPct < -5 ? "empeorando" : "estable";
  }

  return {
    key,
    label,
    unit,
    value: Number(current.toFixed(2)),
    healthyRange: range,
    status: evaluateAgainstRange(current, range), // bajo | sano | excelente
    trend, // mejorando | empeorando | estable
    trendPct: Math.round(trendPct),
    influence,
  };
}

function buildDeepAnalysis(chrono, followers, band, lang = "es") {
  // Series cronologicas por metrica.
  const erSeries = chrono.map((m) => computeER(m.insights, m.likeCount, m.commentsCount));
  const reachRateSeries = chrono.map((m) => (followers > 0 ? (num(m.insights.reach) / followers) * 100 : 0));
  const savesRateSeries = chrono.map((m) =>
    num(m.insights.reach) > 0 ? (num(m.insights.saved) / num(m.insights.reach)) * 100 : 0
  );
  const sharesRateSeries = chrono.map((m) =>
    num(m.insights.reach) > 0 ? (num(m.insights.shares) / num(m.insights.reach)) * 100 : 0
  );

  return [
    buildIndicator({
      key: "engagementRate",
      label: "Engagement rate",
      unit: "%",
      series: erSeries,
      range: band.engagementRate,
      influence: tx(lang, "Calidad del gancho, claridad del CTA y que tan relevante es el tema para tu audiencia.", "Hook quality, CTA clarity and how relevant the topic is to your audience."),
    }),
    buildIndicator({
      key: "reachRate",
      label: "Reach rate",
      unit: "%",
      series: reachRateSeries,
      range: band.reachRate,
      influence: tx(lang, "Retencion en los primeros segundos, horario de publicacion y frescura del formato.", "Retention in the first seconds, posting time and format freshness."),
    }),
    buildIndicator({
      key: "savesRate",
      label: tx(lang, "Guardados / alcance", "Saves / reach"),
      unit: "%",
      series: savesRateSeries,
      range: band.savesRate,
      influence: tx(lang, "Valor practico del contenido: guias, tips y piezas 'de referencia' se guardan mas.", "Practical value of the content: guides, tips and 'reference' pieces get saved more."),
    }),
    buildIndicator({
      key: "sharesRate",
      label: tx(lang, "Compartidos / alcance", "Shares / reach"),
      unit: "%",
      series: sharesRateSeries,
      range: band.sharesRate,
      influence: tx(lang, "Que tan 'reenviable' es: humor, identificacion o utilidad para un tercero.", "How 'forwardable' it is: humor, relatability or usefulness to someone else."),
    }),
  ];
}

// ---------- funcion principal ----------
/**
 * @param {object} input
 * @param {object} input.account  { followersCount, insights }
 * @param {array}  input.media    posts con .insights, .timestamp, .caption, .mediaProductType
 * @param {string} [input.lang]   "es" (default) | "en": idioma de los textos para el usuario
 * @param {array}  [input.healthMedia] posts para el indice de quemado (por defecto, `media`)
 * @param {object} [input.signals] señales de cuenta para el indice (alcance a no seguidores, follows/unfollows)
 * @param {object} [input.contentSignals] fatiga tematica y repeticion (analysis/contentSignals.js)
 * @returns objeto con burnIndex, zona, desglose por regla, posts etiquetados,
 *          problemas y plan de rehabilitacion.
 */
export function analyze({ account, media, lang = "es", healthMedia = null, signals = null, contentSignals = null }) {
  lang = lang === "en" ? "en" : "es";
  const followers = num(account?.followersCount);

  // Posts con insights validos (para estadisticas de alcance).
  const withReach = media.filter((m) => m.insights && typeof m.insights.reach === "number" && !m.insightsError);

  // Series ordenadas cronologicamente (viejo -> nuevo).
  const chrono = [...withReach].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const reaches = chrono.map((m) => num(m.insights.reach));

  const meanReach = mean(reaches);
  const medReach = median(reaches);
  const medSaveShare = median(chrono.map((m) => num(m.insights.saved) + num(m.insights.shares)));

  // Engagement rate promedio de la cuenta (Fase 1).
  const erValues = chrono.map((m) => computeER(m.insights, m.likeCount, m.commentsCount)).filter((x) => x != null);
  const avgER = mean(erValues);

  // Benchmark segun tamano de la cuenta.
  const band = getBenchmark(followers);
  const erStatus = evaluateAgainstRange(avgER, band.engagementRate); // bajo | sano | excelente

  // Alcance por formato (para el plan de rehabilitacion).
  const byFormat = {};
  for (const m of withReach) {
    const fmt = m.mediaProductType || "OTRO";
    (byFormat[fmt] ||= { reaches: [] }).reaches.push(num(m.insights.reach));
  }

  // Indice de quemado v2. Se calcula sobre `healthMedia` (las ultimas 50
  // publicaciones) cuando viene, para que no cambie con el rango en pantalla.
  const health = computeHealth({ followers, media: healthMedia || media, signals, contentSignals, lang });
  const { burnIndex, zone, diagnosis, breakdown, rules } = health;

  // Contexto para las soluciones accionables (Fase 2).
  const solutionCtx = { followers, band, avgER, stats: { meanReach, byFormat }, lang };

  // Problemas detectados: reglas con mayor contribucion, ahora con SOLUCIONES.
  const problems = Object.entries(breakdown)
    .filter(([, b]) => b.score >= 40)
    .sort((a, b) => b[1].contribution - a[1].contribution)
    .map(([key, b]) => ({
      rule: key,
      severity: b.score,
      text: b.explanation,
      solution: buildSolution(key, b.detail, solutionCtx), // { what, why, actions, impact, time }
    }));

  // Posts etiquetados por color (ahora tambien con ER por post).
  const labeledPosts = labelPosts(media, medReach, medSaveShare, avgER, lang);

  // Analisis profundo: indicadores con rango sano + tendencia (Fase 1).
  const deepAnalysis = buildDeepAnalysis(chrono, followers, band, lang);

  // Inteligencia de contenido (Fase 3): temas + mejores horarios.
  const contentIntelligence = {
    topics: extractTopics(media),
    timing: analyzeTiming(media, undefined, lang),
  };

  // Analisis profundo de contenido (Fase 5, deterministico).
  const deepContent = {
    formats: analyzeFormats(media, lang),
    captions: analyzeCaptions(media, lang),
    hashtags: analyzeHashtags(media, lang),
  };

  // Fase 11: formula ganadora (replicar top) + A/B tests deterministicos.
  const winning = winningFormula(media, lang);
  const abResults = abTests(media, lang);

  // Fase 12: efecto de las menciones / colaboraciones (deterministico).
  const mentions = analyzeMentions(media, lang);

  // Plan de rehabilitacion.
  const rehabPlan = buildRehabPlan(withReach, rules, byFormat, lang);

  return {
    burnIndex,
    zone,
    diagnosis,
    breakdown,
    healthConfidence: health.confidence, // { level: baja|media|alta, posts, text }
    healthAlerts: health.alerts, // [{ type: "caida_brusca", since, dropPct, postsAfter }]
    healthWindows: health.windows,
    healthSubIndices: health.subIndices, // [{ key: distribucion|audiencia|contenido|constancia, health, zone, mainCause }]
    deepAnalysis,
    contentIntelligence,
    deepContent,
    winningFormula: winning,
    abTests: abResults,
    mentions,
    problems,
    rehabPlan,
    posts: labeledPosts,
    benchmark: {
      band: band.id,
      bandLabel: tx(lang, band.label, band.labelEn || band.label),
      engagementRange: band.engagementRate,
      erStatus, // bajo | sano | excelente
    },
    stats: {
      analyzedPosts: withReach.length,
      meanReach: Math.round(meanReach),
      medianReach: Math.round(medReach),
      reachRate: followers > 0 ? Number((meanReach / followers).toFixed(3)) : 0,
      avgEngagementRate: Number(avgER.toFixed(2)),
      byFormat: Object.fromEntries(
        Object.entries(byFormat).map(([k, v]) => [k, { count: v.reaches.length, medianReach: Math.round(median(v.reaches)) }])
      ),
    },
  };
}
