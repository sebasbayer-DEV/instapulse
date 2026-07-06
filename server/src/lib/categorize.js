// ============================================================
//  Categorizacion de contenido con OpenAI (Fase 3.7).
//  Una sola llamada al modelo agrupa TODAS las transcripciones+captions
//  en categorias/tematicas nombradas y detecta el tipo de hook de cada
//  post. El backend luego calcula el engagement (ER, lift) por categoria
//  y por hook -> la parte semantica la hace el modelo, la matematica el codigo.
//  Resultado cacheado en disco (una sola llamada por conjunto de posts).
// ============================================================

import fs from "fs";
import crypto from "crypto";
import OpenAI from "openai";
import { accountCacheFile } from "./accountStore.js";

// Modelo de OpenAI. gpt-4o da buena calidad de agrupacion; puedes cambiarlo
// por "gpt-4o-mini" (mas barato) si prefieres.
const MODEL = "gpt-4o";

const num = (x) => (typeof x === "number" && !isNaN(x) ? x : 0);
const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

function computeER(insights = {}, likeCount, commentsCount) {
  const reach = num(insights.reach);
  if (reach <= 0) return null;
  const likes = insights.likes != null ? num(insights.likes) : num(likeCount);
  const comments = insights.comments != null ? num(insights.comments) : num(commentsCount);
  const hasComp = insights.likes != null || insights.saved != null || insights.shares != null;
  const sum = hasComp ? likes + comments + num(insights.saved) + num(insights.shares) : num(insights.total_interactions);
  return (sum / reach) * 100;
}

// Selecciona y compacta los posts analizables (con alcance y algo de texto).
function prepare(posts) {
  return posts
    .filter((p) => p.insights && typeof p.insights.reach === "number" && !p.insightsError && (p.caption || p.transcript))
    .map((p) => ({
      id: p.id,
      tipo: p.mediaProductType,
      er: Number((computeER(p.insights, p.likeCount, p.commentsCount) || 0).toFixed(1)),
      caption: (p.caption || "").slice(0, 500),
      // La transcripcion es lo mas valioso: le damos mas espacio.
      transcripcion: (p.transcript || "").slice(0, 1200),
    }));
}

// Hash del contenido: si los posts no cambian, se reutiliza la cache.
function hashOf(prepared) {
  const basis = prepared.map((p) => `${p.id}:${p.caption.length}:${p.transcripcion.length}`).join("|");
  return crypto.createHash("sha256").update(basis).digest("hex").slice(0, 16);
}

export function getCachedCategorization(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "categorization.json"), "utf8"));
  } catch {
    return null;
  }
}

// Esquema de salida estructurada que exigimos al modelo (OpenAI strict mode:
// todos los campos required y additionalProperties:false en cada objeto).
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    categorias: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          id: { type: "string" },
          nombre: { type: "string" },
          descripcion: { type: "string" },
        },
        required: ["id", "nombre", "descripcion"],
      },
    },
    hooks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          id: { type: "string" },
          nombre: { type: "string" },
          descripcion: { type: "string" },
        },
        required: ["id", "nombre", "descripcion"],
      },
    },
    posts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          id: { type: "string" },
          categoriaId: { type: "string" },
          hookId: { type: "string" },
        },
        required: ["id", "categoriaId", "hookId"],
      },
    },
  },
  required: ["categorias", "hooks", "posts"],
};

/**
 * Llama a OpenAI para categorizar. Devuelve el JSON crudo del modelo
 * ({ categorias, hooks, posts }).
 */
async function callModel(prepared, apiKey) {
  const client = new OpenAI({ apiKey });

  const system =
    "Eres un estratega de contenido de Instagram. Analizas los posts de UNA cuenta " +
    "(captions + transcripcion del audio de los Reels) y los organizas en TEMATICAS y " +
    "PATRONES DE HOOK reales y utiles para el creador. Respondes solo con el JSON pedido, en espanol.";

  const prompt = [
    "Aqui estan los posts de la cuenta. Cada uno trae su tipo, engagement rate (er, %), caption y la transcripcion del audio del video.",
    "",
    "TAREAS:",
    "1) Define entre 5 y 8 CATEGORIAS/TEMATICAS que capturen de que trata el contenido (adaptadas a este nicho concreto; nombres cortos y claros, ej. 'Politica y elecciones', 'Futbol/Mundial', 'Viajes', 'Tecnologia/IA', 'Vida personal'). Da a cada una un id corto (slug).",
    "2) Define entre 4 y 6 TIPOS DE HOOK segun como ARRANCAN los videos en los primeros segundos de la transcripcion (ej. 'Pregunta directa', 'Afirmacion polemica', 'Dato sorprendente', 'Historia personal', 'Negacion/intriga (nadie/nunca...)', 'Llamado a la accion'). Da a cada uno un id corto.",
    "3) Asigna a CADA post EXACTAMENTE una categoria y un hook (por su id). Usa el id del post tal cual.",
    "",
    "No calcules metricas; solo clasifica. Se fiel al contenido real.",
    "",
    "POSTS (JSON):",
    JSON.stringify(prepared),
  ].join("\n");

  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "categorizacion", strict: true, schema: SCHEMA },
    },
  });

  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error("El modelo no devolvio contenido.");
  return JSON.parse(content);
}

// Agrega el engagement por categoria y por hook (parte deterministica).
function aggregate(prepared, model) {
  const erById = Object.fromEntries(prepared.map((p) => [p.id, p.er]));
  const baselineER = mean(prepared.map((p) => p.er));

  const catMeta = Object.fromEntries((model.categorias || []).map((c) => [c.id, c]));
  const hookMeta = Object.fromEntries((model.hooks || []).map((h) => [h.id, h]));

  const catAgg = new Map();
  const hookAgg = new Map();

  for (const p of model.posts || []) {
    const er = erById[p.id];
    if (er == null) continue;

    if (!catAgg.has(p.categoriaId)) catAgg.set(p.categoriaId, { er: [], ids: [] });
    catAgg.get(p.categoriaId).er.push(er);
    catAgg.get(p.categoriaId).ids.push(p.id);

    if (!hookAgg.has(p.hookId)) hookAgg.set(p.hookId, { er: [], ids: [] });
    hookAgg.get(p.hookId).er.push(er);
    hookAgg.get(p.hookId).ids.push(p.id);
  }

  const lift = (v) => (baselineER > 0 ? Math.round((v / baselineER - 1) * 100) : 0);

  const categorias = [...catAgg.entries()]
    .map(([id, v]) => {
      const meta = catMeta[id] || { nombre: id, descripcion: "" };
      const avgER = mean(v.er);
      return {
        id,
        nombre: meta.nombre,
        descripcion: meta.descripcion,
        count: v.er.length,
        avgER: Number(avgER.toFixed(2)),
        lift: lift(avgER),
        postIds: v.ids,
      };
    })
    .sort((a, b) => b.avgER - a.avgER);

  const hooks = [...hookAgg.entries()]
    .map(([id, v]) => {
      const meta = hookMeta[id] || { nombre: id, descripcion: "" };
      const avgER = mean(v.er);
      return {
        id,
        nombre: meta.nombre,
        descripcion: meta.descripcion,
        count: v.er.length,
        avgER: Number(avgER.toFixed(2)),
        lift: lift(avgER),
        postIds: v.ids,
      };
    })
    .sort((a, b) => b.avgER - a.avgER);

  return { baselineER: Number(baselineER.toFixed(2)), categorias, hooks, analyzedPosts: prepared.length, model: MODEL };
}

/**
 * Punto de entrada: categoriza (con cache) y devuelve el analisis agregado.
 */
export async function categorizeContent(igUserId, posts, { apiKey, force = false } = {}) {
  const prepared = prepare(posts);
  if (prepared.length < 4) {
    return { ok: false, error: "Muy pocos posts con texto para categorizar." };
  }

  const hash = hashOf(prepared);
  if (!force) {
    const cached = getCachedCategorization(igUserId);
    if (cached && cached.hash === hash) return { ...cached, cached: true };
  }

  if (!apiKey) {
    return { ok: false, error: "Falta OPENAI_API_KEY en el .env." };
  }

  const modelOut = await callModel(prepared, apiKey);
  const result = aggregate(prepared, modelOut);

  const payload = { ok: true, hash, generatedAt: new Date().toISOString(), ...result };
  fs.writeFileSync(accountCacheFile(igUserId, "categorization.json"), JSON.stringify(payload, null, 2));
  return { ...payload, cached: false };
}
