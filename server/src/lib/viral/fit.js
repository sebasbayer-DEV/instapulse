// ============================================================
//  VIRAL RADAR — Score de compatibilidad "Sebas Fit".
//
//  Este es el diferencial del modulo. Encontrar videos virales lo hace
//  cualquiera; lo que importa es cuales de esos PODES hacer vos sin
//  disfrazarte de otro. Un baile con 40M de vistas vale 0 para este radar.
//
//  Se clasifica en lotes (30 videos por llamada) contra el perfil que vive
//  en estilo_sebas.md. Solo se le manda al modelo texto: caption, autor,
//  duracion y metricas. No hace falta ver el video para saber si un
//  "reto de baile" entra o no en un canal de opinion hablada a camara.
// ============================================================

import OpenAI from "openai";
import { loadStyleGuide } from "./profile.js";
import { withLang } from "../lang.js";

const MODEL = process.env.VIRAL_FIT_MODEL || "gpt-4o-mini";
const BATCH_SIZE = 30;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    results: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          i: { type: "integer" },
          score: { type: "integer" },
          porQue: { type: "string" },
          formato: { type: "string" },
          tema: { type: "string" },
          idioma: { type: "string" },
        },
        required: ["i", "score", "porQue", "formato", "tema", "idioma"],
      },
    },
  },
  required: ["results"],
};

function systemPrompt(profile) {
  return [
    "Sos un director de contenido que evalua videos virales ajenos para UN creador puntual.",
    "Tu unica pregunta es: ¿este creador podria hacer una version de este video SIN traicionar su formato?",
    "",
    "PERFIL DEL CREADOR:",
    profile,
    "",
    "COMO PUNTUAR (0-100):",
    "  0-20  : imposible. Depende de baile, lip-sync, prank, reaccion pura, gag visual,",
    "          una habilidad fisica, o de la cara/fama de quien lo hizo. No hay nada que adaptar.",
    "  21-45 : el tema no es suyo y la estructura tampoco aporta. Se podria forzar, no deberia.",
    "  46-70 : la ESTRUCTURA sirve (el tipo de hook, el giro, el arco) aunque el tema sea ajeno.",
    "          Adaptable cambiando el contenido pero manteniendo la forma.",
    "  71-90 : tema cercano a sus verticales y formato hablado o narrativo. Adaptacion directa.",
    "  91-100: parece hecho para el: su tema, su tono, su formato. Lo unico que falta es grabarlo.",
    "",
    "Sos DURO. Un score alto tiene que significar algo. Si dudas, bajas.",
    "El idioma o el pais del video original NO penaliza: se va a re-grabar en español.",
    "",
    "'porQue' es UNA linea, maximo 18 palabras, concreta y en español. Nada de relleno.",
    "'formato' es una etiqueta corta de lo que ES el video (ej: 'hablado a camara', 'baile',",
    "'story time', 'tutorial', 'sketch', 'reaccion', 'texto en pantalla').",
    "'tema' es el tema en 2-4 palabras, en español, para poder agrupar tendencias despues.",
    "'idioma' es el idioma REAL del video segun su texto, en codigo ISO de 2 letras",
    "(es, en, pt, ar, id, th, vi, hi, tl, it, fr, tr, ru, ja, ko, zh...). Un hashtag como #ai",
    "es global: el idioma de la busqueda NO dice en que idioma esta el video. Si el texto no",
    "alcanza para saberlo, devolve 'xx'.",
    "Respondes solo con el JSON pedido.",
  ].join("\n");
}

function describeItem(item, i) {
  const parts = [
    `[${i}] plataforma: ${item.platform}`,
    `autor: @${item.authorUsername || "?"}${item.authorFollowers ? ` (${Math.round(item.authorFollowers / 1000)}k seg.)` : ""}`,
    `vistas: ${item.views.toLocaleString("es")}`,
    item.durationSec ? `duracion: ${Math.round(item.durationSec)}s` : null,
    item.audioName ? `audio: ${item.audioName.slice(0, 60)}` : null,
    `idioma buscado: ${item.queryLang}`,
    `texto: ${(item.caption || "(sin texto)").replace(/\s+/g, " ").slice(0, 320)}`,
  ].filter(Boolean);
  return parts.join(" | ");
}

async function classifyBatch(client, batch, offset, profile, lang = "es") {
  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content:
          lang === "en"
            ? withLang(systemPrompt(profile), lang) + " This overrides the 'en español' notes above for 'porQue', 'formato' and 'tema'; 'idioma' stays an ISO code."
            : systemPrompt(profile),
      },
      {
        role: "user",
        content: [
          `Evalua estos ${batch.length} videos. Devolve un objeto por cada uno, con 'i' = el numero entre corchetes.`,
          "",
          ...batch.map((it, k) => describeItem(it, offset + k)),
        ].join("\n"),
      },
    ],
    response_format: { type: "json_schema", json_schema: { name: "sebas_fit", strict: true, schema: SCHEMA } },
  });

  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error("El modelo no devolvio scores de compatibilidad.");
  return JSON.parse(content).results || [];
}

/**
 * Puntua compatibilidad para una lista de videos ya filtrados.
 * Muta cada item agregando fitScore / fitWhy / formatoDetectado / tema.
 *
 * Sin OPENAI_API_KEY o si el modelo falla, todos quedan en fitScore null y
 * el ranking cae a viralidad pura. El modulo sigue usable, degradado.
 */
export async function scoreFit(items, { apiKey, lang = "es" } = {}) {
  if (!items.length) return { ok: true, scored: 0 };
  if (!apiKey) {
    return { ok: false, scored: 0, error: "Falta OPENAI_API_KEY: no se puede calcular el score de compatibilidad." };
  }

  const { profile, hasExamples } = loadStyleGuide();
  const client = new OpenAI({ apiKey });

  const batches = [];
  for (let i = 0; i < items.length; i += BATCH_SIZE) batches.push({ list: items.slice(i, i + BATCH_SIZE), offset: i });

  const settled = await Promise.allSettled(
    batches.map((b) => classifyBatch(client, b.list, b.offset, profile, lang))
  );

  let scored = 0;
  const errors = [];
  for (const s of settled) {
    if (s.status === "rejected") {
      errors.push(s.reason?.message || String(s.reason));
      continue;
    }
    for (const r of s.value) {
      const target = items[r.i];
      if (!target) continue;
      target.fitScore = Math.max(0, Math.min(100, Number(r.score) || 0));
      target.fitWhy = String(r.porQue || "").slice(0, 160);
      target.formatoDetectado = String(r.formato || "").slice(0, 40);
      target.tema = String(r.tema || "").slice(0, 60);
      // Idioma REAL del video (≠ idioma de la consulta que lo encontro).
      // Es el que vale para el flag de "aun no explota en español".
      const idioma = String(r.idioma || "").toLowerCase().slice(0, 3);
      target.videoLang = idioma && idioma !== "xx" ? idioma : null;
      scored++;
    }
  }

  return {
    ok: errors.length < batches.length,
    scored,
    hasExamples,
    error: errors.length ? `${errors.length}/${batches.length} lotes fallaron: ${errors[0]}` : null,
  };
}
