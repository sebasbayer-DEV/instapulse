import { getLang } from "./i18n.js";
// Credenciales de Instagram del usuario, guardadas SOLO en el navegador.
// El backend nunca las persiste: viajan en cada request por headers.
const KEY = "termometro_auth";

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.accessToken || !data?.igUserId) return null;
    return data;
  } catch {
    return null;
  }
}

export function setStoredAuth({ accessToken, igUserId, username }) {
  localStorage.setItem(KEY, JSON.stringify({ accessToken, igUserId, username }));
}

export function clearStoredAuth() {
  localStorage.removeItem(KEY);
}

// Headers listos para adjuntar a un fetch autenticado.
export function authHeaders() {
  const auth = getStoredAuth();
  // X-Lang: el backend redacta en este idioma los textos del analisis y la IA.
  const lang = { "X-Lang": getLang() };
  if (!auth) return lang;
  return { ...lang, "X-IG-Access-Token": auth.accessToken, "X-IG-User-Id": auth.igUserId };
}
