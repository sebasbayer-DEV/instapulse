// ============================================================
//  Fase 7: Trayectoria de crecimiento y proyecciones.
//  - Usa el insight de cuenta `follower_count` (period=day) que da
//    los seguidores NETOS ganados/perdidos por dia (ultimos ~30 dias).
//  - Guarda un snapshot diario del total de seguidores en disco para,
//    con el tiempo, tener historico real de 90+ dias.
//  - Deriva: ritmo semanal, proyeccion al siguiente hito y alerta de
//    desaceleracion.
// ============================================================

import fs from "fs";
import { graphGet } from "./graph.js";
import { accountCacheFile } from "./accountStore.js";

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const isoDay = (d) => new Date(d).toISOString().slice(0, 10);

// --- snapshots diarios del total de seguidores (historico real acumulable) ---
function readSnapshots(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "follower-snapshots.json"), "utf8"));
  } catch {
    return [];
  }
}

function recordSnapshot(igUserId, followers) {
  if (!(followers > 0)) return readSnapshots(igUserId);
  const snaps = readSnapshots(igUserId);
  const today = isoDay(Date.now());
  const existing = snaps.find((s) => s.date === today);
  if (existing) existing.followers = followers;
  else snaps.push({ date: today, followers });
  snaps.sort((a, b) => a.date.localeCompare(b.date));
  try {
    fs.writeFileSync(accountCacheFile(igUserId, "follower-snapshots.json"), JSON.stringify(snaps, null, 2));
  } catch {
    /* si falla el disco, seguimos con lo que hay en memoria */
  }
  return snaps;
}

// Siguiente hito "redondo" por encima del total actual.
function nextMilestone(current) {
  const step = current < 10000 ? 1000 : current < 100000 ? 5000 : 50000;
  return Math.ceil((current + 1) / step) * step;
}

// Agrupa la serie diaria (neto por dia) en semanas ISO desde la mas antigua.
function groupWeekly(days) {
  const weeks = [];
  let bucket = null;
  for (const d of days) {
    const dow = new Date(d.date + "T00:00:00Z").getUTCDay(); // 0=domingo
    const mondayOffset = (dow + 6) % 7;
    const monday = new Date(d.date + "T00:00:00Z");
    monday.setUTCDate(monday.getUTCDate() - mondayOffset);
    const weekStart = isoDay(monday);
    if (!bucket || bucket.weekStart !== weekStart) {
      bucket = { weekStart, net: 0, dias: 0 };
      weeks.push(bucket);
    }
    bucket.net += d.net;
    bucket.dias += 1;
  }
  return weeks;
}

/**
 * Trae y arma la trayectoria de crecimiento.
 * @returns objeto `growth` listo para el reporte (o {ok:false} degradado).
 */
export async function fetchGrowth({ version, igUserId, token, currentFollowers }) {
  const snapshots = recordSnapshot(igUserId, currentFollowers);

  let days = [];
  let error = null;
  try {
    const until = Math.floor(Date.now() / 1000);
    const since = until - 30 * 24 * 60 * 60;
    const data = await graphGet({
      version,
      path: `${igUserId}/insights`,
      params: { metric: "follower_count", period: "day", since, until },
      token,
    });
    const values = data?.data?.[0]?.values || [];
    days = values.map((v) => ({ date: isoDay(v.end_time), net: Number(v.value) || 0 }));
  } catch (err) {
    error = { message: err.details?.message || err.message, hint: err.details?.hint };
  }

  // Series netas por dia (de la API). Si no hay, degradamos con snapshots.
  const netByDay = days.length ? days : deriveNetFromSnapshots(snapshots);

  const last7 = netByDay.slice(-7).reduce((s, d) => s + d.net, 0);
  const last30 = netByDay.reduce((s, d) => s + d.net, 0);
  const weekly = groupWeekly(netByDay);
  // Semanas completas (>=6 dias) para promediar el ritmo.
  const fullWeeks = weekly.filter((w) => w.dias >= 6);
  const avgWeeklyNet = Math.round(mean((fullWeeks.length ? fullWeeks : weekly).map((w) => w.net)));
  const avgDailyNet = netByDay.length ? Number((last30 / netByDay.length).toFixed(1)) : 0;

  // Proyeccion al siguiente hito con el ritmo semanal.
  const milestone = nextMilestone(currentFollowers || 0);
  const faltan = milestone - (currentFollowers || 0);
  let weeksToMilestone = null;
  let etaDate = null;
  if (avgWeeklyNet > 0) {
    weeksToMilestone = Math.ceil(faltan / avgWeeklyNet);
    const eta = new Date();
    eta.setDate(eta.getDate() + weeksToMilestone * 7);
    etaDate = isoDay(eta);
  }

  // Desaceleracion: ultima semana completa vs promedio de las anteriores.
  let trend = { changePct: 0, decelerating: false, alert: null };
  if (fullWeeks.length >= 2) {
    const lastW = fullWeeks[fullWeeks.length - 1].net;
    const priorAvg = mean(fullWeeks.slice(0, -1).map((w) => w.net));
    const changePct = priorAvg !== 0 ? Math.round(((lastW - priorAvg) / Math.abs(priorAvg)) * 100) : 0;
    const decelerating = changePct <= -25 && lastW < priorAvg;
    trend = {
      lastWeekNet: Math.round(lastW),
      priorAvgWeekNet: Math.round(priorAvg),
      changePct,
      decelerating,
      alert: decelerating
        ? `Tu ritmo de crecimiento cayó ${Math.abs(changePct)}% esta semana (de +${Math.round(priorAvg)} a +${Math.round(lastW)} seguidores). Revisa qué cambió en tu contenido o frecuencia.`
        : changePct >= 25
        ? `Tu ritmo de crecimiento se aceleró ${changePct}% esta semana. Lo que estás haciendo funciona: dóblalo.`
        : null,
    };
  }

  return {
    ok: days.length > 0 || snapshots.length > 1,
    error,
    currentFollowers: currentFollowers || 0,
    daily: netByDay,
    weekly,
    totals: {
      last7: Math.round(last7),
      last30: Math.round(last30),
      snapshotsDays: snapshots.length,
    },
    avgWeeklyNet,
    avgDailyNet,
    projection:
      weeksToMilestone != null
        ? {
            nextMilestone: milestone,
            faltan,
            weeksToMilestone,
            etaDate,
            monthlyRate: Math.round(avgWeeklyNet * 4.345),
            texto: `Si mantienes +${avgWeeklyNet}/semana, llegas a ${milestone.toLocaleString("es")} en ~${weeksToMilestone} semana${weeksToMilestone === 1 ? "" : "s"} (aprox. ${etaDate}).`,
          }
        : { nextMilestone: milestone, faltan, weeksToMilestone: null, texto: "Aún no hay suficiente historial (o el ritmo es plano/negativo) para proyectar una fecha." },
    trend,
    snapshots,
  };
}

// Si la API no da follower_count, intenta reconstruir el neto diario a
// partir de las diferencias entre snapshots del total de seguidores.
function deriveNetFromSnapshots(snaps) {
  const out = [];
  for (let i = 1; i < snaps.length; i++) {
    out.push({ date: snaps[i].date, net: snaps[i].followers - snaps[i - 1].followers });
  }
  return out;
}
