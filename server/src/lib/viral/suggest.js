// ============================================================
//  VIRAL RADAR — Términos de búsqueda recomendados.
//
//  Creator Pulse ya sabe que funciona en ESTA cuenta: que categorias tienen
//  mas engagement, que hooks enganchan, que hashtags rinden y cuales
//  arrastran. En vez de dejar al usuario adivinando que tipear en el radar,
//  ese conocimiento se convierte en terminos de busqueda concretos.
//
//  La logica es: no recomendar "lo que ya publica" (eso ya lo tiene), sino
//  DONDE buscar referentes virales que se puedan traducir a lo que le
//  funciona. Si su categoria mas fuerte es "IA y trabajo", el termino util
//  no es "IA" (demasiado ancho) sino algo como "IA reemplaza empleos".
//
//  Cacheado en disco contra un hash del rendimiento: mientras las
//  categorias y hashtags ganadores no cambien, no se vuelve a pagar.
// ============================================================

import crypto from "crypto";
import OpenAI from "openai";
import { withLang } from "../lang.js";
import { loadJson, saveJson } from "../jsonStore.js";
import { loadStyleGuide } from "./profile.js";

const MODEL = process.env.VIRAL_SUGGEST_MODEL || "gpt-4o-mini";
const FILE = "viral-suggestions.json";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    sugerencias: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          termino: { type: "string" },
          porQue: { type: "string" },
          origen: { type: "string" },
          prioridad: { type: "integer" },
        },
        required: ["termino", "porQue", "origen", "prioridad"],
      },
    },
  },
  required: ["sugerencias"],
};

export function getCachedSuggestions(igUserId) {
  return loadJson(igUserId, FILE, null);
}

// Fallback determinista sin IA: los nombres de las categorias que mas
// rinden, tal cual. Peor calidad (son etiquetas internas, no como se busca
// en TikTok) pero deja el boton usable sin OPENAI_API_KEY.
function fallbackSuggestions(ctx, lang = "es") {
  return (ctx.topCategorias || []).slice(0, 5).map((c, i) => ({
    termino: c.nombre,
    porQue:
      lang === "en"
        ? `Your category with the best engagement (${c.avgER}%${c.lift > 0 ? `, +${c.lift}% above your average` : ""}).`
        : `Tu categoría con mejor engagement (${c.avgER}%${c.lift > 0 ? `, +${c.lift}% sobre tu promedio` : ""}).`,
    origen: "categoría",
    prioridad: 5 - i,
  }));
}

async function callModel(ctx, apiKey, lang = "es") {
  const client = new OpenAI({ apiKey });

  const system = [
    "Convertís el rendimiento real de una cuenta en TERMINOS DE BUSQUEDA para un radar de contenido viral.",
    "El radar busca en TikTok e Instagram, en varios idiomas, videos virales que el creador pueda ADAPTAR.",
    "",
    "Reglas:",
    "- El termino tiene que ser como la gente REALMENTE busca en TikTok: 2-4 palabras, concreto.",
    "  Mal: 'Tecnología'. Bien: 'la IA me quitó el trabajo'.",
    "- Nada demasiado ancho ('motivación', 'vida') ni demasiado nicho (marcas propias, nombres de sus videos).",
    "- Apuntá a los temas donde a ESTA cuenta le va bien, pero buscando el ANGULO viral del tema,",
    "  no la etiqueta interna de la categoria.",
    "- Variá: no cinco versiones del mismo tema. Cubrí sus distintas verticales fuertes.",
    "- 'origen' dice de donde sale la recomendación: 'categoría', 'hook', 'hashtag' o 'mezcla'.",
    "- 'porQue' es UNA linea, maximo 16 palabras, citando el dato que la justifica.",
    "- 'prioridad' de 1 a 10; 10 = la apuesta mas fuerte.",
    "Respondes solo con el JSON pedido, en español.",
  ].join("\n");

  const prompt = [
    `Cuenta: @${ctx.username}. Engagement promedio: ${ctx.baselineER}%.`,
    "",
    "PERFIL DEL CREADOR (lo que sí y lo que no hace):",
    ctx.perfil,
    "",
    "CATEGORÍAS QUE MEJOR RINDEN:",
    ...(ctx.topCategorias || []).map(
      (c) => `- ${c.nombre} (ER ${c.avgER}%, ${c.lift > 0 ? "+" : ""}${c.lift}% vs. su promedio): ${c.descripcion}`
    ),
    "",
    "CATEGORÍAS QUE PEOR RINDEN (no recomiendes buscar por acá):",
    ...(ctx.worstCategorias || []).map((c) => `- ${c.nombre} (ER ${c.avgER}%, ${c.lift}%)`),
    "",
    "HOOKS QUE MÁS ENGANCHAN:",
    ...(ctx.topHooks || []).map((h) => `- ${h.nombre}: ${h.descripcion}`),
    "",
    "HASHTAGS QUE MEJOR LE RINDEN:",
    ...(ctx.bestHashtags || []).map((t) => `- ${t.tag} (ER ${t.avgER}%, usado ${t.count} veces)`),
    "",
    "ARRANQUES DE SUS MEJORES VIDEOS (para captar de qué habla realmente):",
    ...(ctx.ejemplos || []).map((e, i) => `  ${i + 1}. "${e}"`),
    "",
    "Devolvé 8 términos de búsqueda ordenados por prioridad descendente.",
  ].join("\n");

  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content:
          lang === "en"
            ? withLang(system, lang) +
              " Exception: 'termino' stays in Spanish (it is the query typed into the radar), and 'origen' keeps its fixed values ('categoría', 'hook', 'hashtag', 'mezcla'). 'porQue' goes in English."
            : system,
      },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_schema", json_schema: { name: "terminos_busqueda", strict: true, schema: SCHEMA } },
  });

  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error("El modelo no devolvió sugerencias.");
  return JSON.parse(content).sugerencias || [];
}

/**
 * Genera (o recupera de cache) los términos recomendados para esta cuenta.
 * @param context { username, baselineER, categorizacion, hashtags, ejemplos }
 */
export async function suggestTerms(igUserId, context, { apiKey, force = false, lang = "es" } = {}) {
  const cats = context.categorizacion?.categorias || [];
  const hooks = context.categorizacion?.hooks || [];

  if (cats.length < 2) {
    return {
      ok: false,
      error:
        "Todavía no hay suficiente análisis de tu cuenta. Corré “Categorizar contenido con IA” en el dashboard y volvé: ahí Creator Pulse aprende qué te funciona y puede recomendarte términos.",
    };
  }

  const bestHashtags = context.hashtags?.mejores || [];

  // Hash del rendimiento: si nada cambio, se reusa la cache.
  const hash = crypto
    .createHash("sha256")
    .update(
      cats.map((c) => c.id + c.avgER).join("|") +
        hooks.map((h) => h.id + h.avgER).join("|") +
        bestHashtags.map((t) => t.tag).join("|") +
        MODEL
    )
    .digest("hex")
    .slice(0, 16);

  if (!force) {
    const cached = getCachedSuggestions(igUserId);
    if (cached?.hash === hash) return { ...cached, cached: true };
  }

  const ctx = {
    username: context.username || "la cuenta",
    baselineER: context.baselineER,
    perfil: loadStyleGuide().profile,
    topCategorias: cats.slice(0, 4),
    worstCategorias: cats.slice(-2),
    topHooks: hooks.slice(0, 3),
    bestHashtags: bestHashtags.slice(0, 5),
    ejemplos: context.ejemplos || [],
  };

  let sugerencias;
  let degraded = false;
  if (!apiKey) {
    sugerencias = fallbackSuggestions(ctx, lang);
    degraded = true;
  } else {
    try {
      sugerencias = await callModel(ctx, apiKey, lang);
    } catch (err) {
      console.error("[viral/suggest] falló el modelo, se usan las categorías tal cual:", err.message);
      sugerencias = fallbackSuggestions(ctx, lang);
      degraded = true;
    }
  }

  const payload = {
    ok: true,
    hash,
    lang, // idioma del texto generado (la cache no se invalida por idioma)
    degraded,
    generatedAt: new Date().toISOString(),
    sugerencias: sugerencias
      .map((s) => ({
        termino: String(s.termino || "").trim().slice(0, 60),
        porQue: String(s.porQue || "").slice(0, 140),
        origen: String(s.origen || "").slice(0, 20),
        prioridad: Math.max(1, Math.min(10, Number(s.prioridad) || 5)),
      }))
      .filter((s) => s.termino)
      .sort((a, b) => b.prioridad - a.prioridad)
      .slice(0, 8),
    // Los hashtags que YA le rinden se ofrecen tal cual: no hace falta que
    // un modelo los invente, son un dato duro de su propia cuenta.
    hashtagsPropios: bestHashtags.slice(0, 5).map((t) => ({
      termino: t.tag,
      porQue: `Te rinde ${t.avgER}% de ER en ${t.count} publicaciones.`,
    })),
    model: degraded ? null : MODEL,
  };

  saveJson(igUserId, FILE, payload);
  return { ...payload, cached: false };
}
