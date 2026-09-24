import { Check, AlertCircle } from "lucide-react";
import { tx } from "../../lib/i18n.js";

export default function DocumentationCard({ icon: Icon, label, status, count, onClick, isActive }) {
  const statusColor = status === "Completo" ? "text-sana" : status === "Requiere atención" ? "text-quemada" : "text-slate-400";
  const statusIcon = status === "Completo" ? <Check size={14} /> : <AlertCircle size={14} />;

  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-start gap-3 rounded-lg border border-slate-200 p-4 transition ${
        isActive
          ? "border-t-4 border-t-ambar bg-white shadow-sm"
          : "border-t-4 border-t-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <div className="flex items-center gap-2">
        <div className="rounded-lg bg-slate-100 p-2">
          <Icon size={20} className="text-slate-700" />
        </div>
      </div>
      <div className="min-w-0 text-left">
        <h4 className="text-sm font-semibold text-slate-900">{label}</h4>
        <div className={`mt-1 flex items-center gap-1 text-xs font-medium ${statusColor}`}>
          {statusIcon}
          {status === "Completo" ? tx("Completo", "Complete") : status === "Requiere atención" ? tx("Requiere atención", "Needs attention") : status}
        </div>
        {count !== undefined && (
          <p className="mt-1 text-xs text-slate-500">
            {count} {count === 1 ? tx("archivo", "file") : tx("archivos", "files")}
          </p>
        )}
      </div>
    </button>
  );
}
