// Pagina "Formula ganadora y experimentos": receta ganadora (deterministica,
// server/analysis/replicate.js) + comparaciones A/B reales + enlace a ideas.
import { FlaskConical } from "lucide-react";
import WinningFormulaCard from "./WinningFormulaCard.jsx";
import ExperimentCard from "./ExperimentCard.jsx";
import IdeasBanner from "./IdeasBanner.jsx";
import { tx } from "../../lib/i18n.js";

export default function FormulaPage({ winningFormula, abTests, categorization, onGoToIdeas }) {
  const bestHook = categorization?.ok ? categorization.hooks?.[0] : null;
  const bestCategoria = categorization?.ok ? categorization.categorias?.[0] : null;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-light">
          <FlaskConical size={18} />
        </span>
        <div>
          <h2 className="text-lg font-bold text-slate-900">{tx("Fórmula ganadora y experimentos", "Winning formula & experiments")}</h2>
          <p className="text-sm text-slate-600">{tx("Entiende qué combinación de elementos genera más engagement.", "See which combination of elements drives the most engagement.")}</p>
        </div>
      </div>

      <WinningFormulaCard winningFormula={winningFormula} bestHook={bestHook} bestCategoria={bestCategoria} />

      {abTests?.ok && abTests.tests?.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-bold text-slate-600">{tx("Experimentos A/B (qué hipótesis ganó)", "A/B experiments (which hypothesis won)")}</h3>
          <div className="grid gap-4">
            {abTests.tests.map((t, i) => (
              <ExperimentCard key={i} test={t} />
            ))}
          </div>
        </div>
      )}

      <IdeasBanner onGoToIdeas={onGoToIdeas} />
    </div>
  );
}
