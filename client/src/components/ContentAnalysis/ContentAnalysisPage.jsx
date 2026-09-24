// Pagina "Formatos, captions y hashtags": todo deterministico
// (server/analysis/deep-content.js), sin llamadas a IA.
import { useState } from "react";
import { Search } from "lucide-react";
import FormatsDonut from "./FormatsDonut.jsx";
import CaptionLengthChart from "./CaptionLengthChart.jsx";
import CaptionsTab from "./CaptionsTab.jsx";
import HashtagsTab from "./HashtagsTab.jsx";
import QuickLinksRow from "./QuickLinksRow.jsx";
import { tx } from "../../lib/i18n.js";

const SUBTABS = () => [
  { id: "formatos", label: tx("Formatos", "Formats") },
  { id: "captions", label: "Captions" },
  { id: "hashtags", label: "Hashtags" },
];

export default function ContentAnalysisPage({ deepContent, categorizationHooks, timing, onGoToHooks, onGoToTimes }) {
  const [subTab, setSubTab] = useState("formatos");

  if (!deepContent) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 text-sm text-slate-600 print-card">
        {tx("Aún no hay suficientes publicaciones con datos para este análisis.", "Not enough posts with data for this analysis yet.")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-light">
          <Search size={18} />
        </span>
        <div>
          <h2 className="text-lg font-bold text-slate-900">{tx("Formatos, captions y hashtags", "Formats, captions & hashtags")}</h2>
          <p className="text-sm text-slate-600">{tx("Descubre qué formatos, estilos de texto y hashtags te dan mejores resultados.", "See which formats, caption styles and hashtags get you the best results.")}</p>
        </div>
      </div>

      <div className="flex gap-1 rounded-xl border border-slate-200 bg-white shadow-sm p-1 print-card">
        {SUBTABS().map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
              subTab === t.id ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className={subTab === "formatos" ? "space-y-4" : "hidden"}>
        <FormatsDonut formatos={deepContent.formats?.formatos} />
        <CaptionLengthChart length={deepContent.captions?.length} />
      </div>
      <div className={subTab === "captions" ? "" : "hidden"}>
        <CaptionsTab captions={deepContent.captions} />
      </div>
      <div className={subTab === "hashtags" ? "" : "hidden"}>
        <HashtagsTab hashtags={deepContent.hashtags} />
      </div>

      <QuickLinksRow
        hooks={categorizationHooks}
        hashtags={deepContent.hashtags?.top}
        bestRanges={timing?.bestRanges}
        onGoToHooks={onGoToHooks}
        onGoToHashtags={() => setSubTab("hashtags")}
        onGoToTimes={onGoToTimes}
      />
    </div>
  );
}
