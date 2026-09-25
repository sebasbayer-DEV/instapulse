// ============================================================
//  Helpers para pedir Insights (cuenta y media) con degradacion
//  elegante: si una metrica esta deprecada, se salta y se reporta,
//  en vez de romper toda la respuesta.
// ============================================================

import { graphGet } from "./graph.js";
import {
  ACCOUNT_METRICS,
  metricsForMedia,
  extraMetricsForMedia,
  MEDIA_METRICS_FALLBACKS,
} from "../../config/metrics.js";

// Extrae el numero de un objeto de metrica de la Graph API.
// Soporta tanto metric_type=total_value ({ total_value: { value } })
// como el formato clasico ({ values: [{ value }] }).
function extractValue(metricObj) {
  if (metricObj?.total_value && typeof metricObj.total_value.value === "number") {
    return metricObj.total_value.value;
  }
  if (Array.isArray(metricObj?.values)) {
    // Suma todos los puntos (util para series por dia).
    return metricObj.values.reduce((acc, v) => acc + (v.value || 0), 0);
  }
  return null;
}

// Rango de tiempo (ultimos N dias) en segundos unix, para metricas
// de cuenta que exigen since/until.
function lastNDaysRange(days = 30) {
  const until = Math.floor(Date.now() / 1000);
  const since = until - days * 24 * 60 * 60;
  return { since, until };
}

/**
 * Insights a nivel de CUENTA. Pide cada metrica por separado para que
 * una metrica deprecada no tumbe al resto.
 * Devuelve { values: {metric: number}, errors: [{metric, message, hint}] }.
 */
export async function fetchAccountInsights({ version, igUserId, token }) {
  const values = {};
  const errors = [];
  const { since, until } = lastNDaysRange(30);

  for (const spec of ACCOUNT_METRICS) {
    const { metric } = spec;
    const params = {
      metric,
      period: spec.params.period,
      metric_type: spec.params.metric_type,
    };
    if (spec.params.useRange) {
      params.since = since;
      params.until = until;
    }

    try {
      const data = await graphGet({
        version,
        path: `${igUserId}/insights`,
        params,
        token,
      });
      const metricObj = data?.data?.[0];
      values[metric] = extractValue(metricObj);
    } catch (err) {
      errors.push({
        metric,
        message: err.details?.message || err.message,
        hint: err.details?.hint,
        raw: err.details?.raw,
      });
    }
  }

  return { values, errors };
}

// Tipos de media cuyas metricas extra ya rechazo la API (ver fetchMediaInsights).
const extraRejected = new Set();

/**
 * Insights a nivel de MEDIA con cadena de fallbacks.
 * Intenta el set del tipo; si falla, prueba sets cada vez mas chicos.
 * Devuelve { values: {metric: number}, usedMetrics: [...], error?: {...} }.
 */
export async function fetchMediaInsights({
  version,
  mediaId,
  mediaProductType,
  token,
}) {
  // Orden de intentos: set del tipo + extras, set del tipo solo, fallbacks.
  const base = metricsForMedia(mediaProductType);
  const extra = extraRejected.has(mediaProductType) ? [] : extraMetricsForMedia(mediaProductType);
  const attempts = [...(extra.length ? [[...base, ...extra]] : []), base, ...MEDIA_METRICS_FALLBACKS];

  let lastError = null;
  for (const metricList of attempts) {
    try {
      const data = await graphGet({
        version,
        path: `${mediaId}/insights`,
        params: { metric: metricList.join(",") },
        token,
      });
      const values = {};
      for (const m of data?.data || []) {
        values[m.name] = extractValue(m);
      }
      return { values, usedMetrics: metricList, error: null };
    } catch (err) {
      // La API no acepta los extras para este tipo: no se vuelven a pedir
      // hasta el proximo deploy (si no, cada post costaria dos llamadas).
      if (extra.length && metricList !== base && err.details?.type === "metrica_no_soportada" && !extraRejected.has(mediaProductType)) {
        extraRejected.add(mediaProductType);
        console.warn(`[insights] ${mediaProductType}: la API rechazó ${extra.join(", ")}; se dejan de pedir.`);
      }
      lastError = {
        message: err.details?.message || err.message,
        hint: err.details?.hint,
        raw: err.details?.raw,
      };
      // Si es un error que no se arregla achicando metricas
      // (token, permisos, rate limit), no sigas intentando.
      const fatal = ["token_invalido", "permisos_faltantes", "rate_limit"];
      if (fatal.includes(err.details?.type)) break;
    }
  }

  return { values: {}, usedMetrics: [], error: lastError };
}
