// ============================================================
//  Fase 9 (parte 2): analisis de sentimiento de comentarios con IA.
//  - Clasifica el tono general (positivo/negativo/neutro).
//  - Extrae los temas que mas mencionan y las PREGUNTAS frecuentes
//    (oro para crear contenido que las responda).
//  - Detecta spam/trolls.
//  Una sola llamada a OpenAI con salida estructurada. Cacheado en disco.
// ============================================================

import fs from "fs";
import crypto from "crypto";
import OpenAI from "openai";
import { withLang } from "./lang.js";
import { accountCacheFile } from "./accountStore.js";

const MODEL = "gpt-4o";

export function getCachedSentiment(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "sentiment.json"), "utf8"));
  } catch {
    return null;
  }
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    resumen: { type: "string" },
    sentimiento: {
      type: "object",
      additionalProperties: false,
      properties: {
        positivo: { type: "number" },
        neutro: { type: "number" },
        negativo: { type: "number" },
      },
      required: ["positivo", "neutro", "negativo"],
    },
    temasPositivos: { type: "array", items: { type: "string" } },
    temasNegativos: { type: "array", items: { type: "string" } },
    preguntasFrecuentes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          pregunta: { type: "string" },
          ideaContenido: { type: "string" },
        },
        required: ["pregunta", "ideaContenido"],
      },
    },
    spam: {
      type: "object",
      additionalProperties: false,
      properties: {
        cantidad: { type: "number" },
        ejemplos: { type: "array", items: { type: "string" } },
      },
      required: ["cantidad", "ejemplos"],
    },
    recomendaciones: { type: "array", items: { type: "string" } },
  },
  required: ["resumen", "sentimiento", "temasPositivos", "temasNegativos", "preguntasFrecuentes", "spam", "recomendaciones"],
};

async function callModel(comentarios, apiKey, lang = "es") {
  const client = new OpenAI({ apiKey });
  const system =
    "Eres un analista de comunidad de Instagram. Analizas los comentarios reales de una cuenta " +
    "para entender a su audiencia. Respondes SOLO con el JSON pedido, en español, sin inventar datos.";

  const prompt = [
    "Analiza estos comentarios reales de la audiencia de una cuenta de Instagram.",
    "",
    "COMENTARIOS:",
    ...comentarios.map((c, i) => `${i + 1}. ${c}`),
    "",
    "TAREAS:",
    "1) 'sentimiento': porcentaje aproximado positivo/neutro/negativo (deben sumar ~100).",
    "2) 'temasPositivos' y 'temasNegativos': 2-5 temas/asuntos que la gente elogia o critica.",
    "3) 'preguntasFrecuentes': hasta 5 preguntas o dudas que repite la audiencia; por cada una, una 'ideaContenido' concreta para responderla en un post/Reel.",
    "4) 'spam': cuenta cuántos comentarios parecen spam/bots/trolls y da 1-3 ejemplos textuales.",
    "5) 'resumen': 1-2 frases con la lectura general del ánimo de la comunidad.",
    "6) 'recomendaciones': 2-4 acciones concretas basadas en lo que pide la audiencia.",
  ].join("\n");

  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: withLang(system, lang) },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_schema", json_schema: { name: "analisis_comentarios", strict: true, schema: SCHEMA } },
  });
  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error("El modelo no devolvió contenido.");
  return JSON.parse(content);
}

/**
 * Analiza el sentimiento de un conjunto de posts con comentarios.
 * @param commentsData salida de fetchComments()
 */
export async function analyzeSentiment(igUserId, commentsData, { apiKey, force = false, lang = "es" } = {}) {
  const posts = commentsData?.posts || [];
  // Aplana y limita para no exceder el contexto (max ~400 comentarios).
  const flat = [];
  for (const p of posts) {
    for (const c of p.comments) {
      flat.push(c.text.replace(/\s+/g, " ").slice(0, 200));
      if (flat.length >= 400) break;
    }
    if (flat.length >= 400) break;
  }

  if (flat.length < 5) {
    return { ok: false, error: "Muy pocos comentarios para analizar (se necesitan al menos 5)." };
  }

  const hash = crypto.createHash("sha256").update(flat.join("|")).digest("hex").slice(0, 16);
  if (!force) {
    const cached = getCachedSentiment(igUserId);
    if (cached && cached.hash === hash) return { ...cached, cached: true };
  }
  if (!apiKey) return { ok: false, error: "Falta OPENAI_API_KEY en el .env." };

  const out = await callModel(flat, apiKey, lang);

  const payload = {
    ok: true,
    hash,
    lang, // idioma del texto generado (la cache no se invalida por idioma)
    generatedAt: new Date().toISOString(),
    totalComentarios: commentsData.totalComentarios,
    postsAnalizados: posts.length,
    ...out,
    model: MODEL,
  };
  fs.writeFileSync(accountCacheFile(igUserId, "sentiment.json"), JSON.stringify(payload, null, 2));
  return { ...payload, cached: false };
}
