// Aviso breve abajo a la derecha ("Añadido al Planificador"). Se cierra solo.
import { useEffect } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(onClose, 3500);
    return () => clearTimeout(id);
  }, [toast, onClose]);
  if (!toast) return null;
  const error = toast.type === "error";
  return (
    <div className="animate-fadein fixed bottom-5 right-5 z-[110] flex items-center gap-2.5 rounded-xl bg-carbon px-4 py-3 text-sm font-semibold text-white shadow-2xl no-print">
      {error ? <AlertTriangle size={17} className="text-quemada" /> : <CheckCircle2 size={17} className="text-sana" />}
      <span>{toast.message}</span>
      {toast.action && (
        <button onClick={toast.action.onClick} className="ml-2 text-ambar hover:underline">
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
