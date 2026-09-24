// ============================================================
//  Transcripcion de Reels con Deepgram (Fase 3.5).
//  - Envia la media_url del video directamente a Deepgram
//    (sin descargar ni usar ffmpeg, sin limite de 25MB).
//  - Cachea cada transcripcion en disco para NO repetir el gasto,
//    aislada por cuenta: .cache/accounts/{igUserId}/transcripts/{mediaId}.json
// ============================================================

import fs from "fs";
import OpenAI from "openai";
import { accountCacheFile } from "./accountStore.js";

// ------------------------------------------------------------
//  Plan B cuando el video no se puede transcribir (sin voz, solo musica,
//  o Deepgram falla): la IA lee el copy y mira la portada del Reel para
//  deducir de que trata. Se guarda como visualSummary junto al transcript.
// ------------------------------------------------------------
const VISUAL_MODEL = process.env.AI_VISUAL_MODEL || "gpt-4o-mini";
const MIN_WORDS = 6; // menos que esto es musica/ruido, no un guion

const words = (t) => (t || "").trim().split(/\s+/).filter(Boolean).length;

async function describeVisual({ caption, imageUrl, apiKey, lang = "es" }) {
  if (!apiKey || (!caption && !imageUrl)) return null;
  const client = new OpenAI({ apiKey });
  const content = [
    {
      type: "text",
      text:
        "Este Reel de Instagram no tiene voz transcribible. Con el copy y la portada, describe en 2-3 frases " +
        (lang === "en" ? "EN INGLÉS (write the description in English) " : "en español ") +
        "de qué trata el video: tema, formato (tutorial, humor, opinión, detrás de cámaras, producto, etc.) y el gancho " +
        "visual o de texto que se ve. No inventes datos que no se vean.\n\n" +
        `Copy: "${(caption || "(sin copy)").replace(/\s+/g, " ").slice(0, 800)}"`,
    },
  ];
  if (imageUrl) content.push({ type: "image_url", image_url: { url: imageUrl, detail: "low" } });
  try {
    const res = await client.chat.completions.create({ model: VISUAL_MODEL, messages: [{ role: "user", content }], max_tokens: 220 });
    return res.choices?.[0]?.message?.content?.trim() || null;
  } catch (err) {
    console.error("[transcribe] descripción visual falló:", err.message);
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
  if (t.visualSummary) return `[Video sin voz transcribible — descripción por copy y portada] ${t.visualSummary}`;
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
export async function transcribeMedia({ igUserId, mediaId, mediaUrl, apiKey, force = false, caption = "", thumbnailUrl = null, openaiKey = null, lang = "es" }) {
  const withVisual = async (data) => {
    if (words(data.transcript) >= MIN_WORDS || data.visualSummary || !openaiKey) return data;
    const visualSummary = await describeVisual({ caption, imageUrl: thumbnailUrl, apiKey: openaiKey, lang });
    return visualSummary ? { ...data, visualSummary, visualLang: lang, visualAt: new Date().toISOString() } : data;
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
    dgError = `Fallo de red con Deepgram: ${err.message}`;
    data = { mediaId, transcript: "", transcribedAt: new Date().toISOString(), deepgramError: dgError };
  }

  data = await withVisual(data);
  // Con error de Deepgram y sin plan B no se guarda: se reintenta la proxima vez.
  if (dgError && !data.visualSummary) return { mediaId, transcript: "", error: dgError, cached: false };
  saveTranscript(igUserId, mediaId, data); // cache en disco
  return { ...data, transcript: transcriptText(data), cached: false };
}

/**
 * Transcribe una lista de Reels con concurrencia limitada (para no saturar).
 * Solo procesa REELS/VIDEO con media_url; el resto se ignora.
 */
export async function transcribeMediaBatch(igUserId, mediaList, apiKey, { concurrency = 3, force = false, openaiKey = null, lang = "es" } = {}) {
  const targets = mediaList.filter(
    (m) => m.mediaUrl && (m.mediaProductType === "REELS" || m.mediaType === "VIDEO")
  );

  const results = {};
  let idx = 0;

  async function worker() {
    while (idx < targets.length) {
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
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker));
  return results;
}
