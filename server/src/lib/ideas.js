// ============================================================
//  Ideas de contenido para las proximas 2 semanas (Fase 4).
//  - Parte creativa (OpenAI): ideas concretas con su gancho, cruzando
//    las categorias y hooks que MEJOR rinden.
//  - Parte deterministica (backend): mezcla de formatos, frecuencia y
//    un calendario de 2 semanas con los mejores dias/horas.
//  Cacheado en disco.
// ============================================================

import fs from "fs";
import crypto from "crypto";
import OpenAI from "openai";
import { accountCacheFile } from "./accountStore.js";
import { withLang, tx } from "./lang.js";

const MODEL = "gpt-4o";
const cap = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

export function getCachedIdeas(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "ideas.json"), "utf8"));
  } catch {
    return null;
  }
}

// --- Mezcla de formatos recomendada (por mediana de alcance) ---
function recommendFormatMix(byFormat = {}, lang = "es") {
  const label =
    lang === "en"
      ? { REELS: "Reels", FEED: "Posts/Carousels", CAROUSEL_ALBUM: "Carousels" }
      : { REELS: "Reels", FEED: "Posts/Carruseles", CAROUSEL_ALBUM: "Carruseles" };
  const entries = Object.entries(byFormat).filter(([, v]) => v.medianReach > 0);
  if (!entries.length) return { mix: [], texto: tx(lang, "Sin datos de formatos.", "No format data.") };
  const total = entries.reduce((s, [, v]) => s + v.medianReach, 0);
  const mix = entries
    .map(([fmt, v]) => ({ formato: label[fmt] || fmt, pct: Math.round((v.medianReach / total) * 100), medianReach: v.medianReach }))
    .sort((a, b) => b.pct - a.pct);
  const texto = mix.map((m) => `${m.pct}% ${m.formato}`).join(", ");
  return { mix, texto };
}

// --- Calendario de 2 semanas usando los mejores dias/franjas ---
function buildSchedule(ideas, timing) {
  const bestDays = (timing?.bestDays || []).map((d) => cap(d.day));
  const days = bestDays.length ? bestDays : ["Lunes", "Miércoles", "Viernes"];
  const hora = timing?.bestRanges?.[0]?.hours || "18:00-21:00";
  const perWeek = Math.max(3, Math.min(5, Math.round(ideas.length / 2)));

  return ideas.map((idea, i) => {
    const semana = Math.floor(i / perWeek) + 1;
    const dia = days[i % perWeek % days.length];
    return { semana, dia, hora, ...idea };
  });
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    resumen: { type: "string" },
    copyPatterns: { type: "array", items: { type: "string" } },
    ideas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          titulo: { type: "string" },
          categoria: { type: "string" },
          hook: { type: "string" },
          formato: { type: "string" },
          concepto: { type: "string" },
          ejemploGancho: { type: "string" },
        },
        required: ["titulo", "categoria", "hook", "formato", "concepto", "ejemploGancho"],
      },
    },
  },
  required: ["resumen", "copyPatterns", "ideas"],
};

async function callModel(context, apiKey, lang = "es") {
  const client = new OpenAI({ apiKey });

  const system =
    "Eres un estratega de contenido de Instagram. A partir del rendimiento real de una cuenta " +
    "(que categorias y hooks enganchan mas y cuales menos), propones IDEAS DE CONTENIDO concretas, " +
    "frescas y accionables para las proximas 2 semanas. Respondes solo con el JSON pedido, en espanol.";

  const prompt = [
    `Cuenta: @${context.username || "la cuenta"}. Engagement promedio: ${context.baselineER}%.`,
    "",
    "CATEGORIAS que MEJOR rinden (prioriza estas):",
    ...context.topCategorias.map((c) => `- ${c.nombre} (ER ${c.avgER}%, ${c.lift > 0 ? "+" : ""}${c.lift}%): ${c.descripcion}`),
    "",
    "CATEGORIAS que PEOR rinden (evita o reinventa):",
    ...context.worstCategorias.map((c) => `- ${c.nombre} (ER ${c.avgER}%, ${c.lift}%)`),
    "",
    "HOOKS que MEJOR enganchan (usalos en los arranques):",
    ...context.topHooks.map((h) => `- ${h.nombre} (${h.lift > 0 ? "+" : ""}${h.lift}%): ${h.descripcion}`),
    "",
    "Ejemplos reales de arranques de sus mejores videos (para imitar el estilo/tono):",
    ...context.ejemplos.map((e, i) => `  ${i + 1}. "${e}"`),
    "",
    "TAREAS:",
    "1) Escribe 'resumen': 1-2 frases con la estrategia general para 2 semanas.",
    "2) Escribe 'copyPatterns': 3-5 patrones de caption/copy accionables (ej. cerrar con pregunta, CTA de guardar, longitud, emojis), basados en lo que le funciona.",
    "3) Escribe 'ideas': 8 ideas de contenido concretas. Cada idea:",
    "   - titulo: nombre corto de la idea",
    "   - categoria: una de sus categorias ganadoras",
    "   - hook: uno de los tipos de hook ganadores",
    "   - formato: 'Reel', 'Carrusel' o 'Foto'",
    "   - concepto: 1-2 frases de que trata el video/post y su angulo nuevo",
    "   - ejemploGancho: la PRIMERA frase textual con la que arrancaria (aplicando el hook)",
    "",
    "Se especifico y fiel a su nicho. Nada generico.",
  ].join("\n");

  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content: withLang(
          system,
          lang
        ) + (lang === "en" ? " The 'formato' field must stay exactly 'Reel', 'Carrusel' or 'Foto'." : ""),
      },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_schema", json_schema: { name: "ideas_contenido", strict: true, schema: SCHEMA } },
  });

  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error("El modelo no devolvio contenido.");
  return JSON.parse(content);
}

/**
 * Genera el plan de ideas para 2 semanas.
 * @param context { username, baselineER, categorizacion, timing, byFormat, ejemplos }
 */
export async function generateIdeas(igUserId, context, { apiKey, force = false, lang = "es" } = {}) {
  const cats = context.categorizacion?.categorias || [];
  const hooks = context.categorizacion?.hooks || [];
  if (cats.length < 2) {
    return { ok: false, error: "Primero analiza el contenido con IA (categorias) para poder generar ideas." };
  }

  // Hash: si categorias/hooks no cambian, se reutiliza la cache.
  const hash = crypto
    .createHash("sha256")
    .update(cats.map((c) => c.id + c.avgER).join("|") + hooks.map((h) => h.id + h.avgER).join("|"))
    .digest("hex")
    .slice(0, 16);

  if (!force) {
    const cached = getCachedIdeas(igUserId);
    if (cached && cached.hash === hash) return { ...cached, cached: true };
  }
  if (!apiKey) return { ok: false, error: "Falta OPENAI_API_KEY en el .env." };

  const modelContext = {
    username: context.username,
    baselineER: context.baselineER,
    topCategorias: cats.slice(0, 4),
    worstCategorias: cats.slice(-2),
    topHooks: hooks.slice(0, 3),
    ejemplos: context.ejemplos || [],
  };

  const out = await callModel(modelContext, apiKey, lang);

  const formatMix = recommendFormatMix(context.byFormat, lang);
  const calendario = buildSchedule(out.ideas, context.timing);

  const payload = {
    ok: true,
    hash,
    lang, // idioma del texto generado (la cache no se invalida por idioma)
    generatedAt: new Date().toISOString(),
    resumen: out.resumen,
    copyPatterns: out.copyPatterns,
    formatMix,
    calendario,
    model: MODEL,
  };
  fs.writeFileSync(accountCacheFile(igUserId, "ideas.json"), JSON.stringify(payload, null, 2));
  return { ...payload, cached: false };
}
