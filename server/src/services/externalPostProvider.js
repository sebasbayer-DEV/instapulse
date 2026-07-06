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

const PROVIDER = process.env.EXTERNAL_POST_PROVIDER || "manual";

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

// --- Proveedor Apify (stub, desactivado por defecto) ---
// Para activarlo:
//   1. Crear cuenta en apify.com y elegir un actor de scraping de posts
//      de Instagram (ej. "apify/instagram-post-scraper").
//   2. Poner APIFY_TOKEN=... y EXTERNAL_POST_PROVIDER=apify en server/.env.
//   3. Descomentar y ajustar el fetch de abajo al output del actor elegido.
async function apifyProvider({ url }) {
  const token = process.env.APIFY_TOKEN;
  if (!token) {
    const err = new Error("El proveedor Apify no está configurado (falta APIFY_TOKEN en .env). Usa el modo manual.");
    err.status = 501;
    throw err;
  }
  const parsed = parseInstagramUrl(url);
  if (!parsed) {
    const err = new Error("URL de Instagram inválida.");
    err.status = 400;
    throw err;
  }
  // const run = await fetch(`https://api.apify.com/v2/acts/apify~instagram-post-scraper/run-sync-get-dataset-items?token=${token}`, {
  //   method: "POST",
  //   headers: { "Content-Type": "application/json" },
  //   body: JSON.stringify({ directUrls: [parsed.cleanUrl], resultsLimit: 1 }),
  // });
  // const items = await run.json();
  // const item = items?.[0];
  // return {
  //   url: parsed.cleanUrl,
  //   type: parsed.type,
  //   accountName: item?.ownerUsername || null,
  //   metrics: { likes: item?.likesCount || 0, comments: item?.commentsCount || 0, views: item?.videoViewCount || 0 },
  //   addedManually: false,
  //   fetchedAt: new Date().toISOString(),
  // };
  const err = new Error("El proveedor Apify está en modo stub: descomenta la integración en externalPostProvider.js.");
  err.status = 501;
  throw err;
}

/** Punto de entrada unico: resuelve una publicacion externa segun el proveedor activo. */
export async function fetchExternalPost(input) {
  if (PROVIDER === "apify" && !input.forceManual) return apifyProvider(input);
  return manualProvider(input);
}

export const activeProvider = PROVIDER;
