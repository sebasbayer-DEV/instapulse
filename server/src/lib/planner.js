// ============================================================
//  Fase 14: Planificador de contenido (Feature 9).
//  Calendario editable: el usuario planea piezas (día/hora/formato/
//  idea) y luego marca lo que realmente publicó. Persistencia simple
//  en disco, aislada por cuenta (.cache/accounts/{igUserId}/planner.json).
// ============================================================

import fs from "fs";
import crypto from "crypto";
import { accountCacheFile } from "./accountStore.js";

const ESTADOS = ["planeado", "grabado", "editado", "publicado", "descartado"];

function read(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "planner.json"), "utf8"));
  } catch {
    return [];
  }
}

function write(igUserId, list) {
  fs.writeFileSync(accountCacheFile(igUserId, "planner.json"), JSON.stringify(list, null, 2));
}

// Orden: por fecha real (los sin fecha al final), con fallback semana/dia.
const DAY_ORDER = ["lunes", "martes", "miércoles", "miercoles", "jueves", "viernes", "sábado", "sabado", "domingo"];
function sortPlan(list) {
  return [...list].sort((a, b) => {
    if (a.fecha && b.fecha && a.fecha !== b.fecha) return a.fecha.localeCompare(b.fecha);
    if (a.fecha && !b.fecha) return -1;
    if (!a.fecha && b.fecha) return 1;
    if ((a.semana || 1) !== (b.semana || 1)) return (a.semana || 1) - (b.semana || 1);
    return DAY_ORDER.indexOf((a.dia || "").toLowerCase()) - DAY_ORDER.indexOf((b.dia || "").toLowerCase());
  });
}

// ---- Fechas reales ----
const DAY_INDEX = { domingo: 0, lunes: 1, martes: 2, miércoles: 3, miercoles: 3, jueves: 4, viernes: 5, sábado: 6, sabado: 6 };
const DAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const fmtDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");

// Proxima ocurrencia de ese dia de la semana (hoy cuenta), + (semana-1) semanas.
export function nextDateFor(dia, semana = 1) {
  const target = DAY_INDEX[(dia || "").toLowerCase().trim()];
  if (target == null) return "";
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + ((target - d.getDay() + 7) % 7) + (Math.max(1, Number(semana) || 1) - 1) * 7);
  return fmtDate(d);
}

export function weekdayFromDate(fecha) {
  if (!isDate(fecha)) return "";
  const [y, m, d] = fecha.split("-").map(Number);
  return DAY_NAMES[new Date(y, m - 1, d).getDay()];
}

export function getPlan(igUserId) {
  const list = read(igUserId);
  // Migracion perezosa: items viejos (semana/dia) ganan fecha real, y viceversa.
  let changed = false;
  for (const it of list) {
    if (!isDate(it.fecha) && it.dia) {
      it.fecha = nextDateFor(it.dia, it.semana);
      changed = changed || !!it.fecha;
    }
    if (isDate(it.fecha) && !it.dia) {
      it.dia = weekdayFromDate(it.fecha);
      changed = true;
    }
  }
  if (changed) write(igUserId, list);
  return sortPlan(list);
}

// Limite de caracteres por campo (guion/copy/hashtags vienen del chat completos).
const LIMITS = {
  dia: 20, hora: 20, titulo: 140, formato: 30, categoria: 60, hook: 60,
  concepto: 300, notas: 300, guion: 6000, copy: 2200, hashtags: 500,
  // Video de referencia: la url que el creador encontro a mano y su
  // transcripcion, para poder adaptarlo igual que uno del radar.
  refUrl: 500, refTranscript: 20000, refTranscriptSource: 80, refIdeaId: 60,
};

function normalizeItem(input) {
  // La fecha real manda: si viene, el dia se deriva de ella; si no, se calcula
  // la proxima ocurrencia del dia indicado.
  const fecha = isDate(input.fecha) ? input.fecha : nextDateFor(input.dia, input.semana);
  const dia = fecha ? weekdayFromDate(fecha) : (input.dia || "").slice(0, LIMITS.dia);
  return {
    id: crypto.randomUUID(),
    semana: Number(input.semana) || 1,
    fecha,
    dia,
    hora: (input.hora || "").slice(0, LIMITS.hora),
    titulo: (input.titulo || "Sin título").slice(0, LIMITS.titulo),
    formato: (input.formato || "Reel").slice(0, LIMITS.formato),
    categoria: (input.categoria || "").slice(0, LIMITS.categoria),
    hook: (input.hook || "").slice(0, LIMITS.hook),
    concepto: (input.concepto || "").slice(0, LIMITS.concepto),
    guion: (input.guion || "").slice(0, LIMITS.guion),
    copy: (input.copy || "").slice(0, LIMITS.copy),
    hashtags: (input.hashtags || "").slice(0, LIMITS.hashtags),
    refUrl: (input.refUrl || "").slice(0, LIMITS.refUrl),
    refTranscript: (input.refTranscript || "").slice(0, LIMITS.refTranscript),
    refTranscriptSource: (input.refTranscriptSource || "").slice(0, LIMITS.refTranscriptSource),
    refIdeaId: (input.refIdeaId || "").slice(0, LIMITS.refIdeaId),
    estado: ESTADOS.includes(input.estado) ? input.estado : "planeado",
    notas: (input.notas || "").slice(0, LIMITS.notas),
    sourceMessageId: input.sourceMessageId || "", // trazabilidad: de que mensaje del chat salio
    prediccion: input.prediccion || null, // {reach:{low,mid,high}, er, score} estimado al planear
    publishedMediaId: input.publishedMediaId || "", // post real de IG vinculado al publicar
    createdAt: new Date().toISOString(),
  };
}

export function addPlanItem(igUserId, input) {
  const list = read(igUserId);
  const item = normalizeItem(input || {});
  list.push(item);
  write(igUserId, list);
  return item;
}

// Importa el calendario de ideas generado por IA como items planeados.
// Evita duplicar por titulo+semana+dia.
export function importIdeas(igUserId, calendario = []) {
  const list = read(igUserId);
  const key = (x) => `${x.semana}|${x.dia}|${x.titulo}`.toLowerCase();
  const existing = new Set(list.map(key));
  let added = 0;
  for (const idea of calendario) {
    const item = normalizeItem({ ...idea, estado: "planeado" });
    if (!existing.has(key(item))) {
      list.push(item);
      existing.add(key(item));
      added += 1;
    }
  }
  write(igUserId, list);
  return { added, total: list.length };
}

export function updatePlanItem(igUserId, id, patch = {}) {
  const list = read(igUserId);
  const item = list.find((x) => x.id === id);
  if (!item) return null;
  if (patch.estado && ESTADOS.includes(patch.estado)) item.estado = patch.estado;
  if (patch.semana != null) item.semana = Number(patch.semana) || item.semana;
  if (patch.fecha != null) {
    // Fecha real editada: se acepta valida o vacia, y el dia se re-deriva.
    if (isDate(patch.fecha)) {
      item.fecha = patch.fecha;
      item.dia = weekdayFromDate(patch.fecha);
    } else if (patch.fecha === "") {
      item.fecha = "";
    }
  } else if (patch.dia != null && !isDate(item.fecha)) {
    item.fecha = nextDateFor(patch.dia, item.semana);
    item.dia = weekdayFromDate(item.fecha) || String(patch.dia).slice(0, LIMITS.dia);
  }
  if (patch.prediccion !== undefined) item.prediccion = patch.prediccion || null;
  if (patch.publishedMediaId != null) item.publishedMediaId = String(patch.publishedMediaId).slice(0, 60);
  for (const k of [
    "hora", "titulo", "formato", "categoria", "hook", "concepto", "notas", "guion", "copy", "hashtags",
    "refUrl", "refTranscript", "refTranscriptSource", "refIdeaId",
  ]) {
    if (patch[k] != null) item[k] = String(patch[k]).slice(0, LIMITS[k] || 300);
  }
  write(igUserId, list);
  return item;
}

export function deletePlanItem(igUserId, id) {
  const list = read(igUserId).filter((x) => x.id !== id);
  write(igUserId, list);
  return sortPlan(list);
}
