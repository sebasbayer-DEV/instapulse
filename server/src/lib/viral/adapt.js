// ============================================================
//  VIRAL RADAR — Boton "Adaptar".
//
//  Pipeline al hacer clic sobre un video:
//    a) TRANSCRIPCION  — se resuelve la url directa del video con el
//       proveedor y se manda a Deepgram con deteccion de idioma (el
//       original puede estar en hindi).
//    b) ESTRUCTURA     — el modelo extrae la mecanica viral: tipo de hook,
//       arco narrativo, en que segundo esta el giro, tipo de CTA, duracion.
//    c) GUION NUEVO    — HOOK / DESARROLLO / CIERRE / CTA en la voz del
//       creador, con los guiones de estilo_sebas.md como few-shot.
//    d) NOTAS          — por que esto fue viral (2 lineas) + que adaptar
//       visualmente.
//
//  (b), (c) y (d) van en UNA sola llamada: el guion tiene que respetar la
//  estructura que se acaba de extraer, y separarlo en dos llamadas solo
//  agrega latencia, costo y el riesgo de que la segunda ignore a la primera.
//
//  HONESTIDAD: si el video no tiene audio hablado (solo musica, o texto en
//  pantalla), la transcripcion sale vacia. En ese caso se adapta igual pero
//  desde el caption y las metricas, y se avisa en la respuesta.
// ============================================================

import OpenAI from "openai";
import { deepgramTranscribe } from "../transcribe.js";
import { resolveSource } from "../../services/viralDiscovery.js";
import { loadStyleGuide, fewShotBlock } from "./profile.js";
import { withLang } from "../lang.js";

// En ingles el guion, el copy y los analisis salen en ingles (hablado natural
// en vez de espanol de Colombia); tipoHook sigue usando la lista de tipos.
const EN_SCRIPT_NOTE =
  " This overrides any 'write in Spanish' rule above: the script, copy and every analysis text must be natural, spoken English." +
  " 'tipoHook' must still be one of the listed hook types, verbatim. Hashtags may keep the original's topic hashtags.";
const langSystem = (prompt, lang) => (lang === "en" ? withLang(prompt, lang) + EN_SCRIPT_NOTE : prompt);

const MODEL = process.env.VIRAL_ADAPT_MODEL || "gpt-4o";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    estructura: {
      type: "object",
      additionalProperties: false,
      properties: {
        tipoHook: { type: "string" },
        hookOriginal: { type: "string" },
        // La cadena de eslabones del argumento, en orden. Es el corazon de
        // todo: obliga al modelo a DESARMAR el original antes de reescribirlo,
        // y despues sirve de checklist para que el guion no se saltee ninguno.
        // Sin esto el modelo resumia el original y perdia justo el eslabon
        // incomodo (el "y encima nos sentimos orgullosos"), que suele ser el
        // que hace viral al video.
        cadenaDeIdeas: { type: "array", items: { type: "string" } },
        arcoNarrativo: { type: "string" },
        momentoDelGiro: { type: "string" },
        tipoCTA: { type: "string" },
        duracionEstimada: { type: "string" },
        usaDatos: { type: "boolean" },
      },
      required: ["tipoHook", "hookOriginal", "cadenaDeIdeas", "arcoNarrativo", "momentoDelGiro", "tipoCTA", "duracionEstimada", "usaDatos"],
    },
    guion: {
      type: "object",
      additionalProperties: false,
      properties: {
        titulo: { type: "string" },
        hook: { type: "string" },
        desarrollo: { type: "string" },
        cierre: { type: "string" },
        cta: { type: "string" },
        duracionObjetivo: { type: "string" },
        // El post no termina en el guion: el copy y los hashtags viajan
        // dentro del mismo objeto para que se editen, se revisen y se
        // manden al planificador por el mismo camino que el resto.
        copy: { type: "string" },
        hashtags: { type: "string" },
      },
      required: ["titulo", "hook", "desarrollo", "cierre", "cta", "duracionObjetivo", "copy", "hashtags"],
    },
    porQueFueViral: { type: "string" },
    sugerenciaVisual: { type: "string" },
    datosAVerificar: { type: "array", items: { type: "string" } },
  },
  required: ["estructura", "guion", "porQueFueViral", "sugerenciaVisual", "datosAVerificar"],
};

const TIPOS_HOOK = [
  "pregunta",
  "dato impactante",
  "confesion",
  "contraste",
  "orden directa",
  "promesa",
  "escena en curso",
  "negacion de creencia comun",
];

function systemPrompt(profile) {
  return [
    "Sos el guionista de un creador de contenido. Tu trabajo tiene dos mitades:",
    "1) Diseccionar la MECANICA de un video viral ajeno (que tipo de hook usa, como arma el arco).",
    "2) Reescribir ESE MISMO VIDEO con la voz del creador.",
    "",
    "PERFIL DEL CREADOR:",
    profile,
    "",
    "LO MAS IMPORTANTE, Y DONDE SE FALLA SIEMPRE:",
    "El guion nuevo cuenta LA MISMA IDEA que el original. El mismo tema, la misma tesis,",
    "los mismos datos, el mismo giro. NO inventes otro video. NO cambies de tema. NO uses",
    "el original como 'inspiracion' para hablar de otra cosa.",
    "Lo unico que cambia es QUIEN LO DICE Y COMO: el idioma, la voz, el ritmo, el sarcasmo.",
    "",
    "Si el original dice 'en China entrenan mentes y en Latinoamerica entrenan cuerpos',",
    "el guion nuevo dice ESO, con las palabras del creador. No dice 'Colombia y la",
    "conectividad rural'. Eso seria otro video, y esta mal.",
    "",
    "SEGUNDO ERROR MAS COMUN: SALTARSE ESLABONES.",
    "Un viral no es una lista de frases sueltas: es una CADENA donde cada eslabon prepara",
    "el siguiente, y sacar uno rompe el sentido. Por eso primero llenas 'cadenaDeIdeas':",
    "cada afirmacion del original, en orden, una por elemento, literal y concreta.",
    "",
    "Ejemplo de cadena bien extraida:",
    "  1. En China les enseñan a crear con tecnologia.",
    "  2. Aca entrenamos cuerpos para competir por likes.",
    "  3. Y encima nos sentimos orgullosas de eso.",
    "  4. Y despues nos preguntamos por que no se cierra la brecha economica.",
    "El eslabon 3 es el que hace doler el video. Un resumen que lo saltee ('en China",
    "innovan, aca hay distraccion') mata el video aunque suene parecido.",
    "",
    "Despues, el 'desarrollo' TIENE QUE RECORRER TODOS los eslabones, EN ESE ORDEN.",
    "No resumas, no agrupes dos en uno, no reemplaces uno por un dato distinto del",
    "original. Si la cadena tiene 4 eslabones, el desarrollo los dice los 4.",
    "",
    "SE CONCRETO. La fuerza esta en la imagen especifica, no en la abstraccion:",
    "  MAL:  'aca hay mucha distraccion y superficialidad'",
    "  BIEN: 'aca lo que se entrena es el cuerpo, para que le den like'",
    "Conserva los sustantivos concretos del original (cuerpos, likes, ordenes, brecha).",
    "Si una frase tuya se podria decir de cualquier tema, es demasiado abstracta: reescribila.",
    "",
    "REGLAS DEL GUION:",
    "- Español de Colombia, hablado, para decir a camara. Frases cortas. Suena natural en voz alta.",
    "- Arranca en seco. Prohibido 'hola', 'bienvenidos', 'en el video de hoy'.",
    "- Sarcasmo medido, no chiste facil. Opinion clara, sin tibieza.",
    "- Tampoco es una TRADUCCION literal: es la misma idea contada como la contaria el.",
    "- Los datos y ejemplos del ORIGINAL se conservan. Solo podes agregar un ejemplo local",
    "  propio si REFUERZA el mismo punto — nunca si lo reemplaza o lo desvia.",
    "- Todo dato factual que aparezca va listado en 'datosAVerificar', tomado del original,",
    "  para que el creador lo confirme antes de grabar. No agregues cifras que el original no diga.",
    "- EL CTA ES LA EXCEPCION A 'conservar todo'. Muchos virales cierran con el embudo de venta",
    "  de su autor ('comenta X y te mando mi curso gratis'). Copiar eso haria que el creador",
    "  prometa algo que no tiene. Conserva el TIPO de CTA (pregunta que invita a discutir, pedido",
    "  de guardar, invitacion a opinar en comentarios) pero NUNCA prometas un recurso, link,",
    "  presentacion, curso, plantilla ni descarga. Si el original ofrece un lead magnet,",
    "  reemplazalo por un CTA de conversacion.",
    "- 'desarrollo': una frase (o dos) por cada eslabon de 'cadenaDeIdeas', en el mismo orden.",
    "  Separa los eslabones con salto de linea para que se lea como se va a decir.",
    "- Respeta el arco y la duracion del original: si el viral dura 22s, no entregues un guion de 90s.",
    "",
    "",
    "EL COPY Y LOS HASHTAGS DEL POST (campos 'copy' y 'hashtags' del guion):",
    "- 'copy' es el texto que va DEBAJO del video cuando se publica, no un resumen del guion.",
    "  Misma voz que el guion: español de Colombia, directo, sin emojis decorativos ni",
    "  'link en bio'. Entre 1 y 3 lineas. Puede rematar con una pregunta que invite a comentar.",
    "- NO repitas el hook palabra por palabra: el que lee ya escucho eso. El copy suma",
    "  contexto, remata la idea o pincha para que opinen.",
    "- 'hashtags' es UNA SOLA linea de 5 a 8 hashtags separados por espacio, cada uno con #.",
    "  Criterio de mezcla, en este orden de prioridad:",
    "   1) Los del video original que sean del TEMA (no los de formato vacio tipo #fyp #viral",
    "      #parati): son los que ya demostraron alcance en ese tema.",
    "   2) Los que ya le rinden al creador, si te los paso abajo: son su audiencia real.",
    "   3) Uno o dos en español del tema si el original venia en otro idioma — el creador",
    "      publica en español y los hashtags en ingles le traen una audiencia que no lo entiende.",
    "  Nada de inventar hashtags de marca ni de eventos que no existan.",
    "",
    `TIPOS DE HOOK validos para 'tipoHook': ${TIPOS_HOOK.join(", ")}.`,
    "'momentoDelGiro' se expresa como fraccion del video (ej: 'a los ~8s, sobre el 40%').",
    "'porQueFueViral': exactamente 2 lineas, sobre la MECANICA (por que retuvo/provoco), no sobre el tema.",
    "'sugerenciaVisual': que copiar del montaje (plano, ritmo de corte, texto en pantalla, b-roll) en 1-2 lineas.",
    "Respondes solo con el JSON pedido, todo en español.",
  ].join("\n");
}

// Los hashtags del post original. Los de formato vacio (#fyp, #viral) no
// dicen nada del tema y ensucian la mezcla: se filtran aca y no en el
// prompt, que es donde el modelo los ignora la mitad de las veces.
const HASHTAGS_VACIOS = new Set([
  "fyp", "fypシ", "foryou", "foryoupage", "parati", "paratii", "viral", "viralvideo",
  "trending", "tiktok", "reels", "reel", "instagram", "explore", "explorepage", "trend",
]);

function hashtagsDelOriginal(caption = "") {
  const found = String(caption).match(/#[\p{L}\p{N}_]+/gu) || [];
  const limpios = found
    .map((h) => h.trim())
    .filter((h) => !HASHTAGS_VACIOS.has(h.slice(1).toLowerCase()));
  return [...new Set(limpios)].slice(0, 15);
}

function userPrompt(item, transcript, transcriptNote, misHashtags = []) {
  const delOriginal = hashtagsDelOriginal(item.caption);
  return [
    "VIDEO VIRAL ORIGINAL",
    `Plataforma: ${item.platform} | Autor: @${item.authorUsername || "?"}${item.authorFollowers ? ` (${item.authorFollowers.toLocaleString("es")} seguidores)` : ""}`,
    // Un video pegado a mano en el planificador no trae metricas: el guion
    // no las necesita (sale de la transcripcion), pero el prompt no puede
    // reventar por eso.
    item.views
      ? `Vistas: ${item.views.toLocaleString("es")}${item.ratio ? ` (${item.ratio}x su audiencia)` : ""}${item.velocity ? ` | ${item.velocity.toLocaleString("es")} vistas/dia` : ""}`
      : "Vistas: desconocidas (video elegido a mano, no salio del radar)",
    item.durationSec ? `Duracion: ${Math.round(item.durationSec)}s` : "Duracion: desconocida",
    `Idioma de la busqueda que lo encontro: ${item.queryLang}`,
    "",
    `Texto/caption del post: ${(item.caption || "(sin caption)").replace(/\s+/g, " ").slice(0, 700)}`,
    delOriginal.length
      ? `Hashtags de TEMA del original (ya se filtraron los vacios tipo #fyp): ${delOriginal.join(" ")}`
      : "El original no trae hashtags de tema aprovechables.",
    misHashtags.length
      ? `Hashtags que YA le rinden al creador en su cuenta: ${misHashtags.join(" ")}`
      : "No tengo medidos los hashtags propios del creador: armá la línea sólo con los del tema.",
    "",
    "TRANSCRIPCION DEL AUDIO (esto es LO QUE DICE el video — es tu materia prima):",
    transcript ? transcript.slice(0, 6000) : `(no disponible — ${transcriptNote})`,
    "",
    transcript
      ? "PASO 1: llena 'cadenaDeIdeas' recorriendo la transcripcion de principio a fin, sin saltearte " +
        "ninguna afirmacion. PASO 2: escribi el guion recorriendo esa cadena completa, en orden, con la " +
        "voz del creador.\n" +
        "Antes de entregar, verifica las dos cosas:\n" +
        "  a) ¿Cada eslabon de 'cadenaDeIdeas' aparece en el desarrollo? Si falta uno, agregalo.\n" +
        "  b) ¿Un espectador que vio el original reconoceria que es el mismo video? Si no, te fuiste de tema."
      : "SIN TRANSCRIPCION: no sabes lo que dice el video, solo su caption. NO INVENTES el contenido. " +
        "Escribi el guion ciñendote estrictamente a lo que el caption afirma, sin agregar tesis, " +
        "comparaciones ni datos que no esten ahi. Deja claro en 'arcoNarrativo' que la estructura es inferida " +
        "y avisa en 'sugerenciaVisual' que conviene ver el original antes de grabar.",
  ].join("\n");
}

// --- Revision: el usuario edita a mano y pide otra pasada ---

export const CAMPOS_GUION = [
  "titulo", "hook", "desarrollo", "cierre", "cta", "duracionObjetivo",
  // El copy y los hashtags se revisan igual que el guion: "hacelo mas corto"
  // o "sacale los hashtags en ingles" son pedidos tan validos como los del texto.
  "copy", "hashtags",
];

// El modelo devuelve SOLO los campos que hay que cambiar, no el guion
// entero. Asi la preservacion de lo que el creador escribio a mano deja de
// depender de que el modelo obedezca una instruccion: los campos que no
// vienen en la respuesta son fisicamente imposibles de alterar, porque el
// merge los toma del guion existente.
//
// Se probo primero pidiendo el guion completo con la instruccion "cambia
// solo lo que te piden": el modelo reescribio igual una frase editada a
// mano y se comio 5 eslabones del desarrollo al pedirle acortar el hook.
const REVISION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    cambios: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          campo: { type: "string", enum: CAMPOS_GUION },
          texto: { type: "string" },
        },
        required: ["campo", "texto"],
      },
    },
    queCambie: { type: "string" },
    eslabonesFaltantes: { type: "array", items: { type: "string" } },
  },
  required: ["cambios", "queCambie", "eslabonesFaltantes"],
};

/**
 * Revisa un guion ya generado (y posiblemente editado a mano) siguiendo las
 * instrucciones del usuario.
 *
 * Dos cuidados que hacen la diferencia:
 *  - Las ediciones manuales del usuario son SAGRADAS: si el escribio una
 *    frase, esa frase queda salvo que pida cambiarla. Nada mata mas la
 *    confianza que pedir un retoque y que te reescriban todo.
 *  - La cadena de ideas del original sigue siendo la restriccion: una
 *    revision no puede desviar el guion del video que se esta adaptando.
 *
 * @param {object} idea  la idea guardada (trae source, transcript, estructura, guion)
 * @param {string} instrucciones  lo que el usuario quiere cambiar
 */
export async function reviseScript(idea, instrucciones, { openaiKey, lang = "es" } = {}) {
  if (!openaiKey) return { ok: false, error: "Falta OPENAI_API_KEY en el .env." };
  const pedido = String(instrucciones || "").trim().slice(0, 2000);
  if (!pedido) return { ok: false, error: "Escribí qué querés cambiar del guion." };

  const cadena = idea.estructura?.cadenaDeIdeas || [];
  const client = new OpenAI({ apiKey: openaiKey });

  const system = [
    "Sos el guionista de un creador. Recibis un guion YA ESCRITO (que el creador puede haber",
    "editado a mano) y un pedido de cambios. Devolves el guion revisado.",
    "",
    "PERFIL DEL CREADOR:",
    loadStyleGuide().profile,
    "",
    "COMO RESPONDES:",
    "En 'cambios' devolves UNICAMENTE los campos que hay que modificar, con su texto nuevo",
    `completo. Campos validos: ${CAMPOS_GUION.join(", ")}.`,
    "Un campo que no mencionas queda intacto — asi que NO lo incluyas 'por las dudas' ni para",
    "hacerle retoques que nadie pidio. Si te piden acortar el hook, 'cambios' trae UN solo",
    "elemento: hook. Nada mas.",
    "",
    "REGLAS INNEGOCIABLES:",
    "1. Si el creador edito una frase a mano, esa frase se respeta: es su voz, no la 'mejores'.",
    "   No corrijas estilo, ortografia ni redaccion de lo que no te pidieron.",
    "2. El guion sigue adaptando el mismo video original. No cambies de tema ni inventes",
    "   datos nuevos: la cadena de ideas de abajo es la columna vertebral.",
    "3. Si TOCAS el desarrollo, tiene que seguir recorriendo la cadena completa, en orden.",
    "   Acortar un campo nunca justifica tirar eslabones de otro.",
    "4. Español de Colombia, hablado, frases cortas, sin saludos de apertura.",
    "5. El CTA nunca promete recursos, links, cursos ni descargas.",
    "6. 'copy' es el texto que va debajo del video al publicarlo (1 a 3 lineas, sin emojis",
    "   decorativos) y 'hashtags' es UNA linea de 5 a 8 etiquetas separadas por espacio.",
    "   Tocalos SOLO si el pedido habla de ellos.",
    "",
    "'queCambie' es UNA linea diciendo que tocaste, para que el creador lo vea de un vistazo.",
    "'eslabonesFaltantes' lista los eslabones de la cadena que el guion RESULTANTE no cubre",
    "(vacio si estan todos). Se honesto: sirve para avisar, no para quedar bien.",
    "Respondes solo con el JSON pedido.",
  ].join("\n");

  const g = idea.guion || {};
  const user = [
    cadena.length ? "CADENA DE IDEAS DEL ORIGINAL (hay que recorrerla completa):" : "",
    ...cadena.map((c, i) => `  ${i + 1}. ${c}`),
    "",
    idea.transcript ? `TRANSCRIPCION DEL ORIGINAL:\n${idea.transcript.slice(0, 4000)}` : "",
    "",
    "GUION ACTUAL:",
    `TITULO: ${g.titulo || ""}`,
    `HOOK: ${g.hook || ""}`,
    `DESARROLLO: ${g.desarrollo || ""}`,
    `CIERRE: ${g.cierre || ""}`,
    `CTA: ${g.cta || ""}`,
    `DURACION OBJETIVO: ${g.duracionObjetivo || ""}`,
    `COPY DEL POST: ${g.copy || "(sin copy todavia)"}`,
    `HASHTAGS: ${g.hashtags || "(sin hashtags todavia)"}`,
    "",
    "LO QUE PIDE EL CREADOR:",
    pedido,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await client.chat.completions.create({
      model: MODEL,
      messages: [
        { role: "system", content: langSystem(system + fewShotBlock(), lang) },
        { role: "user", content: user },
      ],
      response_format: { type: "json_schema", json_schema: { name: "revision_guion", strict: true, schema: REVISION_SCHEMA } },
    });
    const content = res.choices?.[0]?.message?.content;
    if (!content) throw new Error("El modelo no devolvió la revisión.");
    const out = JSON.parse(content);

    // El merge es lo que garantiza la preservacion: se parte del guion
    // actual y solo se pisan los campos que vinieron en 'cambios'.
    const guion = { ...g };
    const tocados = [];
    for (const c of out.cambios || []) {
      if (!CAMPOS_GUION.includes(c.campo)) continue;
      if (typeof c.texto !== "string" || !c.texto.trim()) continue;
      if (c.texto === guion[c.campo]) continue; // devolvio lo mismo: no cuenta
      guion[c.campo] = c.texto;
      tocados.push(c.campo);
    }

    return {
      ok: true,
      guion,
      camposTocados: tocados,
      queCambie: tocados.length ? out.queCambie : lang === "en" ? "Nothing needed to change." : "No hizo falta cambiar nada.",
      eslabonesFaltantes: out.eslabonesFaltantes || [],
      revisadoAt: new Date().toISOString(),
    };
  } catch (err) {
    return { ok: false, error: `No se pudo revisar el guion: ${err.message}` };
  }
}

/**
 * Corre el pipeline completo para un video.
 * @param {object} item   video normalizado del radar
 * @returns {Promise<{ok:boolean, transcript, transcriptSource, adaptation, costUsd, error?}>}
 */
export async function adaptVideo(
  item,
  { openaiKey, deepgramKey, misHashtags = [], transcriptYaHecho = null, lang = "es" } = {}
) {
  if (!openaiKey) {
    return { ok: false, error: "Falta OPENAI_API_KEY en el .env: no se puede generar el guion." };
  }

  // --- (a) transcripcion ---
  let transcript = "";
  let transcriptSource = "no disponible";
  let transcriptNote = "";
  let costUsd = 0;

  // Ya transcrito antes (el planificador transcribe primero y adapta
  // despues, en dos botones): se reusa y no se le vuelve a pagar al
  // proveedor por resolver el mismo video.
  if (transcriptYaHecho?.transcript) {
    return adaptarDesdeTranscripcion(item, {
      openaiKey,
      misHashtags,
      transcript: transcriptYaHecho.transcript,
      transcriptSource: transcriptYaHecho.source || "transcripción guardada",
      transcriptNote: "",
      costUsd: 0,
      lang,
    });
  }

  // Via preferida: los subtitulos autogenerados de TikTok. Gratis, exactos
  // y sin descargar nada. Deepgram queda como respaldo (Instagram, o TikTok
  // sin subtitulos), aunque ahi muchas veces tampoco hay archivo de video.
  const src = await resolveSource(item);
  costUsd += src.costUsd || 0;

  if (src.transcript) {
    transcript = src.transcript;
    transcriptSource = src.source;
  } else if (src.videoUrl && deepgramKey) {
    const dg = await deepgramTranscribe(src.videoUrl, deepgramKey, { detectLanguage: true });
    if (dg.transcript) {
      transcript = dg.transcript;
      transcriptSource = `Deepgram (idioma detectado: ${dg.language || "?"})`;
    } else {
      transcriptNote = dg.error || "el video no tiene audio hablado (solo música o texto en pantalla)";
    }
  } else if (src.error) {
    transcriptNote = `no se pudo consultar el video: ${src.error}`;
  } else if (!src.videoUrl) {
    transcriptNote = "el video no tiene subtítulos automáticos y el proveedor no expone el archivo para transcribirlo";
  } else {
    transcriptNote = "falta DEEPGRAM_API_KEY en el .env para transcribir el audio";
  }

  return adaptarDesdeTranscripcion(item, {
    openaiKey,
    misHashtags,
    transcript,
    transcriptSource,
    transcriptNote,
    costUsd,
    lang,
  });
}

/**
 * (b)(c)(d) analisis + guion, en una sola llamada. Separado de la
 * transcripcion para que el planificador —que ya transcribio en un paso
 * anterior— pueda adaptar sin volver a pagarle al proveedor.
 */
async function adaptarDesdeTranscripcion(
  item,
  { openaiKey, misHashtags = [], transcript, transcriptSource, transcriptNote, costUsd = 0, lang = "es" }
) {
  const { profile, hasExamples } = loadStyleGuide();
  const client = new OpenAI({ apiKey: openaiKey });

  let out;
  try {
    const res = await client.chat.completions.create({
      model: MODEL,
      messages: [
        { role: "system", content: langSystem(systemPrompt(profile) + fewShotBlock(), lang) },
        { role: "user", content: userPrompt(item, transcript, transcriptNote, misHashtags) },
      ],
      response_format: { type: "json_schema", json_schema: { name: "adaptacion_viral", strict: true, schema: SCHEMA } },
    });
    const content = res.choices?.[0]?.message?.content;
    if (!content) throw new Error("El modelo no devolvio la adaptacion.");
    out = JSON.parse(content);
  } catch (err) {
    return { ok: false, transcript, transcriptSource, costUsd, error: `No se pudo generar el guion: ${err.message}` };
  }

  return {
    ok: true,
    transcript,
    transcriptSource,
    transcriptNote: transcript ? null : transcriptNote,
    costUsd: Number(costUsd.toFixed(3)),
    usedExamples: hasExamples,
    adaptation: {
      ...out,
      model: MODEL,
      generatedAt: new Date().toISOString(),
    },
  };
}
