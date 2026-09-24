// ============================================================
//  VIRAL RADAR — Dashboard de tendencias.
//
//  Agrupa los videos de una busqueda en clusteres semanticos y marca los
//  que estan fuertes AFUERA pero flojos en español. Ese flag es la
//  oportunidad real: llegar a un tema antes de que lo traiga todo el mundo.
//
//  El agrupado usa las etiquetas `tema` que fit.js ya genero (gratis, sin
//  llamada extra) y una sola pasada del modelo para fusionar las que dicen
//  lo mismo con otras palabras. Las metricas del cluster se calculan en
//  codigo, NO se le preguntan al modelo: los numeros no se alucinan.
// ============================================================

import OpenAI from "openai";
import { LANG_LABEL } from "./translate.js";
import { withLang } from "../lang.js";

const MODEL = process.env.VIRAL_TRENDS_MODEL || "gpt-4o-mini";

// Un cluster necesita masa para ser tendencia y no anecdota.
const MIN_VIDEOS = Number(process.env.VIRAL_TREND_MIN_VIDEOS || 3);
// Si menos de este porcentaje de los videos del cluster salio de busquedas
// en español, el tema todavia no llego a LATAM.
const ES_SHARE_THRESHOLD = 0.2;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    clusters: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          nombre: { type: "string" },
          descripcion: { type: "string" },
          temas: { type: "array", items: { type: "string" } },
        },
        required: ["nombre", "descripcion", "temas"],
      },
    },
  },
  required: ["clusters"],
};

// Fallback sin IA: cada `tema` distinto es su propio cluster. Peor agrupado
// (queda "trabajo remoto" separado de "home office") pero funcional.
function naiveClusters(items) {
  const byTema = new Map();
  for (const it of items) {
    const t = (it.tema || it.queryTerm || "otros").toLowerCase().trim();
    if (!byTema.has(t)) byTema.set(t, []);
    byTema.get(t).push(it);
  }
  return [...byTema.entries()].map(([nombre, list]) => ({
    nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1),
    descripcion: "",
    items: list,
  }));
}

async function llmClusters(items, apiKey, lang = "es") {
  const temas = [...new Set(items.map((it) => (it.tema || "").trim()).filter(Boolean))];
  if (temas.length < 3) return null;

  const client = new OpenAI({ apiKey });
  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content: withLang(
          "Agrupas etiquetas de tema de videos virales en clusteres semanticos. " +
            "Dos etiquetas que hablan de lo mismo con otras palabras (o en otro idioma) van al MISMO cluster. " +
            "Cada etiqueta va a exactamente un cluster y ninguna se pierde. " +
            (lang === "en" ? "Cluster names go in English, 2-4 words. " : "Los nombres de cluster van en español, 2-4 palabras. ") +
            "Respondes solo con el JSON pedido." +
            (lang === "en" ? " 'temas' must be the EXACT labels from the list, untranslated." : ""),
          lang
        ),
      },
      {
        role: "user",
        content: [
          "ETIQUETAS DE TEMA:",
          ...temas.map((t) => `- ${t}`),
          "",
          `Agrupalas en entre 3 y ${Math.min(10, Math.ceil(temas.length / 2))} clusteres.`,
          "'descripcion': una linea sobre de que trata el cluster.",
          "'temas': las etiquetas EXACTAS de la lista que caen en ese cluster.",
        ].join("\n"),
      },
    ],
    response_format: { type: "json_schema", json_schema: { name: "clusters_tendencias", strict: true, schema: SCHEMA } },
  });

  const content = res.choices?.[0]?.message?.content;
  if (!content) return null;
  const clusters = JSON.parse(content).clusters || [];

  // Reparto de items segun el mapa tema -> cluster, con bolsa para huerfanos.
  const temaToCluster = new Map();
  clusters.forEach((c, idx) => c.temas.forEach((t) => temaToCluster.set(t.trim().toLowerCase(), idx)));

  const buckets = clusters.map((c) => ({ nombre: c.nombre, descripcion: c.descripcion, items: [] }));
  const huerfanos = [];
  for (const it of items) {
    const idx = temaToCluster.get((it.tema || "").trim().toLowerCase());
    if (idx == null || !buckets[idx]) huerfanos.push(it);
    else buckets[idx].items.push(it);
  }
  if (huerfanos.length)
    buckets.push(
      lang === "en"
        ? { nombre: "Other", descripcion: "Loose topics with no clear group.", items: huerfanos }
        : { nombre: "Otros", descripcion: "Temas sueltos sin grupo claro.", items: huerfanos }
    );

  return buckets;
}

// Metricas de un cluster: todo calculado en codigo.
function summarize(cluster) {
  const items = cluster.items;
  const totalViews = items.reduce((s, i) => s + i.views, 0);

  // Se cuenta el idioma REAL del video (detectado sobre su texto), no el de
  // la consulta que lo encontro: un hashtag como #ai es global y devuelve
  // videos en arabe, indonesio o turco desde una busqueda "en español".
  // Confundirlos daba por "ya explotado en español" algo que no lo estaba.
  const langCount = {};
  for (const i of items) {
    const l = i.videoLang || i.queryLang;
    langCount[l] = (langCount[l] || 0) + 1;
  }

  const esVideos = langCount.es || 0;
  const esShare = items.length ? esVideos / items.length : 0;
  const avgVelocity = Math.round(
    items.reduce((s, i) => s + (i.velocity || 0), 0) / Math.max(items.length, 1)
  );
  const avgFit = Math.round(
    items.reduce((s, i) => s + (i.fitScore ?? 0), 0) / Math.max(items.length, 1)
  );

  // El flag: masa suficiente + casi nada en español. Si el cluster tiene 3
  // videos y ninguno vino de una busqueda en español, es una oportunidad;
  // si la mitad ya es en español, el tema ya llego y llegas tarde.
  const noExplotaEnEspanol =
    items.length >= MIN_VIDEOS && esShare < ES_SHARE_THRESHOLD && totalViews >= 5_000_000;

  return {
    nombre: cluster.nombre,
    descripcion: cluster.descripcion || "",
    videos: items.length,
    totalViews,
    avgVelocity,
    avgFit,
    esShare: Number(esShare.toFixed(2)),
    idiomas: Object.entries(langCount)
      .sort((a, b) => b[1] - a[1])
      .map(([code, n]) => ({ code, label: LANG_LABEL[code] || code, n })),
    noExplotaEnEspanol,
    topVideoIds: [...items].sort((a, b) => b.score - a.score).slice(0, 4).map((i) => i.id),
  };
}

/**
 * Construye el dashboard de tendencias de una busqueda.
 * @returns {Promise<{ clusters:Array, generatedAt:string, degraded:boolean }>}
 */
export async function buildTrends(items, { apiKey, lang = "es" } = {}) {
  if (!items.length) return { clusters: [], generatedAt: new Date().toISOString(), degraded: false };

  let buckets = null;
  let degraded = true;
  if (apiKey) {
    try {
      buckets = await llmClusters(items, apiKey, lang);
      degraded = !buckets;
    } catch (err) {
      console.error("[viral/trends] clustering con IA fallo, se agrupa por etiqueta:", err.message);
    }
  }
  if (!buckets) buckets = naiveClusters(items);

  const clusters = buckets
    .filter((c) => c.items.length > 0)
    .map(summarize)
    // Primero las oportunidades (fuerte afuera, flojo en español), despues
    // por volumen.
    .sort((a, b) => Number(b.noExplotaEnEspanol) - Number(a.noExplotaEnEspanol) || b.totalViews - a.totalViews);

  return { clusters, generatedAt: new Date().toISOString(), degraded };
}
