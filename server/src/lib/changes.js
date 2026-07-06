// ============================================================
//  Historial de cambios de estrategia (Fase 6).
//  Almacenamiento simple en disco, aislado por cuenta
//  (.cache/accounts/{igUserId}/changes.json).
//  El usuario marca momentos ("Pase a Reels 100%", "Cambie de nicho"...)
//  y el frontend calcula el impacto en alcance/engagement.
// ============================================================

import fs from "fs";
import crypto from "crypto";
import { accountCacheFile } from "./accountStore.js";

function read(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "changes.json"), "utf8"));
  } catch {
    return [];
  }
}

function write(igUserId, list) {
  fs.writeFileSync(accountCacheFile(igUserId, "changes.json"), JSON.stringify(list, null, 2));
}

// Devuelve los cambios ordenados por fecha (mas reciente primero).
export function getChanges(igUserId) {
  return read(igUserId).sort((a, b) => new Date(b.date) - new Date(a.date));
}

// Agrega un cambio. { date (ISO o YYYY-MM-DD), label, note? }
export function addChange(igUserId, { date, label, note }) {
  if (!date || !label) throw new Error("Faltan 'date' o 'label'.");
  const list = read(igUserId);
  const item = {
    id: crypto.randomUUID(),
    date: new Date(date).toISOString(),
    label: String(label).slice(0, 120),
    note: note ? String(note).slice(0, 300) : "",
    createdAt: new Date().toISOString(),
  };
  list.push(item);
  write(igUserId, list);
  return item;
}

export function deleteChange(igUserId, id) {
  const list = read(igUserId).filter((c) => c.id !== id);
  write(igUserId, list);
  return list;
}
