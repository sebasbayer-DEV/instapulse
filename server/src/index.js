// ============================================================
//  Creator Pulse - Backend (Express)
//  Actua como proxy hacia la Instagram Graph API.
//  Multi-cuenta: cada request manda su propio Access Token + IG User ID
//  por headers (X-IG-Access-Token / X-IG-User-Id); el backend nunca los
//  persiste, solo los usa para esa llamada y para namespacear la data
//  guardada en disco (server/.cache/accounts/{igUserId}/...).
// ============================================================

import express from "express";
import { installDotReader } from "./lib/dotReader.js";
import { createHash } from "crypto";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { DATA_DIR } from "./lib/dataDir.js";
import { fileURLToPath } from "url";

import { graphGet } from "./lib/graph.js";
import { withCache } from "./lib/cache.js";
import { fetchAccountInsights, fetchMediaInsights } from "./lib/insights.js";
import { analyze } from "../analysis/index.js";
import { explainSpikes } from "../analysis/spikes.js";
import { computeContentSignals } from "../analysis/contentSignals.js";
import { computeRepetition, getCachedRepetition } from "./lib/repetition.js";
import { tierOf, planInfo, createSubscription, syncSubscription, cancelSubscription, validWebhookSignature, handlePreapprovalNotice } from "./lib/billing.js";
import { applyFreeTier, rangeAllowedFree } from "./lib/gating.js";
import { getWhatToPost, generateWhatToPost, writeScript, ideaToPlanItem, markInPlanner, getCachedTrends, trendsFresh, saveTrendsFromSearch } from "./lib/whatToPost.js";
import { HEALTH_WINDOW } from "../config/thresholds.js";
import { saveHealthSnapshot, getHealthHistory } from "./lib/healthHistory.js";
import { transcribeMediaBatch, transcribeMedia, getCachedTranscript, transcriptText, deepgramTranscribe, getTranscribeMeta, saveTranscribeMeta } from "./lib/transcribe.js";
import { categorizeContent, getCachedCategorization } from "./lib/categorize.js";
import { generatePostInsight } from "./lib/post-insight.js";
import { getNotes, addNote, deleteNote } from "./lib/post-notes.js";
import { generateIdeas, getCachedIdeas } from "./lib/ideas.js";
import { getChanges, addChange, deleteChange } from "./lib/changes.js";
import { fetchGrowth } from "./lib/growth.js";
import { fetchAudienceSignals } from "./lib/audienceSignals.js";
import { fetchDemographics } from "./lib/demographics.js";
import { fetchComments } from "./lib/comments.js";
import { analyzeSentiment, getCachedSentiment } from "./lib/sentiment.js";
import { runCompetitors, getCompetitorConfig, ownCompetitorStats } from "./lib/competitors.js";
import { fetchTags } from "./lib/tags.js";
import { predictPost } from "./lib/predict.js";
import { getPlan, addPlanItem, updatePlanItem, deletePlanItem, importIdeas } from "./lib/planner.js";
import { getChatMessages, clearChat, sendChatMessage, extractPlanItem, completePlanFields, listConversations, createConversation, renameConversation, deleteConversation, selectConversation, findAssistantMessage, structuredToPlanItem, updateAssistantStructured } from "./lib/chat.js";
import { buildLoginUrl, exchangeCodeForToken, exchangeForLongLivedToken } from "./lib/meta-oauth.js";
import { createState, consumeState } from "./lib/oauth-handoff.js";
import { getBranding, setBranding } from "./lib/branding.js";
import { getReports, getReport, createReport, updateReport, updateReportSources, deleteReport, getOrCreateWizard, saveWizardStep, finishWizard, refreshReportMetrics, duplicateReportAs } from "./lib/reports.js";
import { generateBackground } from "./lib/aiBackground.js";
import { fetchExternalPost, getActiveProvider, parseExternalUrl } from "./services/externalPostProvider.js";
// --- Viral Radar ---
import { search as viralSearch, quote as viralQuote, findCachedItem as findCachedViralItem, MAX_TERMS as VIRAL_MAX_TERMS } from "./lib/viral/index.js";
import { adaptVideo, reviseScript as reviseViralScript } from "./lib/viral/adapt.js";
import { getIdeas as getViralIdeas, getIdea as getViralIdea, saveIdea as saveViralIdea, updateIdea as updateViralIdea, deleteIdea as deleteViralIdea, ideaCounts as viralIdeaCounts, ideaAPlanItem, guionATexto } from "./lib/viral/library.js";
import { getUsage as getViralUsage, recordUsage as recordViralUsage, acquireLock as acquireViralLock, releaseLock as releaseViralLock } from "./lib/viral/usage.js";
import { getCatalog as getViralCatalog, measureCatalog as measureViralCatalog } from "./lib/viral/catalog.js";
import { getApifyBalance, resolveSource as resolveViralSource } from "./services/viralDiscovery.js";
import { clearSeen as clearViralSeen, seenCount as viralSeenCount } from "./lib/viral/seen.js";
import {
  getSearches as getViralSearches, getSearch as getViralSearch, recordSearch as recordViralSearch,
  deleteSearch as deleteViralSearch, clearSearches as clearViralSearches,
} from "./lib/viral/history.js";
import { styleStatus, importStyleFromPosts } from "./lib/viral/profile.js";
import { suggestTerms as suggestViralTerms, getCachedSuggestions as getCachedViralSuggestions } from "./lib/viral/suggest.js";
import { LANGS as VIRAL_LANGS } from "./lib/viral/translate.js";
import { MIN_VIEWS as VIRAL_MIN_VIEWS } from "./lib/viral/score.js";
import { getBillingProfile, setBillingProfile, getInvoices, getInvoice, createInvoice, updateInvoice, duplicateInvoice, deleteInvoice, markInvoiceSent, addInvoiceEvent, billingTemplate } from "./lib/invoices.js";
import { getEmailConfig, setEmailConfig, deleteEmailConfig } from "./lib/emailConfig.js";
import { sendMail, sendTestMail } from "./lib/mailer.js";
import {
  getInboxLink, createInboxLink, getIncoming, createIncoming,
  updateIncomingStatus, deleteIncoming, readIncomingDoc,
} from "./lib/billingInbox.js";
import { getCompanies, createCompany, updateCompany, deleteCompany } from "./lib/companies.js";
import { getCompanies as getBillingCompanies, createCompany as createBillingCompany, updateCompany as updateBillingCompany, deleteCompany as deleteBillingCompany, getCompanyById as getBillingCompanyById } from "./lib/billingCompanies.js";
import { getDocuments, saveDocument, updateDocument, deleteDocument, readDocumentFile, MIME_EXT } from "./lib/billingDocs.js";
import { getProposals, getProposal, createProposal, updateProposal, acceptProposal, deleteProposal, duplicateProposal, markProposalViewed, markProposalSent, setProposalLink, publicProposal, DEFAULT_INTRO } from "./lib/proposals.js";
import { getProposalCompanies, createProposalCompany, updateProposalCompany, deleteProposalCompany } from "./lib/proposalCompanies.js";
import { getProposalServices, createProposalService, updateProposalService, duplicateProposalService, deleteProposalService, deleteServicesOfCompany, SERVICE_CATEGORIES } from "./lib/proposalServices.js";
import { writeProposalText, translateProposalContent, importProposalReference, suggestMainServices, suggestServicesFromFile, writeProposalEmail } from "./lib/proposalAi.js";
import { getSuggestions, replacePendingSuggestions, setSuggestionStatus, deleteSuggestionsOfCompany } from "./lib/proposalSuggestions.js";
import { resolveShare } from "./lib/shareIndex.js";
import { quota, getUsage } from "./lib/quota.js";
import { rememberFbUser, deleteIgAccount, deleteFbUser, getDeletionRequest, parseSignedRequest } from "./lib/dataDeletion.js";
import * as rateFormula from "./config/rateFormula.js";
import { langOf, tx, translateErrorDetails, translateErrorText } from "./lib/lang.js";

dotenv.config();

const {
  GRAPH_API_VERSION = "v21.0",
  DEEPGRAM_API_KEY,
  OPENAI_API_KEY,
  PORT = 3001,
  // Login real con Facebook/Instagram (OAuth) — alternativa a pegar el
  // token a mano para el informe avanzado. Requiere que el dueño de esta
  // instancia haya agregado el producto "Facebook Login" a su app de Meta
  // y registrado META_OAUTH_REDIRECT_URI (la RAIZ del frontend) como Valid
  // OAuth Redirect URI — Meta redirige ahi con ?code&state, y el frontend
  // llama a /api/auth/complete para terminar el intercambio.
  META_APP_ID,
  META_APP_SECRET,
  META_OAUTH_REDIRECT_URI = "http://localhost:5173/",
} = process.env;

const app = express();
app.use(cors());
installDotReader(app, requireIgAuth);
// El branding, las miniaturas incrustadas del wizard de reportes y los
// documentos de cobro (cédula/RUT) viajan como base64 dentro del JSON.
// 25mb: el envío de una cuenta de cobro manda el PDF ya armado con los
// escaneos adjuntos, y base64 infla ~33% — 25MB es además el tope de
// adjunto que acepta Gmail, así que nada que entre acá lo va a superar.
app.use(express.json({ limit: "25mb" }));

// Idioma del pedido: el cliente manda X-Lang: es|en en cada llamada (cors()
// sin opciones refleja los headers pedidos en el preflight, asi que X-Lang
// ya esta permitido). req.lang = "es" por defecto.
app.use((req, res, next) => {
  req.lang = langOf(req);
  next();
});

// ------------------------------------------------------------
//  Frontend compilado (producción).
//  El client llama a /api/... con rutas relativas, así que en prod lo
//  servimos ya buildeado desde el MISMO origen: sin CORS, sin segundo
//  servicio, sin variable de URL de API. En dev esta carpeta no existe
//  (Vite sirve el front en :5173 con proxy a /api) y esto queda inerte.
// ------------------------------------------------------------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, "../../client/dist");
const HAS_CLIENT_BUILD = fs.existsSync(path.join(CLIENT_DIST, "index.html"));
if (HAS_CLIENT_BUILD) {
  app.use(express.static(CLIENT_DIST));
  // El build se compila con base "/instapulse/" porque en produccion la app
  // vive en sebasbayer.com/instapulse. Netlify proxea /instapulse/* hacia acá
  // ya sin el prefijo, asi que la linea de arriba alcanza para ese camino.
  //
  // Esta segunda linea es para el OTRO camino: entrar por el dominio de
  // Railway directo. Ahi el navegador pide /instapulse/assets/... tal cual
  // dice el HTML, y sin esto recibiria el index.html del fallback en vez del
  // JS. Es el que mantiene vivo el acceso de respaldo cuando el dominio
  // propio falla.
  app.use("/creatorpulse", express.static(CLIENT_DIST));
  // Ruta vieja (la app se llamaba InstaPulse): Netlify ya redirige
  // /instapulse -> /creatorpulse, esto cubre el acceso directo por Railway.
  app.use("/instapulse", express.static(CLIENT_DIST));
}

// Pequeno helper para mandar errores interpretados a la UI de forma uniforme.
// Con X-Lang: en, el mensaje y la pista se traducen (lib/lang.js).
function sendError(res, err) {
  const details = err.details || {
    status: 500,
    type: "error_interno",
    message: err.message || "Error interno del servidor.",
    hint: "Revisa los logs del backend.",
  };
  res.status(details.status || 500).json({ ok: false, error: translateErrorDetails(details, langOf(res.req)) });
}

// ---- Auth por request (multi-cuenta, sin base de datos) ----
// Cada pedido manda su propio token + ig-user-id; nunca se guardan en el
// servidor. req.ig = { accessToken, igUserId } queda listo para las rutas.
//
// El ig-user-id NO se cree a ciegas: muchas rutas solo leen/escriben archivos
// de esa cuenta (notas, reportes, cobros, correo...) sin tocar Instagram, asi
// que sin verificar, cualquiera con un id ajeno entraba a sus datos. Se le
// pregunta a Meta si ese token puede leer esa cuenta y se recuerda 10 min
// (por hash del token, nunca el token en claro) para no repetirlo en cada pedido.
const VERIFIED_TTL_MS = 10 * 60 * 1000;
const verifiedPairs = new Map(); // sha256(token):igUserId -> expiresAt

async function verifyIgOwnership(accessToken, igUserId) {
  const key = `${createHash("sha256").update(accessToken).digest("hex")}:${igUserId}`;
  const now = Date.now();
  if ((verifiedPairs.get(key) || 0) > now) return;
  const data = await graphGet({ version: GRAPH_API_VERSION, path: igUserId, params: { fields: "id" }, token: accessToken });
  if (String(data.id) !== String(igUserId)) {
    const err = new Error("El token no corresponde a esta cuenta.");
    err.details = { status: 401, type: "token_invalido", message: err.message, hint: "Iniciá sesión de nuevo." };
    throw err;
  }
  if (verifiedPairs.size > 5000) {
    for (const [k, exp] of verifiedPairs) if (exp <= now) verifiedPairs.delete(k);
  }
  verifiedPairs.set(key, now + VERIFIED_TTL_MS);
}

async function requireIgAuth(req, res, next) {
  const accessToken = req.headers["x-ig-access-token"];
  const igUserId = String(req.headers["x-ig-user-id"] || "");
  if (!accessToken || !/^\d{5,25}$/.test(igUserId)) {
    return sendError(res, {
      details: {
        status: 401,
        type: "credenciales_faltantes",
        message: "Faltan credenciales de Instagram en el pedido.",
        hint: "Iniciá sesión de nuevo.",
      },
    });
  }
  try {
    await verifyIgOwnership(accessToken, igUserId);
  } catch (err) {
    // Sin permiso sobre esa cuenta = credencial invalida para este pedido.
    if (err.details?.status === 403) err.details = { ...err.details, status: 401 };
    return sendError(res, err);
  }
  req.ig = { accessToken, igUserId };
  next();
}

// Solo el token (para /api/find-ig-user-id, que existe justamente para
// descubrir el igUserId antes de tenerlo).
function requireIgToken(req, res, next) {
  const accessToken = req.headers["x-ig-access-token"];
  if (!accessToken) {
    return sendError(res, {
      details: {
        status: 401,
        type: "credenciales_faltantes",
        message: "Falta el Access Token.",
        hint: "Pegá tu Access Token para continuar.",
      },
    });
  }
  req.igToken = accessToken;
  next();
}

// ------------------------------------------------------------
//  GET /api/health
//  Comprueba que el token + ig-user-id funcionan (paso de verificacion
//  del login). Devuelve username y followers_count, o un error legible.
// ------------------------------------------------------------
app.get("/api/health", requireIgAuth, async (req, res) => {
  try {
    const data = await graphGet({
      version: GRAPH_API_VERSION,
      path: req.ig.igUserId,
      params: { fields: "username,followers_count,media_count" },
      token: req.ig.accessToken,
    });

    res.json({
      ok: true,
      apiVersion: GRAPH_API_VERSION,
      account: {
        igUserId: req.ig.igUserId,
        username: data.username,
        followersCount: data.followers_count,
        mediaCount: data.media_count,
      },
      raw: data,
    });
  } catch (err) {
    console.error("\n[/api/health] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// ---- Helpers reutilizables (los usan las rutas y /api/report) ----

// Alcance a no seguidores y follows/unfollows (indice de salud). 6h de cache;
// si falla, el indice sigue sin esas reglas.
function getAudienceSignals(ig, refresh, allowStale = false) {
  return withCache(`signals:${ig.igUserId}`, refresh, () =>
    fetchAudienceSignals({ version: GRAPH_API_VERSION, igUserId: ig.igUserId, token: ig.accessToken }), 6 * 60 * 60 * 1000, { allowStale }
  ).catch(() => null);
}

async function getAccountData(refresh, ig, allowStale = false) {
  // 24h: el perfil/insights de cuenta se traen 1 vez al dia, no en cada
  // visita al dashboard — "Actualizar datos" sigue forzando refresh al toque.
  return withCache(`account:${ig.igUserId}`, refresh, async () => {
    // Datos basicos del perfil.
    const profile = await graphGet({
      version: GRAPH_API_VERSION,
      path: ig.igUserId,
      params: { fields: "username,followers_count,media_count" },
      token: ig.accessToken,
    });

    // Insights de cuenta (cada metrica por separado, con degradacion).
    const insights = await fetchAccountInsights({
      version: GRAPH_API_VERSION,
      igUserId: ig.igUserId,
      token: ig.accessToken,
    });

    return {
      ok: true,
      profile: {
        username: profile.username,
        followersCount: profile.followers_count,
        mediaCount: profile.media_count,
      },
      insights: insights.values,
      insightsErrors: insights.errors, // que metricas no estan disponibles
    };
  }, 24 * 60 * 60 * 1000, { allowStale });
}

// Periodo de analisis que elige el usuario en el selector de fechas:
//  - "50" (por defecto): las ultimas N publicaciones (max 100).
//  - "7d" | "14d" | "30d" | "90d" | "180d" | "365d": todas las publicaciones de ese rango.
//  - "2026-07-01_2026-08-15": rango personalizado (fechas inclusive).
// Se acepta ?range= (nuevo) o ?limit= (compatibilidad).
const RANGE_DAYS = new Set([7, 14, 30, 90, 180, 365]);
const MAX_RANGE_POSTS = 400; // tope de seguridad para cuentas que publican muchisimo
const MAX_SCAN_PAGES = 30; // hasta ~3000 publicaciones recorridas buscando un rango viejo

function rangeSpec(query = {}) {
  const r = String(query.range || "");
  const m = /^(\d+)d$/.exec(r);
  if (m && RANGE_DAYS.has(Number(m[1]))) return `${m[1]}d`;
  const c = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(r);
  if (c && !Number.isNaN(Date.parse(c[1])) && !Number.isNaN(Date.parse(c[2])) && c[1] <= c[2]) return r;
  const n = parseInt(r || query.limit, 10);
  return Math.min(Number.isFinite(n) && n > 0 ? n : 50, 100);
}

// Ejecuta fn sobre items con concurrencia limitada (para no disparar cientos
// de llamadas a Instagram a la vez en rangos largos).
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    })
  );
  return out;
}

const MEDIA_FIELDS = "id,media_type,media_product_type,timestamp,caption,like_count,comments_count,permalink,thumbnail_url,media_url";

// Limites [desde, hasta] en ms de un spec de fechas, o null si es "ultimas N".
function rangeBounds(spec) {
  if (typeof spec !== "string") return null;
  const c = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(spec);
  // Fechas del usuario en hora Colombia (UTC-5): de 00:00 del inicio a 23:59 del final.
  if (c) return [Date.parse(`${c[1]}T00:00:00-05:00`), Date.parse(`${c[2]}T23:59:59-05:00`)];
  const days = parseInt(spec, 10);
  return days ? [Date.now() - days * 24 * 60 * 60 * 1000, Date.now()] : null;
}

async function listMedia(spec, ig) {
  const bounds = rangeBounds(spec);
  if (!bounds) {
    const list = await graphGet({ version: GRAPH_API_VERSION, path: `${ig.igUserId}/media`, params: { fields: MEDIA_FIELDS, limit: spec }, token: ig.accessToken });
    return list.data || [];
  }
  // Rango por fechas: se pagina hasta pasar el inicio (los posts vienen del
  // mas nuevo al mas viejo); los posteriores al final del rango se saltan.
  const [since, until] = bounds;
  const out = [];
  let after;
  let pages = 0;
  while (out.length < MAX_RANGE_POSTS && pages++ < MAX_SCAN_PAGES) {
    const page = await graphGet({
      version: GRAPH_API_VERSION,
      path: `${ig.igUserId}/media`,
      params: { fields: MEDIA_FIELDS, limit: 100, after },
      token: ig.accessToken,
    });
    const items = page.data || [];
    let reachedCutoff = false;
    for (const m of items) {
      const t = Date.parse(m.timestamp);
      if (t < since) {
        reachedCutoff = true;
        break;
      }
      if (t <= until) out.push(m);
    }
    after = page.paging?.cursors?.after;
    if (reachedCutoff || !page.paging?.next || !items.length) break;
  }
  return out.slice(0, MAX_RANGE_POSTS);
}

async function getMediaData(limit, refresh, ig, allowStale = false) {
  // 24h por la misma razon: los insights de cada post (una llamada por post
  // a la Graph API) no hace falta repetirlos en cada F5 de la pagina.
  const spec = typeof limit === "string" ? limit : rangeSpec({ limit });
  return withCache(`media:${ig.igUserId}:${spec}`, refresh, async () => {
    // 1) Lista de medias con campos basicos (N ultimas o todo el rango).
    const list = await listMedia(spec, ig);

    // 2) Insights por cada media (con concurrencia limitada y degradacion).
    const medias = await mapLimit(list, 8, async (m) => {
      const ins = await fetchMediaInsights({
        version: GRAPH_API_VERSION,
        mediaId: m.id,
        mediaProductType: m.media_product_type,
        token: ig.accessToken,
      });
      const cachedT = getCachedTranscript(ig.igUserId, m.id);
      return {
        id: m.id,
        mediaType: m.media_type,
        mediaProductType: m.media_product_type,
        timestamp: m.timestamp,
        caption: m.caption || "",
        likeCount: m.like_count,
        commentsCount: m.comments_count,
        permalink: m.permalink,
        thumbnailUrl: m.thumbnail_url || null,
        mediaUrl: m.media_url || null, // URL del video (para transcribir); expira
        transcript: transcriptText(cachedT), // voz, o descripcion visual si no hay
        durationSec: cachedT?.duration ?? null, // largo del Reel (lo mide Deepgram al transcribir)
        insights: ins.values,
        insightsUsedMetrics: ins.usedMetrics,
        insightsError: ins.error,
      };
    });

    return { ok: true, count: medias.length, range: spec, media: medias };
  }, 24 * 60 * 60 * 1000, { allowStale });
}

// ------------------------------------------------------------
//  GET /api/account
// ------------------------------------------------------------
app.get("/api/account", requireIgAuth, async (req, res) => {
  const refresh = req.query.refresh === "1" || req.query.refresh === "true";
  try {
    const result = await getAccountData(refresh, req.ig);
    res.json(result);
  } catch (err) {
    console.error("\n[/api/account] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// ------------------------------------------------------------
//  GET /api/media?limit=50
// ------------------------------------------------------------
app.get("/api/media", requireIgAuth, async (req, res) => {
  const refresh = req.query.refresh === "1" || req.query.refresh === "true";
  const limit = rangeSpec(req.query);
  try {
    const result = await getMediaData(limit, refresh, req.ig);
    res.json(result);
  } catch (err) {
    console.error("\n[/api/media] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// ------------------------------------------------------------
//  GET /api/report?limit=50
//  Cuenta + posts + analisis (indice de quemado) en una sola llamada.
// ------------------------------------------------------------
app.get("/api/report", requireIgAuth, async (req, res) => {
  const refresh = req.query.refresh === "1" || req.query.refresh === "true";
  // ?stale=1: si el cache de 24h ya vencio, devuelve igual los datos de la
  // ultima vez (marcados stale) en vez de hacer esperar al usuario. El
  // frontend los muestra al instante y pide la version fresca por detras.
  const allowStale = req.query.stale === "1";
  const ig = req.ig;
  // Free: hasta 50 publicaciones o 30 dias; un rango mas largo cae a las ultimas 50.
  const tier = tierOf(ig.igUserId);
  let limit = rangeSpec(req.query);
  const rangeLocked = tier === "free" && !rangeAllowedFree(limit);
  if (rangeLocked) limit = 50;

  try {
    // El indice de salud usa siempre las ultimas 50 publicaciones (asi no
    // cambia con el rango que se mira); si el rango ya es ese, se reusa.
    const sameWindow = limit === HEALTH_WINDOW.posts;
    const [account, media, healthMedia, signals] = await Promise.all([
      getAccountData(refresh, ig, allowStale),
      getMediaData(limit, refresh, ig, allowStale),
      sameWindow ? null : getMediaData(HEALTH_WINDOW.posts, false, ig, true).catch(() => null),
      getAudienceSignals(ig, refresh, allowStale),
    ]);
    const healthData = sameWindow ? media : healthMedia;

    // Fatiga tematica y repeticion (usan el ultimo analisis con IA guardado).
    const contentSignals = computeContentSignals({
      media: healthData?.media || media.media,
      categorization: getCachedCategorization(ig.igUserId),
      repetition: getCachedRepetition(ig.igUserId),
    });
    const analysis = analyze({
      account: account.profile,
      media: media.media,
      lang: req.lang,
      healthMedia: healthData?.media || null,
      signals,
      contentSignals,
    });
    analysis.contentSignals = contentSignals;

    // Foto diaria del indice (solo con datos frescos, para no guardar el de ayer como de hoy).
    if (healthData && !account.stale && !healthData.stale) saveHealthSnapshot(ig.igUserId, analysis, account.profile.followersCount);
    analysis.healthHistory = getHealthHistory(ig.igUserId).slice(-90);

    // Si ya se corrio la categorizacion / ideas con IA, se adjuntan al reporte.
    if (analysis.contentIntelligence) {
      analysis.contentIntelligence.categorization = getCachedCategorization(ig.igUserId);
      analysis.contentIntelligence.ideas = getCachedIdeas(ig.igUserId);
    }

    // Fase 7-8: trayectoria de crecimiento + demografia de audiencia.
    // Se cachean 6h (cambian poco) y nunca rompen el reporte si fallan.
    const [growth, demographics, tagged] = await Promise.all([
      withCache(`growth:${ig.igUserId}`, refresh, () =>
        fetchGrowth({
          version: GRAPH_API_VERSION,
          igUserId: ig.igUserId,
          token: ig.accessToken,
          currentFollowers: account.profile.followersCount,
        }), 6 * 60 * 60 * 1000, { allowStale }
      ).catch((e) => ({ ok: false, error: { message: e.message } })),
      withCache(`demographics:${ig.igUserId}`, refresh, () =>
        fetchDemographics({
          version: GRAPH_API_VERSION,
          igUserId: ig.igUserId,
          token: ig.accessToken,
        }), 6 * 60 * 60 * 1000, { allowStale }
      ).catch((e) => ({ ok: false, error: { message: e.message } })),
      withCache(`tags:${ig.igUserId}`, refresh, () =>
        fetchTags({
          version: GRAPH_API_VERSION,
          igUserId: ig.igUserId,
          token: ig.accessToken,
        }), 6 * 60 * 60 * 1000, { allowStale }
      ).catch((e) => ({ ok: false, error: { message: e.message } })),
    ]);
    // Con un periodo por fechas, la serie diaria de seguidores se recorta a
    // ese rango (Instagram solo da 30 dias; lo que no haya, no se inventa).
    const bounds = rangeBounds(limit);
    analysis.growth =
      bounds && Array.isArray(growth?.daily)
        ? { ...growth, daily: growth.daily.filter((d) => { const t = Date.parse(`${d.date}T12:00:00-05:00`); return t >= bounds[0] && t <= bounds[1]; }) }
        : growth;
    analysis.demographics = demographics;
    analysis.audienceSignals = signals; // alcance a no seguidores y follows/unfollows (28 dias vs anteriores)
    if (analysis.mentions) analysis.mentions.tagged = tagged;
    analysis.sentiment = getCachedSentiment(ig.igUserId); // solo si ya se corrio /api/sentiment
    // Picos de las graficas con su causa (post disparado, mencion...).
    analysis.spikes = explainSpikes({
      growthDaily: Array.isArray(analysis.growth?.daily) ? analysis.growth.daily : [],
      posts: analysis.posts,
      categorization: analysis.contentIntelligence?.categorization,
      tagged: tagged?.items || [],
    });

    // Cuando se corrieron por ultima vez la transcripcion y el analisis con
    // IA (para el letrero del home y el aviso del analisis mensual).
    const categorization = analysis.contentIntelligence?.categorization;
    const transcribeMeta = getTranscribeMeta(ig.igUserId);
    analysis.aiStatus = {
      lastTranscribeAt: transcribeMeta?.lastRunAt || null,
      transcribedReels: media.media.filter((m) => m.transcript).length,
      totalReels: media.media.filter((m) => m.mediaProductType === "REELS" || m.mediaType === "VIDEO").length,
      lastAnalysisAt: categorization?.generatedAt || null,
      analysisModel: categorization?.model || null,
      analysisVersion: categorization?.version || 1,
    };
    analysis.competitors = getCompetitorConfig(ig.igUserId); // solo si ya se corrio /api/competitors
    // Plan: una cuenta Free recibe el analisis recortado (lib/gating.js).
    if (tier === "free") applyFreeTier(analysis);
    analysis.plan = { ...planInfo(ig.igUserId), rangeLocked };

    res.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      // true si algo vino del cache vencido: el frontend dispara la actualizacion.
      stale: !!(account.stale || media.stale || growth?.stale || demographics?.stale || tagged?.stale || signals?.stale),
      range: limit,
      account,
      analysis,
    });
  } catch (err) {
    console.error("\n[/api/report] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// Si el usuario pulsa "Detener", el navegador corta la conexion: esta señal
// avisa a Deepgram/OpenAI/ffmpeg para no seguir gastando en algo que nadie va a leer.
function abortOnDisconnect(res) {
  const ac = new AbortController();
  res.on("close", () => {
    if (!res.writableFinished) ac.abort();
  });
  return ac.signal;
}

// ------------------------------------------------------------
//  POST /api/transcribe
//  Transcribe (con Deepgram) el audio de todos los Reels y lo cachea
//  en disco. La primera vez tarda; luego usa cache. Idempotente.
// ------------------------------------------------------------
app.post("/api/transcribe", requireIgAuth, quota("transcripcion"), async (req, res) => {
  if (!DEEPGRAM_API_KEY) {
    return sendError(res, {
      details: {
        status: 500,
        type: "config_faltante",
        message: "No hay DEEPGRAM_API_KEY configurada.",
        hint: "Consigue una key gratis en https://console.deepgram.com y ponla en server/.env.",
      },
    });
  }
  const force = req.query.force === "1" || req.query.force === "true";
  const limit = rangeSpec(req.query);

  try {
    // Usa URLs frescas (las media_url expiran): refresco forzado del listado.
    const mediaData = await getMediaData(limit, true, req.ig);
    const signal = abortOnDisconnect(res);
    const results = await transcribeMediaBatch(req.ig.igUserId, mediaData.media, DEEPGRAM_API_KEY, { concurrency: 3, force, openaiKey: OPENAI_API_KEY, lang: req.lang, signal });
    if (signal.aborted) return console.log(`[/api/transcribe] detenido por el usuario (${req.ig.igUserId}).`);

    const list = Object.values(results);
    const summary = {
      ok: true,
      totalReels: list.length,
      transcritos: list.filter((r) => r.transcript && !r.error).length,
      desdeCache: list.filter((r) => r.cached).length,
      nuevos: list.filter((r) => r.transcript && !r.cached && !r.error).length,
      errores: list.filter((r) => r.error).map((r) => ({ mediaId: r.mediaId, error: r.error })),
    };

    saveTranscribeMeta(req.ig.igUserId, { lastRunAt: new Date().toISOString(), totalReels: summary.totalReels, transcritos: summary.transcritos });
    console.log(`\n[/api/transcribe] ${summary.transcritos}/${summary.totalReels} reels con transcripcion.`);
    res.json(summary);
  } catch (err) {
    console.error("\n[/api/transcribe] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// ------------------------------------------------------------
//  POST /api/transcribe/:mediaId
//  Transcribe un solo video (detalle de publicacion). Reusa
//  transcribeMedia() con una media_url fresca.
// ------------------------------------------------------------
app.post("/api/transcribe/:mediaId", requireIgAuth, quota("transcripcion"), async (req, res) => {
  if (!DEEPGRAM_API_KEY) {
    return sendError(res, {
      details: {
        status: 500,
        type: "config_faltante",
        message: "No hay DEEPGRAM_API_KEY configurada.",
        hint: "Consigue una key gratis en https://console.deepgram.com y ponla en server/.env.",
      },
    });
  }
  const force = req.query.force === "1" || req.query.force === "true";

  try {
    // URLs frescas (las media_url expiran): refresco forzado del listado.
    const mediaData = await getMediaData(100, true, req.ig);
    const media = mediaData.media.find((m) => m.id === req.params.mediaId);
    if (!media) {
      return sendError(res, { details: { status: 404, type: "media", message: "Publicación no encontrada.", hint: "" } });
    }
    const result = await transcribeMedia({ igUserId: req.ig.igUserId, mediaId: media.id, mediaUrl: media.mediaUrl, apiKey: DEEPGRAM_API_KEY, force, caption: media.caption, thumbnailUrl: media.thumbnailUrl, openaiKey: OPENAI_API_KEY, lang: req.lang });
    if (result.error) {
      return sendError(res, { details: { status: 400, type: "transcripcion", message: result.error, hint: "" } });
    }
    console.log(`\n[/api/transcribe/${media.id}] transcrito (cache=${result.cached}).`);
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error("\n[/api/transcribe/:mediaId] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// ------------------------------------------------------------
//  POST /api/categorize
//  Usa OpenAI para agrupar transcripciones+captions en categorias
//  y tipos de hook. Requiere haber transcrito antes (para mejor calidad).
// ------------------------------------------------------------
app.post("/api/categorize", requireIgAuth, quota("analisis"), async (req, res) => {
  if (!OPENAI_API_KEY) {
    return sendError(res, {
      details: {
        status: 500,
        type: "config_faltante",
        message: "No hay OPENAI_API_KEY configurada.",
        hint: "Consigue una key en https://platform.openai.com/api-keys y ponla en server/.env.",
      },
    });
  }
  const force = req.query.force === "1" || req.query.force === "true";
  const limit = rangeSpec(req.query);

  try {
    const signal = abortOnDisconnect(res);
    const [account, mediaData, signals] = await Promise.all([
      getAccountData(false, req.ig),
      getMediaData(limit, false, req.ig), // usa transcripciones cacheadas
      getAudienceSignals(req.ig, false, true),
    ]);
    // "Te estas repitiendo": embeddings de las transcripciones (cada Reel se
    // paga una vez). Va antes del modelo para que el diagnostico lo use.
    const isPro = tierOf(req.ig.igUserId) === "pro";
    const repetition = !isPro ? null : await computeRepetition(req.ig.igUserId, mediaData.media, { apiKey: OPENAI_API_KEY, signal }).catch((err) => {
      if (!signal.aborted) console.error("[/api/categorize] repetición falló:", err.message);
      return null;
    });
    if (signal.aborted) return;
    // Fatiga con las categorias del analisis anterior (las nuevas salen de esta corrida).
    const contentSignals = computeContentSignals({ media: mediaData.media, categorization: getCachedCategorization(req.ig.igUserId), repetition });
    // Contexto numerico de la cuenta: el modelo compara cada post contra esto.
    const analysis = analyze({ account: account.profile, media: mediaData.media, signals, contentSignals, lang: req.lang });
    const context = {
      username: account.profile.username,
      seguidores: account.profile.followersCount,
      publicacionesTotales: account.profile.mediaCount,
      erPromedio: analysis.stats.avgEngagementRate,
      rangoSanoER: analysis.benchmark?.engagementRange,
      alcanceMedio: analysis.stats.meanReach,
      reachRate: analysis.stats.reachRate,
      porFormato: analysis.stats.byFormat,
      indiceDeQuemado: analysis.burnIndex,
      zona: analysis.zone,
      mejoresHorarios: analysis.contentIntelligence?.timing?.recommendation || null,
      captions: analysis.deepContent?.captions?.insights || [],
      hashtags: analysis.deepContent?.hashtags?.recomendacion || "",
      // Salud por area (100 = sano) con su causa principal, y señales de contenido (Pro).
      ...(isPro
        ? {
            saludPorArea: (analysis.healthSubIndices || []).filter((x) => x.health != null).map((x) => ({ area: x.key, salud: x.health, causa: x.mainCause?.text || null })),
            alertas: analysis.healthAlerts || [],
            temasGastados: contentSignals.topicFatigue.filter((f) => f.fatigued).map((f) => ({ tema: f.nombre, cambioPct: f.changePct, partDeLoQuePublica: f.recentShare })),
            retencionPorHook: contentSignals.hookRetention,
            reelsQueSeRepiten: repetition?.ok ? repetition.pairs : [],
          }
        : {}),
    };
    const result = await categorizeContent(req.ig.igUserId, mediaData.media, { apiKey: OPENAI_API_KEY, force, context, lang: req.lang, signal });
    if (!result.ok) {
      return sendError(res, {
        details: { status: 400, type: "categorizacion", message: result.error, hint: "" },
      });
    }
    console.log(
      `\n[/api/categorize] ${result.categorias.length} categorias, ${result.hooks.length} hooks (cache=${result.cached}).`
    );
    res.json(result);
  } catch (err) {
    if (res.destroyed) return console.log(`[/api/categorize] detenido por el usuario (${req.ig.igUserId}).`);
    console.error("\n[/api/categorize] ERROR:", err.message, "\n");
    sendError(res, {
      details: { status: 500, type: "categorizacion", message: err.message, hint: "Revisa la OPENAI_API_KEY y la conexion." },
    });
  }
});

// ------------------------------------------------------------
//  POST /api/ideas
//  Genera ideas de contenido para 2 semanas (requiere categorizacion previa).
// ------------------------------------------------------------
app.post("/api/ideas", requireIgAuth, quota("analisis"), async (req, res) => {
  if (!OPENAI_API_KEY) {
    return sendError(res, {
      details: {
        status: 500,
        type: "config_faltante",
        message: "No hay OPENAI_API_KEY configurada.",
        hint: "Ponla en server/.env como OPENAI_API_KEY.",
      },
    });
  }
  const force = req.query.force === "1" || req.query.force === "true";
  const limit = rangeSpec(req.query);
  const ig = req.ig;

  try {
    const [account, media] = await Promise.all([getAccountData(false, ig), getMediaData(limit, false, ig)]);
    const analysis = analyze({ account: account.profile, media: media.media });
    const categorization = getCachedCategorization(ig.igUserId);

    // Ejemplos reales: los 3 posts con mejor ER (arranque de su transcripcion/caption).
    const ejemplos = [...analysis.posts]
      .filter((p) => p.engagementRate != null)
      .sort((a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0))
      .slice(0, 3)
      .map((p) => (p.transcript || p.caption || "").replace(/\s+/g, " ").slice(0, 280))
      .filter(Boolean);

    const context = {
      username: account.profile.username,
      baselineER: categorization?.baselineER ?? analysis.stats.avgEngagementRate,
      categorizacion: categorization,
      timing: analysis.contentIntelligence?.timing,
      byFormat: analysis.stats.byFormat,
      ejemplos,
    };

    const result = await generateIdeas(ig.igUserId, context, { apiKey: OPENAI_API_KEY, force, lang: req.lang });
    if (!result.ok) {
      return sendError(res, { details: { status: 400, type: "ideas", message: result.error, hint: "" } });
    }
    console.log(`\n[/api/ideas] ${result.calendario.length} ideas (cache=${result.cached}).`);
    res.json(result);
  } catch (err) {
    console.error("\n[/api/ideas] ERROR:", err.message, "\n");
    sendError(res, {
      details: { status: 500, type: "ideas", message: err.message, hint: "Revisa la OPENAI_API_KEY y la conexion." },
    });
  }
});

// ------------------------------------------------------------
//  POST /api/posts/:mediaId/insight
//  Resumen inteligente de UN post real (que funciono/no funciono/
//  recomendaciones), comparado contra el promedio de la cuenta.
// ------------------------------------------------------------
app.post("/api/posts/:mediaId/insight", requireIgAuth, quota("analisis"), async (req, res) => {
  if (!OPENAI_API_KEY) {
    return sendError(res, {
      details: {
        status: 500,
        type: "config_faltante",
        message: "No hay OPENAI_API_KEY configurada.",
        hint: "Consigue una key en https://platform.openai.com/api-keys y ponla en server/.env.",
      },
    });
  }
  const force = req.query.force === "1" || req.query.force === "true";
  const ig = req.ig;

  try {
    const [account, media] = await Promise.all([getAccountData(false, ig), getMediaData(100, false, ig)]);
    const analysis = analyze({ account: account.profile, media: media.media });
    const post = analysis.posts.find((p) => p.id === req.params.mediaId);
    if (!post) {
      return sendError(res, { details: { status: 404, type: "media", message: "Publicación no encontrada.", hint: "" } });
    }

    const categorization = getCachedCategorization(ig.igUserId);
    const categoria = categorization?.ok ? categorization.categorias.find((c) => c.postIds?.includes(post.id))?.nombre : null;
    const hook = categorization?.ok ? categorization.hooks?.find((h) => h.postIds?.includes(post.id))?.nombre : null;

    const withER = analysis.posts.filter((p) => p.engagementRate != null);
    const accountAvgER = withER.length ? Number((withER.reduce((s, p) => s + p.engagementRate, 0) / withER.length).toFixed(2)) : 0;
    const withReach = analysis.posts.filter((p) => typeof p.insights?.reach === "number");
    const accountAvgReach = withReach.length ? withReach.reduce((s, p) => s + p.insights.reach, 0) / withReach.length : 0;

    const result = await generatePostInsight(ig.igUserId, { post, categoria, hook, accountAvgER, accountAvgReach }, { apiKey: OPENAI_API_KEY, force, lang: req.lang });
    if (!result.ok) {
      return sendError(res, { details: { status: 400, type: "resumen_post", message: result.error, hint: "" } });
    }
    console.log(`\n[/api/posts/${post.id}/insight] generado (cache=${result.cached}).`);
    res.json(result);
  } catch (err) {
    console.error("\n[/api/posts/:mediaId/insight] ERROR:", err.message, "\n");
    sendError(res, {
      details: { status: 500, type: "resumen_post", message: err.message, hint: "Revisa la OPENAI_API_KEY y la conexion." },
    });
  }
});

// ------------------------------------------------------------
//  POST /api/sentiment
//  Trae los comentarios de los posts con mas conversacion y los
//  analiza con IA (tono, temas, preguntas frecuentes, spam).
// ------------------------------------------------------------
app.post("/api/sentiment", requireIgAuth, quota("analisis"), async (req, res) => {
  if (!OPENAI_API_KEY) {
    return sendError(res, {
      details: { status: 500, type: "config_faltante", message: "No hay OPENAI_API_KEY configurada.", hint: "Ponla en server/.env como OPENAI_API_KEY." },
    });
  }
  const force = req.query.force === "1" || req.query.force === "true";
  const ig = req.ig;
  try {
    const commentsData = await fetchComments({ version: GRAPH_API_VERSION, igUserId: ig.igUserId, token: ig.accessToken });
    if (!commentsData.ok) {
      return sendError(res, {
        details: {
          status: 400,
          type: "comentarios",
          message: commentsData.error?.message || "No se pudieron obtener comentarios.",
          hint: commentsData.error?.hint || "Puede faltar el permiso instagram_manage_comments, o tus posts aún no tienen comentarios.",
        },
      });
    }
    const result = await analyzeSentiment(ig.igUserId, commentsData, { apiKey: OPENAI_API_KEY, force, lang: req.lang });
    if (!result.ok) {
      return sendError(res, { details: { status: 400, type: "sentimiento", message: result.error, hint: "" } });
    }
    console.log(`\n[/api/sentiment] ${result.totalComentarios} comentarios de ${result.postsAnalizados} posts (cache=${result.cached}).`);
    res.json(result);
  } catch (err) {
    console.error("\n[/api/sentiment] ERROR:", err.message, "\n");
    sendError(res, { details: { status: 500, type: "sentimiento", message: err.message, hint: "Revisa la OPENAI_API_KEY y la conexion." } });
  }
});

// ------------------------------------------------------------
//  POST /api/predict
//  Predice el rendimiento de una idea ANTES de publicarla, usando
//  los patrones historicos reales de la cuenta + IA.
// ------------------------------------------------------------
app.post("/api/predict", requireIgAuth, quota("analisis"), async (req, res) => {
  const { descripcion, formato = "Reel", tieneCTA = false, dia = null, hora = null } = req.body || {};
  const ig = req.ig;
  try {
    const [account, media] = await Promise.all([getAccountData(false, ig), getMediaData(50, false, ig)]);
    const analysis = analyze({ account: account.profile, media: media.media });
    const categorization = getCachedCategorization(ig.igUserId);

    const ctx = {
      followers: account.profile.followersCount,
      baselineER: analysis.stats.avgEngagementRate,
      meanReach: analysis.stats.meanReach,
      erRange: analysis.benchmark?.engagementRange,
      formats: analysis.deepContent?.formats?.formatos || [],
      byDay: analysis.contentIntelligence?.timing?.byDay || [],
      cta: analysis.deepContent?.captions?.cta || null,
      categorias: categorization?.categorias || [],
      hooks: categorization?.hooks || [],
      recetaGanadora: analysis.winningFormula?.ok ? analysis.winningFormula.template.join(" ") : null,
    };

    const result = await predictPost({ descripcion, formato, tieneCTA, dia, hora }, ctx, { apiKey: OPENAI_API_KEY, lang: req.lang });
    if (!result.ok) {
      return sendError(res, { details: { status: 400, type: "prediccion", message: result.error, hint: "" } });
    }
    res.json(result);
  } catch (err) {
    console.error("\n[/api/predict] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// ------------------------------------------------------------
//  Chat de estrategia (pestaña Estrategia)
//  GET    /api/chat  -> historial de la conversacion
//  POST   /api/chat  -> {message} manda un turno; responde el estratega IA
//  DELETE /api/chat  -> borra la conversacion
// ------------------------------------------------------------
app.get("/api/chat", requireIgAuth, (req, res) => {
  const id = req.query.conversation ? String(req.query.conversation) : null;
  const messages = id ? selectConversation(req.ig.igUserId, id) : getChatMessages(req.ig.igUserId);
  res.json({ ok: true, messages, ...listConversations(req.ig.igUserId) });
});

app.delete("/api/chat", requireIgAuth, (req, res) => {
  res.json({ ok: true, messages: clearChat(req.ig.igUserId), ...listConversations(req.ig.igUserId) });
});

// Conversaciones guardadas.
app.get("/api/chat/conversations", requireIgAuth, (req, res) => res.json({ ok: true, ...listConversations(req.ig.igUserId) }));
app.post("/api/chat/conversations", requireIgAuth, (req, res) => res.json({ ok: true, ...createConversation(req.ig.igUserId) }));
app.patch("/api/chat/conversations/:id", requireIgAuth, (req, res) => {
  const c = renameConversation(req.ig.igUserId, req.params.id, req.body?.title);
  if (!c) return sendError(res, { details: { status: 404, type: "chat", message: "Conversación no encontrada.", hint: "" } });
  res.json({ ok: true, conversation: c, ...listConversations(req.ig.igUserId) });
});
app.delete("/api/chat/conversations/:id", requireIgAuth, (req, res) => res.json({ ok: true, ...deleteConversation(req.ig.igUserId, req.params.id) }));
// Edición manual de una respuesta estructurada (guion, copy, publicación).
app.patch("/api/chat/messages/:id", requireIgAuth, (req, res) => {
  const m = updateAssistantStructured(req.ig.igUserId, req.params.id, req.body?.structured || {});
  if (!m) return sendError(res, { details: { status: 404, type: "chat", message: "Mensaje no encontrado.", hint: "" } });
  res.json({ ok: true, message: m });
});

// Contexto completo de la cuenta para el estratega IA (chat y completado de
// piezas). Usa las caches; no dispara llamadas nuevas a Instagram.
async function buildStrategistContext(ig) {
  const [account, media, signals] = await Promise.all([getAccountData(false, ig), getMediaData(50, false, ig), getAudienceSignals(ig, false, true)]);
  const contentSignals = computeContentSignals({ media: media.media, categorization: getCachedCategorization(ig.igUserId), repetition: getCachedRepetition(ig.igUserId) });
  const analysis = analyze({ account: account.profile, media: media.media, signals, contentSignals });
  const categorization = getCachedCategorization(ig.igUserId);

  const demographics = await withCache(`demographics:${ig.igUserId}`, false, () =>
    fetchDemographics({ version: GRAPH_API_VERSION, igUserId: ig.igUserId, token: ig.accessToken }), 6 * 60 * 60 * 1000
  ).catch(() => null);

  // Ejemplos reales: arranques de los 3 posts con mejor ER (para imitar su voz).
  const ejemplos = [...analysis.posts]
    .filter((p) => p.engagementRate != null)
    .sort((a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0))
    .slice(0, 3)
    .map((p) => (p.transcript || p.caption || "").replace(/\s+/g, " ").slice(0, 220))
    .filter(Boolean);

  return {
    username: account.profile.username,
    followers: account.profile.followersCount,
    baselineER: categorization?.baselineER ?? analysis.stats.avgEngagementRate,
    erRange: analysis.benchmark?.engagementRange,
    meanReach: analysis.stats.meanReach,
    categorias: categorization?.categorias || [],
    hooks: categorization?.hooks || [],
    recetaGanadora: analysis.winningFormula?.ok ? analysis.winningFormula.template.join(" ") : null,
    formats: analysis.deepContent?.formats?.formatos || [],
    captions: analysis.deepContent?.captions || null,
    hashtags: analysis.deepContent?.hashtags || null,
    timing: analysis.contentIntelligence?.timing || null,
    demographics,
    sentiment: getCachedSentiment(ig.igUserId),
    ejemplos,
    // Insumos del análisis profundo y del resto de la app.
    diagnostico: categorization?.diagnostico || null,
    salud: {
      burnIndex: analysis.burnIndex,
      zone: analysis.zone,
      diagnosis: analysis.diagnosis,
      factores: Object.values(analysis.breakdown || {}).filter((f) => !f.insuficiente).map((f) => f.explanation),
      confianza: analysis.healthConfidence?.text || null,
      alertas: analysis.healthAlerts || [],
      historial: getHealthHistory(ig.igUserId).slice(-60).map((h) => ({ fecha: h.date, salud: h.health })),
      // Pro: areas, retencion por hook y alertas.
      ...(tierOf(ig.igUserId) === "pro"
        ? {
            areas: (analysis.healthSubIndices || []).filter((x) => x.health != null).map((x) => ({ area: x.key, salud: x.health, causa: x.mainCause?.text || null })),
            retencionPorHook: contentSignals.hookRetention,
          }
        : { alertas: [] }),
    },
    winningFormula: analysis.winningFormula,
    abTests: analysis.abTests,
    growth: await withCache(`growth:${ig.igUserId}`, false, () =>
      fetchGrowth({ version: GRAPH_API_VERSION, igUserId: ig.igUserId, token: ig.accessToken, currentFollowers: account.profile.followersCount }), 6 * 60 * 60 * 1000
    ).catch(() => null),
    plan: getPlan(ig.igUserId).filter((it) => it.estado !== "descartado").slice(0, 12),
    topPosts: [...analysis.posts]
      .filter((p) => p.insights?.reach)
      .sort((a, b) => b.insights.reach - a.insights.reach)
      .slice(0, 5)
      .map((p) => ({ titulo: (p.caption || p.transcript || "Publicación").split("\n")[0].slice(0, 80), reach: p.insights.reach, er: p.engagementRate ?? 0 })),
  };
}

// Prediccion heuristica (solo datos historicos, sin llamada a IA) que se
// guarda junto a la pieza planeada para luego compararla con el resultado real.
async function heuristicPrediction(ig, { titulo, concepto, formato, dia, copy = "", guion = "" }) {
  try {
    const s = await buildStrategistContext(ig);
    const ctx = {
      followers: s.followers,
      baselineER: s.baselineER,
      meanReach: s.meanReach,
      erRange: s.erRange,
      formats: s.formats,
      byDay: s.timing?.byDay || [],
      cta: s.captions?.cta || null,
      categorias: s.categorias,
      hooks: s.hooks,
      recetaGanadora: s.recetaGanadora,
    };
    const tieneCTA = /coment|comparte|guard|sígue|sigue(me|nos)|cuénta|cuenta(me|nos)|dime|opinas|etiqueta/i.test(`${copy} ${guion}`);
    const r = await predictPost(
      { descripcion: `${titulo}. ${concepto || ""}`, formato: formato || "Reel", tieneCTA, dia: dia || null },
      ctx,
      {} // sin apiKey: solo la parte deterministica
    );
    return r.ok ? { reach: r.estimatedReach, er: r.estimatedER, score: r.score } : null;
  } catch {
    return null; // la prediccion nunca bloquea el agendado
  }
}

// El turno de chat responde en streaming (SSE): eventos {delta}, {done, messages} o {error}.
app.post("/api/chat", requireIgAuth, quota("chat"), async (req, res) => {
  if (!OPENAI_API_KEY) {
    return sendError(res, {
      details: { status: 500, type: "config_faltante", message: "No hay OPENAI_API_KEY configurada.", hint: "Ponla en server/.env como OPENAI_API_KEY." },
    });
  }
  const { message, conversationId, webSearch } = req.body || {};
  const ig = req.ig;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  const sse = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  // Latido cada 15 s: mientras el modelo razona o busca no hay texto, y sin
  // tráfico algunos proxies cierran la conexión (la respuesta "se corta").
  const heartbeat = setInterval(() => res.write(": ping\n\n"), 15000);
  // Si el usuario pausa (cierra la conexión), se corta también la llamada a OpenAI.
  const abort = new AbortController();
  res.on("close", () => { if (!res.writableEnded) abort.abort(); });

  try {
    const ctx = await buildStrategistContext(ig);
    const result = await sendChatMessage(ig.igUserId, message, ctx, {
      apiKey: OPENAI_API_KEY,
      conversationId,
      webSearch: webSearch !== false,
      signal: abort.signal,
      lang: req.lang,
      onDelta: (delta) => sse({ delta }),
      onStatus: (status) => sse({ status }),
      onPreview: (preview) => sse({ preview }),
    });
    if (!result.ok) {
      sse({ error: translateErrorText(result.error, req.lang) });
    } else {
      sse({ done: true, reply: result.reply, messages: result.messages, conversationId: result.conversationId, title: result.title, truncated: result.truncated });
    }
  } catch (err) {
    if (!abort.signal.aborted) {
      console.error("\n[/api/chat] ERROR:", err.details || err.message, "\n");
      sse({ error: err.message || tx(req.lang, "Error en el chat.", "Chat error.") });
    }
  } finally {
    clearInterval(heartbeat);
    res.end();
  }
});

// POST /api/chat/plan {messageId}: agenda directamente en el planificador
// la idea desarrollada en una respuesta del chat (extraccion con IA).
app.post("/api/chat/plan", requireIgAuth, quota("chat"), async (req, res) => {
  if (!OPENAI_API_KEY) {
    return sendError(res, {
      details: { status: 500, type: "config_faltante", message: "No hay OPENAI_API_KEY configurada.", hint: "Ponla en server/.env como OPENAI_API_KEY." },
    });
  }
  const { messageId } = req.body || {};
  const ig = req.ig;
  const msg = findAssistantMessage(ig.igUserId, messageId);
  if (!msg) {
    return sendError(res, { details: { status: 404, type: "chat", message: "Mensaje no encontrado en la conversación.", hint: "" } });
  }

  // Si esta respuesta ya se agendó, no se duplica: se devuelve la pieza existente.
  const existing = getPlan(ig.igUserId).find((p) => p.sourceMessageId === messageId);
  if (existing) {
    return res.json({ ok: true, item: existing, plan: getPlan(ig.igUserId), alreadyScheduled: true });
  }

  try {
    // Las respuestas del copiloto ya vienen separadas: se agendan sin IA.
    const extracted = msg.structured?.script ? structuredToPlanItem(msg.structured, req.lang) : await extractPlanItem(msg.content, { apiKey: OPENAI_API_KEY, lang: req.lang });
    const prediccion = await heuristicPrediction(ig, extracted);
    const item = addPlanItem(ig.igUserId, { ...extracted, estado: "planeado", sourceMessageId: messageId, prediccion });
    console.log(`\n[/api/chat/plan] "${item.titulo}" agendado (${item.fecha || "sin fecha"} ${item.hora || ""}).`);
    res.json({ ok: true, item, plan: getPlan(ig.igUserId) });
  } catch (err) {
    console.error("\n[/api/chat/plan] ERROR:", err.message, "\n");
    sendError(res, { details: { status: 500, type: "chat", message: err.message, hint: "Revisa la OPENAI_API_KEY y la conexión." } });
  }
});

// ------------------------------------------------------------
//  Benchmarking de competencia
//  GET  /api/competitors           -> ultimo benchmarking cacheado
//  POST /api/competitors {usernames}-> corre el benchmarking y lo guarda
// ------------------------------------------------------------
app.get("/api/competitors", requireIgAuth, (req, res) => {
  res.json({ ok: true, ...getCompetitorConfig(req.ig.igUserId) });
});

app.post("/api/competitors", requireIgAuth, async (req, res) => {
  const usernames = Array.isArray(req.body?.usernames) ? req.body.usernames : [];
  const ig = req.ig;
  try {
    // Metricas "proxy" de la cuenta propia, con el mismo criterio publico.
    const [account, media] = await Promise.all([getAccountData(false, ig), getMediaData(50, false, ig)]);
    const ownStats = ownCompetitorStats({
      username: account.profile.username,
      followers: account.profile.followersCount,
      mediaCount: account.profile.mediaCount,
      media: media.media,
    });

    const cfg = await runCompetitors({
      version: GRAPH_API_VERSION,
      igUserId: ig.igUserId,
      token: ig.accessToken,
      usernames,
      ownStats,
    });
    console.log(`\n[/api/competitors] ${cfg.results.length} competidores analizados, ${cfg.errors.length} errores.`);
    res.json({ ok: true, ...cfg });
  } catch (err) {
    console.error("\n[/api/competitors] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// ------------------------------------------------------------
//  Planificador de contenido (CRUD)
//  GET/POST /api/planner, PATCH/DELETE /api/planner/:id,
//  POST /api/planner/import (importa el calendario de ideas).
// ------------------------------------------------------------
app.get("/api/planner", requireIgAuth, (req, res) => {
  res.json({ ok: true, plan: getPlan(req.ig.igUserId) });
});

app.post("/api/planner", requireIgAuth, (req, res) => {
  try {
    const item = addPlanItem(req.ig.igUserId, req.body || {});
    res.json({ ok: true, item, plan: getPlan(req.ig.igUserId) });
  } catch (err) {
    sendError(res, { details: { status: 400, type: "planner", message: err.message, hint: "" } });
  }
});

app.post("/api/planner/import", requireIgAuth, (req, res) => {
  const ideas = getCachedIdeas(req.ig.igUserId);
  if (!ideas?.calendario?.length) {
    return sendError(res, { details: { status: 400, type: "planner", message: "No hay ideas generadas para importar.", hint: "Genera ideas con IA primero." } });
  }
  const r = importIdeas(req.ig.igUserId, ideas.calendario);
  res.json({ ok: true, ...r, plan: getPlan(req.ig.igUserId) });
});

// POST /api/planner/:id/complete: la IA genera los campos que le faltan a la
// pieza (copy, hashtags, guion, dia/hora...) en base a lo que ya tiene.
app.post("/api/planner/:id/complete", requireIgAuth, quota("chat"), async (req, res) => {
  if (!OPENAI_API_KEY) {
    return sendError(res, {
      details: { status: 500, type: "config_faltante", message: "No hay OPENAI_API_KEY configurada.", hint: "Ponla en server/.env como OPENAI_API_KEY." },
    });
  }
  const ig = req.ig;
  const item = getPlan(ig.igUserId).find((x) => x.id === req.params.id);
  if (!item) return sendError(res, { details: { status: 404, type: "planner", message: "Item no encontrado.", hint: "" } });

  try {
    const ctx = await buildStrategistContext(ig);
    const { missing, values } = await completePlanFields(item, ctx, { apiKey: OPENAI_API_KEY, lang: req.lang });
    // Solo se rellenan los campos que estaban vacios; lo escrito nunca se pisa.
    const patch = {};
    for (const k of missing) if (String(values[k] || "").trim()) patch[k] = values[k];
    // La estimacion tambien cuenta como "campo faltante" (piezas viejas no la tienen).
    if (!item.prediccion) {
      const prediccion = await heuristicPrediction(ig, { ...item, ...patch });
      if (prediccion) patch.prediccion = prediccion;
    }
    if (!Object.keys(patch).length) {
      return res.json({ ok: true, item, plan: getPlan(ig.igUserId), completed: [] });
    }
    const updated = updatePlanItem(ig.igUserId, item.id, patch);
    console.log(`\n[/api/planner/complete] "${item.titulo}": completados ${Object.keys(patch).join(", ") || "(nada)"}.`);
    res.json({ ok: true, item: updated, plan: getPlan(ig.igUserId), completed: Object.keys(patch) });
  } catch (err) {
    console.error("\n[/api/planner/complete] ERROR:", err.message, "\n");
    sendError(res, { details: { status: 500, type: "planner", message: err.message, hint: "Revisa la OPENAI_API_KEY y la conexión." } });
  }
});

app.patch("/api/planner/:id", requireIgAuth, (req, res) => {
  const item = updatePlanItem(req.ig.igUserId, req.params.id, req.body || {});
  if (!item) return sendError(res, { details: { status: 404, type: "planner", message: "Item no encontrado.", hint: "" } });
  res.json({ ok: true, item, plan: getPlan(req.ig.igUserId) });
});

app.delete("/api/planner/:id", requireIgAuth, (req, res) => {
  const plan = deletePlanItem(req.ig.igUserId, req.params.id);
  res.json({ ok: true, plan });
});

// ------------------------------------------------------------
//  Diagnóstico de persistencia.
//
//  Existe por un motivo concreto: en producción el disco del contenedor es
//  EFÍMERO. Si DATA_DIR no apunta a un Volume montado, todo lo que el
//  usuario guarda (planificador, ideas, cobros, reportes) desaparece en el
//  siguiente redeploy — y desde afuera se ve igual que un bug del código.
//
//  La marca de arranque es la prueba: se escribe UNA vez y nunca se pisa.
//  Si su fecha coincide siempre con el último deploy, el disco no persiste.
// ------------------------------------------------------------
const BOOT_MARKER = path.join(DATA_DIR, ".primera-vez.json");

// Contador de arranques, no comparacion de fechas: la primera version
// comparaba `primeraVez` con la hora de arranque y ambas se generaban en el
// mismo tick, asi que daba "persiste" por 1 milisegundo de diferencia. El
// contador no miente: si llega a 2, el archivo sobrevivio a un reinicio.
function marcaDeArranque() {
  let marca = null;
  try {
    marca = JSON.parse(fs.readFileSync(BOOT_MARKER, "utf8"));
  } catch {
    marca = null;
  }
  const actualizada = marca?.primeraVez
    ? { ...marca, arranques: (marca.arranques || 1) + 1, ultimoArranque: new Date().toISOString() }
    : { primeraVez: new Date().toISOString(), arranques: 1, ultimoArranque: new Date().toISOString() };
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(BOOT_MARKER, JSON.stringify(actualizada));
  } catch {
    /* si ni siquiera se puede escribir, el diagnostico lo dira igual */
  }
  return actualizada;
}
const MARCA = marcaDeArranque();
const ARRANQUE = new Date().toISOString();

// Un disco efimero en produccion no puede ser un detalle silencioso: se
// pierde TODO lo que el usuario guarda en cada redeploy y parece un bug de
// la app. Si arrancamos de cero teniendo DATA_DIR puesto, se grita.
if (MARCA.arranques === 1 && process.env.DATA_DIR) {
  console.warn(
    "\n" +
      "############################################################\n" +
      "  ATENCION: el disco de datos arranco VACIO.\n" +
      `  DATA_DIR = ${DATA_DIR}\n` +
      "  Si esto se repite en cada deploy, NO hay un Volume montado en\n" +
      "  esa ruta y todo lo que guarde el usuario (planificador, ideas,\n" +
      "  reportes, cobros) se borra en el siguiente redeploy.\n" +
      "  Railway: Service > Variables/Data > Volume, mount path = " + DATA_DIR + "\n" +
      "############################################################\n"
  );
}

// Mitad "infraestructura" del diagnóstico, sin auth y sin ningún dato de
// ninguna cuenta: sólo si el disco de este contenedor persiste o no. Va sin
// auth porque el <img>/curl de un diagnóstico no puede mandar headers de
// sesión, y sin esto no hay forma de responder "¿se perdieron los datos?"
// desde afuera. No expone tokens, ids, contenido ni conteos.
app.get("/api/diag/persistencia", (req, res) => {
  let escribible = false;
  try {
    const t = path.join(DATA_DIR, ".escritura-test");
    fs.writeFileSync(t, "1");
    fs.unlinkSync(t);
    escribible = true;
  } catch {
    /* no escribible */
  }
  res.json({
    ok: true,
    variableDataDirPuesta: !!process.env.DATA_DIR,
    escribible,
    primeraVez: MARCA.primeraVez,
    arranquesContados: MARCA.arranques,
    arranqueDeEsteProceso: ARRANQUE,
    // La prueba: si el contador va en 1 despues de un redeploy, el archivo
    // no sobrevivio y el disco es efimero.
    persisteEntreDeploys: MARCA.arranques > 1,
  });
});

app.get("/api/diag/storage", requireIgAuth, (req, res) => {
  const cuentas = [];
  const root = path.join(DATA_DIR, "accounts");
  try {
    // Solo la cuenta que pregunta: listar las demas exponia los ids de todas.
    for (const id of fs.readdirSync(root).filter((d) => d === req.ig.igUserId)) {
      const dir = path.join(root, id);
      if (!fs.statSync(dir).isDirectory()) continue;
      const leer = (f) => {
        try {
          return JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
        } catch {
          return null;
        }
      };
      cuentas.push({
        id,
        esLaActual: id === req.ig.igUserId,
        archivos: fs.readdirSync(dir).length,
        piezasEnPlanificador: leer("planner.json")?.length ?? null,
        ideasDelRadar: leer("viral-ideas.json")?.length ?? null,
        busquedasGuardadas: leer("viral-searches.json")?.length ?? null,
        reportes: leer("reports.json")?.length ?? null,
      });
    }
  } catch {
    /* sin carpeta de cuentas todavia */
  }

  let escribible = false;
  try {
    const t = path.join(DATA_DIR, ".escritura-test");
    fs.writeFileSync(t, "1");
    fs.unlinkSync(t);
    escribible = true;
  } catch {
    /* no escribible */
  }

  res.json({
    ok: true,
    dataDir: DATA_DIR,
    dataDirEsVolumen: DATA_DIR !== path.resolve(process.cwd(), "server/.cache") && !!process.env.DATA_DIR,
    variableDataDirPuesta: !!process.env.DATA_DIR,
    escribible,
    // Si `primeraVez` se parece a `arranque`, el disco NO sobrevivió el deploy.
    primeraVez: MARCA.primeraVez,
    arranquesContados: MARCA.arranques,
    arranqueDeEsteProceso: ARRANQUE,
    persisteEntreDeploys: MARCA.arranques > 1,
    cuentaActual: req.ig.igUserId,
    cuentas,
  });
});

// ---- Video de referencia de una pieza planeada ----
//
// El mismo pipeline del radar, pero para un video que el creador encontró a
// mano: pega la URL, la transcribe, y con la transcripción a la vista decide
// si adaptarla a su estilo. Son dos pasos y no uno a propósito: transcribir
// cuesta centavos y adaptar cuesta una llamada al modelo — que cada gasto
// sea un clic suyo.

app.post("/api/planner/:id/reference/transcribe", requireIgAuth, quota("transcripcion"), async (req, res) => {
  try {
    const item = getPlan(req.ig.igUserId).find((p) => p.id === req.params.id);
    if (!item) {
      const e = new Error("Esa pieza no existe.");
      e.status = 404;
      throw e;
    }
    const url = String(req.body?.url || item.refUrl || "").trim();
    const parsed = parseExternalUrl(url);
    if (!parsed) {
      const e = new Error("Pegá un enlace de un video de TikTok o Instagram.");
      e.status = 400;
      throw e;
    }

    const src = await resolveViralSource({ url, platform: parsed.platform });
    let transcript = src.transcript || "";
    let source = src.source || "";

    // Sin subtítulos automáticos queda Deepgram, si hay archivo de video.
    if (!transcript && src.videoUrl && DEEPGRAM_API_KEY) {
      const dg = await deepgramTranscribe(src.videoUrl, DEEPGRAM_API_KEY, { detectLanguage: true });
      if (dg.transcript) {
        transcript = dg.transcript;
        source = `Deepgram (idioma detectado: ${dg.language || "?"})`;
      }
    }

    if (src.costUsd) {
      recordViralUsage(req.ig.igUserId, {
        concepto: `Transcribir referencia ${parsed.platform}`,
        usd: src.costUsd,
        results: 1,
        countsAsSearch: false,
      });
    }

    if (!transcript) {
      const e = new Error(
        "No se pudo sacar la transcripción: el video no tiene subtítulos automáticos y el proveedor no expone el archivo para transcribirlo."
      );
      e.status = 422;
      throw e;
    }

    const actualizado = updatePlanItem(req.ig.igUserId, req.params.id, {
      refUrl: url,
      refTranscript: transcript,
      refTranscriptSource: source,
    });
    res.json({ ok: true, item: actualizado, usage: getViralUsage(req.ig.igUserId) });
  } catch (err) {
    console.error("[/api/planner/:id/reference/transcribe] ERROR:", err.message);
    sendError(res, {
      details: {
        status: err.status || 500,
        type: "planner_reference",
        message: err.message,
        hint: err.status === 400 || err.status === 422 ? "" : "Necesita APIFY_TOKEN configurado.",
      },
    });
  }
});

app.post("/api/planner/:id/reference/adapt", requireIgAuth, quota("guiones"), async (req, res) => {
  try {
    const item = getPlan(req.ig.igUserId).find((p) => p.id === req.params.id);
    if (!item) {
      const e = new Error("Esa pieza no existe.");
      e.status = 404;
      throw e;
    }
    if (!item.refTranscript) {
      const e = new Error("Primero transcribí el video de referencia: sin transcripción el guion se lo inventa.");
      e.status = 409;
      throw e;
    }
    const parsed = parseExternalUrl(item.refUrl || "");

    const misHashtags = (getCachedViralSuggestions(req.ig.igUserId)?.hashtagsPropios || [])
      .map((h) => h.termino)
      .filter(Boolean)
      .slice(0, 8);

    const source = {
      id: `plan-${item.id}`,
      platform: parsed?.platform || "tiktok",
      url: item.refUrl,
      caption: "",
      queryLang: "es",
      tema: item.categoria || null,
    };

    const out = await adaptVideo(source, {
      openaiKey: OPENAI_API_KEY,
      misHashtags,
      transcriptYaHecho: { transcript: item.refTranscript, source: item.refTranscriptSource },
      lang: req.lang,
    });
    if (!out.ok) {
      const e = new Error(out.error);
      e.status = 502;
      throw e;
    }

    // Queda en la biblioteca de Ideas como cualquier adaptación, y la pieza
    // del planificador se llena con el guion, el copy y los hashtags.
    const idea = saveViralIdea(req.ig.igUserId, {
      source,
      transcript: item.refTranscript,
      transcriptSource: item.refTranscriptSource,
      adaptation: out.adaptation,
    });
    updateViralIdea(req.ig.igUserId, idea.id, {
      estado: "produccion",
      planItemId: item.id,
      planFecha: item.fecha || "",
    });

    // Misma regla que "Completar con IA": lo que el creador ya escribió NO se
    // pisa. La adaptación rellena lo vacío y nada más — si ya había un guion,
    // queda intacto y la versión nueva vive en la biblioteca de Ideas, desde
    // donde puede copiar lo que le sirva. Perderle un guion escrito a mano es
    // mucho peor que obligarlo a un copiar/pegar.
    const g = out.adaptation.guion || {};
    const vacio = (v) => !String(v || "").trim();
    const patch = { refIdeaId: idea.id };
    const rellenados = [];
    const respetados = [];
    for (const [campo, valor] of [
      ["titulo", g.titulo],
      ["hook", g.hook],
      ["guion", guionATexto(g)],
      ["copy", g.copy],
      ["hashtags", g.hashtags],
    ]) {
      const actual = campo === "titulo" && item.titulo === "Sin título" ? "" : item[campo];
      if (vacio(actual) && !vacio(valor)) {
        patch[campo] = valor;
        rellenados.push(campo);
      } else if (!vacio(actual)) {
        respetados.push(campo);
      }
    }
    const actualizado = updatePlanItem(req.ig.igUserId, req.params.id, patch);

    res.json({
      ok: true,
      item: actualizado,
      idea,
      adaptation: out.adaptation,
      rellenados,
      respetados,
      counts: viralIdeaCounts(req.ig.igUserId),
    });
  } catch (err) {
    console.error("[/api/planner/:id/reference/adapt] ERROR:", err.message);
    sendError(res, {
      details: {
        status: err.status || 500,
        type: "planner_reference_adapt",
        message: err.message,
        hint: err.status === 409 ? "" : "Necesita OPENAI_API_KEY configurada.",
      },
    });
  }
});

// ------------------------------------------------------------
//  Historial de cambios de estrategia (CRUD)
// ------------------------------------------------------------
app.get("/api/changes", requireIgAuth, (req, res) => {
  res.json({ ok: true, changes: getChanges(req.ig.igUserId) });
});

app.post("/api/changes", requireIgAuth, (req, res) => {
  try {
    const { date, label, note } = req.body || {};
    const item = addChange(req.ig.igUserId, { date, label, note });
    res.json({ ok: true, change: item });
  } catch (err) {
    sendError(res, { details: { status: 400, type: "cambio", message: err.message, hint: "Envia 'date' y 'label'." } });
  }
});

app.delete("/api/changes/:id", requireIgAuth, (req, res) => {
  deleteChange(req.ig.igUserId, req.params.id);
  res.json({ ok: true, changes: getChanges(req.ig.igUserId) });
});

// ------------------------------------------------------------
//  Notas internas por publicacion (CRUD)
// ------------------------------------------------------------
app.get("/api/posts/:mediaId/notes", requireIgAuth, (req, res) => {
  res.json({ ok: true, notes: getNotes(req.ig.igUserId, req.params.mediaId) });
});

app.post("/api/posts/:mediaId/notes", requireIgAuth, (req, res) => {
  try {
    const item = addNote(req.ig.igUserId, { mediaId: req.params.mediaId, text: req.body?.text });
    res.json({ ok: true, note: item, notes: getNotes(req.ig.igUserId, req.params.mediaId) });
  } catch (err) {
    sendError(res, { details: { status: 400, type: "nota", message: err.message, hint: "Envia 'text'." } });
  }
});

app.delete("/api/posts/:mediaId/notes/:noteId", requireIgAuth, (req, res) => {
  deleteNote(req.ig.igUserId, req.params.noteId);
  res.json({ ok: true, notes: getNotes(req.ig.igUserId, req.params.mediaId) });
});

// Recorre me/accounts y devuelve el instagram_business_account.id de cada
// pagina vinculada a un token — pieza clave del login (manual o por OAuth):
// con solo el Access Token, resuelve que cuenta(s) de IG puede analizar.
// Reusada por /api/find-ig-user-id (token pegado a mano) y /api/auth/callback
// (token conseguido via el login con Facebook).
async function resolvePages(token) {
  const data = await graphGet({
    version: GRAPH_API_VERSION,
    path: "me/accounts",
    params: { fields: "id,name,instagram_business_account" },
    token,
  });
  const pages = (data.data || []).map((p) => ({
    pageId: p.id,
    pageName: p.name,
    igUserId: p.instagram_business_account?.id || null,
  }));
  if (pages.some((p) => p.igUserId)) return pages;

  // Plan B: las apps nuevas (casos de uso / Login for Business) a veces no
  // listan en me/accounts las paginas de un portafolio comercial, aunque el
  // usuario SI las haya autorizado. debug_token trae los IDs exactos que
  // concedio (granular_scopes) y de ahi se consulta cada pagina directo.
  try {
    const fallback = await resolvePagesFromGrants(token);
    console.log(`[resolvePages] me/accounts: ${pages.length} pagina(s) sin IG; plan B: ${fallback.length} con IG.`);
    if (fallback.length) return fallback;
  } catch (err) {
    console.error("[resolvePages] plan B fallo:", err.details || err.message);
  }
  return pages;
}

async function resolvePagesFromGrants(token) {
  if (!META_APP_ID || !META_APP_SECRET) return [];
  const debug = await graphGet({
    version: GRAPH_API_VERSION,
    path: "debug_token",
    params: { input_token: token },
    token: `${META_APP_ID}|${META_APP_SECRET}`,
  });
  const scopes = debug.data?.granular_scopes || [];
  const targets = (name) => scopes.find((s) => s.scope === name)?.target_ids || [];
  const pageIds = [...new Set([...targets("pages_show_list"), ...targets("pages_read_engagement")])];

  const found = [];
  for (const id of pageIds) {
    try {
      const p = await graphGet({ version: GRAPH_API_VERSION, path: id, params: { fields: "id,name,instagram_business_account" }, token });
      if (p.instagram_business_account?.id) {
        found.push({ pageId: p.id, pageName: p.name, igUserId: p.instagram_business_account.id });
      }
    } catch (err) {
      console.error(`[resolvePages] pagina ${id}:`, err.details?.raw || err.message);
    }
  }
  if (found.length) return found;

  // Paginas de un portafolio comercial: con business_management se leen
  // desde me/businesses (propias y de clientes).
  try {
    const biz = await graphGet({
      version: GRAPH_API_VERSION,
      path: "me/businesses",
      params: { fields: "name,owned_pages{id,name,instagram_business_account},client_pages{id,name,instagram_business_account}" },
      token,
    });
    for (const b of biz.data || []) {
      for (const p of [...(b.owned_pages?.data || []), ...(b.client_pages?.data || [])]) {
        if (p.instagram_business_account?.id && !found.some((f) => f.pageId === p.id)) {
          found.push({ pageId: p.id, pageName: p.name, igUserId: p.instagram_business_account.id });
        }
      }
    }
    console.log(`[resolvePages] me/businesses: ${(biz.data || []).length} portafolio(s), ${found.length} pagina(s) con IG.`);
  } catch (err) {
    console.error("[resolvePages] me/businesses:", err.details?.raw || err.message);
  }
  if (found.length) return found;

  // Ultimo recurso: la cuenta de IG concedida directamente en instagram_basic.
  for (const id of targets("instagram_basic")) {
    try {
      const ig = await graphGet({ version: GRAPH_API_VERSION, path: id, params: { fields: "id,username" }, token });
      found.push({ pageId: null, pageName: ig.username ? `@${ig.username}` : "Instagram", igUserId: ig.id });
    } catch (err) {
      console.error(`[resolvePages] IG ${id}:`, err.details?.raw || err.message);
    }
  }
  return found;
}

// ------------------------------------------------------------
//  Ruta de ayuda: GET /api/find-ig-user-id
// ------------------------------------------------------------
app.get("/api/find-ig-user-id", requireIgToken, async (req, res) => {
  try {
    const pages = await resolvePages(req.igToken);
    const withIg = pages.filter((p) => p.igUserId);

    res.json({
      ok: true,
      pages,
      sugerencia: withIg.length
        ? tx(req.lang, `Cuenta de Instagram encontrada: ${withIg[0].igUserId}`, `Instagram account found: ${withIg[0].igUserId}`)
        : tx(
            req.lang,
            "Ninguna página tiene una cuenta de Instagram Business vinculada. Vincula tu IG a una página de Facebook.",
            "No Page has an Instagram Business account linked. Link your IG to a Facebook Page."
          ),
    });
  } catch (err) {
    console.error("\n[/api/find-ig-user-id] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// ------------------------------------------------------------
//  Login real con Facebook/Instagram (OAuth) — alternativa a pegar el
//  Access Token a mano. Reemplaza SOLO el paso de "conseguir el token":
//  de ahi en mas, el frontend sigue el mismo flujo de elegir pagina /
//  confirmar cuenta que ya existia.
//
//  El Valid OAuth Redirect URI registrado en Meta apunta a la RAIZ del
//  FRONTEND (http://localhost:5173/), no al backend: Meta redirige el
//  navegador ahi con ?code&state, y es el frontend (App.jsx) quien detecta
//  esos query params y llama a este endpoint para completar el intercambio.
//  El "code" es de un solo uso y de corta vida (estandar en cualquier
//  integracion OAuth); el ACCESS TOKEN real solo viaja en la respuesta
//  JSON de este endpoint, nunca en una URL.
//
//  GET /api/auth/login     -> redirige a la pantalla de consentimiento de Facebook
//  GET /api/auth/complete  -> recibe ?code&state, hace el intercambio completo
//                             (code -> token corto -> token de larga duracion
//                             -> paginas/cuentas de IG) y devuelve el resultado
// ------------------------------------------------------------
app.get("/api/auth/login", (req, res) => {
  if (!META_APP_ID || !META_APP_SECRET) {
    return sendError(res, {
      details: {
        status: 500,
        type: "config_faltante",
        message: "El login con Facebook no está configurado en el servidor.",
        hint: "Falta META_APP_ID / META_APP_SECRET en server/.env (ver server/.env.example).",
      },
    });
  }
  const state = createState();
  const url = buildLoginUrl({ version: GRAPH_API_VERSION, appId: META_APP_ID, redirectUri: META_OAUTH_REDIRECT_URI, state });
  res.redirect(url);
});

app.get("/api/auth/complete", async (req, res) => {
  const { code, state } = req.query;

  if (!consumeState(state)) {
    return sendError(res, { details: { status: 400, type: "oauth_error", message: "El enlace de login expiró o ya fue usado. Probá de nuevo.", hint: "" } });
  }
  if (!code) {
    return sendError(res, { details: { status: 400, type: "oauth_error", message: "Facebook no devolvió un código de autorización.", hint: "" } });
  }

  try {
    const shortToken = await exchangeCodeForToken({
      version: GRAPH_API_VERSION,
      appId: META_APP_ID,
      appSecret: META_APP_SECRET,
      redirectUri: META_OAUTH_REDIRECT_URI,
      code,
    });
    const longToken = await exchangeForLongLivedToken({
      version: GRAPH_API_VERSION,
      appId: META_APP_ID,
      appSecret: META_APP_SECRET,
      shortToken,
    });
    const pages = await resolvePages(longToken);

    if (!pages.some((p) => p.igUserId)) {
      return sendError(res, {
        details: {
          status: 400,
          type: "oauth_error",
          message: "Ninguna página de Facebook vinculada a tu cuenta tiene una cuenta de Instagram Business/Creator conectada.",
          hint: "",
        },
      });
    }

    // Se anota que cuentas de IG conecto este usuario de Facebook: si despues
    // pide a Meta borrar sus datos, el callback solo trae su id de Facebook.
    try {
      const me = await graphGet({ version: GRAPH_API_VERSION, path: "me", params: { fields: "id" }, token: longToken });
      rememberFbUser(me.id, pages.filter((p) => p.igUserId).map((p) => p.igUserId));
    } catch (err) {
      console.error("[/api/auth/complete] no se pudo anotar el usuario de Facebook:", err.details?.raw || err.message);
    }

    res.json({ ok: true, accessToken: longToken, pages });
  } catch (err) {
    console.error("\n[/api/auth/complete] ERROR:", err.details || err.message, "\n");
    sendError(res, err);
  }
});

// ------------------------------------------------------------
//  "Que publicar": ideas y guiones amarrados al diagnostico, las tendencias
//  de la semana y la voz de la cuenta (lib/whatToPost.js).
//  GET  /api/what-to-post                 -> ultima tanda (Free: 3 ideas, sin guiones)
//  POST /api/what-to-post/generate        -> tanda nueva (Pro: refresca tendencias si tienen >7 dias)
//  POST /api/what-to-post/:id/script      -> guion con la voz del creador (Pro)
//  POST /api/what-to-post/:id/to-planner  -> al planificador
// ------------------------------------------------------------
const FREE_IDEAS = 3;
const firstLine = (p) => (p.caption || p.transcript || "").split("\n")[0].replace(/#\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 90);

// La voz del creador: los arranques de sus Reels con mejor engagement (transcritos).
function voiceSamples(posts, n = 5) {
  return [...posts]
    .filter((p) => (p.transcript || "").split(/\s+/).length >= 30 && !/^\[Video sin voz/.test(p.transcript))
    .sort((a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0))
    .slice(0, n)
    .map((p) => p.transcript.replace(/\s+/g, " ").slice(0, 700));
}

function whatToPostView(igUserId, data) {
  if (!data) return null;
  if (tierOf(igUserId) === "pro") return data;
  return {
    ...data,
    ideas: data.ideas.slice(0, FREE_IDEAS).map((i) => ({ ...i, guion: null })),
    lockedIdeas: Math.max(0, data.ideas.length - FREE_IDEAS),
  };
}

// Tendencias de la semana: los 3 mejores terminos sugeridos para el nicho,
// buscados en TikTok (es + en, ultimos 14 dias). Queda tambien en el
// historial de Viral Radar. Si algo falla, las ideas salen sin tendencias.
async function refreshWeeklyTrends(ig, { account, analysis, categorization, lang }) {
  try {
    let sug = getCachedViralSuggestions(ig.igUserId);
    if (!sug?.sugerencias?.length) {
      const ejemplos = [...analysis.posts]
        .filter((p) => p.engagementRate != null)
        .sort((a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0))
        .slice(0, 3)
        .map((p) => (p.transcript || p.caption || "").replace(/\s+/g, " ").slice(0, 280))
        .filter(Boolean);
      sug = await suggestViralTerms(
        ig.igUserId,
        { username: account.profile.username, baselineER: categorization?.baselineER, categorizacion: categorization, hashtags: analysis.deepContent?.hashtags, ejemplos },
        { apiKey: OPENAI_API_KEY, lang }
      );
    }
    const terms = (sug?.sugerencias || []).sort((a, b) => (a.prioridad ?? 9) - (b.prioridad ?? 9)).slice(0, 3).map((x) => x.termino).filter(Boolean);
    if (!terms.length) return null;
    const params = { terms, platforms: ["tiktok"], langs: ["es", "en"], days: 14, mode: "normal" };
    const result = await viralSearch(ig.igUserId, params, { openaiKey: OPENAI_API_KEY, lang });
    recordViralSearch(ig.igUserId, { params: result.params || params, result });
    return saveTrendsFromSearch(ig.igUserId, { terms, result });
  } catch (err) {
    console.error("[what-to-post] tendencias no disponibles:", err.message);
    return null;
  }
}

app.get("/api/what-to-post", requireIgAuth, (req, res) => {
  const trends = getCachedTrends(req.ig.igUserId);
  res.json({
    ok: true,
    data: whatToPostView(req.ig.igUserId, getWhatToPost(req.ig.igUserId)),
    trends: trends && tierOf(req.ig.igUserId) === "pro" ? { generatedAt: trends.generatedAt, terms: trends.terms, clusters: trends.clusters } : null,
    plan: planInfo(req.ig.igUserId),
  });
});

app.post("/api/what-to-post/generate", requireIgAuth, quota("analisis"), async (req, res) => {
  const ig = req.ig;
  const signal = abortOnDisconnect(res);
  try {
    const categorization = getCachedCategorization(ig.igUserId);
    if (!categorization?.categorias?.length) {
      return sendError(res, {
        details: { status: 400, type: "sin_analisis", message: "Primero corre «Generar análisis» en el Resumen: las ideas salen de lo que la IA aprendió de tu cuenta.", hint: "" },
      });
    }
    const isPro = tierOf(ig.igUserId) === "pro";
    const [account, media] = await Promise.all([getAccountData(false, ig, true), getMediaData(50, false, ig, true)]);
    const contentSignals = computeContentSignals({ media: media.media, categorization, repetition: isPro ? getCachedRepetition(ig.igUserId) : null });
    const analysis = analyze({ account: account.profile, media: media.media, contentSignals, lang: req.lang });

    let trends = isPro ? getCachedTrends(ig.igUserId) : null;
    if (isPro && !trendsFresh(trends)) trends = (await refreshWeeklyTrends(ig, { account, analysis, categorization, lang: req.lang })) || trends;
    if (signal.aborted) return;

    const byER = [...analysis.posts].filter((p) => p.engagementRate != null).sort((a, b) => b.engagementRate - a.engagementRate);
    const brief = (p) => ({ id: p.id, titulo: firstLine(p), formato: p.mediaProductType, engagement: p.engagementRate, alcance: p.insights?.reach });
    const d = categorization.diagnostico || {};
    const ctx = {
      username: account.profile.username,
      seguidores: account.profile.followersCount,
      diagnostico: {
        veredicto: d.veredicto,
        tonoYVoz: d.tonoYVoz,
        audiencia: d.audiencia,
        patronesGanadores: (d.patronesGanadores || []).map((x) => ({ titulo: x.titulo, detalle: x.detalle, postIds: x.postIds })),
        debilidades: (d.debilidades || []).map((x) => ({ titulo: x.titulo, detalle: x.detalle })),
        oportunidades: d.oportunidades || [],
        recomendaciones: (d.recomendaciones || []).slice(0, 4).map((x) => ({ accion: x.accion, porQue: x.porQue, ejemplo: x.ejemplo })),
      },
      categorias: (categorization.categorias || []).map((c) => ({ nombre: c.nombre, engagement: c.avgER, vsPromedio: c.lift, posts: c.count })),
      hooks: (categorization.hooks || []).map((h) => ({ nombre: h.nombre, engagement: h.avgER, vsPromedio: h.lift, ejemplo: h.ejemplo })),
      temasGastados: contentSignals.topicFatigue.filter((f) => f.fatigued).map((f) => f.nombre),
      retencionPorHook: contentSignals.hookRetention.map((h) => ({ hook: h.nombre, partQueSeVe: h.watchShare })),
      tendencias: trends?.clusters || [],
      tendenciasAt: trends?.generatedAt || null,
      vozDelCreador: voiceSamples(analysis.posts, 4),
      mejoresPosts: byER.slice(0, 10).map(brief),
      peoresPosts: byER.slice(-3).map(brief),
      publicacionesRecientes: [...analysis.posts].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 15).map(firstLine).filter(Boolean),
      yaEnElPlanificador: getPlan(ig.igUserId).filter((it) => it.estado !== "descartado").map((it) => it.titulo).slice(0, 30),
      postsValidos: analysis.posts.map((p) => p.id),
    };
    const data = await generateWhatToPost(ig.igUserId, ctx, { apiKey: OPENAI_API_KEY, lang: req.lang, signal });
    console.log(`[/api/what-to-post/generate] ${data.ideas.length} ideas (${ig.igUserId}${trends ? ", con tendencias" : ""}).`);
    res.json({ ok: true, data: whatToPostView(ig.igUserId, data), trends: isPro && trends ? { generatedAt: trends.generatedAt, terms: trends.terms, clusters: trends.clusters } : null, plan: planInfo(ig.igUserId) });
  } catch (err) {
    if (res.destroyed) return console.log(`[/api/what-to-post/generate] detenido por el usuario (${ig.igUserId}).`);
    console.error("[/api/what-to-post/generate] ERROR:", err.message);
    sendError(res, err.details ? err : { details: { status: 500, type: "ideas", message: err.message, hint: "" } });
  }
});

app.post("/api/what-to-post/:id/script", requireIgAuth, quota("guiones"), async (req, res) => {
  const ig = req.ig;
  if (tierOf(ig.igUserId) !== "pro") {
    return sendError(res, { details: { status: 403, type: "plan_pro", message: "Los guiones son parte de Creator Pulse Pro.", hint: "" } });
  }
  const signal = abortOnDisconnect(res);
  try {
    const media = await getMediaData(50, false, ig, true);
    const analysis = analyze({ account: { followersCount: 0 }, media: media.media, lang: req.lang });
    const idea = await writeScript(ig.igUserId, req.params.id, {
      voice: voiceSamples(analysis.posts, 5),
      tonoYVoz: getCachedCategorization(ig.igUserId)?.diagnostico?.tonoYVoz || "",
      apiKey: OPENAI_API_KEY,
      lang: req.lang,
      signal,
    });
    res.json({ ok: true, idea });
  } catch (err) {
    if (res.destroyed) return;
    console.error("[/api/what-to-post/script] ERROR:", err.message);
    sendError(res, err.details ? err : { details: { status: 500, type: "guion", message: err.message, hint: "" } });
  }
});

app.post("/api/what-to-post/:id/to-planner", requireIgAuth, (req, res) => {
  const ig = req.ig;
  const data = whatToPostView(ig.igUserId, getWhatToPost(ig.igUserId));
  const idea = data?.ideas?.find((i) => i.id === req.params.id);
  if (!idea) return sendError(res, { details: { status: 404, type: "idea_no_existe", message: "Esa idea ya no existe: genera ideas de nuevo.", hint: "" } });
  const item = addPlanItem(ig.igUserId, ideaToPlanItem(idea));
  markInPlanner(ig.igUserId, idea.id);
  res.json({ ok: true, item });
});

// ------------------------------------------------------------
//  Plan Pro (Mercado Pago). Todo apagado hasta PLANS_ENABLED=1.
//  GET  /api/billing            -> plan de la cuenta
//  POST /api/billing/subscribe  {email} -> enlace de Mercado Pago para suscribirse
//  POST /api/billing/sync       -> relee la suscripcion (al volver del checkout)
//  POST /api/billing/cancel     -> cancela (sigue Pro hasta lo ya pagado)
//  POST /api/mercadopago/webhook -> aviso de Mercado Pago (sin auth; se valida la firma)
// ------------------------------------------------------------
app.get("/api/billing", requireIgAuth, (req, res) => res.json({ ok: true, plan: planInfo(req.ig.igUserId) }));

app.post("/api/billing/subscribe", requireIgAuth, async (req, res) => {
  const email = String(req.body?.email || "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return sendError(res, { details: { status: 400, type: "email_invalido", message: "Escribe el correo de tu cuenta de Mercado Pago.", hint: "" } });
  }
  try {
    const username = await getAccountData(false, req.ig, true).then((a) => a.profile?.username).catch(() => null);
    res.json({ ok: true, ...(await createSubscription({ igUserId: req.ig.igUserId, username, email })) });
  } catch (err) {
    console.error("[/api/billing/subscribe] ERROR:", err.message);
    sendError(res, err);
  }
});

app.post("/api/billing/sync", requireIgAuth, async (req, res) => {
  try {
    res.json({ ok: true, plan: await syncSubscription(req.ig.igUserId) });
  } catch (err) {
    sendError(res, err);
  }
});

app.post("/api/billing/cancel", requireIgAuth, async (req, res) => {
  try {
    res.json({ ok: true, plan: await cancelSubscription(req.ig.igUserId) });
  } catch (err) {
    sendError(res, err);
  }
});

app.post("/api/mercadopago/webhook", async (req, res) => {
  const type = req.query.type || req.query.topic || req.body?.type;
  const dataId = req.query["data.id"] || req.query.id || req.body?.data?.id;
  if (!validWebhookSignature({ signature: req.get("x-signature"), requestId: req.get("x-request-id"), dataId })) {
    console.warn("[/api/mercadopago/webhook] firma inválida");
    return res.sendStatus(401);
  }
  // Se responde rápido; la suscripción se consulta a Mercado Pago (la fuente de verdad).
  res.sendStatus(200);
  if (!dataId || !/preapproval/.test(String(type))) return;
  try {
    const r = await handlePreapprovalNotice(dataId);
    if (r) console.log(`[/api/mercadopago/webhook] cuenta ${r.igUserId}: ${r.status}${r.ignored ? " (aviso viejo, ignorado)" : ""}`);
  } catch (err) {
    console.error("[/api/mercadopago/webhook] ERROR:", err.message);
  }
});

// ------------------------------------------------------------
//  Eliminacion de datos (requisito de Meta para la revision de la app).
//
//  DELETE /api/account/data            -> el usuario borra sus datos desde la app
//  POST   /api/meta/data-deletion      -> callback de Meta (signed_request)
//  POST   /api/meta/deauthorize        -> Meta avisa que quitaron la app
//  GET    /api/meta/data-deletion/:code -> estado de una solicitud
// ------------------------------------------------------------
app.delete("/api/account/data", requireIgAuth, async (req, res) => {
  try {
    // requireIgAuth no valida que el token sea de esa cuenta: antes de borrar,
    // se confirma con Meta que este token si puede leer ese igUserId.
    await graphGet({ version: GRAPH_API_VERSION, path: req.ig.igUserId, params: { fields: "id" }, token: req.ig.accessToken });
    const code = deleteIgAccount(req.ig.igUserId, "usuario");
    console.log(`[/api/account/data] Datos eliminados a pedido del usuario (codigo ${code}).`);
    res.json({ ok: true, code });
  } catch (err) {
    console.error("[/api/account/data] ERROR:", err.details || err.message);
    sendError(res, err);
  }
});

const PUBLIC_APP_URL = (process.env.PUBLIC_APP_URL || META_OAUTH_REDIRECT_URI).replace(/\/$/, "");

app.post("/api/meta/data-deletion", express.urlencoded({ extended: false }), (req, res) => {
  const data = parseSignedRequest(req.body?.signed_request, META_APP_SECRET);
  if (!data?.user_id) return res.status(400).json({ error: "signed_request invalido" });
  const code = deleteFbUser(data.user_id);
  console.log(`[/api/meta/data-deletion] Solicitud de Meta procesada (codigo ${code}).`);
  res.json({ url: `${PUBLIC_APP_URL}/eliminar-datos?codigo=${code}`, confirmation_code: code });
});

app.post("/api/meta/deauthorize", express.urlencoded({ extended: false }), (req, res) => {
  const data = parseSignedRequest(req.body?.signed_request, META_APP_SECRET);
  if (!data?.user_id) return res.status(400).json({ error: "signed_request invalido" });
  // Quitar la app no borra datos por si sola (para eso esta el callback de
  // arriba); el token del usuario deja de servir y ya no se lee nada mas.
  console.log("[/api/meta/deauthorize] Un usuario quito la app desde Facebook.");
  res.json({ ok: true });
});

app.get("/api/meta/data-deletion/:code", (req, res) => {
  const request = getDeletionRequest(req.params.code);
  if (!request) return res.status(404).json({ ok: false, error: { message: tx(req.lang, "No encontramos una solicitud con ese código.", "We couldn't find a request with that code.") } });
  res.json({ ok: true, request: { status: request.status, at: request.at } });
});

// ============================================================
//  SUITE CREADOR/AGENCIA — Reportes, Cobros, Propuestas, Tarifas.
//  Rutas privadas bajo requireIgAuth; los links compartibles publicos
//  pasan por /api/share/:token (validado contra el share-index global).
// ============================================================

// ---- Branding compartido de documentos ----
// Uso de hoy de las funciones con tope (ver lib/quota.js).
app.get("/api/usage", requireIgAuth, (req, res) => {
  res.json({ ok: true, usage: getUsage(req.ig.igUserId) });
});

app.get("/api/branding", requireIgAuth, (req, res) => {
  res.json({ ok: true, branding: getBranding(req.ig.igUserId) });
});
app.put("/api/branding", requireIgAuth, (req, res) => {
  res.json({ ok: true, branding: setBranding(req.ig.igUserId, req.body || {}) });
});

// ---- MODULO 1: Reportes ----
// ---- MODULO 1: Reportes (multi-origen + trazabilidad) ----

// Wizard: obtener o crear
app.get("/api/reports/wizard", requireIgAuth, (req, res) => {
  const wizard = getOrCreateWizard(req.ig.igUserId);
  res.json({ ok: true, wizard: wizard || { steps: {} } });
});

// Wizard: guardar paso
app.post("/api/reports/wizard/step/:step", requireIgAuth, (req, res) => {
  const wizard = saveWizardStep(req.ig.igUserId, req.params.step, req.body || {});
  res.json({ ok: true, wizard });
});

// Wizard: generar fondo decorativo con IA (solo atmósfera, nunca datos)
app.post("/api/reports/wizard/background", requireIgAuth, quota("imagenes"), async (req, res) => {
  try {
    const backgroundUrl = await generateBackground({ color: req.body?.color, style: req.body?.style });
    res.json({ ok: true, backgroundUrl });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "reportes", message: err.message, hint: "" } });
  }
});

// Wizard: finalizar y crear reporte
app.post("/api/reports/wizard/finish", requireIgAuth, (req, res) => {
  try {
    const wizard = getOrCreateWizard(req.ig.igUserId);
    if (!wizard || !wizard.steps) return sendError(res, { details: { status: 400, type: "reportes", message: "No hay datos en el wizard.", hint: "" } });

    const payload = {
      // El tipo se elige en el paso de confirmación (4); antes se leía de un
      // paso "1" que ya no existe, así que TODO reporte quedaba en "completo".
      type: wizard.steps["4"]?.type || "completo",
      name: wizard.steps["4"]?.name || "Informe sin nombre",
      clientName: wizard.steps["4"]?.clientName || "",
      // El paso "Ajusta filtros" se eliminó del wizard: el período ahora se
      // calcula en el paso 2 a partir de las publicaciones seleccionadas.
      dateRange: wizard.steps["2"]?.dateRange || null,
      sources: wizard.steps["2"]?.sources || { own: [], external: [], campaigns: [] },
      accountSnapshot: wizard.steps["2"]?.accountSnapshot || {},
      accountAvg: req.body?.accountAvg || {},
      // Personalización de marca por informe (logo del cliente + color +
      // tipografía) y qué secciones incluir.
      primaryColor: wizard.steps["4"]?.primaryColor || null,
      clientLogoDataUrl: wizard.steps["4"]?.clientLogoDataUrl || null,
      coverBackgroundUrl: wizard.steps["4"]?.coverBackgroundUrl || null,
      fontFamily: wizard.steps["4"]?.fontFamily || "inter",
      theme: wizard.steps["4"]?.theme || "light",
      options: {
        includeAI: wizard.steps["4"]?.includeAI !== false,
        includeAudience: wizard.steps["4"]?.includeAudience !== false,
        includeComparative: wizard.steps["4"]?.includeComparative !== false,
        includeBenchmark: wizard.steps["4"]?.includeBenchmark !== false,
      },
    };

    const report = createReport(req.ig.igUserId, payload);
    finishWizard(req.ig.igUserId);

    console.log(`\n[/api/reports] Reporte ${payload.type} creado: "${report.name}" (${report.sources.own.length} propios, ${report.sources.external.length} externos).`);
    res.json({ ok: true, report });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "reportes", message: err.message, hint: "" } });
  }
});

// Wizard: cancelar
app.delete("/api/reports/wizard", requireIgAuth, (req, res) => {
  finishWizard(req.ig.igUserId);
  res.json({ ok: true, message: "Wizard cancelado" });
});

// CRUD clásico
app.get("/api/reports", requireIgAuth, (req, res) => {
  res.json({ ok: true, reports: getReports(req.ig.igUserId) });
});

app.get("/api/reports/:id", requireIgAuth, (req, res) => {
  const report = getReport(req.ig.igUserId, req.params.id);
  if (!report) return sendError(res, { details: { status: 404, type: "reportes", message: "Reporte no encontrado.", hint: "" } });
  res.json({ ok: true, report });
});

app.patch("/api/reports/:id", requireIgAuth, (req, res) => {
  const report = updateReport(req.ig.igUserId, req.params.id, req.body || {});
  if (!report) return sendError(res, { details: { status: 404, type: "reportes", message: "Reporte no encontrado.", hint: "" } });
  res.json({ ok: true, report });
});

// Editar el contenido (fuentes) de un informe ya creado, de último momento.
app.patch("/api/reports/:id/sources", requireIgAuth, (req, res) => {
  const report = updateReportSources(req.ig.igUserId, req.params.id, req.body || {});
  if (!report) return sendError(res, { details: { status: 404, type: "reportes", message: "Reporte no encontrado.", hint: "" } });
  res.json({ ok: true, report });
});

app.post("/api/reports/:id/refresh", requireIgAuth, async (req, res) => {
  try {
    const report = await refreshReportMetrics(req.ig.igUserId, req.params.id, req.body?.newMetrics || []);
    if (!report) return sendError(res, { details: { status: 404, type: "reportes", message: "Reporte no encontrado.", hint: "" } });
    res.json({ ok: true, report });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "reportes", message: err.message, hint: "" } });
  }
});

app.post("/api/reports/:id/duplicate", requireIgAuth, (req, res) => {
  const report = duplicateReportAs(req.ig.igUserId, req.params.id, req.body?.type);
  if (!report) return sendError(res, { details: { status: 404, type: "reportes", message: "Reporte no encontrado.", hint: "" } });
  console.log(`\n[/api/reports] Contraparte generada: "${report.name}" ahora como ${report.type}.`);
  res.json({ ok: true, report });
});

app.delete("/api/reports/:id", requireIgAuth, (req, res) => {
  res.json({ ok: true, reports: deleteReport(req.ig.igUserId, req.params.id) });
});

// ---- MODULO 2: Publicaciones externas ----
app.get("/api/external-posts/provider", requireIgAuth, (req, res) => {
  res.json({ ok: true, provider: getActiveProvider() });
});

app.post("/api/external-posts", requireIgAuth, quota("viral"), async (req, res) => {
  try {
    const post = await fetchExternalPost(req.body || {});
    res.json({ ok: true, provider: getActiveProvider(), post });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "post_externo", message: err.message, hint: "" } });
  }
});

// ============================================================
//  VIRAL RADAR — busqueda multi-idioma de contenido viral, score de
//  compatibilidad con el estilo del creador y adaptacion a guion propio.
//  La logica vive en lib/viral/* y services/viralDiscovery.js.
// ============================================================

// Estado del modulo: proveedor, archivo de estilo, limites y gasto de hoy.
app.get("/api/viral/config", requireIgAuth, async (req, res) => {
  // El saldo se lee del proveedor (metadata, no cuesta nada) para que el
  // crédito disponible esté siempre a la vista antes de gastar.
  const saldo = await getApifyBalance().catch(() => null);
  res.json({
    ok: true,
    saldo,
    provider: getActiveProvider(),
    providerReady: getActiveProvider() === "apify" && !!process.env.APIFY_TOKEN,
    hasOpenAI: !!OPENAI_API_KEY,
    hasDeepgram: !!DEEPGRAM_API_KEY,
    langs: VIRAL_LANGS,
    minViews: VIRAL_MIN_VIEWS,
    maxTerms: VIRAL_MAX_TERMS,
    estilo: styleStatus(),
    usage: getViralUsage(req.ig.igUserId),
    ideaCounts: viralIdeaCounts(req.ig.igUserId),
    vistos: viralSeenCount(req.ig.igUserId),
  });
});

// Términos de búsqueda recomendados a partir de lo que YA le funciona a
// esta cuenta (categorías, hooks y hashtags con mejor engagement).
app.get("/api/viral/suggestions", requireIgAuth, quota("analisis", { when: (req) => req.query.force === "1" }), async (req, res) => {
  try {
    const ig = req.ig;
    const force = req.query.force === "1";

    // Cache primero: sin ?force=1 no se recalcula ni se toca la Graph API.
    if (!force) {
      const cached = getCachedViralSuggestions(ig.igUserId);
      if (cached) return res.json({ ...cached, cached: true });
    }

    const [account, media] = await Promise.all([getAccountData(false, ig), getMediaData(50, false, ig)]);
    const analysis = analyze({ account: account.profile, media: media.media });
    const categorization = getCachedCategorization(ig.igUserId);

    // Los 3 posts con mejor ER: su arranque dice de qué habla en la práctica.
    const ejemplos = [...analysis.posts]
      .filter((p) => p.engagementRate != null)
      .sort((a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0))
      .slice(0, 3)
      .map((p) => (p.transcript || p.caption || "").replace(/\s+/g, " ").slice(0, 280))
      .filter(Boolean);

    const out = await suggestViralTerms(
      ig.igUserId,
      {
        username: account.profile.username,
        baselineER: categorization?.baselineER ?? analysis.stats.avgEngagementRate,
        categorizacion: categorization,
        hashtags: analysis.deepContent?.hashtags,
        ejemplos,
      },
      { apiKey: OPENAI_API_KEY, force, lang: req.lang }
    );

    if (!out.ok) {
      return sendError(res, { details: { status: 400, type: "viral_suggest", message: out.error, hint: "" } });
    }
    res.json(out);
  } catch (err) {
    console.error("[/api/viral/suggestions] ERROR:", err.message);
    sendError(res, {
      details: {
        status: err.status || 500,
        type: "viral_suggest",
        message: err.message,
        hint: "Necesita que el dashboard ya tenga el análisis de categorías corrido.",
      },
    });
  }
});

// Cargar el archivo de estilo con los guiones REALES del creador, sacados
// de las transcripciones de sus propias publicaciones. Es lo que hace que
// los guiones adaptados dejen de sonar genéricos.
app.post("/api/viral/style/import", requireIgAuth, quota("viral"), async (req, res) => {
  try {
    const max = Math.min(Number(req.body?.max) || 30, 30);
    const media = await getMediaData(50, false, req.ig);
    const analysis = analyze({ account: (await getAccountData(false, req.ig)).profile, media: media.media });

    const out = importStyleFromPosts(analysis.posts, { max });
    if (!out.ok) {
      return sendError(res, {
        details: { status: 400, type: "viral_style_import", message: out.error, hint: "" },
      });
    }
    res.json({ ok: true, ...out, estilo: styleStatus() });
  } catch (err) {
    console.error("[/api/viral/style/import] ERROR:", err.message);
    sendError(res, {
      details: {
        status: err.status || 500,
        type: "viral_style_import",
        message: err.message,
        hint: "Necesita que tus reels ya estén transcritos (Análisis de contenido → Transcribir).",
      },
    });
  }
});

// Olvidar los videos ya vistos (vuelven a aparecer como nuevos).
app.delete("/api/viral/seen", requireIgAuth, (req, res) => {
  clearViralSeen(req.ig.igUserId);
  res.json({ ok: true, vistos: 0 });
});

// Catálogo de hashtags por categoría, con lo que se midió de cada uno.
app.get("/api/viral/catalog", requireIgAuth, (req, res) => {
  res.json(getViralCatalog(req.ig.igUserId));
});

// Mide el catálogo de verdad: trae una muestra de cada hashtag y cuenta
// cuántos videos son virales Y adaptables. Gasta créditos — por eso es
// explícito y se puede acotar a una categoría o a lo que falta medir.
app.post("/api/viral/catalog/measure", requireIgAuth, quota("viral"), async (req, res) => {
  const ig = req.ig;
  if (!acquireViralLock(ig.igUserId)) {
    return sendError(res, {
      details: { status: 409, type: "viral_catalog", message: "Ya hay una medición o búsqueda corriendo para esta cuenta.", hint: "" },
    });
  }
  try {
    const out = await measureViralCatalog(ig.igUserId, {
      openaiKey: OPENAI_API_KEY,
      categoria: req.body?.categoria || null,
      soloSinMedir: req.body?.soloSinMedir !== false,
      onProgress: (tag, i, total) => console.log(`[/api/viral/catalog] (${i}/${total}) midiendo #${tag}`),
    });
    // El gasto de medir se registra igual que el de buscar, pero no
    // consume una "búsqueda": es otra cosa.
    if (out.costUsd) {
      recordViralUsage(ig.igUserId, {
        concepto: `Medición de catálogo (${out.medidos} hashtags)`,
        usd: out.costUsd,
        results: out.resultados,
        countsAsSearch: false,
      });
    }
    res.json({ ...out, usage: getViralUsage(ig.igUserId) });
  } catch (err) {
    console.error("[/api/viral/catalog/measure] ERROR:", err.message);
    sendError(res, { details: { status: err.status || 500, type: "viral_catalog", message: err.message, hint: "" } });
  } finally {
    releaseViralLock(ig.igUserId);
  }
});

// Costo estimado de una busqueda ANTES de correrla (el usuario decide).
app.post("/api/viral/quote", requireIgAuth, (req, res) => {
  try {
    res.json({ ok: true, ...viralQuote(req.body || {}, req.ig.igUserId), usage: getViralUsage(req.ig.igUserId) });
  } catch (err) {
    sendError(res, { details: { status: 400, type: "viral_quote", message: err.message, hint: "" } });
  }
});

// Busqueda completa. Cacheada 24h; ?refresh=1 la fuerza (y gasta creditos).
app.post("/api/viral/search", requireIgAuth, quota("viral"), async (req, res) => {
  try {
    const out = await viralSearch(req.ig.igUserId, req.body || {}, {
      openaiKey: OPENAI_API_KEY,
      refresh: req.query.refresh === "1",
      lang: req.lang,
    });
    // Queda en el historial para poder volver a abrirla después sin gastar.
    const guardada = recordViralSearch(req.ig.igUserId, { params: out.params || req.body, result: out });
    res.json({ ...out, searchId: guardada.id, searches: getViralSearches(req.ig.igUserId) });
  } catch (err) {
    console.error("[/api/viral/search] ERROR:", err.message);
    sendError(res, {
      details: {
        status: err.status || 500,
        type: "viral_search",
        message: err.message,
        hint:
          err.status === 429
            ? "Subí VIRAL_MAX_RESULTS_PER_DAY o VIRAL_MAX_SEARCHES_PER_DAY en el .env si querés más margen."
            : err.status === 400 || err.status === 409
              ? ""
              : "Revisá que APIFY_TOKEN esté configurado y que EXTERNAL_POST_PROVIDER=apify.",
      },
    });
  }
});

// --- Historial de búsquedas: el radar deja de perder lo buscado ---

app.get("/api/viral/searches", requireIgAuth, (req, res) => {
  res.json({ ok: true, searches: getViralSearches(req.ig.igUserId) });
});

// Reabrir una búsqueda guardada. SOLO desde caché: si ya no está, devuelve
// 409 y la UI ofrece volver a correrla — nunca gasta sin que se lo pidan.
app.post("/api/viral/searches/:id/open", requireIgAuth, quota("viral"), async (req, res) => {
  try {
    const guardada = getViralSearch(req.ig.igUserId, req.params.id);
    if (!guardada) {
      const e = new Error("Esa búsqueda ya no está en tu historial.");
      e.status = 404;
      throw e;
    }
    const out = await viralSearch(req.ig.igUserId, guardada.params, {
      openaiKey: OPENAI_API_KEY,
      soloCache: true,
    });
    res.json({ ...out, searchId: guardada.id, searches: getViralSearches(req.ig.igUserId) });
  } catch (err) {
    sendError(res, {
      details: {
        status: err.status || 500,
        type: "viral_search_open",
        message: err.message,
        hint: err.status === 409 ? "La caché de esa búsqueda ya no existe." : "",
      },
    });
  }
});

app.delete("/api/viral/searches/:id", requireIgAuth, (req, res) => {
  res.json({ ok: true, searches: deleteViralSearch(req.ig.igUserId, req.params.id) });
});

app.delete("/api/viral/searches", requireIgAuth, (req, res) => {
  res.json({ ok: true, searches: clearViralSearches(req.ig.igUserId) });
});

// Pipeline "Adaptar": transcripcion -> estructura viral -> guion propio.
// El video se busca primero en la busqueda cacheada; si no esta (cache
// vencida), se acepta el que manda el cliente pero validando que la URL sea
// de Instagram o TikTok — nunca se le pide al proveedor una url arbitraria.
app.post("/api/viral/adapt", requireIgAuth, quota("guiones"), async (req, res) => {
  try {
    const { params, videoId, item: clientItem, save = true } = req.body || {};

    let item = videoId ? findCachedViralItem(req.ig.igUserId, params || {}, videoId) : null;
    if (!item && clientItem?.url && parseExternalUrl(clientItem.url)) item = clientItem;
    if (!item) {
      const e = new Error("No encontré ese video. Volvé a correr la búsqueda y probá de nuevo.");
      e.status = 404;
      throw e;
    }

    // Los hashtags que ya le rinden a esta cuenta alimentan la linea de
    // hashtags del post adaptado. Se leen de la cache de recomendaciones: si
    // todavia no se calcularon, el guion sale igual, solo que la mezcla usa
    // nada mas los del video original. Nunca vale la pena frenar un adapt
    // por esto.
    const misHashtags = (getCachedViralSuggestions(req.ig.igUserId)?.hashtagsPropios || [])
      .map((h) => h.termino)
      .filter(Boolean)
      .slice(0, 8);

    const out = await adaptVideo(item, {
      openaiKey: OPENAI_API_KEY,
      deepgramKey: DEEPGRAM_API_KEY,
      misHashtags,
      lang: req.lang,
    });
    if (!out.ok) {
      const e = new Error(out.error);
      e.status = 502;
      throw e;
    }

    // El costo del adapt (resolver la url del video) tambien se registra,
    // pero NO consume una de las búsquedas del día: es otra cosa.
    if (out.costUsd) {
      recordViralUsage(req.ig.igUserId, {
        concepto: `Adaptar ${item.platform}`,
        usd: out.costUsd,
        results: 1,
        countsAsSearch: false,
      });
    }

    const idea = save
      ? saveViralIdea(req.ig.igUserId, {
          source: item,
          transcript: out.transcript,
          transcriptSource: out.transcriptSource,
          adaptation: out.adaptation,
        })
      : null;

    res.json({ ...out, idea, usage: getViralUsage(req.ig.igUserId) });
  } catch (err) {
    console.error("[/api/viral/adapt] ERROR:", err.message);
    sendError(res, {
      details: {
        status: err.status || 500,
        type: "viral_adapt",
        message: err.message,
        hint: "Necesita OPENAI_API_KEY (guion) y DEEPGRAM_API_KEY (transcripción) en el .env.",
      },
    });
  }
});

// --- Biblioteca de ideas ---
app.get("/api/viral/ideas", requireIgAuth, (req, res) => {
  res.json({
    ok: true,
    ideas: getViralIdeas(req.ig.igUserId, { estado: req.query.estado }),
    counts: viralIdeaCounts(req.ig.igUserId),
  });
});

app.patch("/api/viral/ideas/:id", requireIgAuth, (req, res) => {
  try {
    const idea = updateViralIdea(req.ig.igUserId, req.params.id, req.body || {});
    res.json({ ok: true, idea, counts: viralIdeaCounts(req.ig.igUserId) });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "viral_idea", message: err.message, hint: "" } });
  }
});

// Revisión con IA: el creador edita a mano y pide otra pasada. Sólo cambia
// lo que pide — sus ediciones no se "mejoran" por las suyas.
app.post("/api/viral/ideas/:id/revise", requireIgAuth, quota("guiones"), async (req, res) => {
  try {
    const idea = getViralIdea(req.ig.igUserId, req.params.id);
    if (!idea) {
      const e = new Error("Esa idea no existe.");
      e.status = 404;
      throw e;
    }
    // Si el cliente manda el guion editado, se revisa ESE (todavía sin guardar).
    const base = req.body?.guion ? { ...idea, guion: { ...idea.guion, ...req.body.guion } } : idea;

    const out = await reviseViralScript(base, req.body?.instrucciones, { openaiKey: OPENAI_API_KEY, lang: req.lang });
    if (!out.ok) {
      const e = new Error(out.error);
      e.status = 400;
      throw e;
    }

    const actualizada = updateViralIdea(req.ig.igUserId, req.params.id, { guion: out.guion });
    res.json({
      ok: true,
      idea: actualizada,
      queCambie: out.queCambie,
      camposTocados: out.camposTocados,
      eslabonesFaltantes: out.eslabonesFaltantes,
    });
  } catch (err) {
    console.error("[/api/viral/ideas/:id/revise] ERROR:", err.message);
    sendError(res, { details: { status: err.status || 500, type: "viral_revise", message: err.message, hint: "" } });
  }
});

// Enviar la idea al planificador de contenido.
app.post("/api/viral/ideas/:id/to-planner", requireIgAuth, (req, res) => {
  try {
    const idea = getViralIdea(req.ig.igUserId, req.params.id);
    if (!idea) {
      const e = new Error("Esa idea no existe.");
      e.status = 404;
      throw e;
    }
    const item = addPlanItem(req.ig.igUserId, ideaAPlanItem(idea, req.body || {}));
    // Al planificarla pasa a "en producción": ya no es sólo una idea suelta.
    // Y se guarda el vínculo, para que la biblioteca muestre que ya está
    // agendada y para cuándo.
    const actualizada = updateViralIdea(req.ig.igUserId, req.params.id, {
      estado: "produccion",
      planItemId: item.id,
      planFecha: item.fecha || "",
    });
    res.json({ ok: true, planItem: item, idea: actualizada, counts: viralIdeaCounts(req.ig.igUserId) });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "viral_planner", message: err.message, hint: "" } });
  }
});

app.delete("/api/viral/ideas/:id", requireIgAuth, (req, res) => {
  const ideas = deleteViralIdea(req.ig.igUserId, req.params.id);
  res.json({ ok: true, ideas, counts: viralIdeaCounts(req.ig.igUserId) });
});

// Proxy de miniaturas. Los CDN de Instagram y TikTok bloquean el hotlinking
// desde el navegador, y una grilla de 100 tarjetas en base64 pesaria decenas
// de MB — asi que se hace streaming server-side. Allowlist estricta de hosts
// para que esto no quede como proxy abierto.
const THUMB_HOSTS = [
  "cdninstagram.com", "fbcdn.net", "instagram.com",
  "tiktokcdn.com", "tiktokcdn-us.com", "tiktokv.com",
  "ibyteimg.com", "ibytedtos.com", "byteoversea.com", "muscdn.com",
];

// SIN requireIgAuth a proposito: el navegador pide esto con <img src>, y una
// etiqueta <img> no manda headers propios — con el middleware puesto, TODAS
// las portadas del radar respondian 401 y la grilla quedaba en gris.
// Que sea publico no expone nada: no toca datos de la cuenta, solo reenvia
// una imagen publica de un CDN de la allowlist de arriba.
app.get("/api/viral/thumb", async (req, res) => {
  const raw = req.query.u;
  let target;
  try {
    target = new URL(String(raw));
  } catch {
    return res.status(400).end();
  }
  const allowed =
    target.protocol === "https:" &&
    THUMB_HOSTS.some((h) => target.hostname === h || target.hostname.endsWith(`.${h}`));
  if (!allowed) return res.status(403).end();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    const upstream = await fetch(target, { signal: controller.signal });
    clearTimeout(timer);

    const mime = (upstream.headers.get("content-type") || "").split(";")[0];
    if (!upstream.ok || !mime.startsWith("image/")) return res.status(502).end();

    res.setHeader("Content-Type", mime);
    res.setHeader("Cache-Control", "public, max-age=86400"); // las urls firmadas duran poco igual
    res.send(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res.status(502).end();
  }
});

// ---- MODULO 3: Cuentas de cobro ----
app.get("/api/billing", requireIgAuth, (req, res) => {
  res.json({
    ok: true,
    profile: getBillingProfile(req.ig.igUserId),
    invoices: getInvoices(req.ig.igUserId),
    companies: getCompanies(req.ig.igUserId),
    documents: getDocuments(req.ig.igUserId),
    emailConfig: getEmailConfig(req.ig.igUserId),
    branding: getBranding(req.ig.igUserId),
    template: billingTemplate,
  });
});

// ---- Envio de correo (credenciales por cuenta, nunca en el .env) ----
app.get("/api/billing/email", requireIgAuth, (req, res) => {
  res.json({ ok: true, emailConfig: getEmailConfig(req.ig.igUserId) });
});
app.put("/api/billing/email", requireIgAuth, async (req, res) => {
  try {
    res.json({ ok: true, emailConfig: await setEmailConfig(req.ig.igUserId, req.body || {}) });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "cobros", message: err.message, hint: "" } });
  }
});
app.delete("/api/billing/email", requireIgAuth, (req, res) => {
  res.json({ ok: true, emailConfig: deleteEmailConfig(req.ig.igUserId) });
});
// Prueba la credencial mandandose un mail a uno mismo, antes de estrenarla
// con un cliente real.
app.post("/api/billing/email/test", requireIgAuth, async (req, res) => {
  try {
    const info = await sendTestMail(req.ig.igUserId, { lang: req.lang });
    console.log(`\n[/api/billing/email/test] Mail de prueba enviado (${info.accepted.join(", ")}).`);
    res.json({ ok: true, sentTo: info.accepted[0] || null });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "cobros", message: err.message, hint: "" } });
  }
});

// Envia la cuenta de cobro por correo. El PDF ya viene armado del
// navegador (es donde vive el render), el server solo lo adjunta.
app.post("/api/invoices/:id/send", requireIgAuth, async (req, res) => {
  try {
    const { to, subject, message, pdfBase64, fileName, documentIds = [] } = req.body || {};
    // Primero que la cuenta exista y sea de quien pide: si no, no sale ningun correo.
    if (!getInvoice(req.ig.igUserId, req.params.id)) {
      return sendError(res, { details: { status: 404, type: "cobros", message: "Cuenta de cobro no encontrada.", hint: "" } });
    }
    if (!pdfBase64) {
      return sendError(res, { details: { status: 400, type: "cobros", message: "Falta el PDF de la cuenta de cobro.", hint: "" } });
    }
    const attachments = [{ filename: fileName || "cuenta-de-cobro.pdf", contentBase64: pdfBase64 }];
    // Adjuntos separados: cada documento como su archivo original (no incrustado en PDF)
    for (const docId of documentIds || []) {
      try {
        const doc = getDocuments(req.ig.igUserId).find((d) => d.id === docId);
        if (!doc) {
          console.warn(`[/api/invoices/send] Doc ${docId} no encontrado`);
          continue;
        }
        const result = readDocumentFile(req.ig.igUserId, docId);
        console.log(`[/api/invoices/send] ${doc.label}: result=${JSON.stringify(result ? { hasBuffer: !!result.buffer, size: result.buffer?.length } : null)}`);
        if (!result?.buffer) {
          console.warn(`[/api/invoices/send] ${doc.label} no tiene buffer`);
          continue;
        }
        console.log(`[/api/invoices/send] ✓ ${doc.label} adjuntado (${result.buffer.length} bytes)`);
        const ext = MIME_EXT[doc.mime] || "bin";
        const filename = `${doc.label || "documento"}.${ext}`;
        attachments.push({
          filename,
          content: result.buffer,
        });
      } catch (err) {
        // Un documento ilegible no tumba el envio: se omite y se sigue con los demas.
        console.error(`[/api/invoices/send] Error leyendo ${docId}:`, err.message);
      }
    }
    const mailResult = await sendMail(req.ig.igUserId, {
      to,
      subject,
      text: message,
      attachments,
    });
    const invoice = markInvoiceSent(req.ig.igUserId, req.params.id, to);
    if (!invoice) return sendError(res, { details: { status: 404, type: "cobros", message: "Cuenta de cobro no encontrada.", hint: "" } });
    const n = String(invoice.number).padStart(3, "0");
    const msg = `Cuenta N° ${n} enviada por correo a ${to}.` + (mailResult.skipped?.length ? ` Ojo: no se pudieron adjuntar ${mailResult.skipped.join(", ")}.` : "");
    console.log(`\n[/api/invoices] ${msg}`);
    res.json({ ok: true, invoice, skipped: mailResult.skipped || [] });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "cobros", message: err.message, hint: "" } });
  }
});
app.put("/api/billing/profile", requireIgAuth, (req, res) => {
  res.json({ ok: true, profile: setBillingProfile(req.ig.igUserId, req.body || {}) });
});

// ---- Empresas cliente ----
app.get("/api/companies", requireIgAuth, (req, res) => {
  res.json({ ok: true, companies: getCompanies(req.ig.igUserId) });
});
app.post("/api/companies", requireIgAuth, (req, res) => {
  try {
    const company = createCompany(req.ig.igUserId, req.body || {});
    console.log(`\n[/api/companies] Empresa creada: "${company.name}".`);
    res.json({ ok: true, company });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "cobros", message: err.message, hint: "" } });
  }
});
app.patch("/api/companies/:id", requireIgAuth, (req, res) => {
  const company = updateCompany(req.ig.igUserId, req.params.id, req.body || {});
  if (!company) return sendError(res, { details: { status: 404, type: "cobros", message: "Empresa no encontrada.", hint: "" } });
  res.json({ ok: true, company });
});
app.delete("/api/companies/:id", requireIgAuth, (req, res) => {
  res.json({ ok: true, companies: deleteCompany(req.ig.igUserId, req.params.id) });
});

// ---- Mi documentacion (cedula, RUT, certificacion bancaria...) ----
app.get("/api/billing/documents", requireIgAuth, (req, res) => {
  res.json({ ok: true, documents: getDocuments(req.ig.igUserId) });
});
app.post("/api/billing/documents", requireIgAuth, (req, res) => {
  try {
    const document = saveDocument(req.ig.igUserId, req.body || {});
    console.log(`\n[/api/billing/documents] Documento subido: "${document.label}" (${Math.round(document.size / 1024)}KB).`);
    res.json({ ok: true, document });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "cobros", message: err.message, hint: "" } });
  }
});
app.patch("/api/billing/documents/:id", requireIgAuth, (req, res) => {
  const document = updateDocument(req.ig.igUserId, req.params.id, req.body || {});
  if (!document) return sendError(res, { details: { status: 404, type: "cobros", message: "Documento no encontrado.", hint: "" } });
  res.json({ ok: true, document });
});
app.delete("/api/billing/documents/:id", requireIgAuth, (req, res) => {
  res.json({ ok: true, documents: deleteDocument(req.ig.igUserId, req.params.id) });
});
// Bytes crudos del documento: los pide el navegador para incrustarlo en
// el PDF combinado (cuenta de cobro + soportes en un solo archivo).
app.get("/api/billing/documents/:id/file", requireIgAuth, (req, res) => {
  const found = readDocumentFile(req.ig.igUserId, req.params.id);
  if (!found) return sendError(res, { details: { status: 404, type: "cobros", message: "Documento no encontrado.", hint: "" } });
  res.setHeader("Content-Type", found.doc.mime);
  res.send(found.buffer);
});

// ---- Bandeja "Me cobran": lo que le mandan al usuario para aprobar ----
app.get("/api/inbox", requireIgAuth, (req, res) => {
  res.json({ ok: true, link: getInboxLink(req.ig.igUserId), incoming: getIncoming(req.ig.igUserId) });
});
app.post("/api/inbox/link", requireIgAuth, (req, res) => {
  // Regenera el link: invalida el anterior (el token viejo queda huerfano
  // en el share-index pero ya no apunta a nada util).
  res.json({ ok: true, link: createInboxLink(req.ig.igUserId) });
});
app.patch("/api/inbox/:id", requireIgAuth, (req, res) => {
  try {
    const rec = updateIncomingStatus(req.ig.igUserId, req.params.id, req.body?.status, req.body?.note);
    if (!rec) return sendError(res, { details: { status: 404, type: "cobros", message: "No se encontró la cuenta recibida.", hint: "" } });
    res.json({ ok: true, incoming: rec });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "cobros", message: err.message, hint: "" } });
  }
});
app.delete("/api/inbox/:id", requireIgAuth, (req, res) => {
  res.json({ ok: true, incoming: deleteIncoming(req.ig.igUserId, req.params.id) });
});

// ---- Empresas en "Me cobran" ----
app.get("/api/billing/incoming-companies", requireIgAuth, (req, res) => {
  res.json({ ok: true, companies: getBillingCompanies(req.ig.igUserId) });
});
app.post("/api/billing/incoming-companies", requireIgAuth, (req, res) => {
  try {
    const company = createBillingCompany(req.ig.igUserId, req.body || {});
    console.log(`\n[/api/billing/incoming-companies] Empresa creada: "${company.name}" (token: ${company.token.slice(0, 8)}...)`);
    res.json({ ok: true, company });
  } catch (err) {
    sendError(res, { details: { status: err.status || 400, type: "cobros", message: err.message, hint: "" } });
  }
});
app.patch("/api/billing/incoming-companies/:id", requireIgAuth, (req, res) => {
  try {
    const company = updateBillingCompany(req.ig.igUserId, req.params.id, req.body || {});
    res.json({ ok: true, company });
  } catch (err) {
    sendError(res, { details: { status: err.status || 400, type: "cobros", message: err.message, hint: "" } });
  }
});
app.delete("/api/billing/incoming-companies/:id", requireIgAuth, (req, res) => {
  try {
    const companies = deleteBillingCompany(req.ig.igUserId, req.params.id);
    res.json({ ok: true, companies });
  } catch (err) {
    sendError(res, { details: { status: err.status || 400, type: "cobros", message: err.message, hint: "" } });
  }
});

// ---- Acceso público a empresa (para flujo de cuentas de cobro) ----
// Busca la empresa por su token directamente en todas las cuentas
// (evita depender de shareIndex que es efímero en Railway).
app.get("/api/billing/incoming-companies/public/:token", (req, res) => {
  const token = req.params.token;
  try {
    // Buscar en cuentas conocidas (directorio de cuentas)
    const accountsDir = path.join(DATA_DIR, "accounts");
    if (!fs.existsSync(accountsDir)) {
      return sendError(res, { details: { status: 404, type: "share", message: "Empresa no encontrada.", hint: "" } });
    }

    const igUserIds = fs.readdirSync(accountsDir).filter((f) => {
      try {
        return fs.statSync(path.join(accountsDir, f)).isDirectory();
      } catch {
        return false;
      }
    });

    for (const igUserId of igUserIds) {
      const companies = getBillingCompanies(igUserId);
      const company = companies.find((c) => c.token === token);
      if (company) {
        // Solo lo que muestra el formulario publico: ni el id de la cuenta
        // duena ni el resto del registro.
        return res.json({ ok: true, company: { name: company.name, nit: company.nit, logo: company.logoDataUrl || null } });
      }
    }

    sendError(res, { details: { status: 404, type: "share", message: "Empresa no encontrada.", hint: "" } });
  } catch (err) {
    sendError(res, { details: { status: err.status || 400, type: "cobros", message: err.message, hint: "" } });
  }
});

// ---- Envío de cuenta de cobro desde flujo público ----
// El tercero completa el wizard y envía su información. Se guarda en la
// bandeja "Me cobran" del receptor.
app.post("/api/billing/flow/:token/submit", (req, res) => {
  const token = req.params.token;
  try {
    // Buscar la empresa por token (sin pasar por shareIndex)
    const accountsDir = path.join(DATA_DIR, "accounts");
    if (!fs.existsSync(accountsDir)) {
      return sendError(res, { details: { status: 404, type: "share", message: "Empresa no encontrada.", hint: "" } });
    }

    const igUserIds = fs.readdirSync(accountsDir).filter((f) => {
      try {
        return fs.statSync(path.join(accountsDir, f)).isDirectory();
      } catch {
        return false;
      }
    });

    let found = null;
    for (const igUserId of igUserIds) {
      const companies = getBillingCompanies(igUserId);
      const company = companies.find((c) => c.token === token);
      if (company) {
        found = { igUserId, company };
        break;
      }
    }

    if (!found) {
      return sendError(res, { details: { status: 404, type: "share", message: "Empresa no encontrada.", hint: "" } });
    }

    const payload = {
      from: {
        name: req.body?.from?.name || "Sin nombre",
        doc: req.body?.from?.docNumber || "",
        city: req.body?.from?.city || "",
        email: req.body?.from?.email || "",
      },
      concept: `Cuenta de ${found.company.name}`,
      amount: req.body?.amount || 0,
      documents: req.body?.documents || [],
    };

    const record = createIncoming(found.igUserId, payload, "link");
    console.log(`\n[/api/billing/flow] Cuenta de cobro recibida por "${found.company.name}"`);
    res.json({ ok: true, record });
  } catch (err) {
    sendError(res, { details: { status: err.status || 400, type: "cobros", message: err.message, hint: "" } });
  }
});

app.get("/api/inbox/:id/documents/:docId/file", requireIgAuth, (req, res) => {
  const found = readIncomingDoc(req.ig.igUserId, req.params.id, req.params.docId);
  if (!found) return sendError(res, { details: { status: 404, type: "cobros", message: "Adjunto no encontrado.", hint: "" } });
  res.setHeader("Content-Type", found.doc.mime);
  res.send(found.buffer);
});
app.post("/api/invoices", requireIgAuth, (req, res) => {
  try {
    const invoice = createInvoice(req.ig.igUserId, req.body || {});
    console.log(`\n[/api/invoices] Cuenta de cobro N° ${String(invoice.number).padStart(3, "0")} creada (${invoice.client.name}).`);
    res.json({ ok: true, invoice });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "cobros", message: err.message, hint: "" } });
  }
});
app.patch("/api/invoices/:id", requireIgAuth, (req, res) => {
  const invoice = updateInvoice(req.ig.igUserId, req.params.id, req.body || {});
  if (!invoice) return sendError(res, { details: { status: 404, type: "cobros", message: "Cuenta de cobro no encontrada.", hint: "" } });
  res.json({ ok: true, invoice });
});
app.post("/api/invoices/:id/duplicate", requireIgAuth, (req, res) => {
  const invoice = duplicateInvoice(req.ig.igUserId, req.params.id);
  if (!invoice) return sendError(res, { details: { status: 404, type: "cobros", message: "Cuenta de cobro no encontrada.", hint: "" } });
  res.json({ ok: true, invoice });
});
app.delete("/api/invoices/:id", requireIgAuth, (req, res) => {
  res.json({ ok: true, invoices: deleteInvoice(req.ig.igUserId, req.params.id) });
});

// ---- MODULO 4: Propuestas ----
app.get("/api/proposals", requireIgAuth, (req, res) => {
  res.json({ ok: true, proposals: getProposals(req.ig.igUserId), companies: getProposalCompanies(req.ig.igUserId), defaultIntro: DEFAULT_INTRO });
});
app.post("/api/proposal-companies", requireIgAuth, (req, res) => {
  try { res.json({ ok: true, company: createProposalCompany(req.ig.igUserId, req.body || {}) }); }
  catch (err) { sendError(res, { details: { status: err.status || 500, type: "propuestas", message: err.message, hint: "" } }); }
});
app.patch("/api/proposal-companies/:id", requireIgAuth, (req, res) => {
  const company = updateProposalCompany(req.ig.igUserId, req.params.id, req.body || {});
  if (!company) return sendError(res, { details: { status: 404, type: "propuestas", message: "Empresa no encontrada.", hint: "" } });
  res.json({ ok: true, company });
});
app.delete("/api/proposal-companies/:id", requireIgAuth, (req, res) => {
  // El catalogo y sus sugerencias pertenecen a la empresa: si la empresa se va, se van con ella.
  deleteServicesOfCompany(req.ig.igUserId, req.params.id);
  deleteSuggestionsOfCompany(req.ig.igUserId, req.params.id);
  res.json({ ok: true, companies: deleteProposalCompany(req.ig.igUserId, req.params.id), services: getProposalServices(req.ig.igUserId) });
});

// ---- Catalogo de servicios principales (por empresa emisora) ----
app.get("/api/proposal-services", requireIgAuth, (req, res) => {
  res.json({ ok: true, services: getProposalServices(req.ig.igUserId, req.query.companyId || null) });
});
app.post("/api/proposal-services", requireIgAuth, (req, res) => {
  try { res.json({ ok: true, service: createProposalService(req.ig.igUserId, req.body || {}), services: getProposalServices(req.ig.igUserId) }); }
  catch (err) { sendError(res, { details: { status: err.status || 500, type: "servicios", message: err.message, hint: "" } }); }
});
app.patch("/api/proposal-services/:id", requireIgAuth, (req, res) => {
  const service = updateProposalService(req.ig.igUserId, req.params.id, req.body || {});
  if (!service) return sendError(res, { details: { status: 404, type: "servicios", message: "Servicio no encontrado.", hint: "" } });
  res.json({ ok: true, service, services: getProposalServices(req.ig.igUserId) });
});
app.post("/api/proposal-services/:id/duplicate", requireIgAuth, (req, res) => {
  const service = duplicateProposalService(req.ig.igUserId, req.params.id);
  if (!service) return sendError(res, { details: { status: 404, type: "servicios", message: "Servicio no encontrado.", hint: "" } });
  res.json({ ok: true, service, services: getProposalServices(req.ig.igUserId) });
});
app.delete("/api/proposal-services/:id", requireIgAuth, (req, res) => {
  res.json({ ok: true, services: deleteProposalService(req.ig.igUserId, req.params.id) });
});

// ---- Sugerencias de IA sobre las cotizaciones de una empresa ----
app.get("/api/proposal-suggestions", requireIgAuth, (req, res) => {
  res.json({ ok: true, suggestions: getSuggestions(req.ig.igUserId, req.query.companyId || null) });
});
app.post("/api/proposal-suggestions/analyze", requireIgAuth, quota("propuestas"), async (req, res) => {
  try {
    const companyId = String(req.body?.companyId || "");
    if (!companyId) throw Object.assign(new Error("Falta la empresa a analizar."), { status: 400 });
    // Solo las cotizaciones de ESA empresa: los catalogos no se mezclan.
    const proposals = getProposals(req.ig.igUserId).filter((p) => p.issuerCompanyId === companyId);
    const existingServices = getProposalServices(req.ig.igUserId, companyId);
    const raw = await suggestMainServices({ proposals, existingServices, categories: SERVICE_CATEGORIES }, OPENAI_API_KEY);
    const suggestions = replacePendingSuggestions(req.ig.igUserId, companyId, raw);
    console.log(`\n[/api/proposal-suggestions] ${raw.length} sugerencias sobre ${proposals.length} cotizaciones.`);
    res.json({ ok: true, suggestions, analyzed: proposals.length });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "servicios_ia", message: err.message, hint: "" } });
  }
});
// Extraer servicios desde un PDF/DOCX subido. Util sobre todo la primera vez,
// cuando todavia no hay cotizaciones cargadas que analizar.
app.post("/api/proposal-suggestions/from-file", requireIgAuth, quota("propuestas"), async (req, res) => {
  try {
    const { companyId, fileDataUrl, fileName, mimeType } = req.body || {};
    if (!companyId) throw Object.assign(new Error("Falta la empresa."), { status: 400 });
    const existingServices = getProposalServices(req.ig.igUserId, companyId);
    const raw = await suggestServicesFromFile({ fileDataUrl, fileName, mimeType, existingServices, categories: SERVICE_CATEGORIES }, OPENAI_API_KEY);
    const marcadas = raw.map((s) => ({ ...s, sourceFileName: fileName || "documento" }));
    const suggestions = replacePendingSuggestions(req.ig.igUserId, companyId, marcadas, { append: true });
    console.log(`\n[/api/proposal-suggestions] ${raw.length} servicios extraídos de "${fileName}".`);
    res.json({ ok: true, suggestions, found: raw.length });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "servicios_ia", message: err.message, hint: "" } });
  }
});

app.patch("/api/proposal-suggestions/:id", requireIgAuth, (req, res) => {
  const suggestion = setSuggestionStatus(req.ig.igUserId, req.params.id, req.body?.status);
  if (!suggestion) return sendError(res, { details: { status: 404, type: "servicios_ia", message: "Sugerencia no encontrada.", hint: "" } });
  res.json({ ok: true, suggestions: getSuggestions(req.ig.igUserId, suggestion.companyId) });
});
app.post("/api/proposals/write", requireIgAuth, quota("propuestas"), async (req, res) => {
  try { res.json({ ok: true, text: await writeProposalText(req.body || {}, OPENAI_API_KEY) }); }
  catch (err) { sendError(res, { details: { status: 500, type: "propuestas_ia", message: err.message, hint: "" } }); }
});
app.post("/api/proposals/translate", requireIgAuth, quota("propuestas"), async (req, res) => {
  try { res.json({ ok: true, translation: await translateProposalContent(req.body || {}, OPENAI_API_KEY) }); }
  catch (err) { sendError(res, { details: { status: 500, type: "propuestas_ia", message: err.message, hint: "" } }); }
});
app.get("/api/proposals/trm", requireIgAuth, async (_req, res) => {
  try {
    const r = await fetch("https://www.datos.gov.co/resource/mcec-87by.json?$select=valor,vigenciadesde&$order=vigenciadesde%20DESC&$limit=1", { signal: AbortSignal.timeout(12_000) });
    if (!r.ok) throw new Error("La fuente oficial de TRM no respondió.");
    const [row] = await r.json();
    res.json({ ok: true, trm: Number(row?.valor), date: row?.vigenciadesde, source: "Superintendencia Financiera de Colombia" });
  } catch (err) { sendError(res, { details: { status: 502, type: "trm", message: err.message, hint: "Puedes escribir la TRM manualmente." } }); }
});
app.post("/api/proposals/import-reference", requireIgAuth, quota("propuestas"), async (req, res) => {
  try { res.json({ ok: true, draft: await importProposalReference(req.body || {}, OPENAI_API_KEY) }); }
  catch (err) { sendError(res, { details: { status: 500, type: "propuestas_ia", message: err.message, hint: "" } }); }
});
app.post("/api/proposals", requireIgAuth, (req, res) => {
  const proposal = createProposal(req.ig.igUserId, req.body || {});
  console.log(`\n[/api/proposals] Propuesta creada para "${proposal.client}" (${proposal.packages.length} paquetes).`);
  res.json({ ok: true, proposal });
});
app.patch("/api/proposals/:id", requireIgAuth, (req, res) => {
  const proposal = updateProposal(req.ig.igUserId, req.params.id, req.body || {});
  if (!proposal) return sendError(res, { details: { status: 404, type: "propuestas", message: "Propuesta no encontrada.", hint: "" } });
  res.json({ ok: true, proposal });
});
// Mejora con IA el asunto y el mensaje del correo de envio.
app.post("/api/proposals/:id/email-draft", requireIgAuth, async (req, res) => {
  try {
    const proposal = getProposals(req.ig.igUserId).find((p) => p.id === req.params.id);
    if (!proposal) return sendError(res, { details: { status: 404, type: "propuestas", message: "Propuesta no encontrada.", hint: "" } });
    const draft = await writeProposalEmail({
      subject: req.body?.subject, message: req.body?.message,
      proposal, companyName: proposal.issuer?.name, language: proposal.language,
    }, OPENAI_API_KEY);
    res.json({ ok: true, draft });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "propuestas_ia", message: err.message, hint: "" } });
  }
});

// Vigencia del link publico: encender, apagar, poner fecha o rotar el token.
app.post("/api/proposals/:id/link", requireIgAuth, (req, res) => {
  const proposal = setProposalLink(req.ig.igUserId, req.params.id, req.body || {});
  if (!proposal) return sendError(res, { details: { status: 404, type: "propuestas", message: "Propuesta no encontrada.", hint: "" } });
  res.json({ ok: true, proposal });
});

// Envio por correo. Igual que en cobros, el PDF se genera en el navegador (que
// es donde vive el render) y el server solo lo adjunta.
app.post("/api/proposals/:id/send", requireIgAuth, async (req, res) => {
  try {
    const { to, cc, subject, message, pdfBase64, fileName, includeLink, requestReadReceipt } = req.body || {};
    if (!to) return sendError(res, { details: { status: 400, type: "propuestas", message: "Falta el destinatario.", hint: "" } });
    if (!getProposal(req.ig.igUserId, req.params.id)) {
      return sendError(res, { details: { status: 404, type: "propuestas", message: "Propuesta no encontrada.", hint: "" } });
    }

    const attachments = pdfBase64 ? [{ filename: fileName || "propuesta.pdf", contentBase64: pdfBase64 }] : [];
    await sendMail(req.ig.igUserId, { to, cc, subject, text: message, attachments, requestReadReceipt: !!requestReadReceipt });

    const proposal = markProposalSent(req.ig.igUserId, req.params.id, [to, cc].filter(Boolean).join(", "));
    if (!proposal) return sendError(res, { details: { status: 404, type: "propuestas", message: "Propuesta no encontrada.", hint: "" } });
    console.log(`\n[/api/proposals] "${proposal.title}" enviada por correo a ${to}${includeLink ? " (con enlace)" : ""}.`);
    res.json({ ok: true, proposal });
  } catch (err) {
    sendError(res, { details: { status: 500, type: "propuestas", message: err.message, hint: "Revisá la configuración de correo en Cobros." } });
  }
});

app.post("/api/proposals/:id/duplicate", requireIgAuth, (req, res) => {
  const proposal = duplicateProposal(req.ig.igUserId, req.params.id);
  if (!proposal) return sendError(res, { details: { status: 404, type: "propuestas", message: "Propuesta no encontrada.", hint: "" } });
  res.json({ ok: true, proposal, proposals: getProposals(req.ig.igUserId) });
});
app.delete("/api/proposals/:id", requireIgAuth, (req, res) => {
  res.json({ ok: true, proposals: deleteProposal(req.ig.igUserId, req.params.id) });
});

// ---- MODULO 5: Configuracion de la calculadora de tarifas ----
app.get("/api/rates/config", requireIgAuth, (req, res) => {
  res.json({
    ok: true,
    config: {
      cpmTable: rateFormula.CPM_TABLE,
      nichos: rateFormula.NICHOS,
      paises: rateFormula.PAISES,
      erMultiplier: rateFormula.ER_MULTIPLIER,
      usageRightsSurcharge: rateFormula.USAGE_RIGHTS_SURCHARGE,
      exclusivitySurcharge: rateFormula.EXCLUSIVITY_SURCHARGE,
      range: rateFormula.RANGE,
      storyReachFactor: rateFormula.STORY_REACH_FACTOR,
      defaultUsdRate: rateFormula.DEFAULT_USD_RATE,
    },
  });
});

// ---- Links publicos compartibles (SIN auth; validan el shareToken) ----
function loadSharedDoc(token) {
  const entry = resolveShare(token);
  if (!entry) return null;
  if (entry.type === "report") return { type: "report", doc: getReport(entry.igUserId, entry.id), entry };
  if (entry.type === "proposal") return { type: "proposal", doc: getProposals(entry.igUserId).find((p) => p.id === entry.id) || null, entry };
  if (entry.type === "invoice") return { type: "invoice", doc: getInvoices(entry.igUserId).find((i) => i.id === entry.id) || null, entry };
  return null;
}

app.get("/api/share/:token", (req, res) => {
  const found = loadSharedDoc(req.params.token);
  if (!found?.doc) {
    return sendError(res, { details: { status: 404, type: "share", message: "Este enlace no existe o fue eliminado.", hint: "" } });
  }
  // Al abrirse el link queda registrada la primera apertura y la cotizacion
  // pasa a "vista"; ademas se recorta lo que el cliente no debe ver (notas
  // internas y costos), que hasta ahora viajaban enteras en la respuesta.
  if (found.type === "proposal") {
    markProposalViewed(found.entry.igUserId, found.entry.id);
    return res.json({ ok: true, type: found.type, doc: publicProposal(found.doc) });
  }
  res.json({ ok: true, type: found.type, doc: found.doc });
});

// Aceptacion publica de propuestas: solo cambia el estado, sin pagos.
app.post("/api/share/:token/accept", (req, res) => {
  const found = loadSharedDoc(req.params.token);
  if (!found?.doc || found.type !== "proposal") {
    return sendError(res, { details: { status: 404, type: "share", message: "Este enlace no existe o no corresponde a una propuesta.", hint: "" } });
  }
  const proposal = acceptProposal(found.entry.igUserId, found.entry.id, req.body?.packageName);
  console.log(`\n[/api/share] Propuesta ACEPTADA por el cliente: "${proposal.client}" (paquete: ${proposal.acceptedPackage || "-"}).`);
  res.json({ ok: true, proposal: { status: proposal.status, acceptedPackage: proposal.acceptedPackage } });
});

// ---- Link publico para recibir cuentas de cobro (lado "Me cobran") ----
// A quien le estan por cobrar: nombre visible para que el proveedor sepa a
// donde manda. No expone datos sensibles del receptor.
function inboxRecipientName(igUserId) {
  const profile = getBillingProfile(igUserId);
  const branding = getBranding(igUserId);
  return profile?.legalName || branding?.agencyName || "esta empresa";
}

app.get("/api/billing-request/:token", (req, res) => {
  const entry = resolveShare(req.params.token);
  if (!entry || entry.type !== "billing-inbox") {
    return sendError(res, { details: { status: 404, type: "share", message: "Este enlace no existe o fue desactivado.", hint: "" } });
  }
  res.json({ ok: true, recipientName: inboxRecipientName(entry.igUserId) });
});

// Envio de una cuenta de cobro a la bandeja del receptor. Sirve para el
// tercero sin cuenta (source=link) y para otro usuario de Creator Pulse
// (source=instapulse, detectado por los headers de auth opcionales).
app.post("/api/billing-request/:token", async (req, res) => {
  const entry = resolveShare(req.params.token);
  if (!entry || entry.type !== "billing-inbox") {
    return sendError(res, { details: { status: 404, type: "share", message: "Este enlace no existe o fue desactivado.", hint: "" } });
  }
  try {
    // El emisor solo cuenta como cuenta Creator Pulse si su token lo demuestra;
    // si no, el envio sigue, pero como anonimo (link).
    let senderIg = null;
    const hdrIg = String(req.headers["x-ig-user-id"] || "");
    if (hdrIg && req.headers["x-ig-access-token"]) {
      try {
        await verifyIgOwnership(req.headers["x-ig-access-token"], hdrIg);
        senderIg = hdrIg;
      } catch {
        /* token invalido: se trata como envio anonimo */
      }
    }
    // Un usuario logueado no puede mandarse a su propia bandeja.
    const isInstaPulse = !!senderIg && senderIg !== entry.igUserId;
    const record = createIncoming(
      entry.igUserId,
      {
        ...req.body,
        sourceIgUserId: isInstaPulse ? senderIg : null,
      },
      isInstaPulse ? "instapulse" : "link"
    );
    // Si vino de otra cuenta Creator Pulse y trae el id de la cuenta origen,
    // dejamos rastro tambien del lado del emisor: los eventos quedan
    // enlazados de las dos puntas.
    if (isInstaPulse && req.body?.sourceInvoiceId) {
      addInvoiceEvent(senderIg, req.body.sourceInvoiceId, {
        type: "enviada",
        actor: "vos",
        note: `Enviada por Creator Pulse a ${inboxRecipientName(entry.igUserId)}`,
      });
    }
    console.log(`\n[/api/billing-request] Cuenta recibida en bandeja de ${entry.igUserId} (de "${record.from.name}", ${record.source}).`);
    res.json({ ok: true, received: true, from: record.from.name });
  } catch (err) {
    sendError(res, { details: { status: err.status || 500, type: "cobros", message: err.message, hint: "" } });
  }
});

// SPA fallback: cualquier GET que NO sea /api/... lo resuelve el frontend
// (React maneja el ruteo del lado del cliente, incluidos los links
// públicos /r/ /p/ /c/). Si no hay build (dev), devolvemos el JSON de
// salud de siempre para confirmar que el server está vivo.
app.get("*", (req, res) => {
  if (req.path.startsWith("/api/")) {
    return sendError(res, {
      details: { status: 404, type: "no_encontrado", message: "Ruta de API no encontrada.", hint: "" },
    });
  }
  if (HAS_CLIENT_BUILD) {
    return res.sendFile(path.join(CLIENT_DIST, "index.html"));
  }
  res.json({
    ok: true,
    service: "Creator Pulse - API",
    endpoints: ["/api/health", "/api/account", "/api/media?limit=50", "/api/report?limit=50"],
    note: "Frontend sin compilar (modo dev). Multi-cuenta: mandá X-IG-Access-Token y X-IG-User-Id.",
  });
});

// Un body demasiado grande lo corta express.json ANTES de llegar a la ruta,
// asi que ninguna validacion nuestra alcanza a explicarlo: sin esto el
// frontend recibe un 413 en HTML y muestra un error mudo. Aplica a todo lo
// que sube archivos (documentos de cobro, logos, miniaturas del wizard).
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err?.type === "entity.too.large" || err?.status === 413) {
    return sendError(res, {
      details: {
        status: 413,
        type: "archivo_muy_grande",
        message: "El archivo es demasiado grande (el máximo son 25MB).",
        hint: "Comprimí el PDF o bajá la resolución del escaneo.",
      },
    });
  }
  if (err) {
    console.error("[error no manejado]", err.message);
    return sendError(res, { details: { status: err.status || 500, type: "servidor", message: err.message || "Error inesperado.", hint: "" } });
  }
  next();
});

app.listen(PORT, () => {
  console.log("============================================================");
  console.log(" Creator Pulse - backend en marcha");
  console.log(` Escuchando en: http://localhost:${PORT}`);
  console.log(` Graph API:     ${GRAPH_API_VERSION}`);
  console.log(` Prueba salud:  http://localhost:${PORT}/api/health (requiere headers X-IG-Access-Token / X-IG-User-Id)`);
  console.log("============================================================");
});
