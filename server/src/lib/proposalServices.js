// ============================================================
//  Catalogo de servicios principales, por empresa emisora.
//
//  Un "servicio principal" es un bloque reutilizable (nombre, descripcion,
//  categoria, precio base) con sus items adentro. Al usarlo en una cotizacion
//  se COPIA: despues, tocar el catalogo no cambia lo ya cotizado.
// ============================================================

import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";

const FILE = "proposal-services.json";

export const SERVICE_CATEGORIES = ["Estrategia", "Contenido", "Publicidad", "Eventos", "Producción", "Consultoría", "Otro"];

function cleanItem(x = {}, i = 0) {
  return {
    id: String(x.id || randomUUID()),
    name: String(x.name || "").slice(0, 160),
    description: String(x.description || "").slice(0, 600),
    defaultQuantity: Math.max(0, Number(x.defaultQuantity) || 1),
    unitPrice: Math.max(0, Number(x.unitPrice) || 0),
    sortOrder: Number.isFinite(Number(x.sortOrder)) ? Number(x.sortOrder) : i,
    status: x.status === "inactivo" ? "inactivo" : "activo",
  };
}

function clean(data = {}, base = {}) {
  const items = Array.isArray(data.items) ? data.items : base.items;
  return {
    companyId: String(data.companyId ?? base.companyId ?? ""),
    name: String(data.name ?? base.name ?? "").slice(0, 160),
    description: String(data.description ?? base.description ?? "").slice(0, 1200),
    category: String(data.category ?? base.category ?? "Otro").slice(0, 60),
    // Con precio variable el "desde" no se muestra: el valor se define en cada
    // cotizacion.
    variablePrice: (data.variablePrice ?? base.variablePrice) === true,
    basePrice: Math.max(0, Number(data.basePrice ?? base.basePrice) || 0),
    currency: ["COP", "USD", "EUR"].includes(data.currency ?? base.currency) ? (data.currency ?? base.currency) : "COP",
    status: (data.status ?? base.status) === "borrador" ? "borrador" : "activo",
    items: (Array.isArray(items) ? items : []).slice(0, 40).map(cleanItem).sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

export function getProposalServices(userId, companyId) {
  const all = loadJson(userId, FILE, []);
  return companyId ? all.filter((x) => x.companyId === companyId) : all;
}

export function createProposalService(userId, data) {
  const value = clean(data);
  if (!value.companyId) { const e = new Error("El servicio necesita una empresa emisora."); e.status = 400; throw e; }
  if (!value.name.trim()) { const e = new Error("El servicio necesita un nombre."); e.status = 400; throw e; }
  const all = loadJson(userId, FILE, []);
  const now = new Date().toISOString();
  const service = { id: randomUUID(), ...value, createdAt: now, updatedAt: now };
  all.unshift(service);
  saveJson(userId, FILE, all);
  return service;
}

export function updateProposalService(userId, id, patch) {
  const all = loadJson(userId, FILE, []);
  const i = all.findIndex((x) => x.id === id);
  if (i < 0) return null;
  all[i] = { ...all[i], ...clean(patch, all[i]), updatedAt: new Date().toISOString() };
  saveJson(userId, FILE, all);
  return all[i];
}

export function duplicateProposalService(userId, id) {
  const all = loadJson(userId, FILE, []);
  const source = all.find((x) => x.id === id);
  if (!source) return null;
  const now = new Date().toISOString();
  const copy = {
    ...structuredClone(source),
    id: randomUUID(),
    name: `${source.name} (copia)`.slice(0, 160),
    items: (source.items || []).map((it) => ({ ...it, id: randomUUID() })),
    createdAt: now,
    updatedAt: now,
  };
  all.unshift(copy);
  saveJson(userId, FILE, all);
  return copy;
}

export function deleteProposalService(userId, id) {
  const all = loadJson(userId, FILE, []);
  const next = all.filter((x) => x.id !== id);
  saveJson(userId, FILE, next);
  return next;
}

/** Al borrar una empresa se van con ella su catalogo. */
export function deleteServicesOfCompany(userId, companyId) {
  const all = loadJson(userId, FILE, []);
  const next = all.filter((x) => x.companyId !== companyId);
  if (next.length !== all.length) saveJson(userId, FILE, next);
  return next;
}
