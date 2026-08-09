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
    // Costo interno del bloque: nunca sale en el documento, solo alimenta el
    // margen que se muestra en el editor.
    cost: Math.max(0, Number(x.cost) || 0),
    // De que servicio del catalogo salio este bloque. Solo sirve para contar
    // "usado en N cotizaciones"; el contenido ya es una copia independiente.
    sourceServiceId: x.sourceServiceId ? String(x.sourceServiceId).slice(0, 60) : null,
    priceOptions: (Array.isArray(x.priceOptions) ? x.priceOptions : []).slice(0, 20).map((o) => ({
      label: String(o.label || "Opción").slice(0, 120), description: String(o.description || "").slice(0, 600),
      quantity: Math.max(1, Number(o.quantity) || 1), unitPrice: Math.max(0, Number(o.unitPrice ?? o.priceCop ?? o.price ?? 0) || 0),
      priceCop: Math.max(0, Number(o.priceCop ?? o.price ?? o.unitPrice ?? 0) || 0),
    })),
  };
}

/**
 * Estados de una cotizacion. "aceptada" conserva ese nombre interno aunque la
 * interfaz la llame "Aprobada": es el valor que ya escribieron las propuestas
 * existentes y el que graba la aceptacion desde el link publico. Renombrarlo
 * romperia ambos sin ganar nada.
 */
export const PROPOSAL_STATUSES = ["borrador", "revision", "enviada", "vista", "aceptada", "rechazada", "vencida"];

const PAYMENT_MODES = ["anticipado", "mitades", "mensual", "personalizado"];

/** Hitos de pago: se normalizan a 1-6 filas con etiqueta y porcentaje. */
function sanitizePaymentPlan(p) {
  const mode = PAYMENT_MODES.includes(p?.mode) ? p.mode : "mitades";
  const milestones = (Array.isArray(p?.milestones) ? p.milestones : []).slice(0, 6).map((m) => ({
    label: String(m.label || "Hito").slice(0, 120),
    percent: Math.min(100, Math.max(0, Number(m.percent) || 0)),
  }));
  return { mode, milestones };
}

/** Cómo se entrega el documento final (nombre, formato, extras). */
function sanitizeDelivery(d) {
  return {
    docName: String(d?.docName || "").slice(0, 180),
    format: d?.format === "docx" ? "docx" : "pdf",
    attachBreakdown: !!d?.attachBreakdown,
    includeCover: !!d?.includeCover,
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
    // Descuento e impuesto, ambos en % — el documento los resta/suma sobre el
    // subtotal de las secciones (ver proposalTotals en lib/money.js).
    discountPercent: Math.min(100, Math.max(0, Number(payload.discountPercent) || 0)),
    taxRate: Math.min(100, Math.max(0, Number(payload.taxRate) || 0)),
    pricesIncludeTax: !!payload.pricesIncludeTax,
    // Condiciones comerciales del paso 3.
    docType: String(payload.docType || "Propuesta comercial").slice(0, 80),
    startDate: String(payload.startDate || "").slice(0, 40),
    durationMonths: Math.min(120, Math.max(0, Number(payload.durationMonths) || 0)),
    paymentPlan: sanitizePaymentPlan(payload.paymentPlan),
    internalNotes: String(payload.internalNotes || "").slice(0, 4000),
    delivery: sanitizeDelivery(payload.delivery),
    currency: ["COP","USD","EUR"].includes(payload.currency) ? payload.currency : "COP",
    currencyDisplay: ["cop", "usd", "both"].includes(payload.currencyDisplay) ? payload.currencyDisplay : "cop",
    primaryCurrency: payload.primaryCurrency === "USD" ? "USD" : "COP",
    trm: Math.max(1, Number(payload.trm) || 1),
    trmDate: String(payload.trmDate || "").slice(0, 40),
    packages: (Array.isArray(payload.packages) ? payload.packages : []).slice(0, 3).map(sanitizePackage),
    metricsSnapshot: payload.metricsSnapshot || null,
    status: "borrador", // ver PROPOSAL_STATUSES
    archived: false,
    acceptedPackage: null, // nombre del paquete elegido al aceptar
    acceptedAt: null,
    sentAt: null,
    viewedAt: null,
    // Vigencia del link publico. La expiracion por defecto sale de la empresa.
    link: {
      enabled: issuer?.sendConfig?.allowLink !== false,
      expiresAt: Number(issuer?.sendConfig?.defaultExpiryDays) > 0
        ? new Date(Date.now() + Number(issuer.sendConfig.defaultExpiryDays) * 86400000).toISOString()
        : null,
    },
    history: [],
    issuerCompanyId: issuer?.id || null,
    issuer: issuer ? { ...issuer } : null,
    branding: issuer ? { color: issuer.color, agencyName: issuer.name, logoDataUrl: issuer.logoDataUrl } : { color: branding.color, agencyName: branding.agencyName, logoDataUrl: branding.logoDataUrl },
    hideWatermark: !!branding.hideWatermark,
    shareToken,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  proposals.unshift(proposal);
  saveJson(igUserId, FILE, proposals);
  registerShare(shareToken, { type: "proposal", igUserId, id: proposal.id, expiresAt: proposal.link.expiresAt, revoked: !proposal.link.enabled });
  return proposal;
}

export function updateProposal(igUserId, id, patch) {
  const proposals = getProposals(igUserId);
  const i = proposals.findIndex((p) => p.id === id);
  if (i === -1) return null;
  const p = proposals[i];

  if (PROPOSAL_STATUSES.includes(patch.status)) p.status = patch.status;
  if (patch.archived !== undefined) p.archived = !!patch.archived;
  if (typeof patch.client === "string") p.client = patch.client.slice(0, 160);
  if (typeof patch.intro === "string") p.intro = patch.intro.slice(0, 1500);
  if (Array.isArray(patch.packages)) p.packages = patch.packages.slice(0, 3).map(sanitizePackage);
  if (typeof patch.title === "string") p.title = patch.title.slice(0,180);
  if (patch.language === "es" || patch.language === "en") p.language = patch.language;
  if (patch.pricingType === "fixed" || patch.pricingType === "hourly") p.pricingType = patch.pricingType;
  if (Array.isArray(patch.items)) p.items = patch.items.slice(0,40).map(sanitizeItem);
  if (typeof patch.terms === "string") p.terms = patch.terms.slice(0,6000);
  if (Number(patch.validityDays) > 0) p.validityDays = Math.min(365, Math.max(1, Number(patch.validityDays)));
  if (patch.discountPercent !== undefined) p.discountPercent = Math.min(100, Math.max(0, Number(patch.discountPercent) || 0));
  if (patch.taxRate !== undefined) p.taxRate = Math.min(100, Math.max(0, Number(patch.taxRate) || 0));
  if (patch.pricesIncludeTax !== undefined) p.pricesIncludeTax = !!patch.pricesIncludeTax;
  if (typeof patch.docType === "string") p.docType = patch.docType.slice(0, 80);
  if (typeof patch.startDate === "string") p.startDate = patch.startDate.slice(0, 40);
  if (patch.durationMonths !== undefined) p.durationMonths = Math.min(120, Math.max(0, Number(patch.durationMonths) || 0));
  if (patch.paymentPlan) p.paymentPlan = sanitizePaymentPlan(patch.paymentPlan);
  if (typeof patch.internalNotes === "string") p.internalNotes = patch.internalNotes.slice(0, 4000);
  if (patch.delivery) p.delivery = sanitizeDelivery(patch.delivery);
  if (["cop", "usd", "both"].includes(patch.currencyDisplay)) p.currencyDisplay = patch.currencyDisplay;
  if (patch.primaryCurrency === "COP" || patch.primaryCurrency === "USD") p.primaryCurrency = patch.primaryCurrency;
  if (Number(patch.trm) > 0) p.trm = Number(patch.trm);
  if (typeof patch.trmDate === "string") p.trmDate = patch.trmDate.slice(0,40);
  if (patch.clientData) { p.clientData = { ...(p.clientData || {}), ...patch.clientData }; p.client = String(p.clientData.name || p.client).slice(0,160); }
  // Cambiar de empresa emisora despues de crear la cotizacion: la identidad
  // viaja embebida en la propuesta, asi que hay que reescribir issuer y branding.
  if (typeof patch.issuerCompanyId === "string" && patch.issuerCompanyId !== p.issuerCompanyId) {
    const issuer = getProposalCompanies(igUserId).find((x) => x.id === patch.issuerCompanyId);
    if (issuer) {
      p.issuerCompanyId = issuer.id;
      p.issuer = { ...issuer };
      p.branding = { color: issuer.color, agencyName: issuer.name, logoDataUrl: issuer.logoDataUrl };
    }
  }

  p.updatedAt = new Date().toISOString();
  saveJson(igUserId, FILE, proposals);
  return p;
}

/**
 * Copia independiente de una cotizacion. Conserva empresa emisora, servicios,
 * condiciones e identidad; estrena token propio y vuelve a borrador. El
 * original no se toca: la copia se arma sobre un objeto nuevo, nunca sobre la
 * referencia guardada.
 */
export function duplicateProposal(igUserId, id) {
  const proposals = getProposals(igUserId);
  const source = proposals.find((p) => p.id === id);
  if (!source) return null;

  const shareToken = newShareToken();
  const now = new Date().toISOString();
  const copy = {
    ...structuredClone(source),
    id: randomUUID(),
    title: `${source.title || "Propuesta"} (copia)`.slice(0, 180),
    status: "borrador",
    archived: false,
    acceptedPackage: null,
    acceptedAt: null,
    sentAt: null,
    viewedAt: null,
    shareToken,
    history: [],
    createdAt: now,
    updatedAt: now,
  };

  proposals.unshift(copy);
  saveJson(igUserId, FILE, proposals);
  registerShare(shareToken, { type: "proposal", igUserId, id: copy.id, expiresAt: copy.link?.expiresAt || null, revoked: copy.link?.enabled === false });
  return copy;
}

/**
 * Version de la propuesta que puede ver el cliente por el link publico. Sin
 * esto se filtraban las notas internas y el costo de cada bloque —- justamente
 * lo que no debe ver quien recibe la cotizacion.
 */
export function publicProposal(p) {
  if (!p) return p;
  const { internalNotes, ...rest } = p;
  return {
    ...rest,
    items: (p.items || []).map(({ cost, ...item }) => item),
  };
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
  p.updatedAt = p.acceptedAt;
  saveJson(igUserId, FILE, proposals);
  return p;
}

/** Queda registrado el envio y la cotizacion pasa a "enviada". */
export function markProposalSent(igUserId, id, to) {
  const proposals = getProposals(igUserId);
  const p = proposals.find((x) => x.id === id);
  if (!p) return null;
  p.sentAt = new Date().toISOString();
  p.updatedAt = p.sentAt;
  // Una propuesta ya aprobada o rechazada no vuelve a "enviada" por reenviarla.
  if (["borrador", "revision", "enviada", "vista"].includes(p.status)) p.status = "enviada";
  p.history = [...(p.history || []), { at: p.sentAt, type: "enviada", detail: String(to || "").slice(0, 300) }].slice(-50);
  saveJson(igUserId, FILE, proposals);
  return p;
}

/** Deja constancia de una accion sobre la cotizacion (link, apertura, envio). */
export function addProposalEvent(igUserId, id, type, detail = "") {
  const proposals = getProposals(igUserId);
  const p = proposals.find((x) => x.id === id);
  if (!p) return null;
  p.history = [...(p.history || []), { at: new Date().toISOString(), type, detail: String(detail).slice(0, 300) }].slice(-50);
  saveJson(igUserId, FILE, proposals);
  return p;
}

/**
 * Enciende, apaga o renueva el link publico. Rotar el token invalida el
 * anterior: quien lo tenga deja de entrar, que es el punto de revocarlo.
 */
export function setProposalLink(igUserId, id, { enabled, expiresAt, rotate } = {}) {
  const proposals = getProposals(igUserId);
  const p = proposals.find((x) => x.id === id);
  if (!p) return null;

  if (rotate) {
    if (p.shareToken) removeShare(p.shareToken);
    p.shareToken = newShareToken();
  }
  const link = { ...(p.link || { enabled: true, expiresAt: null }) };
  if (enabled !== undefined) link.enabled = !!enabled;
  if (expiresAt !== undefined) link.expiresAt = expiresAt || null;
  p.link = link;

  registerShare(p.shareToken, { type: "proposal", igUserId, id: p.id, expiresAt: link.expiresAt, revoked: !link.enabled });
  p.updatedAt = new Date().toISOString();
  p.history = [...(p.history || []), { at: p.updatedAt, type: rotate ? "link_rotado" : link.enabled ? "link_activado" : "link_desactivado", detail: link.expiresAt ? `expira ${link.expiresAt}` : "" }].slice(-50);
  saveJson(igUserId, FILE, proposals);
  return p;
}

/** El cliente abrio el link: se registra la primera vez y pasa a "vista". */
export function markProposalViewed(igUserId, id) {
  const proposals = getProposals(igUserId);
  const p = proposals.find((x) => x.id === id);
  if (!p) return null;
  if (p.viewedAt) return p; // solo interesa la primera apertura
  p.viewedAt = new Date().toISOString();
  // Vale para cualquier cotizacion todavia abierta, no solo las enviadas desde
  // aca: el link tambien se comparte a mano, y si el cliente ya la abrio, se
  // abrio. Una cotizacion cerrada (aprobada, rechazada, vencida) no vuelve atras.
  if (["borrador", "revision", "enviada"].includes(p.status)) p.status = "vista";
  p.updatedAt = p.viewedAt;
  p.history = [...(p.history || []), { at: p.viewedAt, type: "vista", detail: "el cliente abrió el enlace" }].slice(-50);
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
