// ============================================================
//  Picos explicados: en las graficas se ven dias o posts que se salen de lo
//  normal, pero no que los causo. Aca se detectan y se les busca la causa.
//
//  - Seguidores (serie diaria): dias con ganancia (o perdida) anormal. Se
//    atribuyen al post publicado ese dia o los 4 anteriores que mas se salio
//    de lo que venia rindiendo la cuenta, o a una mencion de otra cuenta. Si nada lo
//    explica, se dice (pudo ser una historia o un post viejo reactivado).
//  - Alcance y engagement (un punto por post): posts que se dispararon, con
//    lo que los empujo (compartidos, guardados, comentarios, retencion) y su
//    tema y hook si ya corrio el analisis con IA.
//  "Anormal" = lejos de la mediana medido con la desviacion mediana (MAD),
//  asi el ruido normal de la cuenta no cuenta como pico.
//  Devuelve datos estructurados; los textos los arma el cliente.
// ============================================================

import { median } from "./health.js";

const ts = (m) => new Date(m.timestamp).getTime();
const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const MAX_PER_SERIES = 8; // posts marcados por serie (alcance / engagement)
const MAX_FOLLOWER_DAYS = 12; // dias candidatos; los seguidos del mismo video se juntan despues
const PRIOR_DAYS = 7; // "lo normal" de un dia = mediana de los 7 anteriores
const Z_MIN = 2.5;
const PRIOR_POSTS = 5; // "lo normal" de un post = mediana de los 5 posts ANTERIORES
const ATTRIBUTION_DAYS = 4; // un viral trae seguidores varios dias: se mira el pico y los 4 dias previos

// Dia calendario en hora Colombia (igual que el resto de la app).
const dayCO = (t) => new Date(new Date(t).getTime() - 5 * 3600000).toISOString().slice(0, 10);
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** z robusto de cada valor: (x - mediana) / (1.4826 * MAD), con piso para series planas. */
function robustZ(values, floor) {
  const med = median(values);
  const mad = median(values.map((v) => Math.abs(v - med)));
  const scale = Math.max(1.4826 * mad, floor);
  return { med, z: values.map((v) => (v - med) / scale) };
}

const ratioOf = (value, med) => (med > 0 ? value / med : null);

// Que empujo a un post: metricas por alcance frente a la mediana de la cuenta.
function driversOf(post, meds) {
  const reach = num(post.insights?.reach);
  if (!reach) return [];
  const rate = (k) => num(post.insights?.[k]) / reach;
  const out = [];
  for (const [key, metric] of [["compartidos", "shares"], ["guardados", "saved"], ["comentarios", "comments"]]) {
    const r = ratioOf(rate(metric), meds[metric]);
    if (r != null && r >= 1.5) out.push({ key, ratio: Number(r.toFixed(1)) });
  }
  const watch = post.durationSec ? num(post.insights?.ig_reels_avg_watch_time) / 1000 / post.durationSec : null;
  const rw = watch != null ? ratioOf(watch, meds.watch) : null;
  if (rw != null && rw >= 1.3) out.push({ key: "retencion", ratio: Number(rw.toFixed(1)) });
  return out.sort((a, b) => b.ratio - a.ratio).slice(0, 2);
}

/**
 * @param {object} p
 * @param {array}  p.growthDaily [{ date: "YYYY-MM-DD", net }]
 * @param {array}  p.posts       posts del periodo (con insights)
 * @param {object} [p.categorization] resultado del analisis con IA (categorias/hooks con postIds)
 * @param {array}  [p.tagged]    menciones: [{ username, timestamp }]
 */
export function explainSpikes({ growthDaily = [], posts = [], categorization = null, tagged = [] }) {
  const valid = posts.filter((p) => p.insights && num(p.insights.reach) > 0 && !p.insightsError);
  const medReach = median(valid.map((p) => num(p.insights.reach)));
  const perReach = (k) => median(valid.map((p) => num(p.insights[k]) / num(p.insights.reach)));
  const meds = {
    shares: perReach("shares"),
    saved: perReach("saved"),
    comments: perReach("comments"),
    watch: median(
      valid.filter((p) => p.durationSec && num(p.insights.ig_reels_avg_watch_time) > 0).map((p) => num(p.insights.ig_reels_avg_watch_time) / 1000 / p.durationSec)
    ),
  };

  const topicOf = {};
  const hookOf = {};
  for (const c of categorization?.categorias || []) for (const id of c.postIds || []) topicOf[id] = c.nombre;
  for (const h of categorization?.hooks || []) for (const id of h.postIds || []) hookOf[id] = h.nombre;

  // Alcance de cada post frente a lo que venias haciendo JUSTO ANTES (mediana
  // de los posts anteriores). Solo hacia atras: en una serie ("dia 1, dia 2...")
  // los posts siguientes tambien rinden y esconderian al que la arranco.
  const byTime = [...valid].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const priorMedian = (list, valueOf) =>
    list.map((_, i) => {
      const prev = list.slice(Math.max(0, i - PRIOR_POSTS), i).map(valueOf);
      return prev.length >= 3 ? median(prev) : null; // los primeros no tienen con que compararse
    });
  const localReach = {};
  priorMedian(byTime, (x) => num(x.insights.reach)).forEach((m, i) => (localReach[byTime[i].id] = m ?? medReach));
  const reachRatioOf = (p) => (localReach[p.id] > 0 ? num(p.insights.reach) / localReach[p.id] : 0);

  const describePost = (p) => ({
    postId: p.id,
    reachRatio: Number(reachRatioOf(p).toFixed(1)),
    drivers: driversOf(p, meds),
    topic: topicOf[p.id] || null,
    hook: hookOf[p.id] || null,
    follows: p.insights.follows ?? null,
  });

  // ---- Posts que se dispararon (alcance y engagement) ----
  // Cada post se compara con lo que venia rindiendo la cuenta antes de el, no
  // con la mediana de todo el periodo: en una cuenta que viene cayendo, los
  // posts viejos no son "picos", solo son de cuando rendia mas.
  const postSpikes = (valueOf, { log, minRatio }) => {
    const all = byTime.map((p) => ({ p, v: valueOf(p) })).filter((x) => x.v != null && x.v > 0);
    const local = priorMedian(all, (x) => x.v);
    const pts = all.map((x, i) => ({ ...x, local: local[i] })).filter((x) => x.local > 0);
    if (pts.length < 5) return [];
    const resid = pts.map((x) => (log ? Math.log(x.v / x.local) : x.v - x.local));
    const { z } = robustZ(resid, log ? 0.15 : 0.1 * median(pts.map((x) => x.v)) || 0.1);
    return pts
      .map((x, i) => ({ ...x, z: z[i], ratio: x.v / x.local }))
      .filter((x) => x.z >= Z_MIN && x.ratio >= minRatio)
      .sort((a, b) => b.z - a.z)
      .slice(0, MAX_PER_SERIES)
      .sort((a, b) => ts(a.p) - ts(b.p)) // la lista se lee en orden de fecha
      .map((x) => ({ ...describePost(x.p), ratio: Number(x.ratio.toFixed(1)) }));
  };
  const alcance = postSpikes((p) => num(p.insights.reach), { log: true, minRatio: 2 });
  const engagement = postSpikes((p) => p.engagementRate ?? null, { log: false, minRatio: 1.6 });

  // ---- Dias de seguidores anormales ----
  const followers = [];
  if (growthDaily.length >= 7) {
    const nets = growthDaily.map((d) => num(d.net));
    const byDay = {};
    for (const p of valid) (byDay[dayCO(p.timestamp)] ||= []).push(p);
    const mentionsByDay = {};
    for (const t of tagged || []) if (t.timestamp) (mentionsByDay[dayCO(t.timestamp)] ||= []).push(t.username || null);

    // Cada dia contra los 7 ANTERIORES: si el mes entero viene creciendo por
    // un viral, la mediana del mes queda alta y esconde los dias que lo
    // arrancaron (igual que con los posts).
    const scored = growthDaily
      .map((d, i) => {
        const prior = nets.slice(Math.max(0, i - PRIOR_DAYS), i);
        if (prior.length < 4) return null;
        const base = median(prior);
        const scale = Math.max(1.4826 * median(prior.map((v) => Math.abs(v - base))), 0.25 * Math.abs(base), 5);
        return { ...d, base, z: (num(d.net) - base) / scale };
      })
      .filter(Boolean);
    const candidates = scored
      .filter((d) => (d.z >= Z_MIN && d.net >= Math.max(20, 2 * d.base)) || (d.z <= -Z_MIN && d.net < 0 && Math.abs(d.net) >= 10))
      .sort((a, b) => Math.abs(b.z) - Math.abs(a.z))
      .slice(0, MAX_FOLLOWER_DAYS);

    for (const d of candidates) {
      const days = Array.from({ length: ATTRIBUTION_DAYS + 1 }, (_, k) => addDays(d.date, k - ATTRIBUTION_DAYS));
      const near = days.flatMap((day) => byDay[day] || []);
      const mentions = [...new Set(days.flatMap((day) => mentionsByDay[day] || []).filter(Boolean))];
      const best = near.sort((a, b) => reachRatioOf(b) - reachRatioOf(a))[0];
      const bestRatio = best ? reachRatioOf(best) : 0;
      let cause;
      if (d.net < 0) cause = best ? "post_ese_dia" : "sin_post";
      else if (best && bestRatio >= 1.5) cause = "post_disparado";
      else if (mentions.length) cause = "mencion";
      else if (best) cause = "post_normal";
      else cause = "sin_explicacion";
      followers.push({
        date: d.date,
        net: d.net,
        baseline: Math.round(d.base),
        kind: d.net < 0 ? "baja" : "alza",
        cause,
        post: best ? describePost(best) : null,
        mentions,
      });
    }
    followers.sort((a, b) => a.date.localeCompare(b.date));
  }

  // Dias seguidos causados por el mismo post (un viral trae gente varios
  // dias) se juntan en un solo pico: "+790 seguidores del 6 al 8 de sept".
  const merged = [];
  for (const f of followers) {
    const last = merged[merged.length - 1];
    if (last && f.cause === "post_disparado" && last.cause === "post_disparado" && last.post?.postId === f.post?.postId && addDays(last.dateEnd || last.date, 1) === f.date) {
      last.net += f.net;
      last.dateEnd = f.date;
    } else merged.push({ ...f });
  }
  followers.length = 0;
  followers.push(...merged);

  return { followers, alcance, engagement };
}
