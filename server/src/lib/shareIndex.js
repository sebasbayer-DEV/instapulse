// ============================================================
//  Indice GLOBAL de links compartibles (/r/, /p/, /c/).
//  Los documentos viven namespaced por cuenta en disco, pero un link
//  publico llega sin auth y sin saber de que cuenta es: este indice
//  resuelve shareToken -> { type, igUserId, id } para poder cargarlo.
//  Vive en server/.cache/share-index.json (fuera de accounts/).
// ============================================================

import fs from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { DATA_DIR } from "./dataDir.js";

const INDEX_FILE = path.join(DATA_DIR, "share-index.json");

function loadIndex() {
  try {
    return JSON.parse(fs.readFileSync(INDEX_FILE, "utf8"));
  } catch {
    return {};
  }
}

function saveIndex(idx) {
  fs.mkdirSync(path.dirname(INDEX_FILE), { recursive: true });
  fs.writeFileSync(INDEX_FILE, JSON.stringify(idx, null, 2));
}

export function newShareToken() {
  return randomBytes(12).toString("hex");
}

/** Registra un documento compartible. type: "report" | "proposal" | "invoice". */
export function registerShare(token, { type, igUserId, id, expiresAt = null, revoked = false }) {
  const idx = loadIndex();
  idx[token] = { type, igUserId, id, expiresAt, revoked };
  saveIndex(idx);
}

/**
 * Actualiza la vigencia de un link ya registrado: sirve para apagarlo o
 * cambiarle la fecha de expiracion sin rotar el token ni borrar el documento.
 */
export function updateShare(token, patch = {}) {
  const idx = loadIndex();
  if (!idx[token]) return null;
  if (patch.expiresAt !== undefined) idx[token].expiresAt = patch.expiresAt;
  if (patch.revoked !== undefined) idx[token].revoked = !!patch.revoked;
  saveIndex(idx);
  return idx[token];
}

/** Estado del link tal como esta guardado, sin juzgar si sigue vigente. */
export function getShare(token) {
  if (!token || typeof token !== "string" || token.length > 64) return null;
  return loadIndex()[token] || null;
}

/**
 * Devuelve { type, igUserId, id } solo si el link sigue sirviendo. Un token
 * apagado o vencido responde null: para quien tiene el enlace es igual que si
 * no existiera, que es justo lo que se espera al revocarlo.
 */
export function resolveShare(token) {
  const entry = getShare(token);
  if (!entry) return null;
  if (entry.revoked) return null;
  if (entry.expiresAt && Date.parse(entry.expiresAt) <= Date.now()) return null;
  return entry;
}

export function removeShare(token) {
  const idx = loadIndex();
  if (idx[token]) {
    delete idx[token];
    saveIndex(idx);
  }
}

/** Quita todos los links compartibles de una cuenta (al eliminar sus datos). */
export function removeSharesFor(igUserId) {
  const idx = loadIndex();
  let removed = 0;
  for (const [token, entry] of Object.entries(idx)) {
    if (entry.igUserId === String(igUserId)) {
      delete idx[token];
      removed++;
    }
  }
  if (removed) saveIndex(idx);
  return removed;
}
