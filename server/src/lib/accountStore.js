// ============================================================
//  Aisla la data persistida en disco por cuenta de Instagram
//  (multi-usuario: cada quien pega su propio token/cuenta y sus
//  archivos de cache/planificador/notas/etc. viven en su propia
//  carpeta, sin cruzarse con los de otra cuenta).
// ============================================================

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ACCOUNTS_ROOT = path.resolve(__dirname, "../../.cache/accounts");

// Sanitiza el igUserId antes de usarlo como nombre de carpeta (defensivo:
// nunca deberia traer nada raro, viene de la Graph API, pero evita path traversal).
function safeId(igUserId) {
  const id = String(igUserId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  if (!id) throw new Error("igUserId invalido.");
  return id;
}

// Carpeta de cache de una cuenta puntual, creandola si hace falta.
export function accountCacheDir(igUserId, ...subpath) {
  const dir = path.join(ACCOUNTS_ROOT, safeId(igUserId), ...subpath);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// Ruta a un archivo dentro del espacio de una cuenta (no crea el archivo, solo la carpeta contenedora).
export function accountCacheFile(igUserId, ...segments) {
  const file = segments.pop();
  return path.join(accountCacheDir(igUserId, ...segments), file);
}
