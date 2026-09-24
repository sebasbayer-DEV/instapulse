import { Upload, X } from "lucide-react";
import { tx } from "../../../lib/i18n.js";

const DOC_TYPES = () => [
  { key: "cedula", label: tx("Cédula de identidad", "ID card"), icon: "🪪" },
  { key: "rut", label: "RUT", icon: "📋" },
  { key: "certificadoBancario", label: tx("Certificado bancario", "Bank certificate"), icon: "🏦" },
  { key: "seguridadSocial", label: tx("Seguridad social", "Social security"), icon: "🏥" },
];

function DocumentUploadZone({ label, file, onFileChange, onRemove, icon }) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-slate-900">{label}</label>
      {file ? (
        <div className="flex items-center gap-3 rounded-lg border border-slate-300 bg-slate-50 p-3">
          <span className="text-lg">{icon}</span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">{file.name || tx("Documento cargado", "Document uploaded")}</p>
            <p className="text-[10px] text-slate-500">{tx("Listo para enviar", "Ready to send")}</p>
          </div>
          <button
            type="button"
            onClick={onRemove}
            className="flex-shrink-0 p-1 text-slate-600 hover:text-quemada"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <label className="block cursor-pointer rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-accent hover:bg-accent/5 transition">
          <Upload size={24} className="mx-auto mb-2 text-slate-400" />
          <p className="text-sm font-semibold text-slate-900">{tx(`Subir ${label.toLowerCase()}`, `Upload ${label}`)}</p>
          <p className="text-xs text-slate-500 mt-1">{tx("PDF, JPG o PNG", "PDF, JPG or PNG")}</p>
          <input
            type="file"
            onChange={(e) => onFileChange(e.target.files?.[0])}
            className="hidden"
            accept=".pdf,.jpg,.jpeg,.png"
          />
        </label>
      )}
    </div>
  );
}

export default function Step2Documents({ data, setData }) {
  const handleFileChange = (key, file) => {
    if (file) {
      setData({ ...data, [key]: { name: file.name, size: file.size, file } });
    }
  };

  const handleRemove = (key) => {
    setData({ ...data, [key]: null });
  };

  const inputCls = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500";

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold text-slate-900 mb-2">{tx("Documentos", "Documents")}</h3>
        <p className="text-sm text-slate-600 mb-4">
          {tx("Estos documentos se adjuntarán a tu cuenta de cobro para verificación.", "These documents will be attached to your invoice for verification.")}
        </p>

      <div className="space-y-4">
        {DOC_TYPES().map((doc) => (
          <DocumentUploadZone
            key={doc.key}
            label={doc.label}
            icon={doc.icon}
            file={data[doc.key]}
            onFileChange={(file) => handleFileChange(doc.key, file)}
            onRemove={() => handleRemove(doc.key)}
          />
        ))}
      </div>

        <div className="border-t border-slate-200 pt-4">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={data.omitirSeguridadSocial}
              onChange={(e) => setData({ ...data, omitirSeguridadSocial: e.target.checked })}
              className="mt-1 rounded border-slate-300"
            />
            <div>
              <span className="text-sm font-semibold text-slate-900">{tx("Omitir seguridad social", "Skip social security")}</span>
              <p className="text-xs text-slate-500 mt-0.5">
                {tx("Si tus ingresos son menores a 2 salarios mínimos mensuales, puedes omitir este documento.", "If your income is below 2 monthly minimum wages, you can skip this document.")}
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* Datos de la cuenta de cobro */}
      <div className="border-t border-slate-200 pt-6">
        <h3 className="font-semibold text-slate-900 mb-2">{tx("Datos de la cuenta de cobro", "Invoice details")}</h3>
        <p className="text-sm text-slate-600 mb-4">{tx("Información que aparecerá en tu cuenta de cobro.", "Information that will appear on your invoice.")}</p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Concepto", "Concept")}</label>
            <textarea
              value={data.concepto || ""}
              onChange={(e) => setData({ ...data, concepto: e.target.value })}
              placeholder={tx("Ej: Por servicios de consultoría prestados en octubre 2024", "e.g. For consulting services provided in October 2024")}
              className={`w-full h-20 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500`}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Valor (COP)", "Amount (COP)")}</label>
            <input
              type="number"
              value={data.valor || ""}
              onChange={(e) => setData({ ...data, valor: e.target.value })}
              placeholder={tx("Ej: 1500000", "e.g. 1500000")}
              className={`w-full ${inputCls}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Banco", "Bank")}</label>
              <input
                type="text"
                value={data.banco || ""}
                onChange={(e) => setData({ ...data, banco: e.target.value })}
                placeholder={tx("Ej: Banco Colombiano", "e.g. Banco Colombiano")}
                className={`w-full ${inputCls}`}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Tipo de cuenta", "Account type")}</label>
              <select
                value={data.tipoCuenta || "corriente"}
                onChange={(e) => setData({ ...data, tipoCuenta: e.target.value })}
                className={`w-full ${inputCls}`}
              >
                <option value="corriente">{tx("Corriente", "Checking")}</option>
                <option value="ahorros">{tx("Ahorros", "Savings")}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Número de cuenta", "Account number")}</label>
            <input
              type="text"
              value={data.numeroCuenta || ""}
              onChange={(e) => setData({ ...data, numeroCuenta: e.target.value })}
              placeholder={tx("Ej: 12345678901234", "e.g. 12345678901234")}
              className={`w-full ${inputCls}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
