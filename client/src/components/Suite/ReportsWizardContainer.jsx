// Wizard 4 pasos - DISEÑO EXACTO: página con sidebar + tabs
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

  // ---- PASO 1: Fullscreen simple ----
  if (currentStep === 1) {
    return (
      <div className="min-h-screen bg-white p-8">
        <button onClick={handleCancel} className="text-sm font-semibold text-slate-600 hover:text-slate-900 mb-8 flex items-center gap-1">
          <ChevronLeft size={16} /> Volver a informes
        </button>

        <div className="max-w-3xl mx-auto">
          <div className="mb-8">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Paso 1 de 4</div>
            <h1 className="text-3xl font-extrabold text-slate-900 mt-3 mb-2">¿Qué tipo de informe deseas crear?</h1>
            <p className="text-slate-600">Elige cómo presentar tu análisis: completo y detallado o resumen ejecutivo en una página.</p>
          </div>

          <div className="mb-8 flex gap-1">
            {STEPS.map((step, i) => (
              <div
                key={step.id}
                className={`h-1 flex-1 rounded-full transition ${
                  i + 1 <= currentStep ? "bg-accent" : "bg-slate-200"
                }`}
              />
            ))}
          </div>

          <ReportsWizardStep1
            onSelect={(type) => handleSaveStep("1", { type })}
            initialType={stepData["1"]?.type}
          />
        </div>
      </div>
    );
  }

  // ---- PASOS 2, 3, 4: Página con sidebar ----
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="border-b border-slate-200 px-8 py-6">
        <button onClick={handleCancel} className="text-sm font-semibold text-slate-600 hover:text-slate-900 mb-4 flex items-center gap-1">
          <ChevronLeft size={16} /> Volver a informes
        </button>

        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Paso {currentStep} de 4</div>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-2">{STEPS[currentStep - 1].title}</h1>
            {currentStep === 2 && (
              <p className="text-sm text-slate-600 mt-1">Puedes combinar publicaciones propias, enlaces externos y campañas pagas.</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Paso {currentStep}/4</span>
          </div>
        </div>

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
      </div>

      {error && (
        <div className="mx-8 mt-4 rounded-lg bg-quemada/10 p-3 text-sm text-quemada">
          {error}
        </div>
      )}

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 p-8">
        {/* Sidebar - Solo para Paso 2 */}
        {currentStep === 2 && (
          <div className="lg:col-span-1">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 sticky top-8 space-y-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Fuentes seleccionadas ({(stepData["2"]?.sources?.own?.length || 0) + (stepData["2"]?.sources?.external?.length || 0)})</h3>
                <button className="text-xs font-semibold text-blue-600 hover:underline mt-2">
                  Limpiar todo
                </button>
              </div>

              <div className="space-y-3 border-t border-slate-200 pt-4">
                {stepData["2"]?.sources?.own && stepData["2"].sources.own.length > 0 && (
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                      <div className="w-6 h-6 rounded bg-gradient-to-br from-pink-500 to-orange-400 flex items-center justify-center text-white text-xs">
                        📷
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-900">Mis publicaciones</div>
                      <div className="text-xs text-slate-500">@sebasbayer</div>
                      <div className="text-xs font-semibold text-blue-600 mt-1">{stepData["2"].sources.own.length} seleccionadas</div>
                    </div>
                    <div className="flex-shrink-0">
                      <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center text-white">
                        ✓
                      </div>
                    </div>
                  </div>
                )}

                {stepData["2"]?.sources?.external && stepData["2"].sources.external.length > 0 && (
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                      <div className="w-6 h-6 rounded bg-blue-500 flex items-center justify-center text-white text-xs">
                        🔗
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-900">Enlace externo (Instagram)</div>
                      <div className="text-xs text-slate-500">@natgeo</div>
                      <div className="text-xs font-semibold text-blue-600 mt-1">{stepData["2"].sources.external.length} seleccionados</div>
                    </div>
                    <div className="flex-shrink-0">
                      <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center text-white">
                        ✓
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1 pt-3 border-t border-slate-200">
                <Plus size={14} /> Añadir otra fuente
              </button>

              <div className="space-y-2 pt-3 border-t border-slate-200">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Total publicaciones</span>
                  <span className="font-bold">11</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Cuentas</span>
                  <span className="font-bold">2</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Redes sociales</span>
                  <span className="font-bold">📷</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Período estimado</span>
                  <span className="font-bold">Últimos 90 días</span>
                </div>
              </div>

              <p className="text-[10px] text-slate-500 pt-3 border-t border-slate-200">
                Podrás ajustar el período y los detalles en el siguiente paso.
              </p>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className={currentStep === 2 ? "lg:col-span-3" : "lg:col-span-4"}>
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
      <div className="border-t border-slate-200 bg-slate-50 px-8 py-4">
        <div className="flex items-center justify-between">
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
                className={`h-1 w-12 rounded-full transition ${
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
