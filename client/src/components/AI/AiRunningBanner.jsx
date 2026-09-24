// Letrero del header mientras una corrida de IA sigue en segundo plano
// (el usuario cerró el modal). Muestra el paso y el tiempo; al tocarlo
// vuelve a abrir el modal con el detalle.
import { Loader2, ChevronRight } from "lucide-react";
import { useElapsed, mmss, currentStep, jobInfo } from "./AiRunModal.jsx";
import { tx } from "../../lib/i18n.js";

export default function AiRunningBanner({ job, onOpen }) {
  const secs = useElapsed(true, job.startedAt);
  const cfg = jobInfo(job.kind);
  const step = currentStep(job.kind, secs, job.minStep);

  return (
    <button
      onClick={onOpen}
      className="animate-fadein relative flex w-full items-center gap-3 overflow-hidden rounded-xl bg-carbon px-4 py-2.5 text-left text-white no-print"
    >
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
      {/* Barra que se desliza: indica que sigue trabajando */}
      <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
        <span className="block h-full w-1/3 animate-[aislide_1.6s_ease-in-out_infinite] bg-ambar" />
      </span>
    </button>
  );
}
