import { Upload, X } from "lucide-react";

const DOC_TYPES = [
  { key: "cedula", label: "Cédula de identidad", icon: "🪪" },
  { key: "rut", label: "RUT", icon: "📋" },
  { key: "certificadoBancario", label: "Certificado bancario", icon: "🏦" },
  { key: "seguridadSocial", label: "Seguridad social", icon: "🏥" },
];

function DocumentUploadZone({ label, file, onFileChange, onRemove, icon }) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-slate-900">{label}</label>
      {file ? (
        <div className="flex items-center gap-3 rounded-lg border border-slate-300 bg-slate-50 p-3">
          <span className="text-lg">{icon}</span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">{file.name || "Documento cargado"}</p>
            <p className="text-[10px] text-slate-500">Listo para enviar</p>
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
          <p className="text-sm font-semibold text-slate-900">Subir {label.toLowerCase()}</p>
          <p className="text-xs text-slate-500 mt-1">PDF, JPG o PNG</p>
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
        <h3 className="font-semibold text-slate-900 mb-2">Documentos</h3>
        <p className="text-sm text-slate-600 mb-4">
          Estos documentos se adjuntarán a tu cuenta de cobro para verificación.
        </p>

      <div className="space-y-4">
        {DOC_TYPES.map((doc) => (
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
              <span className="text-sm font-semibold text-slate-900">Omitir seguridad social</span>
              <p className="text-xs text-slate-500 mt-0.5">
                Si tus ingresos son menores a 2 salarios mínimos mensuales, puedes omitir este documento.
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* Datos de la cuenta de cobro */}
      <div className="border-t border-slate-200 pt-6">
        <h3 className="font-semibold text-slate-900 mb-2">Datos de la cuenta de cobro</h3>
        <p className="text-sm text-slate-600 mb-4">Información que aparecerá en tu cuenta de cobro.</p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-1">Concepto</label>
            <textarea
              value={data.concepto || ""}
              onChange={(e) => setData({ ...data, concepto: e.target.value })}
              placeholder="Ej: Por servicios de consultoría prestados en octubre 2024"
              className={`w-full h-20 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500`}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-1">Valor (COP)</label>
            <input
              type="number"
              value={data.valor || ""}
              onChange={(e) => setData({ ...data, valor: e.target.value })}
              placeholder="Ej: 1500000"
              className={`w-full ${inputCls}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-1">Banco</label>
              <input
                type="text"
                value={data.banco || ""}
                onChange={(e) => setData({ ...data, banco: e.target.value })}
                placeholder="Ej: Banco Colombiano"
                className={`w-full ${inputCls}`}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-1">Tipo de cuenta</label>
              <select
                value={data.tipoCuenta || "corriente"}
                onChange={(e) => setData({ ...data, tipoCuenta: e.target.value })}
                className={`w-full ${inputCls}`}
              >
                <option value="corriente">Corriente</option>
                <option value="ahorros">Ahorros</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-1">Número de cuenta</label>
            <input
              type="text"
              value={data.numeroCuenta || ""}
              onChange={(e) => setData({ ...data, numeroCuenta: e.target.value })}
              placeholder="Ej: 12345678901234"
              className={`w-full ${inputCls}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
