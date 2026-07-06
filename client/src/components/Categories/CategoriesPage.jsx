// Pagina "Categorias": stat cards + tabla de rendimiento + panel de detalle.
// Reutiliza la categorizacion con IA (categorizeContent) ya calculada en
// contentIntelligence; no pega a la API por su cuenta.
import { useEffect, useMemo, useState } from "react";
import { FolderOpen } from "lucide-react";
import CategoryStatCards from "./CategoryStatCards.jsx";
import CategoryTable from "./CategoryTable.jsx";
import CategoryDetailPanel from "./CategoryDetailPanel.jsx";
import { computeAllCategoryStats, computeGlobalStats } from "../../lib/categoryStats.js";

export default function CategoriesPage({ categorization, posts = [] }) {
  const postsById = useMemo(() => Object.fromEntries(posts.map((p) => [p.id, p])), [posts]);

  const categorias = useMemo(() => {
    if (!categorization?.ok) return [];
    return computeAllCategoryStats(categorization.categorias || [], postsById);
  }, [categorization, postsById]);

  const globalStats = useMemo(() => computeGlobalStats(categorization?.categorias || [], postsById), [categorization, postsById]);

  const [selectedId, setSelectedId] = useState(null);
  useEffect(() => {
    if (categorias.length && !categorias.find((c) => c.id === selectedId)) {
      setSelectedId(categorias[0].id);
    }
  }, [categorias, selectedId]);

  if (!categorization || !categorization.ok) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 text-sm text-slate-600 print-card">
        Aún no has analizado el contenido con IA. Pulsa «🤖 Analizar con IA» en el menú superior para agrupar tus
        publicaciones en categorías y ver su rendimiento aquí.
      </div>
    );
  }

  const best = categorias[0];
  const worst = categorias[categorias.length - 1];
  const selected = categorias.find((c) => c.id === selectedId) || best;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-light">
          <FolderOpen size={18} />
        </span>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Categorías</h2>
          <p className="text-sm text-slate-600">Analiza el rendimiento por temáticas y descubre qué contenido conecta más.</p>
        </div>
      </div>

      <CategoryStatCards categorias={categorias} globalStats={globalStats} best={best} worst={worst} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_380px]">
        <CategoryTable categorias={categorias} selectedId={selected?.id} onSelect={setSelectedId} />
        <CategoryDetailPanel category={selected} baselineER={categorization.baselineER} />
      </div>
    </div>
  );
}
