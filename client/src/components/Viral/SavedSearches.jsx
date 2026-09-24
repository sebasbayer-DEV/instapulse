// Búsquedas guardadas: una tira compacta de miniaturas. Ocupa poco pero se ve,
// porque es el atajo para reabrir una búsqueda sin volver a gastar créditos.
import { useState } from "react";
import { History, X, Loader2, Trash2 } from "lucide-react";
import { thumbUrl } from "../../lib/viralApi.js";
import { tx } from "../../lib/i18n.js";

export default function SavedSearches({ searches, activeId, onOpen, onDelete, onClearAll, busyId }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!searches?.length) return null;

  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2">
      <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
        <History size={12} /> {tx("Guardadas", "Saved")}
      </span>

      {/* Scroll horizontal: con muchas búsquedas la tira no crece hacia abajo. */}
      <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-0.5">
        {searches.map((s) => {
          const activa = s.id === activeId;
          const thumb = thumbUrl(s.resumen?.thumbnailUrl);
          const titulo = s.terms.join(", ");
          return (
            <div key={s.id} className="group relative shrink-0">
              <button
                onClick={() => onOpen(s)}
                disabled={busyId === s.id}
                title={tx(`Reabrir “${titulo}” (sin gastar créditos)`, `Reopen “${titulo}” (no credits spent)`)}
                className={`block h-10 w-10 overflow-hidden rounded-lg border-2 transition ${
                  activa ? "border-accent ring-1 ring-accent/40" : "border-slate-200 hover:border-accent/50"
                }`}
              >
                {thumb ? (
                  <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-slate-100 text-[9px] font-bold text-slate-400">
                    {titulo.slice(0, 2).toUpperCase()}
                  </span>
                )}
                {busyId === s.id && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                    <Loader2 size={12} className="animate-spin text-white" />
                  </span>
                )}
              </button>
              <button
                onClick={() => onDelete(s)}
                title={tx("Eliminar esta búsqueda", "Delete this search")}
                className="absolute -right-1 -top-1 rounded-full bg-slate-900 p-0.5 opacity-0 transition group-hover:opacity-100"
              >
                <X size={9} className="text-white" />
              </button>
            </div>
          );
        })}
      </div>

      {confirmando ? (
        <span className="flex shrink-0 items-center gap-1 text-[11px]">
          <button onClick={() => { onClearAll(); setConfirmando(false); }} className="rounded bg-quemada px-2 py-0.5 font-bold text-white">{tx("Borrar", "Delete")}</button>
          <button onClick={() => setConfirmando(false)} className="rounded px-1.5 py-0.5 text-slate-500">No</button>
        </span>
      ) : (
        <button onClick={() => setConfirmando(true)} title={tx("Borrar todas las búsquedas guardadas", "Delete all saved searches")} className="shrink-0 text-slate-300 transition hover:text-quemada">
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}
