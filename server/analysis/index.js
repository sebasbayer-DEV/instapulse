// ============================================================
//  Motor de analisis: "indice de quemado" (0 = sana, 100 = quemada)
//  + etiquetas de color por post + problemas + plan de rehabilitacion.
//  Todas las reglas usan umbrales de config/thresholds.js.
// ============================================================

import {
  WEIGHTS,
  TREND,
  REACH_RATE,
  ENGAGEMENT_RATE,
  SAVES_SHARES,
  POSTING,
  HASHTAGS,
  POST_LABELS,
  GAUGE_ZONES,
} from "../config/thresholds.js";
import { getBenchmark, evaluateAgainstRange } from "../config/benchmarks.js";
import { buildSolution } from "../config/solutions.js";
import { extractTopics, analyzeTiming } from "./content-intelligence.js";
import { analyzeFormats, analyzeCaptions, analyzeHashtags } from "./deep-content.js";
import { winningFormula, abTests } from "./replicate.js";
import { analyzeMentions } from "./mentions.js";
import { tx } from "../src/lib/lang.js";

// ---------- utilidades numericas ----------
const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const clamp = (x, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// Puntaje donde MAS ALTO es MEJOR (good) y MAS BAJO es PEOR (bad).
// Devuelve 0 (sano) cuando value>=good, 100 (quemado) cuando value<=bad.
function scoreHigherBetter(value, good, bad) {
  if (value >= good) return 0;
  if (value <= bad) return 100;
  return clamp((100 * (good - value)) / (good - bad));
}

// Puntaje donde MAS ALTO es PEOR. 0 cuando value<=ok, 100 cuando value>=bad.
function scoreHigherWorse(value, ok, bad) {
  if (value <= ok) return 0;
  if (value >= bad) return 100;
  return clamp((100 * (value - ok)) / (bad - ok));
}

// Extrae hashtags de un caption.
function extractHashtags(caption = "") {
  const matches = caption.match(/#[\p{L}\p{N}_]+/gu) || [];
  return matches.map((h) => h.toLowerCase());
}

// Engagement rate de un post (%): (likes + comentarios + guardados + compartidos) / alcance * 100.
// Usa los componentes si estan; si no, cae a total_interactions (que Meta define
// justamente como la suma de esas 4 interacciones).
function computeER(insights = {}, likeCount, commentsCount) {
  const reach = num(insights.reach);
  if (reach <= 0) return null;
  const likes = insights.likes != null ? num(insights.likes) : num(likeCount);
  const comments = insights.comments != null ? num(insights.comments) : num(commentsCount);
  const hasComponents = insights.likes != null || insights.saved != null || insights.shares != null;
  const sum = hasComponents
    ? likes + comments + num(insights.saved) + num(insights.shares)
    : num(insights.total_interactions);
  return (sum / reach) * 100;
}

// ---------- reglas individuales ----------
// Cada regla devuelve { score, detail, explanation }.

// Regla 1: tendencia de alcance (caida sostenida = malo).
function ruleReachTrend(reaches, lang = "es") {
  if (reaches.length < 4) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Pocos posts para medir tendencia.", "Too few posts to measure a trend.") };
  }
  // reaches viene en orden cronologico ASCENDENTE (viejo -> nuevo).
  const half = Math.floor(reaches.length / 2);
  const olderMean = mean(reaches.slice(0, half));
  const newerMean = mean(reaches.slice(half));
  const ratio = olderMean > 0 ? newerMean / olderMean : 1;
  const score = scoreHigherBetter(ratio, TREND.flat, TREND.severe);
  const changePct = Math.round((ratio - 1) * 100);
  return {
    score,
    detail: { olderMean: Math.round(olderMean), newerMean: Math.round(newerMean), ratio, changePct },
    explanation:
      changePct < 0
        ? tx(lang, `Tu alcance reciente cayó ${Math.abs(changePct)}% frente a tus posts anteriores.`, `Your recent reach dropped ${Math.abs(changePct)}% compared to your earlier posts.`)
        : tx(lang, `Tu alcance reciente subió ${changePct}% frente a tus posts anteriores.`, `Your recent reach rose ${changePct}% compared to your earlier posts.`),
  };
}

// Regla 2: reach rate (alcance medio / seguidores).
function ruleReachRate(meanReach, followers, lang = "es") {
  const rate = followers > 0 ? meanReach / followers : 0;
  const score = scoreHigherBetter(rate, REACH_RATE.good, REACH_RATE.bad);
  return {
    score,
    detail: { rate, meanReach: Math.round(meanReach), followers },
    explanation: tx(lang, `Cada post alcanza en promedio al ${(rate * 100).toFixed(1)}% de tus seguidores.`, `On average each post reaches ${(rate * 100).toFixed(1)}% of your followers.`),
  };
}

// Regla 3: engagement rate (interacciones medias / alcance medio).
function ruleEngagementRate(meanInteractions, meanReach, lang = "es") {
  const rate = meanReach > 0 ? meanInteractions / meanReach : 0;
  const score = scoreHigherBetter(rate, ENGAGEMENT_RATE.good, ENGAGEMENT_RATE.bad);
  return {
    score,
    detail: { rate, meanInteractions: Math.round(meanInteractions) },
    explanation: tx(lang, `De cada cuenta alcanzada, el ${(rate * 100).toFixed(1)}% interactúa con tu contenido.`, `Of the accounts you reach, ${(rate * 100).toFixed(1)}% interact with your content.`),
  };
}

// Regla 4: guardados + compartidos por alcance (senal fuerte).
function ruleSavesShares(meanSaves, meanShares, meanReach, lang = "es") {
  const rate = meanReach > 0 ? (meanSaves + meanShares) / meanReach : 0;
  const score = scoreHigherBetter(rate, SAVES_SHARES.good, SAVES_SHARES.bad);
  return {
    score,
    detail: { rate, meanSaves: Math.round(meanSaves), meanShares: Math.round(meanShares) },
    explanation: tx(lang, `Guardados + compartidos equivalen al ${(rate * 100).toFixed(2)}% de tu alcance.`, `Saves + shares equal ${(rate * 100).toFixed(2)}% of your reach.`),
  };
}

// Regla 5: frecuencia y regularidad de publicacion.
function rulePosting(timestampsMs, lang = "es") {
  if (timestampsMs.length < 3) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Pocos posts para medir frecuencia.", "Too few posts to measure frequency.") };
  }
  const sorted = [...timestampsMs].sort((a, b) => a - b);
  const spanDays = (sorted[sorted.length - 1] - sorted[0]) / 86400000 || 1;
  const weeks = Math.max(spanDays / 7, 0.5);
  const postsPerWeek = sorted.length / weeks;

  // Penalizacion por frecuencia fuera de la banda ideal.
  let freqScore = 0;
  let freqMsg = "";
  if (postsPerWeek > POSTING.idealMaxPerWeek) {
    freqScore = scoreHigherWorse(postsPerWeek, POSTING.idealMaxPerWeek, POSTING.overPostingPerWeek);
    freqMsg = tx(lang, `Publicas mucho (${postsPerWeek.toFixed(1)}/semana); sobrepublicar puede saturar a tu audiencia.`, `You post a lot (${postsPerWeek.toFixed(1)}/week); over-posting can wear out your audience.`);
  } else if (postsPerWeek < POSTING.idealMinPerWeek) {
    freqScore = clamp((100 * (POSTING.idealMinPerWeek - postsPerWeek)) / POSTING.idealMinPerWeek);
    freqMsg = tx(lang, `Publicas poco (${postsPerWeek.toFixed(1)}/semana); el algoritmo premia constancia.`, `You post too little (${postsPerWeek.toFixed(1)}/week); the algorithm rewards consistency.`);
  } else {
    freqMsg = tx(lang, `Frecuencia saludable (${postsPerWeek.toFixed(1)}/semana).`, `Healthy frequency (${postsPerWeek.toFixed(1)}/week).`);
  }

  // Irregularidad: coeficiente de variacion de los intervalos.
  const gaps = [];
  for (let i = 1; i < sorted.length; i++) gaps.push((sorted[i] - sorted[i - 1]) / 86400000);
  const gapMean = mean(gaps);
  const gapStd = Math.sqrt(mean(gaps.map((g) => (g - gapMean) ** 2)));
  const cv = gapMean > 0 ? gapStd / gapMean : 0;
  const irregScore = scoreHigherWorse(cv, POSTING.cvRegular, POSTING.cvErratic);

  const score = clamp(0.6 * freqScore + 0.4 * irregScore);
  return {
    score,
    detail: { postsPerWeek, cv, gapMeanDays: gapMean },
    explanation: `${freqMsg}${cv > POSTING.cvRegular ? tx(lang, " Además tu ritmo es irregular.", " Your pace is also irregular.") : ""}`,
  };
}

// Regla 6: repeticion excesiva de los mismos hashtags.
function ruleHashtags(captions, lang = "es") {
  const perPost = captions.map(extractHashtags).filter((tags) => tags.length > 0);
  if (perPost.length < HASHTAGS.minPostsWithTags) {
    return { score: 0, detail: { insuficiente: true, topTags: [] }, explanation: tx(lang, "Pocos posts con hashtags para evaluar.", "Too few posts with hashtags to evaluate.") };
  }
  // Cuenta en cuantos posts aparece cada hashtag.
  const postCount = {};
  for (const tags of perPost) {
    for (const t of new Set(tags)) postCount[t] = (postCount[t] || 0) + 1;
  }
  const ranked = Object.entries(postCount).sort((a, b) => b[1] - a[1]);
  const topTag = ranked[0];
  const topShare = topTag[1] / perPost.length; // fraccion de posts que lo usan
  const score = scoreHigherWorse(topShare, HASHTAGS.okShare, HASHTAGS.badShare);
  const topTags = ranked.slice(0, 5).map(([tag, count]) => ({ tag, posts: count }));
  return {
    score,
    detail: { topTags, topShare },
    explanation:
      topShare > HASHTAGS.okShare
        ? tx(lang, `Repites "${topTag[0]}" en el ${Math.round(topShare * 100)}% de tus posts; conviene rotar hashtags.`, `You repeat "${topTag[0]}" in ${Math.round(topShare * 100)}% of your posts; rotate your hashtags.`)
        : tx(lang, "Buena variedad de hashtags.", "Good hashtag variety."),
  };
}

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
 * @returns objeto con burnIndex, zona, desglose por regla, posts etiquetados,
 *          problemas y plan de rehabilitacion.
 */
export function analyze({ account, media, lang = "es" }) {
  lang = lang === "en" ? "en" : "es";
  const followers = num(account?.followersCount);

  // Posts con insights validos (para estadisticas de alcance).
  const withReach = media.filter((m) => m.insights && typeof m.insights.reach === "number" && !m.insightsError);

  // Series ordenadas cronologicamente (viejo -> nuevo).
  const chrono = [...withReach].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const reaches = chrono.map((m) => num(m.insights.reach));
  const interactions = chrono.map((m) => num(m.insights.total_interactions));
  const saves = chrono.map((m) => num(m.insights.saved));
  const shares = chrono.map((m) => num(m.insights.shares));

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

  // Ejecuta cada regla.
  const rules = {
    reachTrend: ruleReachTrend(reaches, lang),
    reachRate: ruleReachRate(meanReach, followers, lang),
    engagementRate: ruleEngagementRate(mean(interactions), meanReach, lang),
    savesShares: ruleSavesShares(mean(saves), mean(shares), meanReach, lang),
    postingRegularity: rulePosting(media.map((m) => new Date(m.timestamp).getTime()), lang),
    hashtagRepetition: ruleHashtags(media.map((m) => m.caption || ""), lang),
  };

  // Indice global ponderado.
  let burnIndex = 0;
  const breakdown = {};
  for (const [key, weight] of Object.entries(WEIGHTS)) {
    const r = rules[key];
    const contribution = r.score * weight;
    burnIndex += contribution;
    breakdown[key] = {
      score: Math.round(r.score),
      weight,
      contribution: Number(contribution.toFixed(1)),
      explanation: r.explanation,
      detail: r.detail,
    };
  }
  burnIndex = Math.round(clamp(burnIndex));

  // Zona del termometro.
  let zone, diagnosis;
  if (burnIndex <= GAUGE_ZONES.green) {
    zone = "verde";
    diagnosis = tx(lang, "Tu cuenta está sana. El alcance y las interacciones acompañan.", "Your account is healthy. Reach and interactions are keeping up.");
  } else if (burnIndex <= GAUGE_ZONES.yellow) {
    zone = "amarillo";
    diagnosis = tx(lang, "Cuenta en alerta: hay señales de desgaste que conviene corregir ya.", "Account on alert: there are signs of fatigue you should fix now.");
  } else {
    zone = "rojo";
    diagnosis = tx(lang, "Cuenta quemada: el alcance está cayendo con fuerza. Necesitas un plan de rehabilitación.", "Burned-out account: reach is dropping hard. You need a recovery plan.");
  }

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
