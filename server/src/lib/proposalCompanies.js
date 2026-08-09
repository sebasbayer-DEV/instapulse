// Empresas emisoras: cada una es la carpeta que contiene sus cotizaciones, su
// catalogo de servicios, su identidad visual, sus textos y su configuracion de
// envio. Una cotizacion siempre pertenece a una.
import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";

const FILE = "proposal-companies.json";
const DEFAULT_COVER = "Hola,\n\nGracias por la oportunidad de presentar esta propuesta. Hemos preparado una solución alineada con sus objetivos, con un alcance claro, entregables medibles y condiciones transparentes.\n\nEsperamos poder acompañarlos en este proyecto.";
const DEFAULT_TERMS = "Vigencia de la cotización: 30 días. Los valores no incluyen impuestos ni costos de terceros, salvo que se indique expresamente.";
const DEFAULT_CLOSING = "Gracias por su tiempo y por considerar esta propuesta. Quedamos atentos a cualquier ajuste que necesiten.";
const FONTS = ["inter", "georgia", "arial"];

/**
 * Valores por defecto para compartir y enviar las cotizaciones de esta
 * empresa. Se copian a cada cotizacion nueva; cambiarlos aca no toca las ya
 * creadas.
 */
function cleanSendConfig(data = {}, base = {}) {
  const pick = (k, fallback) => (data[k] === undefined ? (base[k] === undefined ? fallback : base[k]) : data[k]);
  return {
    allowLink: !!pick("allowLink", true),
    attachPdf: !!pick("attachPdf", true),
    includeLink: !!pick("includeLink", true),
    requestReadReceipt: !!pick("requestReadReceipt", false),
    // 0 = el enlace no expira solo.
    defaultExpiryDays: Math.min(365, Math.max(0, Number(pick("defaultExpiryDays", 30)) || 0)),
    fromName: String(pick("fromName", "")).slice(0, 140),
    replyTo: String(pick("replyTo", "")).slice(0, 160),
    subjectTemplate: String(pick("subjectTemplate", "{documento} — {empresa}")).slice(0, 200),
    messageTemplate: String(pick("messageTemplate", "Hola {cliente},\n\nTe compartimos la propuesta que preparamos. Cualquier duda quedamos atentos.\n\n{empresa}")).slice(0, 4000),
  };
}

function clean(data = {}, base = {}) {
  return {
    name: String(data.name ?? base.name ?? "").slice(0, 160),
    legalName: String(data.legalName ?? base.legalName ?? "").slice(0, 180),
    taxId: String(data.taxId ?? base.taxId ?? "").slice(0, 60),
    address: String(data.address ?? base.address ?? "").slice(0, 220),
    city: String(data.city ?? base.city ?? "").slice(0, 100),
    country: String(data.country ?? base.country ?? "Colombia").slice(0, 80),
    phone: String(data.phone ?? base.phone ?? "").slice(0, 80),
    email: String(data.email ?? base.email ?? "").slice(0, 160),
    website: String(data.website ?? base.website ?? "").slice(0, 180),
    signerName: String(data.signerName ?? base.signerName ?? "").slice(0, 140),
    signerRole: String(data.signerRole ?? base.signerRole ?? "").slice(0, 120),
    color: /^#[0-9a-f]{6}$/i.test(data.color || "") ? data.color : (base.color || "#202124"),
    secondaryColor: /^#[0-9a-f]{6}$/i.test(data.secondaryColor || "") ? data.secondaryColor : (base.secondaryColor || "#64748b"),
    fontFamily: FONTS.includes(data.fontFamily) ? data.fontFamily : (base.fontFamily || "inter"),
    logoDataUrl: data.logoDataUrl === null ? null : validImage(data.logoDataUrl) ? data.logoDataUrl : (base.logoDataUrl || null),
    signatureDataUrl: data.signatureDataUrl === null ? null : validImage(data.signatureDataUrl) ? data.signatureDataUrl : (base.signatureDataUrl || null),
    coverImageDataUrl: data.coverImageDataUrl === null ? null : validImage(data.coverImageDataUrl) ? data.coverImageDataUrl : (base.coverImageDataUrl || null),
    coverText: String(data.coverText ?? base.coverText ?? DEFAULT_COVER).slice(0, 6000),
    defaultTerms: String(data.defaultTerms ?? base.defaultTerms ?? DEFAULT_TERMS).slice(0, 6000),
    closingText: String(data.closingText ?? base.closingText ?? DEFAULT_CLOSING).slice(0, 3000),
    defaultLanguage: (data.defaultLanguage ?? base.defaultLanguage) === "en" ? "en" : "es",
    status: (data.status ?? base.status) === "inactiva" ? "inactiva" : "activa",
    sendConfig: cleanSendConfig(data.sendConfig || {}, base.sendConfig || {}),
  };
}

function validImage(value) {
  return typeof value === "string" && value.startsWith("data:image/") && value.length < 1_400_000;
}

export function getProposalCompanies(userId) { return loadJson(userId, FILE, []); }

export function getProposalCompany(userId, id) {
  return getProposalCompanies(userId).find((x) => x.id === id) || null;
}

export function createProposalCompany(userId, data) {
  const value = clean(data);
  if (!value.name.trim()) { const e = new Error("La empresa necesita un nombre."); e.status = 400; throw e; }
  const list = getProposalCompanies(userId);
  const now = new Date().toISOString();
  const company = { id: randomUUID(), ...value, createdAt: now, updatedAt: now };
  list.unshift(company); saveJson(userId, FILE, list); return company;
}

export function updateProposalCompany(userId, id, patch) {
  const list = getProposalCompanies(userId); const i = list.findIndex((x) => x.id === id);
  if (i < 0) return null;
  list[i] = { ...list[i], ...clean(patch, list[i]), updatedAt: new Date().toISOString() };
  saveJson(userId, FILE, list); return list[i];
}

export function deleteProposalCompany(userId, id) {
  const next = getProposalCompanies(userId).filter((x) => x.id !== id); saveJson(userId, FILE, next); return next;
}
