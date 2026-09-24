// Estado de carga del panel: el esqueleto del home de fondo, desenfocado, y
// encima una tarjeta con la marca, los pasos que se van completando y una
// barra de progreso. La carga real dura ~5-10 s (Instagram + metricas por
// post); la barra avanza rapido al principio y se frena cerca del final para
// no "llegar" antes de tiempo.
import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import monograma from "../../assets/monograma.png";
import { tx } from "../../lib/i18n.js";

const STEPS = () => [
  tx("Conectando con Instagram", "Connecting to Instagram"),
  tx("Descargando tus publicaciones", "Downloading your posts"),
  tx("Midiendo alcance y engagement", "Measuring reach and engagement"),
  tx("Calculando la salud de tu cuenta", "Calculating your account health"),
  tx("Armando tu panel", "Building your dashboard"),
];
const STEP_MS = 1600;

function Block({ className = "" }) {
  return <div className={`skeleton-shimmer rounded-2xl border border-slate-200 ${className}`} />;
}

export default function LoadingState() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - start), 120);
    return () => clearInterval(id);
  }, []);
  const steps = STEPS();
  const step = Math.min(steps.length - 1, Math.floor(elapsed / STEP_MS));
  // Curva que se acerca a 95% sin tocarlo: ~60% a los 4 s, ~85% a los 9 s.
  const pct = Math.round(95 * (1 - Math.exp(-elapsed / 4500)));

  return (
    <div className="relative min-h-[70vh]">
      {/* Fondo: la forma del panel, desenfocada */}
      <div aria-hidden className="pointer-events-none select-none space-y-5 opacity-70 blur-[3px]">
        <Block className="h-20" />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => <Block key={i} className="h-28" />)}
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
          <Block className="h-80 xl:col-span-3" />
          <div className="space-y-5 xl:col-span-2">
            <Block className="h-44" />
            <Block className="h-32" />
          </div>
        </div>
      </div>

      {/* Tarjeta de carga */}
      <div className="absolute inset-0 flex items-start justify-center pt-[12vh]">
        <div role="status" aria-live="polite" className="animate-fadein w-full max-w-sm rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-2xl backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="relative">
              <span className="absolute inset-0 animate-ping rounded-xl bg-ambar/25" />
              <img src={monograma} alt="" className="relative h-11 w-11 rounded-xl shadow" />
            </div>
            <div>
              <p className="text-base font-extrabold text-carbon">{tx("Preparando tu panel", "Preparing your dashboard")}</p>
              <p className="text-xs text-slate-500">{tx("Esto toma unos segundos", "This takes a few seconds")}</p>
            </div>
          </div>

          <ul className="mt-5 space-y-2.5">
            {steps.map((label, i) => {
              const done = i < step;
              const active = i === step;
              return (
                <li key={label} className={`flex items-center gap-2.5 text-sm transition ${done ? "text-slate-500" : active ? "font-semibold text-carbon" : "text-slate-300"}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${done ? "bg-sana text-white" : active ? "bg-ambar/20 text-ambar-dark" : "bg-slate-100"}`}>
                    {done ? <Check size={12} strokeWidth={3} /> : active ? <Loader2 size={12} className="animate-spin" /> : null}
                  </span>
                  {label}
                </li>
              );
            })}
          </ul>

          <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-ambar transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
