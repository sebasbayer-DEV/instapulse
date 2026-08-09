import { useState } from "react";
import { History, X, Loader2, Trash2 } from "lucide-react";
import { thumbUrl } from "../../lib/viralApi.js";

const fmtFecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short" }) : "");

export default function SavedSearches({ searches, activeId, onOpen, onDelete, onClearAll, busyId }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!searches?.length) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <History size={12} /> Guardadas ({searches.length})
        </span>
        {confirmando ? (
          <div className="flex items-center gap-1 text-[11px]">
            <button
              onClick={() => {
                onClearAll();
                setConfirmando(false);
              }}
              className="rounded px-2 py-0.5 bg-quemada text-white font-semibold"
            >
              Borrar
            </button>
            <button onClick={() => setConfirmando(false)} className="rounded px-2 py-0.5 text-slate-600">
              No
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmando(true)}
            className="text-[11px] font-semibold text-slate-400 hover:text-quemada"
          >
            <Trash2 size={12} className="inline" /> Limpiar
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {searches.map((s) => {
          const activa = s.id === activeId;
          const thumb = thumbUrl(s.resumen?.thumbnailUrl);
          return (
            <button
              key={s.id}
              onClick={() => onOpen(s)}
              disabled={busyId === s.id}
              title={s.terms.join(", ")}
              className={`group relative h-16 w-16 rounded-lg overflow-hidden border-2 transition flex-shrink-0 ${
                activa ? "border-accent ring-1 ring-accent/40" : "border-slate-200 hover:border-accent/40"
              }`}
            >
              {thumb ? (
                <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover group-hover:scale-110 transition" />
              ) : (
                <div className="h-full w-full flex items-center justify-center bg-slate-100 text-slate-300">
                  <History size={16} />
                </div>
              )}

              {busyId === s.id && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <Loader2 size={12} className="animate-spin text-white" />
                </div>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(s);
                }}
                className="absolute -top-1 -right-1 bg-slate-900 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition"
              >
                <X size={10} className="text-white" />
              </button>

              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-1">
                <span className="text-[9px] text-white font-bold truncate">{s.terms.join(" ")}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
