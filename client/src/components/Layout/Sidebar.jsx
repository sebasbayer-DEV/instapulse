// Sidebar fija de navegacion (solo visible en lg+, ver App.jsx para el layout responsive).
import { Home, Sparkles, ListChecks, FolderOpen, Magnet, FlaskConical, Compass, CalendarCheck, Users, LayoutGrid, LogOut, FileText, Receipt, FileSignature, Calculator, Radar, Palette, ChevronsLeft, ChevronsRight, ShieldCheck, Lightbulb } from "lucide-react";
import { appUrl } from "../../lib/basePath.js";
import monogramaBlanco from "../../assets/monograma-blanco.png";
import { BrandMark, PoweredBy } from "../Settings/CustomizePage.jsx";
import { tx } from "../../lib/i18n.js";

// label/section son getters: se leen en el idioma actual en cada render.
const item = (id, es, en, icon, section) => ({
  id,
  icon,
  get label() { return tx(es, en); },
  get section() { return section ? tx(section[0], section[1]) : undefined; },
});
const SUITE = ["Suite", "Suite"];
const CUENTA = ["Cuenta", "Account"];
export const NAV_ITEMS = [
  item("diagnostico", "Resumen", "Overview", Home),
  item("diagnostico_ia", "Diagnóstico IA", "AI Diagnosis", Sparkles),
  item("que_publicar", "Qué publicar", "What to post", Lightbulb),
  item("plan", "Plan de acción", "Action plan", ListChecks),
  item("categorias", "Categorías", "Categories", FolderOpen),
  item("hooks", "Hooks", "Hooks", Magnet),
  item("formula", "Fórmula y formatos", "Formula & formats", FlaskConical),
  item("estrategia", "Estrategia", "Strategy", Compass),
  item("planificador", "Planificador", "Planner", CalendarCheck),
  item("audiencia", "Audiencia", "Audience", Users),
  item("publicaciones", "Publicaciones", "Posts", LayoutGrid),
  item("viral", "Viral Radar", "Viral Radar", Radar),
  // Suite creador/agencia
  item("reportes", "Reportes", "Reports", FileText, SUITE),
  item("propuestas", "Propuestas", "Proposals", FileSignature, SUITE),
  item("cobros", "Cobros", "Invoices", Receipt, SUITE),
  item("tarifas", "Tarifas", "Rates", Calculator, SUITE),
  item("personalizar", "Personalizar", "Customize", Palette, CUENTA),
];

// Navegacion movil (< lg, donde la sidebar esta oculta): barra horizontal
// scrolleable con las mismas pestañas, debajo del header.
export function MobileNav({ activeTab, onTabChange }) {
  return (
    <nav className="no-print flex gap-1 overflow-x-auto border-b border-white/10 bg-menu px-3 py-2 lg:hidden">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onTabChange(item.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              active ? "bg-ambar/15 text-ambar" : "text-marfil/55 hover:bg-white/5 hover:text-marfil"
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

export default function Sidebar({ activeTab, onTabChange, username, onLogout, branding, collapsed = false, onToggle }) {
  const initial = (username || "?").charAt(0).toUpperCase();
  const logo = branding?.logoDataUrl;

  return (
    <aside
      className={`no-print fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-white/10 bg-menu transition-[width] duration-200 lg:flex ${collapsed ? "w-16" : "w-60"}`}
    >
      {/* Recoger / abrir el menu: boton ambar en el borde, siempre visible. */}
      {onToggle && (
        <button
          onClick={onToggle}
          title={collapsed ? tx("Abrir menú", "Expand menu") : tx("Recoger menú", "Collapse menu")}
          aria-label={collapsed ? tx("Abrir menú", "Expand menu") : tx("Recoger menú", "Collapse menu")}
          className="absolute -right-3.5 top-[76px] z-30 flex h-7 w-7 items-center justify-center rounded-full bg-ambar text-carbon shadow-md ring-4 ring-slate-50 transition hover:scale-110"
        >
          {collapsed ? <ChevronsRight size={15} strokeWidth={2.5} /> : <ChevronsLeft size={15} strokeWidth={2.5} />}
        </button>
      )}

      {/* Marca: la de la cuenta si la personalizó (Personalizar), si no el
          lockup invertido de Sebas Bayer. La firma de producto va siempre
          debajo y no se puede quitar. Recogido: solo el logo/monograma. */}
      {collapsed ? (
        <div className="flex justify-center py-6">
          <img src={logo || monogramaBlanco} alt="" className={`h-8 w-8 rounded-lg object-contain ${logo ? "bg-white p-0.5" : ""}`} />
        </div>
      ) : (
        <div className="px-5 py-6">
          <BrandMark logo={logo} name={branding?.agencyName} />
          <div className="mt-2 pl-0.5">
            <PoweredBy />
          </div>
        </div>
      )}

      {/* Navegacion */}
      <nav className={`flex-1 space-y-1 overflow-y-auto ${collapsed ? "px-2" : "px-3"}`}>
        {NAV_ITEMS.map((item, i) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const sectionStart = item.section && NAV_ITEMS[i - 1]?.section !== item.section;
          return (
            <div key={item.id}>
              {sectionStart &&
                (collapsed ? (
                  <div className="mx-3 my-3 border-t border-white/10" />
                ) : (
                  <div className="mb-1 mt-4 px-3 text-[10px] font-bold uppercase tracking-widest text-marfil/30">{item.section}</div>
                ))}
              <button
                onClick={() => onTabChange(item.id)}
                title={collapsed ? item.label : undefined}
                className={`flex w-full items-center rounded-lg py-2.5 text-sm font-semibold transition ${collapsed ? "justify-center px-0" : "gap-3 px-3"} ${
                  active ? "bg-ambar/15 text-ambar" : "text-marfil/55 hover:bg-white/5 hover:text-marfil"
                }`}
              >
                <Icon size={18} strokeWidth={2} />
                {!collapsed && item.label}
              </button>
            </div>
          );
        })}
      </nav>

      {/* Usuario */}
      <div className={`border-t border-white/10 py-4 ${collapsed ? "px-2" : "px-4"}`}>
        {username && (
          <div className={`mb-3 flex items-center gap-3 ${collapsed ? "justify-center" : ""}`} title={collapsed ? `@${username}` : undefined}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-marfil">
              {initial}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-marfil">@{username}</div>
                <div className="flex items-center gap-1 text-[11px] text-sana">
                  <span className="h-1.5 w-1.5 rounded-full bg-sana" /> {tx("Cuenta activa", "Active account")}
                </div>
              </div>
            )}
          </div>
        )}
        {onLogout && (
          <button
            onClick={onLogout}
            title={collapsed ? tx("Cerrar sesión / cambiar de cuenta", "Log out / switch account") : undefined}
            className={`flex w-full items-center gap-2 rounded-lg py-2 text-xs font-semibold text-marfil/45 transition hover:bg-white/5 hover:text-marfil ${collapsed ? "justify-center px-0" : "px-2"}`}
          >
            <LogOut size={14} /> {!collapsed && tx("Cerrar sesión / cambiar de cuenta", "Log out / switch account")}
          </button>
        )}
        {/* Paginas legales (Meta las revisa; el usuario tiene que poder llegar
            a borrar sus datos desde adentro de la app). */}
        {collapsed ? (
          <a
            href={appUrl("/privacidad")}
            title={tx("Privacidad, términos y eliminar mis datos", "Privacy, terms and delete my data")}
            className="mt-1 flex w-full justify-center rounded-lg py-2 text-marfil/35 transition hover:bg-white/5 hover:text-marfil"
          >
            <ShieldCheck size={14} />
          </a>
        ) : (
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 px-2 text-[10px] text-marfil/35">
            <a href={appUrl("/privacidad")} className="hover:text-marfil">{tx("Privacidad", "Privacy")}</a>
            <a href={appUrl("/terminos")} className="hover:text-marfil">{tx("Términos", "Terms")}</a>
            <a href={appUrl("/eliminar-datos")} className="hover:text-marfil">{tx("Eliminar mis datos", "Delete my data")}</a>
          </div>
        )}
      </div>
    </aside>
  );
}
