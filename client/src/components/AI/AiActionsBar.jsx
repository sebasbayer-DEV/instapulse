// Barra del home con las dos acciones de IA, en dos pasos: transcribir los
// videos y generar el análisis. Cada una dice en qué va (Reels transcritos,
// último análisis) y cuándo toca el análisis automático.
import { Mic, Sparkles, Loader2, ArrowRight, BrainCircuit } from "lucide-react";
import { nextMonthlyRun } from "../../lib/aiSchedule.js";
import { timeAgo } from "../../lib/timeAgo.js";

function StepNumber({ n, active }) {
  return (
    <span className={`flex h-8 w-8 items-center justify-center rounded-full border text-sm font-extrabold ${active ? "border-ambar bg-ambar/15 text-ambar-dark" : "border-slate-200 bg-white text-slate-700"}`}>
      {n}
    </span>
  );
}

export default function AiActionsBar({ aiStatus, isDemo, running, onTranscribe, onAnalyze }) {
  const s = aiStatus || {};
  const total = s.totalReels || 0;
  const done = s.transcribedReels || 0;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const busyT = running === "transcribe" || running === "monthly";
  const busyA = running === "analysis" || running === "monthly";
  const lastAnalysis = s.lastAnalysisAt ? timeAgo(s.lastAnalysisAt).toLowerCase() : "nunca";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm no-print">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <BrainCircuit size={22} />
        </span>
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Inteligencia de tu cuenta</h2>
          <p className="text-sm text-slate-500">Primero transcribe tus videos; después la IA analiza lo que dices, no solo el caption.</p>
        </div>
      </div>

      <div className="flex flex-col items-stretch gap-3 lg:flex-row lg:items-center">
        {/* Paso 1: transcribir */}
        <div className="flex flex-1 items-center gap-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
            <Mic size={30} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold text-slate-900">Transcribir videos</p>
            <p className="text-sm text-slate-600">Pasa el audio de tus Reels a texto</p>
            <div className="mt-2 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-600">{total ? `${done} de ${total} Reels transcritos` : "Aún sin Reels transcritos"}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-blue-100">
                  <div className="h-full rounded-full bg-blue-600 transition-[width] duration-700" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <span className="text-xs font-bold text-slate-700">{pct}%</span>
            </div>
          </div>
          <button
            onClick={onTranscribe}
            disabled={isDemo || !!running}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-white transition hover:bg-accent-dark disabled:opacity-50"
          >
            {busyT ? <Loader2 size={16} className="animate-spin" /> : null}
            {busyT ? "Transcribiendo…" : "Transcribir videos"}
            {!busyT && <ArrowRight size={16} />}
          </button>
        </div>

        {/* Conector */}
        <div className="flex items-center justify-center gap-2 px-1">
          <StepNumber n={1} />
          <ArrowRight size={16} className="text-slate-400" />
          <StepNumber n={2} active />
        </div>

        {/* Paso 2: analizar */}
        <div className="flex flex-1 items-center gap-4 rounded-xl border border-ambar/60 bg-ambar/10 p-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-ambar/25 text-ambar-dark">
            <Sparkles size={30} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold text-slate-900">Generar análisis con IA</p>
            <p className="text-sm text-slate-600">Descubre temas, hooks y qué hacer este mes</p>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Último análisis: {lastAnalysis} · Próximo automático: {nextMonthlyRun()}
            </p>
          </div>
          <button
            onClick={onAnalyze}
            disabled={isDemo || !!running}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-ambar px-4 py-3 text-sm font-extrabold text-carbon transition hover:brightness-95 disabled:opacity-50"
          >
            {busyA ? <Loader2 size={16} className="animate-spin" /> : null}
            {busyA ? "Analizando…" : "Generar análisis"}
            {!busyA && <ArrowRight size={16} />}
          </button>
        </div>
      </div>
    </section>
  );
}
