// API de la suite creador/agencia: reportes, cobros, propuestas, tarifas.
// Todo pasa por apiFetch (headers de auth + manejo de 401 centralizado).
import { apiFetch, apiUrl } from "./api.js";
import { authHeaders } from "./auth.js";
import { tx } from "./i18n.js";

async function json(res, fallbackMsg) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || fallbackMsg);
  return body;
}

// ---- Branding ----
export const getBranding = async () => (await json(await apiFetch("/api/branding"), tx("No se pudo cargar el branding.", "Could not load branding."))).branding;
export const saveBranding = async (patch) =>
  (await json(await apiFetch("/api/branding", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo guardar el branding.", "Could not save branding."))).branding;

// ---- Reportes ----
export const getReports = async () => (await json(await apiFetch("/api/reports"), tx("No se pudieron cargar los reportes.", "Could not load reports."))).reports;
export const deleteReport = async (id) =>
  (await json(await apiFetch(`/api/reports/${id}`, { method: "DELETE" }), tx("No se pudo eliminar el reporte.", "Could not delete the report."))).reports;
export const refreshReport = async (id, newMetrics) =>
  (await json(await apiFetch(`/api/reports/${id}/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newMetrics }) }), tx("No se pudieron actualizar las métricas.", "Could not update metrics."))).report;
export const duplicateReportAs = async (id, type) =>
  (await json(await apiFetch(`/api/reports/${id}/duplicate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type }) }), tx("No se pudo generar la contraparte.", "Could not generate the counterpart."))).report;
export const updateReport = async (id, patch) =>
  (await json(await apiFetch(`/api/reports/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo actualizar el reporte.", "Could not update the report."))).report;
export const updateReportSources = async (id, sources, accountSnapshot, accountAvg) =>
  (await json(await apiFetch(`/api/reports/${id}/sources`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sources, accountSnapshot, accountAvg }) }), tx("No se pudo actualizar el contenido.", "Could not update the content."))).report;

// Wizard (multi-paso para crear reporte)
export const getWizard = async () => {
  const res = await apiFetch("/api/reports/wizard");
  return (await res.json()).wizard || { steps: {} };
};
export const saveWizardStep = async (step, data) =>
  (await json(await apiFetch(`/api/reports/wizard/step/${step}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }), tx("No se pudo guardar el paso.", "Could not save the step."))).wizard;
export const finishWizard = async (accountAvg) =>
  (await json(await apiFetch("/api/reports/wizard/finish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountAvg }) }), tx("No se pudo crear el reporte.", "Could not create the report."))).report;
export const cancelWizard = async () =>
  (await json(await apiFetch("/api/reports/wizard", { method: "DELETE" }), tx("No se pudo cancelar.", "Could not cancel."))).message;
export const generateReportBackground = async (color, style) =>
  (await json(await apiFetch("/api/reports/wizard/background", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ color, style }) }), tx("No se pudo generar el fondo.", "Could not generate the background."))).backgroundUrl;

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
  (await json(await apiFetch("/api/external-posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }), tx("No se pudo agregar la publicación externa.", "Could not add the external post."))).post;
export const getExternalProvider = async () => {
  try {
    const res = await apiFetch("/api/external-posts/provider");
    return (await res.json()).provider || "manual";
  } catch {
    return "manual";
  }
};

// ---- Cobros ----
export const getBilling = async () => json(await apiFetch("/api/billing"), tx("No se pudieron cargar las cuentas de cobro.", "Could not load invoices."));
export const saveBillingProfile = async (profile) =>
  (await json(await apiFetch("/api/billing/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) }), tx("No se pudo guardar el perfil.", "Could not save the profile."))).profile;
export const createInvoice = async (payload) =>
  (await json(await apiFetch("/api/invoices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo crear la cuenta de cobro.", "Could not create the invoice."))).invoice;
export const updateInvoice = async (id, patch) =>
  (await json(await apiFetch(`/api/invoices/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo actualizar.", "Could not update."))).invoice;
export const duplicateInvoice = async (id) =>
  (await json(await apiFetch(`/api/invoices/${id}/duplicate`, { method: "POST" }), tx("No se pudo duplicar.", "Could not duplicate."))).invoice;
export const deleteInvoice = async (id) =>
  (await json(await apiFetch(`/api/invoices/${id}`, { method: "DELETE" }), tx("No se pudo eliminar.", "Could not delete."))).invoices;

// ---- Empresas cliente ----
export const getCompanies = async () => (await json(await apiFetch("/api/companies"), tx("No se pudieron cargar las empresas.", "Could not load companies."))).companies;
export const createCompany = async (data) =>
  (await json(await apiFetch("/api/companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }), tx("No se pudo crear la empresa.", "Could not create the company."))).company;
export const updateCompany = async (id, patch) =>
  (await json(await apiFetch(`/api/companies/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo actualizar la empresa.", "Could not update the company."))).company;
export const deleteCompany = async (id) =>
  (await json(await apiFetch(`/api/companies/${id}`, { method: "DELETE" }), tx("No se pudo eliminar la empresa.", "Could not delete the company."))).companies;

// ---- Mi documentacion (cedula, RUT, certificacion bancaria...) ----
export const getBillingDocuments = async () =>
  (await json(await apiFetch("/api/billing/documents"), tx("No se pudieron cargar los documentos.", "Could not load documents."))).documents;
export const uploadBillingDocument = async (data) =>
  (await json(await apiFetch("/api/billing/documents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }), tx("No se pudo subir el documento.", "Could not upload the document."))).document;
export const updateBillingDocument = async (id, patch) =>
  (await json(await apiFetch(`/api/billing/documents/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo actualizar el documento.", "Could not update the document."))).document;
export const deleteBillingDocument = async (id) =>
  (await json(await apiFetch(`/api/billing/documents/${id}`, { method: "DELETE" }), tx("No se pudo eliminar el documento.", "Could not delete the document."))).documents;

/** Bytes crudos de un documento — los necesita el PDF combinado para incrustarlo. */
export const fetchBillingDocumentBytes = async (id) => {
  const res = await apiFetch(`/api/billing/documents/${id}/file`);
  if (!res.ok) throw new Error(tx("No se pudo descargar el documento adjunto.", "Could not download the attached document."));
  return new Uint8Array(await res.arrayBuffer());
};

// ---- Envio de correo (credenciales propias de cada usuario) ----
export const getEmailConfig = async () => (await json(await apiFetch("/api/billing/email"), tx("No se pudo cargar la configuración de correo.", "Could not load email settings."))).emailConfig;
export const saveEmailConfig = async (data) =>
  (await json(await apiFetch("/api/billing/email", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }), tx("No se pudo guardar la configuración.", "Could not save the settings."))).emailConfig;
export const deleteEmailConfig = async () =>
  (await json(await apiFetch("/api/billing/email", { method: "DELETE" }), tx("No se pudo borrar la configuración.", "Could not delete the settings."))).emailConfig;
export const sendTestEmail = async () =>
  (await json(await apiFetch("/api/billing/email/test", { method: "POST" }), tx("No se pudo enviar el correo de prueba.", "Could not send the test email."))).sentTo;
export const sendInvoiceEmail = async (id, payload) => {
  const result = await json(await apiFetch(`/api/invoices/${id}/send`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo enviar la cuenta de cobro.", "Could not send the invoice."));
  return { ...result.invoice, skipped: result.skipped || [] };
};

// ---- Bandeja "Me cobran" ----
export const getInbox = async () => json(await apiFetch("/api/inbox"), tx("No se pudo cargar la bandeja.", "Could not load the inbox."));
export const regenerateInboxLink = async () =>
  (await json(await apiFetch("/api/inbox/link", { method: "POST" }), tx("No se pudo regenerar el link.", "Could not regenerate the link."))).link;
export const setIncomingStatus = async (id, status, note) =>
  (await json(await apiFetch(`/api/inbox/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, note }) }), tx("No se pudo actualizar.", "Could not update."))).incoming;
export const deleteIncoming = async (id) =>
  (await json(await apiFetch(`/api/inbox/${id}`, { method: "DELETE" }), tx("No se pudo eliminar.", "Could not delete."))).incoming;

// ---- Pagina publica del link (recibir cuentas de cobro) ----
// Sin auth: la abre un proveedor que puede no tener cuenta. Por eso usa
// fetch directo y no apiFetch (que mete headers de sesion y redirige en 401).
export const fetchBillingRequestInfo = async (token) => {
  const res = await fetch(apiUrl(`/api/billing-request/${encodeURIComponent(token)}`));
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Este enlace no está disponible.", "This link is not available."));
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
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("No se pudo enviar.", "Could not send."));
  return body;
};

// ---- Propuestas ----
export const getProposals = async () => json(await apiFetch("/api/proposals"), tx("No se pudieron cargar las propuestas.", "Could not load proposals."));
export const createProposal = async (payload) =>
  (await json(await apiFetch("/api/proposals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo crear la propuesta.", "Could not create the proposal."))).proposal;
export const updateProposal = async (id, patch) =>
  (await json(await apiFetch(`/api/proposals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo actualizar.", "Could not update."))).proposal;
export const deleteProposal = async (id) =>
  (await json(await apiFetch(`/api/proposals/${id}`, { method: "DELETE" }), tx("No se pudo eliminar.", "Could not delete."))).proposals;
export const duplicateProposal = async (id) =>
  (await json(await apiFetch(`/api/proposals/${id}/duplicate`, { method: "POST" }), tx("No se pudo duplicar la cotización.", "Could not duplicate the quote."))).proposals;
export const setProposalLink = async (id, patch) =>
  (await json(await apiFetch(`/api/proposals/${id}/link`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo actualizar el enlace.", "Could not update the link."))).proposal;
export const sendProposalEmail = async (id, payload) =>
  (await json(await apiFetch(`/api/proposals/${id}/send`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo enviar la propuesta.", "Could not send the proposal."))).proposal;
export const createProposalCompany = async (payload) =>
  (await json(await apiFetch("/api/proposal-companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo crear la empresa.", "Could not create the company."))).company;
export const updateProposalCompany = async (id, patch) =>
  (await json(await apiFetch(`/api/proposal-companies/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo actualizar la empresa.", "Could not update the company."))).company;
export const deleteProposalCompany = async (id) =>
  (await json(await apiFetch(`/api/proposal-companies/${id}`, { method: "DELETE" }), tx("No se pudo eliminar la empresa.", "Could not delete the company."))).companies;
export const writeProposalWithAi = async (payload) =>
  (await json(await apiFetch("/api/proposals/write", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo generar el texto.", "Could not generate the text."))).text;
export const translateProposalToEnglish = async (payload) =>
  (await json(await apiFetch("/api/proposals/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo traducir la propuesta.", "Could not translate the proposal."))).translation;
export const getProposalTrm = async () => json(await apiFetch("/api/proposals/trm"), tx("No se pudo consultar la TRM.", "Could not fetch the exchange rate (TRM)."));

// ---- Catalogo de servicios principales ----
export const getProposalServices = async (companyId) =>
  (await json(await apiFetch(`/api/proposal-services${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`), tx("No se pudo cargar el catálogo de servicios.", "Could not load the service catalog."))).services;
export const createProposalService = async (payload) =>
  (await json(await apiFetch("/api/proposal-services", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo crear el servicio.", "Could not create the service."))).services;
export const updateProposalService = async (id, patch) =>
  (await json(await apiFetch(`/api/proposal-services/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo actualizar el servicio.", "Could not update the service."))).services;
export const duplicateProposalService = async (id) =>
  (await json(await apiFetch(`/api/proposal-services/${id}/duplicate`, { method: "POST" }), tx("No se pudo duplicar el servicio.", "Could not duplicate the service."))).services;
export const deleteProposalService = async (id) =>
  (await json(await apiFetch(`/api/proposal-services/${id}`, { method: "DELETE" }), tx("No se pudo eliminar el servicio.", "Could not delete the service."))).services;

// ---- Sugerencias de IA sobre las cotizaciones de una empresa ----
export const getProposalSuggestions = async (companyId) =>
  (await json(await apiFetch(`/api/proposal-suggestions${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`), tx("No se pudieron cargar las sugerencias.", "Could not load suggestions."))).suggestions;
export const analyzeProposalSuggestions = async (companyId) =>
  json(await apiFetch("/api/proposal-suggestions/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId }) }), tx("No se pudo analizar con IA.", "Could not analyze with AI."));
export const suggestServicesFromFile = async (payload) =>
  json(await apiFetch("/api/proposal-suggestions/from-file", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudieron extraer servicios del documento.", "Could not extract services from the document."));
export const draftProposalEmail = async (id, payload) =>
  (await json(await apiFetch(`/api/proposals/${id}/email-draft`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo mejorar el texto.", "Could not improve the text."))).draft;
export const setSuggestionStatus = async (id, status) =>
  (await json(await apiFetch(`/api/proposal-suggestions/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }), tx("No se pudo actualizar la sugerencia.", "Could not update the suggestion."))).suggestions;
export const importProposalReference = async (payload) =>
  (await json(await apiFetch("/api/proposals/import-reference", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo importar la cotización.", "Could not import the quote."))).draft;

// ---- Tarifas ----
export const getRatesConfig = async () => (await json(await apiFetch("/api/rates/config"), tx("No se pudo cargar la configuración de tarifas.", "Could not load rate settings."))).config;

// ---- Links publicos (sin auth) ----
export async function fetchSharedDoc(token) {
  const res = await fetch(apiUrl(`/api/share/${encodeURIComponent(token)}`));
  return json(res, tx("Este enlace no existe o fue eliminado.", "This link does not exist or was deleted."));
}
export async function acceptSharedProposal(token, packageName) {
  const res = await fetch(apiUrl(`/api/share/${encodeURIComponent(token)}/accept`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packageName }),
  });
  return json(res, tx("No se pudo aceptar la propuesta.", "Could not accept the proposal."));
}

// ---- Empresas en "Me cobran" ----
export const getBillingCompanies = async () =>
  (await json(await apiFetch("/api/billing/incoming-companies"), tx("No se pudieron cargar las empresas.", "Could not load companies."))).companies;
export const createBillingCompany = async (payload) =>
  (await json(await apiFetch("/api/billing/incoming-companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }), tx("No se pudo crear la empresa.", "Could not create the company."))).company;
export const updateBillingCompany = async (id, patch) =>
  (await json(await apiFetch(`/api/billing/incoming-companies/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }), tx("No se pudo actualizar.", "Could not update."))).company;
export const deleteBillingCompany = async (id) =>
  (await json(await apiFetch(`/api/billing/incoming-companies/${id}`, { method: "DELETE" }), tx("No se pudo eliminar.", "Could not delete."))).companies;

// ---- Acceso público a empresa (para flujo de cuentas de cobro sin auth) ----
export const getBillingCompanyByToken = async (token) => {
  const res = await fetch(apiUrl(`/api/billing/incoming-companies/public/${encodeURIComponent(token)}`));
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Empresa no encontrada.", "Company not found."));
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
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("No se pudo enviar la cuenta de cobro.", "Could not send the invoice."));
  return body.record;
};
