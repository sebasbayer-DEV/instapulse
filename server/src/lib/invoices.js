// ============================================================
//  MODULO 3 — Cuentas de cobro (Colombia primero).
//  BillingProfile: datos del emisor (vos), se llenan una sola vez.
//  Company: la empresa cliente a la que se le cobra (ver companies.js).
//  Invoice: numeracion consecutiva por usuario, estados manuales
//  (borrador/enviada/pagada) + "vencida" calculada al leer si paso
//  la fecha de vencimiento sin marcarse pagada.
//
//  Una cuenta de cobro se crea contra una empresa (companyId) y de ahi
//  saca cliente, retencion, juramentada y plazo — por eso el formulario
//  solo pide concepto y monto.
// ============================================================

import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";
import { getBranding } from "./branding.js";
import { getCompany } from "./companies.js";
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
  if (data.signatureDataUrl === null) {
    clean.signatureDataUrl = null;
  } else if (typeof data.signatureDataUrl === "string" && data.signatureDataUrl.startsWith("data:image/") && data.signatureDataUrl.length < 700_000) {
    clean.signatureDataUrl = data.signatureDataUrl;
  }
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

// Fecha de vencimiento a partir del plazo pactado con la empresa.
// dueDays = 0 significa "a la vista": sin fecha limite.
function dueDateFrom(dueDays) {
  if (!dueDays) return null;
  const d = new Date();
  d.setDate(d.getDate() + dueDays);
  return d.toISOString();
}

export function createInvoice(igUserId, payload) {
  const invoices = loadJson(igUserId, INVOICES_FILE, []);
  const profile = getBillingProfile(igUserId);
  if (!profile) {
    const err = new Error("Completá primero tus datos en “Mi documentación” (datos del emisor).");
    err.status = 400;
    throw err;
  }

  const company = getCompany(igUserId, payload.companyId);
  if (!company) {
    const err = new Error("Elegí la empresa a la que le vas a cobrar.");
    err.status = 400;
    throw err;
  }

  const amount = Math.max(0, Math.floor(Number(payload.amount) || 0));
  // Retencion y juramentada salen de la relacion con la empresa; el
  // payload solo las pisa si vienen explicitas (ej. al duplicar).
  const opts = payload.options || {};
  const retencion = opts.retencion !== undefined ? !!opts.retencion : !!company.defaults?.retencion;
  const rawPct = opts.retencionPct !== undefined ? opts.retencionPct : company.defaults?.retencionPct;
  const retencionPct = retencion ? Math.min(20, Math.max(0, Number(rawPct) || 0)) : 0;
  const juramentada = opts.juramentada !== undefined ? !!opts.juramentada : !!company.defaults?.juramentada;
  const shareToken = newShareToken();
  const branding = getBranding(igUserId);

  const invoice = {
    id: randomUUID(),
    // Consecutivo GLOBAL por usuario (no por empresa): max(number)+1,
    // robusto ante borrados. Es lo habitual en Colombia — el consecutivo
    // es del emisor, no de la relacion con cada cliente.
    number: invoices.reduce((mx, i) => Math.max(mx, i.number || 0), 0) + 1,
    companyId: company.id,
    // Snapshot del cliente: la cuenta ya emitida no cambia si despues
    // editan o borran la empresa.
    client: { name: company.name, doc: company.doc, city: company.city },
    concept: String(payload.concept || "").slice(0, 600),
    amount,
    amountInWords: pesosEnLetras(amount),
    // La fecha se calcula sola: hoy + el plazo de la empresa.
    dueDate: payload.dueDate !== undefined ? payload.dueDate : dueDateFrom(company.defaults?.dueDays),
    status: "borrador", // borrador | enviada | pagada (+ vencida derivada)
    options: {
      juramentada,
      juramentadaText: String(opts.juramentadaText || coTemplate.defaultTexts.juramentada).slice(0, 1200),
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
    // Trazabilidad: bitacora append-only de todo lo que le pasa a la
    // cuenta. Hoy registra creada/enviada; cuando exista el lado que
    // recibe y aprueba, le suma vista/aprobada/rechazada/pagada sin
    // cambiar de forma.
    events: [{ at: new Date().toISOString(), type: "creada", actor: "vos", note: null }],
    createdAt: new Date().toISOString(),
  };

  invoices.unshift(invoice);
  saveJson(igUserId, INVOICES_FILE, invoices);
  registerShare(shareToken, { type: "invoice", igUserId, id: invoice.id });
  return withDerivedStatus(invoice);
}

/** Agrega un evento a la bitacora de la cuenta (trazabilidad). */
export function addInvoiceEvent(igUserId, id, event) {
  const invoices = loadJson(igUserId, INVOICES_FILE, []);
  const inv = invoices.find((x) => x.id === id);
  if (!inv) return null;
  inv.events = inv.events || [];
  inv.events.push({
    at: new Date().toISOString(),
    type: String(event.type || "nota"),
    actor: String(event.actor || "vos").slice(0, 120),
    note: event.note ? String(event.note).slice(0, 300) : null,
  });
  saveJson(igUserId, INVOICES_FILE, invoices);
  return withDerivedStatus(inv);
}

/** Marca la cuenta como enviada y deja constancia de a quien y cuando. */
export function markInvoiceSent(igUserId, id, to) {
  const invoices = loadJson(igUserId, INVOICES_FILE, []);
  const inv = invoices.find((x) => x.id === id);
  if (!inv) return null;
  // Una cuenta ya pagada no vuelve atras a "enviada" por reenviar el PDF.
  if (inv.status === "borrador") inv.status = "enviada";
  inv.sentAt = new Date().toISOString();
  inv.sentTo = String(to || "").slice(0, 160);
  inv.events = inv.events || [];
  inv.events.push({ at: inv.sentAt, type: "enviada", actor: "vos", note: `Por correo a ${inv.sentTo}` });
  saveJson(igUserId, INVOICES_FILE, invoices);
  return withDerivedStatus(inv);
}

export function updateInvoice(igUserId, id, patch) {
  const invoices = loadJson(igUserId, INVOICES_FILE, []);
  const i = invoices.findIndex((x) => x.id === id);
  if (i === -1) return null;
  const inv = invoices[i];

  if (["borrador", "enviada", "pagada"].includes(patch.status) && patch.status !== inv.status) {
    inv.status = patch.status;
    inv.events = inv.events || [];
    inv.events.push({ at: new Date().toISOString(), type: patch.status, actor: "vos", note: "Estado cambiado a mano" });
  }
  if (typeof patch.concept === "string") inv.concept = patch.concept.slice(0, 600);
  if (patch.dueDate !== undefined) inv.dueDate = patch.dueDate || null;
  if (patch.amount !== undefined) {
    inv.amount = Math.max(0, Math.floor(Number(patch.amount) || 0));
    inv.amountInWords = pesosEnLetras(inv.amount);
  }
  // El cliente ya no se edita suelto: es el snapshot de la empresa al
  // momento de emitir. Para cambiarlo se edita la empresa y se emite una
  // cuenta nueva — una ya emitida no deberia mutar de destinatario.

  saveJson(igUserId, INVOICES_FILE, invoices);
  return withDerivedStatus(inv);
}

/** Duplica una cuenta (cobros mensuales a la misma empresa): nuevo numero, estado borrador, fecha y vencimiento recalculados hoy. */
export function duplicateInvoice(igUserId, id) {
  const source = getInvoice(igUserId, id);
  if (!source) return null;
  return createInvoice(igUserId, {
    companyId: source.companyId,
    concept: source.concept,
    amount: source.amount,
    // dueDate se omite a proposito: se recalcula desde el plazo de la
    // empresa contando a partir de hoy, no se hereda el vencimiento viejo.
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
