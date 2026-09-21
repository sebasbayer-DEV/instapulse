// ============================================================
//  Transcripcion de Reels con Deepgram (Fase 3.5).
//  - Envia la media_url del video directamente a Deepgram
//    (sin descargar ni usar ffmpeg, sin limite de 25MB).
//  - Cachea cada transcripcion en disco para NO repetir el gasto,
//    aislada por cuenta: .cache/accounts/{igUserId}/transcripts/{mediaId}.json
// ============================================================

import fs from "fs";
import { accountCacheFile } from "./accountStore.js";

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
export async function transcribeMedia({ igUserId, mediaId, mediaUrl, apiKey, force = false }) {
  if (!force) {
    const hit = getCachedTranscript(igUserId, mediaId);
    if (hit) return { ...hit, cached: true };
  }

  if (!apiKey) {
    return { mediaId, transcript: "", error: "Falta DEEPGRAM_API_KEY en el .env.", cached: false };
  }
  if (!mediaUrl) {
    return { mediaId, transcript: "", error: "Este media no tiene media_url (¿es imagen?).", cached: false };
  }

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
      return {
        mediaId,
        transcript: "",
        error: body.err_msg || body.error || body.reason || `Deepgram HTTP ${res.status}`,
        cached: false,
      };
    }

    const alt = body?.results?.channels?.[0]?.alternatives?.[0];
    const data = {
      mediaId,
      transcript: alt?.transcript || "",
      confidence: alt?.confidence ?? null,
      duration: body?.metadata?.duration ?? null,
      transcribedAt: new Date().toISOString(),
    };
    saveTranscript(igUserId, mediaId, data); // cache en disco
    return { ...data, cached: false };
  } catch (err) {
    return { mediaId, transcript: "", error: `Fallo de red con Deepgram: ${err.message}`, cached: false };
  }
}

/**
 * Transcribe una lista de Reels con concurrencia limitada (para no saturar).
 * Solo procesa REELS/VIDEO con media_url; el resto se ignora.
 */
export async function transcribeMediaBatch(igUserId, mediaList, apiKey, { concurrency = 3, force = false } = {}) {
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
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker));
  return results;
}
