// ============================================================
//  Fase 10: Benchmarking de competencia (Feature 1).
//  Usa `business_discovery` de la Graph API, que expone datos
//  PUBLICOS de cualquier cuenta business/creator: followers,
//  media_count y sus ultimas publicaciones (likes, comments,
//  timestamp, formato). No hay alcance publico, asi que se usa un
//  ER "proxy" comparable: (likes+comentarios)/seguidores.
//  La lista de cuentas seguidas se guarda en disco (editable desde UI).
// ============================================================

import fs from "fs";
import { graphGet } from "./graph.js";
import { TIMEZONE } from "../../config/locale.js";
import { accountCacheFile } from "./accountStore.js";

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const FMT_LABEL = { REELS: "Reels", FEED: "Posts", CAROUSEL_ALBUM: "Carruseles", IGTV: "IGTV", STORY: "Stories" };
const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export function getCompetitorConfig(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "competitors.json"), "utf8"));
  } catch {
    return { usernames: [], results: null, own: null, generatedAt: null };
  }
}

function saveCompetitorConfig(igUserId, cfg) {
  fs.writeFileSync(accountCacheFile(igUserId, "competitors.json"), JSON.stringify(cfg, null, 2));
  return cfg;
}

// Estadisticas comparables a partir de followers + ultimas publicaciones.
function computeMetrics({ username, followers, mediaCount, media }) {
  const posts = (media || []).filter((m) => m.timestamp);
  const likes = posts.map((p) => p.like_count || 0);
  const comments = posts.map((p) => p.comments_count || 0);
  const avgLikes = Math.round(mean(likes));
  const avgComments = Math.round(mean(comments));
  const erProxy = followers > 0 ? Number((((avgLikes + avgComments) / followers) * 100).toFixed(2)) : 0;

  // Frecuencia de publicacion (posts/semana) segun el rango de fechas.
  let postsPerWeek = 0;
  if (posts.length >= 2) {
    const ts = posts.map((p) => new Date(p.timestamp).getTime()).sort((a, b) => a - b);
    const spanDays = (ts[ts.length - 1] - ts[0]) / 86400000 || 1;
    postsPerWeek = Number((posts.length / Math.max(spanDays / 7, 0.5)).toFixed(1));
  }

  // Mezcla de formatos.
  const fmtCount = {};
  for (const p of posts) {
    const f = FMT_LABEL[p.media_product_type] || p.media_product_type || "Otro";
    fmtCount[f] = (fmtCount[f] || 0) + 1;
  }
  const formatMix = Object.entries(fmtCount)
    .map(([formato, count]) => ({ formato, pct: Math.round((count / posts.length) * 100) }))
    .sort((a, b) => b.pct - a.pct);

  // Dia/hora tipica de publicacion (moda), en zona local de la audiencia.
  const dayCount = {};
  const hourBuckets = {};
  for (const p of posts) {
    const d = new Date(p.timestamp);
    const day = new Intl.DateTimeFormat("es", { timeZone: TIMEZONE, weekday: "long" }).format(d);
    dayCount[day] = (dayCount[day] || 0) + 1;
    let h = parseInt(new Intl.DateTimeFormat("es", { timeZone: TIMEZONE, hour: "2-digit", hour12: false }).format(d), 10);
    if (h === 24) h = 0;
    hourBuckets[h] = (hourBuckets[h] || 0) + 1;
  }
  const topDay = Object.entries(dayCount).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const topHour = Object.entries(hourBuckets).sort((a, b) => b[1] - a[1])[0]?.[0];

  // Top posts por engagement (likes+comentarios). caption/permalink/thumbnail
  // solo vienen si el "media" de entrada los trae (business_discovery si;
  // el mapeo de ownCompetitorStats no, y quedan en null sin romper nada).
  const topPosts = [...posts]
    .sort((a, b) => (b.like_count || 0) + (b.comments_count || 0) - ((a.like_count || 0) + (a.comments_count || 0)))
    .slice(0, 3)
    .map((p) => ({
      permalink: p.permalink || null,
      thumbnailUrl: p.thumbnail_url || p.media_url || null,
      caption: p.caption ? (p.caption.length > 140 ? `${p.caption.slice(0, 140)}…` : p.caption) : null,
      likeCount: p.like_count || 0,
      commentCount: p.comments_count || 0,
      formato: FMT_LABEL[p.media_product_type] || p.media_product_type || null,
    }));

  // Hashtags mas usados en los captions.
  const hashtagCount = {};
  for (const p of posts) {
    const tags = (p.caption || "").match(/#[\wÀ-ÿ]+/g) || [];
    for (const t of new Set(tags.map((x) => x.toLowerCase()))) hashtagCount[t] = (hashtagCount[t] || 0) + 1;
  }
  const topHashtags = Object.entries(hashtagCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag, count]) => ({ tag, count }));

  // Longitud promedio del caption (en palabras).
  const captionWordCounts = posts.filter((p) => p.caption).map((p) => p.caption.trim().split(/\s+/).length);
  const avgCaptionWords = captionWordCounts.length ? Math.round(mean(captionWordCounts)) : null;

  return {
    username,
    followers,
    mediaCount,
    postsAnalizados: posts.length,
    avgLikes,
    avgComments,
    erProxy,
    postsPerWeek,
    formatMix,
    formatoTop: formatMix[0]?.formato || null,
    diaTop: topDay,
    horaTop: topHour != null ? `${String(topHour).padStart(2, "0")}:00` : null,
    topPosts,
    topHashtags,
    avgCaptionWords,
  };
}

export async function fetchCompetitor({ version, igUserId, token, username }) {
  const fields = `business_discovery.username(${username}){name,biography,website,profile_picture_url,followers_count,media_count,media.limit(25){like_count,comments_count,timestamp,media_product_type,caption,permalink,media_url,thumbnail_url}}`;
  const data = await graphGet({ version, path: `${igUserId}`, params: { fields }, token });
  const bd = data.business_discovery;
  if (!bd) throw new Error(`No se encontró la cuenta @${username} (debe ser pública, business o creator).`);
  const metrics = computeMetrics({
    username,
    followers: bd.followers_count || 0,
    mediaCount: bd.media_count || 0,
    media: bd.media?.data || [],
  });
  return {
    ...metrics,
    name: bd.name || null,
    biography: bd.biography || null,
    website: bd.website || null,
    profilePictureUrl: bd.profile_picture_url || null,
  };
}

/**
 * Corre el benchmarking para una lista de usernames y lo compara con
 * la cuenta propia. Guarda el resultado en disco.
 * @param ownStats metricas ya calculadas de la cuenta propia (mismo shape).
 */
export async function runCompetitors({ version, igUserId, token, usernames, ownStats }) {
  const clean = [...new Set((usernames || []).map((u) => u.replace(/^@/, "").trim().toLowerCase()).filter(Boolean))].slice(0, 8);
  const results = [];
  const errors = [];
  for (const username of clean) {
    try {
      results.push(await fetchCompetitor({ version, igUserId, token, username }));
    } catch (err) {
      errors.push({ username, message: err.details?.message || err.message });
    }
  }

  // Promedios del nicho (solo competidores).
  const nicho = results.length
    ? {
        erProxy: Number(mean(results.map((r) => r.erProxy)).toFixed(2)),
        postsPerWeek: Number(mean(results.map((r) => r.postsPerWeek)).toFixed(1)),
        followers: Math.round(mean(results.map((r) => r.followers))),
      }
    : null;

  // Lecturas automaticas comparando la cuenta propia vs el nicho.
  const insights = [];
  if (ownStats && nicho) {
    const diffER = ownStats.erProxy - nicho.erProxy;
    insights.push(
      diffER >= 0
        ? `Tu engagement (${ownStats.erProxy}%) está por ENCIMA del promedio del nicho (${nicho.erProxy}%). Buen síntoma: tu comunidad interactúa más que la media.`
        : `Tu engagement (${ownStats.erProxy}%) está por DEBAJO del promedio del nicho (${nicho.erProxy}%). Los que rinden más suelen tener mejores ganchos o formatos.`
    );
    const mejor = [...results].sort((a, b) => b.erProxy - a.erProxy)[0];
    if (mejor && mejor.erProxy > ownStats.erProxy) {
      insights.push(`El que más engancha es @${mejor.username} (${mejor.erProxy}%). Publica sobre todo ${mejor.formatoTop || "—"}, ~${mejor.postsPerWeek}/semana${mejor.diaTop ? `, típicamente los ${mejor.diaTop.toLowerCase()}` : ""}.`);
    }
    const diffFreq = ownStats.postsPerWeek - nicho.postsPerWeek;
    if (Math.abs(diffFreq) >= 1) {
      insights.push(
        diffFreq < 0
          ? `Publicas menos que el nicho (${ownStats.postsPerWeek} vs ${nicho.postsPerWeek}/semana). Subir la frecuencia con calidad puede cerrar la brecha.`
          : `Publicas más que el nicho (${ownStats.postsPerWeek} vs ${nicho.postsPerWeek}/semana). Si tu ER es bajo, prioriza calidad sobre cantidad.`
      );
    }
  }

  const cfg = {
    usernames: clean,
    results,
    own: ownStats || null,
    nicho,
    insights,
    errors,
    generatedAt: new Date().toISOString(),
  };
  return saveCompetitorConfig(igUserId, cfg);
}

// Calcula las metricas "proxy" de la cuenta propia con el mismo criterio
// que los competidores (para comparar peras con peras).
export function ownCompetitorStats({ username, followers, mediaCount, media }) {
  const mapped = (media || []).map((m) => ({
    like_count: m.likeCount,
    comments_count: m.commentsCount,
    timestamp: m.timestamp,
    media_product_type: m.mediaProductType,
  }));
  return computeMetrics({ username, followers, mediaCount, media: mapped });
}

export { DAY_NAMES };
