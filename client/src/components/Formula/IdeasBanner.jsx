// Banner que enlaza a las ideas de contenido reales (pestana Estrategia).
import { Lightbulb } from "lucide-react";

export default function IdeasBanner({ onGoToIdeas }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-gradient-to-r from-accent/15 to-accent/5 px-5 py-4 print-card">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent-light">
          <Lightbulb size={17} />
        </span>
        <div>
          <div className="text-sm font-bold text-slate-900">Ideas para experimentar</div>
          <p className="text-sm text-slate-600">Generadas con IA a partir de tu rendimiento y tendencias actuales.</p>
        </div>
      </div>
      <button onClick={onGoToIdeas} className="no-print shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
        Ver ideas recomendadas →
      </button>
    </div>
  );
}
