// ============================================================
//  Hora recomendada para publicar, a partir de las métricas propias.
//
//  La fuente es `analysis.contentIntelligence.timing`, que ya calcula el
//  backend (server/analysis/content-intelligence.js): día x franja horaria
//  con el ER promedio de cada celda. Acá sólo se lee — no se pide nada, no
//  se gasta nada, y por eso puede correr en cada tecleo de una fecha.
//
//  Principio: la recomendación dice DE DÓNDE sale. "19:00" sin más es un
//  oráculo; "19:00 — martes tarde-noche, 6,2% de ER en 4 posts" es un dato
//  que el creador puede discutir. Cuando la evidencia es flaca (un solo
//  post en esa celda) se dice, no se esconde.
// ============================================================

import { tx } from "./i18n.js";

const DAY_ORDER = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

/** Nombre de día que usa el análisis (sin tilde), para un "YYYY-MM-DD". */
export function weekdayOf(fecha) {
  if (!fecha) return null;
  const [y, m, d] = String(fecha).split("-").map(Number);
  if (!y || !m || !d) return null;
  // Mediodía local: evita que la zona horaria corra la fecha un día.
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(dt.getTime())) return null;
  return DAY_ORDER[dt.getDay()];
}

// Día del análisis (sin tilde) → texto para mostrar.
const DAY_ES = { domingo: "domingos", lunes: "lunes", martes: "martes", miercoles: "miércoles", jueves: "jueves", viernes: "viernes", sabado: "sábados" };
const DAY_EN = { domingo: "Sundays", lunes: "Mondays", martes: "Tuesdays", miercoles: "Wednesdays", jueves: "Thursdays", viernes: "Fridays", sabado: "Saturdays" };
const DAY_EN_ONE = { domingo: "Sunday", lunes: "Monday", martes: "Tuesday", miercoles: "Wednesday", jueves: "Thursday", viernes: "Friday", sabado: "Saturday" };

const HORA = (h) => `${String(h).padStart(2, "0")}:00`;

// El centro de la franja, no su borde: si "tarde-noche" es 18:00-21:00,
// publicar 19:00 aprovecha la franja entera; 18:00 la agarra arrancando.
const horaDeFranja = (hourFrom) => HORA(Math.min(23, (hourFrom ?? 18) + 1));

/**
 * Mejor hora para publicar un día concreto.
 *
 * @param timing  analysis.contentIntelligence.timing
 * @param fecha   "YYYY-MM-DD" (o null para la recomendación general)
 * @returns {null | {hora, label, avgER, count, dia, alcance, porQue}}
 *          `alcance` es "dia" cuando hay datos de ese día puntual y
 *          "general" cuando se cae a las mejores franjas de la cuenta.
 */
export function bestHourFor(timing, fecha) {
  if (!timing) return null;
  const dia = weekdayOf(fecha);

  // 1) Lo más específico: la mejor franja de ESE día de la semana.
  if (dia && timing.heatmap?.length) {
    const delDia = timing.heatmap.filter((c) => c.day === dia && c.count > 0 && c.avgER > 0);
    if (delDia.length) {
      // Igual que el ranking del backend: 2+ posts pesa más que un ER alto
      // apoyado en una sola publicación.
      const mejor = [...delDia].sort((a, b) => {
        const ca = a.count >= 2 ? 1 : 0;
        const cb = b.count >= 2 ? 1 : 0;
        return cb - ca || b.avgER - a.avgER;
      })[0];
      return {
        hora: horaDeFranja(mejor.hourFrom),
        label: mejor.rangeLabel,
        avgER: mejor.avgER,
        count: mejor.count,
        dia,
        alcance: "dia",
        porQue:
          mejor.count >= 2
            ? tx(
                `Los ${DAY_ES[dia] || dia} tu mejor franja es ${String(mejor.rangeLabel).toLowerCase()}: ${mejor.avgER}% de ER en ${mejor.count} publicaciones.`,
                `On ${DAY_EN[dia] || dia} your best time slot is ${String(mejor.rangeLabel).toLowerCase()}: ${mejor.avgER}% ER across ${mejor.count} posts.`
              )
            : tx(
                `Los ${DAY_ES[dia] || dia} sólo tenés 1 publicación en ${String(mejor.rangeLabel).toLowerCase()} (${mejor.avgER}% de ER). Es una pista, no una medición.`,
                `On ${DAY_EN[dia] || dia} you only have 1 post in ${String(mejor.rangeLabel).toLowerCase()} (${mejor.avgER}% ER). It's a hint, not a measurement.`
              ),
      };
    }
  }

  // 2) Sin datos de ese día: la mejor franja de la cuenta en general.
  const r = timing.bestRanges?.[0];
  if (!r) return null;
  const hourFrom = Number(String(r.hours || "").slice(0, 2));
  return {
    hora: horaDeFranja(Number.isFinite(hourFrom) ? hourFrom : 18),
    label: r.label,
    avgER: r.avgER,
    count: r.count,
    dia,
    alcance: "general",
    porQue: dia
      ? tx(
          `No tenés publicaciones un ${dia === "miercoles" ? "miércoles" : dia === "sabado" ? "sábado" : dia} con datos suficientes. Tu mejor franja en general es ${String(r.label).toLowerCase()} (${r.hours}): ${r.avgER}% de ER en ${r.count} publicaciones.`,
          `You don't have enough posts on a ${DAY_EN_ONE[dia] || dia} with data. Your best overall time slot is ${String(r.label).toLowerCase()} (${r.hours}): ${r.avgER}% ER across ${r.count} posts.`
        )
      : tx(
          `Tu mejor franja es ${String(r.label).toLowerCase()} (${r.hours}): ${r.avgER}% de ER en ${r.count} publicaciones.`,
          `Your best time slot is ${String(r.label).toLowerCase()} (${r.hours}): ${r.avgER}% ER across ${r.count} posts.`
        ),
  };
}

/** Los mejores días de la cuenta, para sugerir cuándo agendar. */
export function bestDays(timing, n = 2) {
  return (timing?.bestDays || []).slice(0, n).map((d) => d.day);
}
