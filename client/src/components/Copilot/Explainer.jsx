// Respuesta explicada del copiloto: un resumen corto y bloques con qué
// hacer, por qué (con el dato de la cuenta en palabras) y cómo. Pensado
// para quien no sabe leer métricas: frases completas y jerarquía clara.
import { tx } from "../../lib/i18n.js";

export default function Explainer({ ex }) {
  if (!ex) return null;
  return (
    <div className="space-y-4">
      {ex.summary && <p className="text-[15px] leading-relaxed text-slate-800">{ex.summary}</p>}
      {ex.blocks?.map((b, i) => (
        <div key={i} className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <p className="text-[15px] font-extrabold leading-snug text-slate-900">{b.title}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{b.what}</p>
          {b.why && (
            <p className="mt-2.5 border-l-2 border-ambar pl-3 text-sm leading-relaxed text-slate-600">
              <strong className="text-slate-800">{tx("Por qué: ", "Why: ")}</strong>{b.why}
            </p>
          )}
          {b.how && (
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              <strong className="text-slate-800">{tx("Cómo: ", "How: ")}</strong>{b.how}
            </p>
          )}
        </div>
      ))}
      {ex.nextStep && (
        <p className="text-sm leading-relaxed text-slate-800"><strong>{tx("Siguiente paso: ", "Next step: ")}</strong>{ex.nextStep}</p>
      )}
    </div>
  );
}
