// ============================================================
//  Inteligencia de contenido (Fase 3):
//   - Extraccion de TEMAS de los captions (+ hashtags) y su
//     rendimiento (engagement rate) para descubrir de que hablar.
//   - Mejores DIAS y FRANJAS HORARIAS para publicar.
//  Sin dependencias externas: extraccion de keywords local.
//  (A futuro se puede sustituir por Claude API para temas mas ricos
//   y por transcripcion de audio de los Reels.)
// ============================================================

import { TIMEZONE, HOUR_RANGES, STOPWORDS_ES, DAY_LABELS_EN } from "../config/locale.js";
import { tx } from "../src/lib/lang.js";

const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

// ER de un post (%): (likes + comentarios + guardados + compartidos) / alcance * 100.
function computeER(insights = {}, likeCount, commentsCount) {
  const reach = num(insights.reach);
  if (reach <= 0) return null;
  const likes = insights.likes != null ? num(insights.likes) : num(likeCount);
  const comments = insights.comments != null ? num(insights.comments) : num(commentsCount);
  const hasComp = insights.likes != null || insights.saved != null || insights.shares != null;
  const sum = hasComp ? likes + comments + num(insights.saved) + num(insights.shares) : num(insights.total_interactions);
  return (sum / reach) * 100;
}

// Quita acentos y pasa a minusculas.
function normalize(text = "") {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

// Extrae palabras-clave candidatas de un caption (sin urls, menciones ni stopwords).
// Conserva los acentos/ñ para mostrar (evita que "años" quede como "anos");
// la comparacion contra stopwords se hace sobre la version normalizada.
function extractKeywords(caption = "") {
  const clean = caption
    .replace(/https?:\/\/\S+/g, " ") // urls
    .replace(/@[\w.]+/g, " "); // menciones

  const hashtags = (caption.match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.slice(1).toLowerCase());

  const words = (clean.replace(/#[\p{L}\p{N}_]+/gu, " ").toLowerCase().match(/[a-zñáéíóúü]+/g) || []);
  const keywords = words.filter((w) => w.length >= 4 && !STOPWORDS_ES.has(normalize(w)));

  // Conjunto unico por post (evita contar 3 veces "cafe" en el mismo caption).
  return [...new Set([...keywords, ...hashtags])];
}

/**
 * Agrupa los posts por tema y calcula el rendimiento de cada tema.
 * @returns { baselineER, topics: [{topic, count, avgER, avgReach, lift, postIds, isHashtagOnly}] }
 */
export function extractTopics(posts, { minPosts = 2, maxTopics = 15 } = {}) {
  // Usa caption + transcripcion del video (lo que ESCRIBES y lo que DICES).
  const textOf = (p) => `${p.caption || ""} ${p.transcript || ""}`.trim();
  const usable = posts.filter(
    (p) => p.insights && typeof p.insights.reach === "number" && !p.insightsError && textOf(p)
  );
  if (usable.length === 0) return { baselineER: 0, topics: [], withTranscript: 0 };

  const baselineER = mean(usable.map((p) => computeER(p.insights, p.likeCount, p.commentsCount)).filter((x) => x != null));

  // tema -> { count, erValues[], reachValues[], postIds[] }
  const map = new Map();
  for (const p of usable) {
    const er = computeER(p.insights, p.likeCount, p.commentsCount);
    for (const topic of extractKeywords(textOf(p))) {
      if (!map.has(topic)) map.set(topic, { count: 0, er: [], reach: [], postIds: [] });
      const t = map.get(topic);
      t.count += 1;
      if (er != null) t.er.push(er);
      t.reach.push(num(p.insights.reach));
      t.postIds.push(p.id);
    }
  }

  const topics = [...map.entries()]
    .filter(([, v]) => v.count >= minPosts)
    .map(([topic, v]) => {
      const avgER = mean(v.er);
      return {
        topic,
        count: v.count,
        avgER: Number(avgER.toFixed(2)),
        avgReach: Math.round(mean(v.reach)),
        // "lift": cuanto sube/baja el ER cuando hablas de este tema vs tu promedio.
        lift: baselineER > 0 ? Math.round((avgER / baselineER - 1) * 100) : 0,
        postIds: v.postIds,
      };
    })
    // Orden principal: frecuencia; desempate por engagement.
    .sort((a, b) => b.count - a.count || b.avgER - a.avgER)
    .slice(0, maxTopics);

  return {
    baselineER: Number(baselineER.toFixed(2)),
    topics,
    withTranscript: usable.filter((p) => p.transcript && p.transcript.length > 0).length,
  };
}

// Devuelve { weekday: "lunes"..., hour: 0-23 } en la zona horaria de la audiencia.
function localParts(iso, timeZone) {
  const date = new Date(iso);
  const weekday = new Intl.DateTimeFormat("es", { timeZone, weekday: "long" }).format(date);
  const hourStr = new Intl.DateTimeFormat("es", { timeZone, hour: "2-digit", hour12: false }).format(date);
  let hour = parseInt(hourStr, 10);
  if (hour === 24) hour = 0; // algunos entornos devuelven "24"
  return { weekday, hour };
}

const DAY_ORDER = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const normDay = (d) => normalize(d);

/**
 * Analiza a que dias y franjas horarias publicas tu mejor contenido
 * (segun engagement rate promedio).
 */
export function analyzeTiming(posts, timeZone = TIMEZONE, lang = "es") {
  const rangeLabel = (r) => tx(lang, r.label, r.labelEn || r.label);
  const dayLabel = (d) => tx(lang, d, DAY_LABELS_EN[d] || d);
  const usable = posts.filter((p) => p.insights && typeof p.insights.reach === "number" && !p.insightsError && p.timestamp);

  const days = new Map(); // day -> {er[], reach[], count}
  const ranges = new Map(); // rangeId -> {er[], reach[], count}
  const cells = new Map(); // "day|rangeId" -> {er[], count}
  const rangeById = Object.fromEntries(HOUR_RANGES.map((r) => [r.id, r]));

  for (const p of usable) {
    const { weekday, hour } = localParts(p.timestamp, timeZone);
    const day = normDay(weekday);
    const er = computeER(p.insights, p.likeCount, p.commentsCount);
    const range = HOUR_RANGES.find((r) => hour >= r.from && hour < r.to) || HOUR_RANGES.at(-1);

    if (!days.has(day)) days.set(day, { er: [], reach: [], count: 0 });
    const dd = days.get(day);
    dd.count += 1;
    if (er != null) dd.er.push(er);
    dd.reach.push(num(p.insights.reach));

    if (!ranges.has(range.id)) ranges.set(range.id, { er: [], reach: [], count: 0 });
    const rr = ranges.get(range.id);
    rr.count += 1;
    if (er != null) rr.er.push(er);
    rr.reach.push(num(p.insights.reach));

    const cellKey = `${day}|${range.id}`;
    if (!cells.has(cellKey)) cells.set(cellKey, { er: [], count: 0 });
    const cc = cells.get(cellKey);
    cc.count += 1;
    if (er != null) cc.er.push(er);
  }

  const byDay = DAY_ORDER.filter((d) => days.has(d)).map((d) => {
    const v = days.get(d);
    // `day` es una llave (el cliente la usa como id); `dayLabel` es solo para mostrar.
    return { day: d, dayLabel: dayLabel(d), count: v.count, avgER: Number(mean(v.er).toFixed(2)), avgReach: Math.round(mean(v.reach)) };
  });

  const byRange = HOUR_RANGES.filter((r) => ranges.has(r.id)).map((r) => {
    const v = ranges.get(r.id);
    return {
      id: r.id,
      label: rangeLabel(r),
      hours: `${String(r.from).padStart(2, "0")}:00-${String(r.to).padStart(2, "0")}:00`,
      count: v.count,
      avgER: Number(mean(v.er).toFixed(2)),
      avgReach: Math.round(mean(v.reach)),
    };
  });

  // Mejores: ordenados por ER, dando prioridad a los que tienen >=2 posts
  // (mas confiables) sobre los que tienen solo 1.
  const rank = (arr) =>
    [...arr].sort((a, b) => {
      const ca = a.count >= 2 ? 1 : 0;
      const cb = b.count >= 2 ? 1 : 0;
      return cb - ca || b.avgER - a.avgER;
    });

  const bestDays = rank(byDay).slice(0, 3);
  const bestRanges = rank(byRange).slice(0, 3);

  // Matriz dia x franja horaria para el heatmap (49 celdas, 0 si no hay posts).
  const heatmap = DAY_ORDER.flatMap((day) =>
    HOUR_RANGES.map((r) => {
      const v = cells.get(`${day}|${r.id}`);
      return {
        day,
        rangeId: r.id,
        rangeLabel: rangeLabel(r),
        hourFrom: r.from,
        count: v?.count || 0,
        avgER: v ? Number(mean(v.er).toFixed(2)) : 0,
      };
    })
  );

  // Frase-recomendacion.
  let recommendation = tx(
    lang,
    "Aun no hay suficientes publicaciones para una recomendacion firme de horario.",
    "There aren't enough posts yet for a solid timing recommendation."
  );
  if (bestDays.length && bestRanges.length) {
    const r = bestRanges[0];
    if (lang === "en") {
      const dayNames = bestDays.slice(0, 2).map((d) => `${d.dayLabel}s`).join(" and ");
      recommendation = `Your posts perform best on ${dayNames} in the ${r.label.toLowerCase()} slot (${r.hours}). Prioritize those moments.`;
    } else {
      const dayNames = bestDays.slice(0, 2).map((d) => capitalize(d.day)).join(" y ");
      recommendation = `Tus publicaciones rinden mas los ${dayNames.toLowerCase()} en la franja de ${r.label.toLowerCase()} (${r.hours}). Prioriza esos momentos.`;
    }
  }

  return { timeZone, byDay, byRange, bestDays, bestRanges, recommendation, heatmap };
}

function capitalize(s = "") {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
