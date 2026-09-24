import { useState } from "react";
import { Search, X, Plus, ChevronRight } from "lucide-react";
import { tx } from "../../lib/i18n.js";

export default function AddTermsModal({ suggestions = [], catalog = {}, selectedTerms = [], maxTerms = 5, onToggleTerm, onClose }) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState(null);

  const catalogCategories = Object.entries(catalog).map(([name, items]) => ({
    name,
    items: items || [],
  }));

  const recentSuggestions = (suggestions || []).slice(0, 5);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/50 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{tx("Añadir términos", "Add terms")}</h2>
            <p className="text-sm text-slate-500">{tx("Elegí hashtags, categorías o términos para buscar", "Pick hashtags, categories or terms to search")}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100">
            <X size={20} className="text-slate-500" />
          </button>
        </div>

        {/* Buscador */}
        <div className="border-b border-slate-200 px-6 py-4">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tx("Buscar etiqueta o tema...", "Search tag or topic...")}
              className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        {/* Contenido principal */}
        <div className="flex h-[60vh] overflow-hidden">
          {/* Columna izquierda: Categorías */}
          <div className="w-64 border-r border-slate-200 overflow-y-auto bg-slate-50/50">
            {/* Para ti / Recomendados */}
            <div
              onClick={() => setActiveCategory("recommended")}
              className={`cursor-pointer border-l-2 px-4 py-3 text-sm transition ${
                activeCategory === "recommended"
                  ? "border-l-accent bg-white font-semibold text-slate-900"
                  : "border-l-transparent text-slate-600 hover:bg-white"
              }`}
            >
              {tx("Para ti", "For you")}
            </div>

            {/* Categorías de hashtags */}
            {catalogCategories.map((cat) => (
              <div
                key={cat.name}
                onClick={() => setActiveCategory(cat.name)}
                className={`cursor-pointer border-l-2 px-4 py-3 text-sm transition ${
                  activeCategory === cat.name
                    ? "border-l-accent bg-white font-semibold text-slate-900"
                    : "border-l-transparent text-slate-600 hover:bg-white"
                }`}
              >
                {cat.name}
              </div>
            ))}
          </div>

          {/* Columna derecha: Items */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* Para ti */}
            {activeCategory === "recommended" && (
              <div>
                <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">{tx("Recomendados para tu cuenta", "Recommended for your account")}</h3>
                <div className="space-y-2">
                  {recentSuggestions.map((term) => {
                    const selected = selectedTerms.some((t) => t.toLowerCase() === term.toLowerCase());
                    const canAdd = selectedTerms.length < maxTerms || selected;
                    return (
                      <button
                        key={term}
                        onClick={() => canAdd && onToggleTerm(term)}
                        disabled={!canAdd}
                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition ${
                          selected
                            ? "border-accent bg-accent/10 text-accent-light"
                            : canAdd
                              ? "border-slate-200 text-slate-700 hover:bg-slate-50"
                              : "border-slate-100 text-slate-400 opacity-50"
                        }`}
                      >
                        <span>{term}</span>
                        {selected ? <Plus size={16} className="rotate-45" /> : <Plus size={16} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Categorías */}
            {activeCategory && activeCategory !== "recommended" && (
              <div>
                <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">{activeCategory}</h3>
                <div className="space-y-2">
                  {catalogCategories
                    .find((c) => c.name === activeCategory)
                    ?.items.map((item) => {
                      const term = typeof item === "string" ? item : item.name || item;
                      const selected = selectedTerms.some((t) => t.toLowerCase() === term.toLowerCase());
                      const canAdd = selectedTerms.length < maxTerms || selected;
                      return (
                        <button
                          key={term}
                          onClick={() => canAdd && onToggleTerm(term)}
                          disabled={!canAdd}
                          className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition ${
                            selected
                              ? "border-accent bg-accent/10 text-accent-light"
                              : canAdd
                                ? "border-slate-200 text-slate-700 hover:bg-slate-50"
                                : "border-slate-100 text-slate-400 opacity-50"
                          }`}
                        >
                          <span>{term}</span>
                          {selected ? <Plus size={16} className="rotate-45" /> : <Plus size={16} />}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer con contador */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 flex items-center justify-between">
          <span className="text-sm text-slate-600">
            {tx(`${selectedTerms.length} de ${maxTerms} términos elegidos`, `${selectedTerms.length} of ${maxTerms} terms selected`)}
          </span>
          <button onClick={onClose} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
            {tx("Listo", "Done")}
          </button>
        </div>
      </div>
    </div>
  );
}
