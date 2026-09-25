import { authHeaders, clearStoredAuth } from "./auth.js";
import { tx } from "./i18n.js";

// Origen de la API.
//
// Vacio en desarrollo (Vite proxea /api al backend local) y en el dominio de
// Railway. En produccion bajo sebasbayer.com/instapulse vale
// "https://api.sebasbayer.com": la interfaz la sirve Netlify como proxy, pero
// los DATOS van directo a Railway porque el proxy de Netlify corta a los 26
// segundos y una busqueda del radar tarda entre 30 y 90.
//
// La auth viaja por headers (no cookies), asi que cruzar de origen no rompe
// la sesion; el backend ya tiene CORS abierto.
export const API_BASE = (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");

/** URL absoluta de un endpoint. Usar SIEMPRE que se arme una URL de /api a
 *  mano (fetch suelto, href, src de una imagen): si queda relativa, en
 *  produccion apunta a Netlify y no al backend. */
export const apiUrl = (path) => `${API_BASE}${path}`;

// Wrapper central: agrega los headers de auth (token+igUserId del usuario
// logueado) a cada pedido. Si el backend responde 401 (credenciales
// invalidas/revocadas), se limpia la sesion y se vuelve al login.
export async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}), ...authHeaders() };
  const res = await fetch(apiUrl(path), { ...options, headers });
  if (res.status === 401) {
    clearStoredAuth();
    window.location.reload();
  }
  return res;
}

// Dispara la transcripcion de los Reels (Deepgram). Devuelve un resumen.
export async function transcribeReels({ limit = 50, signal } = {}) {
  const res = await apiFetch(`/api/transcribe?range=${limit}`, { method: "POST", signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) {
    const err = new Error(body?.error?.message || tx("Error al transcribir.", "Transcription failed."));
    err.details = body?.error || null;
    throw err;
  }
  return body;
}

// Dispara la categorizacion con IA (OpenAI). Devuelve categorias + hooks.
export async function categorizeContent({ limit = 50, force = false, signal } = {}) {
  const res = await apiFetch(`/api/categorize?range=${limit}${force ? "&force=1" : ""}`, { method: "POST", signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || (!body.ok && body.error)) {
    const err = new Error(body?.error?.message || tx("Error al categorizar.", "Categorization failed."));
    err.details = body?.error || null;
    throw err;
  }
  return body;
}

// Genera ideas de contenido para 2 semanas (IA).
export async function generateIdeas({ limit = 50 } = {}) {
  const res = await apiFetch(`/api/ideas?range=${limit}`, { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || (!body.ok && body.error)) {
    const err = new Error(body?.error?.message || tx("Error al generar ideas.", "Couldn't generate ideas."));
    err.details = body?.error || null;
    throw err;
  }
  return body;
}

// Analiza el sentimiento de los comentarios (IA). Fase 9.
export async function analyzeSentiment({ force = false } = {}) {
  const res = await apiFetch(`/api/sentiment${force ? "?force=1" : ""}`, { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || (!body.ok && body.error)) {
    const err = new Error(body?.error?.message || tx("Error al analizar comentarios.", "Couldn't analyze comments."));
    err.details = body?.error || null;
    throw err;
  }
  return body;
}

// Predice el rendimiento de una idea antes de publicar (Fase 13).
export async function predictPost(input) {
  const res = await apiFetch("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || (!body.ok && body.error)) {
    const err = new Error(body?.error?.message || tx("Error al predecir.", "Prediction failed."));
    err.details = body?.error || null;
    throw err;
  }
  return body;
}

// --- Planificador de contenido (Fase 14) ---
export async function getPlan() {
  const res = await apiFetch("/api/planner");
  const body = await res.json().catch(() => ({}));
  return body.plan || [];
}
export async function addPlanItem(item) {
  const res = await apiFetch("/api/planner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Error al guardar en el plan.", "Couldn't save to the plan."));
  return body.plan;
}
export async function importIdeasToPlan() {
  const res = await apiFetch("/api/planner/import", { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Error al importar ideas.", "Couldn't import ideas."));
  return body;
}
// La IA completa los campos vacios de una pieza (copy, hashtags, guion...).
export async function completePlanItem(id) {
  const res = await apiFetch(`/api/planner/${id}/complete`, { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Error al completar la pieza con IA.", "Couldn't complete the piece with AI."));
  return body;
}
export async function updatePlanItem(id, patch) {
  const res = await apiFetch(`/api/planner/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Error al actualizar el plan.", "Couldn't update the plan."));
  return body.plan;
}
// Video de referencia de una pieza: transcribirlo (paso 1) y adaptarlo al
// estilo del creador (paso 2). Dos llamadas separadas porque cada una
// gasta y cada gasto tiene que ser un clic.
export async function transcribeReference(id, url) {
  const res = await apiFetch(`/api/planner/${id}/reference/transcribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("No se pudo transcribir el video.", "Couldn't transcribe the video."));
  return body;
}
export async function adaptReference(id) {
  const res = await apiFetch(`/api/planner/${id}/reference/adapt`, { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("No se pudo adaptar el video.", "Couldn't adapt the video."));
  return body;
}
export async function deletePlanItem(id) {
  const res = await apiFetch(`/api/planner/${id}`, { method: "DELETE" });
  const body = await res.json().catch(() => ({}));
  return body.plan || [];
}

// --- Chat de estrategia ---
export async function getChat(conversationId) {
  const res = await apiFetch(`/api/chat${conversationId ? `?conversation=${encodeURIComponent(conversationId)}` : ""}`);
  const body = await res.json().catch(() => ({}));
  return { messages: body.messages || [], conversations: body.conversations || [], activeId: body.activeId || null };
}
// Conversaciones guardadas del chat.
export async function listConversations() {
  const res = await apiFetch("/api/chat/conversations");
  return res.json().catch(() => ({ conversations: [] }));
}
export async function newConversation() {
  const res = await apiFetch("/api/chat/conversations", { method: "POST" });
  return res.json().catch(() => ({}));
}
export async function renameConversation(id, title) {
  const res = await apiFetch(`/api/chat/conversations/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
  return res.json().catch(() => ({}));
}
// Guarda la edición manual de una respuesta del copiloto.
export async function updateChatMessage(id, structured) {
  const res = await apiFetch(`/api/chat/messages/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ structured }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("No se pudo guardar.", "Couldn't save."));
  return body.message;
}
export async function deleteConversation(id) {
  const res = await apiFetch(`/api/chat/conversations/${id}`, { method: "DELETE" });
  return res.json().catch(() => ({}));
}
// Manda un turno y recibe la respuesta en streaming (SSE). onDelta se invoca
// con cada fragmento de texto; devuelve {reply, messages} al terminar.
export async function sendChat(message, onDelta, { conversationId, onStatus, onPreview, webSearch = true, signal } = {}) {
  const res = await apiFetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, conversationId, webSearch }),
    signal,
  });

  // Errores previos al stream (config faltante, etc.) llegan como JSON normal.
  if (res.headers.get("content-type")?.includes("application/json")) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body?.error?.message || tx("Error en el chat.", "Chat error."));
    err.details = body?.error || null;
    throw err;
  }
  if (!res.ok || !res.body) throw new Error(tx("Error en el chat.", "Chat error."));

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let final = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop(); // lo incompleto queda para el siguiente chunk
    for (const evt of events) {
      const line = evt.split("\n").find((l) => l.startsWith("data: "));
      if (!line) continue;
      let data;
      try {
        data = JSON.parse(line.slice(6));
      } catch {
        continue;
      }
      if (data.error) throw new Error(data.error);
      if (data.status && onStatus) onStatus(data.status);
      if (data.preview && onPreview) onPreview(data.preview);
      if (data.delta && onDelta) onDelta(data.delta);
      if (data.done) final = data;
    }
  }
  if (!final) throw new Error(tx("La respuesta se cortó; vuelve a intentar.", "The response was cut off; please try again."));
  return final;
}
export async function resetChat() {
  const res = await apiFetch("/api/chat", { method: "DELETE" });
  const body = await res.json().catch(() => ({}));
  return { messages: body.messages || [], conversations: body.conversations || [], activeId: body.activeId || null };
}
// Agenda en el planificador la idea desarrollada en una respuesta del chat.
export async function addChatMessageToPlan(messageId) {
  const res = await apiFetch("/api/chat/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messageId }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) {
    const err = new Error(body?.error?.message || tx("Error al agendar en el planificador.", "Couldn't schedule in the planner."));
    err.details = body?.error || null;
    throw err;
  }
  return body;
}

// --- Benchmarking de competencia (Fase 10) ---
export async function getCompetitors() {
  const res = await apiFetch("/api/competitors");
  return res.json().catch(() => ({}));
}
export async function runCompetitors(usernames) {
  const res = await apiFetch("/api/competitors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) {
    const err = new Error(body?.error?.message || tx("Error al analizar competidores.", "Couldn't analyze competitors."));
    err.details = body?.error || null;
    throw err;
  }
  return body;
}

// --- Historial de cambios de estrategia ---
export async function getChanges() {
  const res = await apiFetch("/api/changes");
  const body = await res.json().catch(() => ({}));
  return body.changes || [];
}
export async function addChange({ date, label, note }) {
  const res = await apiFetch("/api/changes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date, label, note }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Error al guardar el cambio.", "Couldn't save the change."));
  return body.change;
}
export async function deleteChange(id) {
  const res = await apiFetch(`/api/changes/${id}`, { method: "DELETE" });
  const body = await res.json().catch(() => ({}));
  return body.changes || [];
}

// --- Detalle de publicacion ---
export async function generatePostInsight(mediaId, force = false) {
  const res = await apiFetch(`/api/posts/${mediaId}/insight${force ? "?force=1" : ""}`, { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Error al generar el resumen inteligente.", "Couldn't generate the smart summary."));
  return body;
}
export async function transcribeOnePost(mediaId) {
  const res = await apiFetch(`/api/transcribe/${mediaId}`, { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Error al transcribir el video.", "Couldn't transcribe the video."));
  return body;
}
export async function getPostNotes(mediaId) {
  const res = await apiFetch(`/api/posts/${mediaId}/notes`);
  const body = await res.json().catch(() => ({}));
  return body.notes || [];
}
export async function addPostNote(mediaId, text) {
  const res = await apiFetch(`/api/posts/${mediaId}/notes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("Error al guardar la nota.", "Couldn't save the note."));
  return body.notes;
}
export async function deletePostNote(mediaId, noteId) {
  const res = await apiFetch(`/api/posts/${mediaId}/notes/${noteId}`, { method: "DELETE" });
  const body = await res.json().catch(() => ({}));
  return body.notes || [];
}

// --- Login: verificar credenciales ---
// Solo necesita el token (todavia no hay sesion guardada): se manda por
// header aparte para no depender de authHeaders().
export async function verifyIgAccount(accessToken, igUserId) {
  const res = await fetch(apiUrl("/api/health"), { headers: { "X-IG-Access-Token": accessToken, "X-IG-User-Id": igUserId } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("No se pudo verificar la cuenta.", "Couldn't verify the account."));
  return body.account;
}

// Token manual (testing/dev): resuelve el igUserId a partir del token.
export async function findIgUserIdFromToken(accessToken) {
  const res = await fetch(apiUrl("/api/find-ig-user-id"), { headers: { "X-IG-Access-Token": accessToken } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("No se pudo resolver la cuenta. Verifica que el token sea válido (long-lived, 60+ días).", "Couldn't resolve the account. Make sure the token is valid (long-lived, 60+ days)."));
  return body;
}

// Login con Facebook (OAuth): Meta redirige el navegador a la raiz del
// frontend con ?code&state (el Valid OAuth Redirect URI registrado en Meta
// apunta ahi, no al backend). Este llamado termina el intercambio en el
// servidor (code -> token -> paginas de IG) y devuelve el resultado.
export async function completeOAuthLogin(code, state) {
  const res = await fetch(apiUrl(`/api/auth/complete?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`));
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("El login con Facebook expiró. Probá de nuevo.", "Facebook login expired. Please try again."));
  return { accessToken: body.accessToken, pages: body.pages.filter((p) => p.igUserId) };
}

// Llama al backend. En dev, Vite hace proxy de /api al servidor Express.
export async function fetchReport({ limit = 50, refresh = false, stale = false } = {}) {
  // limit: 50 (ultimas N publicaciones) o "30d" | "90d" | "180d" | "365d".
  const params = new URLSearchParams({ range: String(limit) });
  if (refresh) params.set("refresh", "1");
  // stale: aceptar los datos de la ultima vez aunque tengan mas de 24h
  // (la respuesta trae stale:true y App.jsx actualiza por detras).
  if (stale) params.set("stale", "1");

  const res = await apiFetch(`/api/report?${params.toString()}`);
  const body = await res.json().catch(() => ({}));

  if (!res.ok || !body.ok) {
    // Propaga el error interpretado del backend para mostrarlo en la UI.
    const err = new Error(body?.error?.message || tx("Error al obtener el reporte.", "Couldn't load the report."));
    err.details = body?.error || null;
    throw err;
  }
  return body;
}

// Eliminacion de datos (/eliminar-datos). Borra en el servidor todo lo de la
// cuenta logueada; la sesion del navegador la limpia quien llama.
export async function deleteMyData() {
  const res = await fetch(apiUrl("/api/account/data"), { method: "DELETE", headers: authHeaders() });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("No se pudieron eliminar los datos.", "Couldn't delete the data."));
  return body.code;
}

// Estado de una solicitud de eliminacion (el codigo que Meta le muestra al usuario).
export async function getDeletionStatus(code) {
  const res = await fetch(apiUrl(`/api/meta/data-deletion/${encodeURIComponent(code)}`));
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body?.error?.message || tx("No encontramos esa solicitud.", "We couldn't find that request."));
  return body.request;
}

// ---- Plan Pro (Mercado Pago) ----
async function billingCall(path, body) {
  const res = await apiFetch(path, body !== undefined ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data?.error?.message || tx("No se pudo completar. Intenta de nuevo.", "Couldn't complete that. Try again."));
  return data;
}
/** Plan de la cuenta: { enabled, tier, priceCOP, subscription }. */
export const getBilling = () => billingCall("/api/billing").then((d) => d.plan);
/** Crea la suscripción y devuelve el enlace de Mercado Pago. */
export const subscribePro = (email) => billingCall("/api/billing/subscribe", { email }).then((d) => d.url);
export const syncBilling = () => billingCall("/api/billing/sync", {}).then((d) => d.plan);
export const cancelPro = () => billingCall("/api/billing/cancel", {}).then((d) => d.plan);

// ---- Qué publicar (ideas + guiones) ----
async function wtpCall(path, { method = "GET", signal } = {}) {
  const res = await apiFetch(path, { method, signal, ...(method === "POST" ? { headers: { "Content-Type": "application/json" }, body: "{}" } : {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    const err = new Error(data?.error?.message || tx("No se pudo completar. Intenta de nuevo.", "Couldn't complete that. Try again."));
    err.type = data?.error?.type;
    throw err;
  }
  return data;
}
/** Última tanda de ideas: { data, trends, plan }. */
export const getWhatToPost = () => wtpCall("/api/what-to-post");
export const generateWhatToPost = ({ signal } = {}) => wtpCall("/api/what-to-post/generate", { method: "POST", signal });
export const writeIdeaScript = (id, { signal } = {}) => wtpCall(`/api/what-to-post/${encodeURIComponent(id)}/script`, { method: "POST", signal }).then((d) => d.idea);
export const ideaToPlanner = (id) => wtpCall(`/api/what-to-post/${encodeURIComponent(id)}/to-planner`, { method: "POST" }).then((d) => d.item);
