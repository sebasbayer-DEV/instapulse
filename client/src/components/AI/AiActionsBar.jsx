// Barra del home con la acción de IA: un solo botón que transcribe los
// videos nuevos y después genera el análisis (transcribir por separado no
// tiene sentido: el análisis sin transcripción solo lee captions). Dice en
// qué va (Reels transcritos, último análisis), cuándo toca el automático y
// permite detener la corrida.
// Va plegada por defecto: arriba del home manda lo que la gente viene a ver
// (las métricas); este panel se abre cuando se quiere correr la IA.
import { useEffect, useState } from "react";
import { Mic, Sparkles, Loader2, ArrowRight, BrainCircuit, ChevronDown, Square } from "lucide-react";
import { nextMonthlyRun } from "../../lib/aiSchedule.js";
import { timeAgo } from "../../lib/timeAgo.js";
import { tx } from "../../lib/i18n.js";

export default function AiActionsBar({ aiStatus, isDemo, running, onStop, onAnalyze }) {
  const s = aiStatus || {};
  const total = s.totalReels || 0;
  const done = s.transcribedReels || 0;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const lastAnalysis = s.lastAnalysisAt ? timeAgo(s.lastAnalysisAt).toLowerCase() : tx("nunca", "never");

  // Abierto/cerrado se recuerda en este navegador; si hay una corrida de IA
  // en curso se abre solo para ver el progreso.
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem("ip_ai_panel_open") === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (running) setOpen(true);
  }, [running]);
  const toggle = () => {
    setOpen((o) => {
      try {
        localStorage.setItem("ip_ai_panel_open", o ? "0" : "1");
      } catch {
        /* sin storage: solo no se recuerda */
      }
      return !o;
    });
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-carbon bg-white shadow-sm no-print">
      {/* Encabezado oscuro con brillo ambar: tiene que leerse como "aca se
          abre algo" y "aca pasa la IA", no como una tarjeta mas. */}
      <button
        onClick={toggle}
        aria-expanded={open}
        className="group relative flex w-full items-center gap-4 overflow-hidden bg-carbon px-5 py-4 text-left text-white"
      >
        <span className="pointer-events-none absolute -left-10 -top-16 h-40 w-40 rounded-full bg-ambar/25 blur-3xl" />
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-ambar text-carbon shadow-[0_0_24px_rgba(232,163,61,.45)]">
          <BrainCircuit size={26} />
        </span>
        <div className="relative min-w-0 flex-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-ambar/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ambar">
            <Sparkles size={11} /> {tx("Aquí sucede la magia", "Where the magic happens")}
          </span>
          <h2 className="mt-1 text-lg font-extrabold leading-tight">{tx("Inteligencia de tu cuenta", "Account intelligence")}</h2>
          <p className="truncate text-sm text-white/60">
            {open
              ? tx("La IA transcribe tus videos y analiza lo que dices, no solo el caption.", "AI transcribes your videos and analyzes what you say, not just the caption.")
              : tx(
                  `La IA analiza tus videos y te dice qué hacer · ${total ? `${done}/${total} Reels transcritos` : "sin Reels transcritos"} · último análisis ${lastAnalysis}`,
                  `AI analyzes your videos and tells you what to do · ${total ? `${done}/${total} Reels transcribed` : "no Reels transcribed"} · last analysis ${lastAnalysis}`,
                )}
          </p>
        </div>
        {running && <Loader2 size={18} className="relative shrink-0 animate-spin text-ambar" />}
        <span className="relative flex shrink-0 items-center gap-1.5 rounded-full bg-ambar px-4 py-2 text-sm font-extrabold text-carbon transition group-hover:brightness-105">
          <span className="hidden sm:inline">{open ? tx("Cerrar", "Close") : tx("Abrir", "Open")}</span>
          <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>

      {open && (
        <div className="animate-fadein p-5">
          <div className="flex flex-col gap-4 rounded-xl border border-ambar/60 bg-ambar/10 p-4 sm:flex-row sm:items-center">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-ambar/25 text-ambar-dark">
              <Sparkles size={30} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-extrabold text-slate-900">{tx("Generar análisis con IA", "Run AI analysis")}</p>
              <p className="text-sm text-slate-600">
                {tx(
                  "Transcribe tus videos nuevos y descubre temas, hooks y qué hacer este mes. Si un video no tiene voz, la IA mira pantallazos para entenderlo.",
                  "Transcribes your new videos and finds topics, hooks and what to do this month. If a video has no voice, AI looks at screenshots to understand it.",
                )}
              </p>
              <div className="mt-2 flex items-center gap-3">
                <Mic size={14} className="shrink-0 text-blue-600" />
                <div className="h-1.5 max-w-[160px] flex-1 overflow-hidden rounded-full bg-blue-100">
                  <div className="h-full rounded-full bg-blue-600 transition-[width] duration-700" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs font-semibold text-slate-600">
                  {total ? tx(`${done} de ${total} Reels transcritos`, `${done} of ${total} Reels transcribed`) : tx("Aún sin Reels transcritos", "No Reels transcribed yet")}
                </p>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-600">
                {tx("Último análisis", "Last analysis")}: {lastAnalysis} · {tx("Próximo automático", "Next auto run")}: {nextMonthlyRun()}
              </p>
            </div>
            {running ? (
              <button
                onClick={onStop}
                className="flex shrink-0 items-center justify-center gap-2 rounded-xl border border-quemada/40 bg-white px-4 py-3 text-sm font-bold text-quemada transition hover:bg-quemada/5"
              >
                <Loader2 size={16} className="animate-spin" />
                {tx("Detener", "Stop")}
                <Square size={12} className="fill-current" />
              </button>
            ) : (
              <button
                onClick={onAnalyze}
                disabled={isDemo}
                className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-ambar px-4 py-3 text-sm font-extrabold text-carbon transition hover:brightness-95 disabled:opacity-50"
              >
                {tx("Generar análisis", "Run analysis")}
                <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
