// ============================================================
//  "Qué publicar": ideas y guiones amarrados a la cuenta.
//
//  El diagnostico dice que funciona; esto responde la pregunta real del
//  creador: ¿de que hablo manana? Cada idea sale de:
//   - el diagnostico con IA (patrones ganadores, frenos, oportunidades),
//   - las categorias y hooks con su rendimiento, sin repetir temas gastados,
//   - las tendencias de la semana en su nicho (Viral Radar, cache semanal),
//   - su propia voz: los arranques de sus Reels que mejor le fueron.
//  Tres origenes: "formula" (duplicar lo que funciona), "tendencia" (algo
//  que se esta moviendo, en su estilo) y "rescate" (un tema flojo replanteado).
//
//  La voz sale de las transcripciones de CADA cuenta, no de un archivo
//  compartido: asi cada creador recibe guiones que suenan a el.
// ============================================================

import fs from "fs";
import { randomBytes } from "crypto";
import OpenAI from "openai";
import { accountCacheFile } from "./accountStore.js";
import { withLang } from "./lang.js";
import { guionATexto } from "./viral/library.js";

const IDEAS_MODEL = process.env.AI_IDEAS_MODEL || "gpt-5";
const SCRIPT_MODEL = process.env.AI_SCRIPT_MODEL || "gpt-4o";
const REASONING_EFFORT = process.env.AI_IDEAS_REASONING || "low";
const N_IDEAS = 10;

const file = (igUserId) => accountCacheFile(igUserId, "what-to-post.json");
const trendsFile = (igUserId) => accountCacheFile(igUserId, "trends-weekly.json");
const readJson = (f, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return fallback;
  }
};

export const getWhatToPost = (igUserId) => readJson(file(igUserId), null);
const save = (igUserId, data) => fs.writeFileSync(file(igUserId), JSON.stringify(data, null, 2));

// ---------- tendencias de la semana ----------
export const TRENDS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const getCachedTrends = (igUserId) => readJson(trendsFile(igUserId), null);
export const trendsFresh = (t) => !!t?.generatedAt && Date.now() - Date.parse(t.generatedAt) < TRENDS_TTL_MS;

/** Resume una busqueda de Viral Radar a lo que necesitan las ideas y la guarda. */
export function saveTrendsFromSearch(igUserId, { terms, result }) {
  const byId = Object.fromEntries((result.items || []).map((i) => [i.id, i]));
  const clusters = (result.trends?.clusters || []).slice(0, 8).map((c) => ({
    nombre: c.nombre,
    descripcion: c.descripcion || "",
    videos: c.videos,
    totalViews: c.totalViews,
    noExplotaEnEspanol: !!c.noExplotaEnEspanol,
    ejemplos: (c.topVideoIds || [])
      .map((id) => byId[id])
      .filter(Boolean)
      .slice(0, 3)
      .map((v) => ({ caption: (v.caption || "").slice(0, 220), views: v.views, url: v.url, platform: v.platform, lang: v.queryLang || null })),
  }));
  const data = { generatedAt: new Date().toISOString(), terms, clusters };
  fs.writeFileSync(trendsFile(igUserId), JSON.stringify(data, null, 2));
  return data;
}

// ---------- ideas ----------
const IDEAS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    resumen: { type: "string" },
    ideas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          titulo: { type: "string" },
          tema: { type: "string" },
          origen: { type: "string", enum: ["formula", "tendencia", "rescate"] },
          porQue: { type: "string" },
          hook: { type: "string" },
          formato: { type: "string", enum: ["Reel", "Carrusel", "Historia"] },
          duracionSeg: { type: "integer" },
          concepto: { type: "string" },
          puntosClave: { type: "array", items: { type: "string" } },
          tendencia: { type: "string" },
          evidenciaPostIds: { type: "array", items: { type: "string" } },
        },
        required: ["titulo", "tema", "origen", "porQue", "hook", "formato", "duracionSeg", "concepto", "puntosClave", "tendencia", "evidenciaPostIds"],
      },
    },
  },
  required: ["resumen", "ideas"],
};

/**
 * Genera una tanda nueva de ideas y la guarda (reemplaza la anterior).
 * @param {object} ctx  contexto armado por la ruta (ver index.js /api/what-to-post/generate)
 */
export async function generateWhatToPost(igUserId, ctx, { apiKey, lang = "es", signal } = {}) {
  const client = new OpenAI({ apiKey });
  const instructions = withLang(
    [
      "Eres el estratega de contenido de UN creador de Instagram. Tu trabajo: decirle de qué hablar en sus próximos videos.",
      `Propón exactamente ${N_IDEAS} ideas concretas, grabables esta semana, cada una amarrada a SUS datos.`,
      "Mezcla tres orígenes: 'formula' (duplicar un patrón ganador de la cuenta con un tema nuevo), 'tendencia' (algo que se está moviendo ahora en su nicho, contado a su manera) y 'rescate' (un tema que le rinde poco, replanteado con lo que sí le funciona).",
      "Si hay tendencias en el contexto, al menos 3 ideas deben ser 'tendencia' y citar cuál en el campo tendencia; si no hay, no inventes tendencias y deja tendencia vacío.",
      "Reglas:",
      "- Nada de temas gastados (temasGastados) salvo como 'rescate' con un ángulo distinto.",
      "- No repitas lo que ya publicó (publicacionesRecientes) ni lo que ya tiene en el planificador.",
      "- porQue: una o dos frases con el dato de SU cuenta que respalda la idea (patrón, tema, hook, número). Nada genérico.",
      "- hook: la primera frase exacta del video, en la voz del creador (mira vozDelCreador: cómo arranca, su ritmo, sus palabras). Usa los tipos de arranque que más retienen (retencionPorHook) cuando existan.",
      "- concepto: de qué va el video en 2-3 frases. puntosClave: 3 puntos que debe cubrir.",
      "- evidenciaPostIds: ids de sus posts que respaldan la idea (de los que vienen en el contexto).",
      "- Formato: Reel por defecto; carrusel solo si la idea es de guardar (listas, guías).",
      "- resumen: una frase sobre la estrategia de esta tanda.",
      "Sin siglas ni jerga (nada de CTA, ER, KPI). Español neutro, directo.",
    ].join("\n"),
    lang
  );
  const res = await client.responses.create(
    {
      model: IDEAS_MODEL,
      ...(IDEAS_MODEL.startsWith("gpt-5") || IDEAS_MODEL.startsWith("o") ? { reasoning: { effort: REASONING_EFFORT } } : {}),
      instructions,
      input: `CONTEXTO DE LA CUENTA (JSON):\n${JSON.stringify(ctx)}`,
      text: { format: { type: "json_schema", name: "que_publicar", strict: true, schema: IDEAS_SCHEMA } },
    },
    { signal }
  );
  const out = JSON.parse(res.output_text || "{}");
  const validIds = new Set(ctx.postsValidos || []);
  const data = {
    generatedAt: new Date().toISOString(),
    lang,
    model: IDEAS_MODEL,
    resumen: out.resumen || "",
    trendsAt: ctx.tendenciasAt || null,
    ideas: (out.ideas || []).map((i) => ({
      ...i,
      id: randomBytes(6).toString("hex"),
      evidenciaPostIds: (i.evidenciaPostIds || []).filter((id) => validIds.has(id)),
      tendencia: i.tendencia || "",
      guion: null,
      enPlanificador: false,
    })),
  };
  save(igUserId, data);
  return data;
}

// ---------- guion ----------
const SCRIPT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    titulo: { type: "string" },
    hook: { type: "string" },
    desarrollo: { type: "string" },
    cierre: { type: "string" },
    cta: { type: "string" },
    duracionObjetivo: { type: "string" },
    copy: { type: "string" },
    hashtags: { type: "string" },
  },
  required: ["titulo", "hook", "desarrollo", "cierre", "cta", "duracionObjetivo", "copy", "hashtags"],
};

/** Escribe el guion de una idea con la voz del creador y lo guarda en la idea. */
export async function writeScript(igUserId, ideaId, { voice = [], tonoYVoz = "", apiKey, lang = "es", signal } = {}) {
  const data = getWhatToPost(igUserId);
  const idea = data?.ideas?.find((i) => i.id === ideaId);
  if (!idea) {
    const err = new Error("Esa idea ya no existe: genera ideas de nuevo.");
    err.details = { status: 404, type: "idea_no_existe", message: err.message, hint: "" };
    throw err;
  }
  const client = new OpenAI({ apiKey });
  const instructions = withLang(
    [
      "Escribes guiones de video corto para UN creador, con SU voz. Imita cómo arranca, su ritmo, sus muletillas y su forma de cerrar (mira los ejemplos reales); no copies sus temas.",
      "Guion hablado a cámara, listo para grabar. Frases cortas. Nada de 'hola chicos' ni introducciones.",
      "- hook: la primera frase (puedes mejorar la propuesta, pero conserva la idea).",
      "- desarrollo: el cuerpo, en párrafos cortos o eslabones, con el dato o la historia concreta. Si mencionas datos, que sean verificables; si no estás seguro, dilo como pregunta o márcalo [verificar].",
      "- cierre: el remate. cta: una sola acción (comentar, guardar o compartir) que tenga sentido para esta idea.",
      "- duracionObjetivo: ej. '35-45 s'. copy: el texto del post (2-4 líneas). hashtags: 3-6, del nicho.",
    ].join("\n"),
    lang
  );
  const input = [
    `IDEA:\n${JSON.stringify({ titulo: idea.titulo, tema: idea.tema, hook: idea.hook, concepto: idea.concepto, puntosClave: idea.puntosClave, duracionSeg: idea.duracionSeg, tendencia: idea.tendencia, porQue: idea.porQue })}`,
    tonoYVoz ? `\nCÓMO HABLA (del diagnóstico): ${tonoYVoz}` : "",
    voice.length ? `\nGUIONES REALES DEL CREADOR (sus Reels que mejor le fueron):\n${voice.map((v, i) => `--- ${i + 1} ---\n${v}`).join("\n")}` : "",
  ].join("\n");
  const res = await client.chat.completions.create(
    {
      model: SCRIPT_MODEL,
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: input },
      ],
      response_format: { type: "json_schema", json_schema: { name: "guion", strict: true, schema: SCRIPT_SCHEMA } },
    },
    { signal }
  );
  const guion = JSON.parse(res.choices?.[0]?.message?.content || "{}");
  idea.guion = { ...guion, writtenAt: new Date().toISOString() };
  save(igUserId, data);
  return idea;
}

/** Convierte una idea (con o sin guion) en un item del planificador. */
export function ideaToPlanItem(idea) {
  return {
    semana: 1,
    titulo: idea.guion?.titulo || idea.titulo,
    formato: idea.formato || "Reel",
    categoria: idea.tema || "",
    hook: idea.guion?.hook || idea.hook || "",
    concepto: [idea.concepto, idea.porQue].filter(Boolean).join(" "),
    guion: idea.guion ? guionATexto(idea.guion) : (idea.puntosClave || []).map((p) => `• ${p}`).join("\n"),
    copy: idea.guion?.copy || "",
    hashtags: idea.guion?.hashtags || "",
    estado: "planeado",
  };
}

export function markInPlanner(igUserId, ideaId) {
  const data = getWhatToPost(igUserId);
  const idea = data?.ideas?.find((i) => i.id === ideaId);
  if (!idea) return null;
  idea.enPlanificador = true;
  save(igUserId, data);
  return idea;
}
