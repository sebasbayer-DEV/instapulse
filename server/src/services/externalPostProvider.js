// ============================================================
//  MODULO 2 — Proveedor de metricas de publicaciones EXTERNAS
//  (posts/reels de cuentas que no son del usuario).
//
//  HONESTIDAD SOBRE LIMITACIONES: para contenido de terceros solo
//  existen las metricas PUBLICAS visibles en Instagram (likes,
//  comentarios y views en reels). El alcance, los guardados y los
//  compartidos son privados del dueño de la cuenta — ningun proveedor
//  legitimo puede dartelos. Por eso el reporte etiqueta estas
//  publicaciones como "métricas públicas".
//
//  Implementaciones:
//   - "manual": el usuario tipea las metricas visibles a mano.
//     SIEMPRE disponible; es el fallback y el proveedor por defecto.
//   - "apify": stub listo para conectar un actor de Apify (scraping
//     gestionado por un tercero, fuera de nuestro servidor). Se activa
//     poniendo APIFY_TOKEN en server/.env y EXTERNAL_POST_PROVIDER=apify.
//  NUNCA scrapeamos Instagram directo desde este servidor.
// ============================================================

// OJO: se lee de forma diferida (funcion, no const de modulo) porque los
// imports de ES modules se evaluan ANTES de dotenv.config() en index.js —
// una const aqui congelaria "manual" aunque .env diga apify.
const getActiveProvider = () => process.env.EXTERNAL_POST_PROVIDER || "manual";

/** Valida y normaliza una URL de post/reel de Instagram. Devuelve null si no lo es. */
export function parseInstagramUrl(url) {
  try {
    const u = new URL(String(url));
    if (!/(^|\.)instagram\.com$/.test(u.hostname)) return null;
    const m = u.pathname.match(/^\/(?:reel|p|tv)\/([A-Za-z0-9_-]+)/);
    if (!m) return null;
    return {
      shortcode: m[1],
      type: u.pathname.startsWith("/reel") ? "reel" : "post",
      cleanUrl: `https://www.instagram.com${u.pathname.split("/").slice(0, 3).join("/")}/`,
    };
  } catch {
    return null;
  }
}

// --- Proveedor manual (fallback, siempre disponible) ---
// No busca nada: valida la URL y devuelve la publicacion con las
// metricas que el usuario tipeo en el formulario.
async function manualProvider({ url, type, metrics, accountName }) {
  const parsed = parseInstagramUrl(url);
  if (!parsed) {
    const err = new Error("La URL no parece un post o reel de Instagram (esperado: instagram.com/p/... o /reel/...).");
    err.status = 400;
    throw err;
  }
  return {
    url: parsed.cleanUrl,
    type: type || parsed.type,
    accountName: accountName || null,
    metrics: {
      likes: Number(metrics?.likes) || 0,
      comments: Number(metrics?.comments) || 0,
      views: Number(metrics?.views) || 0,
    },
    addedManually: true,
    fetchedAt: new Date().toISOString(),
  };
}

// --- Proveedor Apify (scraping gestionado por un tercero) ---
// Para activarlo:
//   1. Crear cuenta en apify.com (tiene tier gratis) y copiar el API token
//      de Settings → Integrations.
//   2. Poner en server/.env:  APIFY_TOKEN=apify_api_...  y
//      EXTERNAL_POST_PROVIDER=apify
//   3. Reiniciar el servidor. Listo: pegar un link trae las metricas solas
//      y "Actualizar datos" las re-consulta.
// Usa el actor oficial "apify/instagram-scraper" en modo sincrónico.
// Llamada sincrónica generica al actor apify/instagram-scraper.
async function runApifyScraper(token, input) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000); // los actores tardan 20-60s
  try {
    const run = await fetch(
      `https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${token}&timeout=90`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: controller.signal,
      }
    );
    if (!run.ok) {
      const body = await run.text().catch(() => "");
      const err = new Error(`Apify respondió ${run.status}: ${body.slice(0, 200)}`);
      err.status = 502;
      throw err;
    }
    const items = await run.json();
    return Array.isArray(items) ? items : [];
  } finally {
    clearTimeout(timer);
  }
}

// Cache en memoria de seguidores por creador (6h): evita pagar una consulta
// de perfil por cada post del mismo creador.
const followersCache = new Map(); // username -> { followers, at }

async function getCreatorFollowers(token, username) {
  const hit = followersCache.get(username);
  if (hit && Date.now() - hit.at < 6 * 3600 * 1000) return hit.followers;
  const items = await runApifyScraper(token, {
    directUrls: [`https://www.instagram.com/${username}/`],
    resultsType: "details",
    resultsLimit: 1,
    addParentData: false,
  });
  const followers = Number(items?.[0]?.followersCount) || null;
  if (followers) followersCache.set(username, { followers, at: Date.now() });
  return followers;
}

async function apifyProvider({ url }) {
  const token = process.env.APIFY_TOKEN;
  if (!token) {
    const err = new Error("El proveedor Apify no está configurado (falta APIFY_TOKEN en .env). Usa el modo manual.");
    err.status = 501;
    throw err;
  }
  const parsed = parseInstagramUrl(url);
  if (!parsed) {
    const err = new Error("URL de Instagram inválida (esperado: instagram.com/p/... o /reel/...).");
    err.status = 400;
    throw err;
  }

  const items = await runApifyScraper(token, {
    directUrls: [parsed.cleanUrl],
    resultsType: "posts",
    resultsLimit: 1,
    addParentData: false,
  });
  const item = items[0];
  if (!item) {
    const err = new Error("Apify no devolvió datos para ese link (¿publicación privada o borrada?).");
    err.status = 404;
    throw err;
  }

  const likes = Number(item.likesCount) || 0;
  const comments = Number(item.commentsCount) || 0;

  // Seguidores del creador → ER estimado ((likes+comentarios)/seguidores),
  // el estandar publico para cuentas ajenas. Si la consulta de perfil falla,
  // el post sale igual, solo sin ER.
  let followersCount = null;
  if (item.ownerUsername) {
    try {
      followersCount = await getCreatorFollowers(token, item.ownerUsername);
    } catch { /* no fatal */ }
  }
  const erEstimated = followersCount ? Number((((likes + comments) / followersCount) * 100).toFixed(2)) : null;

  return {
    url: parsed.cleanUrl,
    type: item.type === "Video" || parsed.type === "reel" ? "reel" : parsed.type,
    accountName: item.ownerUsername || null,
    ownerFullName: item.ownerFullName || null,
    timestamp: item.timestamp || null,
    caption: typeof item.caption === "string" ? item.caption.slice(0, 200) : null,
    thumbnailUrl: item.displayUrl || null,
    followersCount,
    metrics: {
      likes,
      comments,
      views: Number(item.videoViewCount ?? item.videoPlayCount) || 0,
      erEstimated,
    },
    addedManually: false,
    fetchedAt: new Date().toISOString(),
  };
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
