// ============================================================
//  Cliente minimo de la Instagram Graph API.
//  Toda llamada a graph.facebook.com pasa por aqui, en el backend,
//  para que el access token jamas viaje al navegador.
// ============================================================

const BASE = "https://graph.facebook.com";

/**
 * Construye la URL completa de un recurso de la Graph API.
 * @param {string} version  ej. "v21.0"
 * @param {string} path     ej. "17841400000000000" o "me/accounts"
 * @param {object} params   parametros de query (sin incluir access_token)
 * @param {string} token    access token (se agrega aqui, nunca en el cliente)
 */
function buildUrl(version, path, params, token) {
  const url = new URL(`${BASE}/${version}/${path}`);
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  url.searchParams.set("access_token", token);
  return url;
}

/**
 * Traduce los errores de la Graph API a mensajes claros y accionables.
 * Devuelve un objeto { status, code, type, message, hint } listo para la UI.
 */
function interpretError(httpStatus, apiError) {
  const code = apiError?.code;
  const subcode = apiError?.error_subcode;
  const raw = apiError?.message || "Error desconocido de la Graph API.";

  // Token caducado o invalido.
  if (code === 190) {
    return {
      status: 401,
      code,
      type: "token_invalido",
      message: "El access token expiro o es invalido.",
      hint: "Genera un nuevo token de larga duracion en tu app de Meta e inicia sesion de nuevo con el.",
      raw,
    };
  }

  // Permisos / scopes faltantes.
  if (code === 10 || code === 200 || code === 3 || subcode === 33) {
    return {
      status: 403,
      code,
      type: "permisos_faltantes",
      message: "Faltan permisos (scopes) para esta operacion.",
      hint: "Asegurate de que el token tenga: instagram_basic, instagram_manage_insights, pages_show_list y pages_read_engagement.",
      raw,
    };
  }

  // Metrica no soportada / deprecada.
  if (/metric|does not support|no longer|deprecated/i.test(raw)) {
    return {
      status: 400,
      code,
      type: "metrica_no_soportada",
      message: "La API rechazo una o mas metricas (posiblemente deprecadas).",
      hint: "Ajusta el array de metricas en server/config/metrics.js segun lo que pida el mensaje crudo.",
      raw,
    };
  }

  // Rate limit.
  if (code === 4 || code === 17 || code === 32 || code === 613) {
    return {
      status: 429,
      code,
      type: "rate_limit",
      message: "Alcanzaste el limite de peticiones de la Graph API.",
      hint: "Espera unos minutos y reintenta. La cache del backend ayuda a evitar esto.",
      raw,
    };
  }

  // ig-user-id incorrecto / objeto inexistente.
  if (code === 100 || subcode === 33) {
    return {
      status: 400,
      code,
      type: "id_incorrecto",
      message: "El IG User ID parece incorrecto o el token no tiene acceso a esa cuenta.",
      hint: "Volve a iniciar sesion: la app resuelve el ID correcto automaticamente con tu token.",
      raw,
    };
  }

  // Cualquier otro caso.
  return {
    status: httpStatus || 500,
    code,
    type: "error_api",
    message: "La Graph API devolvio un error.",
    hint: "Revisa el mensaje crudo para mas detalle.",
    raw,
  };
}

/**
 * Realiza un GET contra la Graph API.
 * - En exito devuelve el JSON crudo de la API.
 * - En error lanza un Error con una propiedad `.details` (el objeto interpretado).
 */
export async function graphGet({ version, path, params, token }) {
  if (!token) {
    const err = new Error("Falta el Access Token de Instagram.");
    err.details = {
      status: 401,
      type: "credenciales_faltantes",
      message: "No hay access token para esta cuenta.",
      hint: "Iniciá sesión de nuevo pegando tu Access Token.",
    };
    throw err;
  }

  const url = buildUrl(version, path, params, token);

  let res;
  try {
    res = await fetch(url);
  } catch (networkErr) {
    const err = new Error("No se pudo conectar con la Graph API.");
    err.details = {
      status: 502,
      type: "red",
      message: "Fallo de red al contactar graph.facebook.com.",
      hint: "Revisa tu conexion a internet.",
      raw: networkErr.message,
    };
    throw err;
  }

  const body = await res.json().catch(() => ({}));

  if (!res.ok || body.error) {
    const details = interpretError(res.status, body.error);
    const err = new Error(details.message);
    err.details = details;
    throw err;
  }

  return body;
}
