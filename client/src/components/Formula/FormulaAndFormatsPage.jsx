// Pagina combinada: "Formula ganadora y experimentos" (izquierda) +
// "Formatos, captions y hashtags" (derecha), lado a lado como en el diseno de
// referencia. Cada mitad es autonoma (su propio header, datos y estado).
import FormulaPage from "./FormulaPage.jsx";
import ContentAnalysisPage from "../ContentAnalysis/ContentAnalysisPage.jsx";

export default function FormulaAndFormatsPage({
  winningFormula,
  abTests,
  categorization,
  deepContent,
  timing,
  onGoToIdeas,
  onGoToHooks,
  onGoToTimes,
}) {
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-start">
      <FormulaPage winningFormula={winningFormula} abTests={abTests} categorization={categorization} onGoToIdeas={onGoToIdeas} />

      <ContentAnalysisPage
        deepContent={deepContent}
        categorizationHooks={categorization?.ok ? categorization.hooks : []}
        timing={timing}
        onGoToHooks={onGoToHooks}
        onGoToTimes={onGoToTimes}
      />
    </div>
  );
}
