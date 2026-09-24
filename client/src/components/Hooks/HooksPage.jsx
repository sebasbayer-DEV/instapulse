// Pagina "Hooks": stat cards + tabla ranking + donut + top hooks + matriz de
// formatos + insight destacado. Reutiliza la categorizacion con IA ya calculada
// en contentIntelligence (categorization.hooks); no pega a la API por su cuenta.
import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import HookStatCards from "./HookStatCards.jsx";
import HooksTable from "./HooksTable.jsx";
import HooksDonut from "./HooksDonut.jsx";
import TopHooksCards from "./TopHooksCards.jsx";
import HooksFormatMatrix from "./HooksFormatMatrix.jsx";
import HooksInsightBanner from "./HooksInsightBanner.jsx";
import { computeAllCategoryStats, computeGlobalStats, computeFormatMatrix } from "../../lib/categoryStats.js";
import { tx } from "../../lib/i18n.js";

export default function HooksPage({ categorization, posts = [] }) {
  const postsById = useMemo(() => Object.fromEntries(posts.map((p) => [p.id, p])), [posts]);

  const hooks = useMemo(() => {
    if (!categorization?.ok) return [];
    return computeAllCategoryStats(categorization.hooks || [], postsById);
  }, [categorization, postsById]);

  const globalStats = useMemo(() => computeGlobalStats(categorization?.hooks || [], postsById), [categorization, postsById]);
  const matrix = useMemo(() => computeFormatMatrix(categorization?.hooks || [], postsById), [categorization, postsById]);

  const [highlightId, setHighlightId] = useState(null);
  const focusBest = (id) => {
    setHighlightId(id);
    document.getElementById(`hook-row-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => setHighlightId(null), 2000);
  };

  if (!categorization || !categorization.ok) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 text-sm text-slate-600 print-card">
        {tx(
          "Aún no has analizado el contenido con IA. Abre «Inteligencia de tu cuenta» en el Resumen y pulsa «Generar análisis» para detectar tus hooks y ver su rendimiento aquí.",
          "You haven't analyzed your content with AI yet. Open «Account intelligence» on the Overview and click «Run analysis» to detect your hooks and see how they perform here.",
        )}
      </div>
    );
  }

  const sortedByER = [...hooks].sort((a, b) => b.avgER - a.avgER);
  const best = sortedByER[0];
  const worst = sortedByER[sortedByER.length - 1];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-light">
          <Sparkles size={18} />
        </span>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Hooks</h2>
          <p className="text-sm text-slate-600">{tx("Descubre qué hooks captan más la atención y generan más engagement.", "Find out which hooks grab the most attention and drive the most engagement.")}</p>
        </div>
      </div>

      <HookStatCards hooks={hooks} globalStats={globalStats} best={best} worst={worst} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_380px]">
        <HooksTable hooks={hooks} baselineER={categorization.baselineER} formats={matrix.formats} highlightId={highlightId} />
        <div className="space-y-5">
          <HooksDonut hooks={hooks} />
          <HooksFormatMatrix matrix={matrix} />
        </div>
      </div>

      <TopHooksCards hooks={hooks} />

      <HooksInsightBanner best={best} baselineER={categorization.baselineER} onFocusBest={() => best && focusBest(best.id)} />
    </div>
  );
}
