// ============================================================
//  Fase 13: Predicción de rendimiento ANTES de publicar (Feature 2).
//  - Parte deterministica: estima alcance y ER esperados a partir de
//    los patrones HISTORICOS reales de la cuenta (mediana por formato,
//    multiplicador por dia/hora, efecto del CTA).
//  - Parte IA (OpenAI): evalua el "encaje" de la idea con lo que a esa
//    cuenta le funciona y da factores a favor / de riesgo + sugerencias.
//  El score final combina ambas. Sin cache (cada idea es distinta).
// ============================================================

import OpenAI from "openai";
import { withLang } from "./lang.js";

const MODEL = "gpt-4o";
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const round = (x) => Math.round(x);

const FMT_TO_LABEL = { Reel: "Reels", Carrusel: "Carruseles", Foto: "Fotos", Post: "Posts" };

// --- Estimacion deterministica sobre datos reales ---
function heuristic(input, ctx, lang = "es") {
  const en = lang === "en";
  const overallReach = ctx.meanReach || 1;
  const baselineER = ctx.baselineER || 1;

  // 1) Alcance base segun el formato (deepContent.formats) o mediana global.
  const fmtLabel = FMT_TO_LABEL[input.formato] || input.formato;
  const fmtRow = (ctx.formats || []).find((f) => f.formato === fmtLabel);
  const baseReach = fmtRow?.avgReach || overallReach;
  const baseFmtER = fmtRow?.avgER || baselineER;

  // 2) Multiplicador por dia (avgReach de ese dia vs global).
  let dayMult = 1;
  if (input.dia) {
    const d = ctx.byDay?.find((x) => x.day.toLowerCase() === input.dia.toLowerCase());
    if (d && overallReach > 0) dayMult = clamp(d.avgReach / overallReach, 0.6, 1.7);
  }

  // 3) Efecto del CTA sobre el ER (con vs sin, de tus captions reales).
  let ctaMult = 1;
  if (ctx.cta?.con?.avgER && ctx.cta?.sin?.avgER) {
    const ratio = ctx.cta.con.avgER / ctx.cta.sin.avgER;
    ctaMult = input.tieneCTA ? clamp(ratio, 0.8, 2.2) : clamp(1 / Math.sqrt(ratio), 0.7, 1);
  }

  const midReach = baseReach * dayMult;
  const estER = clamp(baseFmtER * ctaMult, 0.1, 40);

  // 4) Score: mezcla de ER esperado vs benchmark y alcance vs tu mediana.
  const [lo, hi] = ctx.erRange || [1, 3];
  let erScore;
  if (estER >= hi) erScore = clamp(85 + ((estER - hi) / hi) * 15, 85, 100);
  else if (estER >= lo) erScore = 65 + ((estER - lo) / (hi - lo)) * 20;
  else erScore = clamp((estER / lo) * 65, 10, 65);

  const reachRatio = overallReach > 0 ? midReach / overallReach : 1;
  const reachScore = clamp(50 + (reachRatio - 1) * 60, 10, 100);

  const factores = [];
  const FMT_EN = { Reels: "Reels", Carruseles: "Carousels", Fotos: "Photos", Posts: "Posts" };
  if (dayMult > 1.1)
    factores.push({
      tipo: "pos",
      texto: en
        ? `${input.dia} usually performs above your average (+${round((dayMult - 1) * 100)}% reach).`
        : `El ${input.dia} suele rendirte por encima del promedio (+${round((dayMult - 1) * 100)}% de alcance).`,
    });
  if (dayMult < 0.9 && input.dia)
    factores.push({
      tipo: "neg",
      texto: en
        ? `${input.dia} has historically performed below your average (${round((dayMult - 1) * 100)}% reach).`
        : `El ${input.dia} históricamente te rinde por debajo (${round((dayMult - 1) * 100)}% de alcance).`,
    });
  if (input.tieneCTA && ctaMult > 1.1)
    factores.push({
      tipo: "pos",
      texto: en
        ? `Your posts with a CTA get ${round((ctaMult - 1) * 100)}% more engagement.`
        : `Tus posts con CTA rinden ${round((ctaMult - 1) * 100)}% más engagement.`,
    });
  if (!input.tieneCTA && ctx.cta?.con?.avgER > ctx.cta?.sin?.avgER)
    factores.push({
      tipo: "neg",
      texto: en
        ? "Without a CTA you leave engagement on the table (you usually perform better with one)."
        : "Sin CTA dejas engagement sobre la mesa (con CTA sueles rendir más).",
    });
  if (fmtRow)
    factores.push({
      tipo: fmtRow.avgER >= baselineER ? "pos" : "neg",
      texto: en
        ? `Your ${FMT_EN[fmtLabel] || fmtLabel} get an average ER of ${fmtRow.avgER}%.`
        : `Los ${fmtLabel} te rinden un ER promedio de ${fmtRow.avgER}%.`,
    });

  return {
    estimatedReach: { low: round(midReach * 0.7), mid: round(midReach), high: round(midReach * 1.35) },
    estimatedER: Number(estER.toFixed(1)),
    reachScore,
    erScore,
    factores,
  };
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    encaje: { type: "number" },
    categoriaDetectada: { type: "string" },
    hookSugerido: { type: "string" },
    factoresPositivos: { type: "array", items: { type: "string" } },
    factoresRiesgo: { type: "array", items: { type: "string" } },
    sugerencias: { type: "array", items: { type: "string" } },
    ejemploGancho: { type: "string" },
  },
  required: ["encaje", "categoriaDetectada", "hookSugerido", "factoresPositivos", "factoresRiesgo", "sugerencias", "ejemploGancho"],
};

async function callModel(input, ctx, apiKey, lang = "es") {
  const client = new OpenAI({ apiKey });
  const cats = (ctx.categorias || []).map((c) => `${c.nombre} (ER ${c.avgER}%, lift ${c.lift > 0 ? "+" : ""}${c.lift}%)`);
  const hooks = (ctx.hooks || []).map((h) => `${h.nombre} (${h.lift > 0 ? "+" : ""}${h.lift}%)`);

  const system =
    "Eres un estratega de Instagram. Evalúas una idea de contenido ANTES de publicarla, " +
    "comparándola con lo que históricamente le funciona a ESTA cuenta. Respondes SOLO con el JSON pedido, en español.";
  const prompt = [
    `Idea a publicar: "${input.descripcion}"`,
    `Formato: ${input.formato}. ${input.tieneCTA ? "Incluye CTA." : "Sin CTA."}${input.dia ? ` Día: ${input.dia}.` : ""}${input.hora ? ` Hora: ${input.hora}.` : ""}`,
    "",
    `Engagement promedio de la cuenta: ${ctx.baselineER}%.`,
    cats.length ? "Categorías que le funcionan:\n- " + cats.join("\n- ") : "",
    hooks.length ? "Hooks que le funcionan:\n- " + hooks.join("\n- ") : "",
    ctx.recetaGanadora ? `Su receta ganadora: ${ctx.recetaGanadora}` : "",
    "",
    "TAREAS:",
    "1) 'encaje': 0-100, qué tan alineada está la idea con lo que a esta cuenta le funciona.",
    "2) 'categoriaDetectada' y 'hookSugerido': a qué categoría/hook de los suyos se parece o convendría.",
    "3) 'factoresPositivos' y 'factoresRiesgo': 2-4 cada uno, concretos a esta idea y cuenta.",
    "4) 'sugerencias': 2-4 mejoras accionables para subir su rendimiento esperado.",
    "5) 'ejemploGancho': primera frase con la que arrancaría el post/Reel aplicando su mejor hook.",
  ].filter(Boolean).join("\n");

  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: withLang(system, lang) },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_schema", json_schema: { name: "prediccion", strict: true, schema: SCHEMA } },
  });
  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error("El modelo no devolvió contenido.");
  return JSON.parse(content);
}

export async function predictPost(input, ctx, { apiKey, lang = "es" } = {}) {
  if (!input?.descripcion || input.descripcion.trim().length < 5) {
    return { ok: false, error: "Describe la idea de contenido (al menos una frase)." };
  }
  const h = heuristic(input, ctx, lang);

  let ai = null;
  if (apiKey) {
    try {
      ai = await callModel(input, ctx, apiKey, lang);
    } catch (err) {
      ai = { _error: err.message };
    }
  }

  const aiFit = ai && typeof ai.encaje === "number" ? clamp(ai.encaje, 0, 100) : null;
  // Score final: 45% ER esperado, 30% alcance esperado, 25% encaje IA (si hay).
  const score = aiFit != null
    ? round(0.45 * h.erScore + 0.3 * h.reachScore + 0.25 * aiFit)
    : round(0.6 * h.erScore + 0.4 * h.reachScore);

  const veredicto =
    lang === "en"
      ? score >= 80 ? "Very likely a hit — post it." :
        score >= 60 ? "Good potential — it performs better with tweaks." :
        score >= 40 ? "Doubtful — review it before posting." :
        "Low potential — rethink the idea."
      : score >= 80 ? "Muy probable acierto — publícalo." :
        score >= 60 ? "Buen potencial — con ajustes rinde más." :
        score >= 40 ? "Dudoso — revísalo antes de publicar." :
        "Bajo potencial — replantea la idea.";

  return {
    ok: true,
    score,
    veredicto,
    estimatedReach: h.estimatedReach,
    estimatedER: h.estimatedER,
    factores: h.factores,
    ai: ai && !ai._error ? ai : null,
    aiError: ai?._error || null,
  };
}
