// ============================================================
//  MODULO 2 — Proveedor de metricas de publicaciones EXTERNAS
//  (posts/reels/videos de cuentas que no son del usuario).
//
//  Redes soportadas: Instagram y TikTok (via actores de Apify).
//
//  HONESTIDAD SOBRE LIMITACIONES:
//   - Instagram: likes, comentarios y views son publicos. El alcance y
//     los guardados son privados del dueño — ningun proveedor legitimo
//     puede dartelos.
//   - TikTok: expone publicamente likes, comentarios, views, compartidos
//     y guardados. El alcance sigue siendo privado.
//   - El ER de cuentas ajenas se ESTIMA: (likes + comentarios) / seguidores.
//
//  Implementaciones:
//   - "manual": el usuario tipea las metricas visibles a mano. SIEMPRE
//     disponible; fallback y proveedor por defecto.
//   - "apify": scraping gestionado por un tercero (fuera de este servidor).
//     Se activa con APIFY_TOKEN y EXTERNAL_POST_PROVIDER=apify en .env.
//  NUNCA scrapeamos las redes directo desde este servidor.
// ============================================================

// OJO: se lee de forma diferida (funcion, no const de modulo) porque los
// imports de ES modules se evaluan ANTES de dotenv.config() en index.js —
// una const aqui congelaria "manual" aunque .env diga apify.
const getActiveProvider = () => process.env.EXTERNAL_POST_PROVIDER || "manual";

// Actores de Apify (se pueden pisar por env si el usuario rento otros).
const IG_ACTOR = () => process.env.APIFY_IG_ACTOR || "apify~instagram-scraper";
const TIKTOK_ACTOR = () => process.env.APIFY_TIKTOK_ACTOR || "clockworks~tiktok-scraper";

/** Valida y normaliza una URL de post/reel de Instagram. Devuelve null si no lo es. */
export function parseInstagramUrl(url) {
  try {
    const u = new URL(String(url));
    if (!/(^|\.)instagram\.com$/.test(u.hostname)) return null;
    const m = u.pathname.match(/^\/(?:reel|p|tv)\/([A-Za-z0-9_-]+)/);
    if (!m) return null;
    return {
      network: "instagram",
      shortcode: m[1],
      type: u.pathname.startsWith("/reel") ? "reel" : "post",
      cleanUrl: `https://www.instagram.com${u.pathname.split("/").slice(0, 3).join("/")}/`,
    };
  } catch {
    return null;
  }
}

/** Valida una URL de video/foto de TikTok (larga o corta). Devuelve null si no lo es. */
export function parseTikTokUrl(url) {
  try {
    const u = new URL(String(url));
    if (!/(^|\.)tiktok\.com$/.test(u.hostname)) return null;
    // Forma larga: tiktok.com/@usuario/video/123 (o /photo/123)
    const m = u.pathname.match(/^\/@([A-Za-z0-9_.]+)\/(video|photo)\/(\d+)/);
    if (m) {
      return {
        network: "tiktok",
        username: m[1],
        type: m[2] === "photo" ? "post" : "video",
        cleanUrl: `https://www.tiktok.com/@${m[1]}/${m[2]}/${m[3]}`,
      };
    }
    // Formas cortas: vm.tiktok.com/XXX o tiktok.com/t/XXX — el actor las resuelve
    if (/^vm\./.test(u.hostname) || u.pathname.startsWith("/t/")) {
      return { network: "tiktok", username: null, type: "video", cleanUrl: String(url) };
    }
    return null;
  } catch {
    return null;
  }
}

/** Detecta la red de una URL externa (o null si no es soportada). */
export function parseExternalUrl(url) {
  return parseInstagramUrl(url) || parseTikTokUrl(url);
}

// --- Proveedor manual (fallback, siempre disponible) ---
async function manualProvider({ url, type, metrics, accountName }) {
  const parsed = parseExternalUrl(url);
  if (!parsed) {
    const err = new Error("La URL no parece de Instagram ni de TikTok (esperado: instagram.com/p/..., instagram.com/reel/... o tiktok.com/@usuario/video/...).");
    err.status = 400;
    throw err;
  }
  return {
    url: parsed.cleanUrl,
    network: parsed.network,
    type: type || parsed.type,
    accountName: accountName || parsed.username || null,
    metrics: {
      likes: Number(metrics?.likes) || 0,
      comments: Number(metrics?.comments) || 0,
      views: Number(metrics?.views) || 0,
    },
    addedManually: true,
    fetchedAt: new Date().toISOString(),
  };
}

// --- Infraestructura Apify compartida ---

// Llamada sincrónica generica a un actor de Apify.
// Exportada: Viral Radar (services/viralDiscovery.js) corre otros actores
// con la misma mecanica — un solo lugar donde vive el timeout y el manejo
// de error de Apify.
export async function runApify(actorId, input, { timeoutSec = 90 } = {}) {
  const token = process.env.APIFY_TOKEN;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), (timeoutSec + 10) * 1000); // los actores tardan 20-60s
  try {
    const run = await fetch(
      `https://api.apify.com/v2/acts/${actorId}/run-sync-get-dataset-items?token=${token}&timeout=${timeoutSec}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: controller.signal,
      }
    );
    if (!run.ok) {
      const body = await run.text().catch(() => "");
      // 600 y no 200: los errores utiles de Apify (cuanto credito queda,
      // que campo del input esta mal) vienen despues del preambulo JSON y
      // con 200 caracteres se cortaban justo antes del dato que importa.
      const err = new Error(`Apify (${actorId}) respondió ${run.status}: ${body.slice(0, 600)}`);
      err.status = 502;
      throw err;
    }
    const items = await run.json();
    return Array.isArray(items) ? items : [];
  } finally {
    clearTimeout(timer);
  }
}

export function requireToken() {
  if (!process.env.APIFY_TOKEN) {
    const err = new Error("El proveedor Apify no está configurado (falta APIFY_TOKEN en .env). Usa el modo manual.");
    err.status = 501;
    throw err;
  }
}

const erEstimate = (likes, comments, followers) =>
  followers ? Number((((likes + comments) / followers) * 100).toFixed(2)) : null;

// Descarga la miniatura en el servidor y la incrusta como data URL.
// Los CDNs de Instagram/TikTok bloquean el hotlinking desde el navegador
// (CORP same-origin) y sus URLs firmadas expiran — incrustada, la portada
// del snapshot vive para siempre, incluso en el link publico del informe.
export async function toDataUrl(imageUrl) {
  if (!imageUrl) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    const res = await fetch(imageUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const mime = (res.headers.get("content-type") || "image/jpeg").split(";")[0];
    if (!mime.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 600 * 1024) return null; // no inflar el reporte con imagenes gigantes
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch (e) {
    console.error("[toDataUrl] fallo:", e.message, "| url:", String(imageUrl).slice(0, 80));
    return null;
  }
}

// Cache en memoria de seguidores por creador de INSTAGRAM (6h): evita pagar
// una consulta de perfil por cada post del mismo creador. (TikTok no la
// necesita: los seguidores vienen en el mismo item del post.)
const followersCache = new Map(); // username -> { followers, at }

async function getInstagramFollowers(username) {
  const hit = followersCache.get(username);
  if (hit && Date.now() - hit.at < 6 * 3600 * 1000) return hit.followers;
  const items = await runApify(IG_ACTOR(), {
    directUrls: [`https://www.instagram.com/${username}/`],
    resultsType: "details",
    resultsLimit: 1,
    addParentData: false,
  });
  const followers = Number(items?.[0]?.followersCount) || null;
  if (followers) followersCache.set(username, { followers, at: Date.now() });
  return followers;
}

// --- Instagram via Apify ---
async function apifyInstagram(parsed) {
  const items = await runApify(IG_ACTOR(), {
    directUrls: [parsed.cleanUrl],
    resultsType: "posts",
    resultsLimit: 1,
    addParentData: false,
  });
  const item = items[0];
  if (!item) {
    const err = new Error("Apify no devolvió datos para ese link de Instagram (¿publicación privada o borrada?).");
    err.status = 404;
    throw err;
  }

  const likes = Number(item.likesCount) || 0;
  const comments = Number(item.commentsCount) || 0;

  let followersCount = null;
  if (item.ownerUsername) {
    try {
      followersCount = await getInstagramFollowers(item.ownerUsername);
    } catch { /* no fatal: el post sale igual, solo sin ER */ }
  }

  return {
    url: parsed.cleanUrl,
    network: "instagram",
    type: item.type === "Video" || parsed.type === "reel" ? "reel" : parsed.type,
    accountName: item.ownerUsername || null,
    ownerFullName: item.ownerFullName || null,
    timestamp: item.timestamp || null,
    caption: typeof item.caption === "string" ? item.caption.slice(0, 200) : null,
    thumbnailUrl: (await toDataUrl(item.displayUrl)) || null,
    followersCount,
    metrics: {
      likes,
      comments,
      // Views = videoPlayCount (las reproducciones que muestra la app de
      // Instagram). OJO: existe tambien videoViewCount, un campo viejo que
      // trae numeros que no coinciden con lo que se ve en la app (ej. 24
      // en un reel con 9k plays) — solo se usa como fallback si falta play.
      views: Number(item.videoPlayCount ?? item.videoViewCount) || 0,
      erEstimated: erEstimate(likes, comments, followersCount),
      // Instagram NO expone compartidos ni guardados de posts ajenos
    },
    addedManually: false,
    fetchedAt: new Date().toISOString(),
  };
}

// --- TikTok via Apify ---
async function apifyTikTok(parsed) {
  const items = await runApify(TIKTOK_ACTOR(), {
    postURLs: [parsed.cleanUrl],
    resultsPerPage: 1,
    shouldDownloadVideos: false,
    shouldDownloadCovers: false,
    shouldDownloadSubtitles: false,
    shouldDownloadSlideshowImages: false,
  });
  const item = items[0];
  if (!item || item.error) {
    const err = new Error("Apify no devolvió datos para ese link de TikTok (¿video privado o borrado?).");
    err.status = 404;
    throw err;
  }

  const likes = Number(item.diggCount) || 0;
  const comments = Number(item.commentCount) || 0;
  const followersCount = Number(item.authorMeta?.fans) || null;

  return {
    url: item.webVideoUrl || parsed.cleanUrl,
    network: "tiktok",
    type: "video",
    accountName: item.authorMeta?.name || parsed.username || null,
    ownerFullName: item.authorMeta?.nickName || null,
    timestamp: item.createTimeISO || null,
    caption: typeof item.text === "string" ? item.text.slice(0, 200) : null,
    thumbnailUrl: (await toDataUrl(item.videoMeta?.coverUrl || item.covers?.[0])) || null,
    followersCount,
    metrics: {
      likes,
      comments,
      views: Number(item.playCount) || 0,
      // TikTok SI expone compartidos y guardados publicamente
      shares: Number(item.shareCount) || 0,
      saved: Number(item.collectCount) || 0,
      erEstimated: erEstimate(likes, comments, followersCount),
    },
    addedManually: false,
    fetchedAt: new Date().toISOString(),
  };
}

async function apifyProvider({ url }) {
  requireToken();
  const parsed = parseExternalUrl(url);
  if (!parsed) {
    const err = new Error("URL inválida: se aceptan links de Instagram (p/reel) y TikTok (video).");
    err.status = 400;
    throw err;
  }
  return parsed.network === "tiktok" ? apifyTikTok(parsed) : apifyInstagram(parsed);
}

/**
 * Punto de entrada unico: resuelve una publicacion externa segun el proveedor
 * activo. Con Apify activo intenta el fetch automatico; si falla y el usuario
 * tipeo metricas a mano, cae al modo manual en lugar de romper el flujo.
 */
export async function fetchExternalPost(input) {
  if (getActiveProvider() === "apify" && !input.forceManual) {
    try {
      return await apifyProvider(input);
    } catch (err) {
      const hasManualMetrics = input.metrics && (input.metrics.likes || input.metrics.comments || input.metrics.views);
      if (hasManualMetrics) return manualProvider(input);
      throw err;
    }
  }
  return manualProvider(input);
}

export { getActiveProvider };
