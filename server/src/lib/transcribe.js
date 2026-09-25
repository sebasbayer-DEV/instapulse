// ============================================================
//  Transcripcion de Reels con Deepgram (Fase 3.5).
//  - Envia la media_url del video directamente a Deepgram
//    (sin descargar ni usar ffmpeg, sin limite de 25MB).
//  - Cachea cada transcripcion en disco para NO repetir el gasto,
//    aislada por cuenta: .cache/accounts/{igUserId}/transcripts/{mediaId}.json
// ============================================================

import fs from "fs";
import os from "os";
import path from "path";
import { spawn } from "child_process";
import OpenAI from "openai";
import ffmpegPath from "ffmpeg-static";
import { accountCacheFile } from "./accountStore.js";

// ------------------------------------------------------------
//  Plan B cuando el video no se puede transcribir (sin voz, solo musica,
//  o Deepgram falla): se sacan pantallazos del video y la IA los mira junto
//  con el copy para deducir de que trata (texto en pantalla, escenas,
//  producto...). Si no se pueden sacar, se usa solo la portada.
//  Se guarda como visualSummary junto al transcript.
// ------------------------------------------------------------
const VISUAL_MODEL = process.env.AI_VISUAL_MODEL || "gpt-4o-mini";
const MIN_WORDS = 6; // menos que esto es musica/ruido, no un guion
const FRAME_COUNT = 5; // un pantallazo cada FRAME_EVERY segundos desde el inicio
const FRAME_EVERY = 5;

const words = (t) => (t || "").trim().split(/\s+/).filter(Boolean).length;

/**
 * Saca hasta FRAME_COUNT pantallazos del video (0s, 5s, 10s...) leyendo la
 * URL directo con ffmpeg, sin descargar el archivo completo.
 * @returns data URLs jpeg; [] si ffmpeg falla o el video no se puede leer.
 */
export async function extractFrames(mediaUrl, { signal } = {}) {
  if (!ffmpegPath || !mediaUrl) return [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cp-frames-"));
  try {
    await new Promise((resolve, reject) => {
      const proc = spawn(ffmpegPath, [
        "-v", "error",
        "-t", String(FRAME_COUNT * FRAME_EVERY),
        "-i", mediaUrl,
        "-vf", `fps=1/${FRAME_EVERY},scale=512:-2`,
        "-frames:v", String(FRAME_COUNT),
        "-q:v", "6",
        path.join(dir, "f%02d.jpg"),
      ]);
      const kill = () => proc.kill("SIGKILL");
      const timer = setTimeout(kill, 45000);
      signal?.addEventListener("abort", kill, { once: true });
      proc.on("error", reject);
      proc.on("close", (code) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", kill);
        code === 0 ? resolve() : reject(new Error(`ffmpeg salió con código ${code}`));
      });
    });
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".jpg"))
      .sort()
      .map((f) => `data:image/jpeg;base64,${fs.readFileSync(path.join(dir, f)).toString("base64")}`);
  } catch (err) {
    if (!signal?.aborted) console.error("[transcribe] no se pudieron sacar pantallazos:", err.message);
    return [];
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function describeVisual({ caption, mediaUrl, imageUrl, apiKey, lang = "es", signal }) {
  if (!apiKey) return null;
  const frames = await extractFrames(mediaUrl, { signal });
  if (signal?.aborted) return null;
  const images = frames.length ? frames : imageUrl ? [imageUrl] : [];
  if (!caption && !images.length) return null;
  const source = frames.length ? "frames" : "cover";
  const client = new OpenAI({ apiKey });
  const what = frames.length
    ? `${frames.length} pantallazos del video en orden (uno cada ${FRAME_EVERY} segundos desde el inicio)`
    : "la portada";
  const content = [
    {
      type: "text",
      text:
        `Este Reel de Instagram no tiene voz transcribible. Con el copy y ${what}, describe en 2-4 frases ` +
        (lang === "en" ? "EN INGLÉS (write the description in English) " : "en español ") +
        "de qué trata el video: tema, formato (tutorial, humor, opinión, detrás de cámaras, producto, etc.), " +
        "el texto que aparece en pantalla y el gancho del inicio. No inventes datos que no se vean.\n\n" +
        `Copy: "${(caption || "(sin copy)").replace(/\s+/g, " ").slice(0, 800)}"`,
    },
    ...images.map((url) => ({ type: "image_url", image_url: { url, detail: "low" } })),
  ];
  try {
    const res = await client.chat.completions.create(
      { model: VISUAL_MODEL, messages: [{ role: "user", content }], max_tokens: 260 },
      { signal }
    );
    const summary = res.choices?.[0]?.message?.content?.trim();
    return summary ? { summary, source } : null;
  } catch (err) {
    if (!signal?.aborted) console.error("[transcribe] descripción visual falló:", err.message);
    return null;
  }
}

/**
 * Texto que representa al video para los análisis: la transcripción si hay
 * voz, si no la descripción visual (marcada, para que la IA sepa el origen).
 */
export function transcriptText(t) {
  if (!t) return "";
  if (words(t.transcript) >= MIN_WORDS) return t.transcript;
  if (t.visualSummary) {
    const origen = t.visualSource === "frames" ? "pantallazos del video" : "portada";
    return `[Video sin voz transcribible — descripción por copy y ${origen}] ${t.visualSummary}`;
  }
  return t.transcript || "";
}

const DG_ENDPOINT =
  "https://api.deepgram.com/v1/listen?language=es&model=nova-2&smart_format=true&punctuate=true";

// Variante de bajo nivel, reutilizable: transcribe CUALQUIER url de audio/video.
// La usa Viral Radar, donde el video puede estar en cualquier idioma y hay que
// dejar que Deepgram lo detecte en vez de forzar español.
// @returns { transcript, confidence, duration, language, error? }
export async function deepgramTranscribe(mediaUrl, apiKey, { language, detectLanguage = false } = {}) {
  if (!apiKey) return { transcript: "", error: "Falta DEEPGRAM_API_KEY en el .env." };
  if (!mediaUrl) return { transcript: "", error: "No hay URL de video para transcribir." };

  const qs = new URLSearchParams({ model: "nova-2", smart_format: "true", punctuate: "true" });
  if (detectLanguage) qs.set("detect_language", "true");
  else qs.set("language", language || "es");

  try {
    const res = await fetch(`https://api.deepgram.com/v1/listen?${qs}`, {
      method: "POST",
      headers: { Authorization: `Token ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url: mediaUrl }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.err_code || body.error) {
      return { transcript: "", error: body.err_msg || body.error || body.reason || `Deepgram HTTP ${res.status}` };
    }
    const channel = body?.results?.channels?.[0];
    const alt = channel?.alternatives?.[0];
    return {
      transcript: alt?.transcript || "",
      confidence: alt?.confidence ?? null,
      duration: body?.metadata?.duration ?? null,
      language: channel?.detected_language || language || "es",
    };
  } catch (err) {
    return { transcript: "", error: `Fallo de red con Deepgram: ${err.message}` };
  }
}

// Lee la transcripcion cacheada de un media, o null si no existe.
export function getCachedTranscript(igUserId, mediaId) {
  try {
    const raw = fs.readFileSync(accountCacheFile(igUserId, "transcripts", `${mediaId}.json`), "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Cuando se corrio por ultima vez la transcripcion masiva de la cuenta.
export function getTranscribeMeta(igUserId) {
  try {
    return JSON.parse(fs.readFileSync(accountCacheFile(igUserId, "transcribe-meta.json"), "utf8"));
  } catch {
    return null;
  }
}

export function saveTranscribeMeta(igUserId, meta) {
  fs.writeFileSync(accountCacheFile(igUserId, "transcribe-meta.json"), JSON.stringify(meta, null, 2));
}

function saveTranscript(igUserId, mediaId, data) {
  fs.writeFileSync(accountCacheFile(igUserId, "transcripts", `${mediaId}.json`), JSON.stringify(data, null, 2));
}

/**
 * Transcribe un Reel. Si ya esta en cache, la devuelve sin llamar a Deepgram.
 * @returns { mediaId, transcript, confidence, duration, cached, error? }
 */
export async function transcribeMedia({ igUserId, mediaId, mediaUrl, apiKey, force = false, caption = "", thumbnailUrl = null, openaiKey = null, lang = "es", signal }) {
  const withVisual = async (data) => {
    if (words(data.transcript) >= MIN_WORDS || !openaiKey) return data;
    // Ya descrito: con pantallazos, o solo portada porque no se pudieron sacar.
    // Las descripciones viejas (sin visualSource, solo portada) se rehacen una vez.
    if (data.visualSummary && data.visualSource) return data;
    const visual = await describeVisual({ caption, mediaUrl, imageUrl: thumbnailUrl, apiKey: openaiKey, lang, signal });
    if (!visual) return data.visualSummary ? { ...data, visualSource: "cover" } : data;
    return { ...data, visualSummary: visual.summary, visualSource: visual.source, visualLang: lang, visualAt: new Date().toISOString() };
  };

  if (!force) {
    const hit = getCachedTranscript(igUserId, mediaId);
    if (hit) {
      // Transcripciones viejas que quedaron vacias (musica): se completan con
      // la descripcion visual sin volver a pagar Deepgram.
      const upgraded = await withVisual(hit);
      if (upgraded !== hit) saveTranscript(igUserId, mediaId, upgraded);
      return { ...upgraded, transcript: transcriptText(upgraded), cached: true };
    }
  }
  if (!apiKey) {
    return { mediaId, transcript: "", error: "Falta DEEPGRAM_API_KEY en el .env.", cached: false };
  }
  if (!mediaUrl) {
    return { mediaId, transcript: "", error: "Este media no tiene media_url (¿es imagen?).", cached: false };
  }
  let data;
  let dgError = null;
  try {
    const res = await fetch(DG_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url: mediaUrl }),
      signal,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.err_code || body.error) {
      dgError = body.err_msg || body.error || body.reason || `Deepgram HTTP ${res.status}`;
      data = { mediaId, transcript: "", transcribedAt: new Date().toISOString(), deepgramError: dgError };
    } else {
      const alt = body?.results?.channels?.[0]?.alternatives?.[0];
      data = {
        mediaId,
        transcript: alt?.transcript || "",
        confidence: alt?.confidence ?? null,
        duration: body?.metadata?.duration ?? null,
        transcribedAt: new Date().toISOString(),
      };
    }
  } catch (err) {
    if (signal?.aborted) return { mediaId, transcript: "", error: "Detenido.", cached: false };
    dgError = `Fallo de red con Deepgram: ${err.message}`;
    data = { mediaId, transcript: "", transcribedAt: new Date().toISOString(), deepgramError: dgError };
  }

  data = await withVisual(data);
  if (signal?.aborted) return { mediaId, transcript: "", error: "Detenido.", cached: false };
  // Con error de Deepgram y sin plan B no se guarda: se reintenta la proxima vez.
  if (dgError && !data.visualSummary) return { mediaId, transcript: "", error: dgError, cached: false };
  saveTranscript(igUserId, mediaId, data); // cache en disco
  return { ...data, transcript: transcriptText(data), cached: false };
}

/**
 * Transcribe una lista de Reels con concurrencia limitada (para no saturar).
 * Solo procesa REELS/VIDEO con media_url; el resto se ignora.
 */
export async function transcribeMediaBatch(igUserId, mediaList, apiKey, { concurrency = 3, force = false, openaiKey = null, lang = "es", signal } = {}) {
  const targets = mediaList.filter(
    (m) => m.mediaUrl && (m.mediaProductType === "REELS" || m.mediaType === "VIDEO")
  );

  const results = {};
  let idx = 0;

  async function worker() {
    while (idx < targets.length && !signal?.aborted) {
      const m = targets[idx++];
      results[m.id] = await transcribeMedia({
        igUserId,
        mediaId: m.id,
        mediaUrl: m.mediaUrl,
        apiKey,
        force,
        caption: m.caption,
        thumbnailUrl: m.thumbnailUrl,
        openaiKey,
        lang,
        signal,
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker));
  return results;
}
