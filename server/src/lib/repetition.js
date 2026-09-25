// ============================================================
//  "Te estas repitiendo": que tan parecidos son tus Reels recientes entre si.
//
//  Cada transcripcion (y su arranque, las primeras ~20 palabras) se convierte
//  en un embedding con OpenAI y se compara con los 8 Reels anteriores. Un
//  Reel "repite" si se parece demasiado a alguno de ellos: misma idea, o
//  mismo arranque. Se mide que parte de tus Reels recientes repite, contra la
//  misma proporcion en tus Reels anteriores.
//
//  Corre dentro del analisis con IA (no en cada carga del dashboard). Los
//  embeddings se guardan por Reel: cada video se paga una sola vez (y son
//  centavos). El resultado queda en repetition.json para el indice de salud.
//  Umbrales iniciales: calibrar con cuentas reales.
// ============================================================

import fs from "fs";
import { createHash } from "crypto";
import OpenAI from "openai";
import { accountCacheFile } from "./accountStore.js";
import { getCachedTranscript } from "./transcribe.js";

const MODEL = process.env.AI_EMBEDDING_MODEL || "text-embedding-3-small";
const DIMS = 256; // de sobra para comparar ideas y liviano para guardar
const MIN_WORDS = 15; // menos que esto no alcanza para comparar ideas
const HOOK_WORDS = 20;
const LOOKBACK = 8; // cada Reel se compara con los 8 anteriores
const RECENT_DAYS = 30;
export const REPETITION = {
  ideaSim: 0.8, // desde aca, dos Reels cuentan practicamente la misma idea
  hookSim: 0.85, // desde aca, arrancan practicamente igual
};

const embFile = (igUserId) => accountCacheFile(igUserId, "embeddings.json");
const resultFile = (igUserId) => accountCacheFile(igUserId, "repetition.json");
const hashOf = (t) => createHash("sha1").update(t).digest("hex").slice(0, 16);
const readJson = (f, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return fallback;
  }
};

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function getCachedRepetition(igUserId) {
  return readJson(resultFile(igUserId), null);
}

/**
 * Calcula y guarda la repeticion de los Reels de `media` (necesitan estar transcritos).
 * @returns el resultado, o { ok: false, reason } si no hay suficientes Reels con voz.
 */
export async function computeRepetition(igUserId, media, { apiKey, signal } = {}) {
  const reels = media
    .filter((m) => m.mediaProductType === "REELS" || m.mediaType === "VIDEO")
    .map((m) => ({ id: m.id, t: new Date(m.timestamp).getTime(), text: (getCachedTranscript(igUserId, m.id)?.transcript || "").trim() }))
    .filter((r) => r.text.split(/\s+/).length >= MIN_WORDS)
    .sort((a, b) => a.t - b.t);
  if (reels.length < 6) {
    const out = { ok: false, reason: "pocos_reels_con_voz", reels: reels.length, generatedAt: new Date().toISOString() };
    fs.writeFileSync(resultFile(igUserId), JSON.stringify(out, null, 2));
    return out;
  }

  // Embeddings: se reusan los guardados si la transcripcion no cambio.
  const cache = readJson(embFile(igUserId), {});
  const hookOf = (text) => text.split(/\s+/).slice(0, HOOK_WORDS).join(" ");
  const missing = reels.filter((r) => cache[r.id]?.hash !== hashOf(r.text));
  if (missing.length) {
    const client = new OpenAI({ apiKey });
    const input = missing.flatMap((r) => [r.text.slice(0, 4000), hookOf(r.text)]);
    const res = await client.embeddings.create({ model: MODEL, input, dimensions: DIMS }, { signal });
    missing.forEach((r, i) => {
      cache[r.id] = { hash: hashOf(r.text), idea: res.data[2 * i].embedding, hook: res.data[2 * i + 1].embedding };
    });
    fs.writeFileSync(embFile(igUserId), JSON.stringify(cache));
  }

  // Cada Reel contra los LOOKBACK anteriores: el mas parecido.
  const perReel = reels.map((r, i) => {
    let idea = { sim: 0, id: null };
    let hook = { sim: 0, id: null };
    for (let j = Math.max(0, i - LOOKBACK); j < i; j++) {
      const other = reels[j];
      const si = cosine(cache[r.id].idea, cache[other.id].idea);
      const sh = cosine(cache[r.id].hook, cache[other.id].hook);
      if (si > idea.sim) idea = { sim: si, id: other.id };
      if (sh > hook.sim) hook = { sim: sh, id: other.id };
    }
    return {
      id: r.id,
      t: r.t,
      ideaSim: Number(idea.sim.toFixed(3)),
      ideaLike: idea.id,
      hookSim: Number(hook.sim.toFixed(3)),
      hookLike: hook.id,
      repeatsIdea: i > 0 && idea.sim >= REPETITION.ideaSim,
      repeatsHook: i > 0 && hook.sim >= REPETITION.hookSim,
    };
  });

  const cutoff = Date.now() - RECENT_DAYS * 86400000;
  let recent = perReel.filter((r) => r.t >= cutoff);
  if (recent.length < 4) recent = perReel.slice(-4);
  const recentIds = new Set(recent.map((r) => r.id));
  const base = perReel.slice(1).filter((r) => !recentIds.has(r.id)); // el primero no tiene con que compararse
  const share = (list, key) => (list.length ? list.filter((r) => r[key]).length / list.length : null);

  const out = {
    ok: true,
    generatedAt: new Date().toISOString(),
    model: MODEL,
    reels: reels.length,
    recentReels: recent.length,
    baseReels: base.length,
    recentIdeaShare: share(recent, "repeatsIdea"),
    baseIdeaShare: share(base, "repeatsIdea"),
    recentHookShare: share(recent, "repeatsHook"),
    baseHookShare: share(base, "repeatsHook"),
    // Pares recientes casi iguales (evidencia para mostrar y para la IA).
    pairs: recent
      .filter((r) => r.repeatsIdea || r.repeatsHook)
      .map((r) => ({ id: r.id, like: r.repeatsIdea ? r.ideaLike : r.hookLike, kind: r.repeatsIdea ? "idea" : "hook", sim: r.repeatsIdea ? r.ideaSim : r.hookSim })),
    perReel: perReel.map(({ t, ...r }) => r),
  };
  fs.writeFileSync(resultFile(igUserId), JSON.stringify(out, null, 2));
  return out;
}
