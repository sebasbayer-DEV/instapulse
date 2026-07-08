// Wizard 4 pasos - Page completa (no modal), layout 2 columnas
import { useState, useEffect } from "react";
import { ChevronLeft, Plus, X } from "lucide-react";
import ReportsWizardStep1 from "./ReportsWizardStep1";
import ReportsWizardStep2 from "./ReportsWizardStep2";
import ReportsWizardStep3 from "./ReportsWizardStep3";
import ReportsWizardStep4 from "./ReportsWizardStep4";
import { getWizard, saveWizardStep, finishWizard, cancelWizard } from "../../lib/suiteApi.js";

const STEPS = [
  { id: "1", title: "Tipo de informe" },
  { id: "2", title: "Selecciona contenido" },
  { id: "3", title: "Ajusta filtros" },
  { id: "4", title: "Confirmación" },
];

export default function ReportsWizardContainer({ posts, onClose, onSuccess }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [wizardData, setWizardData] = useState({ steps: {} });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await getWizard();
        setWizardData(data);
        if (data?.steps && Object.keys(data.steps).length > 0) {
          setCurrentStep(Math.max(...Object.keys(data.steps).map(Number)) + 1);
        }
      } catch (err) {
        console.error("Error cargando wizard:", err);
      }
    })();
  }, []);

  const handleSaveStep = async (stepId, data) => {
    try {
      setError(null);
      const updated = await saveWizardStep(stepId, data);
      setWizardData(updated);
      setCurrentStep(currentStep + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFinish = async (stepData) => {
    try {
      setLoading(true);
      setError(null);
      await saveWizardStep("4", stepData);
      const report = await finishWizard({});
      onSuccess?.(report);
      onClose?.();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    try {
      await cancelWizard();
      onClose?.();
    } catch (err) {
      console.error("Error cancelando:", err);
      onClose?.();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const stepData = wizardData.steps || {};
  const progress = (currentStep / STEPS.length) * 100;

  // ---- PASO 1: Tipo de informe ----
  if (currentStep === 1) {
    return (
      <div className="min-h-screen bg-white p-6">
        <button onClick={handleCancel} className="text-sm font-semibold text-slate-500 hover:text-slate-700 mb-6">
          ← Volver a informes
        </button>
        <div className="max-w-2xl">
          <div className="mb-6">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">PASO 1 DE 4</div>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-2">¿Qué tipo de informe deseas crear?</h1>
            <p className="text-sm text-slate-600 mt-1">Elige cómo presentar tu análisis: completo y detallado o resumen ejecutivo en una página.</p>
          </div>

          <div className="mb-6 h-1 w-full bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-accent transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>

          <ReportsWizardStep1
            onSelect={(type) => handleSaveStep("1", { type })}
            initialType={stepData["1"]?.type}
          />

          <div className="flex justify-between mt-8">
            <button onClick={handleCancel} className="text-sm font-semibold text-slate-500 hover:text-slate-700">
              Cancelar
            </button>
            <div className="text-xs text-slate-500">1 / 4</div>
          </div>
        </div>
      </div>
    );
  }

  // ---- PASO 2, 3, 4: Layout 2 columnas ----
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="border-b border-slate-200 p-6">
        <button onClick={handleCancel} className="text-sm font-semibold text-slate-500 hover:text-slate-700 mb-4">
          ← Volver a informes
        </button>
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">PASO {currentStep} DE 4</div>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{STEPS[currentStep - 1].title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Paso {currentStep}/4</span>
          </div>
        </div>
        <div className="mt-4 h-1 w-full bg-slate-200 rounded-full overflow-hidden">
          <div className="h-full bg-accent transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {error && (
        <div className="mx-6 mt-4 rounded-lg bg-quemada/10 p-3 text-sm text-quemada">
          {error}
        </div>
      )}

      {/* Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 p-6">
        {/* Sidebar (Paso 2 y 3) */}
        {(currentStep === 2 || currentStep === 3) && (
          <div className="lg:col-span-1">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 sticky top-6">
              <h3 className="font-bold text-slate-900 text-sm mb-3">Fuentes seleccionadas ({(stepData["2"]?.sources?.own?.length || 0) + (stepData["2"]?.sources?.external?.length || 0)})</h3>

              <div className="space-y-2 mb-4">
                {stepData["2"]?.sources?.own && stepData["2"].sources.own.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-4 h-4 rounded bg-gradient-to-br from-pink-500 to-orange-500" />
                      <div className="text-xs font-semibold text-slate-600">Mis publicaciones</div>
                    </div>
                    <p className="text-xs text-slate-500 pl-6">{stepData["2"].sources.own.length} seleccionadas</p>
                  </div>
                )}

                {stepData["2"]?.sources?.external && stepData["2"].sources.external.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-4 h-4 rounded bg-blue-500" />
                      <div className="text-xs font-semibold text-slate-600">Enlaces externos</div>
                    </div>
                    <p className="text-xs text-slate-500 pl-6">{stepData["2"].sources.external.length} seleccionados</p>
                  </div>
                )}
              </div>

              <button onClick={() => setCurrentStep(2)} className="text-xs font-semibold text-blue-600 hover:underline">
                + Agregar otra fuente
              </button>

              <div className="mt-4 pt-4 border-t border-slate-200 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Total publicaciones:</span>
                  <span className="font-bold text-slate-900">{(stepData["2"]?.sources?.own?.length || 0) + (stepData["2"]?.sources?.external?.length || 0)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Cuentas:</span>
                  <span className="font-bold text-slate-900">{stepData["2"]?.sources?.own?.length > 0 ? 1 : 0}+ {stepData["2"]?.sources?.external?.length > 0 ? 1 : 0}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Período estimado:</span>
                  <span className="font-bold text-slate-900">{stepData["3"]?.dateRange?.from ? `${stepData["3"].dateRange.from}` : "Últimos 90 días"}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className={currentStep === 2 || currentStep === 3 ? "lg:col-span-3" : "lg:col-span-4"}>
          {currentStep === 2 && (
            <ReportsWizardStep2
              initialData={stepData["2"]}
              posts={posts}
              onSave={(data) => handleSaveStep("2", data)}
            />
          )}

          {currentStep === 3 && (
            <ReportsWizardStep3
              initialData={stepData["3"]}
              onSave={(data) => handleSaveStep("3", data)}
            />
          )}

          {currentStep === 4 && (
            <ReportsWizardStep4
              initialData={{ ...stepData["1"], ...stepData["2"], ...stepData["3"], ...stepData["4"] }}
              onFinish={handleFinish}
              loading={loading}
            />
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-slate-200 bg-slate-50 p-6">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <button
            onClick={handleBack}
            disabled={currentStep === 1}
            className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-40"
          >
            <ChevronLeft size={14} /> Atrás
          </button>

          <div className="flex gap-1">
            {STEPS.map((step, i) => (
              <div
                key={step.id}
                className={`h-1 w-8 rounded-full transition ${
                  i + 1 <= currentStep ? "bg-accent" : "bg-slate-300"
                }`}
              />
            ))}
          </div>

          <span className="text-xs text-slate-500 font-semibold">
            {currentStep}/{STEPS.length}
          </span>
        </div>
      </div>
    </div>
  );
}
