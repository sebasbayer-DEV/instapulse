// Selector de idioma ES / EN (ver lib/i18n.js).
import { setLang, useLang } from "../../lib/i18n.js";

export default function LangToggle({ dark = false, className = "" }) {
  const lang = useLang();
  const base = dark ? "border-white/15 bg-white/5" : "border-slate-200 bg-white shadow-sm";
  return (
    <div role="group" aria-label="Idioma / Language" className={`flex rounded-xl border p-0.5 text-xs font-bold ${base} ${className}`}>
      {[
        ["es", "ES"],
        ["en", "EN"],
      ].map(([id, label]) => (
        <button
          key={id}
          onClick={() => setLang(id)}
          aria-pressed={lang === id}
          className={`rounded-lg px-2.5 py-1.5 transition ${
            lang === id ? (dark ? "bg-ambar text-carbon" : "bg-carbon text-white") : dark ? "text-marfil/60 hover:text-marfil" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
