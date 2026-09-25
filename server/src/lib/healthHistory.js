// ============================================================
//  Historial del indice de salud: una foto por dia y por cuenta.
//
//  Sin esto el indice no tiene memoria ("hace un mes estabas en 48").
//  Se guarda cada vez que se arma el reporte; si ya hay foto de hoy se
//  reemplaza (la ultima del dia es la que vale). Vive en la carpeta de la
//  cuenta, asi que "Eliminar mis datos" tambien la borra.
// ============================================================

import fs from "fs";
import { accountCacheFile } from "./accountStore.js";

const MAX_DAYS = 730; // dos años de historia es de sobra

const fileOf = (igUserId) => accountCacheFile(igUserId, "health-history.json");

// Fecha del dia en hora Colombia (igual que los topes diarios).
const today = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);

export function getHealthHistory(igUserId) {
  try {
    const list = JSON.parse(fs.readFileSync(fileOf(igUserId), "utf8"));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Guarda (o reemplaza) la foto de hoy. Nunca rompe el reporte si falla. */
export function saveHealthSnapshot(igUserId, analysis, followers) {
  try {
    const entry = {
      date: today(),
      health: 100 - analysis.burnIndex,
      zone: analysis.zone,
      followers: followers ?? null,
      confidence: analysis.healthConfidence?.level || null,
      posts: analysis.healthConfidence?.posts ?? null,
      // Salud (100 = sano) de cada factor, para ver despues cual se movio.
      factors: Object.fromEntries(
        Object.entries(analysis.breakdown || {})
          .filter(([, b]) => !b.insuficiente)
          .map(([k, b]) => [k, 100 - b.score])
      ),
      areas: Object.fromEntries((analysis.healthSubIndices || []).filter((x) => x.health != null).map((x) => [x.key, x.health])),
      alerts: (analysis.healthAlerts || []).map((a) => a.type),
    };
    const list = getHealthHistory(igUserId).filter((e) => e.date !== entry.date);
    list.push(entry);
    list.sort((a, b) => a.date.localeCompare(b.date));
    fs.writeFileSync(fileOf(igUserId), JSON.stringify(list.slice(-MAX_DAYS), null, 2));
  } catch (err) {
    console.error("[healthHistory] no se pudo guardar la foto del día:", err.message);
  }
}
