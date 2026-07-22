// ============================================================
//  Empresas cliente: a quien le mando las cuentas de cobro.
//  Guardan los datos que antes se retipeaban en cada cuenta
//  (razon social, NIT, ciudad) + los defaults de esa relacion
//  comercial (retencion, plazo de pago, concepto habitual), asi
//  crear una cuenta nueva es solo escribir concepto y monto.
//
//  Ojo: la empresa es el CLIENTE. El emisor (vos) sigue siendo
//  uno solo y vive en billing-profile.json (ver invoices.js).
// ============================================================

import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";

const FILE = "companies.json";

// Plazo de pago por defecto en Colombia cuando no se pacta otro.
const DEFAULT_DUE_DAYS = 30;

function sanitizeDefaults(d = {}) {
  const retencionPct = Math.min(20, Math.max(0, Number(d.retencionPct) || 0));
  return {
    concept: String(d.concept || "").slice(0, 600),
    retencion: !!d.retencion && retencionPct > 0,
    retencionPct,
    juramentada: !!d.juramentada,
    // 0 = sin fecha de vencimiento (se cobra a la vista).
    dueDays: Math.min(365, Math.max(0, Number.isFinite(Number(d.dueDays)) ? Number(d.dueDays) : DEFAULT_DUE_DAYS)),
  };
}

function sanitize(data, base = {}) {
  return {
    name: String(data.name ?? base.name ?? "").slice(0, 160),
    doc: String(data.doc ?? base.doc ?? "").slice(0, 40),
    city: String(data.city ?? base.city ?? "").slice(0, 80),
    email: String(data.email ?? base.email ?? "").slice(0, 120),
    contactName: String(data.contactName ?? base.contactName ?? "").slice(0, 120),
    defaults: sanitizeDefaults(data.defaults ?? base.defaults),
  };
}

export function getCompanies(igUserId) {
  return loadJson(igUserId, FILE, []);
}

export function getCompany(igUserId, id) {
  return getCompanies(igUserId).find((c) => c.id === id) || null;
}

export function createCompany(igUserId, data) {
  const clean = sanitize(data || {});
  if (!clean.name.trim()) {
    const err = new Error("La empresa necesita al menos un nombre o razón social.");
    err.status = 400;
    throw err;
  }
  const companies = getCompanies(igUserId);
  const company = { id: randomUUID(), ...clean, createdAt: new Date().toISOString() };
  companies.unshift(company);
  saveJson(igUserId, FILE, companies);
  return company;
}

export function updateCompany(igUserId, id, patch) {
  const companies = getCompanies(igUserId);
  const i = companies.findIndex((c) => c.id === id);
  if (i === -1) return null;
  companies[i] = { ...companies[i], ...sanitize(patch || {}, companies[i]) };
  saveJson(igUserId, FILE, companies);
  return companies[i];
}

// Las cuentas de cobro ya emitidas NO se borran ni se tocan: cada una
// guarda su propio snapshot del cliente, asi que sobreviven intactas a
// que la empresa desaparezca de la lista.
export function deleteCompany(igUserId, id) {
  const next = getCompanies(igUserId).filter((c) => c.id !== id);
  saveJson(igUserId, FILE, next);
  return next;
}
