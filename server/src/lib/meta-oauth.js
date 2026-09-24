// ============================================================
//  Login real con Facebook/Instagram (OAuth) — alternativa a pegar el
//  Access Token a mano para el informe avanzado. Mismo host que graph.js
//  (graph.facebook.com), pero estos endpoints son de intercambio de
//  codigo/token, no de lectura de datos.
// ============================================================

const BASE = "https://graph.facebook.com";

// Mismos 5 permisos que ya pide el tutorial manual (ver LoginPage.jsx).
const SCOPES = "instagram_basic,instagram_manage_insights,instagram_manage_comments,pages_show_list,pages_read_engagement,business_management";

function buildUrl(base, path, params) {
  const url = new URL(`${base}/${path}`);
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  }
  return url;
}

/** URL de la pantalla de consentimiento de Facebook. */
export function buildLoginUrl({ version, appId, redirectUri, state }) {
  return buildUrl("https://www.facebook.com", `${version}/dialog/oauth`, {
    client_id: appId,
    redirect_uri: redirectUri,
    scope: SCOPES,
    response_type: "code",
    state,
  }).toString();
}

async function fetchOAuthJson(url) {
  let res;
  try {
    res = await fetch(url);
  } catch (networkErr) {
    const err = new Error("No se pudo conectar con Facebook para el intercambio de OAuth.");
    err.details = { status: 502, type: "red", message: err.message, hint: "Revisa la conexión a internet.", raw: networkErr.message };
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const err = new Error(data.error?.message || "Facebook rechazó el intercambio de OAuth.");
    err.details = {
      status: res.status || 400,
      type: "oauth_error",
      message: data.error?.message || "No se pudo completar el login con Facebook.",
      hint: "Verifica que META_APP_ID/META_APP_SECRET y el Valid OAuth Redirect URI estén bien configurados en el dashboard de Meta.",
      raw: data.error,
    };
    throw err;
  }
  return data;
}

/** Cambia el "code" de la redirección por un access token de corta duración. */
export async function exchangeCodeForToken({ version, appId, appSecret, redirectUri, code }) {
  const url = buildUrl(BASE, `${version}/oauth/access_token`, {
    client_id: appId,
    client_secret: appSecret,
    redirect_uri: redirectUri,
    code,
  });
  const data = await fetchOAuthJson(url);
  return data.access_token;
}

/** Cambia un token corto por uno de larga duracion (~60 dias), igual que el resto de la app. */
export async function exchangeForLongLivedToken({ version, appId, appSecret, shortToken }) {
  const url = buildUrl(BASE, `${version}/oauth/access_token`, {
    grant_type: "fb_exchange_token",
    client_id: appId,
    client_secret: appSecret,
    fb_exchange_token: shortToken,
  });
  const data = await fetchOAuthJson(url);
  return data.access_token;
}
