import { ChevronRight, User, Mail, Palette, FileText } from "lucide-react";
import { useState } from "react";

const items = [
  { id: "profile", icon: User, label: "Datos del emisor", subtitle: "Información fiscal y bancaria", status: "Completo" },
  { id: "email", icon: Mail, label: "Correo de envío", subtitle: "Configuración de correo", status: "Requiere atención" },
  { id: "branding", icon: Palette, label: "Mi marca", subtitle: "Logo, nombre y colores", status: "Completo" },
  { id: "documents", icon: FileText, label: "Documentos", subtitle: "Cédula, RUT y certificados", status: "Completo" },
];

export default function ConfigurationSidebar({ activeSection, onSelectSection }) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 hover:bg-slate-50"
      >
        <h3 className="text-sm font-bold text-slate-900">Configuración de cobros</h3>
        <ChevronRight size={16} className={`transition ${isExpanded ? "rotate-90" : ""}`} />
      </button>

      {isExpanded && (
        <div className="mt-3 space-y-1 border-l-4 border-accent pl-3">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectSection(item.id)}
                className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                  isActive
                    ? "bg-accent/10 text-accent-dark"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon size={16} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${isActive ? "font-semibold" : ""}`}>{item.label}</p>
                  <p className="text-xs text-slate-500">{item.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
