// Wizard de creacion de informes — 2 pasos reales: Selecciona contenido,
// Confirmacion. (El tipo Completo/OnePager se elige DENTRO del paso de
// confirmacion, no como paso aparte — asi lo pidio el usuario).
// El paso "Ajusta filtros" se elimino: el rango de fechas y el formato ya se
// deciden en el paso 1 eligiendo publicaciones puntuales (mas preciso que un
// filtro global), asi que el periodo del informe se calcula solo a partir de
// lo que el usuario selecciona, sin pedirselo dos veces.
// Vive dentro del shell normal de la app (Sidebar+Header ya puestos por
// App.jsx), no rompe a pantalla completa.
import { useState, useEffect } from "react";
import { ChevronLeft } from "lucide-react";
import ReportsWizardStep2 from "./ReportsWizardStep2";
import ReportsWizardStep4 from "./ReportsWizardStep4";
import Stepper from "./wizard/Stepper.jsx";
import { tx } from "../../lib/i18n.js";
import { saveWizardStep, finishWizard, cancelWizard } from "../../lib/suiteApi.js";

// El backend persiste cada paso bajo su propia clave historica ("2","4");
// currentStep (1..2) es solo la posicion visual en el stepper.
const STEP_IDS = ["2", "4"];
const STEP_META = () => [
  { title: tx("Selecciona contenido", "Select content"), subtitle: tx("Puedes combinar publicaciones propias, enlaces externos y campañas pagas.", "You can combine your own posts, external links and paid campaigns.") },
  { title: tx("Confirmación", "Confirmation"), subtitle: tx("Elegí el tipo de informe y completá los datos finales.", "Choose the report type and fill in the final details.") },
];

export default function ReportsWizardContainer({ posts, profile, stats, onClose, onSuccess }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [wizardData, setWizardData] = useState({ steps: {} });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Arranca siempre limpio: descarta cualquier borrador anterior del wizard.
    // Retomar borradores viejos hacía que se generaran informes con datos
    // guardados por versiones anteriores del formulario (ej. externos sin métricas).
    cancelWizard().catch(() => {});
  }, []);

  const handleSaveStep = async (stepId, data) => {
    try {
      setError(null);
      const updated = await saveWizardStep(stepId, data);
      setWizardData(updated);
      setCurrentStep((s) => Math.min(s + 1, STEP_IDS.length));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFinish = async (stepData) => {
    try {
      setLoading(true);
      setError(null);
      await saveWizardStep("4", stepData);
      const report = await finishWizard({ meanReach: stats?.meanReach || 0, avgER: stats?.avgEngagementRate || 0 });
      onSuccess?.(report);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    try {
      await cancelWizard();
    } catch (err) {
      console.error("Error cancelando:", err);
    } finally {
      onClose?.();
    }
  };

  const handleBack = () => setCurrentStep((s) => Math.max(1, s - 1));

  const stepData = wizardData.steps || {};
  const stepId = STEP_IDS[currentStep - 1];
  const meta = STEP_META()[currentStep - 1];

  return (
    <div className="space-y-6">
      <button onClick={handleCancel} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700">
        <ChevronLeft size={13} /> {tx("Volver a informes", "Back to reports")}
      </button>

      <div className="space-y-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-accent-light">
            {tx(`Paso ${currentStep} de ${STEP_IDS.length}`, `Step ${currentStep} of ${STEP_IDS.length}`)}
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{meta.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{meta.subtitle}</p>
        </div>
        <Stepper steps={STEP_IDS} currentStep={currentStep} />
      </div>

      {error && <div className="rounded-lg bg-quemada/10 p-3 text-sm text-quemada">{error}</div>}

      {stepId === "2" && (
        <ReportsWizardStep2
          initialData={stepData["2"]}
          posts={posts}
          profile={profile}
          onSave={(data) => handleSaveStep("2", data)}
        />
      )}
      {stepId === "4" && (
        <ReportsWizardStep4
          initialData={{ ...stepData["2"], ...stepData["4"] }}
          onBack={handleBack}
          onFinish={handleFinish}
          loading={loading}
        />
      )}
    </div>
  );
}
