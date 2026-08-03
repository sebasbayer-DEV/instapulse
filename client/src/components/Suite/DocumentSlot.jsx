import { useEffect, useRef, useState } from "react";
import { Upload, FileText, File, Eye, Download, RotateCw, Trash2 } from "lucide-react";
import { updateBillingDocument, deleteBillingDocument } from "../../lib/suiteApi.js";
import { openDocInTab, downloadDoc, getDocThumbnail } from "../../lib/docPreview.js";

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("No se pudo leer el archivo."));
    r.readAsDataURL(file);
  });

export default function DocumentSlot({ doc, kind, label, onUpdate, onReplace, onDelete, isUploading, uploadError }) {
  const [thumbnail, setThumbnail] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (doc?.mime?.startsWith("image/") && doc?.id) {
      getDocThumbnail(`/api/billing/documents/${doc.id}/file`, doc.mime).then(setThumbnail).catch(() => setThumbnail(null));
    }
  }, [doc]);

  const handleReplace = async (file) => {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      await onReplace({ dataUrl, kind, label, fileName: file.name });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleToggleDefault = async () => {
    if (!doc) return;
    await updateBillingDocument(doc.id, { attachByDefault: !doc.attachByDefault });
    onUpdate?.();
  };

  const handleDelete = async () => {
    if (!doc || !window.confirm(`¿Eliminar "${label}"?`)) return;
    await deleteBillingDocument(doc.id);
    onDelete?.();
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h4 className="text-sm font-extrabold text-slate-900">{label}</h4>

      {!doc ? (
        <label className="mt-3 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 py-8 text-center hover:border-accent/40 hover:bg-accent/5">
          <Upload size={20} className="text-slate-400" />
          <span className="text-xs font-semibold text-accent-light">Subir {label.toLowerCase()}</span>
          <span className="text-[10px] text-slate-400">PDF, JPG o PNG · máx. 8MB</span>
          <input type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={(e) => handleReplace(e.target.files?.[0])} disabled={isUploading} />
        </label>
      ) : (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex gap-3">
            {thumbnail ? (
              <img src={thumbnail} alt="" className="h-16 w-16 shrink-0 rounded border border-slate-200 object-cover" />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded border border-slate-200 bg-white">
                <File size={24} className="text-slate-300" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-slate-800">{doc.label}</div>
              <div className="text-[11px] text-slate-500">
                {doc.fileName} · {Math.round(doc.size / 1024)}KB
              </div>
              <label className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <input type="checkbox" checked={doc.attachByDefault} onChange={handleToggleDefault} className="accent-accent" />
                Adjuntar por defecto
              </label>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => openDocInTab(`/api/billing/documents/${doc.id}/file`)}
              className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              title="Ver documento"
            >
              <Eye size={12} /> Ver
            </button>
            <button
              onClick={() => downloadDoc(`/api/billing/documents/${doc.id}/file`, doc.fileName)}
              className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              title="Descargar documento"
            >
              <Download size={12} /> Descargar
            </button>
            <label className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              <RotateCw size={12} /> Reemplazar
              <input type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={(e) => handleReplace(e.target.files?.[0])} disabled={isUploading} ref={fileRef} />
            </label>
            <button onClick={handleDelete} className="rounded-lg border border-quemada/30 px-2.5 py-1.5 text-xs font-semibold text-quemada hover:bg-quemada/10" title="Eliminar">
              <Trash2 size={12} />
            </button>
          </div>
        </div>
      )}

      {uploadError && <p className="mt-2 text-xs text-quemada">⚠️ {uploadError}</p>}
    </div>
  );
}
