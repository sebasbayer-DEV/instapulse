// Barra del home con las dos acciones de IA a la mano: transcribir los
// videos y correr el análisis profundo. Cada una dice cuándo se corrió por
// última vez; abajo, cuándo toca el análisis automático del mes.
import { Mic, Sparkles, Loader2, CalendarClock, Clock } from "lucide-react";
import { formatLastRun, nextMonthlyRun } from "../../lib/aiSchedule.js";

function ActionCard({ icon: Icon, title, desc, lastRunAt, extra, busy, disabled, onClick, primary }) {
  const last = formatLastRun(lastRunAt);
  return (
    <button
      onClick={onClick}
      disabled={disabled || busy}
      className={`group flex flex-1 items-start gap-3 rounded-xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
        primary
          ? "border-ambar/60 bg-ambar/10 hover:bg-ambar/20"
          : "border-white/15 bg-white/5 hover:bg-white/10"
      }`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          primary ? "bg-ambar text-carbon" : "bg-white/10 text-white"
        }`}
      >
        {busy ? <Loader2 size={19} className="animate-spin" /> : <Icon size={19} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold text-white">{busy ? "En curso…" : title}</span>
        <span className="mt-0.5 block text-xs leading-snug text-white/60">{desc}</span>
        <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold">
          <span className={`flex items-center gap-1 ${last ? "text-white/80" : "text-ambar-light"}`}>
            <Clock size={11} />
            {last ? `Último: ${last.relative.toLowerCase()}` : "Nunca se ha corrido"}
          </span>
          {last && <span className="text-white/40">{last.absolute}</span>}
          {extra && <span className="text-white/50">· {extra}</span>}
        </span>
      </span>
    </button>
  );
}

export default function AiActionsBar({ aiStatus, isDemo, running, onTranscribe, onAnalyze }) {
  const s = aiStatus || {};
  const reelsInfo = s.totalReels ? `${s.transcribedReels}/${s.totalReels} Reels transcritos` : null;

  return (
    <section className="rounded-2xl bg-carbon p-5 text-white shadow-sm no-print">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold">Inteligencia de tu cuenta</h2>
          <p className="text-xs text-white/60">
            Primero transcribe tus videos: el análisis con IA lee lo que dices, no solo el caption.
          </p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/80">
          <CalendarClock size={12} className="text-ambar" />
          Próximo análisis automático: {nextMonthlyRun()}
        </span>
      </div>

      <div className="flex flex-col gap-3 md:flex-row">
        <ActionCard
          icon={Mic}
          title="Transcribir videos"
          desc="Pasa el audio de tus Reels a texto con Deepgram. Los ya transcritos no se cobran de nuevo."
          lastRunAt={s.lastTranscribeAt}
          extra={reelsInfo}
          busy={running === "transcribe" || running === "monthly"}
          disabled={isDemo || !!running}
          onClick={onTranscribe}
        />
        <ActionCard
          primary
          icon={Sparkles}
          title="Análisis profundo con IA"
          desc="Diagnóstico completo: temas, hooks, qué funciona, qué no y tu plan del mes."
          lastRunAt={s.lastAnalysisAt}
          extra={s.analysisModel}
          busy={running === "analysis" || running === "monthly"}
          disabled={isDemo || !!running}
          onClick={onAnalyze}
        />
      </div>
    </section>
  );
}
