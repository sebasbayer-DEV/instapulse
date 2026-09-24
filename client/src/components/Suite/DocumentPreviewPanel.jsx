import { FileIcon, Eye, Download, X } from "lucide-react";
import { tx, locale } from "../../lib/i18n.js";

export default function DocumentPreviewPanel({ document, onClose }) {
  if (!document) return null;

  const isImage = document.mime?.startsWith("image/");
  const isPdf = document.mime === "application/pdf";

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-semibold text-slate-900">{tx("Vista previa", "Preview")}: {document.label}</h4>
        {onClose && (
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-4">
        {/* Miniatura/Preview */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          {isImage ? (
            <img
              src={document.dataUrl}
              alt={document.label}
              className="max-h-48 w-full rounded object-contain"
            />
          ) : isPdf ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-slate-400">
              <FileIcon size={40} />
              <p className="text-sm">{tx("Documento PDF", "PDF document")}</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-slate-400">
              <FileIcon size={40} />
              <p className="text-sm">{document.mime || tx("Documento", "Document")}</p>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">{tx("Tipo:", "Type:")}</span>
            <span className="font-medium text-slate-900">{document.mime}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">{tx("Tamaño:", "Size:")}</span>
            <span className="font-medium text-slate-900">
              {document.size ? `${(document.size / 1024).toFixed(1)} KB` : "N/A"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">{tx("Subido:", "Uploaded:")}</span>
            <span className="font-medium text-slate-900">
              {document.uploadedAt ? new Date(document.uploadedAt).toLocaleDateString(locale()) : "N/A"}
            </span>
          </div>
        </div>

        {/* Acciones */}
        <div className="flex gap-2">
          <button className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Eye size={14} /> {tx("Ver", "View")}
          </button>
          <button className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Download size={14} /> {tx("Descargar", "Download")}
          </button>
        </div>
      </div>
    </div>
  );
}
