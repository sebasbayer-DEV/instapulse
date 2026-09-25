// ============================================================
//  Que ve una cuenta Free. Se recorta EN EL SERVIDOR (no solo se esconde en
//  la pantalla), asi lo Pro no viaja en la respuesta.
//
//  Free: indice de salud, sus 3 causas principales, el area mas debil,
//  picos explicados y 30 dias de historial, con hasta 50 publicaciones.
//  Pro: todo lo demas (los 4 sub-indices, temas gastados, repeticion,
//  retencion por hook, alertas de caida brusca, historial completo, rangos
//  de mas de 50 publicaciones).
// ============================================================

// Factores que son Pro aunque esten entre los principales (usan IA pesada).
const PRO_FACTORS = new Set(["contentFatigue", "contentRepetition"]);
const FREE_FACTORS = 3;
const FREE_HISTORY_DAYS = 30;
const FREE_RANGES = new Set(["7d", "14d", "30d"]);

/** ¿El rango pedido cabe en Free? (hasta 50 publicaciones o hasta 30 dias). */
export function rangeAllowedFree(spec) {
  if (typeof spec === "number") return spec <= 50;
  return FREE_RANGES.has(spec);
}

/** Recorta el analisis del reporte para una cuenta Free (lo modifica y lo devuelve). */
export function applyFreeTier(analysis) {
  // Factores: los 3 que mas pesan (sin los Pro); el resto va bloqueado.
  const entries = Object.entries(analysis.breakdown || {}).filter(([, f]) => !f.insuficiente);
  const visible = new Set(
    entries
      .filter(([k]) => !PRO_FACTORS.has(k))
      .sort((a, b) => b[1].contribution - a[1].contribution)
      .slice(0, FREE_FACTORS)
      .map(([k]) => k)
  );
  for (const [k, f] of entries) {
    if (!visible.has(k)) analysis.breakdown[k] = { locked: true, weight: f.weight, contribution: -1, score: null, explanation: null, detail: null };
  }
  analysis.problems = (analysis.problems || []).filter((p) => visible.has(p.rule));

  // Sub-indices: solo el area mas debil.
  const areas = (analysis.healthSubIndices || []).filter((x) => x.health != null);
  const weakest = [...areas].sort((a, b) => a.health - b.health)[0]?.key;
  analysis.healthSubIndices = (analysis.healthSubIndices || []).map((x) => (x.key === weakest || x.health == null ? x : { key: x.key, locked: true }));

  // Alertas: se dice que hay, no cuales.
  analysis.lockedAlerts = (analysis.healthAlerts || []).length;
  analysis.healthAlerts = [];

  analysis.contentSignals = { locked: true };
  if (Array.isArray(analysis.healthHistory)) analysis.healthHistory = analysis.healthHistory.slice(-FREE_HISTORY_DAYS);
  return analysis;
}
