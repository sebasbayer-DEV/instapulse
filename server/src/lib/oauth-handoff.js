// ============================================================
//  Nonce anti-CSRF de un solo uso para el login con Facebook (OAuth),
//  entre /api/auth/login y /api/auth/complete. Vive en memoria (no en
//  disco): si el backend reinicia entre el login y la vuelta, el usuario
//  simplemente reintenta.
// ============================================================

import { randomUUID } from "crypto";

const TTL_MS = 3 * 60 * 1000; // 3 minutos

const states = new Map(); // state -> expiresAt

function sweep() {
  const now = Date.now();
  for (const [key, expiresAt] of states) {
    if (expiresAt < now) states.delete(key);
  }
}

export function createState() {
  sweep();
  const state = randomUUID();
  states.set(state, Date.now() + TTL_MS);
  return state;
}

export function consumeState(state) {
  sweep();
  if (!state || !states.has(state)) return false;
  states.delete(state);
  return true;
}
