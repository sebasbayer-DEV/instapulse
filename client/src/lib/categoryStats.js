import { tx, locale } from "./i18n.js";

// Calculos derivados para la seccion Categorias: todo a partir de datos reales
// (categorizacion de IA + posts con insights), sin numeros inventados.
// "Tendencia" compara la mitad de posts mas reciente contra la mas antigua de
// cada categoria (no hay un periodo anterior real que comparar, asi que se usa
// esta aproximacion honesta en vez de inventar un delta).

export function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// Mediana en vez de promedio: el alcance suele tener outliers (un post viral)
// que con pocas muestras distorsionan mucho un promedio.
export function trendOf(postsSorted, key, { useMedian = false } = {}) {
  if (postsSorted.length < 4) return null;
  const agg = useMedian ? median : mean;
  const mid = Math.floor(postsSorted.length / 2);
  const older = postsSorted.slice(0, mid);
  const newer = postsSorted.slice(mid);
  const a = agg(older.map(key));
  const b = agg(newer.map(key));
  if (a <= 0) return null;
  return Math.round(((b - a) / a) * 100);
}

export function byDate(posts) {
  return [...posts]
    .filter((p) => p.timestamp)
    .sort((x, y) => new Date(x.timestamp) - new Date(y.timestamp));
}

export function computeCategoryStats(cat, postsById) {
  const posts = (cat.postIds || []).map((id) => postsById[id]).filter(Boolean);
  const withReach = posts.filter((p) => p.insights && typeof p.insights.reach === "number");
  const avgReach = mean(withReach.map((p) => p.insights.reach));
  const totalInteractions = posts.reduce((s, p) => s + (p.insights?.total_interactions || 0), 0);
  const avgInteractions = posts.length ? totalInteractions / posts.length : 0;
  const sorted = byDate(posts);
  const trendPct = trendOf(sorted, (p) => p.engagementRate || 0);
  const bestPosts = [...posts].sort((a, b) => (b.engagementRate ?? -1) - (a.engagementRate ?? -1));

  return { posts, avgReach, totalInteractions, avgInteractions, trendPct, bestPosts };
}

export function computeAllCategoryStats(categorias, postsById) {
  return categorias.map((c) => ({ ...c, stats: computeCategoryStats(c, postsById) }));
}

// Agregados globales para la fila de stat cards.
export function computeGlobalStats(categorias, postsById) {
  const allPosts = [];
  const seen = new Set();
  for (const c of categorias) {
    for (const id of c.postIds || []) {
      if (seen.has(id)) continue;
      seen.add(id);
      const p = postsById[id];
      if (p) allPosts.push(p);
    }
  }
  const withReach = allPosts.filter((p) => p.insights && typeof p.insights.reach === "number");
  const avgReach = mean(withReach.map((p) => p.insights.reach));
  const sorted = byDate(allPosts);
  const erTrendPp = (() => {
    if (sorted.length < 4) return null;
    const mid = Math.floor(sorted.length / 2);
    const older = mean(sorted.slice(0, mid).map((p) => p.engagementRate || 0));
    const newer = mean(sorted.slice(mid).map((p) => p.engagementRate || 0));
    return Number((newer - older).toFixed(2));
  })();
  const reachTrendPct = trendOf(byDate(withReach), (p) => p.insights.reach, { useMedian: true });

  return { totalPosts: allPosts.length, avgReach, erTrendPp, reachTrendPct };
}

export function fmtCompactNumber(n) {
  if (typeof n !== "number" || Number.isNaN(n)) return "-";
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K`;
  return `${Math.round(n)}`;
}

export function fmtNumber(n) {
  return typeof n === "number" ? Math.round(n).toLocaleString(locale()) : "-";
}

const FORMAT_LABELS = () => ({
  REELS: "Reels",
  FEED: tx("Fotos", "Photos"),
  CAROUSEL_ALBUM: tx("Carrusel", "Carousel"),
  STORY: tx("Historias", "Stories"),
  OTRO: tx("Otro", "Other"),
});

export function formatLabel(key) {
  return FORMAT_LABELS()[key] || key;
}

// Cruce items (categorias u hooks) x formato: ER promedio de cada combinacion.
export function computeFormatMatrix(items, postsById) {
  const formatsSet = new Set();
  const rows = items.map((item) => {
    const posts = (item.postIds || []).map((id) => postsById[id]).filter(Boolean);
    const byFormat = {};
    for (const p of posts) {
      const fmt = p.mediaProductType || "OTRO";
      formatsSet.add(fmt);
      if (p.engagementRate != null) (byFormat[fmt] ||= []).push(p.engagementRate);
    }
    const cells = {};
    for (const [fmt, ers] of Object.entries(byFormat)) {
      cells[fmt] = Number((mean(ers)).toFixed(2));
    }
    return { id: item.id, nombre: item.nombre, cells, total: item.avgER };
  });
  return { formats: [...formatsSet], rows };
}
