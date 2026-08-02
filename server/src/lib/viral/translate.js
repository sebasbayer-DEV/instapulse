// ============================================================
//  VIRAL RADAR — Expansion multi-idioma del termino de busqueda.
//
//  El usuario tipea "trabajo remoto" y el radar tiene que buscar tambien
//  en ingles, portugues, hindi, italiano y frances. No alcanza con
//  traducir literal: cada red busca distinto.
//   - TikTok tiene buscador de texto real -> sirve la frase traducida.
//   - Instagram NO tiene busqueda por texto libre publica: solo hashtags.
//     Por eso el modelo devuelve tambien 2-3 hashtags reales por idioma.
//
//  Cacheado 30 dias en disco (la traduccion de un termino no cambia) para
//  no pagar una llamada al modelo por cada busqueda repetida.
// ============================================================

import crypto from "crypto";
import OpenAI from "openai";
import { cacheGet, cacheSet } from "../cache.js";

const MODEL = process.env.VIRAL_TRANSLATE_MODEL || "gpt-4o-mini";
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias

// Version del prompt/saneado. Entra en la clave de cache: al cambiar las
// reglas (ej. "el termino del usuario va siempre primero"), las variantes
// viejas quedan invalidadas solas en vez de sobrevivir 30 dias.
const PROMPT_VERSION = "v2";

// Idiomas + el pais desde el que conviene consultar.
//
// `country` alimenta proxyCountryCode del actor de TikTok: la busqueda de
// TikTok es geo-personalizada, y consultar en tailandes desde un proxy
// gringo devuelve otra cosa que consultarlo desde Tailandia. Solo se listan
// paises que el proveedor efectivamente ofrece (son 189; India, Pakistan y
// Bangladesh NO estan).
//
// `sinTikTok: true` marca mercados donde TikTok no opera. India lo tiene
// prohibido desde 2020: buscar en hindi devuelve diaspora y Nepal, con
// mediana de 3k reproducciones (medido 2026-08-01). Se deja disponible
// porque el usuario puede quererlo igual, pero avisado y fuera del default.
export const LANGS = [
  { code: "en", name: "inglés", country: "US" },
  { code: "es", name: "español", country: "CO" },
  { code: "pt", name: "portugués (Brasil)", country: "BR" },
  { code: "id", name: "indonesio", country: "ID" },
  { code: "th", name: "tailandés", country: "TH" },
  { code: "vi", name: "vietnamita", country: "VN" },
  { code: "fil", name: "filipino", country: "PH" },
  { code: "it", name: "italiano", country: "IT" },
  { code: "fr", name: "francés", country: "FR" },
  { code: "hi", name: "hindi", country: null, sinTikTok: true },
];

export const LANG_LABEL = Object.fromEntries(
  LANGS.map((l) => [l.code, l.name.charAt(0).toUpperCase() + l.name.slice(1)])
);

// Default: inglés primero (rendimiento medido muy por encima del resto),
// más español y portugués. El resto se agrega a mano desde los filtros.
export const DEFAULT_LANGS = ["en", "es", "pt"];

export const countryFor = (code) => LANGS.find((l) => l.code === code)?.country || null;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    variants: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          lang: { type: "string" },
          query: { type: "string" },
          hashtags: { type: "array", items: { type: "string" } },
        },
        required: ["lang", "query", "hashtags"],
      },
    },
  },
  required: ["variants"],
};

// Normaliza un hashtag a como lo espera un scraper: sin '#', sin espacios,
// sin acentos ni signos (Instagram/TikTok no los aceptan en el tag).
export function normalizeHashtag(tag) {
  return String(tag || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // marcas de acento sueltas tras NFD
    .replace(/^#+/, "")
    .replace(/[^a-zA-Z0-9\u0900-\u097f_]/g, "") // se conserva devanagari para hindi
    .toLowerCase()
    .slice(0, 40);
}

// Hashtags de alcance, no de tema. Son los mas usados de TikTok y no
// significan nada: mezclarlos en una busqueda tematica solo trae ruido y
// quema presupuesto. El modelo los sugiere todo el tiempo, asi que se
// filtran a mano.
const HASHTAGS_BASURA = new Set([
  "fyp", "fypage", "foryou", "foryoupage", "parati", "paratii", "paratiii",
  "viral", "viralvideo", "viraltiktok", "tiktok", "trending", "trend",
  "explore", "xyzbca", "capcut", "duet", "greenscreenvideo",
]);

/**
 * El termino que escribio el usuario, como hashtag — si es que sirve.
 * Una palabra sola ("claude", "storytime") es un hashtag valido. Una frase
 * ("la ia me quito el trabajo") no: pegada queda un hashtag que no existe.
 */
function terminoComoHashtag(term) {
  const limpio = term.trim().replace(/^#/, "");
  if (/\s/.test(limpio)) return null; // es una frase, no un hashtag
  const tag = normalizeHashtag(limpio);
  return tag && tag.length >= 2 ? tag : null;
}

// Fallback sin IA: el mismo termino para todos los idiomas. Peor cobertura,
// pero deja el modulo usable sin OPENAI_API_KEY.
function passthrough(term, langs) {
  const tag = normalizeHashtag(term.replace(/\s+/g, ""));
  return langs.map((l) => ({ lang: l.code, query: term, hashtags: tag ? [tag] : [] }));
}

async function callModel(term, langs, apiKey) {
  const client = new OpenAI({ apiKey });

  const system =
    "Sos un experto en busqueda de contenido en redes sociales. Traducis un tema a varios idiomas " +
    "pensando en COMO se busca ese tema en TikTok e Instagram en cada pais, no en la traduccion literal. " +
    "Respondes solo con el JSON pedido.";

  const prompt = [
    `TEMA A BUSCAR: "${term}"`,
    "",
    "Para CADA uno de estos idiomas devolve una variante:",
    ...langs.map((l) => `- ${l.code}: ${l.name}`),
    "",
    "Cada variante lleva:",
    "  - lang: el codigo de idioma exacto de la lista.",
    "  - query: como un nativo BUSCARIA ese tema en TikTok (2-4 palabras, natural, no literal).",
    "  - hashtags: 2 o 3 hashtags REALES y de uso masivo en ese idioma para ese tema.",
    "    Sin '#', sin espacios, sin acentos, en minusculas. Nada inventado ni de nicho muerto.",
    "    PROHIBIDO devolver hashtags de alcance como fyp, parati, foryou, viral o tiktok:",
    "    no son tematicos y arruinan la busqueda.",
    "    El termino que pidio el usuario ya se agrega aparte — vos devolves los COMPLEMENTOS,",
    "    no lo repitas.",
    "",
    "CRITICO — nada de traduccion de diccionario. Se busca como habla la gente, no como",
    "escribe una enciclopedia. Ejemplo real de lo que NO sirve: para 'inteligencia artificial'",
    "en tailandes, 'ปัญญาประดิษฐ์' es el termino formal y solo devuelve canales de noticias;",
    "un nativo escribe 'AI' o el prestamo del ingles. Ante la duda entre el termino culto y",
    "el prestamo del ingles que usa la gente joven, ELEGI EL PRESTAMO.",
    "Lo mismo con los hashtags: los hashtags mas usados suelen estar EN INGLES incluso en",
    "paises no anglofonos (#ai, #fyp, #storytime). Si es asi para este tema, devolvelos en ingles.",
    "",
    "Si el tema es un nombre propio o una marca, no lo traduzcas: usalo igual en todos los idiomas.",
  ].join("\n");

  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_schema", json_schema: { name: "variantes_busqueda", strict: true, schema: SCHEMA } },
  });

  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error("El modelo no devolvio variantes.");
  return JSON.parse(content).variants || [];
}

/**
 * Expande un termino a variantes por idioma.
 * @param {string} term         lo que tipeo el usuario, en cualquier idioma
 * @param {string[]} langCodes  idiomas a cubrir (por defecto los 6 del producto)
 * @returns {Promise<Array<{lang,query,hashtags:string[]}>>}
 */
export async function expandTerm(term, langCodes, { apiKey } = {}) {
  const clean = String(term || "").trim().slice(0, 120);
  if (!clean) return [];

  const langs = LANGS.filter((l) => !langCodes?.length || langCodes.includes(l.code));
  if (!langs.length) return [];

  const hash = crypto
    .createHash("sha256")
    .update(`${clean}|${langs.map((l) => l.code).join(",")}|${MODEL}|${PROMPT_VERSION}`)
    .digest("hex")
    .slice(0, 20);
  const key = `viraltr:shared:${hash}`;

  const hit = cacheGet(key);
  if (hit) return hit;

  if (!apiKey) return passthrough(clean, langs);

  let variants;
  try {
    variants = await callModel(clean, langs, apiKey);
  } catch (err) {
    console.error("[viral/translate] fallo la expansion, se usa passthrough:", err.message);
    return passthrough(clean, langs);
  }

  // Saneado. Dos reglas que el modelo no respeta solo:
  //
  //  1. EL TERMINO DEL USUARIO VA SIEMPRE PRIMERO. Si escribio "claude",
  //     se busca #claude — en todos los idiomas. El modelo tiende a
  //     "interpretar" y devolver hashtags del tema general (#ai,
  //     #inteligenciaartificial) haciendo DESAPARECER el termino pedido:
  //     medido, para "claude" devolvio "#ai #artificialintelligence #fyp".
  //     La traduccion AGREGA variantes, nunca reemplaza lo que se pidio.
  //
  //  2. Fuera los hashtags de alcance (#fyp, #parati, #viral): no son
  //     tematicos y solo gastan presupuesto.
  const propio = terminoComoHashtag(clean);
  const wanted = new Set(langs.map((l) => l.code));
  const out = [];
  for (const v of variants) {
    if (!wanted.has(v.lang)) continue;
    if (out.some((x) => x.lang === v.lang)) continue;

    const delModelo = (v.hashtags || [])
      .map(normalizeHashtag)
      .filter((t) => t && !HASHTAGS_BASURA.has(t) && t !== propio);

    out.push({
      lang: v.lang,
      query: String(v.query || clean).trim().slice(0, 80),
      hashtags: [...new Set([...(propio ? [propio] : []), ...delModelo])].slice(0, 3),
      // Marca que el primer hashtag es literalmente lo que pidio el usuario.
      // La ingesta lo usa para consultarlo SOLO a el y a fondo, en vez de
      // repartir el presupuesto con los complementos del modelo.
      esTerminoPropio: !!propio,
    });
  }
  // Si el modelo se salteo un idioma, se completa con passthrough.
  for (const l of langs) {
    if (!out.some((x) => x.lang === l.code)) out.push(passthrough(clean, [l])[0]);
  }

  cacheSet(key, out, TTL_MS);
  return out;
}
