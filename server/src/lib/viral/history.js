// ============================================================
//  VIRAL RADAR — Historial de búsquedas guardadas.
//
//  El problema que resuelve: los resultados vivían sólo en el estado de
//  React. Refrescar el navegador los borraba y había que volver a apretar
//  "Buscar" — que en el mejor caso pegaba en la caché (gratis) y en el
//  peor, con un filtro apenas distinto, volvía a pagarle al proveedor.
//
//  Acá NO se duplican los resultados: la búsqueda completa ya vive en la
//  caché de disco (TTL de un año, ver index.js). Esto es sólo el índice —
//  qué se buscó, cuándo, y con qué parámetros exactos para poder volver a
//  pedirla y que pegue en la misma clave de caché.
//
//  Por eso reabrir una búsqueda guardada es gratis y hay que decirlo: si
//  la entrada de caché se perdió, se avisa en vez de gastar sin preguntar.
// ============================================================

import crypto from "crypto";
import { loadJson, saveJson } from "../jsonStore.js";

const FILE = "viral-searches.json";
const MAX = 60; // tope de higiene: 60 búsquedas es historial de sobra

const read = (igUserId) => loadJson(igUserId, FILE, []);
const write = (igUserId, list) => saveJson(igUserId, FILE, list);

/** Firma de una búsqueda: dos corridas con los mismos filtros son la misma. */
function firma(params = {}) {
  const terms = [...(params.terms || [])].map((t) => t.toLowerCase()).sort();
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify([
        terms,
        params.langs || [],
        params.platforms || [],
        params.days ?? null,
        params.minViews ?? null,
        params.searchMode || "hashtag",
        params.mode || "normal",
      ])
    )
    .digest("hex")
    .slice(0, 16);
}

export function getSearches(igUserId) {
  return read(igUserId);
}

/**
 * Registra (o actualiza) una búsqueda en el historial.
 * Repetir la misma búsqueda no crea una entrada nueva: refresca la que ya
 * está y la sube al tope. Si no, el historial se llena de la misma cosa.
 */
export function recordSearch(igUserId, { params, result }) {
  const list = read(igUserId);
  const id = firma(params);
  const ahora = new Date().toISOString();
  const previa = list.find((s) => s.id === id);

  const entry = {
    id,
    params, // los parámetros exactos: es lo que permite volver a pedirla
    terms: params.terms || [],
    mode: params.mode || "normal",
    createdAt: previa?.createdAt || ahora,
    updatedAt: ahora,
    veces: (previa?.veces || 0) + 1,
    // Resumen para poder listar sin abrir nada.
    resumen: {
      finales: result?.funnel?.finales ?? 0,
      traidos: result?.funnel?.traidos ?? 0,
      bajoUmbral: result?.funnel?.bajoUmbral ?? 0,
      costUsd: result?.cost?.realUsd ?? 0,
      // La portada del mejor video: hace que el historial se reconozca de
      // un vistazo, en vez de ser una lista de texto igual a sí misma.
      thumbnailUrl: result?.items?.[0]?.thumbnailUrl || null,
    },
  };

  const next = [entry, ...list.filter((s) => s.id !== id)].slice(0, MAX);
  write(igUserId, next);
  return entry;
}

export function getSearch(igUserId, id) {
  return read(igUserId).find((s) => s.id === id) || null;
}

export function deleteSearch(igUserId, id) {
  const next = read(igUserId).filter((s) => s.id !== id);
  write(igUserId, next);
  return next;
}

export function clearSearches(igUserId) {
  write(igUserId, []);
  return [];
}
