// Vista de calendario mensual con drag-and-drop entre días
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatStyle, todayStr } from "../../lib/plannerHelpers.js";
import { tx, locale } from "../../lib/i18n.js";

const DAY_HEADERS = () =>
  tx(["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"], ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
const FORMAT_ICON = { Reel: "🎬", Carrusel: "🖼️", Foto: "📷" };

const fmtDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function buildMonthGrid(cursor) {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const days = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  return days;
}

export default function PlannerCalendar({ plan, onSelect, onDayClick, onUpdateItem }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [draggedItem, setDraggedItem] = useState(null);
  const [showTimePrompt, setShowTimePrompt] = useState(null);
  const [newHour, setNewHour] = useState("");

  const byFecha = {};
  for (const item of plan) {
    if (!item.fecha) continue;
    (byFecha[item.fecha] ||= []).push(item);
  }

  const days = buildMonthGrid(cursor);
  const monthLabel = cursor.toLocaleDateString(locale(), { month: "long", year: "numeric" });
  const today = todayStr();

  const goto = (delta) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));
  const gotoToday = () => {
    const d = new Date();
    setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  const handleDragStart = (e, item) => {
    setDraggedItem(item);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e, targetDate) => {
    e.preventDefault();
    if (!draggedItem || draggedItem.fecha === targetDate) {
      setDraggedItem(null);
      return;
    }
    setShowTimePrompt({ item: draggedItem, newDate: targetDate });
    setNewHour(draggedItem.hora || "09:00");
    setDraggedItem(null);
  };

  const confirmMove = async () => {
    if (!showTimePrompt) return;
    const { item } = showTimePrompt;
    if (onUpdateItem) {
      await onUpdateItem(item.id, { fecha: showTimePrompt.newDate, hora: newHour });
    }
    setShowTimePrompt(null);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold capitalize text-slate-900">{monthLabel}</h3>
        <div className="flex items-center gap-1">
          <button onClick={gotoToday} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">{tx("Hoy", "Today")}</button>
          <button onClick={() => goto(-1)} className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"><ChevronLeft size={14} /></button>
          <button onClick={() => goto(1)} className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"><ChevronRight size={14} /></button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wide text-slate-500">
        {DAY_HEADERS().map((d) => <div key={d} className="py-1">{d}</div>)}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const fecha = fmtDate(d);
          const inMonth = d.getMonth() === cursor.getMonth();
          const isToday = fecha === today;
          const items = byFecha[fecha] || [];
          return (
            <div
              key={fecha}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, fecha)}
              onClick={() => items.length === 0 && onDayClick?.(fecha)}
              className={`min-h-[92px] rounded-lg border p-1.5 transition ${inMonth ? "border-slate-200 bg-white" : "border-slate-100 bg-slate-50/60"} ${isToday ? "ring-1 ring-accent" : ""} ${items.length === 0 ? "cursor-pointer hover:bg-slate-50" : ""} ${draggedItem ? "hover:bg-accent/5" : ""}`}
            >
              <div className={`mb-1 text-[11px] font-semibold ${inMonth ? (isToday ? "text-accent-light" : "text-slate-600") : "text-slate-300"}`}>
                {d.getDate()}
              </div>
              <div className="space-y-1">
                {items.slice(0, 2).map((item) => (
                  <button
                    key={item.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, item)}
                    onClick={(e) => { e.stopPropagation(); onSelect(item); }}
                    className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-semibold cursor-move hover:opacity-80 transition ${formatStyle(item.formato).chip} ${item.estado === "descartado" ? "opacity-40 line-through" : ""}`}
                    title={item.titulo}
                  >
                    {FORMAT_ICON[item.formato] || "📄"} {item.titulo}
                  </button>
                ))}
                {items.length > 2 && (
                  <div className="px-1.5 text-[10px] text-slate-500">{tx(`+${items.length - 2} más`, `+${items.length - 2} more`)}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showTimePrompt && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 max-w-sm w-full mx-4">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              {tx("¿A qué hora?", "At what time?")}
            </h3>
            <p className="text-sm text-slate-600 mb-4">
              {tx("Moviendo", "Moving")} <span className="font-semibold">{showTimePrompt.item.titulo}</span>
            </p>
            <div className="mb-6">
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">{tx("Hora", "Time")}</label>
              <input
                type="time"
                value={newHour}
                onChange={(e) => setNewHour(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowTimePrompt(null)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                {tx("Cancelar", "Cancel")}
              </button>
              <button
                onClick={confirmMove}
                className="flex-1 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-dark"
              >
                {tx("Guardar", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
