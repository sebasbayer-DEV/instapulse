// ============================================================
//  Narrativa de reportes: resumen ejecutivo y conclusiones generados
//  con reglas + plantillas parametrizadas (sin IA externa). Modulo
//  separado a proposito para poder mejorarlo (o cambiarlo por un LLM)
//  sin tocar el resto del generador de reportes.
// ============================================================

const DAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const fmt = (n) => Math.round(n).toLocaleString("es-CO");
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/**
 * Metricas agregadas de la seleccion (posts propios + externos).
 * Los externos solo aportan likes/comentarios/views (metricas publicas).
 */
export function computeAggregates({ posts = [], externalPosts = [], accountAvg = {} }) {
  const reachs = posts.map((p) => p.metrics?.reach || 0);
  const totalReach = reachs.reduce((a, b) => a + b, 0);
  const avgReach = mean(reachs);

  const ownInteractions = posts.reduce(
    (s, p) => s + (p.metrics?.likes || 0) + (p.metrics?.comments || 0) + (p.metrics?.saved || 0) + (p.metrics?.shares || 0),
    0
  );
  const extInteractions = externalPosts.reduce((s, p) => s + (p.metrics?.likes || 0) + (p.metrics?.comments || 0), 0);

  const totalSaved = posts.reduce((s, p) => s + (p.metrics?.saved || 0), 0);
  const totalShares = posts.reduce((s, p) => s + (p.metrics?.shares || 0), 0);
  const totalViews =
    posts.reduce((s, p) => s + (p.metrics?.views || 0), 0) + externalPosts.reduce((s, p) => s + (p.metrics?.views || 0), 0);

  const ers = posts.map((p) => p.metrics?.engagementRate).filter((x) => typeof x === "number");
  const avgER = ers.length ? Number(mean(ers).toFixed(2)) : null;

  // Comparacion vs promedio historico de la cuenta (si esta disponible).
  const vsAccountReachPct =
    accountAvg.meanReach > 0 && avgReach > 0 ? Math.round(((avgReach - accountAvg.meanReach) / accountAvg.meanReach) * 100) : null;
  const vsAccountERPct =
    accountAvg.avgER > 0 && avgER != null ? Math.round(((avgER - accountAvg.avgER) / accountAvg.avgER) * 100) : null;

  return {
    ownCount: posts.length,
    externalCount: externalPosts.length,
    totalReach,
    avgReach: Math.round(avgReach),
    totalInteractions: ownInteractions + extInteractions,
    totalSaved,
    totalShares,
    totalViews,
    avgER,
    vsAccountReachPct,
    vsAccountERPct,
  };
}

// Formato mas fuerte de la seleccion, por alcance promedio.
function bestFormat(posts) {
  const byFmt = {};
  for (const p of posts) {
    const f = p.format || "Otro";
    (byFmt[f] = byFmt[f] || []).push(p.metrics?.reach || 0);
  }
  const ranked = Object.entries(byFmt)
    .map(([f, arr]) => ({ format: f, avg: mean(arr), count: arr.length }))
    .sort((a, b) => b.avg - a.avg);
  return ranked.length > 1 ? ranked : null;
}

// Dia/hora tipicos de las publicaciones con mejor alcance (mitad superior).
function bestTiming(posts) {
  if (posts.length < 4) return null;
  const sorted = [...posts].sort((a, b) => (b.metrics?.reach || 0) - (a.metrics?.reach || 0));
  const top = sorted.slice(0, Math.ceil(sorted.length / 2));
  const dayCount = {};
  const hourCount = {};
  for (const p of top) {
    const d = new Date(p.timestamp);
    if (Number.isNaN(d.getTime())) continue;
    dayCount[d.getDay()] = (dayCount[d.getDay()] || 0) + 1;
    hourCount[d.getHours()] = (hourCount[d.getHours()] || 0) + 1;
  }
  const topDay = Object.entries(dayCount).sort((a, b) => b[1] - a[1])[0];
  const topHour = Object.entries(hourCount).sort((a, b) => b[1] - a[1])[0];
  if (!topDay || !topHour) return null;
  return { day: DAY_NAMES[Number(topDay[0])], hour: `${String(topHour[0]).padStart(2, "0")}:00` };
}

/** Bullets del resumen ejecutivo (3-5). */
export function buildSummary({ posts = [], externalPosts = [], aggregates: agg }) {
  const bullets = [];

  if (agg.ownCount > 0) {
    bullets.push(
      `Las ${agg.ownCount} publicaciones analizadas alcanzaron a ${fmt(agg.totalReach)} cuentas en total (promedio de ${fmt(agg.avgReach)} por publicación).`
    );
  }
  if (agg.vsAccountReachPct != null && Math.abs(agg.vsAccountReachPct) >= 5) {
    bullets.push(
      agg.vsAccountReachPct >= 0
        ? `El alcance promedio de la selección estuvo un ${agg.vsAccountReachPct}% por encima del promedio histórico de la cuenta.`
        : `El alcance promedio de la selección estuvo un ${Math.abs(agg.vsAccountReachPct)}% por debajo del promedio histórico de la cuenta.`
    );
  }
  if (agg.totalInteractions > 0) {
    const erPart = agg.avgER != null ? `, con un engagement promedio de ${agg.avgER}%` : "";
    bullets.push(`Generaron ${fmt(agg.totalInteractions)} interacciones (likes, comentarios, guardados y compartidos)${erPart}.`);
  }
  if (agg.totalViews > 0) {
    bullets.push(`Los videos acumularon ${fmt(agg.totalViews)} reproducciones.`);
  }
  const best = [...posts].sort((a, b) => (b.metrics?.reach || 0) - (a.metrics?.reach || 0))[0];
  if (best?.metrics?.reach) {
    const fecha = new Date(best.timestamp).toLocaleDateString("es-CO", { day: "numeric", month: "long" });
    bullets.push(`La publicación con mejor rendimiento fue la del ${fecha} (${best.format || "publicación"}), con ${fmt(best.metrics.reach)} cuentas alcanzadas.`);
  }
  if (externalPosts.length) {
    bullets.push(`Se incluyeron ${externalPosts.length} publicaciones externas, reportadas con sus métricas públicas.`);
  }
  return bullets.slice(0, 5);
}

/** Bullets de conclusiones y recomendaciones. */
export function buildConclusions({ posts = [], aggregates: agg }) {
  const bullets = [];

  const fmts = bestFormat(posts);
  if (fmts && fmts[0].avg > 0 && fmts[0].avg >= fmts[1].avg * 1.15) {
    bullets.push(
      `Los ${fmts[0].format} fueron el formato más fuerte de la campaña (${fmt(fmts[0].avg)} de alcance promedio vs ${fmt(fmts[1].avg)} de ${fmts[1].format}): conviene priorizarlos en la próxima.`
    );
  }
  const timing = bestTiming(posts);
  if (timing) {
    bullets.push(`Las publicaciones con mejor rendimiento se concentraron los ${timing.day} alrededor de las ${timing.hour} — un buen punto de partida para programar las próximas.`);
  }
  if (agg.vsAccountERPct != null && agg.vsAccountERPct >= 10) {
    bullets.push(`El engagement de esta selección superó en ${agg.vsAccountERPct}% al promedio de la cuenta: el enfoque de contenido conectó con la audiencia y vale la pena replicarlo.`);
  }
  if (agg.totalSaved >= 30 || (agg.ownCount > 0 && agg.totalSaved / agg.ownCount >= 15)) {
    bullets.push(`El volumen de guardados (${fmt(agg.totalSaved)}) indica contenido de valor de referencia: la audiencia lo guarda para volver a consultarlo.`);
  }
  if (agg.totalShares >= 20 || (agg.ownCount > 0 && agg.totalShares / agg.ownCount >= 10)) {
    bullets.push(`Los ${fmt(agg.totalShares)} compartidos muestran que el contenido fue "reenviable": humor, identificación o utilidad para un tercero.`);
  }
  // Sin relleno cuando no hay señal suficiente: mejor que la sección de
  // conclusiones no aparezca (ReportView/OnePagerView ya lo condicionan a
  // que haya bullets) a mostrar un mensaje de "muestra chica" que no aporta.
  return bullets.slice(0, 5);
}
