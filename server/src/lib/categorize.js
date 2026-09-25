// ============================================================
//  Analisis profundo de la cuenta con OpenAI (Fase 3.7, v2).
//  Una sola llamada al modelo lee TODAS las transcripciones+captions con
//  sus metricas y devuelve:
//   - categorias/tematicas y tipo de hook de cada post (clasificacion),
//   - un diagnostico estrategico: fortalezas, debilidades, patrones
//     ganadores con evidencia, oportunidades y un plan priorizado.
//  El backend calcula el engagement (ER, lift, alcance) por categoria y por
//  hook -> la parte semantica la hace el modelo, la matematica el codigo.
//  Resultado cacheado en disco (una sola llamada por conjunto de posts).
// ============================================================

import fs from "fs";
import crypto from "crypto";
import OpenAI from "openai";
import { accountCacheFile } from "./accountStore.js";
import { withLang } from "./lang.js";

// Modelo de razonamiento: el diagnostico necesita cruzar 50 posts con sus
// metricas, algo que gpt-4o hacia de forma superficial. Se puede cambiar
// con AI_ANALYSIS_MODEL (ej. "gpt-5-mini" si se quiere abaratar).
const MODEL = process.env.AI_ANALYSIS_MODEL || "gpt-5";
const REASONING_EFFORT = process.env.AI_ANALYSIS_EFFORT || "medium";

// Sube cuando cambie el prompt o el esquema: invalida las caches viejas.
// (Campos nuevos y opcionales para la UI, como comoHacerlo/ejemplo, no la
// suben: el análisis viejo sigue sirviendo y la UI los omite si faltan.)
const SCHEMA_VERSION = 2;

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
      tipo: p.mediaProductType === "REELS" ? "Reel" : p.mediaType === "CAROUSEL_ALBUM" ? "Carrusel" : p.mediaType === "VIDEO" ? "Video" : "Foto",
      fecha: p.timestamp ? p.timestamp.slice(0, 10) : null,
      er: Number((computeER(p.insights, p.likeCount, p.commentsCount) || 0).toFixed(2)),
      alcance: num(p.insights.reach),
      vistas: num(p.insights.views),
      likes: p.insights.likes != null ? num(p.insights.likes) : num(p.likeCount),
      comentarios: p.insights.comments != null ? num(p.insights.comments) : num(p.commentsCount),
      guardados: num(p.insights.saved),
      compartidos: num(p.insights.shares),
      caption: (p.caption || "").slice(0, 800),
      // La transcripcion es lo mas valioso: le damos mas espacio.
      transcripcion: (p.transcript || "").slice(0, 3000),
    }));
}

// Hash del contenido: si los posts no cambian, se reutiliza la cache.
function hashOf(prepared) {
  const basis = `v${SCHEMA_VERSION}|` + prepared.map((p) => `${p.id}:${p.caption.length}:${p.transcripcion.length}`).join("|");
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
const str = { type: "string" };
const obj = (properties) => ({ type: "object", additionalProperties: false, properties, required: Object.keys(properties) });
const arr = (items) => ({ type: "array", items });

const HALLAZGO = obj({ titulo: str, detalle: str, postIds: arr(str) });

const DIAGNOSTICO = obj({
  veredicto: str,
  subtitulo: str,
  resumen: str,
  enPalabrasSimples: arr(obj({ titulo: str, texto: str })),
  tonoYVoz: str,
  audiencia: str,
  fortalezas: arr(HALLAZGO),
  debilidades: arr(HALLAZGO),
  patronesGanadores: arr(HALLAZGO),
  oportunidades: arr(obj({ titulo: str, detalle: str })),
  recomendaciones: arr(
    obj({
      prioridad: { type: "string", enum: ["alta", "media", "baja"] },
      accion: str,
      temaId: str,
      porQue: str,
      comoHacerlo: arr(str),
      ejemplo: str,
      impactoEsperado: str,
    })
  ),
  proximoMes: obj({ enfoque: str, metas: arr(str) }),
});

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    categorias: arr(obj({ id: str, nombre: str, descripcion: str, porQueFunciona: str, recomendacion: str })),
    hooks: arr(obj({ id: str, nombre: str, descripcion: str, ejemplo: str, recomendacion: str })),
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
    diagnostico: DIAGNOSTICO,
  },
  required: ["categorias", "hooks", "posts", "diagnostico"],
};

/**
 * Llama a OpenAI: clasifica y diagnostica. Devuelve el JSON crudo del modelo
 * ({ categorias, hooks, posts, diagnostico }).
 */
async function callModel(prepared, apiKey, context = {}, lang = "es", signal) {
  const client = new OpenAI({ apiKey });

  const instructions = [
    "Eres un estratega senior de contenido de Instagram que audita UNA cuenta para su creador.",
    "Lees cada post (caption + transcripcion del audio de los Reels) junto con sus metricas reales",
    "y entregas un analisis PROFUNDO, especifico y accionable. Nada de consejos genericos del tipo",
    "'publica con constancia' o 'usa hashtags': cada afirmacion debe salir de ESTOS datos y citar",
    "los posts que la respaldan (por id). Compara siempre contra el promedio de la cuenta.",
    "Escribes en espanol neutro, directo, como un consultor que le habla al creador de tu a tu.",
    "PROHIBIDO usar siglas o jerga: nunca escribas ER, CTA, KPI, ROI ni similares. Di 'engagement' (o 'interaccion'),",
    "'llamado a la accion', 'alcance', 'guardados', 'compartidos'. Frases cortas; una idea por frase.",
    "Respondes solo con el JSON pedido.",
  ].join(" ");
  const instructionsFinal = withLang(instructions, lang);

  const input = [
    "CONTEXTO DE LA CUENTA (calculado por el sistema, confiable):",
    JSON.stringify(context),
    "",
    "Cada post trae: tipo, fecha, er (engagement rate %), alcance, vistas, likes, comentarios, guardados, compartidos, caption y transcripcion.",
    "Los guardados y compartidos pesan mas que los likes: indican valor y distribucion.",
    "El contexto tambien trae la salud de la cuenta por area (saludPorArea: distribucion, audiencia, contenido, constancia; 100 = sano) con su causa,",
    "alertas de caida brusca, temasGastados (temas que rinden cada vez menos y aun se publican mucho), retencionPorHook (que parte del Reel se ve segun el tipo de arranque)",
    "y reelsQueSeRepiten (Reels recientes casi iguales a otro: id y like = el parecido). Usalos: el area mas baja debe verse en debilidades y en las recomendaciones de mayor prioridad;",
    "si hay temas gastados, di cual rotar y por que; si un hook retiene mas, recomiendalo con su numero. No los inventes si vienen vacios.",
    "",
    "TAREAS:",
    "1) CATEGORIAS: define entre 5 y 8 tematicas reales de este nicho (nombres cortos, id slug). Para cada una: descripcion, porQueFunciona (o por que no, con numeros comparados al promedio) y una recomendacion concreta.",
    "2) HOOKS: define entre 4 y 6 tipos de hook segun como ARRANCAN los videos (primeros segundos de la transcripcion). Para cada uno: descripcion, ejemplo (una frase de arranque REAL citada de un post) y recomendacion.",
    "3) Asigna a CADA post exactamente una categoria y un hook por su id. Usa el id del post tal cual.",
    "4) DIAGNOSTICO:",
    "   - veredicto: una frase contundente sobre el momento de la cuenta (el hallazgo principal, con nombres de temas o hooks reales).",
    "   - subtitulo: una segunda frase que diga que hacer con ese hallazgo.",
    "   - resumen: 4-6 frases con el panorama (que funciona, que no, por que, hacia donde ir).",
    "   - enPalabrasSimples: 4-5 puntos para alguien que NUNCA ha visto una metrica (piensa en explicarselo a un familiar). Cada uno: titulo de 2-4 palabras (ej. 'Lo que te funciona', 'Por que pasa', 'Lo que te frena', 'Que cambiar ya') y texto de 1-2 frases cortas y humanas.",
    "     Reglas: nada de porcentajes ni cifras tecnicas; di las comparaciones en humano ('lo ve el doble de gente', 'casi nadie lo guarda', 'tres veces mas compartidos'). Nombra el tema o el hook por su nombre. Una sola idea por punto. Sin parentesis.",
    "   - En el resto del diagnostico (fortalezas, debilidades, patrones, recomendaciones) si puedes citar cifras, pero como maximo una por frase, y siempre acompanada de que significa ('9% de engagement: casi el doble de tu promedio').",
    "   - Cuando menciones una publicacion concreta dentro de un texto, escribe su id tal cual (la app lo muestra con su titulo y portada). No inventes titulos.",
    "   - tonoYVoz: como habla el creador y como eso afecta el rendimiento.",
    "   - audiencia: que tipo de contenido le responde la audiencia (guardados, compartidos, comentarios) y que revela eso.",
    "   - fortalezas (3-4), debilidades (3-4) y patronesGanadores (3-5): titulo corto, detalle con cifras y postIds de evidencia.",
    "   - oportunidades (3-4): temas, formatos o angulos que la cuenta no esta explotando y deberia.",
    "   - recomendaciones (5-7) ordenadas por impacto. Las va a leer el creador o su cliente, que NO sabe de marketing: lenguaje simple, sin tecnicismos ni siglas sin explicar.",
    "     Cada una con: prioridad; accion (una instruccion concreta que empieza con verbo, ej. 'Publica 2 videos de opinion por semana'); temaId (el id de la categoria a la que mas aplica, o '' si es general); porQue (con datos de la cuenta, en palabras simples);",
    "     comoHacerlo (2-4 pasos cortos y ejecutables); ejemplo (algo listo para usar: una frase de arranque, un titulo o una idea de video concreta para ESTA cuenta); impactoEsperado (que va a cambiar si lo hace).",
    "   - proximoMes: enfoque del mes y 3 metas medibles.",
    "",
    "POSTS (JSON):",
    JSON.stringify(prepared),
  ].join("\n");

  const res = await client.responses.create({
    model: MODEL,
    ...(MODEL.startsWith("gpt-5") || MODEL.startsWith("o") ? { reasoning: { effort: REASONING_EFFORT } } : {}),
    instructions: instructionsFinal,
    input,
    text: { format: { type: "json_schema", name: "analisis_profundo", strict: true, schema: SCHEMA } },
  }, { signal });

  const content = res.output_text;
  if (!content) throw new Error("El modelo no devolvio contenido.");
  return JSON.parse(content);
}

// Agrega el engagement por categoria y por hook (parte deterministica).
function aggregate(prepared, model) {
  const byId = Object.fromEntries(prepared.map((p) => [p.id, p]));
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
  const avgOf = (ids, key) => Math.round(mean(ids.map((id) => num(byId[id]?.[key]))));

  const categorias = [...catAgg.entries()]
    .map(([id, v]) => {
      const meta = catMeta[id] || { nombre: id, descripcion: "" };
      const avgER = mean(v.er);
      return {
        id,
        nombre: meta.nombre,
        descripcion: meta.descripcion,
        porQueFunciona: meta.porQueFunciona || "",
        recomendacion: meta.recomendacion || "",
        count: v.er.length,
        avgER: Number(avgER.toFixed(2)),
        lift: lift(avgER),
        avgReach: avgOf(v.ids, "alcance"),
        avgSaves: avgOf(v.ids, "guardados"),
        avgShares: avgOf(v.ids, "compartidos"),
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
        ejemplo: meta.ejemplo || "",
        recomendacion: meta.recomendacion || "",
        count: v.er.length,
        avgER: Number(avgER.toFixed(2)),
        lift: lift(avgER),
        postIds: v.ids,
      };
    })
    .sort((a, b) => b.avgER - a.avgER);

  // Solo se conservan los postIds de evidencia que existen de verdad.
  const validIds = (ids) => (ids || []).filter((id) => byId[id]);
  const cleanFindings = (list) => (list || []).map((f) => ({ ...f, postIds: validIds(f.postIds) }));
  const d = model.diagnostico || {};
  const diagnostico = {
    ...d,
    fortalezas: cleanFindings(d.fortalezas),
    debilidades: cleanFindings(d.debilidades),
    patronesGanadores: cleanFindings(d.patronesGanadores),
  };

  return {
    baselineER: Number(baselineER.toFixed(2)),
    categorias,
    hooks,
    diagnostico,
    analyzedPosts: prepared.length,
    transcribedPosts: prepared.filter((p) => p.transcripcion).length,
    model: MODEL,
  };
}

/**
 * Punto de entrada: categoriza (con cache) y devuelve el analisis agregado.
 */
export async function categorizeContent(igUserId, posts, { apiKey, force = false, context = {}, lang = "es", signal } = {}) {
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

  const modelOut = await callModel(prepared, apiKey, context, lang, signal);
  const result = aggregate(prepared, modelOut);

  // `lang`: idioma en que se genero el texto (la cache no se invalida por idioma).
  const payload = { ok: true, version: SCHEMA_VERSION, hash, lang, generatedAt: new Date().toISOString(), ...result };
  fs.writeFileSync(accountCacheFile(igUserId, "categorization.json"), JSON.stringify(payload, null, 2));
  return { ...payload, cached: false };
}
