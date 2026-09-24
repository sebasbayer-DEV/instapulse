// Barra de filtros/orden/vista de la pestana Publicaciones.
import { Search, List, LayoutGrid, Download } from "lucide-react";
import { tx } from "../../lib/i18n.js";

export const TIPO_OPTIONS = [
  { value: "", get label() { return tx("Todos", "All"); } },
  { value: "REELS", label: "Reel" },
  { value: "FEED", label: "Post" },
  { value: "STORY", get label() { return tx("Historia", "Story"); } },
];
export const FORMATO_OPTIONS = [
  { value: "", get label() { return tx("Todos", "All"); } },
  { value: "VIDEO", label: "Video" },
  { value: "IMAGE", get label() { return tx("Foto", "Photo"); } },
  { value: "CAROUSEL_ALBUM", get label() { return tx("Carrusel", "Carousel"); } },
];
export const SORT_OPTIONS = [
  { value: "recientes", get label() { return tx("Más recientes", "Most recent"); } },
  { value: "reach", get label() { return tx("Alcance", "Reach"); } },
  { value: "engagementRate", label: "Engagement" },
  { value: "likes", get label() { return tx("Me gusta", "Likes"); } },
  { value: "comments", get label() { return tx("Comentarios", "Comments"); } },
  { value: "saved", get label() { return tx("Guardados", "Saves"); } },
  { value: "shares", get label() { return tx("Compartidos", "Shares"); } },
];

const selectCls = "rounded-lg border border-slate-300 bg-white shadow-sm px-3 py-2 text-xs font-semibold text-slate-700";

export default function PostsFilterBar({
  search, onSearch, tipo, onTipo, formato, onFormato, categoria, onCategoria, categorias,
  sortKey, onSort, view, onView, onExport,
}) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <div className="relative min-w-[220px] flex-1">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={tx("Buscar por título o descripción…", "Search by title or caption…")}
          className="w-full rounded-lg border border-slate-300 bg-white shadow-sm py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-500"
        />
      </div>

      <select value={tipo} onChange={(e) => onTipo(e.target.value)} className={selectCls}>
        {TIPO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{tx("Tipo:", "Type:")} {o.label}</option>)}
      </select>

      <select value={formato} onChange={(e) => onFormato(e.target.value)} className={selectCls}>
        {FORMATO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{tx("Formato:", "Format:")} {o.label}</option>)}
      </select>

      {categorias.length > 0 && (
        <select value={categoria} onChange={(e) => onCategoria(e.target.value)} className={selectCls}>
          <option value="">{tx("Categoría: Todas", "Category: All")}</option>
          {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      )}

      <select value={sortKey} onChange={(e) => onSort(e.target.value)} className={selectCls}>
        {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{tx("Ordenar por:", "Sort by:")} {o.label}</option>)}
      </select>

      <div className="flex gap-1 rounded-lg border border-slate-300 bg-white shadow-sm p-1">
        <button
          onClick={() => onView("tabla")}
          title={tx("Vista de lista", "List view")}
          className={`rounded p-1.5 transition ${view === "tabla" ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"}`}
        >
          <List size={14} />
        </button>
        <button
          onClick={() => onView("grilla")}
          title={tx("Vista de grilla", "Grid view")}
          className={`rounded p-1.5 transition ${view === "grilla" ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"}`}
        >
          <LayoutGrid size={14} />
        </button>
      </div>

      <button
        onClick={onExport}
        className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:bg-accent-dark"
      >
        <Download size={13} /> {tx("Exportar", "Export")}
      </button>
    </div>
  );
}
