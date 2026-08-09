import { useState } from "react";
import { History, X, Loader2, Trash2, DollarSign, Clock } from "lucide-react";
import { thumbUrl } from "../../lib/viralApi.js";

const fmtFecha = (iso) =>
  iso ? new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short" }) : "—";

const fmtTiempo = (iso) => (iso ? new Date(iso).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }) : "—");

export default function SavedSearches({ searches, activeId, onOpen, onDelete, onClearAll, busyId }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!searches?.length) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-slate-500">
            <History size={14} /> Busquedas guardadas
          </span>
          <span className="text-xs text-slate-400">
            {searches.length} busqueda{searches.length > 1 ? "s" : ""} en cache
          </span>
        </div>
        {confirmando ? (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-600">¿Borrar las {searches.length}?</span>
            <button
              onClick={() => {
                onClearAll();
                setConfirmando(false);
              }}
              className="rounded-lg bg-quemada px-2.5 py-1 font-bold text-white hover:bg-quemada/80"
            >
              Si
            </button>
            <button onClick={() => setConfirmando(false)} className="rounded-lg px-2.5 py-1 font-semibold text-slate-500 hover:bg-slate-100">
              No
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmando(true)}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-400 transition hover:bg-slate-100 hover:text-quemada"
          >
            <Trash2 size={12} /> Limpiar
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {searches.map((s) => {
          const activa = s.id === activeId;
          const thumb = thumbUrl(s.resumen?.thumbnailUrl);
          return (
            <button
              key={s.id}
              onClick={() => onOpen(s)}
              disabled={busyId === s.id}
              className={`group flex flex-col overflow-hidden rounded-xl border transition ${
                activa ? "border-accent ring-2 ring-accent/30" : "border-slate-200 hover:border-accent/40 hover:shadow-md"
              }`}
            >
              <div className="relative aspect-video overflow-hidden bg-slate-100">
                {thumb ? (
                  <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-300">
                    <History size={24} />
                  </div>
                )}
                {busyId === s.id && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <Loader2 size={16} className="animate-spin text-white" />
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col gap-2 bg-white p-3">
                <div>
                  <h3 className="line-clamp-2 text-xs font-bold text-slate-900">{s.terms.join(" · ") || "sin termino"}</h3>
                  <p className="text-[11px] text-slate-500">{s.resumen?.finales ?? 0} videos encontrados</p>
                </div>

                <div className="flex flex-wrap gap-2 text-[10px] text-slate-600">
                  {s.mode === "economico" && <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">Prueba</span>}
                  <span className="flex items-center gap-0.5">
                    <Clock size={10} /> {fmtFecha(s.updatedAt)} {fmtTiempo(s.updatedAt)}
                  </span>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(s);
                  }}
                  className="mt-auto flex items-center justify-center gap-1 rounded-lg border border-slate-200 py-1.5 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-quemada"
                >
                  <X size={11} /> Borrar
                </button>
              </div>
            </button>
          );
        })}
      </div>

      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <DollarSign size={12} className="text-sana" />
        Reabrir una busqueda guardada sale <b>USD 0,00</b>. Solo "Buscar" y "Actualizar cache" gastan presupuesto.
      </p>
    </div>
  );
}
