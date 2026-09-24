// ============================================================
//  Prefijo bajo el que vive la app.
//
//  En producción es "/creatorpulse" (la app se sirve en
//  sebasbayer.com/creatorpulse); en desarrollo y en el dominio de Railway,
//  la cadena vacía. Sale de `base` en vite.config.js, así que hay UN solo
//  lugar donde se define.
//
//  Importa para dos cosas, y las dos se rompen en silencio si se ignoran:
//
//   1. Los links públicos que se le mandan a un cliente (reporte, propuesta,
//      cuenta de cobro). Si se arman como origin + "/r/..." apuntan a la raíz
//      del sitio personal, que no proxea esa ruta: el cliente ve un 404.
//   2. Detectar esas mismas rutas al abrirlas, porque el pathname real llega
//      con el prefijo adelante.
// ============================================================

const BASE = (import.meta.env.BASE_URL || "/").replace(/\/$/, ""); // "" o "/creatorpulse"

/** URL absoluta de una ruta de la app, lista para compartir. */
export const appUrl = (path) => `${window.location.origin}${BASE}${path}`;

// Prefijos que pueden llegar en el pathname: el actual y el viejo (/instapulse
// redirige a /creatorpulse, pero un enlace viejo servido directo por Railway
// todavia puede traerlo).
const KNOWN_PREFIXES = [...new Set([BASE, "/creatorpulse", "/instapulse"].filter(Boolean))];

/** El pathname SIN el prefijo, para poder matchear rutas de forma estable. */
export function routePath() {
  const p = window.location.pathname;
  for (const pre of KNOWN_PREFIXES) {
    if (p === pre || p.startsWith(`${pre}/`)) return p.slice(pre.length) || "/";
  }
  return p;
}
