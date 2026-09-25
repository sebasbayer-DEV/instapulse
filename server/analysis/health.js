// ============================================================
//  Indice de quemado v2 (0 = sana, 100 = quemada).
//
//  Que cambio frente a la v1 y por que:
//  - Compara la cuenta CONTRA SI MISMA: lo reciente (ultimos 30 dias) contra
//    su base (las publicaciones anteriores), y los umbrales absolutos salen
//    de la banda de tamano de la cuenta, no de un numero fijo para todos.
//  - Medianas y logaritmos en vez de promedios: un viral o un fracaso
//    aislado ya no mueve el indice.
//  - La tendencia se ajusta por formato: si el alcance baja porque ahora
//    publicas mas carruseles que Reels, eso no es "cuenta quemada".
//  - Con pocos posts la tendencia se encoge hacia 0 (puede ser ruido) y el
//    indice dice que tanta confianza merece.
//  - Las reglas sin datos suficientes no suman 0 ("sano"): se sacan y los
//    pesos del resto se reparten.
//  - Detecta caidas bruscas (penalizacion / cambio del algoritmo), distintas
//    al desgaste lento.
//  La salida conserva la forma de la v1 (burnIndex, zone, breakdown...) para
//  que el dashboard, las soluciones y el chat sigan funcionando igual.
// ============================================================

import {
  WEIGHTS,
  TREND,
  HEALTH_WINDOW,
  CONFIDENCE,
  REACH_DROP,
  ER_BY_REACH,
  SAVES_SHARES,
  REACH_RATE_BAD_FACTOR,
  POSTING,
  HASHTAGS,
  GAUGE_ZONES,
  NON_FOLLOWER,
  REELS_RETENTION,
  FOLLOW_BALANCE,
  WORST_FACTORS,
  CONTENT_REPETITION,
  SUB_INDICES,
} from "../config/thresholds.js";
import { getBenchmark } from "../config/benchmarks.js";
import { tx } from "../src/lib/lang.js";

// ---------- utilidades ----------
const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const clamp = (x, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
const DAY = 86400000;

export function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// 0 (sano) cuando value >= good, 100 (quemado) cuando value <= bad.
export function scoreHigherBetter(value, good, bad) {
  if (value >= good) return 0;
  if (value <= bad) return 100;
  return clamp((100 * (good - value)) / (good - bad));
}

// 0 cuando value <= ok, 100 cuando value >= bad.
export function scoreHigherWorse(value, ok, bad) {
  if (value <= ok) return 0;
  if (value >= bad) return 100;
  return clamp((100 * (value - ok)) / (bad - ok));
}

export function extractHashtags(caption = "") {
  const matches = caption.match(/#[\p{L}\p{N}_]+/gu) || [];
  return matches.map((h) => h.toLowerCase());
}

// Engagement rate de un post (%): (likes + comentarios + guardados + compartidos) / alcance * 100.
// Usa los componentes si estan; si no, total_interactions (que Meta define
// justamente como la suma de esas 4 interacciones).
export function computeER(insights = {}, likeCount, commentsCount) {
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

const ts = (m) => new Date(m.timestamp).getTime();
const formatKey = (m) => (m.mediaProductType === "REELS" ? "REELS" : m.mediaType || m.mediaProductType || "OTRO");
const fmtDate = (ms, lang) =>
  new Date(ms).toLocaleDateString(lang === "en" ? "en-US" : "es-CO", { day: "numeric", month: "short" });

/**
 * Alcance "ajustado por formato" de cada post: log(alcance) menos la mediana
 * de su formato. Asi un Reel y un carrusel se comparan cada uno contra su
 * propio rendimiento normal. Formatos con menos de 3 posts usan la mediana general.
 */
export function formatResiduals(chrono) {
  const logs = chrono.map((m) => Math.log1p(num(m.insights.reach)));
  const overall = median(logs);
  const byFmt = {};
  chrono.forEach((m, i) => (byFmt[formatKey(m)] ||= []).push(logs[i]));
  const ref = Object.fromEntries(Object.entries(byFmt).map(([k, v]) => [k, v.length >= 3 ? median(v) : overall]));
  return logs.map((l, i) => l - ref[formatKey(chrono[i])]);
}

/** Parte los posts (cronologicos) en base y reciente. */
function splitWindows(chrono, now) {
  const n = chrono.length;
  const cutoff = now - HEALTH_WINDOW.recentDays * DAY;
  let recentCount = chrono.filter((m) => ts(m) >= cutoff).length;
  recentCount = Math.max(recentCount, Math.min(HEALTH_WINDOW.recentMinPosts, n));
  recentCount = Math.min(recentCount, Math.floor(n * HEALTH_WINDOW.recentMaxShare));
  return { recent: chrono.slice(n - recentCount), base: chrono.slice(0, n - recentCount), recentCount };
}

// ---------- reglas ----------
// Cada regla devuelve { score, detail, explanation }; detail.insuficiente
// saca la regla del indice (sus pesos se reparten entre las demas).

function ruleReachTrend(chrono, resid, win, drop, lang) {
  const { recent, base, recentCount } = win;
  if (recent.length < 3 || base.length < 3) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Pocos posts para medir tendencia.", "Too few posts to measure a trend.") };
  }
  const n = chrono.length;
  const residRecent = resid.slice(n - recentCount);
  const residBase = resid.slice(0, n - recentCount);
  const shrink = (lr, a, b) => lr * (Math.min(a, b) / (Math.min(a, b) + CONFIDENCE.shrinkK));
  const windowRatio = Math.exp(shrink(median(residRecent) - median(residBase), residRecent.length, residBase.length));
  let ratio = windowRatio;
  // Con caida brusca, lo que importa es el nivel DESPUES del corte: si la
  // ventana de 30 dias mezcla posts de antes y despues, la diluiria.
  if (drop) ratio = Math.min(ratio, Math.exp(shrink(Math.log(drop.ratio), drop.postsAfter, n - drop.postsAfter)));
  const score = scoreHigherBetter(ratio, TREND.flat, TREND.severe);

  const baseMed = median(base.map((m) => num(m.insights.reach)));
  const recentMed = median(recent.map((m) => num(m.insights.reach)));
  const rawRatio = baseMed > 0 ? recentMed / baseMed : 1;
  const changePct = Math.round((ratio - 1) * 100);
  const rawChangePct = Math.round((rawRatio - 1) * 100);
  // El cambio de formatos explica parte de la caida (o de la subida) cuando
  // el cambio bruto y el ajustado por formato se separan mas de 10 puntos.
  const formatMixEffect = !drop && Math.abs(rawChangePct - Math.round((windowRatio - 1) * 100)) >= 10;

  let explanation =
    Math.abs(changePct) < 3
      ? tx(lang, "Tu alcance reciente se mantiene estable frente a tu base anterior.", "Your recent reach is holding steady versus your earlier baseline.")
      : changePct < 0
        ? tx(lang, `Tu alcance reciente cayó ${Math.abs(changePct)}% frente a tu base anterior.`, `Your recent reach dropped ${Math.abs(changePct)}% compared to your earlier baseline.`)
        : tx(lang, `Tu alcance reciente subió ${changePct}% frente a tu base anterior.`, `Your recent reach rose ${changePct}% compared to your earlier baseline.`);
  if (formatMixEffect) {
    explanation += tx(
      lang,
      ` Sin ajustar por formato el cambio sería de ${rawChangePct}%: parte se explica por los formatos que publicaste.`,
      ` Without adjusting for format the change would be ${rawChangePct}%: part of it comes from the formats you posted.`
    );
  }
  if (drop) {
    explanation += tx(
      lang,
      ` Ojo: desde el ${fmtDate(drop.sinceMs, lang)} el alcance cayó de golpe (${Math.abs(drop.dropPct)}%) y no se ha recuperado.`,
      ` Heads up: since ${fmtDate(drop.sinceMs, lang)} reach dropped sharply (${Math.abs(drop.dropPct)}%) and hasn't recovered.`
    );
  }
  return {
    score,
    // olderMean/newerMean: se mantienen los nombres de la v1 (los usan las soluciones), ahora son medianas.
    detail: { olderMean: Math.round(baseMed), newerMean: Math.round(recentMed), ratio, changePct, rawChangePct, formatMixEffect, recentPosts: recent.length, basePosts: base.length },
    explanation,
  };
}

function ruleReachRate(recent, followers, band, lang) {
  if (!followers || !recent.length) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Sin datos de seguidores o alcance.", "No follower or reach data.") };
  }
  const medReach = median(recent.map((m) => num(m.insights.reach)));
  const rate = medReach / followers;
  const good = band.reachRate[0] / 100;
  const score = scoreHigherBetter(rate, good, good * REACH_RATE_BAD_FACTOR);
  return {
    score,
    detail: { rate, meanReach: Math.round(medReach), followers, healthyRange: band.reachRate },
    explanation: tx(
      lang,
      `Cada post reciente alcanza al ${(rate * 100).toFixed(1)}% de tus seguidores (lo sano para tu tamaño: ${band.reachRate[0]}-${band.reachRate[1]}%).`,
      `Each recent post reaches ${(rate * 100).toFixed(1)}% of your followers (healthy for your size: ${band.reachRate[0]}-${band.reachRate[1]}%).`
    ),
  };
}

function ruleEngagementRate(recent, band, lang) {
  const ers = recent.map((m) => computeER(m.insights, m.likeCount, m.commentsCount)).filter((x) => x != null);
  if (!ers.length) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Sin datos de interacciones.", "No interaction data.") };
  }
  const med = median(ers);
  const th = ER_BY_REACH[band.id] || ER_BY_REACH.micro;
  const score = scoreHigherBetter(med, th.good, th.bad);
  return {
    score,
    detail: { rate: med / 100, medianER: Number(med.toFixed(2)), good: th.good },
    explanation: tx(
      lang,
      `De cada cuenta que alcanzas, el ${med.toFixed(1)}% interactúa (para tu tamaño, ${th.good}% o más es sano).`,
      `Of the accounts you reach, ${med.toFixed(1)}% interact (for your size, ${th.good}% or more is healthy).`
    ),
  };
}

function ruleSavesShares(recent, band, lang) {
  const withData = recent.filter((m) => m.insights.saved != null || m.insights.shares != null);
  const rates = withData.filter((m) => num(m.insights.reach) > 0).map((m) => ((num(m.insights.saved) + num(m.insights.shares)) / num(m.insights.reach)) * 100);
  if (!rates.length) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Sin datos de guardados y compartidos.", "No saves and shares data.") };
  }
  const med = median(rates);
  const good = band.savesRate[0] + band.sharesRate[0];
  const score = scoreHigherBetter(med, good, good * SAVES_SHARES.badFactor);
  return {
    score,
    detail: {
      rate: med / 100,
      meanSaves: Math.round(median(withData.map((m) => num(m.insights.saved)))),
      meanShares: Math.round(median(withData.map((m) => num(m.insights.shares)))),
      good,
    },
    explanation: tx(
      lang,
      `Guardados + compartidos equivalen al ${med.toFixed(2)}% de tu alcance por post (para tu tamaño, ${good}% o más es sano).`,
      `Saves + shares equal ${med.toFixed(2)}% of your reach per post (for your size, ${good}% or more is healthy).`
    ),
  };
}

// Frecuencia y regularidad de los ultimos 60 dias, contando el silencio
// desde el ultimo post hasta hoy (dejar de publicar tambien es desgaste).
function rulePosting(media, now, lang) {
  const all = media.map(ts).filter((x) => !isNaN(x)).sort((a, b) => a - b);
  if (all.length < 3) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Pocos posts para medir frecuencia.", "Too few posts to measure frequency.") };
  }
  const windowStart = now - HEALTH_WINDOW.postingDays * DAY;
  const inWindow = all.filter((t) => t >= windowStart);
  // Cuenta nueva (todo cabe en la ventana): se mide desde su primer post.
  const spanDays = Math.max((now - Math.max(windowStart, all[0])) / DAY, 7);
  const postsPerWeek = inWindow.length / (spanDays / 7);
  const daysSinceLast = (now - all[all.length - 1]) / DAY;

  let freqScore = 0;
  let freqMsg;
  if (postsPerWeek > POSTING.idealMaxPerWeek) {
    freqScore = scoreHigherWorse(postsPerWeek, POSTING.idealMaxPerWeek, POSTING.overPostingPerWeek);
    freqMsg = tx(lang, `Publicas mucho (${postsPerWeek.toFixed(1)}/semana); sobrepublicar puede saturar a tu audiencia.`, `You post a lot (${postsPerWeek.toFixed(1)}/week); over-posting can wear out your audience.`);
  } else if (postsPerWeek < POSTING.idealMinPerWeek) {
    freqScore = clamp((100 * (POSTING.idealMinPerWeek - postsPerWeek)) / POSTING.idealMinPerWeek);
    freqMsg = tx(lang, `Publicas poco (${postsPerWeek.toFixed(1)}/semana en los últimos 60 días); el algoritmo premia constancia.`, `You post too little (${postsPerWeek.toFixed(1)}/week over the last 60 days); the algorithm rewards consistency.`);
  } else {
    freqMsg = tx(lang, `Frecuencia saludable (${postsPerWeek.toFixed(1)}/semana).`, `Healthy frequency (${postsPerWeek.toFixed(1)}/week).`);
  }

  const points = [...inWindow, now];
  const gaps = [];
  for (let i = 1; i < points.length; i++) gaps.push((points[i] - points[i - 1]) / DAY);
  const gapMean = mean(gaps);
  const cv = gapMean > 0 && gaps.length >= 3 ? Math.sqrt(mean(gaps.map((g) => (g - gapMean) ** 2))) / gapMean : 0;
  const irregScore = scoreHigherWorse(cv, POSTING.cvRegular, POSTING.cvErratic);

  let explanation = `${freqMsg}${cv > POSTING.cvRegular ? tx(lang, " Además tu ritmo es irregular.", " Your pace is also irregular.") : ""}`;
  if (daysSinceLast >= 14) {
    explanation += tx(lang, ` Llevas ${Math.round(daysSinceLast)} días sin publicar.`, ` It's been ${Math.round(daysSinceLast)} days since your last post.`);
  }
  return {
    score: clamp(0.6 * freqScore + 0.4 * irregScore),
    detail: { postsPerWeek, cv, gapMeanDays: gapMean, daysSinceLast: Math.round(daysSinceLast) },
    explanation,
  };
}

function ruleHashtags(captions, lang) {
  const perPost = captions.map(extractHashtags).filter((tags) => tags.length > 0);
  if (perPost.length < HASHTAGS.minPostsWithTags) {
    return { score: 0, detail: { insuficiente: true, topTags: [] }, explanation: tx(lang, "Pocos posts con hashtags para evaluar.", "Too few posts with hashtags to evaluate.") };
  }
  const postCount = {};
  for (const tags of perPost) for (const t of new Set(tags)) postCount[t] = (postCount[t] || 0) + 1;
  const ranked = Object.entries(postCount).sort((a, b) => b[1] - a[1]);
  const topTag = ranked[0];
  const topShare = topTag[1] / perPost.length;
  return {
    score: scoreHigherWorse(topShare, HASHTAGS.okShare, HASHTAGS.badShare),
    detail: { topTags: ranked.slice(0, 5).map(([tag, count]) => ({ tag, posts: count })), topShare },
    explanation:
      topShare > HASHTAGS.okShare
        ? tx(lang, `Repites "${topTag[0]}" en el ${Math.round(topShare * 100)}% de tus posts; conviene rotar hashtags.`, `You repeat "${topTag[0]}" in ${Math.round(topShare * 100)}% of your posts; rotate your hashtags.`)
        : tx(lang, "Buena variedad de hashtags.", "Good hashtag variety."),
  };
}

// Alcance a no seguidores: nivel + tendencia (ultimos 28 dias vs anteriores).
function ruleNonFollowerReach(signals, lang) {
  const cur = signals?.current?.nonFollowerShare;
  if (cur == null) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Instagram no entregó el alcance a no seguidores.", "Instagram didn't provide non-follower reach.") };
  }
  const prev = signals?.previous?.nonFollowerShare;
  const level = scoreHigherBetter(cur, NON_FOLLOWER.shareGood, NON_FOLLOWER.shareBad);
  const trendRatio = prev ? cur / prev : null;
  const trend = trendRatio == null ? level : scoreHigherBetter(trendRatio, NON_FOLLOWER.trendFlat, NON_FOLLOWER.trendSevere);
  const score = NON_FOLLOWER.levelWeight * level + (1 - NON_FOLLOWER.levelWeight) * trend;
  const pctNow = Math.round(cur * 100);
  let explanation = tx(
    lang,
    `El ${pctNow}% de tu alcance del último mes fue gente que no te sigue.`,
    `${pctNow}% of your reach last month came from people who don't follow you.`
  );
  if (prev) {
    const pctPrev = Math.round(prev * 100);
    explanation +=
      pctNow < pctPrev - 2
        ? tx(lang, ` Venía de ${pctPrev}%: el algoritmo te está mostrando menos fuera de tu burbuja.`, ` It was ${pctPrev}%: the algorithm is showing you less outside your bubble.`)
        : pctNow > pctPrev + 2
          ? tx(lang, ` Subió desde ${pctPrev}%: estás llegando a más gente nueva.`, ` Up from ${pctPrev}%: you're reaching more new people.`)
          : tx(lang, ` Estable frente al mes anterior (${pctPrev}%).`, ` Steady versus the previous month (${pctPrev}%).`);
  }
  return { score, detail: { share: cur, previousShare: prev ?? null, trendRatio }, explanation };
}

// Retencion: que porcentaje de cada Reel se ve, en nivel y contra tus Reels anteriores.
function ruleReelsRetention(chrono, win, lang) {
  const recentIds = new Set(win.recent.map((m) => m.id));
  const reels = chrono
    .filter((m) => m.mediaProductType === "REELS" && num(m.insights.ig_reels_avg_watch_time) > 0 && num(m.durationSec) > 0)
    .map((m) => ({ id: m.id, ratio: Math.min(1.5, num(m.insights.ig_reels_avg_watch_time) / 1000 / num(m.durationSec)) }));
  if (reels.length < REELS_RETENTION.minReels) {
    return {
      score: 0,
      detail: { insuficiente: true, reels: reels.length },
      explanation: tx(lang, "Faltan Reels transcritos con tiempo de reproducción para medir retención.", "Not enough transcribed Reels with watch time to measure retention."),
    };
  }
  let recent = reels.filter((r) => recentIds.has(r.id));
  let base = reels.filter((r) => !recentIds.has(r.id));
  if (recent.length < 2) recent = reels.slice(-Math.ceil(reels.length / 2));
  if (base.length < 2) base = reels.slice(0, reels.length - recent.length);
  const medRecent = median(recent.map((r) => r.ratio));
  const level = scoreHigherBetter(medRecent, REELS_RETENTION.good, REELS_RETENTION.bad);
  const trendRatio = base.length >= 2 && median(base.map((r) => r.ratio)) > 0 ? medRecent / median(base.map((r) => r.ratio)) : null;
  const trend = trendRatio == null ? level : scoreHigherBetter(trendRatio, REELS_RETENTION.trendFlat, REELS_RETENTION.trendSevere);
  const score = REELS_RETENTION.levelWeight * level + (1 - REELS_RETENTION.levelWeight) * trend;
  const pct = Math.round(medRecent * 100);
  let explanation = tx(lang, `En tus Reels recientes la gente ve en promedio el ${pct}% del video.`, `On your recent Reels people watch ${pct}% of the video on average.`);
  if (trendRatio != null && Math.abs(trendRatio - 1) >= 0.08) {
    const d = Math.round(Math.abs(trendRatio - 1) * 100);
    explanation += trendRatio < 1
      ? tx(lang, ` Es ${d}% menos que en tus Reels anteriores: se están yendo antes.`, ` That's ${d}% less than your earlier Reels: people are leaving sooner.`)
      : tx(lang, ` Es ${d}% más que en tus Reels anteriores.`, ` That's ${d}% more than your earlier Reels.`);
  }
  return { score, detail: { watchShare: medRecent, trendRatio, reels: reels.length }, explanation };
}

// Seguidores perdidos por cada seguidor ganado en el ultimo mes.
function ruleFollowBalance(signals, lang) {
  const f = signals?.current?.follows;
  const u = signals?.current?.unfollows;
  if (f == null || u == null || f + u < FOLLOW_BALANCE.minFollows) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Poco movimiento de seguidores para evaluar.", "Too little follower movement to evaluate.") };
  }
  const ratio = f > 0 ? u / f : 2;
  const score = scoreHigherWorse(ratio, FOLLOW_BALANCE.ok, FOLLOW_BALANCE.bad);
  return {
    score,
    detail: { follows: f, unfollows: u, ratio },
    explanation: tx(
      lang,
      `En el último mes ganaste ${f.toLocaleString("es-CO")} seguidores y perdiste ${u.toLocaleString("es-CO")} (${ratio.toFixed(2)} perdidos por cada ganado).`,
      `Last month you gained ${f.toLocaleString("en-US")} followers and lost ${u.toLocaleString("en-US")} (${ratio.toFixed(2)} lost per one gained).`
    ),
  };
}

// Fatiga: el tema (o hook) que mas pesa en lo que publicas y cada vez rinde menos.
function ruleContentFatigue(cs, lang) {
  if (!cs?.hasAi) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Corre el análisis con IA para medir el desgaste de tus temas.", "Run the AI analysis to measure topic fatigue.") };
  }
  const topic = cs.topicFatigue.find((f) => f.fatigued);
  const hook = cs.hookFatigue.find((f) => f.fatigued);
  const topicScore = topic?.severity || 0;
  const hookScore = (hook?.severity || 0) * 0.7; // un hook gastado pesa menos que un tema gastado
  const score = Math.max(topicScore, hookScore);
  const parts = [];
  if (topic) {
    parts.push(
      tx(
        lang,
        `Tus videos de «${topic.nombre}» rinden ${Math.abs(topic.changePct)}% menos que antes y son el ${Math.round(topic.recentShare * 100)}% de lo que publicas: la audiencia se está cansando de ese tema, no de ti.`,
        `Your «${topic.nombre}» videos perform ${Math.abs(topic.changePct)}% worse than before and make up ${Math.round(topic.recentShare * 100)}% of what you post: your audience is tiring of that topic, not of you.`
      )
    );
  }
  if (hook && hookScore >= 20) {
    parts.push(
      tx(
        lang,
        `El arranque «${hook.nombre}» también se gastó (${Math.abs(hook.changePct)}% menos).`,
        `The «${hook.nombre}» opening is also worn out (${Math.abs(hook.changePct)}% less).`
      )
    );
  }
  return {
    score,
    detail: { topic: topic || null, hook: hook || null },
    explanation: parts.length ? parts.join(" ") : tx(lang, "Ninguno de tus temas muestra desgaste.", "None of your topics shows fatigue."),
  };
}

// Repeticion: que parte de tus Reels recientes repite la idea o el arranque de otro.
function ruleContentRepetition(cs, lang) {
  const r = cs?.repetition;
  if (!r || r.recentIdeaShare == null) {
    return { score: 0, detail: { insuficiente: true }, explanation: tx(lang, "Faltan Reels transcritos con voz para medir si te repites.", "Not enough transcribed Reels with voice to check for repetition.") };
  }
  const idea = scoreHigherWorse(r.recentIdeaShare, CONTENT_REPETITION.ok, CONTENT_REPETITION.bad);
  const hook = scoreHigherWorse(r.recentHookShare ?? 0, CONTENT_REPETITION.ok, CONTENT_REPETITION.bad) * CONTENT_REPETITION.hookFactor;
  const score = Math.max(idea, hook);
  const nIdea = Math.round(r.recentIdeaShare * r.recentReels);
  const nHook = Math.round((r.recentHookShare ?? 0) * r.recentReels);
  let explanation;
  if (!nIdea && !nHook) {
    explanation = tx(lang, `Tus ${r.recentReels} Reels recientes cuentan ideas distintas entre sí.`, `Your ${r.recentReels} recent Reels tell different ideas.`);
  } else {
    const bits = [];
    if (nIdea) bits.push(tx(lang, `${nIdea} repiten casi la misma idea de otro reciente`, `${nIdea} repeat almost the same idea as another recent one`));
    if (nHook) bits.push(tx(lang, `${nHook} arrancan casi igual que otro`, `${nHook} open almost the same way as another`));
    explanation = tx(lang, `De tus ${r.recentReels} Reels recientes, ${bits.join(" y ")}.`, `Of your ${r.recentReels} recent Reels, ${bits.join(" and ")}.`);
    if (r.baseIdeaShare != null && r.recentIdeaShare > r.baseIdeaShare + 0.1) {
      explanation += tx(lang, " Antes te repetías menos.", " You used to repeat yourself less.");
    }
  }
  return { score, detail: { recentIdeaShare: r.recentIdeaShare, recentHookShare: r.recentHookShare, pairs: r.pairs }, explanation };
}

// ---------- caida brusca ----------
// Punto de corte con la caida mas fuerte que ademas se sostiene hasta hoy.
function detectReachDrop(chrono, resid) {
  const n = chrono.length;
  let best = null;
  for (let k = REACH_DROP.minPostsBefore; k <= n - REACH_DROP.minPostsAfter; k++) {
    const before = resid.slice(0, k);
    const after = resid.slice(k);
    const medBefore = median(before);
    const ratio = Math.exp(median(after) - medBefore);
    const shareAbove = after.filter((x) => x > medBefore).length / after.length;
    const L = REACH_DROP.localPosts;
    const localRatio = Math.exp(median(resid.slice(k, k + L)) - median(resid.slice(Math.max(0, k - L), k)));
    if (
      ratio <= REACH_DROP.maxRatio &&
      shareAbove <= REACH_DROP.maxShareAboveBefore &&
      localRatio <= REACH_DROP.maxLocalRatio &&
      (!best || ratio < best.ratio)
    ) {
      best = { k, ratio };
    }
  }
  if (!best) return null;
  return {
    type: "caida_brusca",
    sinceMs: ts(chrono[best.k]),
    since: chrono[best.k].timestamp,
    ratio: best.ratio,
    dropPct: Math.round((best.ratio - 1) * 100),
    postsAfter: n - best.k,
  };
}

function confidenceOf(n, lang) {
  const level = n < CONFIDENCE.lowBelow ? "baja" : n < CONFIDENCE.highFrom ? "media" : "alta";
  const text = {
    baja: tx(lang, `Basado en solo ${n} publicaciones: tómalo como una estimación.`, `Based on only ${n} posts: treat it as an estimate.`),
    media: tx(lang, `Basado en ${n} publicaciones: confiable, se afina con más historial.`, `Based on ${n} posts: reliable, and it sharpens with more history.`),
    alta: tx(lang, `Basado en ${n} publicaciones: diagnóstico sólido.`, `Based on ${n} posts: solid diagnosis.`),
  }[level];
  return { level, posts: n, text };
}

// ---------- funcion principal ----------
/**
 * @param {object} p
 * @param {number} p.followers
 * @param {array}  p.media  posts con .insights, .timestamp, .caption, .mediaProductType (.durationSec en Reels transcritos)
 * @param {object} [p.signals] señales de cuenta (lib/audienceSignals.js)
 * @param {object} [p.contentSignals] fatiga y repeticion (analysis/contentSignals.js)
 * @param {string} [p.lang]
 * @param {number} [p.now]  para pruebas
 */
export function computeHealth({ followers, media, signals = null, contentSignals = null, lang = "es", now = Date.now() }) {
  const band = getBenchmark(followers);
  const valid = media.filter((m) => m.insights && typeof m.insights.reach === "number" && !m.insightsError && !isNaN(ts(m)));
  const chrono = [...valid].sort((a, b) => ts(a) - ts(b));
  const resid = formatResiduals(chrono);
  const win = splitWindows(chrono, now);
  const drop = detectReachDrop(chrono, resid);

  const rules = {
    reachTrend: ruleReachTrend(chrono, resid, win, drop, lang),
    nonFollowerReach: ruleNonFollowerReach(signals, lang),
    reachRate: ruleReachRate(win.recent, followers, band, lang),
    engagementRate: ruleEngagementRate(win.recent, band, lang),
    savesShares: ruleSavesShares(win.recent, band, lang),
    reelsRetention: ruleReelsRetention(chrono, win, lang),
    followBalance: ruleFollowBalance(signals, lang),
    contentFatigue: ruleContentFatigue(contentSignals, lang),
    contentRepetition: ruleContentRepetition(contentSignals, lang),
    postingRegularity: rulePosting(media, now, lang),
    hashtagRepetition: ruleHashtags(media.map((m) => m.caption || ""), lang),
  };

  // Pesos: solo las reglas con datos; se reescalan para seguir sumando 1.
  const active = Object.keys(WEIGHTS).filter((k) => !rules[k].detail?.insuficiente);
  const totalWeight = active.reduce((s, k) => s + WEIGHTS[k], 0) || 1;

  let burnIndex = 0;
  const breakdown = {};
  for (const key of Object.keys(WEIGHTS)) {
    const r = rules[key];
    const weight = active.includes(key) ? WEIGHTS[key] / totalWeight : 0;
    const contribution = r.score * weight;
    burnIndex += contribution;
    breakdown[key] = {
      score: Math.round(r.score),
      weight: Number(weight.toFixed(3)),
      contribution: Number(contribution.toFixed(1)),
      explanation: r.explanation,
      detail: r.detail,
      ...(r.detail?.insuficiente ? { insuficiente: true } : {}),
    };
  }
  // Los peores factores empujan el indice (ver WORST_FACTORS).
  const worst = active
    .filter((k) => WEIGHTS[k] >= WORST_FACTORS.minWeight)
    .map((k) => rules[k].score)
    .sort((a, b) => b - a)
    .slice(0, WORST_FACTORS.count);
  const weighted = burnIndex;
  if (worst.length) burnIndex = (1 - WORST_FACTORS.blend) * weighted + WORST_FACTORS.blend * mean(worst);
  burnIndex = Math.round(clamp(burnIndex));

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

  // Sub-indices: salud (100 = sano) de cada grupo y su causa principal.
  const subIndices = Object.entries(SUB_INDICES).map(([key, members]) => {
    const act = members.filter((k) => active.includes(k));
    if (!act.length) return { key, health: null, rules: members, mainCause: null };
    const w = act.reduce((s, k) => s + WEIGHTS[k], 0);
    const burn = act.reduce((s, k) => s + rules[k].score * WEIGHTS[k], 0) / w;
    const worstKey = [...act].sort((a, b) => rules[b].score * WEIGHTS[b] - rules[a].score * WEIGHTS[a])[0];
    const health = Math.round(100 - burn);
    return {
      key,
      health,
      zone: health >= 100 - GAUGE_ZONES.green ? "verde" : health >= 100 - GAUGE_ZONES.yellow ? "amarillo" : "rojo",
      rules: act,
      mainCause: rules[worstKey].score >= 20 ? { rule: worstKey, text: rules[worstKey].explanation } : null,
    };
  });

  return {
    burnIndex,
    zone,
    diagnosis,
    breakdown,
    rules,
    subIndices,
    band,
    confidence: confidenceOf(chrono.length, lang),
    windows: {
      recentPosts: win.recent.length,
      basePosts: win.base.length,
      recentFrom: win.recent[0]?.timestamp || null,
    },
    alerts: drop ? [{ type: drop.type, since: drop.since, dropPct: drop.dropPct, postsAfter: drop.postsAfter }] : [],
  };
}
