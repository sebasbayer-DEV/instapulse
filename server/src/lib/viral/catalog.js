// ============================================================
//  VIRAL RADAR — Catálogo de hashtags por categoría, MEDIDO.
//
//  La tesis (medida, no supuesta): un hashtag de TEMA (#ai) devuelve
//  cualquier formato — gatos, comida, efectos visuales — y casi nada
//  sirve para un creador que habla a cámara. Un hashtag de FORMATO
//  (#explained) selecciona gente explicando algo, que ya es el formato
//  correcto; el tema se cambia después.
//
//  Cada entrada se puede MEDIR de verdad: se traen N videos del hashtag,
//  se cuenta cuántos pasan el piso de viralidad y cuántos de esos son
//  adaptables al estilo del creador. El resultado se guarda en disco
//  (viral-catalog.json) y es lo que la UI muestra como "% útil".
//
//  Sin medición, una entrada muestra "sin medir" — NUNCA un número
//  inventado. La diferencia entre dato y corazonada tiene que verse.
// ============================================================

import { loadJson, saveJson } from "../jsonStore.js";
import { discover } from "../../services/viralDiscovery.js";
import { applyFilters, MIN_VIEWS } from "./score.js";
import { scoreFit } from "./fit.js";

const FILE = "viral-catalog.json";

// Presupuesto de resultados por hashtag al medir. 15 alcanza para
// distinguir un hashtag útil de uno inservible sin gastar de más.
const POR_HASHTAG = Number(process.env.VIRAL_CATALOG_SAMPLE || 15);

// Un video cuenta como "adaptable" a partir de este fit: es el umbral
// donde fit.js dice "la estructura sirve aunque el tema sea ajeno".
const FIT_ADAPTABLE = 46;

export const CATALOGO = [
  {
    id: "formato",
    categoria: "Formato narrativo",
    destacada: true,
    nota: "Seleccionan hablado a cámara en vez de un tema. Son los que mejor rinden: el tema lo cambiás vos después.",
    tags: [
      { tag: "explained", nota: "Alguien explicando algo: tu formato exacto." },
      { tag: "learnontiktok", nota: "Etiqueta educativa masiva." },
      { tag: "didyouknow", nota: "Dato que sorprende, narrado." },
      { tag: "howto", nota: "Explicativo paso a paso." },
      { tag: "greenscreen", nota: "Reaccionar a algo en pantalla, hablando." },
      { tag: "storytime", nota: "Relato personal." },
      { tag: "unpopularopinion", nota: "Opinión a contracorriente." },
      { tag: "hottake", nota: "Opinión filosa y corta." },
    ],
  },
  {
    id: "tech",
    categoria: "IA y tecnología",
    nota: "Tu vertical más fuerte. Ojo: los genéricos están tomados por contenido HECHO con IA, no SOBRE IA.",
    tags: [
      { tag: "ai", nota: "Genérico: mucho slop visual generado." },
      { tag: "aitools", nota: "Herramientas y demos." },
      { tag: "techtok", nota: "Comunidad tech, formato hablado." },
      { tag: "chatgpt", nota: "Casos de uso concretos." },
      { tag: "futureofwork", nota: "Cruce IA + trabajo." },
    ],
  },
  {
    id: "mentalidad",
    categoria: "Mentalidad y hábitos",
    nota: "Categoría enorme y saturada.",
    tags: [
      { tag: "mindset" },
      { tag: "productivity" },
      { tag: "discipline" },
      { tag: "selfimprovement" },
    ],
  },
  {
    id: "dating",
    categoria: "Dating y vida moderna",
    nota: "Alto engagement y muy replicable en español.",
    tags: [{ tag: "datingadvice" }, { tag: "redflags" }, { tag: "situationship" }, { tag: "modernlove" }],
  },
  {
    id: "dinero",
    categoria: "Dinero y trabajo",
    nota: "Suele venir en formato explicativo.",
    tags: [{ tag: "moneytok" }, { tag: "careeradvice" }, { tag: "layoffs" }, { tag: "sidehustle" }],
  },
  {
    id: "latam",
    categoria: "Cultura y LATAM",
    nota: "Menos volumen que los globales, pero contexto tuyo.",
    tags: [{ tag: "colombia" }, { tag: "latinos" }, { tag: "emigrar" }, { tag: "hispanos" }],
  },
];

const TODOS = CATALOGO.flatMap((c) => c.tags.map((t) => t.tag));

export const getMeasurements = (igUserId) => loadJson(igUserId, FILE, {});

/** Catálogo + lo medido, listo para la UI. */
export function getCatalog(igUserId) {
  const med = getMeasurements(igUserId);
  return {
    ok: true,
    categorias: CATALOGO.map((c) => ({
      ...c,
      tags: c.tags.map((t) => ({ ...t, medicion: med[t.tag] || null })),
    })),
    medidos: Object.keys(med).length,
    total: TODOS.length,
    porHashtag: POR_HASHTAG,
    fitAdaptable: FIT_ADAPTABLE,
  };
}

/**
 * Mide UN hashtag: trae una muestra, cuenta cuántos superan el piso de
 * viralidad y cuántos de esos son adaptables. Guarda hasta 3 ejemplos
 * reales para poder mostrarlos — un número sin ejemplo no se puede juzgar.
 */
async function medirTag(tag, { openaiKey, minViews }) {
  // El hashtag se consulta tal cual, en inglés, sin traducir: es como lo
  // usa el usuario a mano y como está escrito en el catálogo.
  const variants = [{ lang: "en", query: tag, hashtags: [tag], country: "US" }];

  const raw = await discover({
    platforms: ["tiktok"],
    queries: [{ term: tag, variants }],
    budget: POR_HASHTAG,
    searchMode: "hashtag",
  });

  // Sin filtro de fecha: acá se mide la CALIDAD del hashtag, no su frescura.
  const { kept } = applyFilters(raw.items, { minViews });
  if (kept.length) await scoreFit(kept, { apiKey: openaiKey });

  const adaptables = kept.filter((i) => (i.fitScore ?? 0) >= FIT_ADAPTABLE);
  const ejemplos = [...adaptables]
    .sort((a, b) => (b.fitScore ?? 0) - (a.fitScore ?? 0))
    .slice(0, 3)
    .map((i) => ({
      url: i.url,
      views: i.views,
      ratio: i.ratio,
      fitScore: i.fitScore,
      fitWhy: i.fitWhy,
      tema: i.tema,
      autor: i.authorUsername,
      thumbnailUrl: i.thumbnailUrl,
    }));

  return {
    tag,
    traidos: raw.rawCount,
    sobreMinimo: kept.length,
    adaptables: adaptables.length,
    // % de lo TRAÍDO que termina siendo usable: es lo que define si el
    // hashtag vale la plata que cuesta.
    pctUtil: raw.rawCount ? Math.round((adaptables.length / raw.rawCount) * 100) : 0,
    mejorFit: adaptables.length ? Math.max(...adaptables.map((i) => i.fitScore)) : null,
    ejemplos,
    costUsd: raw.costUsd,
    medidoAt: new Date().toISOString(),
  };
}

/**
 * Mide el catálogo (o una categoría). Secuencial a propósito: cada corrida
 * es una llamada al proveedor y no tiene sentido saturarlo.
 * @param {function} onProgress  se llama con (tag, i, total) para poder loguear
 */
export async function measureCatalog(igUserId, { openaiKey, categoria, soloSinMedir = false, minViews = MIN_VIEWS, onProgress } = {}) {
  const med = getMeasurements(igUserId);

  let tags = categoria ? CATALOGO.find((c) => c.id === categoria)?.tags.map((t) => t.tag) || [] : TODOS;
  if (soloSinMedir) tags = tags.filter((t) => !med[t]);

  let costUsd = 0;
  let resultados = 0;
  const errores = [];

  for (let i = 0; i < tags.length; i++) {
    const tag = tags[i];
    onProgress?.(tag, i + 1, tags.length);
    try {
      const r = await medirTag(tag, { openaiKey, minViews });
      med[tag] = r;
      costUsd += r.costUsd || 0;
      resultados += r.traidos || 0;
      saveJson(igUserId, FILE, med); // se guarda incremental: si se corta, no se pierde
    } catch (err) {
      console.error(`[viral/catalog] #${tag} falló:`, err.message);
      errores.push({ tag, error: err.message });
    }
  }

  return {
    ok: true,
    medidos: tags.length - errores.length,
    errores,
    costUsd: Number(costUsd.toFixed(3)),
    resultados,
    catalogo: getCatalog(igUserId),
  };
}
