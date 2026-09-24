// ============================================================
//  Idioma de la interfaz: español (por defecto) o inglés.
//
//  Cada texto va con sus dos versiones al lado, donde se usa:
//
//      tx("Guardar cambios", "Save changes")
//
//  Sin archivos de claves: el texto en español sigue siendo la fuente y el
//  inglés queda pegado a él, así nadie agrega un texto nuevo sin ver que
//  falta su traducción. Si el inglés falta, se muestra el español.
//
//  Cambiar de idioma re-renderiza toda la app (App se suscribe con useLang)
//  y le avisa al backend por el header X-Lang (textos del análisis e IA).
// ============================================================
import { useEffect, useState } from "react";

const KEY = "cp_lang";
const listeners = new Set();

function initial() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "es" || saved === "en") return saved;
  } catch {
    /* sin storage */
  }
  return typeof navigator !== "undefined" && /^en\b/i.test(navigator.language || "") ? "en" : "es";
}

let current = initial();
if (typeof document !== "undefined") document.documentElement.lang = current;

export const getLang = () => current;

/** Locale para fechas y números (toLocaleString / toLocaleDateString). */
export const locale = () => (current === "en" ? "en-US" : "es");

export function setLang(lang) {
  if (lang !== "es" && lang !== "en") return;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* sin storage: solo no se recuerda */
  }
  document.documentElement.lang = lang;
  listeners.forEach((fn) => fn(lang));
}

/** Texto en el idioma actual. */
export function tx(es, en) {
  return current === "en" && en != null ? en : es;
}

/** Hook para componentes que deben re-renderizar al cambiar el idioma. */
export function useLang() {
  const [lang, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    return () => listeners.delete(set);
  }, []);
  return lang;
}
