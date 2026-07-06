// ============================================================
//  Fase 11: "Fórmula ganadora" + A/B tests automatizados.
//   - winningFormula: toma tus posts del TOP por engagement y extrae
//     el patrón comun (formato, largo de caption, emojis, CTA, hashtags,
//     dia/hora) para armar un "template replicable".
//   - abTests: compara pares de decisiones (caption corto vs largo, con
//     CTA vs sin, pocos vs muchos hashtags, mejor vs peor dia) y dice
//     cual gana, cuanto, y que hacer.
//  100% deterministico (sin API).
// ============================================================

import { TIMEZONE } from "../config/locale.js";

const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const median = (a) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function computeER(insights = {}, likeCount, commentsCount) {
  const reach = num(insights.reach);
  if (reach <= 0) return null;
  const likes = insights.likes != null ? num(insights.likes) : num(likeCount);
  const comments = insights.comments != null ? num(insights.comments) : num(commentsCount);
  const hasComp = insights.likes != null || insights.saved != null || insights.shares != null;
  const sum = hasComp ? likes + comments + num(insights.saved) + num(insights.shares) : num(insights.total_interactions);
  return (sum / reach) * 100;
}

const CTA_RE = /\b(guarda|guárdalo|comparte|compártelo|comenta|escribe|dime|etiqueta|sígueme|sigue|link en bio|desliza|mira|no te pierdas|activa)\b/i;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/u;
const countEmojis = (s = "") => (s.match(new RegExp(EMOJI_RE, "gu")) || []).length;
const extractHashtags = (c = "") => (c.match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.toLowerCase());
const FMT_LABEL = { REELS: "Reel", FEED: "Post/Carrusel", CAROUSEL_ALBUM: "Carrusel" };

function localDayHour(iso) {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("es", { timeZone: TIMEZONE, weekday: "long" }).format(d);
  let hour = parseInt(new Intl.DateTimeFormat("es", { timeZone: TIMEZONE, hour: "2-digit", hour12: false }).format(d), 10);
  if (hour === 24) hour = 0;
  return { day, hour };
}
const cap = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

// Enriquecen cada post usable con las features que necesitamos.
function features(posts) {
  return posts
    .filter((p) => p.insights && typeof p.insights.reach === "number" && !p.insightsError)
    .map((p) => {
      const er = computeER(p.insights, p.likeCount, p.commentsCount);
      const caption = p.caption || "";
      const { day, hour } = p.timestamp ? localDayHour(p.timestamp) : { day: null, hour: null };
      return {
        id: p.id,
        er,
        reach: num(p.insights.reach),
        fmt: FMT_LABEL[p.mediaProductType] || p.mediaProductType || "Otro",
        chars: caption.length,
        emojis: countEmojis(caption),
        emojiAlInicio: EMOJI_RE.test(caption.slice(0, 15)),
        hasCTA: CTA_RE.test(caption),
        hashtags: extractHashtags(caption).length,
        day,
        hour,
      };
    })
    .filter((p) => p.er != null);
}

// Moda de un array de strings.
function mode(arr) {
  const c = {};
  for (const x of arr) if (x != null) c[x] = (c[x] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function lengthBucket(chars) {
  if (chars < 80) return "corto (<80 caracteres)";
  if (chars < 200) return "medio (80-200 caracteres)";
  return "largo (200+ caracteres)";
}

export function winningFormula(posts) {
  const feats = features(posts);
  if (feats.length < 5) return { ok: false, reason: "Se necesitan al menos 5 publicaciones con datos para hallar el patrón." };

  const baselineER = mean(feats.map((f) => f.er));
  // Top ~25% (minimo 3) por engagement.
  const sorted = [...feats].sort((a, b) => b.er - a.er);
  const topN = Math.max(3, Math.round(feats.length * 0.25));
  const top = sorted.slice(0, topN);

  const topER = mean(top.map((f) => f.er));
  const fmt = mode(top.map((f) => f.fmt));
  const medianChars = median(top.map((f) => f.chars));
  const avgEmojis = Math.round(mean(top.map((f) => f.emojis)));
  const pctCTA = Math.round((top.filter((f) => f.hasCTA).length / top.length) * 100);
  const medHashtags = Math.round(median(top.map((f) => f.hashtags)));
  const bestDay = mode(top.map((f) => f.day));
  const bestHour = mode(top.map((f) => f.hour).filter((h) => h != null));

  const template = [
    `Formato: ${fmt}.`,
    `Caption ${lengthBucket(medianChars)}.`,
    `${avgEmojis} emoji${avgEmojis === 1 ? "" : "s"} aprox.`,
    pctCTA >= 50 ? "Incluye un llamado a la acción (CTA)." : "Sin CTA forzado.",
    `~${medHashtags} hashtags.`,
    bestDay ? `Publica en ${cap(bestDay)}${bestHour != null ? ` alrededor de las ${String(bestHour).padStart(2, "0")}:00` : ""}.` : "",
  ].filter(Boolean);

  const lift = baselineER > 0 ? Math.round((topER / baselineER - 1) * 100) : 0;

  return {
    ok: true,
    baselineER: Number(baselineER.toFixed(2)),
    topER: Number(topER.toFixed(2)),
    lift,
    topCount: top.length,
    receta: {
      formato: fmt,
      largoCaption: lengthBucket(medianChars),
      emojis: avgEmojis,
      cta: pctCTA >= 50,
      hashtags: medHashtags,
      dia: bestDay ? cap(bestDay) : null,
      hora: bestHour != null ? `${String(bestHour).padStart(2, "0")}:00` : null,
    },
    template,
    resumen: `Tus mejores publicaciones rinden ${lift > 0 ? `${lift}% por encima` : "en línea"} de tu promedio. Replica esta receta.`,
  };
}

// --- A/B tests deterministicos ---
function compare({ test, labelA, labelB, groupA, groupB, buildRec }) {
  if (groupA.length < 2 || groupB.length < 2) return null;
  const erA = mean(groupA.map((f) => f.er));
  const erB = mean(groupB.map((f) => f.er));
  const winnerIsA = erA >= erB;
  const hi = winnerIsA ? erA : erB;
  const lo = winnerIsA ? erB : erA;
  const lift = lo > 0 ? Math.round((hi / lo - 1) * 100) : 0;
  return {
    test,
    optionA: { label: labelA, avgER: Number(erA.toFixed(2)), count: groupA.length },
    optionB: { label: labelB, avgER: Number(erB.toFixed(2)), count: groupB.length },
    ganador: winnerIsA ? "A" : "B",
    lift,
    recomendacion: buildRec(winnerIsA ? labelA : labelB, lift),
  };
}

export function abTests(posts) {
  const feats = features(posts);
  if (feats.length < 6) return { ok: false, tests: [], reason: "Aún no hay suficientes publicaciones para experimentos fiables." };

  const tests = [];

  const t1 = compare({
    test: "Longitud del caption",
    labelA: "Captions cortos",
    labelB: "Captions largos",
    groupA: feats.filter((f) => f.chars < 120),
    groupB: feats.filter((f) => f.chars >= 200),
    buildRec: (win, lift) => `${win} rinden ${lift}% más. Escribe más así.`,
  });
  if (t1) tests.push(t1);

  const t2 = compare({
    test: "Llamado a la acción (CTA)",
    labelA: "Con CTA",
    labelB: "Sin CTA",
    groupA: feats.filter((f) => f.hasCTA),
    groupB: feats.filter((f) => !f.hasCTA),
    buildRec: (win, lift) => `${win} generan ${lift}% más engagement.`,
  });
  if (t2) tests.push(t2);

  const t3 = compare({
    test: "Cantidad de hashtags",
    labelA: "Pocos hashtags (≤3)",
    labelB: "Muchos hashtags (≥8)",
    groupA: feats.filter((f) => f.hashtags <= 3 && f.hashtags >= 0),
    groupB: feats.filter((f) => f.hashtags >= 8),
    buildRec: (win, lift) => `${win} rinden ${lift}% más. Ajusta tu cantidad de hashtags.`,
  });
  if (t3) tests.push(t3);

  const t4 = compare({
    test: "Emoji al inicio del caption",
    labelA: "Con emoji al inicio",
    labelB: "Sin emoji al inicio",
    groupA: feats.filter((f) => f.emojiAlInicio),
    groupB: feats.filter((f) => !f.emojiAlInicio),
    buildRec: (win, lift) => `${win} rinden ${lift}% más. Prueba ese arranque.`,
  });
  if (t4) tests.push(t4);

  return { ok: tests.length > 0, tests };
}
