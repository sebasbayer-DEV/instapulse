// ============================================================
//  Resumen inteligente de una publicacion individual (que funciono /
//  que no funciono / recomendaciones), generado con IA a partir de
//  datos reales del post (caption, transcripcion, metricas vs. el
//  promedio de la cuenta). Cacheado por post, igual que transcribe.js.
// ============================================================

import fs from "fs";
import OpenAI from "openai";
import { withLang } from "./lang.js";
import { accountCacheFile } from "./accountStore.js";

const MODEL = "gpt-4o";

export function getCachedPostInsight(igUserId, mediaId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "post-insights", `${mediaId}.json`), "utf8"));
  } catch {
    return null;
  }
}

function saveInsight(igUserId, mediaId, data) {
  fs.writeFileSync(accountCacheFile(igUserId, "post-insights", `${mediaId}.json`), JSON.stringify(data, null, 2));
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    quefunciono: { type: "array", items: { type: "string" } },
    quenofunciono: { type: "array", items: { type: "string" } },
    recomendaciones: { type: "array", items: { type: "string" } },
  },
  required: ["quefunciono", "quenofunciono", "recomendaciones"],
};

const TIPO_LABEL = { REELS: "Reel", FEED: "Post de feed", STORY: "Historia" };

async function callModel(ctx, apiKey, lang = "es") {
  const client = new OpenAI({ apiKey });
  const system =
    "Eres un estratega de contenido de Instagram. Analizas UNA publicacion real con sus metricas reales " +
    "para explicar por que funciono o no. Respondes SOLO con el JSON pedido, en español, sin inventar numeros " +
    "que no te dieron.";

  const lines = [
    `Tipo: ${TIPO_LABEL[ctx.post.mediaProductType] || ctx.post.mediaProductType}`,
    ctx.categoria ? `Categoría: ${ctx.categoria}` : null,
    ctx.hook ? `Hook: ${ctx.hook}` : null,
    ctx.post.caption ? `Caption: "${ctx.post.caption.replace(/\s+/g, " ").slice(0, 500)}"` : null,
    ctx.post.transcript ? `Transcripción del video: "${ctx.post.transcript.replace(/\s+/g, " ").slice(0, 1200)}"` : null,
    "",
    "MÉTRICAS REALES DE ESTA PUBLICACIÓN:",
    `- Alcance: ${ctx.post.insights?.reach ?? "sin dato"}`,
    `- Engagement rate: ${ctx.post.engagementRate != null ? `${ctx.post.engagementRate}%` : "sin dato"}`,
    `- Me gusta: ${ctx.post.insights?.likes ?? ctx.post.likeCount ?? "sin dato"}`,
    `- Comentarios: ${ctx.post.insights?.comments ?? ctx.post.commentsCount ?? "sin dato"}`,
    `- Guardados: ${ctx.post.insights?.saved ?? "sin dato"}`,
    `- Compartidos: ${ctx.post.insights?.shares ?? "sin dato"}`,
    "",
    "PROMEDIO DE LA CUENTA (para comparar):",
    `- Alcance promedio: ${Math.round(ctx.accountAvgReach)}`,
    `- Engagement rate promedio: ${ctx.accountAvgER}%`,
    ctx.post.reason ? `- Diagnóstico ya calculado: ${ctx.post.reason}` : null,
  ].filter(Boolean);

  const prompt = [
    ...lines,
    "",
    "TAREAS (basate SOLO en los datos de arriba, no inventes cifras nuevas):",
    "1) 'quefunciono': 1-3 razones concretas de por qué esta publicación funcionó (o, si rindió mal, qué poco hizo bien).",
    "2) 'quenofunciono': 1-3 razones concretas de qué la limitó o podría haber jugado en contra.",
    "3) 'recomendaciones': 1-3 acciones concretas para la próxima publicación similar.",
  ].join("\n");

  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: withLang(system, lang) },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_schema", json_schema: { name: "resumen_post", strict: true, schema: SCHEMA } },
  });
  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error("El modelo no devolvió contenido.");
  return JSON.parse(content);
}

/**
 * Genera (o devuelve cacheado) el resumen inteligente de un post.
 * @param ctx { post, categoria?, hook?, accountAvgER, accountAvgReach }
 */
export async function generatePostInsight(igUserId, ctx, { apiKey, force = false, lang = "es" } = {}) {
  const mediaId = ctx.post.id;
  if (!force) {
    const cached = getCachedPostInsight(igUserId, mediaId);
    if (cached) return { ...cached, cached: true };
  }
  if (!apiKey) return { ok: false, error: "Falta OPENAI_API_KEY en el .env." };

  const out = await callModel(ctx, apiKey, lang);
  // `lang`: idioma del texto generado (la cache no se invalida por idioma).
  const payload = { ok: true, mediaId, lang, generatedAt: new Date().toISOString(), model: MODEL, ...out };
  saveInsight(igUserId, mediaId, payload);
  return { ...payload, cached: false };
}
