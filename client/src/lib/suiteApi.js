// API de la suite creador/agencia: reportes, cobros, propuestas, tarifas.
// Todo pasa por apiFetch (headers de auth + manejo de 401 centralizado).
import { apiFetch } from "./api.js";

async function json(res, fallbackMsg) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || fallbackMsg);
  return body;
}

// ---- Branding ----
export const getBranding = async () => (await json(await apiFetch("/api/branding"), "No se pudo cargar el branding.")).branding;
export const saveBranding = async (patch) =>
  (await json(await apiFetch("/api/branding", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo guardar el branding.")).branding;

// ---- Reportes ----
export const getReports = async () => (await json(await apiFetch("/api/reports"), "No se pudieron cargar los reportes.")).reports;
export const createReport = async (payload) =>
  (await json(await apiFetch("/api/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo crear el reporte.")).report;
export const deleteReport = async (id) =>
  (await json(await apiFetch(`/api/reports/${id}`, { method: "DELETE" }), "No se pudo eliminar el reporte.")).reports;

// ---- Publicaciones externas ----
export const addExternalPost = async (input) =>
  (await json(await apiFetch("/api/external-posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }), "No se pudo agregar la publicación externa.")).post;

// ---- Cobros ----
export const getBilling = async () => json(await apiFetch("/api/billing"), "No se pudieron cargar las cuentas de cobro.");
export const saveBillingProfile = async (profile) =>
  (await json(await apiFetch("/api/billing/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) }), "No se pudo guardar el perfil.")).profile;
export const createInvoice = async (payload) =>
  (await json(await apiFetch("/api/invoices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo crear la cuenta de cobro.")).invoice;
export const updateInvoice = async (id, patch) =>
  (await json(await apiFetch(`/api/invoices/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar.")).invoice;
export const duplicateInvoice = async (id) =>
  (await json(await apiFetch(`/api/invoices/${id}/duplicate`, { method: "POST" }), "No se pudo duplicar.")).invoice;
export const deleteInvoice = async (id) =>
  (await json(await apiFetch(`/api/invoices/${id}`, { method: "DELETE" }), "No se pudo eliminar.")).invoices;

// ---- Propuestas ----
export const getProposals = async () => json(await apiFetch("/api/proposals"), "No se pudieron cargar las propuestas.");
export const createProposal = async (payload) =>
  (await json(await apiFetch("/api/proposals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo crear la propuesta.")).proposal;
export const updateProposal = async (id, patch) =>
  (await json(await apiFetch(`/api/proposals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar.")).proposal;
export const deleteProposal = async (id) =>
  (await json(await apiFetch(`/api/proposals/${id}`, { method: "DELETE" }), "No se pudo eliminar.")).proposals;

// ---- Tarifas ----
export const getRatesConfig = async () => (await json(await apiFetch("/api/rates/config"), "No se pudo cargar la configuración de tarifas.")).config;

// ---- Links publicos (sin auth) ----
export async function fetchSharedDoc(token) {
  const res = await fetch(`/api/share/${encodeURIComponent(token)}`);
  return json(res, "Este enlace no existe o fue eliminado.");
}
export async function acceptSharedProposal(token, packageName) {
  const res = await fetch(`/api/share/${encodeURIComponent(token)}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packageName }),
  });
  return json(res, "No se pudo aceptar la propuesta.");
}
