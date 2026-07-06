// ============================================================
//  Helper minimo de persistencia JSON por cuenta, sobre accountStore.
//  Lo usan los modulos de la suite (reportes, cobros, propuestas,
//  branding) — mismo patron de disco que el resto de la app, sin BD.
// ============================================================

import fs from "fs";
import { accountCacheFile } from "./accountStore.js";

export function loadJson(igUserId, filename, fallback) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, filename), "utf8"));
  } catch {
    return fallback;
  }
}

export function saveJson(igUserId, filename, data) {
  fs.writeFileSync(accountCacheFile(igUserId, filename), JSON.stringify(data, null, 2));
  return data;
}
