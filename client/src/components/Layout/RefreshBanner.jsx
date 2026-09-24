// Letrero del header mientras se traen los datos nuevos de Instagram en
// segundo plano. Mismo lenguaje visual que AiRunningBanner, pero no abre
// nada: solo avisa que se puede seguir usando la app con los datos de la
// ultima vez mientras llegan los nuevos.
import { Loader2 } from "lucide-react";
import { useElapsed, mmss } from "../AI/AiRunModal.jsx";
import { tx } from "../../lib/i18n.js";

export default function RefreshBanner({ startedAt, label }) {
  const secs = useElapsed(true, startedAt);

  return (
    <div
      role="status"
      className="animate-fadein relative flex w-full items-center gap-3 overflow-hidden rounded-xl bg-carbon px-4 py-2.5 text-white no-print"
    >
      <Loader2 size={16} className="shrink-0 animate-spin text-ambar" />
      <span className="min-w-0 flex-1 truncate text-sm">
        <strong className="font-extrabold">{label || tx("Actualizando tus datos", "Updating your data")}</strong>
        <span className="text-white/60">{tx(" · puedes seguir usando Creator Pulse, ves los de la última vez", " · you can keep using Creator Pulse with your last data")}</span>
      </span>
      <span className="shrink-0 text-xs font-semibold tabular-nums text-white/60">{mmss(secs)}</span>
      {/* Barra que se desliza: indica que sigue trabajando */}
      <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
        <span className="block h-full w-1/3 animate-[aislide_1.6s_ease-in-out_infinite] bg-ambar" />
      </span>
    </div>
  );
}
