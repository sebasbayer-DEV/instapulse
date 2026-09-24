// Banner que enlaza a las ideas de contenido reales (pestana Estrategia).
import { Lightbulb } from "lucide-react";
import { tx } from "../../lib/i18n.js";

export default function IdeasBanner({ onGoToIdeas }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-gradient-to-r from-accent/15 to-accent/5 px-5 py-4 print-card">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent-light">
          <Lightbulb size={17} />
        </span>
        <div>
          <div className="text-sm font-bold text-slate-900">{tx("Ideas para experimentar", "Ideas to test")}</div>
          <p className="text-sm text-slate-600">{tx("Generadas con IA a partir de tu rendimiento y tendencias actuales.", "AI-generated from your performance and current trends.")}</p>
        </div>
      </div>
      <button onClick={onGoToIdeas} className="no-print shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
        {tx("Ver ideas recomendadas →", "See recommended ideas →")}
      </button>
    </div>
  );
}
