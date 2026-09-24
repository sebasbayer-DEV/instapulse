// Analisis profundo: cada indicador con su valor animado, rango sano (mini-gauge animado)
// y tendencia de los ultimos 30 dias.
import { useEffect, useState } from "react";
import { useCountUp } from "../lib/useCountUp.js";
import { tx } from "../lib/i18n.js";

const STATUS = {
  bajo: { label: () => tx("Bajo", "Low"), text: "text-quemada", chip: "bg-quemada/15 text-quemada", bar: "bg-quemada" },
  sano: { label: () => tx("Sano", "Healthy"), text: "text-sana", chip: "bg-sana/15 text-sana", bar: "bg-sana" },
  excelente: { label: () => tx("Excelente", "Excellent"), text: "text-sky-600", chip: "bg-sky-500/15 text-sky-600", bar: "bg-sky-400" },
};

const TREND = {
  mejorando: { icon: "▲", text: "text-sana", label: () => tx("mejorando", "improving") },
  empeorando: { icon: "▼", text: "text-quemada", label: () => tx("empeorando", "declining") },
  estable: { icon: "▬", text: "text-slate-600", label: () => tx("estable", "stable") },
};

function MiniGauge({ value, range, status, unit = "", delayMs = 0 }) {
  const [lo, hi] = range;
  // Escala: un poco mas alla del maximo entre el valor y el limite superior.
  const scaleMax = Math.max(value, hi) * 1.3 || 1;
  const pct = (x) => Math.min(100, (x / scaleMax) * 100);
  const s = STATUS[status] || STATUS.sano;

  // Arranca en 0 y crece/desliza hacia su posicion real (un tick despues del mount).
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setGrown(true), 50 + delayMs);
    return () => clearTimeout(id);
  }, [delayMs]);

  const loPct = pct(lo);
  const hiPct = pct(hi);
  const valuePct = grown ? pct(value) : 0;
  // Evita que las etiquetas lo/hi se pisen si el rango sano es muy angosto.
  const labelsClose = hiPct - loPct < 16;

  return (
    <div className="mt-4 w-full">
      <div className="relative h-1.5 w-full rounded-full bg-slate-100">
        {/* Zona sana */}
        <div
          className="absolute top-0 h-full rounded-full bg-sana/35 transition-[width,left] duration-700 ease-out"
          style={{ left: `${loPct}%`, width: grown ? `${Math.max(0, hiPct - loPct)}%` : "0%", transitionDelay: `${delayMs}ms` }}
        />
        {/* Marcador del valor actual (thumb con anillo blanco, siempre encima del track) */}
        <div
          className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white shadow transition-[left] duration-700 ease-out ${s.bar}`}
          style={{ left: `${valuePct}%`, transitionDelay: `${delayMs}ms` }}
          title={tx(`Valor: ${value}${unit}`, `Value: ${value}${unit}`)}
        />
      </div>
      {/* Extremos del rango sano, alineados debajo de la zona verde */}
      <div className="relative mt-1 h-4 text-[10px] font-medium text-slate-500">
        <span className="absolute -translate-x-1/2" style={{ left: `${loPct}%` }}>
          {lo}
          {unit}
        </span>
        {!labelsClose && (
          <span className="absolute -translate-x-1/2" style={{ left: `${hiPct}%` }}>
            {hi}
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

function AnimatedValue({ value, unit, className, delayMs = 0 }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), delayMs);
    return () => clearTimeout(id);
  }, [delayMs]);
  const animated = useCountUp(ready ? value : 0, { duration: 800, decimals: 2 });
  return (
    <span className={className}>
      {animated}
      {unit}
    </span>
  );
}

export default function DeepAnalysis({ indicators }) {
  if (!indicators?.length) return <p className="text-slate-600">{tx("Sin datos para el análisis profundo.", "No data for the deep analysis.")}</p>;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {indicators.map((d, i) => {
        const s = STATUS[d.status] || STATUS.sano;
        const t = TREND[d.trend] || TREND.estable;
        const delayMs = i * 120;
        return (
          <div
            key={d.key}
            className="animate-fadein rounded-xl border border-slate-200 bg-white shadow-sm p-4 print-card"
            style={{ animationDelay: `${delayMs}ms`, animationFillMode: "backwards" }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm text-slate-600">{d.label}</div>
                <AnimatedValue value={d.value} unit={d.unit} className={`text-2xl font-bold ${s.text}`} delayMs={delayMs} />
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${s.chip}`}>{s.label()}</span>
                <span className={`flex items-center gap-0.5 whitespace-nowrap text-[11px] font-semibold ${t.text}`}>
                  {t.icon} {d.trendPct !== 0 ? `${d.trendPct > 0 ? "+" : ""}${d.trendPct}%` : t.label()}
                </span>
              </div>
            </div>

            <MiniGauge value={d.value} range={d.healthyRange} status={d.status} unit={d.unit} delayMs={delayMs} />

            <p className="mt-3 text-xs leading-snug text-slate-500">
              <span className="text-slate-600">{tx("Qué influye:", "What drives it:")}</span> {d.influence}
            </p>
          </div>
        );
      })}
    </div>
  );
}
