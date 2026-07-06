// ============================================================
//  MODULO 1 — Generador de informes para clientes/marcas.
//  Cada reporte guarda un SNAPSHOT de las publicaciones seleccionadas
//  (metricas congeladas al momento de crearlo): asi el link publico
//  compartible no depende del token de Instagram del dueño y el
//  reporte no cambia despues de entregado al cliente.
//  Report: { id, name, clientName, dateRange, posts[], externalPosts[],
//            accountSnapshot, branding, narrative, aggregates,
//            shareToken, hideWatermark, createdAt }
// ============================================================

import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";
import { getBranding } from "./branding.js";
import { newShareToken, registerShare, removeShare } from "./shareIndex.js";
import { computeAggregates, buildSummary, buildConclusions } from "../reports/narrative.js";

const FILE = "reports.json";

export function getReports(igUserId) {
  return loadJson(igUserId, FILE, []);
}

export function getReport(igUserId, id) {
  return getReports(igUserId).find((r) => r.id === id) || null;
}

function sanitizePostSnapshot(p) {
  return {
    id: String(p.id || ""),
    format: String(p.format || "Publicación"),
    timestamp: p.timestamp || null,
    caption: typeof p.caption === "string" ? p.caption.slice(0, 200) : null,
    permalink: typeof p.permalink === "string" ? p.permalink.slice(0, 500) : null,
    thumbnailUrl: typeof p.thumbnailUrl === "string" ? p.thumbnailUrl.slice(0, 1500) : null,
    metrics: {
      reach: Number(p.metrics?.reach) || 0,
      views: Number(p.metrics?.views) || 0,
      likes: Number(p.metrics?.likes) || 0,
      comments: Number(p.metrics?.comments) || 0,
      saved: Number(p.metrics?.saved) || 0,
      shares: Number(p.metrics?.shares) || 0,
      engagementRate: typeof p.metrics?.engagementRate === "number" ? p.metrics.engagementRate : null,
    },
  };
}

export function sanitizeExternalPost(p) {
  return {
    id: p.id || randomUUID(),
    url: String(p.url || "").slice(0, 500),
    type: ["reel", "post", "carrusel", "historia"].includes(p.type) ? p.type : "post",
    accountName: typeof p.accountName === "string" ? p.accountName.slice(0, 80) : null,
    metrics: {
      likes: Number(p.metrics?.likes) || 0,
      comments: Number(p.metrics?.comments) || 0,
      views: Number(p.metrics?.views) || 0,
    },
    addedManually: p.addedManually !== false, // hoy siempre true (proveedor manual)
    fetchedAt: p.fetchedAt || new Date().toISOString(),
  };
}

// La narrativa y los agregados se calculan al guardar (no al leer):
// forman parte del snapshot entregable.
function enrich(report, accountAvg) {
  const aggregates = computeAggregates({ posts: report.posts, externalPosts: report.externalPosts, accountAvg });
  return {
    ...report,
    aggregates,
    narrative: {
      summary: buildSummary({ posts: report.posts, externalPosts: report.externalPosts, aggregates }),
      conclusions: buildConclusions({ posts: report.posts, aggregates }),
    },
  };
}

/**
 * Crea un reporte. `payload.posts` son snapshots armados por el frontend
 * a partir de los datos ya cargados de la Graph API; `accountAvg` es
 * { meanReach, avgER } del historico de la cuenta para las comparaciones.
 */
export function createReport(igUserId, payload, accountAvg = {}) {
  const reports = getReports(igUserId);
  const shareToken = newShareToken();
  const branding = getBranding(igUserId);

  let report = {
    id: randomUUID(),
    name: String(payload.name || "Reporte sin nombre").slice(0, 120),
    clientName: String(payload.clientName || "").slice(0, 120),
    dateRange: payload.dateRange || null, // { from, to } informativo
    posts: (Array.isArray(payload.posts) ? payload.posts : []).slice(0, 60).map(sanitizePostSnapshot),
    externalPosts: (Array.isArray(payload.externalPosts) ? payload.externalPosts : []).slice(0, 20).map(sanitizeExternalPost),
    accountSnapshot: {
      username: String(payload.accountSnapshot?.username || ""),
      followersCount: Number(payload.accountSnapshot?.followersCount) || null,
    },
    branding: { color: branding.color, agencyName: branding.agencyName, logoDataUrl: branding.logoDataUrl },
    hideWatermark: !!branding.hideWatermark,
    shareToken,
    createdAt: new Date().toISOString(),
  };
  report = enrich(report, accountAvg);

  reports.unshift(report);
  saveJson(igUserId, FILE, reports);
  registerShare(shareToken, { type: "report", igUserId, id: report.id });
  return report;
}

/** Actualiza nombre/cliente/posts/externos y recalcula narrativa. */
export function updateReport(igUserId, id, patch, accountAvg = {}) {
  const reports = getReports(igUserId);
  const i = reports.findIndex((r) => r.id === id);
  if (i === -1) return null;
  const r = reports[i];
  if (typeof patch.name === "string") r.name = patch.name.slice(0, 120);
  if (typeof patch.clientName === "string") r.clientName = patch.clientName.slice(0, 120);
  if (Array.isArray(patch.posts)) r.posts = patch.posts.slice(0, 60).map(sanitizePostSnapshot);
  if (Array.isArray(patch.externalPosts)) r.externalPosts = patch.externalPosts.slice(0, 20).map(sanitizeExternalPost);
  reports[i] = enrich(r, accountAvg);
  saveJson(igUserId, FILE, reports);
  return reports[i];
}

export function deleteReport(igUserId, id) {
  const reports = getReports(igUserId);
  const found = reports.find((r) => r.id === id);
  if (found?.shareToken) removeShare(found.shareToken);
  const next = reports.filter((r) => r.id !== id);
  saveJson(igUserId, FILE, next);
  return next;
}
