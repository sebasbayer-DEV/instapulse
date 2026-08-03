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

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600">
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
  );
}
