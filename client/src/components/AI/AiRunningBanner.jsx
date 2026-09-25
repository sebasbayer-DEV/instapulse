// Letrero del header mientras una corrida de IA sigue en segundo plano
// (el usuario cerró el modal). Muestra el paso y el tiempo; al tocarlo
// vuelve a abrir el modal con el detalle; "Detener" corta la corrida.
import { Loader2, ChevronRight, Square } from "lucide-react";
import { useElapsed, mmss, currentStep, jobInfo } from "./AiRunModal.jsx";
import { tx } from "../../lib/i18n.js";

export default function AiRunningBanner({ job, onOpen, onStop }) {
  const secs = useElapsed(true, job.startedAt);
  const cfg = jobInfo(job.kind);
  const step = currentStep(job.kind, secs, job.minStep);

  return (
    <div className="animate-fadein relative flex w-full items-center gap-2 overflow-hidden rounded-xl bg-carbon pr-2 text-white no-print">
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left">
        <Loader2 size={16} className="shrink-0 animate-spin text-ambar" />
        <span className="min-w-0 flex-1 truncate text-sm">
          <strong className="font-extrabold">{cfg.title}</strong>
          <span className="text-white/60"> · {cfg.steps[step].label}</span>
        </span>
        <span className="shrink-0 text-xs font-semibold tabular-nums text-white/60">{mmss(secs)}</span>
        <span className="flex shrink-0 items-center text-xs font-bold text-ambar">
          <span className="hidden sm:inline">{tx("Ver progreso", "View progress")}</span>
          <ChevronRight size={14} />
        </span>
      </button>
      <button
        onClick={onStop}
        className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white/70 hover:bg-white/10 hover:text-white"
        aria-label={tx("Detener", "Stop")}
      >
        <Square size={11} className="fill-current" /> <span className="hidden sm:inline">{tx("Detener", "Stop")}</span>
      </button>
      {/* Barra que se desliza: indica que sigue trabajando */}
      <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
        <span className="block h-full w-1/3 animate-[aislide_1.6s_ease-in-out_infinite] bg-ambar" />
      </span>
    </div>
  );
}
