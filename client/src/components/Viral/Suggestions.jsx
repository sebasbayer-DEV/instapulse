// Términos recomendados para ESTA cuenta.
//
// No son sugerencias genéricas: salen de las categorías, hooks y hashtags
// que InstaPulse ya midió como los que mejor rinden. Cada chip explica en
// una línea de dónde sale, para que la recomendación no sea un oráculo.
import { useEffect, useState } from "react";
import { Sparkles, RefreshCw, Plus, Check, Loader2, Hash } from "lucide-react";
import { getSuggestions } from "../../lib/viralApi.js";

// El origen de la sugerencia se marca con un punto, no con una etiqueta:
// con veinte chips en pantalla, veinte etiquetas de colores son ruido. El
// texto completo vive en el tooltip, junto al porqué.
const ORIGEN_PUNTO = {
  categoría: "bg-accent",
  hook: "bg-brand-purple",
  hashtag: "bg-sana",
  mezcla: "bg-slate-300",
};

function Chip({ s, activo, onToggle, icon: Icon = Plus }) {
  const porQue = [s.origen && `Sale de tu ${s.origen}`, s.porQue].filter(Boolean).join(" — ");
  return (
    <button
      type="button"
      onClick={onToggle}
      title={porQue}
      className={`group flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
        activo
          ? "border-accent bg-accent text-white"
          : "border-slate-200 bg-white text-slate-700 hover:border-accent/40 hover:bg-accent/5"
      }`}
    >
      {activo ? (
        <Check size={12} />
      ) : s.origen ? (
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${ORIGEN_PUNTO[s.origen] || ORIGEN_PUNTO.mezcla}`} />
      ) : (
        <Icon size={12} className="opacity-50" />
      )}
      {s.termino}
    </button>
  );
}

export default function Suggestions({ terms, onToggleTerm, maxTerms }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = (force = false) => {
    setLoading(true);
    setError(null);
    getSuggestions({ force })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(false);
  }, []);

  const activo = (t) => terms.some((x) => x.toLowerCase() === t.toLowerCase());
  const lleno = terms.length >= maxTerms;

  if (loading && !data) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500">
        <Loader2 size={13} className="animate-spin" /> Buscando qué te conviene buscar…
      </div>
    );
  }

  // Sin análisis de categorías todavía: se explica qué falta, no se esconde.
  if (error) {
    return (
      <div className="rounded-xl border border-alerta/30 bg-alerta/10 px-4 py-2.5 text-xs leading-snug text-slate-700">
        <b>Todavía no puedo recomendarte términos.</b> {error}
      </div>
    );
  }

  const sugerencias = data?.sugerencias || [];
  const propios = data?.hashtagsPropios || [];
  if (!sugerencias.length && !propios.length) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <Sparkles size={13} className="text-accent" /> Recomendado para vos
        </span>
        <span className="text-[11px] text-slate-400">
          Según las categorías, hooks y hashtags que mejor te rinden.
          {data?.degraded && " (sin IA: son tus categorías tal cual)"}
        </span>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={loading}
          title="Recalcular con tu rendimiento más reciente"
          className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 disabled:opacity-40"
        >
          {loading ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />} Recalcular
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {sugerencias.map((s) => (
          <Chip
            key={s.termino}
            s={s}
            activo={activo(s.termino)}
            onToggle={() => (!activo(s.termino) && lleno ? null : onToggleTerm(s.termino))}
          />
        ))}
      </div>

      {propios.length > 0 && (
        <div className="mt-2.5 border-t border-slate-100 pt-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
            <Hash size={11} /> Tus hashtags que mejor rinden
          </div>
          <div className="flex flex-wrap gap-1.5">
            {propios.map((s) => (
              <Chip
                key={s.termino}
                s={s}
                icon={Hash}
                activo={activo(s.termino)}
                onToggle={() => (!activo(s.termino) && lleno ? null : onToggleTerm(s.termino))}
              />
            ))}
          </div>
        </div>
      )}

      {lleno && (
        <p className="mt-2 text-[11px] text-slate-400">
          Llegaste a {maxTerms} términos. Quitá uno para agregar otro.
        </p>
      )}
    </div>
  );
}
