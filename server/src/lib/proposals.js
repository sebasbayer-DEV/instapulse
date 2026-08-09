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
import { getProposalCompanies } from "./proposalCompanies.js";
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

function sanitizeItem(x) {
  return {
    name: String(x.name || "Servicio").slice(0, 160), description: String(x.description || "").slice(0, 1000),
    quantity: Math.max(0, Number(x.quantity) || 0), unit: String(x.unit || "unidad").slice(0, 40),
    unitPrice: Math.max(0, Number(x.unitPrice) || 0), months: Math.min(60, Math.max(1, Number(x.months) || 1)),
    priceOptions: (Array.isArray(x.priceOptions) ? x.priceOptions : []).slice(0, 20).map((o) => ({
      label: String(o.label || "Opción").slice(0, 120), description: String(o.description || "").slice(0, 600),
      quantity: Math.max(1, Number(o.quantity) || 1), unitPrice: Math.max(0, Number(o.unitPrice ?? o.priceCop ?? o.price ?? 0) || 0),
      priceCop: Math.max(0, Number(o.priceCop ?? o.price ?? o.unitPrice ?? 0) || 0),
    })),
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
  const issuer = getProposalCompanies(igUserId).find((x) => x.id === payload.issuerCompanyId);
  const branding = getBranding(igUserId);

  const proposal = {
    id: randomUUID(),
    client: String(payload.client || payload.clientData?.name || "").slice(0, 160),
    clientData: { name: String(payload.clientData?.name || payload.client || "").slice(0,160), taxId: String(payload.clientData?.taxId || "").slice(0,60), contactName: String(payload.clientData?.contactName || "").slice(0,140), email: String(payload.clientData?.email || "").slice(0,160), address: String(payload.clientData?.address || "").slice(0,220), city: String(payload.clientData?.city || "").slice(0,100) },
    intro: String(payload.intro || DEFAULT_INTRO).slice(0, 1500),
    title: String(payload.title || "Propuesta comercial").slice(0,180),
    language: payload.language === "en" ? "en" : "es",
    pricingType: payload.pricingType === "hourly" ? "hourly" : "fixed",
    items: (Array.isArray(payload.items) ? payload.items : []).slice(0, 40).map(sanitizeItem),
    terms: String(payload.terms || issuer?.defaultTerms || "").slice(0,6000),
    validityDays: Math.min(365, Math.max(1, Number(payload.validityDays) || 30)),
    // Descuento en valor absoluto e impuesto en % — el documento los resta/suma
    // sobre el subtotal de las secciones (ver proposalTotals en lib/money.js).
    discount: Math.max(0, Number(payload.discount) || 0),
    taxRate: Math.min(100, Math.max(0, Number(payload.taxRate) || 0)),
    currency: ["COP","USD","EUR"].includes(payload.currency) ? payload.currency : "COP",
    currencyDisplay: ["cop", "usd", "both"].includes(payload.currencyDisplay) ? payload.currencyDisplay : "cop",
    primaryCurrency: payload.primaryCurrency === "USD" ? "USD" : "COP",
    trm: Math.max(1, Number(payload.trm) || 1),
    trmDate: String(payload.trmDate || "").slice(0, 40),
    packages: (Array.isArray(payload.packages) ? payload.packages : []).slice(0, 3).map(sanitizePackage),
    metricsSnapshot: payload.metricsSnapshot || null,
    status: "borrador", // borrador | enviada | aceptada | rechazada
    acceptedPackage: null, // nombre del paquete elegido al aceptar
    acceptedAt: null,
    issuerCompanyId: issuer?.id || null,
    issuer: issuer ? { ...issuer } : null,
    branding: issuer ? { color: issuer.color, agencyName: issuer.name, logoDataUrl: issuer.logoDataUrl } : { color: branding.color, agencyName: branding.agencyName, logoDataUrl: branding.logoDataUrl },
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
  if (typeof patch.title === "string") p.title = patch.title.slice(0,180);
  if (patch.language === "es" || patch.language === "en") p.language = patch.language;
  if (patch.pricingType === "fixed" || patch.pricingType === "hourly") p.pricingType = patch.pricingType;
  if (Array.isArray(patch.items)) p.items = patch.items.slice(0,40).map(sanitizeItem);
  if (typeof patch.terms === "string") p.terms = patch.terms.slice(0,6000);
  if (Number(patch.validityDays) > 0) p.validityDays = Math.min(365, Math.max(1, Number(patch.validityDays)));
  if (patch.discount !== undefined) p.discount = Math.max(0, Number(patch.discount) || 0);
  if (patch.taxRate !== undefined) p.taxRate = Math.min(100, Math.max(0, Number(patch.taxRate) || 0));
  if (["cop", "usd", "both"].includes(patch.currencyDisplay)) p.currencyDisplay = patch.currencyDisplay;
  if (patch.primaryCurrency === "COP" || patch.primaryCurrency === "USD") p.primaryCurrency = patch.primaryCurrency;
  if (Number(patch.trm) > 0) p.trm = Number(patch.trm);
  if (typeof patch.trmDate === "string") p.trmDate = patch.trmDate.slice(0,40);
  if (patch.clientData) { p.clientData = { ...(p.clientData || {}), ...patch.clientData }; p.client = String(p.clientData.name || p.client).slice(0,160); }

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
