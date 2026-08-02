// ============================================================
//  Búsquedas guardadas del radar.
//
//  Antes los resultados vivían sólo en memoria del navegador: refrescar la
//  página los borraba y había que volver a buscar. Acá quedan listadas y
//  reabrirlas lee de la caché — cuesta cero. Por eso el botón dice
//  "gratis": la diferencia entre reabrir y volver a buscar es plata, y
//  tiene que estar a la vista.
//
//  Si la caché de una búsqueda venció, reabrir devuelve 409 y se avisa en
//  vez de gastar por su cuenta.
// ============================================================
import { useState } from "react";
import { History, X, Loader2, Trash2, DollarSign } from "lucide-react";
import { thumbUrl } from "../../lib/viralApi.js";

const fmtFecha = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
    : "";

export default function SavedSearches({ searches, activeId, onOpen, onDelete, onClearAll, busyId }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!searches?.length) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <History size={13} /> Búsquedas guardadas
        </span>
        <span className="text-[11px] text-slate-400">
          Quedan acá hasta que las borres. Volver a abrirlas no le pide nada al proveedor.
        </span>
        {confirmando ? (
          <span className="ml-auto flex items-center gap-1.5 text-[11px]">
            <span className="text-slate-500">¿Borrar las {searches.length}?</span>
            <button
              onClick={() => {
                onClearAll();
                setConfirmando(false);
              }}
              className="rounded-lg bg-quemada px-2 py-1 font-bold text-white"
            >
              Sí, borrar
            </button>
            <button onClick={() => setConfirmando(false)} className="rounded-lg px-2 py-1 font-semibold text-slate-500">
              No
            </button>
          </span>
        ) : (
          <button
            onClick={() => setConfirmando(true)}
            className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 transition hover:bg-slate-50 hover:text-quemada"
          >
            <Trash2 size={11} /> Eliminar todas
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {searches.map((s) => {
          const activa = s.id === activeId;
          const thumb = thumbUrl(s.resumen?.thumbnailUrl);
          return (
            <div
              key={s.id}
              className={`flex items-stretch overflow-hidden rounded-xl border transition ${
                activa ? "border-accent bg-accent/5" : "border-slate-200 bg-white hover:border-accent/40"
              }`}
            >
              <button
                onClick={() => onOpen(s)}
                disabled={busyId === s.id}
                title={`${s.terms.join(", ")} · ${s.resumen?.finales ?? 0} videos · guardada el ${fmtFecha(s.updatedAt)}`}
                className="flex items-center gap-2 py-1.5 pl-1.5 pr-2.5 text-left"
              >
                {thumb ? (
                  <img src={thumb} alt="" loading="lazy" className="h-10 w-8 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-10 w-8 items-center justify-center rounded-lg bg-slate-100 text-[9px] text-slate-400">
                    —
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block max-w-[220px] truncate text-xs font-bold text-slate-800">
                    {s.terms.join(" · ") || "sin término"}
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] text-slate-500">
                    <b className="text-slate-700">{s.resumen?.finales ?? 0}</b> videos
                    {s.mode === "economico" && <span className="text-emerald-700">prueba</span>}
                    <span className="text-slate-400">{fmtFecha(s.updatedAt)}</span>
                  </span>
                </span>
                {busyId === s.id && <Loader2 size={12} className="animate-spin text-accent" />}
              </button>
              <button
                onClick={() => onDelete(s)}
                title="Quitar del historial"
                className="flex items-center border-l border-slate-200 px-1.5 text-slate-300 transition hover:bg-slate-50 hover:text-quemada"
              >
                <X size={12} />
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
        <DollarSign size={11} /> Reabrir una búsqueda guardada sale USD 0,00. Sólo “Buscar” y “Actualizar caché” gastan.
      </p>
    </div>
  );
}
