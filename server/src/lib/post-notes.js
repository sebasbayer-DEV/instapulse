// ============================================================
//  Notas internas por publicacion (comentarios propios del usuario
//  sobre un post: que funciono, que probar despues, etc).
//  Almacenamiento simple en disco, aislado por cuenta
//  (.cache/accounts/{igUserId}/post-notes.json).
// ============================================================

import fs from "fs";
import crypto from "crypto";
import { accountCacheFile } from "./accountStore.js";

function read(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "post-notes.json"), "utf8"));
  } catch {
    return [];
  }
}

function write(igUserId, list) {
  fs.writeFileSync(accountCacheFile(igUserId, "post-notes.json"), JSON.stringify(list, null, 2));
}

// Notas de un post, mas recientes primero.
export function getNotes(igUserId, mediaId) {
  return read(igUserId)
    .filter((n) => n.mediaId === mediaId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function addNote(igUserId, { mediaId, text }) {
  if (!mediaId || !text?.trim()) throw new Error("Faltan 'mediaId' o 'text'.");
  const list = read(igUserId);
  const item = {
    id: crypto.randomUUID(),
    mediaId,
    text: String(text).slice(0, 500),
    createdAt: new Date().toISOString(),
  };
  list.push(item);
  write(igUserId, list);
  return item;
}

export function deleteNote(igUserId, id) {
  const list = read(igUserId).filter((n) => n.id !== id);
  write(igUserId, list);
  return list;
}
