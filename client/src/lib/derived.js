// Cálculos derivados del reporte para el home, el diagnóstico y el plan.
// Todo sale de datos que ya trae /api/report; nada llama a la API.
import { tx, locale } from "./i18n.js";

const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
const DAY = 86400000;

export const fmtInt = (n) => Math.round(num(n)).toLocaleString(locale());
export const fmtK = (n) => {
  const v = num(n);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, "")}K`;
  return String(Math.round(v));
};
export const fmtPct = (n, d = 2) => {
  const s = num(n).toFixed(d);
  return `${locale() === "es" ? s.replace(".", ",") : s}%`;
};

export const usable = (posts = []) => posts.filter((p) => p.insights && typeof p.insights.reach === "number" && !p.insightsError);
export const chrono = (posts = []) => [...usable(posts)].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

export const views = (p) => num(p.insights?.views ?? p.insights?.plays ?? p.insights?.impressions);
export const likes = (p) => (p.insights?.likes != null ? num(p.insights.likes) : num(p.likeCount));
export const comments = (p) => (p.insights?.comments != null ? num(p.insights.comments) : num(p.commentsCount));

// Primera línea del caption como título corto de un post.
export function postTitle(p, max = 42) {
  const t = (p.caption || p.transcript || "").split("\n")[0].replace(/#\S+/g, "").replace(/\s+/g, " ").trim();
  if (!t) return p.mediaProductType === "REELS" ? "Reel" : tx("Publicación", "Post");
  return t.length > max ? `${t.slice(0, max - 1).trim()}…` : t;
}

export function thumbOf(p) {
  if (!p) return null;
  return p.thumbnailUrl || (p.mediaType !== "VIDEO" && p.mediaUrl) || null;
}

// Impulso semanal: alcance de los últimos 7 días vs. los 7 anteriores, y el
// tema que más está empujando (mayor lift en la categorización).
export function weeklyMomentum(posts, categorization, meanReach) {
  const now = Date.now();
  const all = chrono(posts);
  const last7 = all.filter((p) => now - new Date(p.timestamp).getTime() <= 7 * DAY);
  const prev7 = all.filter((p) => {
    const age = now - new Date(p.timestamp).getTime();
    return age > 7 * DAY && age <= 14 * DAY;
  });
  const a = mean(last7.map((p) => p.insights.reach));
  const b = mean(prev7.map((p) => p.insights.reach));
  // Sin publicaciones recientes se compara el último bloque de posts contra el anterior.
  const fallback = last7.length === 0 || prev7.length === 0;
  const lastN = all.slice(-5);
  const prevN = all.slice(-10, -5);
  const cur = fallback ? mean(lastN.map((p) => p.insights.reach)) : a;
  const base = fallback ? mean(prevN.map((p) => p.insights.reach)) : b;
  const pct = base > 0 ? Math.round((cur / base - 1) * 100) : 0;

  const spark = all.slice(-12).map((p) => p.insights.reach);
  const top = [...(categorization?.categorias || [])].sort((x, y) => y.lift - x.lift)[0] || null;
  const gained = pct >= 0;
  return { pct, gained, spark, topCategory: top, fallback, meanReach };
}

// Métrica de evidencia para un hallazgo: ER promedio de sus posts y cuánto
// se alejan del alcance mediano de la cuenta.
export function findingMetric(finding, postsById, stats) {
  const ps = (finding?.postIds || []).map((id) => postsById[id]).filter((p) => p && p.insights);
  if (!ps.length) return null;
  const er = mean(ps.map((p) => num(p.engagementRate)));
  const reach = mean(ps.map((p) => num(p.insights.reach)));
  const ratio = stats?.medianReach > 0 ? reach / stats.medianReach : 1;
  const saves = ps.reduce((s, p) => s + num(p.insights.saved), 0);
  const shares = ps.reduce((s, p) => s + num(p.insights.shares), 0);
  const up = stats?.avgEngagementRate ? er >= stats.avgEngagementRate : ratio >= 1;
  return { er, ratio, saves, shares, up, first: ps[0] };
}

// Top publicaciones recientes (última semana; si no hay, las últimas).
export function topRecentPosts(posts, meanReach, n = 3) {
  const now = Date.now();
  const all = usable(posts);
  let pool = all.filter((p) => now - new Date(p.timestamp).getTime() <= 7 * DAY);
  let label = tx("de la semana", "of the week");
  if (pool.length < n) {
    pool = all.filter((p) => now - new Date(p.timestamp).getTime() <= 30 * DAY);
    label = tx("del mes", "of the month");
  }
  if (pool.length < n) {
    pool = all;
    label = tx("recientes", "recent");
  }
  const top = [...pool].sort((a, b) => b.insights.reach - a.insights.reach).slice(0, n);
  return { label, posts: top.map((p) => ({ ...p, vsMean: meanReach > 0 ? Math.round((p.insights.reach / meanReach - 1) * 100) : 0 })) };
}

// Señal de acción para un tema/hook según su lift frente al promedio.
export function signalFor(lift) {
  if (lift >= 30) return { label: tx("Escalar", "Scale up"), chip: "bg-sana/15 text-sana" };
  if (lift >= 0) return { label: tx("Repetir", "Repeat"), chip: "bg-sana/15 text-sana" };
  if (lift >= -30) return { label: tx("Reformular", "Rework"), chip: "bg-ambar/20 text-ambar-dark" };
  return { label: tx("Reducir", "Cut back"), chip: "bg-quemada/15 text-quemada" };
}

export function levelFor(value, all) {
  const vals = all.filter((v) => v > 0);
  if (!vals.length) return { label: "—", chip: "bg-slate-100 text-slate-500" };
  const sorted = [...vals].sort((a, b) => a - b);
  const p33 = sorted[Math.floor(sorted.length / 3)];
  const p66 = sorted[Math.floor((sorted.length * 2) / 3)];
  if (value >= p66) return { label: tx("Alto", "High"), chip: "bg-sana/15 text-sana" };
  if (value >= p33) return { label: tx("Medio", "Medium"), chip: "bg-ambar/20 text-ambar-dark" };
  return { label: tx("Bajo", "Low"), chip: "bg-quemada/15 text-quemada" };
}

// Reparto del esfuerzo del plan por tema (temaId de cada recomendación).
// Si el análisis no trae temaId, reparte por prioridad.
export function effortDistribution(categorization) {
  const recs = categorization?.diagnostico?.recomendaciones || [];
  if (!recs.length) return [];
  const byTema = recs.some((r) => r.temaId);
  const names = Object.fromEntries((categorization?.categorias || []).map((c) => [c.id, c.nombre]));
  const counts = new Map();
  for (const r of recs) {
    const k = byTema ? (r.temaId && names[r.temaId] ? names[r.temaId] : tx("General", "General")) : PRIORITY_LABEL[r.prioridad]?.() || tx("Otras", "Other");
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const palette = ["#E8A33D", "#2563EB", "#7C3AED", "#94A3B8", "#10B981", "#EF4444"];
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count], i) => ({ name, count, pct: Math.round((count / recs.length) * 100), color: palette[i % palette.length] }));
}
const PRIORITY_LABEL = {
  alta: () => tx("Prioridad alta", "High priority"),
  media: () => tx("Prioridad media", "Medium priority"),
  baja: () => tx("Prioridad baja", "Low priority"),
};

// Cuándo toca cada acción, según su prioridad.
export const WHEN = {
  // Getters: el texto se lee en el idioma actual cada vez que se usa.
  alta: { get label() { return tx("Esta semana", "This week"); }, filter: "semana" },
  media: { get label() { return tx("Próximas 2 semanas", "Next 2 weeks"); }, filter: "proximas" },
  baja: { get label() { return tx("Después", "Later"); }, filter: "despues" },
};

// Mejores horarios legibles a partir del timing (día + franja).
const DAY_SHORT_ES = { lunes: "Lun", martes: "Mar", miercoles: "Mié", jueves: "Jue", viernes: "Vie", sabado: "Sáb", domingo: "Dom" };
const DAY_SHORT_EN = { lunes: "Mon", martes: "Tue", miercoles: "Wed", jueves: "Thu", viernes: "Fri", sabado: "Sat", domingo: "Sun" };
export function bestSlots(timing, n = 2) {
  const cells = (timing?.heatmap || []).filter((c) => c.count > 0);
  const ranked = cells.sort((a, b) => (b.count >= 2) - (a.count >= 2) || b.avgER - a.avgER).slice(0, n);
  const RANGE_TO = { madrugada: 6, manana: 9, media_manana: 12, mediodia: 15, tarde: 18, tarde_noche: 21, noche: 24 };
  const DAY_SHORT = tx(DAY_SHORT_ES, DAY_SHORT_EN);
  return ranked.map((c) => ({
    day: DAY_SHORT[c.day] || c.day,
    hours: `${String(c.hourFrom).padStart(2, "0")}:00 – ${String(RANGE_TO[c.rangeId] ?? c.hourFrom + 3).padStart(2, "0")}:00`,
    er: c.avgER,
  }));
}

export function greeting(username) {
  const h = new Date().getHours();
  const word = h < 12 ? tx("Buenos días", "Good morning") : h < 19 ? tx("Buenas tardes", "Good afternoon") : tx("Buenas noches", "Good evening");
  const emoji = h < 12 ? "☀️" : h < 19 ? "🌤️" : "🌙";
  return `${word}${username ? `, @${username}` : ""} ${emoji}`;
}
