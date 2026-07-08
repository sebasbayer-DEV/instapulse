// Wizard Paso 1: Selecciona tipo de informe (Completo o OnePager)
import { FileText, Zap } from "lucide-react";

export default function ReportsWizardStep1({ onSelect, initialType }) {
  const handleSelect = (type) => {
    onSelect(type);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">¿Qué tipo de informe deseas crear?</h2>
        <p className="mt-2 text-sm text-slate-600">Elige cómo presentar tu análisis: completo y detallado o resumen ejecutivo en una página.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Opción: Informe Completo */}
        <button
          onClick={() => handleSelect("completo")}
          className={`rounded-2xl border-2 p-6 text-left transition ${
            initialType === "completo"
              ? "border-accent bg-accent/10"
              : "border-slate-200 hover:border-accent/40 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl" style={{ background: "#1e40af15" }}>
              <FileText size={24} className="text-accent-light" />
            </span>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-extrabold text-slate-900">Informe Completo</h3>
                {initialType !== "completo" && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent-light">RECOMENDADO</span>}
              </div>
              <p className="mt-1 text-sm text-slate-600">Análisis profundo en 15-30 páginas con todas las métricas.</p>
              <ul className="mt-3 space-y-1 text-xs text-slate-500">
                <li>✓ Tabla de contenidos</li>
                <li>✓ Análisis por sección</li>
                <li>✓ Apéndices con trazabilidad</li>
                <li>✓ Recomendaciones detalladas</li>
              </ul>
            </div>
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-accent" style={{ borderColor: initialType === "completo" ? "#1e40af" : "currentColor" }}>
              {initialType === "completo" && <div className="h-3 w-3 rounded-full" style={{ background: "#1e40af" }} />}
            </div>
          </div>
        </button>

        {/* Opción: OnePager */}
        <button
          onClick={() => handleSelect("onepager")}
          className={`rounded-2xl border-2 p-6 text-left transition ${
            initialType === "onepager"
              ? "border-accent bg-accent/10"
              : "border-slate-200 hover:border-accent/40 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl" style={{ background: "#1e40af15" }}>
              <Zap size={24} className="text-accent-light" />
            </span>
            <div className="flex-1">
              <h3 className="text-lg font-extrabold text-slate-900">OnePager Ejecutivo</h3>
              <p className="mt-1 text-sm text-slate-600">Resumen visual de una página para decisiones rápidas.</p>
              <ul className="mt-3 space-y-1 text-xs text-slate-500">
                <li>✓ KPIs principales</li>
                <li>✓ Top 3 posts destacados</li>
                <li>✓ Recomendación principal</li>
                <li>✓ Footer con links</li>
              </ul>
            </div>
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-accent" style={{ borderColor: initialType === "onepager" ? "#1e40af" : "currentColor" }}>
              {initialType === "onepager" && <div className="h-3 w-3 rounded-full" style={{ background: "#1e40af" }} />}
            </div>
          </div>
        </button>
      </div>

      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
        💡 <b>Ambas opciones incluyen</b> link compartible, PDF descargable y acceso a métricas completas. La diferencia es la presentación y profundidad.
      </p>
    </div>
  );
}
