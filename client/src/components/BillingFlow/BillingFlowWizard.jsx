import { useState } from "react";
import { ChevronRight, ChevronLeft, Loader2 } from "lucide-react";
import { submitBillingFlow } from "../../lib/suiteApi.js";
import { tx } from "../../lib/i18n.js";
import Step1PersonalData from "./steps/Step1PersonalData.jsx";
import Step2Documents from "./steps/Step2Documents.jsx";
import Step3Signature from "./steps/Step3Signature.jsx";
import Step4Preview from "./steps/Step4Preview.jsx";
import Step5Account from "./steps/Step5Account.jsx";

const STEPS = () => [
  { number: 1, label: tx("Datos personales", "Personal data"), icon: "📋" },
  { number: 2, label: tx("Documentos", "Documents"), icon: "📄" },
  { number: 3, label: tx("Firma", "Signature"), icon: "✍️" },
  { number: 4, label: tx("Vista previa", "Preview"), icon: "👁️" },
  { number: 5, label: tx("Crear cuenta", "Create account"), icon: "✅" },
];

export default function BillingFlowWizard({ companyName, companyNit, companyLogo, token }) {
  const [step, setStep] = useState(1);
  const [data, setData] = useState({
    // Step 1
    name: "",
    docType: "CC",
    docNumber: "",
    city: "",
    phone: "",
    email: "",
    isThirdParty: false,
    thirdPartyName: "",
    thirdPartyDoc: "",

    // Step 2
    cedula: null,
    rut: null,
    certificadoBancario: null,
    seguridadSocial: null,
    omitirSeguridadSocial: false,
    concepto: "",
    valor: "",
    banco: "",
    tipoCuenta: "corriente",
    numeroCuenta: "",

    // Step 3
    signature: null,

    // Step 4 (display only)

    // Step 5
    accountEmail: "",
    accountPassword: "",
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const canProceed = () => {
    switch (step) {
      case 1:
        return data.name.trim() && data.docNumber.trim() && data.email.trim() && data.city.trim();
      case 2:
        return (
          data.cedula &&
          data.rut &&
          data.certificadoBancario &&
          (data.seguridadSocial || data.omitirSeguridadSocial) &&
          data.concepto?.trim() &&
          data.valor?.trim() &&
          data.banco?.trim() &&
          data.numeroCuenta?.trim()
        );
      case 3:
        return data.signature;
      case 4:
        return true;
      case 5:
        return data.accountEmail.trim() && data.accountPassword.length >= 6;
      default:
        return false;
    }
  };

  const handleNext = async () => {
    if (!canProceed()) {
      setError(tx("Por favor completa todos los campos requeridos.", "Please fill in all required fields."));
      return;
    }
    setError(null);
    if (step < 5) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    setError(null);
    if (step > 1) setStep(step - 1);
  };

  const handleSubmit = async () => {
    if (!canProceed()) {
      setError(tx("Por favor completa todos los campos requeridos.", "Please fill in all required fields."));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      // Convertir archivos a base64
      const documents = [];
      if (data.cedula?.file) {
        const b64 = await fileToBase64(data.cedula.file);
        documents.push({ dataUrl: b64, label: "Cédula", fileName: data.cedula.name });
      }
      if (data.rut?.file) {
        const b64 = await fileToBase64(data.rut.file);
        documents.push({ dataUrl: b64, label: "RUT", fileName: data.rut.name });
      }
      if (data.certificadoBancario?.file) {
        const b64 = await fileToBase64(data.certificadoBancario.file);
        documents.push({ dataUrl: b64, label: "Certificado bancario", fileName: data.certificadoBancario.name });
      }
      if (data.seguridadSocial?.file) {
        const b64 = await fileToBase64(data.seguridadSocial.file);
        documents.push({ dataUrl: b64, label: "Seguridad social", fileName: data.seguridadSocial.name });
      }

      const payload = {
        from: {
          name: data.name,
          docNumber: data.docNumber,
          city: data.city,
          email: data.email,
        },
        concept: data.concepto,
        amount: parseInt(data.valor, 10) || 0,
        documents,
        bankInfo: {
          banco: data.banco,
          tipoCuenta: data.tipoCuenta,
          numeroCuenta: data.numeroCuenta,
        },
      };

      await submitBillingFlow(token, payload);

      // Éxito: mostrar mensaje
      setError(null);
      alert(tx("✅ Cuenta de cobro enviada exitosamente. La empresa recibirá tu información para revisarla.", "✅ Invoice sent successfully. The company will receive your information for review."));

      // Redirigir al inicio o página de éxito
      setTimeout(() => {
        window.location.href = "/";
      }, 2000);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  // Helper: convertir File a base64 data URL
  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const progress = (step / 5) * 100;

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            {companyLogo && (
              <img src={companyLogo} alt={companyName} className="h-12 w-12 rounded object-cover" />
            )}
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{tx("Crear cuenta de cobro", "Create invoice")}</h1>
              <p className="text-sm text-slate-600">{companyName}</p>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mb-8 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">
              {tx(`Paso ${step} de 5`, `Step ${step} of 5`)}
            </span>
            <span className="text-xs text-slate-500">{Math.round(progress)}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-4 flex gap-2">
            {STEPS().map((s) => (
              <div key={s.number} className="flex flex-col items-center gap-1">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition ${
                    s.number <= step ? "bg-accent text-white" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {s.icon}
                </div>
                <span className="text-[10px] font-semibold text-slate-600">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Step content */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {error && (
            <p className="mb-4 rounded-lg bg-quemada/10 px-3 py-2 text-sm text-quemada">⚠️ {error}</p>
          )}

          {step === 1 && <Step1PersonalData data={data} setData={setData} />}
          {step === 2 && <Step2Documents data={data} setData={setData} />}
          {step === 3 && <Step3Signature data={data} setData={setData} />}
          {step === 4 && <Step4Preview data={data} companyName={companyName} companyNit={companyNit} />}
          {step === 5 && <Step5Account data={data} setData={setData} />}

          {/* Botones */}
          <div className="mt-6 flex gap-3 border-t border-slate-100 pt-4">
            <button
              onClick={handleBack}
              disabled={step === 1}
              className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft size={14} /> {tx("Atrás", "Back")}
            </button>
            <button
              onClick={step === 5 ? handleSubmit : handleNext}
              disabled={!canProceed() || busy}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
            >
              {busy ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <>
                  {step === 5 ? tx("Crear cuenta", "Create account") : tx("Siguiente", "Next")}
                  {step < 5 && <ChevronRight size={14} />}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
