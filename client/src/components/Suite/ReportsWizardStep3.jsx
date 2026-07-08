// Wizard Paso 3: Ajusta período y filtros
import { useState } from "react";

export default function ReportsWizardStep3({ initialData, onSave }) {
  const [fromDate, setFromDate] = useState((initialData?.dateRange?.from || "").split("T")[0] || "");
  const [toDate, setToDate] = useState((initialData?.dateRange?.to || "").split("T")[0] || "");
  const [formats, setFormats] = useState(initialData?.formats || ["REELS", "CAROUSEL_ALBUM", "FEED"]);

  const FORMAT_OPTIONS = ["REELS", "CAROUSEL_ALBUM", "FEED", "IGTV", "STORY"];

  const toggleFormat = (fmt) => {
    setFormats(prev => prev.includes(fmt) ? prev.filter(f => f !== fmt) : [...prev, fmt]);
  };

  const handleSave = () => {
    onSave({
      dateRange: fromDate || toDate ? { from: fromDate || null, to: toDate || null } : null,
      formats
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Ajusta los detalles de tu análisis</h2>
        <p className="mt-1 text-sm text-slate-600">Filtra por período y formatos de contenido.</p>
      </div>

      {/* Rango de fechas */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-600">Período</label>
        <div className="flex gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={e => setFromDate(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
          />
          <span className="flex items-center text-slate-400">a</span>
          <input
            type="date"
            value={toDate}
            onChange={e => setToDate(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
          />
        </div>
        <p className="text-[10px] text-slate-500">Deja en blanco para analizar todo el historial.</p>
      </div>

      {/* Formatos */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-600">Incluir formatos</label>
        <div className="flex flex-wrap gap-2">
          {FORMAT_OPTIONS.map(fmt => (
            <button
              key={fmt}
              onClick={() => toggleFormat(fmt)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                formats.includes(fmt)
                  ? "bg-accent text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Botón guardar */}
      <button
        onClick={handleSave}
        className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark"
      >
        Continuar →
      </button>
    </div>
  );
}
