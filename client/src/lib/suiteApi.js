// API de la suite creador/agencia: reportes, cobros, propuestas, tarifas.
// Todo pasa por apiFetch (headers de auth + manejo de 401 centralizado).
import { apiFetch, apiUrl } from "./api.js";
import { authHeaders } from "./auth.js";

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
export const deleteReport = async (id) =>
  (await json(await apiFetch(`/api/reports/${id}`, { method: "DELETE" }), "No se pudo eliminar el reporte.")).reports;
export const refreshReport = async (id, newMetrics) =>
  (await json(await apiFetch(`/api/reports/${id}/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newMetrics }) }), "No se pudieron actualizar las métricas.")).report;
export const duplicateReportAs = async (id, type) =>
  (await json(await apiFetch(`/api/reports/${id}/duplicate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type }) }), "No se pudo generar la contraparte.")).report;
export const updateReport = async (id, patch) =>
  (await json(await apiFetch(`/api/reports/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar el reporte.")).report;
export const updateReportSources = async (id, sources, accountSnapshot, accountAvg) =>
  (await json(await apiFetch(`/api/reports/${id}/sources`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sources, accountSnapshot, accountAvg }) }), "No se pudo actualizar el contenido.")).report;

// Wizard (multi-paso para crear reporte)
export const getWizard = async () => {
  const res = await apiFetch("/api/reports/wizard");
  return (await res.json()).wizard || { steps: {} };
};
export const saveWizardStep = async (step, data) =>
  (await json(await apiFetch(`/api/reports/wizard/step/${step}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }), "No se pudo guardar el paso.")).wizard;
export const finishWizard = async (accountAvg) =>
  (await json(await apiFetch("/api/reports/wizard/finish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountAvg }) }), "No se pudo crear el reporte.")).report;
export const cancelWizard = async () =>
  (await json(await apiFetch("/api/reports/wizard", { method: "DELETE" }), "No se pudo cancelar.")).message;
export const generateReportBackground = async (color, style) =>
  (await json(await apiFetch("/api/reports/wizard/background", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ color, style }) }), "No se pudo generar el fondo.")).backgroundUrl;

// Compat: crear reporte directamente (sin wizard, para la vieja ReportsTab)
export const createReport = async (payload) => {
  // Completa automáticamente el wizard con todos los datos
  await saveWizardStep("1", { type: payload.type || "completo" });
  await saveWizardStep("2", {
    sources: {
      own: payload.posts || [],
      external: payload.externalPosts || [],
      campaigns: []
    },
    accountSnapshot: payload.accountSnapshot || {}
  });
  await saveWizardStep("3", { dateRange: payload.dateRange || null });
  await saveWizardStep("4", {
    name: payload.name,
    clientName: payload.clientName
  });
  return finishWizard(payload.accountAvg);
};

// ---- Publicaciones externas ----
export const addExternalPost = async (input) =>
  (await json(await apiFetch("/api/external-posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }), "No se pudo agregar la publicación externa.")).post;
export const getExternalProvider = async () => {
  try {
    const res = await apiFetch("/api/external-posts/provider");
    return (await res.json()).provider || "manual";
  } catch {
    return "manual";
  }
};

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

// ---- Empresas cliente ----
export const getCompanies = async () => (await json(await apiFetch("/api/companies"), "No se pudieron cargar las empresas.")).companies;
export const createCompany = async (data) =>
  (await json(await apiFetch("/api/companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }), "No se pudo crear la empresa.")).company;
export const updateCompany = async (id, patch) =>
  (await json(await apiFetch(`/api/companies/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar la empresa.")).company;
export const deleteCompany = async (id) =>
  (await json(await apiFetch(`/api/companies/${id}`, { method: "DELETE" }), "No se pudo eliminar la empresa.")).companies;

// ---- Mi documentacion (cedula, RUT, certificacion bancaria...) ----
export const getBillingDocuments = async () =>
  (await json(await apiFetch("/api/billing/documents"), "No se pudieron cargar los documentos.")).documents;
export const uploadBillingDocument = async (data) =>
  (await json(await apiFetch("/api/billing/documents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }), "No se pudo subir el documento.")).document;
export const updateBillingDocument = async (id, patch) =>
  (await json(await apiFetch(`/api/billing/documents/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar el documento.")).document;
export const deleteBillingDocument = async (id) =>
  (await json(await apiFetch(`/api/billing/documents/${id}`, { method: "DELETE" }), "No se pudo eliminar el documento.")).documents;

/** Bytes crudos de un documento — los necesita el PDF combinado para incrustarlo. */
export const fetchBillingDocumentBytes = async (id) => {
  const res = await apiFetch(`/api/billing/documents/${id}/file`);
  if (!res.ok) throw new Error("No se pudo descargar el documento adjunto.");
  return new Uint8Array(await res.arrayBuffer());
};

// ---- Envio de correo (credenciales propias de cada usuario) ----
export const getEmailConfig = async () => (await json(await apiFetch("/api/billing/email"), "No se pudo cargar la configuración de correo.")).emailConfig;
export const saveEmailConfig = async (data) =>
  (await json(await apiFetch("/api/billing/email", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }), "No se pudo guardar la configuración.")).emailConfig;
export const deleteEmailConfig = async () =>
  (await json(await apiFetch("/api/billing/email", { method: "DELETE" }), "No se pudo borrar la configuración.")).emailConfig;
export const sendTestEmail = async () =>
  (await json(await apiFetch("/api/billing/email/test", { method: "POST" }), "No se pudo enviar el correo de prueba.")).sentTo;
export const sendInvoiceEmail = async (id, payload) => {
  const result = await json(await apiFetch(`/api/invoices/${id}/send`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo enviar la cuenta de cobro.");
  return { ...result.invoice, skipped: result.skipped || [] };
};

// ---- Bandeja "Me cobran" ----
export const getInbox = async () => json(await apiFetch("/api/inbox"), "No se pudo cargar la bandeja.");
export const regenerateInboxLink = async () =>
  (await json(await apiFetch("/api/inbox/link", { method: "POST" }), "No se pudo regenerar el link.")).link;
export const setIncomingStatus = async (id, status, note) =>
  (await json(await apiFetch(`/api/inbox/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, note }) }), "No se pudo actualizar.")).incoming;
export const deleteIncoming = async (id) =>
  (await json(await apiFetch(`/api/inbox/${id}`, { method: "DELETE" }), "No se pudo eliminar.")).incoming;

// ---- Pagina publica del link (recibir cuentas de cobro) ----
// Sin auth: la abre un proveedor que puede no tener cuenta. Por eso usa
// fetch directo y no apiFetch (que mete headers de sesion y redirige en 401).
export const fetchBillingRequestInfo = async (token) => {
  const res = await fetch(apiUrl(`/api/billing-request/${encodeURIComponent(token)}`));
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || "Este enlace no está disponible.");
  return body; // { recipientName }
};
// Si hay sesion Creator Pulse, se mandan los headers para que quede enlazado
// del lado del emisor; si no, va anonimo.
export const submitBillingRequest = async (token, payload) => {
  const res = await fetch(apiUrl(`/api/billing-request/${encodeURIComponent(token)}`), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || "No se pudo enviar.");
  return body;
};

// ---- Propuestas ----
export const getProposals = async () => json(await apiFetch("/api/proposals"), "No se pudieron cargar las propuestas.");
export const createProposal = async (payload) =>
  (await json(await apiFetch("/api/proposals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo crear la propuesta.")).proposal;
export const updateProposal = async (id, patch) =>
  (await json(await apiFetch(`/api/proposals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar.")).proposal;
export const deleteProposal = async (id) =>
  (await json(await apiFetch(`/api/proposals/${id}`, { method: "DELETE" }), "No se pudo eliminar.")).proposals;
export const duplicateProposal = async (id) =>
  (await json(await apiFetch(`/api/proposals/${id}/duplicate`, { method: "POST" }), "No se pudo duplicar la cotización.")).proposals;
export const setProposalLink = async (id, patch) =>
  (await json(await apiFetch(`/api/proposals/${id}/link`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar el enlace.")).proposal;
export const sendProposalEmail = async (id, payload) =>
  (await json(await apiFetch(`/api/proposals/${id}/send`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo enviar la propuesta.")).proposal;
export const createProposalCompany = async (payload) =>
  (await json(await apiFetch("/api/proposal-companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo crear la empresa.")).company;
export const updateProposalCompany = async (id, patch) =>
  (await json(await apiFetch(`/api/proposal-companies/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar la empresa.")).company;
export const deleteProposalCompany = async (id) =>
  (await json(await apiFetch(`/api/proposal-companies/${id}`, { method: "DELETE" }), "No se pudo eliminar la empresa.")).companies;
export const writeProposalWithAi = async (payload) =>
  (await json(await apiFetch("/api/proposals/write", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo generar el texto.")).text;
export const translateProposalToEnglish = async (payload) =>
  (await json(await apiFetch("/api/proposals/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo traducir la propuesta.")).translation;
export const getProposalTrm = async () => json(await apiFetch("/api/proposals/trm"), "No se pudo consultar la TRM.");

// ---- Catalogo de servicios principales ----
export const getProposalServices = async (companyId) =>
  (await json(await apiFetch(`/api/proposal-services${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`), "No se pudo cargar el catálogo de servicios.")).services;
export const createProposalService = async (payload) =>
  (await json(await apiFetch("/api/proposal-services", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo crear el servicio.")).services;
export const updateProposalService = async (id, patch) =>
  (await json(await apiFetch(`/api/proposal-services/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar el servicio.")).services;
export const duplicateProposalService = async (id) =>
  (await json(await apiFetch(`/api/proposal-services/${id}/duplicate`, { method: "POST" }), "No se pudo duplicar el servicio.")).services;
export const deleteProposalService = async (id) =>
  (await json(await apiFetch(`/api/proposal-services/${id}`, { method: "DELETE" }), "No se pudo eliminar el servicio.")).services;

// ---- Sugerencias de IA sobre las cotizaciones de una empresa ----
export const getProposalSuggestions = async (companyId) =>
  (await json(await apiFetch(`/api/proposal-suggestions${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`), "No se pudieron cargar las sugerencias.")).suggestions;
export const analyzeProposalSuggestions = async (companyId) =>
  json(await apiFetch("/api/proposal-suggestions/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId }) }), "No se pudo analizar con IA.");
export const suggestServicesFromFile = async (payload) =>
  json(await apiFetch("/api/proposal-suggestions/from-file", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudieron extraer servicios del documento.");
export const draftProposalEmail = async (id, payload) =>
  (await json(await apiFetch(`/api/proposals/${id}/email-draft`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo mejorar el texto.")).draft;
export const setSuggestionStatus = async (id, status) =>
  (await json(await apiFetch(`/api/proposal-suggestions/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }), "No se pudo actualizar la sugerencia.")).suggestions;
export const importProposalReference = async (payload) =>
  (await json(await apiFetch("/api/proposals/import-reference", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo importar la cotización.")).draft;

// ---- Tarifas ----
export const getRatesConfig = async () => (await json(await apiFetch("/api/rates/config"), "No se pudo cargar la configuración de tarifas.")).config;

// ---- Links publicos (sin auth) ----
export async function fetchSharedDoc(token) {
  const res = await fetch(apiUrl(`/api/share/${encodeURIComponent(token)}`));
  return json(res, "Este enlace no existe o fue eliminado.");
}
export async function acceptSharedProposal(token, packageName) {
  const res = await fetch(apiUrl(`/api/share/${encodeURIComponent(token)}/accept`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packageName }),
  });
  return json(res, "No se pudo aceptar la propuesta.");
}

// ---- Empresas en "Me cobran" ----
export const getBillingCompanies = async () =>
  (await json(await apiFetch("/api/billing/incoming-companies"), "No se pudieron cargar las empresas.")).companies;
export const createBillingCompany = async (payload) =>
  (await json(await apiFetch("/api/billing/incoming-companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), "No se pudo crear la empresa.")).company;
export const updateBillingCompany = async (id, patch) =>
  (await json(await apiFetch(`/api/billing/incoming-companies/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), "No se pudo actualizar.")).company;
export const deleteBillingCompany = async (id) =>
  (await json(await apiFetch(`/api/billing/incoming-companies/${id}`, { method: "DELETE" }), "No se pudo eliminar.")).companies;

// ---- Acceso público a empresa (para flujo de cuentas de cobro sin auth) ----
export const getBillingCompanyByToken = async (token) => {
  const res = await fetch(apiUrl(`/api/billing/incoming-companies/public/${encodeURIComponent(token)}`));
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || "Empresa no encontrada.");
  return body.company;
};

// ---- Envío de cuenta de cobro desde flujo público ----
export const submitBillingFlow = async (token, payload) => {
  const res = await fetch(apiUrl(`/api/billing/flow/${encodeURIComponent(token)}/submit`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || "No se pudo enviar la cuenta de cobro.");
  return body.record;
};
