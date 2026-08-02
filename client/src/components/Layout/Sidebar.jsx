// Sidebar fija de navegacion (solo visible en lg+, ver App.jsx para el layout responsive).
import { Home, FolderOpen, Magnet, FlaskConical, Compass, CalendarCheck, Users, LayoutGrid, LogOut, FileText, Receipt, FileSignature, Calculator, Radar } from "lucide-react";
import logoIcon from "../../assets/icon-white.png";

export const NAV_ITEMS = [
  { id: "diagnostico", label: "Resumen", icon: Home },
  { id: "categorias", label: "Categorías", icon: FolderOpen },
  { id: "hooks", label: "Hooks", icon: Magnet },
  { id: "formula", label: "Fórmula y formatos", icon: FlaskConical },
  { id: "estrategia", label: "Estrategia", icon: Compass },
  { id: "planificador", label: "Planificador", icon: CalendarCheck },
  { id: "audiencia", label: "Audiencia", icon: Users },
  { id: "publicaciones", label: "Publicaciones", icon: LayoutGrid },
  { id: "viral", label: "Viral Radar", icon: Radar },
  // Suite creador/agencia
  { id: "reportes", label: "Reportes", icon: FileText, section: "Suite" },
  { id: "propuestas", label: "Propuestas", icon: FileSignature, section: "Suite" },
  { id: "cobros", label: "Cobros", icon: Receipt, section: "Suite" },
  { id: "tarifas", label: "Tarifas", icon: Calculator, section: "Suite" },
];

// Navegacion movil (< lg, donde la sidebar esta oculta): barra horizontal
// scrolleable con las mismas pestañas, debajo del header.
export function MobileNav({ activeTab, onTabChange }) {
  return (
    <nav className="no-print flex gap-1 overflow-x-auto border-b border-slate-800 bg-slate-900/95 px-3 py-2 lg:hidden">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onTabChange(item.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              active ? "bg-accent/20 text-accent-light" : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <Icon size={14} strokeWidth={2} />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

export default function Sidebar({ activeTab, onTabChange, username, onLogout }) {
  const initial = (username || "?").charAt(0).toUpperCase();

  return (
    <aside className="no-print fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-slate-800 bg-slate-900/95 lg:flex">
      {/* Logo / marca */}
      <div className="flex items-center gap-2.5 px-5 py-6">
        <img src={logoIcon} alt="Sebas Bayer" className="h-9 w-9 shrink-0" />
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold tracking-widest text-white">SEBASBAYER</div>
          <div className="truncate text-[10px] tracking-wide text-slate-500">INSTAPULSE</div>
        </div>
      </div>

      {/* Navegacion */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {NAV_ITEMS.map((item, i) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const sectionStart = item.section && NAV_ITEMS[i - 1]?.section !== item.section;
          return (
            <div key={item.id}>
              {sectionStart && (
                <div className="mb-1 mt-4 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-600">{item.section}</div>
              )}
              <button
                onClick={() => onTabChange(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                  active ? "bg-accent/15 text-accent-light" : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                }`}
              >
                <Icon size={18} strokeWidth={2} />
                {item.label}
              </button>
            </div>
          );
        })}
      </nav>

      {/* Usuario */}
      <div className="border-t border-slate-800 px-4 py-4">
        {username && (
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-bold text-slate-200">
              {initial}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">@{username}</div>
              <div className="flex items-center gap-1 text-[11px] text-sana">
                <span className="h-1.5 w-1.5 rounded-full bg-sana" /> Cuenta activa
              </div>
            </div>
          </div>
        )}
        {onLogout && (
          <button
            onClick={onLogout}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-800/60 hover:text-slate-200"
          >
            <LogOut size={14} /> Cerrar sesión / cambiar de cuenta
          </button>
        )}
      </div>
    </aside>
  );
}
