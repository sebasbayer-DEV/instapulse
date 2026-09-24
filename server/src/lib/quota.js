// ============================================================
//  Topes diarios de uso por cuenta para todo lo que cuesta plata por
//  llamada: OpenAI (análisis, chat, guiones, propuestas, imágenes),
//  Deepgram (transcripción) y Apify (Viral Radar, posts externos).
//
//  - Se cuenta por cuenta de Instagram y por "bolsa" (tipo de gasto).
//  - Se reinicia a medianoche hora Colombia.
//  - Solo cuentan los pedidos que salieron bien (status < 400).
//  - Las cuentas de UNLIMITED_IG_USER_IDS (coma) no tienen tope.
//  - Cada tope se puede cambiar con QUOTA_<BOLSA> en el entorno
//    (ej. QUOTA_CHAT=100); 0 = sin tope para esa bolsa.
// ============================================================

import { loadJson, saveJson } from "./jsonStore.js";
import { langOf, tx } from "./lang.js";

export const BUCKETS = {
  analisis: { limit: 30, label: "análisis con IA", labelEn: "AI analyses" },
  transcripcion: { limit: 20, label: "transcripciones", labelEn: "transcriptions" },
  chat: { limit: 60, label: "mensajes al copiloto", labelEn: "copilot messages" },
  viral: { limit: 15, label: "búsquedas de Viral Radar", labelEn: "Viral Radar searches" },
  guiones: { limit: 30, label: "guiones y adaptaciones", labelEn: "scripts and adaptations" },
  propuestas: { limit: 40, label: "textos de propuestas con IA", labelEn: "AI proposal texts" },
  imagenes: { limit: 10, label: "fondos generados con IA", labelEn: "AI-generated backgrounds" },
};

const limitOf = (bucket) => {
  const env = process.env[`QUOTA_${bucket.toUpperCase()}`];
  const n = env === undefined || env === "" ? BUCKETS[bucket].limit : Number(env);
  return Number.isFinite(n) && n > 0 ? n : Infinity;
};

const unlimited = () =>
  new Set(
    String(process.env.UNLIMITED_IG_USER_IDS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }); // YYYY-MM-DD

function readUsage(igUserId) {
  const u = loadJson(igUserId, "quota.json", null);
  return u?.day === today() ? u : { day: today(), counts: {} };
}

/** Uso de hoy de una cuenta, por bolsa (para mostrarlo si hace falta). */
export function getUsage(igUserId) {
  const u = readUsage(igUserId);
  const free = unlimited().has(String(igUserId));
  return Object.fromEntries(
    Object.keys(BUCKETS).map((b) => [b, { used: u.counts[b] || 0, limit: free ? null : limitOf(b) === Infinity ? null : limitOf(b) }])
  );
}

/**
 * Middleware: frena con 429 si la cuenta ya gastó su tope de hoy en esa
 * bolsa. Va DESPUÉS de requireIgAuth (usa req.ig.igUserId ya verificado).
 * `when(req)` opcional: solo cuenta si devuelve true (ej. ?force=1).
 */
export function quota(bucket, { when } = {}) {
  return (req, res, next) => {
    const igUserId = req.ig?.igUserId;
    if (!igUserId || unlimited().has(String(igUserId)) || (when && !when(req))) return next();
    const limit = limitOf(bucket);
    if (limit === Infinity) return next();

    const used = readUsage(igUserId).counts[bucket] || 0;
    if (used >= limit) {
      const lang = langOf(req);
      return res.status(429).json({
        ok: false,
        error: {
          status: 429,
          type: "tope_diario",
          message: tx(
            lang,
            `Llegaste al tope de ${limit} ${BUCKETS[bucket].label} por hoy.`,
            `You've reached today's limit of ${limit} ${BUCKETS[bucket].labelEn}.`
          ),
          hint: tx(lang, "Se reinicia a medianoche (hora Colombia).", "It resets at midnight (Colombia time)."),
        },
      });
    }
    res.on("finish", () => {
      if (res.statusCode >= 400) return;
      const u = readUsage(igUserId); // releer: puede haber pedidos en paralelo
      u.counts[bucket] = (u.counts[bucket] || 0) + 1;
      saveJson(igUserId, "quota.json", u);
    });
    next();
  };
}
