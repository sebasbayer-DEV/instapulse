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
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_FILE = path.join(__dirname, "..", "..", ".cache", "share-index.json");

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
export function registerShare(token, { type, igUserId, id }) {
  const idx = loadIndex();
  idx[token] = { type, igUserId, id };
  saveIndex(idx);
}

/** Devuelve { type, igUserId, id } o null si el token no existe. */
export function resolveShare(token) {
  if (!token || typeof token !== "string" || token.length > 64) return null;
  const idx = loadIndex();
  return idx[token] || null;
}

export function removeShare(token) {
  const idx = loadIndex();
  if (idx[token]) {
    delete idx[token];
    saveIndex(idx);
  }
}
