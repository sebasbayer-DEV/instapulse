// ============================================================
//  Analisis profundo de contenido (Fase 5), 100% deterministico:
//   - Comparacion por formato (Reels vs Carruseles vs Fotos).
//   - Analisis de captions (largo, emojis, CTA) y su correlacion con ER.
//   - Analisis de hashtags (top 10, cuales rinden y cuales no).
// ============================================================

import { tx } from "../src/lib/lang.js";

const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
const round = (x, d = 1) => Number(x.toFixed(d));

function computeER(insights = {}, likeCount, commentsCount) {
  const reach = num(insights.reach);
  if (reach <= 0) return null;
  const likes = insights.likes != null ? num(insights.likes) : num(likeCount);
  const comments = insights.comments != null ? num(insights.comments) : num(commentsCount);
  const hasComp = insights.likes != null || insights.saved != null || insights.shares != null;
  const sum = hasComp ? likes + comments + num(insights.saved) + num(insights.shares) : num(insights.total_interactions);
  return (sum / reach) * 100;
}

// Etiqueta de formato legible a partir de los campos de la Graph API.
function formatLabel(p, lang = "es") {
  if (p.mediaProductType === "REELS") return "Reels";
  if (p.mediaProductType === "STORY") return tx(lang, "Historias", "Stories");
  // FEED:
  if (p.mediaType === "CAROUSEL_ALBUM") return tx(lang, "Carruseles", "Carousels");
  if (p.mediaType === "VIDEO") return tx(lang, "Videos (feed)", "Videos (feed)");
  return tx(lang, "Fotos", "Photos");
}

// --- Posts analizables ---
function usablePosts(media) {
  return media.filter((m) => m.insights && typeof m.insights.reach === "number" && !m.insightsError);
}

// ---------- 1) Comparacion por formato ----------
export function analyzeFormats(media, lang = "es") {
  const posts = usablePosts(media);
  const groups = new Map();
  for (const p of posts) {
    const fmt = formatLabel(p, lang);
    if (!groups.has(fmt)) groups.set(fmt, { reach: [], er: [], saved: [], shares: [] });
    const g = groups.get(fmt);
    g.reach.push(num(p.insights.reach));
    const er = computeER(p.insights, p.likeCount, p.commentsCount);
    if (er != null) g.er.push(er);
    g.saved.push(num(p.insights.saved));
    g.shares.push(num(p.insights.shares));
  }

  const total = posts.length || 1;
  const formatos = [...groups.entries()]
    .map(([formato, g]) => ({
      formato,
      count: g.reach.length,
      share: Math.round((g.reach.length / total) * 100),
      avgReach: Math.round(mean(g.reach)),
      avgER: round(mean(g.er), 2),
      avgSaves: round(mean(g.saved)),
      avgShares: round(mean(g.shares)),
    }))
    .sort((a, b) => b.avgER - a.avgER);

  let recomendacion = "";
  if (formatos.length >= 2) {
    const best = formatos[0];
    const worst = formatos[formatos.length - 1];
    recomendacion = tx(
      lang,
      `Tu mejor ROI es ${best.formato} (ER ${best.avgER}%, alcance ${best.avgReach}). ` +
        `Prioriza ${best.formato} sobre ${worst.formato} (ER ${worst.avgER}%).`,
      `Your best ROI is ${best.formato} (ER ${best.avgER}%, reach ${best.avgReach}). ` +
        `Prioritize ${best.formato} over ${worst.formato} (ER ${worst.avgER}%).`
    );
  } else if (formatos.length === 1) {
    recomendacion = tx(
      lang,
      `Solo publicas ${formatos[0].formato}; prueba otros formatos para comparar.`,
      `You only post ${formatos[0].formato}; try other formats to compare.`
    );
  }

  return { formatos, recomendacion };
}

// ---------- 2) Analisis de captions ----------
const CTA_PATTERNS = [
  /coment\w*/i,
  /comparte|comparti|comp[aá]rtelo/i,
  /guarda\w*|gu[aá]rdalo/i,
  /s[ií]gue\w*|seguime|seguirme/i,
  /etiqueta|menciona/i,
  /link en (la )?bio|enlace en (la )?bio|dispon\w* en/i,
  /escr[ií]be\w*|manda\w* (un )?(mensaje|dm)|dm\b/i,
  /dale like|dej[aá] tu like|reacciona/i,
  /suscr[ií]b\w*|activa (las )?notificaciones/i,
];

function countEmojis(text = "") {
  const m = text.match(/\p{Extended_Pictographic}/gu);
  return m ? m.length : 0;
}
function hasCTA(text = "") {
  return CTA_PATTERNS.some((re) => re.test(text));
}
function wordCount(text = "") {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

export function analyzeCaptions(media, lang = "es") {
  const posts = usablePosts(media).filter((p) => p.caption);
  if (posts.length < 3) return { insuficiente: true };

  const rows = posts.map((p) => ({
    er: computeER(p.insights, p.likeCount, p.commentsCount),
    chars: p.caption.length,
    words: wordCount(p.caption),
    emojis: countEmojis(p.caption),
    cta: hasCTA(p.caption),
  }));

  const withER = rows.filter((r) => r.er != null);
  const avg = (pred) => round(mean(withER.filter(pred).map((r) => r.er)), 2);
  const cnt = (pred) => withER.filter(pred).length;

  // CTA si vs no.
  const cta = { con: { count: cnt((r) => r.cta), avgER: avg((r) => r.cta) }, sin: { count: cnt((r) => !r.cta), avgER: avg((r) => !r.cta) } };

  // Longitud (por caracteres): corto <100, medio 100-300, largo >300.
  const length = {
    corto: { count: cnt((r) => r.chars < 100), avgER: avg((r) => r.chars < 100) },
    medio: { count: cnt((r) => r.chars >= 100 && r.chars <= 300), avgER: avg((r) => r.chars >= 100 && r.chars <= 300) },
    largo: { count: cnt((r) => r.chars > 300), avgER: avg((r) => r.chars > 300) },
  };

  // Emojis: con vs sin.
  const emoji = { con: { count: cnt((r) => r.emojis > 0), avgER: avg((r) => r.emojis > 0) }, sin: { count: cnt((r) => r.emojis === 0), avgER: avg((r) => r.emojis === 0) } };

  // Insights en texto (solo cuando hay muestra suficiente en ambos lados).
  const insights = [];
  if (cta.con.count >= 2 && cta.sin.count >= 2) {
    const diff = Math.round(((cta.con.avgER - cta.sin.avgER) / (cta.sin.avgER || 1)) * 100);
    insights.push(
      diff > 0
        ? tx(lang, `Tus captions con llamado a la accion (CTA) generan ${diff}% mas engagement.`, `Your captions with a call to action (CTA) get ${diff}% more engagement.`)
        : tx(lang, `Tus captions con CTA no estan rindiendo mas; prueba CTAs mas claros y unicos.`, `Your captions with a CTA aren't performing better; try clearer, single CTAs.`)
    );
  }
  if (emoji.con.count >= 2 && emoji.sin.count >= 2) {
    const diff = Math.round(((emoji.con.avgER - emoji.sin.avgER) / (emoji.sin.avgER || 1)) * 100);
    if (Math.abs(diff) >= 5)
      insights.push(
        tx(
          lang,
          `Los captions con emojis rinden ${diff > 0 ? diff + "% mas" : Math.abs(diff) + "% menos"}.`,
          `Captions with emojis perform ${diff > 0 ? diff + "% better" : Math.abs(diff) + "% worse"}.`
        )
      );
  }
  // Mejor rango de longitud.
  const bestLen = Object.entries(length)
    .filter(([, v]) => v.count >= 2)
    .sort((a, b) => b[1].avgER - a[1].avgER)[0];
  const LEN_EN = { corto: "short", medio: "medium", largo: "long" };
  if (bestLen)
    insights.push(
      tx(
        lang,
        `Tus captions ${bestLen[0]}s son los que mejor enganchan (ER ${bestLen[1].avgER}%).`,
        `Your ${LEN_EN[bestLen[0]]} captions are the most engaging (ER ${bestLen[1].avgER}%).`
      )
    );

  return {
    promedios: {
      chars: Math.round(mean(rows.map((r) => r.chars))),
      words: Math.round(mean(rows.map((r) => r.words))),
      emojis: round(mean(rows.map((r) => r.emojis))),
      pctConCTA: Math.round((rows.filter((r) => r.cta).length / rows.length) * 100),
    },
    cta,
    length,
    emoji,
    insights,
  };
}

// ---------- 3) Analisis de hashtags ----------
function extractHashtags(caption = "") {
  return (caption.match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.toLowerCase());
}

export function analyzeHashtags(media, lang = "es") {
  const posts = usablePosts(media);
  const map = new Map();
  for (const p of posts) {
    const er = computeER(p.insights, p.likeCount, p.commentsCount);
    for (const tag of new Set(extractHashtags(p.caption || ""))) {
      if (!map.has(tag)) map.set(tag, { count: 0, reach: [], er: [] });
      const t = map.get(tag);
      t.count += 1;
      t.reach.push(num(p.insights.reach));
      if (er != null) t.er.push(er);
    }
  }

  const all = [...map.entries()].map(([tag, v]) => ({
    tag,
    count: v.count,
    avgReach: Math.round(mean(v.reach)),
    avgER: round(mean(v.er), 2),
  }));

  if (all.length === 0) return { insuficiente: true };

  const top = [...all].sort((a, b) => b.count - a.count).slice(0, 10);

  // Cuales rinden y cuales no (entre los que usa varias veces).
  const repetidos = all.filter((t) => t.count >= 3).sort((a, b) => b.avgER - a.avgER);
  const mejores = repetidos.slice(0, 3);
  const peores = repetidos.slice(-3).reverse();

  let recomendacion = "";
  if (peores.length) {
    recomendacion = tx(
      lang,
      `Rota o reemplaza ${peores.map((t) => t.tag).join(", ")}: los usas seguido pero rinden por debajo del resto.`,
      `Rotate or replace ${peores.map((t) => t.tag).join(", ")}: you use them often but they underperform the rest.`
    );
  }

  return { top, mejores, peores, recomendacion };
}
