// ============================================================
//  VIRAL RADAR — Registro de videos ya vistos.
//
//  Buscar dos veces el mismo hashtag devuelve mucho de lo mismo: el feed
//  de TikTok cambia poco entre consultas. Sin memoria, el usuario vuelve a
//  revisar de a uno los mismos veinte videos que ya descartó.
//
//  Esto NO ahorra plata (al proveedor ya se le pago por traerlos): ahorra
//  ATENCION, que es lo que escasea. Cada video se marca como visto la
//  primera vez que aparece en un resultado, y desde ahi la UI puede
//  ocultarlo o mostrarlo apagado.
//
//  Se guarda solo lo minimo para reconocerlo despues (id, cuando, con que
//  termino, vistas): el archivo tiene que seguir siendo chico despues de
//  cientos de busquedas.
// ============================================================

import { loadJson, saveJson } from "../jsonStore.js";

const FILE = "viral-seen.json";

// Tope de memoria. Al pasarse se tiran los mas viejos: si un video no
// volvio a aparecer en 2.000 apariciones, que se muestre como nuevo otra
// vez es un mal menor.
const MAX = Number(process.env.VIRAL_SEEN_MAX || 2000);

const read = (igUserId) => loadJson(igUserId, FILE, {});

/** @returns {{ [videoId]: { at, term, views, veces } }} */
export function getSeen(igUserId) {
  return read(igUserId);
}

/**
 * Marca los items con `yaVisto` SIN registrarlos todavia.
 * Se aplica al responder (incluso desde cache) y no al guardar, para que
 * el flag refleje el estado de AHORA y no el del momento de la busqueda.
 */
export function markSeen(igUserId, items) {
  const seen = read(igUserId);
  let nuevos = 0;
  const marcados = items.map((it) => {
    const hit = seen[it.id];
    if (!hit) nuevos++;
    return {
      ...it,
      yaVisto: !!hit,
      vistoAt: hit?.at || null,
      vecesVisto: hit?.veces || 0,
    };
  });
  return { items: marcados, nuevos, yaVistos: items.length - nuevos };
}

/** Registra los items como vistos (despues de marcarlos). */
export function recordSeen(igUserId, items) {
  const seen = read(igUserId);
  const now = new Date().toISOString();

  for (const it of items) {
    const prev = seen[it.id];
    seen[it.id] = {
      at: prev?.at || now, // la PRIMERA vez que se vio, no la ultima
      ultimaAt: now,
      term: it.sourceTerm || prev?.term || null,
      views: it.views || prev?.views || 0,
      veces: (prev?.veces || 0) + 1,
    };
  }

  // Poda por antiguedad de ultima aparicion.
  const ids = Object.keys(seen);
  if (ids.length > MAX) {
    const ordenados = ids.sort((a, b) => new Date(seen[b].ultimaAt || 0) - new Date(seen[a].ultimaAt || 0));
    for (const id of ordenados.slice(MAX)) delete seen[id];
  }

  saveJson(igUserId, FILE, seen);
  return Object.keys(seen).length;
}

/** Olvida todo (boton "volver a mostrar todo" de la UI). */
export function clearSeen(igUserId) {
  saveJson(igUserId, FILE, {});
  return 0;
}

export function seenCount(igUserId) {
  return Object.keys(read(igUserId)).length;
}
