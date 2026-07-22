// ============================================================
//  MODULO 1 v2 — Generador de informes multi-origen + trazabilidad.
//
//  Arquitectura:
//  - Paso 1: Tipo de informe (completo | onepager)
//  - Paso 2: Selecciona origenes (mis publicaciones + externos + campañas)
//  - Paso 3: Ajusta filtros (período, formato, cantidad)
//  - Paso 4: Confirma metadatos (nombre, cliente) → Genera
//
//  Report snapshot: metricas congeladas, no cambian despues de entregado.
//  Trazabilidad: metadata de fuentes, timestamps, verificaciones.
// ============================================================

import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";
import { getBranding } from "./branding.js";
import { newShareToken, registerShare, removeShare } from "./shareIndex.js";
import { computeAggregates, buildSummary, buildConclusions } from "../reports/narrative.js";
import { fetchExternalPost, getActiveProvider } from "../services/externalPostProvider.js";

const FILE = "reports.json";
const WIZARD_FILE = "reports-wizard.json"; // Borrador temporal mientras se completa el wizard

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

function sanitizePostSnapshot(p) {
  return {
    id: String(p.id || ""),
    format: String(p.format || "Publicación"),
    timestamp: p.timestamp || null,
    caption: typeof p.caption === "string" ? p.caption.slice(0, 200) : null,
    permalink: typeof p.permalink === "string" ? p.permalink.slice(0, 500) : null,
    thumbnailUrl: typeof p.thumbnailUrl === "string" ? p.thumbnailUrl.slice(0, 1500) : null,

    // ⭐ Trazabilidad de enlaces
    links: {
      permalink: {
        url: typeof p.permalink === "string" ? p.permalink.slice(0, 500) : null,
        lastFetched: p.links?.permalink?.lastFetched || new Date().toISOString(),
        status: p.links?.permalink?.status || "activo",
      },
      thumbnail: {
        url: typeof p.thumbnailUrl === "string" ? p.thumbnailUrl.slice(0, 1500) : null,
        lastFetched: p.links?.thumbnail?.lastFetched || new Date().toISOString(),
      },
    },

    metrics: {
      reach: Number(p.metrics?.reach) || 0,
      views: Number(p.metrics?.views) || 0,
      likes: Number(p.metrics?.likes) || 0,
      comments: Number(p.metrics?.comments) || 0,
      saved: Number(p.metrics?.saved) || 0,
      shares: Number(p.metrics?.shares) || 0,
      engagementRate: typeof p.metrics?.engagementRate === "number" ? p.metrics.engagementRate : null,
    },

    // ⭐ Fuente de datos
    source: {
      method: p.source?.method || "instagram_graph_api",
      fetchedAt: p.source?.fetchedAt || new Date().toISOString(),
      lastUpdatedAt: p.source?.lastUpdatedAt || new Date().toISOString(),
      confidence: p.source?.confidence || 1.0,
    },
  };
}

function sanitizeExternalPost(p) {
  return {
    id: p.id || randomUUID(),
    url: String(p.url || "").slice(0, 500),
    network: ["instagram", "tiktok"].includes(p.network) ? p.network : "instagram",
    type: ["reel", "post", "carrusel", "historia", "video"].includes(p.type) ? p.type : "post",
    accountName: typeof p.accountName === "string" ? p.accountName.slice(0, 80) : null,
    ownerFullName: typeof p.ownerFullName === "string" ? p.ownerFullName.slice(0, 120) : null,
    timestamp: p.timestamp || null,
    caption: typeof p.caption === "string" ? p.caption.slice(0, 200) : null,
    // Las miniaturas incrustadas (data URL) pueden pesar cientos de KB; las
    // URLs normales se recortan corto como siempre
    thumbnailUrl:
      typeof p.thumbnailUrl === "string"
        ? (p.thumbnailUrl.startsWith("data:image/") ? p.thumbnailUrl.slice(0, 900_000) : p.thumbnailUrl.slice(0, 1500))
        : null,
    followersCount: Number(p.followersCount) || null,

    // ⭐ Trazabilidad crítica para externos
    links: {
      sourceUrl: {
        url: String(p.url || "").slice(0, 500),
        lastChecked: p.links?.sourceUrl?.lastChecked || new Date().toISOString(),
        status: p.links?.sourceUrl?.status || "activo",
        verified: p.links?.sourceUrl?.verified !== false,
      },
    },

    metrics: {
      likes: Number(p.metrics?.likes) || 0,
      comments: Number(p.metrics?.comments) || 0,
      views: Number(p.metrics?.views) || 0,
      // TikTok expone compartidos y guardados publicos; Instagram no (privados del dueño)
      shares: Number(p.metrics?.shares) || 0,
      saved: Number(p.metrics?.saved) || 0,
      // ER estimado sobre seguidores del creador: (likes+comentarios)/seguidores
      erEstimated: typeof p.metrics?.erEstimated === "number" ? p.metrics.erEstimated : null,
    },

    // ⭐ Cómo se obtuvo
    source: {
      method: p.source?.method || "manual",
      submittedBy: p.source?.submittedBy || null,
      submittedAt: p.source?.submittedAt || new Date().toISOString(),
      verification: {
        verified: p.source?.verification?.verified !== false,
        verifiedBy: p.source?.verification?.verifiedBy || null,
        verifiedAt: p.source?.verification?.verifiedAt || new Date().toISOString(),
      },
      confidence: p.source?.confidence || 0.8,
    },
  };
}

// Resumen por creador de las publicaciones externas: totales de métricas
// públicas agrupados por accountName, para el desglose en el informe.
function groupExternalsByCreator(externals) {
  const by = {};
  for (const p of externals || []) {
    const key = p.accountName || "externo";
    const g = (by[key] = by[key] || { creator: key, count: 0, likes: 0, comments: 0, views: 0, shares: 0, saved: 0, followers: null, ers: [] });
    g.count += 1;
    g.likes += p.metrics?.likes || 0;
    g.comments += p.metrics?.comments || 0;
    g.views += p.metrics?.views || 0;
    g.shares += p.metrics?.shares || 0; // TikTok expone compartidos y guardados publicos
    g.saved += p.metrics?.saved || 0;
    if (p.followersCount) g.followers = p.followersCount;
    if (typeof p.metrics?.erEstimated === "number") g.ers.push(p.metrics.erEstimated);
  }
  return Object.values(by)
    .map(({ ers, ...g }) => ({
      ...g,
      erEstimated: ers.length ? Number((ers.reduce((a, b) => a + b, 0) / ers.length).toFixed(2)) : null,
    }))
    .sort((a, b) => (b.likes + b.comments) - (a.likes + a.comments));
}

// ============================================================
// CRUD WIZARD (guarda progreso multi-paso)
// ============================================================

export function getOrCreateWizard(igUserId) {
  let wizards = loadJson(igUserId, WIZARD_FILE, []);
  // Retorna el wizard en progreso; si hay varios, el más reciente
  return wizards.length > 0 ? wizards[0] : null;
}

export function saveWizardStep(igUserId, step, data) {
  let wizards = loadJson(igUserId, WIZARD_FILE, []);

  let wizard = wizards[0];
  if (!wizard) {
    wizard = {
      id: randomUUID(),
      startedAt: new Date().toISOString(),
      steps: {},
    };
    wizards = [wizard];
  }

  wizard.steps[step] = data;
  wizard.lastUpdatedAt = new Date().toISOString();

  saveJson(igUserId, WIZARD_FILE, wizards);
  return wizard;
}

export function finishWizard(igUserId) {
  saveJson(igUserId, WIZARD_FILE, []);
}

// ============================================================
// CRUD REPORTS
// ============================================================

export function getReports(igUserId) {
  return loadJson(igUserId, FILE, []);
}

export function getReport(igUserId, id) {
  return getReports(igUserId).find((r) => r.id === id) || null;
}

/**
 * Crea un reporte con todos los datos + trazabilidad completa.
 *
 * payload esperado:
 * {
 *   type: "completo" | "onepager",
 *   name: "Nombre del informe",
 *   clientName: "Cliente",
 *   dateRange: { from: ISO, to: ISO },
 *   sources: {
 *     own: [ posts propios con metricas ],
 *     external: [ posts externos con URL ],
 *     campaigns: [ campañas digitales ]
 *   },
 *   accountSnapshot: { username, followersCount },
 *   accountAvg: { meanReach, avgER }
 * }
 */
export function createReport(igUserId, payload) {
  const reports = getReports(igUserId);
  const branding = getBranding(igUserId);
  const shareToken = newShareToken();

  // Sanitizar fuentes
  const sanitizedOwn = (payload.sources?.own || [])
    .slice(0, 60)
    .map(sanitizePostSnapshot);

  const sanitizedExternal = (payload.sources?.external || [])
    .slice(0, 20)
    .map(sanitizeExternalPost);

  const sanitizedCampaigns = (payload.sources?.campaigns || []).slice(0, 10);

  // Calcular agregados (+ desglose de externos por creador)
  const aggregates = computeAggregates({
    posts: sanitizedOwn,
    externalPosts: sanitizedExternal,
    accountAvg: payload.accountAvg || {},
  });
  aggregates.externalByCreator = groupExternalsByCreator(sanitizedExternal);

  // Generar narrativa (firma: objeto con posts/externalPosts/aggregates)
  const narrative = {
    summary: buildSummary({ posts: sanitizedOwn, externalPosts: sanitizedExternal, aggregates }),
    conclusions: buildConclusions({ posts: sanitizedOwn, aggregates }),
  };

  const report = {
    id: randomUUID(),
    type: ["completo", "onepager"].includes(payload.type) ? payload.type : "completo",
    name: String(payload.name || "Informe sin nombre").slice(0, 160),
    clientName: String(payload.clientName || "").slice(0, 160),

    // Período
    dateRange: payload.dateRange || null,

    // Fuentes
    sources: {
      own: sanitizedOwn,
      external: sanitizedExternal,
      campaigns: sanitizedCampaigns,
    },

    // Snapshot de la cuenta
    accountSnapshot: {
      username: payload.accountSnapshot?.username || null,
      followersCount: Number(payload.accountSnapshot?.followersCount) || 0,
    },

    // Branding: color y logo son personalizables POR INFORME (marca del
    // cliente de ese reporte puntual); si no se elige nada, cae al perfil
    // de marca global de la cuenta (branding.js) como venía haciendo antes.
    branding: {
      color: /^#[0-9a-fA-F]{6}$/.test(payload.primaryColor || "") ? payload.primaryColor : branding.color,
      agencyName: branding.agencyName,
      logoDataUrl: branding.logoDataUrl,
    },
    clientLogoDataUrl:
      typeof payload.clientLogoDataUrl === "string" && payload.clientLogoDataUrl.startsWith("data:image/")
        ? payload.clientLogoDataUrl.slice(0, 3_600_000) // ~2.6MB base64 (imagen fuente de hasta 2MB)
        : null,
    // Fondo decorativo generado con IA (gpt-image-1): solo atmósfera/textura,
    // nunca dibuja datos — los números siempre se superponen como texto real.
    coverBackgroundUrl:
      typeof payload.coverBackgroundUrl === "string" && payload.coverBackgroundUrl.startsWith("data:image/")
        ? payload.coverBackgroundUrl.slice(0, 3_600_000)
        : null,
    fontFamily: ["inter", "georgia", "arial"].includes(payload.fontFamily) ? payload.fontFamily : "inter",
    theme: payload.theme === "dark" ? "dark" : "light",
    // Que secciones mostrar. includeAI/includeComparative ya controlan
    // secciones reales del documento; audience/benchmark todavia no tienen
    // fuente de datos propia, se guardan para cuando se construyan.
    options: {
      includeAI: payload.options?.includeAI !== false,
      includeAudience: payload.options?.includeAudience !== false,
      includeComparative: payload.options?.includeComparative !== false,
      includeBenchmark: payload.options?.includeBenchmark !== false,
    },
    hideWatermark: !!branding.hideWatermark,
    narrative,
    aggregates,

    // Link compartible
    shareToken,

    // ⭐ Trazabilidad
    dataSource: {
      fetchDate: new Date().toISOString(),
      fetchMethod: "instagram_graph_api_v21.0",
      totalPostsAnalyzed: sanitizedOwn.length,
      postsIncluded: sanitizedOwn.length,
      externalPostsIncluded: sanitizedExternal.length,
      campaignsIncluded: sanitizedCampaigns.length,
      confidence: 1.0,
    },

    // Historial de cambios
    history: [
      {
        action: "created",
        timestamp: new Date().toISOString(),
        details: `Informe ${payload.type} creado con ${sanitizedOwn.length} posts propios, ${sanitizedExternal.length} externos`,
      },
    ],

    lastRefreshed: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  reports.unshift(report);
  saveJson(igUserId, FILE, reports);
  registerShare(shareToken, { type: "report", igUserId, id: report.id });

  return report;
}

export function updateReport(igUserId, id, patch) {
  const reports = getReports(igUserId);
  const i = reports.findIndex((r) => r.id === id);
  if (i === -1) return null;

  const report = reports[i];

  if (typeof patch.name === "string") report.name = patch.name.slice(0, 160);
  if (typeof patch.clientName === "string") report.clientName = patch.clientName.slice(0, 160);
  if (typeof patch.coverBackgroundUrl === "string" && patch.coverBackgroundUrl.startsWith("data:image/")) {
    report.coverBackgroundUrl = patch.coverBackgroundUrl.slice(0, 3_600_000);
  } else if (patch.coverBackgroundUrl === null) {
    report.coverBackgroundUrl = null;
  }

  // Registrar cambio en historial
  report.history.push({
    action: "updated",
    timestamp: new Date().toISOString(),
    details: Object.keys(patch).join(", "),
  });

  report.lastRefreshed = new Date().toISOString();
  saveJson(igUserId, FILE, reports);

  return report;
}

/**
 * Reemplaza las fuentes (propias/externas/campañas) de un informe YA
 * CREADO — para cuando hace falta agregar o quitar contenido de último
 * momento sin tener que armar un informe nuevo desde cero. Nombre, cliente,
 * tipo y personalización de marca NO se tocan; solo el contenido y todo lo
 * que se calcula a partir de él (agregados, narrativa, período).
 */
export function updateReportSources(igUserId, id, payload) {
  const reports = getReports(igUserId);
  const i = reports.findIndex((r) => r.id === id);
  if (i === -1) return null;

  const report = reports[i];

  const sanitizedOwn = (payload.sources?.own || []).slice(0, 60).map(sanitizePostSnapshot);
  const sanitizedExternal = (payload.sources?.external || []).slice(0, 20).map(sanitizeExternalPost);
  const sanitizedCampaigns = (payload.sources?.campaigns || []).slice(0, 10);

  report.sources = { own: sanitizedOwn, external: sanitizedExternal, campaigns: sanitizedCampaigns };

  if (payload.accountSnapshot?.username) {
    report.accountSnapshot = {
      username: payload.accountSnapshot.username,
      followersCount: Number(payload.accountSnapshot.followersCount) || report.accountSnapshot?.followersCount || 0,
    };
  }

  // El período se recalcula solo, a partir del rango real de los posts
  // propios que quedaron — mismo criterio que al crear el informe.
  const dates = sanitizedOwn.map((p) => p.timestamp).filter(Boolean).map((d) => new Date(d));
  report.dateRange = dates.length
    ? { from: new Date(Math.min(...dates)).toISOString(), to: new Date(Math.max(...dates)).toISOString() }
    : null;

  const aggregates = computeAggregates({
    posts: sanitizedOwn,
    externalPosts: sanitizedExternal,
    accountAvg: payload.accountAvg || {},
  });
  aggregates.externalByCreator = groupExternalsByCreator(sanitizedExternal);
  report.aggregates = aggregates;

  report.narrative = {
    summary: buildSummary({ posts: sanitizedOwn, externalPosts: sanitizedExternal, aggregates }),
    conclusions: buildConclusions({ posts: sanitizedOwn, aggregates }),
  };

  report.dataSource = {
    ...report.dataSource,
    fetchDate: new Date().toISOString(),
    totalPostsAnalyzed: sanitizedOwn.length,
    postsIncluded: sanitizedOwn.length,
    externalPostsIncluded: sanitizedExternal.length,
    campaignsIncluded: sanitizedCampaigns.length,
  };

  report.history.push({
    action: "content_updated",
    timestamp: new Date().toISOString(),
    details: `Contenido editado: ${sanitizedOwn.length} propios, ${sanitizedExternal.length} externos, ${sanitizedCampaigns.length} campañas`,
  });

  report.lastRefreshed = new Date().toISOString();
  saveJson(igUserId, FILE, reports);

  return report;
}

export function deleteReport(igUserId, id) {
  const reports = getReports(igUserId);
  const found = reports.find((r) => r.id === id);
  if (found?.shareToken) removeShare(found.shareToken);

  const next = reports.filter((r) => r.id !== id);
  saveJson(igUserId, FILE, next);

  return next;
}

// Refresca métricas: posts propios con los datos que manda el frontend,
// y posts externos re-consultando el proveedor activo (solo funciona en
// automático con un proveedor de scraping como Apify; con el proveedor
// manual las métricas tipeadas se conservan).
export async function refreshReportMetrics(igUserId, id, newMetrics) {
  const reports = getReports(igUserId);
  const i = reports.findIndex((r) => r.id === id);
  if (i === -1) return null;

  const report = reports[i];
  const changedPosts = [];
  let externalsRefreshed = 0;

  // Actualizar metrics de posts propios
  for (const metric of newMetrics) {
    const post = report.sources.own.find((p) => p.id === metric.id);
    if (post) {
      const { id: _id, ...m } = metric;
      post.metrics = { ...post.metrics, ...m };
      if (post.links?.permalink) post.links.permalink.lastFetched = new Date().toISOString();
      if (post.source) post.source.lastUpdatedAt = new Date().toISOString();
      changedPosts.push(metric.id);
    }
  }

  // Re-consultar publicaciones externas con el proveedor activo — EN
  // PARALELO: cada consulta a Apify tarda 10-20s, en serie un informe con
  // varios enlaces hacía esperar 40s+ al botón "Actualizar datos".
  if (getActiveProvider() !== "manual") {
    await Promise.all(
      (report.sources.external || []).map(async (ext) => {
        try {
          const fresh = await fetchExternalPost({ url: ext.url });
          ext.metrics = fresh.metrics;
          // El refresh tambien completa/corrige los datos del creador
          if (fresh.accountName) ext.accountName = fresh.accountName;
          if (fresh.ownerFullName) ext.ownerFullName = fresh.ownerFullName;
          if (fresh.timestamp) ext.timestamp = fresh.timestamp;
          if (fresh.thumbnailUrl) ext.thumbnailUrl = fresh.thumbnailUrl;
          if (fresh.followersCount) ext.followersCount = fresh.followersCount;
          if (fresh.type) ext.type = fresh.type;
          if (fresh.network) ext.network = fresh.network;
          if (ext.links?.sourceUrl) {
            ext.links.sourceUrl.lastChecked = new Date().toISOString();
            ext.links.sourceUrl.status = "activo";
          }
          externalsRefreshed++;
        } catch {
          // El enlace no se pudo re-verificar: conserva las métricas previas
          if (ext.links?.sourceUrl) ext.links.sourceUrl.status = "no_verificable";
        }
      })
    );
  }

  // Re-calcular agregados (+ desglose de externos por creador)
  report.aggregates = computeAggregates({
    posts: report.sources.own,
    externalPosts: report.sources.external,
  });
  report.aggregates.externalByCreator = groupExternalsByCreator(report.sources.external);

  // Re-generar narrativa (firma: objeto con posts/externalPosts/aggregates)
  report.narrative = {
    summary: buildSummary({ posts: report.sources.own, externalPosts: report.sources.external, aggregates: report.aggregates }),
    conclusions: buildConclusions({ posts: report.sources.own, aggregates: report.aggregates }),
  };

  report.history.push({
    action: "refreshed",
    timestamp: new Date().toISOString(),
    details:
      `Métricas refrescadas de ${changedPosts.length} posts propios` +
      (externalsRefreshed > 0
        ? ` y ${externalsRefreshed} publicaciones externas re-verificadas (proveedor: ${getActiveProvider()})`
        : (report.sources.external?.length ? " (externos sin re-verificar: proveedor manual)" : "")),
    changedFields: ["metrics", "aggregates", "narrative"],
  });

  report.lastRefreshed = new Date().toISOString();
  saveJson(igUserId, FILE, reports);

  return report;
}

// Genera la contraparte de un informe (completo ↔ onepager) con los mismos
// datos congelados: nuevo id, nuevo shareToken, mismo snapshot y narrativa.
export function duplicateReportAs(igUserId, id, type) {
  const reports = getReports(igUserId);
  const src = reports.find((r) => r.id === id);
  if (!src) return null;

  const newType = ["completo", "onepager"].includes(type)
    ? type
    : src.type === "completo" ? "onepager" : "completo";

  const clone = JSON.parse(JSON.stringify(src));
  clone.id = randomUUID();
  clone.type = newType;
  clone.shareToken = newShareToken();
  clone.createdAt = new Date().toISOString();
  clone.history = [
    ...(src.history || []),
    {
      action: "duplicated",
      timestamp: new Date().toISOString(),
      details: `Generado como ${newType} a partir del informe original`,
    },
  ];

  reports.unshift(clone);
  saveJson(igUserId, FILE, reports);
  registerShare(clone.shareToken, { type: "report", igUserId, id: clone.id });

  return clone;
}
