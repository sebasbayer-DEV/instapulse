// Modal de las corridas de IA (transcribir, análisis profundo o el paquete
// mensual). El backend responde en una sola llamada, así que los pasos
// avanzan por tiempo estimado y el último espera a la respuesta real;
// `minStep` permite a quien lo abre empujar el avance cuando una etapa real
// termina (ej. en el mensual, al acabar la transcripción).
import { useEffect, useRef, useState } from "react";
import { Mic, Sparkles, CalendarClock, Check, X, AlertTriangle, Loader2, Clock } from "lucide-react";
import { formatLastRun, monthName } from "../../lib/aiSchedule.js";
import { tx } from "../../lib/i18n.js";

// Función (no constante) para que los textos sigan el idioma actual.
const JOBS = () => ({
  transcribe: {
    icon: Mic,
    title: tx("Transcribiendo tus videos", "Transcribing your videos"),
    steps: [
      { label: tx("Trayendo tus Reels con enlaces frescos", "Fetching your Reels with fresh links"), secs: 5 },
      { label: tx("Enviando el audio a Deepgram", "Sending audio to Deepgram"), secs: 8 },
      { label: tx("Transcribiendo (los ya hechos salen de caché)", "Transcribing (already done ones come from cache)"), secs: 60 },
      { label: tx("Actualizando tu dashboard", "Updating your dashboard"), secs: 0 },
    ],
  },
  analysis: {
    icon: Sparkles,
    title: tx("Análisis profundo con IA", "Deep AI analysis"),
    steps: [
      { label: tx("Leyendo publicaciones, métricas y transcripciones", "Reading posts, metrics and transcripts"), secs: 10 },
      { label: tx("Cruzando lo que dices con tu engagement", "Matching what you say with your engagement"), secs: 30 },
      { label: tx("La IA razona sobre temas, hooks y patrones", "AI is reasoning about topics, hooks and patterns"), secs: 120 },
      { label: tx("Armando diagnóstico y plan de acción", "Building diagnosis and action plan"), secs: 90 },
      { label: tx("Actualizando tu dashboard", "Updating your dashboard"), secs: 0 },
    ],
  },
  monthly: {
    icon: CalendarClock,
    title: `${tx("Análisis mensual", "Monthly analysis")} · ${monthName()}`,
    steps: [
      { label: tx("Transcribiendo tus videos nuevos", "Transcribing your new videos"), secs: 60 },
      { label: tx("Leyendo publicaciones y métricas", "Reading posts and metrics"), secs: 10 },
      { label: tx("La IA razona sobre temas, hooks y patrones", "AI is reasoning about topics, hooks and patterns"), secs: 140 },
      { label: tx("Armando diagnóstico y plan de acción", "Building diagnosis and action plan"), secs: 90 },
      { label: tx("Actualizando tu dashboard", "Updating your dashboard"), secs: 0 },
    ],
  },
});

const TIPS = () => [
  tx("Los guardados y compartidos pesan más que los likes: dicen que tu contenido vale la pena.", "Saves and shares matter more than likes: they show your content is worth it."),
  tx("Los primeros 3 segundos del Reel deciden si alguien se queda. La IA revisa cómo arrancas.", "The first 3 seconds of a Reel decide whether people stay. AI checks how you open."),
  tx("Cada hallazgo del diagnóstico cita los posts que lo respaldan: puedes abrirlos y comprobarlo.", "Every finding in the diagnosis cites the posts behind it: open them and check for yourself."),
  tx("Transcribir primero hace el análisis mucho más preciso: la IA lee lo que dices, no solo el caption.", "Transcribing first makes the analysis much more accurate: AI reads what you say, not just the caption."),
];

const COUNTDOWN = 10;

// Segundos desde `startedAt`: así, si el modal se cierra y se reabre, el
// reloj y los pasos siguen donde iban en vez de volver a 0.
export function useElapsed(running, startedAt) {
  const since = () => (startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0);
  const [secs, setSecs] = useState(since);
  useEffect(() => {
    if (!running) return;
    setSecs(since());
    const id = setInterval(() => setSecs(since()), 500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, startedAt]);
  return secs;
}

export const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// Paso visible: el estimado por tiempo, empujado por `minStep` cuando una
// etapa real termina; el último espera a la respuesta.
export function currentStep(kind, secs, minStep = 0) {
  const jobs = JOBS();
  const steps = (jobs[kind] || jobs.analysis).steps;
  return Math.min(Math.max(stepFromTime(steps, secs), minStep), steps.length - 1);
}

export function jobInfo(kind) {
  const jobs = JOBS();
  return jobs[kind] || jobs.analysis;
}

function stepFromTime(steps, secs) {
  let acc = 0;
  for (let i = 0; i < steps.length - 1; i++) {
    acc += steps[i].secs;
    if (secs < acc) return i;
  }
  return steps.length - 1;
}

export default function AiRunModal({ job, lastRunAt, onStart, onSnooze, onClose, onViewResults, onViewPlan }) {
  const { kind, phase, minStep = 0, result, error, startedAt } = job;
  const cfg = jobInfo(kind);
  const Icon = cfg.icon;
  const running = phase === "running";
  const elapsed = useElapsed(running, startedAt);
  const last = formatLastRun(lastRunAt);

  // Cuenta regresiva del aviso mensual: al llegar a 0 arranca solo.
  const [left, setLeft] = useState(COUNTDOWN);
  useEffect(() => {
    if (phase !== "countdown") return;
    setLeft(COUNTDOWN);
    const id = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(id);
  }, [phase]);
  const autoStarted = useRef(false);
  useEffect(() => {
    if (phase === "countdown" && left <= 0 && !autoStarted.current) {
      autoStarted.current = true;
      onStart();
    }
  }, [phase, left, onStart]);

  const step = phase === "done" ? cfg.steps.length : currentStep(kind, elapsed, minStep);
  const pct = phase === "done" ? 100 : Math.min(95, Math.round(((step + 0.5) / cfg.steps.length) * 100));
  const tips = TIPS();
  const tip = tips[Math.floor(elapsed / 8) % tips.length];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm no-print">
      <div className="animate-fadein w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Cabecera oscura con el ícono animado */}
        <div className="relative bg-carbon px-6 pb-6 pt-7 text-white">
          {phase !== "running" && (
            <button
              onClick={phase === "countdown" ? onSnooze : onClose}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
              aria-label={tx("Cerrar", "Close")}
            >
              <X size={18} />
            </button>
          )}
          <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
            {running && <span className="absolute inset-0 animate-ping rounded-full bg-ambar/30" />}
            <span
              className={`relative flex h-16 w-16 items-center justify-center rounded-full ${
                phase === "done" ? "bg-sana" : phase === "error" ? "bg-quemada" : "bg-ambar"
              } text-carbon`}
            >
              {phase === "done" ? (
                <Check size={30} className="text-white" />
              ) : phase === "error" ? (
                <AlertTriangle size={28} className="text-white" />
              ) : phase === "countdown" ? (
                <span className="text-2xl font-extrabold">{Math.max(left, 0)}</span>
              ) : (
                <Icon size={28} />
              )}
            </span>
          </div>
          <h3 className="mt-4 text-center text-lg font-extrabold">
            {phase === "done" ? tx("¡Listo!", "Done!") : phase === "error" ? tx("Algo falló", "Something went wrong") : cfg.title}
          </h3>
          <p className="mt-1 text-center text-xs text-white/60">
            {phase === "countdown" && tx("Es un mes nuevo: toca actualizar tu diagnóstico.", "It’s a new month: time to refresh your diagnosis.")}
            {running && tx(`Tiempo transcurrido ${mmss(elapsed)} · ${kind === "transcribe" ? "suele tardar 1-3 min" : "suele tardar 3-5 min"}`, `Elapsed ${mmss(elapsed)} · ${kind === "transcribe" ? "usually takes 1-3 min" : "usually takes 3-5 min"}`)}
            {phase === "done" && tx(`${cfg.title} terminado`, `${cfg.title} complete`)}
            {phase === "error" && cfg.title}
          </p>
        </div>

        <div className="space-y-4 p-6">
          {phase === "countdown" && (
            <>
              <p className="text-sm leading-relaxed text-slate-700">
                {tx(
                  <>
                    El primer día de cada mes Creator Pulse transcribe tus videos nuevos y corre el{" "}
                    <strong>análisis profundo con IA</strong> para darte el diagnóstico y el plan de{" "}
                    {monthName().split(" ")[0].toLowerCase()}. Arranca solo en {Math.max(left, 0)} segundos.
                  </>,
                  <>
                    On the first day of each month, Creator Pulse transcribes your new videos and runs the{" "}
                    <strong>deep AI analysis</strong> to give you the diagnosis and plan for{" "}
                    {monthName().split(" ")[0]}. Starts automatically in {Math.max(left, 0)} seconds.
                  </>,
                )}
              </p>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-ambar transition-[width] duration-1000 ease-linear"
                  style={{ width: `${(Math.max(left, 0) / COUNTDOWN) * 100}%` }}
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={onSnooze}
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {tx("Más tarde", "Later")}
                </button>
                <button
                  onClick={onStart}
                  className="flex-1 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-dark"
                >
                  {tx("Correr ahora", "Run now")}
                </button>
              </div>
            </>
          )}

          {(running || phase === "done") && (
            <>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-ambar transition-[width] duration-700 ease-out"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <ol className="space-y-2.5">
                {cfg.steps.map((s, i) => {
                  const state = i < step ? "done" : i === step ? "active" : "todo";
                  return (
                    <li key={s.label} className="flex items-center gap-3 text-sm">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          state === "done"
                            ? "bg-sana text-white"
                            : state === "active"
                              ? "bg-ambar/20 text-ambar-dark"
                              : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {state === "done" ? <Check size={13} /> : state === "active" ? <Loader2 size={13} className="animate-spin" /> : i + 1}
                      </span>
                      <span className={state === "todo" ? "text-slate-400" : state === "active" ? "font-semibold text-slate-900" : "text-slate-600"}>
                        {s.label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </>
          )}

          {running && (
            <p key={tip} className="animate-fadein rounded-lg bg-marfil px-3 py-2.5 text-xs leading-relaxed text-slate-600">
              💡 {tip}
            </p>
          )}

          {phase === "done" && result?.length > 0 && (
            <ul className="space-y-1 rounded-lg bg-sana/10 px-3 py-2.5 text-xs font-semibold text-slate-700">
              {result.map((line) => (
                <li key={line}>✓ {line}</li>
              ))}
            </ul>
          )}

          {phase === "error" && (
            <p className="rounded-lg bg-quemada/10 px-3 py-2.5 text-sm text-slate-700">{error}</p>
          )}

          {(phase === "done" || phase === "error") && (
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("Cerrar", "Close")}
              </button>
              {phase === "done" && kind !== "transcribe" && (
                <>
                  <button
                    onClick={onViewResults}
                    className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {tx("Ver diagnóstico", "View diagnosis")}
                  </button>
                  <button
                    onClick={onViewPlan}
                    className="flex-1 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-dark"
                  >
                    {tx("Ver plan de acción", "View action plan")}
                  </button>
                </>
              )}
              {phase === "error" && (
                <button
                  onClick={onStart}
                  className="flex-1 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-dark"
                >
                  {tx("Reintentar", "Retry")}
                </button>
              )}
            </div>
          )}

          {running && (
            <button onClick={onClose} className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800">
              {tx("Seguir en segundo plano", "Continue in background")}
            </button>
          )}

          <p className="flex items-center justify-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            <Clock size={11} />
            {last ? tx(`Última vez: ${last.relative.toLowerCase()} · ${last.absolute}`, `Last run: ${last.relative.toLowerCase()} · ${last.absolute}`) : tx("Es la primera vez que se corre", "This is the first run")}
          </p>
        </div>
      </div>
    </div>
  );
}
