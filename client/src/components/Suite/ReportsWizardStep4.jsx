// Wizard Paso 4: Confirmación + metadatos + Tipo de informe
import { Loader2, FileText, Zap } from "lucide-react";
import { useState } from "react";

export default function ReportsWizardStep4({ initialData, onFinish, loading }) {
  const [type, setType] = useState(initialData?.type || "completo");
  const [name, setName] = useState(initialData?.name || "Informe sin nombre");
  const [clientName, setClientName] = useState(initialData?.clientName || "");
  const [includeAI, setIncludeAI] = useState(true);
  const [includeAudience, setIncludeAudience] = useState(true);

  const handleFinish = () => {
    onFinish({
      type,
      name: name.trim(),
      clientName: clientName.trim(),
      includeAI,
      includeAudience
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Genera tu informe</h2>
        <p className="mt-1 text-sm text-slate-600">Confirma los datos y opciones de análisis.</p>
      </div>

      {/* Selector de tipo */}
      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <label className="text-xs font-semibold text-slate-600 block">Tipo de informe</label>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setType("completo")}
            className={`rounded-lg border-2 p-3 text-left transition ${
              type === "completo"
                ? "border-accent bg-white"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <FileText size={16} className="text-slate-600" />
              <span className="text-sm font-bold text-slate-900">Informe Completo</span>
            </div>
            <p className="text-[11px] text-slate-500">15-30 páginas con análisis profundo</p>
          </button>
          <button
            onClick={() => setType("onepager")}
            className={`rounded-lg border-2 p-3 text-left transition ${
              type === "onepager"
                ? "border-accent bg-white"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <Zap size={16} className="text-slate-600" />
              <span className="text-sm font-bold text-slate-900">OnePager</span>
            </div>
            <p className="text-[11px] text-slate-500">1 página, resumen ejecutivo</p>
          </button>
        </div>
      </div>

      {/* Nombre del informe */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-600">Nombre del informe</label>
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Ej. Campaña Verano 2026"
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
        />
      </div>

      {/* Cliente */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-600">Cliente / Marca (opcional)</label>
        <input
          value={clientName}
          onChange={e => setClientName(e.target.value)}
          placeholder="Ej. Marca XYZ SAS"
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
        />
      </div>

      {/* Opciones */}
      <div className="space-y-2">
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={includeAI} onChange={e => setIncludeAI(e.target.checked)} className="mt-1 accent-accent" />
          <span className="text-sm text-slate-700">
            <b>Incluir recomendaciones</b>
            <p className="text-[11px] text-slate-500">Análisis automático con sugerencias de mejora</p>
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={includeAudience} onChange={e => setIncludeAudience(e.target.checked)} className="mt-1 accent-accent" />
          <span className="text-sm text-slate-700">
            <b>Incluir análisis de audiencia</b>
            <p className="text-[11px] text-slate-500">Breakdown demográfico y horarios óptimos</p>
          </span>
        </label>
      </div>

      {/* Resumen */}
      <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
        <p>📋 <b>Tipo:</b> {initialData?.type === "onepager" ? "OnePager (1 página)" : "Informe Completo (15-30 páginas)"}</p>
        <p>📦 <b>Contenido:</b> {initialData?.sources?.own?.length || 0} posts propios + {initialData?.sources?.external?.length || 0} externos</p>
        <p>📅 <b>Período:</b> {initialData?.dateRange?.from || "Historial completo"}</p>
      </div>

      {/* Botón generar */}
      <button
        onClick={handleFinish}
        disabled={loading || !name.trim()}
        className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40 flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <Loader2 size={14} className="animate-spin" /> Generando...
          </>
        ) : (
          "Generar informe"
        )}
      </button>
    </div>
  );
}
