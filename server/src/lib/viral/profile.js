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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// lib/viral -> lib -> src -> server -> raiz del repo
const REPO_ROOT = path.resolve(__dirname, "../../../../");

const STYLE_FILE = () => process.env.VIRAL_STYLE_FILE || path.join(REPO_ROOT, "estilo_sebas.md");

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

/** Estado del archivo de estilo, para mostrarlo en la UI. */
export function styleStatus() {
  const g = loadStyleGuide();
  return {
    ok: true,
    hasExamples: g.hasExamples,
    scriptCount: g.scripts.length,
    file: g.source ? path.relative(REPO_ROOT, g.source) : "estilo_sebas.md",
    usingDefaultProfile: g.profile === DEFAULT_PROFILE,
  };
}
