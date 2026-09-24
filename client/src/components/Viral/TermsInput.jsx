// Input de términos del radar: uno o varios a la vez.
//
// Se escribe y se agrega con Enter o coma. Un solo término también es
// válido — de hecho es el caso normal — pero el presupuesto se reparte
// entre todos los que haya, así que la UI muestra cuánto le toca a cada uno.
import { useState } from "react";
import { Search, X } from "lucide-react";
import { tx } from "../../lib/i18n.js";

export default function TermsInput({ terms, onChange, maxTerms = 5, perTerm }) {
  const [draft, setDraft] = useState("");

  const add = (raw) => {
    // Pegar "ia, hábitos, dating" agrega los tres de una.
    const nuevos = String(raw)
      .split(",")
      .map((t) => t.trim().replace(/\s+/g, " "))
      .filter(Boolean);
    if (!nuevos.length) return;
    const merged = [...terms];
    for (const t of nuevos) {
      if (merged.length >= maxTerms) break;
      if (!merged.some((x) => x.toLowerCase() === t.toLowerCase())) merged.push(t);
    }
    onChange(merged);
    setDraft("");
  };

  const remove = (t) => onChange(terms.filter((x) => x !== t));

  const onKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      // Enter con el input vacío deja pasar el submit del formulario (buscar).
      if (!draft.trim()) return;
      e.preventDefault();
      add(draft);
    } else if (e.key === "Backspace" && !draft && terms.length) {
      remove(terms[terms.length - 1]);
    }
  };

  const lleno = terms.length >= maxTerms;

  return (
    <div className="flex flex-1 flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 transition focus-within:border-accent-light focus-within:bg-white">
      <Search size={16} className="shrink-0 text-slate-400" />

      {terms.map((t) => (
        <span
          key={t}
          className="flex items-center gap-1 rounded-full bg-accent/10 py-1 pl-2.5 pr-1 text-xs font-semibold text-accent"
        >
          {t}
          {perTerm ? <span className="font-normal opacity-60">{perTerm}</span> : null}
          <button
            type="button"
            onClick={() => remove(t)}
            className="rounded-full p-0.5 transition hover:bg-accent/20"
            title={tx(`Quitar “${t}”`, `Remove “${t}”`)}
          >
            <X size={11} />
          </button>
        </span>
      ))}

      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        // Al salir del campo no se pierde lo tipeado: se agrega como término.
        onBlur={() => draft.trim() && add(draft)}
        disabled={lleno}
        placeholder={
          lleno
            ? tx(`Máximo ${maxTerms} términos`, `Up to ${maxTerms} terms`)
            : terms.length
              ? tx("Otro término… (Enter para agregar)", "Another term… (Enter to add)")
              : tx("Palabra clave, hashtag o tema — en cualquier idioma", "Keyword, hashtag or topic — in any language")
        }
        className="min-w-[180px] flex-1 bg-transparent py-1 text-sm text-slate-900 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
      />
    </div>
  );
}
