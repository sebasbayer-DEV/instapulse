// ============================================================
//  MODULO 3 — Cuentas de cobro (Colombia primero).
//  BillingProfile: datos del emisor, se llenan una sola vez.
//  Invoice: numeracion consecutiva por usuario, estados manuales
//  (borrador/enviada/pagada) + "vencida" calculada al leer si paso
//  la fecha de vencimiento sin marcarse pagada.
// ============================================================

import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";
import { getBranding } from "./branding.js";
import { newShareToken, registerShare, removeShare } from "./shareIndex.js";
import { pesosEnLetras } from "./numeroALetras.js";
import coTemplate from "../billing/templates/co.js";

const PROFILE_FILE = "billing-profile.json";
const INVOICES_FILE = "invoices.json";

export const billingTemplate = coTemplate; // hoy solo Colombia

// ---- Perfil de facturacion (emisor) ----

export function getBillingProfile(igUserId) {
  return loadJson(igUserId, PROFILE_FILE, null);
}

export function setBillingProfile(igUserId, data) {
  const clean = {
    legalName: String(data.legalName || "").slice(0, 160),
    docType: coTemplate.docTypes.some((d) => d.value === data.docType) ? data.docType : "CC",
    docNumber: String(data.docNumber || "").slice(0, 30),
    address: String(data.address || "").slice(0, 200),
    city: String(data.city || "").slice(0, 80),
    phone: String(data.phone || "").slice(0, 40),
    email: String(data.email || "").slice(0, 120),
    bank: {
      name: String(data.bank?.name || "").slice(0, 80),
      accountType: ["ahorros", "corriente"].includes(data.bank?.accountType) ? data.bank.accountType : "ahorros",
      accountNumber: String(data.bank?.accountNumber || "").slice(0, 40),
    },
  };
  return saveJson(igUserId, PROFILE_FILE, clean);
}

// ---- Cuentas de cobro ----

// "vencida" es un estado DERIVADO: se calcula al leer, nunca se pisa
// un "pagada" manual.
function withDerivedStatus(inv) {
  if (inv.status === "enviada" && inv.dueDate && new Date(inv.dueDate) < new Date()) {
    return { ...inv, status: "vencida" };
  }
  return inv;
}

export function getInvoices(igUserId) {
  return loadJson(igUserId, INVOICES_FILE, []).map(withDerivedStatus);
}

export function getInvoice(igUserId, id) {
  return getInvoices(igUserId).find((i) => i.id === id) || null;
}

export function createInvoice(igUserId, payload) {
  const invoices = loadJson(igUserId, INVOICES_FILE, []);
  const profile = getBillingProfile(igUserId);
  if (!profile) {
    const err = new Error("Completá primero tu perfil de facturación (datos del emisor).");
    err.status = 400;
    throw err;
  }

  const amount = Math.max(0, Math.floor(Number(payload.amount) || 0));
  const retencionPct = payload.options?.retencion ? Math.min(20, Math.max(0, Number(payload.options.retencionPct) || 0)) : 0;
  const shareToken = newShareToken();
  const branding = getBranding(igUserId);

  const invoice = {
    id: randomUUID(),
    // Consecutivo por usuario: max(number)+1, robusto ante borrados.
    number: invoices.reduce((mx, i) => Math.max(mx, i.number || 0), 0) + 1,
    client: {
      name: String(payload.client?.name || "").slice(0, 160),
      doc: String(payload.client?.doc || "").slice(0, 40),
      city: String(payload.client?.city || "").slice(0, 80),
    },
    concept: String(payload.concept || "").slice(0, 600),
    amount,
    amountInWords: pesosEnLetras(amount),
    dueDate: payload.dueDate || null,
    status: "borrador", // borrador | enviada | pagada (+ vencida derivada)
    options: {
      juramentada: !!payload.options?.juramentada,
      juramentadaText: String(payload.options?.juramentadaText || coTemplate.defaultTexts.juramentada).slice(0, 1200),
      retencion: retencionPct > 0,
      retencionPct,
    },
    reportId: payload.reportId || null,
    proposalId: payload.proposalId || null,
    // Snapshot del emisor y branding al momento de crear (el PDF no
    // cambia si despues editan el perfil).
    issuer: profile,
    branding: { color: branding.color, agencyName: branding.agencyName, logoDataUrl: branding.logoDataUrl },
    hideWatermark: !!branding.hideWatermark,
    shareToken,
    createdAt: new Date().toISOString(),
  };

  invoices.unshift(invoice);
  saveJson(igUserId, INVOICES_FILE, invoices);
  registerShare(shareToken, { type: "invoice", igUserId, id: invoice.id });
  return withDerivedStatus(invoice);
}

export function updateInvoice(igUserId, id, patch) {
  const invoices = loadJson(igUserId, INVOICES_FILE, []);
  const i = invoices.findIndex((x) => x.id === id);
  if (i === -1) return null;
  const inv = invoices[i];

  if (["borrador", "enviada", "pagada"].includes(patch.status)) inv.status = patch.status;
  if (typeof patch.concept === "string") inv.concept = patch.concept.slice(0, 600);
  if (patch.dueDate !== undefined) inv.dueDate = patch.dueDate || null;
  if (patch.amount !== undefined) {
    inv.amount = Math.max(0, Math.floor(Number(patch.amount) || 0));
    inv.amountInWords = pesosEnLetras(inv.amount);
  }
  if (patch.client) {
    inv.client = {
      name: String(patch.client.name ?? inv.client.name).slice(0, 160),
      doc: String(patch.client.doc ?? inv.client.doc).slice(0, 40),
      city: String(patch.client.city ?? inv.client.city).slice(0, 80),
    };
  }

  saveJson(igUserId, INVOICES_FILE, invoices);
  return withDerivedStatus(inv);
}

/** Duplica una cuenta (cobros mensuales al mismo cliente): nuevo numero, estado borrador, fecha hoy. */
export function duplicateInvoice(igUserId, id) {
  const source = getInvoice(igUserId, id);
  if (!source) return null;
  return createInvoice(igUserId, {
    client: source.client,
    concept: source.concept,
    amount: source.amount,
    dueDate: null,
    options: { ...source.options, retencionPct: source.options.retencionPct },
    reportId: source.reportId,
  });
}

export function deleteInvoice(igUserId, id) {
  const invoices = loadJson(igUserId, INVOICES_FILE, []);
  const found = invoices.find((x) => x.id === id);
  if (found?.shareToken) removeShare(found.shareToken);
  const next = invoices.filter((x) => x.id !== id);
  saveJson(igUserId, INVOICES_FILE, next);
  return next.map(withDerivedStatus);
}
