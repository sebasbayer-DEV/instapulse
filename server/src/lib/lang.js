// ============================================================
//  i18n minimo del servidor.
//  El cliente manda `X-Lang: es|en` en cada pedido; todo lo que el
//  servidor genera para el usuario (analisis, IA, errores) respeta ese
//  idioma. Por defecto "es": sin header, la salida es la de siempre.
// ============================================================

export const LANGS = ["es", "en"];

/** Normaliza cualquier valor a "es" | "en" (default "es"). */
export function normLang(value) {
  return String(value || "").toLowerCase().startsWith("en") ? "en" : "es";
}

/** Idioma del pedido (header X-Lang; default "es"). */
export function langOf(req) {
  if (req?.lang) return req.lang;
  return normLang(req?.headers?.["x-lang"]);
}

/** Elige el texto segun el idioma. */
export function tx(lang, es, en) {
  return lang === "en" ? en : es;
}

/**
 * Instruccion extra para los prompts de IA. Vacia en espanol (los prompts
 * ya estan en espanol); en ingles pide TODO el texto de salida en ingles
 * sin tocar llaves JSON, ids ni valores de enums.
 */
export function aiLangInstruction(lang) {
  if (lang !== "en") return "";
  return (
    "IMPORTANT LANGUAGE RULE: write ALL output text (every human-readable string value) in English, " +
    "even though these instructions and the data may be in Spanish. Keep JSON keys, ids, post ids and " +
    "any fixed enum values (e.g. 'alta', 'media', 'baja') exactly as specified."
  );
}

/** Agrega la instruccion de idioma a un prompt (no-op en espanol). */
export function withLang(prompt, lang) {
  const extra = aiLangInstruction(lang);
  return extra ? `${prompt}\n\n${extra}` : prompt;
}

// ------------------------------------------------------------
//  Errores para el usuario en ingles.
//  sendError() los pasa por aqui cuando el pedido vino con X-Lang: en.
//  Asi no hay que tocar cada ruta: se traduce por `type` (errores de la
//  Graph API, que siempre dicen lo mismo) o por el texto exacto del
//  mensaje/pista. Lo que no esta en el mapa sale tal cual (espanol).
// ------------------------------------------------------------

// Errores interpretados de la Graph API (lib/graph.js), por `type`.
const GRAPH_ERRORS_EN = {
  token_invalido: {
    message: "The access token has expired or is invalid.",
    hint: "Log in again to get a new token.",
  },
  permisos_faltantes: {
    message: "Missing permissions (scopes) for this operation.",
    hint: "Make sure the token has: instagram_basic, instagram_manage_insights, pages_show_list and pages_read_engagement.",
  },
  metrica_no_soportada: {
    message: "The API rejected one or more metrics (possibly deprecated).",
    hint: "Adjust the metrics array in server/config/metrics.js based on the raw message.",
  },
  rate_limit: {
    message: "You hit the Graph API request limit.",
    hint: "Wait a few minutes and try again.",
  },
  id_incorrecto: {
    message: "The IG User ID looks wrong or the token has no access to that account.",
    hint: "Log in again: the app resolves the correct ID automatically from your token.",
  },
  error_api: {
    message: "The Graph API returned an error.",
    hint: "Check the raw message for more detail.",
  },
  red: {
    message: "Network failure contacting graph.facebook.com.",
    hint: "Check your internet connection.",
  },
};

// Mensajes y pistas exactos -> ingles.
const MESSAGES_EN = {
  // Auth / login
  "Faltan credenciales de Instagram en el pedido.": "Missing Instagram credentials in the request.",
  "Falta el Access Token.": "The Access Token is missing.",
  "Pegá tu Access Token para continuar.": "Paste your Access Token to continue.",
  "Iniciá sesión de nuevo.": "Please log in again.",
  "Iniciá sesión de nuevo pegando tu Access Token.": "Log in again by pasting your Access Token.",
  "El token no corresponde a esta cuenta.": "The token doesn't belong to this account.",
  "No hay access token para esta cuenta.": "There is no access token for this account.",
  "El login con Facebook no está configurado en el servidor.": "Facebook login is not configured on the server.",
  "El enlace de login expiró o ya fue usado. Probá de nuevo.": "The login link expired or was already used. Please try again.",
  "Facebook no devolvió un código de autorización.": "Facebook didn't return an authorization code.",
  "Ninguna página de Facebook vinculada a tu cuenta tiene una cuenta de Instagram Business/Creator conectada.":
    "None of the Facebook Pages linked to your account has an Instagram Business/Creator account connected.",
  "No encontramos una solicitud con ese código.": "We couldn't find a request with that code.",

  // Config / IA
  "No hay OPENAI_API_KEY configurada.": "No OPENAI_API_KEY is configured.",
  "No hay OPENAI_API_KEY configurada en server/.env.": "No OPENAI_API_KEY is configured in server/.env.",
  "No hay DEEPGRAM_API_KEY configurada.": "No DEEPGRAM_API_KEY is configured.",
  "Falta OPENAI_API_KEY en el .env.": "OPENAI_API_KEY is missing from .env.",
  "Falta OPENAI_API_KEY en el .env: no se puede generar el guion.": "OPENAI_API_KEY is missing from .env: the script can't be generated.",
  "Falta DEEPGRAM_API_KEY en el .env.": "DEEPGRAM_API_KEY is missing from .env.",
  "Ponla en server/.env como OPENAI_API_KEY.": "Set it in server/.env as OPENAI_API_KEY.",
  "Revisa la OPENAI_API_KEY y la conexion.": "Check the OPENAI_API_KEY and your connection.",
  "Revisa la OPENAI_API_KEY y la conexión.": "Check the OPENAI_API_KEY and your connection.",
  "Consigue una key en https://platform.openai.com/api-keys y ponla en server/.env.":
    "Get a key at https://platform.openai.com/api-keys and put it in server/.env.",
  "Consigue una key gratis en https://console.deepgram.com y ponla en server/.env.":
    "Get a free key at https://console.deepgram.com and put it in server/.env.",
  "Revisa los logs del backend.": "Check the backend logs.",
  "Error interno del servidor.": "Internal server error.",
  "Error inesperado.": "Unexpected error.",
  "El modelo no devolvio contenido.": "The model returned no content.",

  // Analisis / IA (errores devueltos por las libs)
  "Muy pocos posts con texto para categorizar.": "Too few posts with text to categorize.",
  "Primero analiza el contenido con IA (categorias) para poder generar ideas.": "First analyze your content with AI (categories) to generate ideas.",
  "Muy pocos comentarios para analizar (se necesitan al menos 5).": "Too few comments to analyze (at least 5 are needed).",
  "No se pudieron obtener comentarios.": "Comments couldn't be fetched.",
  "Puede faltar el permiso instagram_manage_comments, o tus posts aún no tienen comentarios.":
    "The instagram_manage_comments permission may be missing, or your posts don't have comments yet.",
  "Describe la idea de contenido (al menos una frase).": "Describe the content idea (at least one sentence).",
  "Escribe un mensaje.": "Write a message.",
  "Escribí qué querés cambiar del guion.": "Write what you want to change in the script.",
  "No hay URL de video para transcribir.": "There's no video URL to transcribe.",
  "Este media no tiene media_url (¿es imagen?).": "This media has no media_url (is it an image?).",
  "Error en el chat.": "Chat error.",

  // No encontrado / validaciones comunes
  "Ruta de API no encontrada.": "API route not found.",
  "Publicación no encontrada.": "Post not found.",
  "Conversación no encontrada.": "Conversation not found.",
  "Mensaje no encontrado.": "Message not found.",
  "Mensaje no encontrado en la conversación.": "Message not found in the conversation.",
  "Item no encontrado.": "Item not found.",
  "Reporte no encontrado.": "Report not found.",
  "Propuesta no encontrada.": "Proposal not found.",
  "Empresa no encontrada.": "Company not found.",
  "Servicio no encontrado.": "Service not found.",
  "Sugerencia no encontrada.": "Suggestion not found.",
  "Documento no encontrado.": "Document not found.",
  "Adjunto no encontrado.": "Attachment not found.",
  "Cuenta de cobro no encontrada.": "Invoice not found.",
  "No se encontró la cuenta recibida.": "The received invoice wasn't found.",
  "Esa pieza no existe.": "That piece doesn't exist.",
  "Esa idea no existe.": "That idea doesn't exist.",
  "Esa búsqueda ya no está en tu historial.": "That search is no longer in your history.",
  "Este enlace no existe o fue desactivado.": "This link doesn't exist or was deactivated.",
  "Este enlace no existe o fue eliminado.": "This link doesn't exist or was deleted.",
  "Este enlace no existe o no corresponde a una propuesta.": "This link doesn't exist or isn't a proposal.",
  "No hay ideas generadas para importar.": "There are no generated ideas to import.",
  "Genera ideas con IA primero.": "Generate ideas with AI first.",
  "No hay datos en el wizard.": "There's no data in the wizard.",
  "Falta el destinatario.": "The recipient is missing.",
  "Falta el PDF de la cuenta de cobro.": "The invoice PDF is missing.",
  "Ya hay una medición o búsqueda corriendo para esta cuenta.": "A measurement or search is already running for this account.",
  "No encontré ese video. Volvé a correr la búsqueda y probá de nuevo.": "I couldn't find that video. Run the search again and retry.",
  "Pegá un enlace de un video de TikTok o Instagram.": "Paste a link to a TikTok or Instagram video.",
  "Primero transcribí el video de referencia: sin transcripción el guion se lo inventa.":
    "Transcribe the reference video first: without a transcript the script would be made up.",
  "El archivo es demasiado grande (el máximo son 25MB).": "The file is too large (the maximum is 25MB).",
  "Comprimí el PDF o bajá la resolución del escaneo.": "Compress the PDF or lower the scan resolution.",
  "Revisá la configuración de correo en Cobros.": "Check the email settings in Billing.",
  "Se reinicia a medianoche (hora Colombia).": "It resets at midnight (Colombia time).",
  "Necesita que tus reels ya estén transcritos (Análisis de contenido → Transcribir).":
    "Your reels need to be transcribed first (Content analysis → Transcribe).",
  "Necesita que el dashboard ya tenga el análisis de categorías corrido.": "The dashboard needs to have the category analysis run first.",
  "Necesita OPENAI_API_KEY (guion) y DEEPGRAM_API_KEY (transcripción) en el .env.":
    "Requires OPENAI_API_KEY (script) and DEEPGRAM_API_KEY (transcription) in .env.",
  "El modelo no devolvió contenido.": "The model returned no content.",
  "El modelo no devolvió respuesta.": "The model returned no response.",

  // Viral Radar
  "Escribí al menos una palabra clave, hashtag o tema para buscar.": "Enter at least one keyword, hashtag or topic to search.",
  "Ya hay una búsqueda corriendo para esta cuenta. Esperá a que termine.": "A search is already running for this account. Wait for it to finish.",
  "Esa búsqueda ya no está en caché, así que traerla de nuevo le costaría al proveedor. Apretá Buscar si querés volver a correrla.":
    "That search is no longer cached, so fetching it again would cost provider credits. Press Search if you want to run it again.",
  "La caché de esa búsqueda ya no existe.": "That search's cache no longer exists.",
  "Todavía no hay suficiente análisis de tu cuenta. Corré “Categorizar contenido con IA” en el dashboard y volvé: ahí Creator Pulse aprende qué te funciona y puede recomendarte términos.":
    "There isn't enough analysis of your account yet. Run “Categorize content with AI” on the dashboard and come back: that's where Creator Pulse learns what works for you and can recommend terms.",

  // Propuestas con IA
  "Escribe primero el contexto de la propuesta.": "Write the proposal context first.",
  "La IA no devolvió una traducción válida. Intenta nuevamente.": "The AI didn't return a valid translation. Please try again.",
  "La IA no devolvió un texto válido. Intenta nuevamente.": "The AI didn't return valid text. Please try again.",
  "Esta empresa todavía no tiene cotizaciones para analizar.": "This company has no quotations to analyze yet.",
  "Archivo de referencia inválido.": "Invalid reference file.",
  "El archivo debe pesar menos de 10 MB.": "The file must be smaller than 10 MB.",
  "No se pudo convertir el documento en una estructura editable.": "The document couldn't be converted into an editable structure.",
};

// Mensajes con partes variables.
const PATTERNS_EN = [
  [/^No se pudo revisar el guion: (.*)$/s, (m) => `The script couldn't be revised: ${m[1]}`],
  [/^No se pudo generar el guion: (.*)$/s, (m) => `The script couldn't be generated: ${m[1]}`],
  [/^Fallo de red con Deepgram: (.*)$/s, (m) => `Network failure with Deepgram: ${m[1]}`],
];

/** Traduce un texto de error suelto (mensaje o pista). No-op en espanol. */
export function translateErrorText(text, lang) {
  if (lang !== "en" || typeof text !== "string" || !text) return text;
  if (MESSAGES_EN[text]) return MESSAGES_EN[text];
  for (const [re, fn] of PATTERNS_EN) {
    const m = re.exec(text);
    if (m) return fn(m);
  }
  return text;
}

/**
 * Traduce el objeto de error { status, type, message, hint, ... } que va a
 * la UI. Mantiene `type`, `status` y `raw` intactos (el cliente decide por type).
 */
export function translateErrorDetails(details, lang) {
  if (lang !== "en" || !details || typeof details !== "object") return details;
  // Primero el texto exacto (hay mensajes propios que reusan un type de la
  // Graph API, ej. "El token no corresponde a esta cuenta." es token_invalido).
  const graph = GRAPH_ERRORS_EN[details.type];
  if (graph && !MESSAGES_EN[details.message]) return { ...details, message: graph.message, hint: graph.hint };
  return {
    ...details,
    message: translateErrorText(details.message, lang),
    hint: translateErrorText(details.hint, lang),
  };
}
