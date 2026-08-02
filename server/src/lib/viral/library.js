// ============================================================
//  VIRAL RADAR — Biblioteca "Ideas".
//
//  Todo guion generado por el boton Adaptar se guarda aca con un estado,
//  para que el radar no sea un generador de texto desechable sino un
//  pipeline de produccion: nuevo -> en produccion -> publicado (o descartado).
//
//  Persistencia: viral-ideas.json dentro de la carpeta de la cuenta, mismo
//  patron que el resto de la suite (sin base de datos).
// ============================================================

import crypto from "crypto";
import { loadJson, saveJson } from "../jsonStore.js";

const FILE = "viral-ideas.json";

export const ESTADOS = ["nuevo", "produccion", "publicado", "descartado"];
export const ESTADO_LABEL = {
  nuevo: "Nuevo",
  produccion: "En producción",
  publicado: "Publicado",
  descartado: "Descartado",
};

const read = (igUserId) => loadJson(igUserId, FILE, []);
const write = (igUserId, list) => saveJson(igUserId, FILE, list);

export function getIdeas(igUserId, { estado } = {}) {
  const list = read(igUserId);
  const filtered = estado && estado !== "todos" ? list.filter((i) => i.estado === estado) : list;
  return [...filtered].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function getIdea(igUserId, id) {
  return read(igUserId).find((i) => i.id === id) || null;
}

/**
 * Guarda una adaptacion como idea. Si ya existe una idea para el mismo
 * video de origen, se actualiza en lugar de duplicar (adaptar dos veces el
 * mismo video reemplaza el guion, no llena la biblioteca de copias).
 */
export function saveIdea(igUserId, { source, transcript, transcriptSource, adaptation }) {
  const list = read(igUserId);
  const now = new Date().toISOString();

  const existing = list.find((i) => i.source?.id === source.id);
  const record = {
    id: existing?.id || crypto.randomUUID(),
    estado: existing?.estado || "nuevo",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    // Snapshot del video original: si el post se borra, la idea sobrevive.
    source: {
      id: source.id,
      platform: source.platform,
      url: source.url,
      thumbnailUrl: source.thumbnailUrl || null,
      caption: source.caption || "",
      authorUsername: source.authorUsername || null,
      authorFollowers: source.authorFollowers || null,
      views: source.views || 0,
      ratio: source.ratio ?? null,
      velocity: source.velocity ?? null,
      viralScore: source.viralScore ?? null,
      fitScore: source.fitScore ?? null,
      fitWhy: source.fitWhy || null,
      tema: source.tema || null,
      queryLang: source.queryLang || null,
      publishedAt: source.publishedAt || null,
    },
    transcript: transcript || "",
    transcriptSource: transcriptSource || null,
    ...adaptation, // estructura, guion, porQueFueViral, sugerenciaVisual, datosAVerificar, model
    notas: existing?.notas || "",
  };

  const next = existing ? list.map((i) => (i.id === record.id ? record : i)) : [record, ...list];
  write(igUserId, next);
  return record;
}

/** Edita estado, notas o el texto del guion (el usuario retoca antes de grabar). */
export function updateIdea(igUserId, id, patch) {
  const list = read(igUserId);
  const idx = list.findIndex((i) => i.id === id);
  if (idx === -1) {
    const err = new Error("Esa idea no existe.");
    err.status = 404;
    throw err;
  }
  if (patch.estado && !ESTADOS.includes(patch.estado)) {
    const err = new Error(`Estado invalido. Validos: ${ESTADOS.join(", ")}.`);
    err.status = 400;
    throw err;
  }

  const allowed = {};
  if (patch.estado) allowed.estado = patch.estado;
  // Vinculo con el planificador: que la idea sepa que ya esta agendada es
  // lo que permite mostrarlo en la biblioteca en vez de dejar al creador
  // adivinando cuales ya mando y cuales no.
  if (patch.planItemId != null) allowed.planItemId = String(patch.planItemId).slice(0, 60);
  if (patch.planFecha != null) allowed.planFecha = String(patch.planFecha).slice(0, 20);
  if (typeof patch.notas === "string") allowed.notas = patch.notas.slice(0, 4000);
  if (patch.guion && typeof patch.guion === "object") {
    allowed.guion = { ...list[idx].guion, ...patch.guion };
  }

  list[idx] = { ...list[idx], ...allowed, updatedAt: new Date().toISOString() };
  write(igUserId, list);
  return list[idx];
}

export function deleteIdea(igUserId, id) {
  const next = read(igUserId).filter((i) => i.id !== id);
  write(igUserId, next);
  return next;
}

/**
 * Aplana un guion (HOOK/DESARROLLO/CIERRE/CTA) al texto plano que espera el
 * planificador, que guarda el guion como un solo campo de texto.
 */
export function guionATexto(guion = {}) {
  return [
    `HOOK\n${guion.hook || ""}`,
    `\nDESARROLLO\n${guion.desarrollo || ""}`,
    `\nCIERRE\n${guion.cierre || ""}`,
    `\nCTA\n${guion.cta || ""}`,
  ].join("\n");
}

/**
 * Convierte una idea del radar en un item del planificador.
 * No escribe: devuelve el objeto listo para addPlanItem, para que la ruta
 * decida (y el planificador siga siendo el dueño de su propio formato).
 */
export function ideaAPlanItem(idea, { fecha, dia, hora, semana, formato } = {}) {
  const s = idea.source || {};
  return {
    fecha: fecha || "",
    dia: dia || "",
    hora: hora || "",
    semana: semana || 1,
    titulo: idea.guion?.titulo || "Sin título",
    formato: formato || "Reel",
    categoria: idea.tema || s.tema || "",
    hook: idea.guion?.hook || "",
    // El concepto deja la trazabilidad: de qué video salió y por qué explotó.
    concepto: [
      idea.porQueFueViral || "",
      s.url ? `Adaptado de ${s.url}` : "",
      s.views ? `(${s.views.toLocaleString("es-CO")} reproducciones${s.ratio ? `, ${s.ratio}x su audiencia` : ""})` : "",
    ]
      .filter(Boolean)
      .join(" "),
    guion: guionATexto(idea.guion),
    // El copy y los hashtags ya vienen adaptados: el planificador tiene los
    // dos campos, asi que llegan listos para publicar sin reescribir nada.
    copy: idea.guion?.copy || "",
    hashtags: idea.guion?.hashtags || "",
    notas: [idea.sugerenciaVisual ? `Visual: ${idea.sugerenciaVisual}` : "", idea.notas || ""]
      .filter(Boolean)
      .join("\n"),
    estado: "planeado",
  };
}

/** Conteo por estado, para los chips de la UI. */
export function ideaCounts(igUserId) {
  const list = read(igUserId);
  const counts = Object.fromEntries(ESTADOS.map((e) => [e, 0]));
  for (const i of list) if (counts[i.estado] != null) counts[i.estado]++;
  return { total: list.length, ...counts };
}
