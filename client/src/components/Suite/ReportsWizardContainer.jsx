// Contenedor que orquesta el wizard de 4 pasos
import { useState, useEffect } from "react";
import { ChevronLeft } from "lucide-react";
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

  // Cargar wizard al montar
  useEffect(() => {
    (async () => {
      try {
        const data = await getWizard();
        setWizardData(data);
        // Si hay un wizard anterior, empezar desde donde quedó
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        {/* Header */}
        <div className="sticky top-0 border-b border-slate-200 bg-white p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                PASO {currentStep} DE {STEPS.length}
              </div>
              <h1 className="mt-1 text-xl font-extrabold text-slate-900">{STEPS[currentStep - 1].title}</h1>
            </div>
            <button
              onClick={handleCancel}
              className="shrink-0 text-slate-400 hover:text-slate-900"
              title="Cerrar"
            >
              ✕
            </button>
          </div>

          {/* Progress bar */}
          <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6">
          {error && (
            <div className="mb-4 rounded-lg bg-quemada/10 p-3 text-sm text-quemada">
              {error}
            </div>
          )}

          {currentStep === 1 && (
            <ReportsWizardStep1
              onSelect={(type) => handleSaveStep("1", { type })}
              initialType={stepData["1"]?.type}
            />
          )}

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

        {/* Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={handleBack}
              disabled={currentStep === 1}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft size={14} /> Atrás
            </button>

            {/* Indicador de pasos */}
            <div className="flex gap-1">
              {STEPS.map((step, i) => (
                <div
                  key={step.id}
                  className={`h-1 flex-1 rounded-full transition ${
                    i + 1 <= currentStep ? "bg-accent" : "bg-slate-200"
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
    </div>
  );
}
