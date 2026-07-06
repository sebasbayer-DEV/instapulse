// ============================================================
//  MODULO 4 — Propuestas / cotizaciones.
//  Proposal: cliente + intro + 1-3 paquetes + snapshot de metricas
//  reales de la cuenta (el diferenciador vs una cotizacion de Word).
//  Link publico /p/:id/:token con boton "Aceptar propuesta" que solo
//  cambia el estado (sin pagos).
// ============================================================

import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";
import { getBranding } from "./branding.js";
import { newShareToken, registerShare, removeShare } from "./shareIndex.js";

const FILE = "proposals.json";

export const DEFAULT_INTRO =
  "Gracias por el interés en trabajar juntos. A continuación encontrarás las opciones de colaboración, " +
  "pensadas para darle a tu marca contenido auténtico que conecta con mi audiencia real.";

function sanitizePackage(p) {
  return {
    name: String(p.name || "Paquete").slice(0, 80),
    deliverables: (Array.isArray(p.deliverables) ? p.deliverables : [])
      .map((d) => String(d).slice(0, 160))
      .filter(Boolean)
      .slice(0, 12),
    price: Math.max(0, Math.floor(Number(p.price) || 0)),
    notes: String(p.notes || "").slice(0, 400),
    recommended: !!p.recommended,
  };
}

export function getProposals(igUserId) {
  return loadJson(igUserId, FILE, []);
}

export function getProposal(igUserId, id) {
  return getProposals(igUserId).find((p) => p.id === id) || null;
}

/**
 * `metricsSnapshot` lo arma el frontend con los datos reales ya cargados:
 * { username, followersCount, avgER, erBadge, avgReach, bestFormat }
 */
export function createProposal(igUserId, payload) {
  const proposals = getProposals(igUserId);
  const shareToken = newShareToken();
  const branding = getBranding(igUserId);

  const proposal = {
    id: randomUUID(),
    client: String(payload.client || "").slice(0, 160),
    intro: String(payload.intro || DEFAULT_INTRO).slice(0, 1500),
    packages: (Array.isArray(payload.packages) ? payload.packages : []).slice(0, 3).map(sanitizePackage),
    metricsSnapshot: payload.metricsSnapshot || null,
    status: "borrador", // borrador | enviada | aceptada | rechazada
    acceptedPackage: null, // nombre del paquete elegido al aceptar
    acceptedAt: null,
    branding: { color: branding.color, agencyName: branding.agencyName, logoDataUrl: branding.logoDataUrl },
    hideWatermark: !!branding.hideWatermark,
    shareToken,
    createdAt: new Date().toISOString(),
  };

  proposals.unshift(proposal);
  saveJson(igUserId, FILE, proposals);
  registerShare(shareToken, { type: "proposal", igUserId, id: proposal.id });
  return proposal;
}

export function updateProposal(igUserId, id, patch) {
  const proposals = getProposals(igUserId);
  const i = proposals.findIndex((p) => p.id === id);
  if (i === -1) return null;
  const p = proposals[i];

  if (["borrador", "enviada", "aceptada", "rechazada"].includes(patch.status)) p.status = patch.status;
  if (typeof patch.client === "string") p.client = patch.client.slice(0, 160);
  if (typeof patch.intro === "string") p.intro = patch.intro.slice(0, 1500);
  if (Array.isArray(patch.packages)) p.packages = patch.packages.slice(0, 3).map(sanitizePackage);

  saveJson(igUserId, FILE, proposals);
  return p;
}

/** Aceptacion desde el link publico: cambia estado y registra el paquete elegido. */
export function acceptProposal(igUserId, id, packageName) {
  const proposals = getProposals(igUserId);
  const i = proposals.findIndex((p) => p.id === id);
  if (i === -1) return null;
  const p = proposals[i];
  if (p.status === "aceptada") return p; // idempotente
  p.status = "aceptada";
  p.acceptedPackage = packageName && p.packages.some((x) => x.name === packageName) ? packageName : p.packages[0]?.name || null;
  p.acceptedAt = new Date().toISOString();
  saveJson(igUserId, FILE, proposals);
  return p;
}

export function deleteProposal(igUserId, id) {
  const proposals = getProposals(igUserId);
  const found = proposals.find((p) => p.id === id);
  if (found?.shareToken) removeShare(found.shareToken);
  const next = proposals.filter((p) => p.id !== id);
  saveJson(igUserId, FILE, next);
  return next;
}
