// ============================================================
//  VIRAL RADAR — Perfil de voz del creador.
//
//  Lee estilo_sebas.md (raiz del repo) en caliente: el usuario puede
//  pegar/editar sus guiones sin reiniciar el servidor. De ahi salen:
//   - PERFIL: el contexto que usa el clasificador "Sebas Fit".
//   - GUIONES: los few-shot examples que usa el generador de guiones.
//
//  Si el archivo no existe (o esta vacio), se cae al perfil por defecto
//  y el modulo sigue funcionando — solo que sin ejemplos, y el resultado
//  suena mas generico. Eso se le avisa a la UI con `hasExamples: false`.
// ============================================================

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { DATA_DIR } from "../dataDir.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// lib/viral -> lib -> src -> server -> raiz del repo
const REPO_ROOT = path.resolve(__dirname, "../../../../");

// Orden de resolucion, del mas explicito al de fabrica:
//   1. VIRAL_STYLE_FILE, si alguien apunto a otro lado a proposito.
//   2. El archivo dentro de DATA_DIR — es el que escribe el importador de
//      guiones. Va ahi y no en el repo porque en produccion el disco del
//      contenedor es efimero: el Volume es lo unico que sobrevive a un
//      redeploy, y ademas cargar guiones no deberia exigir un git push.
//   3. El estilo_sebas.md del repo (plantilla y modo local de siempre).
export const STYLE_FILE_DATA = () => path.join(DATA_DIR, "estilo_sebas.md");

const STYLE_FILE = () => {
  if (process.env.VIRAL_STYLE_FILE) return process.env.VIRAL_STYLE_FILE;
  const enData = STYLE_FILE_DATA();
  if (fs.existsSync(enData)) return enData;
  return path.join(REPO_ROOT, "estilo_sebas.md");
};

// Topes: un prompt con 30 guiones completos puede irse a 100k+ caracteres y
// disparar el costo por llamada. Se recortan agresivamente — para imitar una
// voz, 30 arranques + estructura pesan mas que 30 guiones integros.
const MAX_SCRIPTS = 30;
const MAX_CHARS_PER_SCRIPT = 1400;
const MAX_TOTAL_CHARS = 34_000;

export const DEFAULT_PROFILE = `Creador colombiano. Formato: hablado a camara, sin bailes ni lip-sync.
Tono: opinion directa y sarcasmo medido; arranca en seco, nunca con "hola chicos".
Recursos: story time con datos verificables, contraste (todos creen X / la realidad es Y),
confesion propia, dato que incomoda.
Temas: IA y tecnologia, mentalidad, habitos, cultura colombiana, dating y vida moderna.
NO hace: bailes, retos de baile, lip-sync, pranks, camara oculta, reacciones puras,
ASMR/satisfying, tutoriales visuales, gaming — nada donde el valor este en lo visual
y no en lo que se dice.`;

// Cache en memoria invalidada por mtime: leer y trocear el archivo en cada
// request seria tonto, pero tampoco queremos obligar a reiniciar tras editarlo.
let cached = null; // { mtimeMs, size, value }

function splitScripts(body) {
  // Los comentarios HTML se sacan ANTES de trocear: la plantilla trae un
  // ejemplo comentado que contiene un "---" adentro y, si se troceara
  // primero, ese separador partiria el comentario y sus pedazos pasarian
  // por guiones reales.
  return body
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^\s*>.*$/gm, "") // instrucciones en blockquote de la plantilla
    .split(/^\s*---+\s*$/m)
    .map((s) => s.trim())
    .filter((s) => s.length > 60) // descarta separadores sueltos y notas cortas
    .slice(0, MAX_SCRIPTS)
    .map((s) => (s.length > MAX_CHARS_PER_SCRIPT ? `${s.slice(0, MAX_CHARS_PER_SCRIPT)}…` : s));
}

// Toma el bloque "## PERFIL" si existe; si no, el perfil por defecto.
function extractProfile(raw) {
  // `$(?![\s\S])` = fin absoluto del archivo (JS no tiene \Z).
  const m = raw.match(/^##\s*PERFIL\s*$([\s\S]*?)(?=^##\s|$(?![\s\S]))/m);
  const body = m?.[1]?.replace(/<!--[\s\S]*?-->/g, "").trim();
  return body && body.length > 40 ? body : DEFAULT_PROFILE;
}

// Toma lo que venga despues de "## GUIONES"; si no hay encabezado, todo el archivo.
function extractScriptsBody(raw) {
  const m = raw.match(/^##\s*GUIONES\s*$([\s\S]*)/m);
  return m ? m[1] : raw;
}

/**
 * @returns {{ profile:string, scripts:string[], hasExamples:boolean, source:string|null }}
 */
export function loadStyleGuide() {
  const file = STYLE_FILE();
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return { profile: DEFAULT_PROFILE, scripts: [], hasExamples: false, source: null };
  }

  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) return cached.value;

  let raw = "";
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch {
    return { profile: DEFAULT_PROFILE, scripts: [], hasExamples: false, source: null };
  }

  let scripts = splitScripts(extractScriptsBody(raw));

  // Tope global de caracteres: si el usuario pego 30 guiones larguisimos,
  // se recortan por el final (los mas viejos) hasta entrar en presupuesto.
  let total = scripts.reduce((s, x) => s + x.length, 0);
  while (scripts.length > 3 && total > MAX_TOTAL_CHARS) {
    total -= scripts.pop().length;
  }

  const value = {
    profile: extractProfile(raw),
    scripts,
    hasExamples: scripts.length > 0,
    source: file,
  };
  cached = { mtimeMs: stat.mtimeMs, size: stat.size, value };
  return value;
}

/** Bloque de few-shots listo para inyectar en un prompt (vacio si no hay). */
export function fewShotBlock() {
  const { scripts } = loadStyleGuide();
  if (!scripts.length) return "";
  return [
    "",
    "GUIONES REALES DEL CREADOR (imita esta voz, ritmo y forma de arrancar — NO copies los temas):",
    ...scripts.map((s, i) => `\n--- EJEMPLO ${i + 1} ---\n${s}`),
    "--- FIN DE EJEMPLOS ---",
    "",
  ].join("\n");
}

// ============================================================
//  Importar los guiones desde las publicaciones del propio creador.
//
//  Es la mejor fuente posible de "su voz": no es una imitacion ni una
//  descripcion, son las palabras exactas que dijo a camara, sacadas de la
//  transcripcion de sus propios Reels. Y ordenadas por engagement, asi el
//  modelo aprende de lo que le FUNCIONO, no de todo lo que publico.
//
//  Solo usa posts YA transcritos: transcribir aca adentro convertiria un
//  boton en una espera de varios minutos con costo. Si faltan, se dice
//  cuantos hay y se manda a correr la transcripcion.
// ============================================================

const MIN_CHARS_GUION = 200; // menos que esto no es un guion, es un pie de foto

/**
 * @param posts  analysis.posts (traen transcript, engagementRate, caption…)
 * @param max    cuantos guiones escribir (30 = el tope que lee el prompt)
 * @returns {{ok:boolean, escritos:number, disponibles:number, file:string, error?:string}}
 */
export function importStyleFromPosts(posts = [], { max = MAX_SCRIPTS } = {}) {
  const candidatos = posts
    .filter((p) => (p.transcript || "").trim().length >= MIN_CHARS_GUION)
    .sort((a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0));

  if (!candidatos.length) {
    return {
      ok: false,
      escritos: 0,
      disponibles: 0,
      file: STYLE_FILE_DATA(),
      error:
        "Ninguna de tus publicaciones tiene transcripción todavía. Corré primero “Transcribir reels” " +
        "en el análisis de contenido y volvé a intentar: de ahí salen los guiones.",
    };
  }

  const elegidos = candidatos.slice(0, max);
  const bloques = elegidos.map((p, i) => {
    const titulo = (p.caption || "")
      .replace(/\s+/g, " ")
      .replace(/#[\p{L}\p{N}_]+/gu, "")
      .trim()
      .slice(0, 90);
    const meta = [
      p.engagementRate != null ? `ER ${p.engagementRate}%` : "",
      p.insights?.reach ? `${p.insights.reach.toLocaleString("es-CO")} de alcance` : "",
      p.timestamp ? new Date(p.timestamp).toLocaleDateString("es-CO") : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return [
      `## ${titulo || `Guion ${i + 1}`}`,
      meta ? `<!-- ${meta}${p.permalink ? ` — ${p.permalink}` : ""} -->` : "",
      "",
      p.transcript.trim(),
    ]
      .filter(Boolean)
      .join("\n");
  });

  // El PERFIL se conserva tal cual estaba: lo escribio el creador (o es el
  // de fabrica) y no sale de ninguna transcripcion. Solo se reemplaza el
  // bloque de GUIONES.
  const perfilActual = extractProfile(readRaw(STYLE_FILE()));
  const contenido = [
    "# Estilo Sebas — guía de voz y guiones de referencia",
    "",
    "> Generado automáticamente desde las transcripciones de tus propias publicaciones,",
    `> ordenadas de mayor a menor engagement (${elegidos.length} de ${candidatos.length} disponibles).`,
    "> Volver a importar reemplaza esta sección; el PERFIL de abajo se respeta.",
    "",
    "---",
    "",
    "## PERFIL",
    "",
    perfilActual,
    "",
    "---",
    "",
    "## GUIONES",
    "",
    bloques.join("\n\n---\n\n"),
    "",
  ].join("\n");

  const file = STYLE_FILE_DATA();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contenido, "utf8");
  cached = null; // el proximo loadStyleGuide relee de disco

  return { ok: true, escritos: elegidos.length, disponibles: candidatos.length, file };
}

function readRaw(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

/** Estado del archivo de estilo, para mostrarlo en la UI. */
export function styleStatus() {
  const g = loadStyleGuide();
  return {
    ok: true,
    hasExamples: g.hasExamples,
    scriptCount: g.scripts.length,
    // Dentro del repo se muestra la ruta relativa (es la que el usuario
    // edita a mano); el archivo importado vive fuera, asi que se nombra
    // por lo que es y no por una ruta con "../.." que no dice nada.
    file: !g.source
      ? "estilo_sebas.md"
      : g.source === STYLE_FILE_DATA()
        ? "estilo_sebas.md (importado de tus publicaciones)"
        : path.relative(REPO_ROOT, g.source),
    importado: g.source === STYLE_FILE_DATA(),
    usingDefaultProfile: g.profile === DEFAULT_PROFILE,
  };
}
