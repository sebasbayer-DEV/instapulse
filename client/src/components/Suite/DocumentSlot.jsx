import { Upload, Trash2, Eye, Download, FileIcon, Edit2, Loader2 } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { openDocInTab, downloadDoc } from "../../lib/docPreview.js";
import { tx, locale } from "../../lib/i18n.js";

const LABEL_BY_KIND = {
  cedula: "Cédula",
  rut: "RUT",
  seguridad_social: "Seguridad Social",
  bancaria: "Certificación Bancaria",
};

// Nombre visible en la interfaz (el label en español se sigue guardando con el documento).
const displayLabelFor = (kind) =>
  ({
    cedula: tx("Cédula", "ID card (Cédula)"),
    rut: "RUT",
    seguridad_social: tx("Seguridad Social", "Social Security"),
    bancaria: tx("Certificación Bancaria", "Bank Certificate"),
  })[kind] || tx("Documento", "Document");

export default function DocumentSlot({ kind, document, onUpload, onDelete, onUpdate }) {
  const [preview, setPreview] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingAction, setLoadingAction] = useState(null);
  const [actionError, setActionError] = useState(null);
  const inputRef = useRef();

  useEffect(() => {
    if (document && document.mime?.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target.result);
      // fetch con auth headers (simulado aquí — en producción usaría docPreview.js)
    }
  }, [document]);

  const label = LABEL_BY_KIND[kind] || "Documento";
  const displayLabel = displayLabelFor(kind);

  const handleOpenDoc = async () => {
    setLoadingAction("view");
    setActionError(null);
    try {
      const url = `/api/billing/documents/${document.id}/file`;
      await openDocInTab(url, document.fileName || label);
    } catch (e) {
      setActionError(e.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDownloadDoc = async () => {
    setLoadingAction("download");
    setActionError(null);
    try {
      const url = `/api/billing/documents/${document.id}/file`;
      const ext = document.fileName?.split(".").pop() || "pdf";
      const fileName = `${label.toLowerCase().replace(/\s+/g, "-")}.${ext}`;
      await downloadDoc(url, fileName);
    } catch (e) {
      setActionError(e.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleFiles = async (files) => {
    const file = files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      onUpload({
        dataUrl,
        label,
        kind,
        fileName: file.name,
        attachByDefault: true,
      });
    };
    reader.readAsDataURL(file);
  };

  if (!document) {
    return (
      <div
        className={`rounded-lg border-2 border-dashed p-6 text-center transition ${
          isDragging ? "border-accent bg-accent/5" : "border-slate-300"
        }`}
        onDragEnter={() => setIsDragging(true)}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept="image/jpeg,image/png,application/pdf"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="flex flex-col items-center gap-2">
          <Upload size={28} className="text-slate-400" />
          <div>
            <p className="font-semibold text-slate-900">{tx("Subir", "Upload")} {displayLabel}</p>
            <p className="text-xs text-slate-500">{tx("JPG, PNG o PDF, máximo 8MB", "JPG, PNG or PDF, max 8MB")}</p>
          </div>
          <button
            onClick={() => inputRef.current?.click()}
            className="mt-3 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark"
          >
            {tx("Seleccionar archivo", "Select file")}
          </button>
        </div>
      </div>
    );
  }

  const isImage = document.mime?.startsWith("image/");
  const isPdf = document.mime === "application/pdf";

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <h4 className="font-semibold text-slate-900">{displayLabel}</h4>
          <p className="mt-1 text-sm text-slate-600">
            {document.fileName || document.label}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {document.size ? `${(document.size / 1024).toFixed(1)} KB` : "N/A"} •{" "}
            {document.uploadedAt
              ? new Date(document.uploadedAt).toLocaleDateString(locale())
              : "N/A"}
          </p>
        </div>

        {isImage && preview && (
          <img
            src={preview}
            alt={displayLabel}
            className="h-16 w-16 rounded object-cover"
          />
        )}
        {isPdf && (
          <div className="flex h-16 w-16 items-center justify-center rounded bg-slate-100">
            <FileIcon size={24} className="text-slate-400" />
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <button
          onClick={handleOpenDoc}
          disabled={loadingAction !== null}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {loadingAction === "view" ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
          {tx("Ver", "View")}
        </button>
        <button
          onClick={handleDownloadDoc}
          disabled={loadingAction !== null}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {loadingAction === "download" ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          {tx("Descargar", "Download")}
        </button>
        <button
          onClick={() => inputRef.current?.click()}
          disabled={loadingAction !== null}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Edit2 size={14} /> {tx("Cambiar", "Replace")}
        </button>
        <button
          onClick={() => onDelete(document.id)}
          disabled={loadingAction !== null}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {actionError && <p className="mt-2 text-xs text-quemada">⚠️ {actionError}</p>}

      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept="image/jpeg,image/png,application/pdf"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <label className="mt-3 flex items-center gap-2">
        <input
          type="checkbox"
          checked={document.attachByDefault ?? true}
          onChange={(e) =>
            onUpdate(document.id, { attachByDefault: e.target.checked })
          }
          className="h-4 w-4 rounded border-slate-300 text-accent"
        />
        <span className="text-sm text-slate-700">{tx("Adjuntar por defecto", "Attach by default")}</span>
      </label>
    </div>
  );
}
