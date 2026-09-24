import { useState } from "react";
import { formatStyle, fmtFecha } from "../../lib/plannerHelpers.js";
import { ChevronRight, Plus } from "lucide-react";
import { tx } from "../../lib/i18n.js";

const FORMAT_ICON = { Reel: "🎬", Carrusel: "🖼️", Foto: "📷" };
const ESTADOS = ["planeado", "grabado", "editado", "publicado", "descartado"];
// Getters: se traducen al leerlos en cada render.
const ESTADO_LABELS = {
  get planeado() { return tx("📋 Planeado", "📋 Planned"); },
  get grabado() { return tx("🎥 Grabado", "🎥 Shot"); },
  get editado() { return tx("✏️ Editado", "✏️ Edited"); },
  get publicado() { return tx("✅ Publicado", "✅ Published"); },
  get descartado() { return tx("🚫 Descartado", "🚫 Discarded"); },
};
const ESTADO_COLORS = {
  planeado: "bg-slate-50 border-slate-200",
  grabado: "bg-amber-50 border-amber-200",
  editado: "bg-sky-50 border-sky-200",
  publicado: "bg-sana/10 border-sana/30",
  descartado: "bg-slate-50 border-slate-200",
};

export default function PlannerKanban({ plan, onSelect, onChangeEstado, onAdd }) {
  const [draggedItem, setDraggedItem] = useState(null);
  const [dragSource, setDragSource] = useState(null);

  const handleDragStart = (e, item) => {
    setDraggedItem(item);
    setDragSource(item.estado);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e, targetEstado) => {
    e.preventDefault();
    if (draggedItem && dragSource !== targetEstado) {
      onChangeEstado(draggedItem, targetEstado);
    }
    setDraggedItem(null);
    setDragSource(null);
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragSource(null);
  };

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-4 min-w-full p-4 bg-slate-100 rounded-2xl">
        {ESTADOS.map((estado) => {
          const items = plan.filter((p) => p.estado === estado);
          return (
            <div
              key={estado}
              className={`flex-shrink-0 w-80 rounded-lg border-2 ${ESTADO_COLORS[estado]} flex flex-col max-h-[600px]`}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, estado)}
            >
              {/* Encabezado */}
              <div className="border-b p-3 bg-white/50 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {ESTADO_LABELS[estado]}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {tx(
                      `${items.length} pieza${items.length === 1 ? "" : "s"}`,
                      `${items.length} piece${items.length === 1 ? "" : "s"}`
                    )}
                  </p>
                </div>
                <button
                  onClick={() => onAdd?.({ estado })}
                  title={tx("Crear nueva pieza en este estado", "Create a new piece in this status")}
                  className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:border-accent"
                >
                  <Plus size={14} /> {tx("Añadir", "Add")}
                </button>
              </div>

              {/* Tarjetas */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {items.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    {tx("Sin contenido", "No content")}
                  </p>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item)}
                      onDragEnd={handleDragEnd}
                      onClick={() => onSelect(item.id)}
                      className={`p-3 rounded-lg bg-white border border-slate-200 cursor-move transition ${
                        draggedItem?.id === item.id ? "opacity-50" : ""
                      } hover:shadow-md hover:border-accent/40`}
                    >
                      <div className="flex items-start gap-2">
                        <span className="text-sm font-medium">
                          {FORMAT_ICON[item.formato] || "📄"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {item.titulo || tx("Sin título", "Untitled")}
                          </p>
                          {item.fecha && (
                            <p className="text-[10px] text-slate-500 mt-1">
                              {fmtFecha(item.fecha)}
                              {item.hora && ` · ${item.hora}`}
                            </p>
                          )}
                          {item.concepto && (
                            <p className="text-[10px] text-slate-600 mt-1 line-clamp-2">
                              {item.concepto}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Indicadores */}
                      <div className="mt-2 flex items-center gap-1 text-[10px]">
                        {item.prediccion && (
                          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-accent-light">
                            🔮 {item.prediccion.score}/100
                          </span>
                        )}
                        {item.publishedMediaId && (
                          <span className="rounded-full bg-sana/15 px-2 py-0.5 text-sana">
                            📊 {tx("Vinculado", "Linked")}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
