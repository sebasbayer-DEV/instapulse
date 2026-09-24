// API del modulo Viral Radar. Todo pasa por apiFetch (headers de auth +
// manejo centralizado del 401), mismo patron que suiteApi.js.
import { apiFetch, apiUrl } from "./api.js";
import { tx } from "./i18n.js";

async function json(res, fallbackMsg) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) {
    const err = new Error(body?.error?.message || fallbackMsg);
    err.details = body?.error || null;
    err.status = res.status;
    throw err;
  }
  return body;
}

const post = (path, payload) =>
  apiFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload || {}),
  });

// Estado del modulo: proveedor, claves, archivo de estilo, gasto del dia.
export const getViralConfig = async () =>
  json(await apiFetch("/api/viral/config"), tx("No se pudo cargar la configuración del radar.", "Couldn't load the radar settings."));

// Términos recomendados a partir de lo que ya le funciona a la cuenta.
// `force` recalcula con IA; sin él sale de la caché en disco.
export const getSuggestions = async ({ force = false } = {}) =>
  json(await apiFetch(`/api/viral/suggestions${force ? "?force=1" : ""}`), tx("No se pudieron cargar las recomendaciones.", "Couldn't load the recommendations."));

// Carga el archivo de estilo con las transcripciones de tus propios
// reels (ordenadas por engagement). Es lo que evita guiones genéricos.
export const importStyleFromPosts = async ({ max = 30 } = {}) =>
  json(await post("/api/viral/style/import", { max }), tx("No se pudieron importar tus guiones.", "Couldn't import your scripts."));

// --- Búsquedas guardadas ---
export const getSearches = async () =>
  json(await apiFetch("/api/viral/searches"), tx("No se pudo cargar el historial de búsquedas.", "Couldn't load the search history."));

// Reabre una búsqueda guardada. SÓLO lee de la caché: nunca gasta.
export const openSearch = async (id) =>
  json(await post(`/api/viral/searches/${id}/open`), tx("No se pudo reabrir esa búsqueda.", "Couldn't reopen that search."));

export const deleteSearch = async (id) =>
  json(await apiFetch(`/api/viral/searches/${id}`, { method: "DELETE" }), tx("No se pudo eliminar la búsqueda.", "Couldn't delete the search."));

export const clearSearches = async () =>
  json(await apiFetch("/api/viral/searches", { method: "DELETE" }), tx("No se pudieron eliminar las búsquedas.", "Couldn't delete the searches."));

// Olvida los videos ya vistos: vuelven a aparecer como nuevos.
export const clearSeen = async () =>
  json(await apiFetch("/api/viral/seen", { method: "DELETE" }), tx("No se pudo limpiar el historial.", "Couldn't clear the history."));

// Catálogo de hashtags por categoría, con lo medido de cada uno.
export const getCatalog = async () =>
  json(await apiFetch("/api/viral/catalog"), tx("No se pudo cargar el catálogo de hashtags.", "Couldn't load the hashtag catalog."));

// Mide hashtags de verdad (gasta créditos). Sin `categoria` mide todo.
export const measureCatalog = async ({ categoria = null, soloSinMedir = true } = {}) =>
  json(await post("/api/viral/catalog/measure", { categoria, soloSinMedir }), tx("No se pudo medir el catálogo.", "Couldn't measure the catalog."));

// Costo estimado ANTES de gastar.
export const quoteSearch = async (params) =>
  json(await post("/api/viral/quote", params), tx("No se pudo estimar el costo.", "Couldn't estimate the cost."));

// Busqueda completa. `refresh` ignora la cache de 24h (y gasta créditos).
export const runSearch = async (params, { refresh = false } = {}) =>
  json(await post(`/api/viral/search${refresh ? "?refresh=1" : ""}`, params), tx("No se pudo completar la búsqueda.", "Couldn't complete the search."));

// Pipeline Adaptar sobre un video.
export const adaptVideo = async ({ params, videoId, item }) =>
  json(await post("/api/viral/adapt", { params, videoId, item }), tx("No se pudo generar el guion.", "Couldn't generate the script."));

// --- Biblioteca de ideas ---
export const getIdeas = async (estado) =>
  json(await apiFetch(`/api/viral/ideas${estado && estado !== "todos" ? `?estado=${estado}` : ""}`), tx("No se pudieron cargar las ideas.", "Couldn't load the ideas."));

export const updateIdea = async (id, patch) =>
  json(
    await apiFetch(`/api/viral/ideas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }),
    tx("No se pudo actualizar la idea.", "Couldn't update the idea.")
  );

// Revisión con IA de un guion ya generado (y quizá editado a mano).
// `guion` opcional: manda las ediciones sin guardar para que las revise.
export const reviseIdea = async (id, { instrucciones, guion } = {}) =>
  json(await post(`/api/viral/ideas/${id}/revise`, { instrucciones, guion }), tx("No se pudo revisar el guion.", "Couldn't review the script."));

// Manda la idea al planificador de contenido.
export const ideaToPlanner = async (id, { fecha, dia, hora, semana, formato } = {}) =>
  json(await post(`/api/viral/ideas/${id}/to-planner`, { fecha, dia, hora, semana, formato }), tx("No se pudo enviar al planificador.", "Couldn't send it to the planner."));

export const deleteIdea = async (id) =>
  json(await apiFetch(`/api/viral/ideas/${id}`, { method: "DELETE" }), tx("No se pudo eliminar la idea.", "Couldn't delete the idea."));

// Las miniaturas van por el proxy del backend: los CDN de IG/TikTok
// bloquean el hotlinking desde el navegador.
// <img src> absoluto: el navegador no pasa por apiFetch, asi que la base
// de la API tiene que estar puesta a mano o en produccion pide la imagen
// a Netlify (que no la tiene) en vez de al backend.
export const thumbUrl = (url) => (url ? apiUrl(`/api/viral/thumb?u=${encodeURIComponent(url)}`) : null);

// --- Formateo compartido por las vistas del modulo ---
export const fmtViews = (n) => {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v >= 10_000_000 ? 0 : 1)}M`;
  if (v >= 1_000) return `${Math.round(v / 1000)}k`;
  return String(v);
};

// La bandera es el PAÍS desde el que se consulta (proxy geo), no sólo el
// idioma: TikTok personaliza la búsqueda por región.
export const LANG_FLAG = {
  en: "🇺🇸", es: "🇨🇴", pt: "🇧🇷", id: "🇮🇩", th: "🇹🇭",
  vi: "🇻🇳", fil: "🇵🇭", it: "🇮🇹", fr: "🇫🇷", hi: "🇮🇳",
};
// Getters: se leen en cada render, así siguen el idioma actual.
export const LANG_NAME = {
  get en() { return tx("Inglés", "English"); },
  get es() { return tx("Español", "Spanish"); },
  get pt() { return tx("Portugués", "Portuguese"); },
  get id() { return tx("Indonesio", "Indonesian"); },
  get th() { return tx("Tailandés", "Thai"); },
  get vi() { return tx("Vietnamita", "Vietnamese"); },
  get fil() { return tx("Filipino", "Filipino"); },
  get it() { return tx("Italiano", "Italian"); },
  get fr() { return tx("Francés", "French"); },
  get hi() { return tx("Hindi", "Hindi"); },
};
// Idiomas sin mercado real en TikTok — se pueden elegir, pero avisados.
export const LANG_WARN = {
  get hi() {
    return tx(
      "TikTok está prohibido en India desde 2020: devuelve diáspora y Nepal.",
      "TikTok has been banned in India since 2020: results come from the diaspora and Nepal."
    );
  },
};

export const ESTADO_LABEL = {
  get nuevo() { return tx("Nuevo", "New"); },
  get produccion() { return tx("En producción", "In production"); },
  get publicado() { return tx("Publicado", "Published"); },
  get descartado() { return tx("Descartado", "Discarded"); },
};

export const ESTADO_CHIP = {
  nuevo: "bg-accent/10 text-accent",
  produccion: "bg-alerta/15 text-amber-700",
  publicado: "bg-sana/15 text-emerald-700",
  descartado: "bg-slate-200 text-slate-500",
};
