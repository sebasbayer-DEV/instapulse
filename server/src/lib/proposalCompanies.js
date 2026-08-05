import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";

const FILE = "proposal-companies.json";
const DEFAULT_COVER = "Hola,\n\nGracias por la oportunidad de presentar esta propuesta. Hemos preparado una solución alineada con sus objetivos, con un alcance claro, entregables medibles y condiciones transparentes.\n\nEsperamos poder acompañarlos en este proyecto.";

function clean(data = {}, base = {}) {
  return {
    name: String(data.name ?? base.name ?? "").slice(0, 160),
    legalName: String(data.legalName ?? base.legalName ?? "").slice(0, 180),
    taxId: String(data.taxId ?? base.taxId ?? "").slice(0, 60),
    address: String(data.address ?? base.address ?? "").slice(0, 220),
    city: String(data.city ?? base.city ?? "").slice(0, 100),
    phone: String(data.phone ?? base.phone ?? "").slice(0, 80),
    email: String(data.email ?? base.email ?? "").slice(0, 160),
    website: String(data.website ?? base.website ?? "").slice(0, 180),
    signerName: String(data.signerName ?? base.signerName ?? "").slice(0, 140),
    signerRole: String(data.signerRole ?? base.signerRole ?? "").slice(0, 120),
    color: /^#[0-9a-f]{6}$/i.test(data.color || "") ? data.color : (base.color || "#202124"),
    secondaryColor: /^#[0-9a-f]{6}$/i.test(data.secondaryColor || "") ? data.secondaryColor : (base.secondaryColor || "#64748b"),
    logoDataUrl: data.logoDataUrl === null ? null : validImage(data.logoDataUrl) ? data.logoDataUrl : (base.logoDataUrl || null),
    signatureDataUrl: data.signatureDataUrl === null ? null : validImage(data.signatureDataUrl) ? data.signatureDataUrl : (base.signatureDataUrl || null),
    coverText: String(data.coverText ?? base.coverText ?? DEFAULT_COVER).slice(0, 6000),
    defaultTerms: String(data.defaultTerms ?? base.defaultTerms ?? "Vigencia de la cotización: 30 días. Los valores no incluyen impuestos ni costos de terceros, salvo que se indique expresamente.").slice(0, 6000),
  };
}

function validImage(value) {
  return typeof value === "string" && value.startsWith("data:image/") && value.length < 1_400_000;
}

export function getProposalCompanies(userId) { return loadJson(userId, FILE, []); }
export function createProposalCompany(userId, data) {
  const value = clean(data);
  if (!value.name.trim()) { const e = new Error("La empresa necesita un nombre."); e.status = 400; throw e; }
  const list = getProposalCompanies(userId);
  const company = { id: randomUUID(), ...value, createdAt: new Date().toISOString() };
  list.unshift(company); saveJson(userId, FILE, list); return company;
}
export function updateProposalCompany(userId, id, patch) {
  const list = getProposalCompanies(userId); const i = list.findIndex((x) => x.id === id);
  if (i < 0) return null;
  list[i] = { ...list[i], ...clean(patch, list[i]) }; saveJson(userId, FILE, list); return list[i];
}
export function deleteProposalCompany(userId, id) {
  const next = getProposalCompanies(userId).filter((x) => x.id !== id); saveJson(userId, FILE, next); return next;
}
