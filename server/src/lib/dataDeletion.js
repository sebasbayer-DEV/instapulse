// ============================================================
//  Eliminacion de datos (requisito de Meta para la revision de la app).
//
//  Dos caminos borran lo mismo:
//   1. El usuario, desde Creator Pulse ("Eliminar mis datos").
//   2. Meta, cuando alguien quita la app desde su Facebook y pide borrar
//      sus datos: llama a nuestro callback con un signed_request que trae
//      su id de usuario de Facebook (app-scoped), NO el de Instagram.
//
//  Para el camino 2 hace falta saber que cuentas de IG conecto cada usuario
//  de Facebook: se anota en el login (fb-users.json). Cada solicitud queda
//  registrada con un codigo que Meta le muestra al usuario para consultar
//  el estado en /eliminar-datos?codigo=...
// ============================================================

import fs from "fs";
import path from "path";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { DATA_DIR } from "./dataDir.js";
import { deleteAccountData } from "./accountStore.js";
import { removeSharesFor } from "./shareIndex.js";

const FB_USERS_FILE = path.join(DATA_DIR, "fb-users.json");
const REQUESTS_FILE = path.join(DATA_DIR, "deletion-requests.json");

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

/** Anota que el usuario de Facebook fbUserId conecto estas cuentas de IG. */
export function rememberFbUser(fbUserId, igUserIds) {
  if (!fbUserId || !igUserIds?.length) return;
  const map = readJson(FB_USERS_FILE);
  map[fbUserId] = [...new Set([...(map[fbUserId] || []), ...igUserIds.map(String)])];
  writeJson(FB_USERS_FILE, map);
}

/** Borra los datos de una cuenta de IG y deja constancia. Devuelve el codigo. */
export function deleteIgAccount(igUserId, source) {
  deleteAccountData(igUserId);
  removeSharesFor(igUserId);
  return logRequest({ source, igUserIds: [String(igUserId)] });
}

/** Borra todas las cuentas de IG que conecto un usuario de Facebook. */
export function deleteFbUser(fbUserId) {
  const map = readJson(FB_USERS_FILE);
  const igUserIds = map[fbUserId] || [];
  for (const id of igUserIds) {
    deleteAccountData(id);
    removeSharesFor(id);
  }
  delete map[fbUserId];
  writeJson(FB_USERS_FILE, map);
  return logRequest({ source: "meta", igUserIds });
}

function logRequest({ source, igUserIds }) {
  const code = randomBytes(8).toString("hex");
  const requests = readJson(REQUESTS_FILE);
  // Se guarda cuantas cuentas se borraron, no cuales: el registro no debe
  // volverse otra copia de los datos que se acaban de eliminar.
  requests[code] = { status: "completada", source, accounts: igUserIds.length, at: new Date().toISOString() };
  writeJson(REQUESTS_FILE, requests);
  return code;
}

export function getDeletionRequest(code) {
  return readJson(REQUESTS_FILE)[code] || null;
}

/**
 * Valida y decodifica el signed_request que manda Meta (HMAC-SHA256 con la
 * clave secreta de la app). Devuelve el payload o null si la firma no cuadra.
 */
export function parseSignedRequest(signedRequest, appSecret) {
  if (!signedRequest || !appSecret) return null;
  const [sig, payload] = String(signedRequest).split(".");
  if (!sig || !payload) return null;
  const expected = createHmac("sha256", appSecret).update(payload).digest();
  const given = Buffer.from(sig.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return data.algorithm?.toUpperCase() === "HMAC-SHA256" ? data : null;
  } catch {
    return null;
  }
}
