// Tarjeta de metrica reusable para la fila superior de "Resumen": valor animado + badge
// opcional + delta real (si se provee) + sparkline animado o icono centrado.
import { TrendingUp, TrendingDown } from "lucide-react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import { useCountUp } from "../../lib/useCountUp.js";
import InfoTooltip from "./InfoTooltip.jsx";

export default function MetricCard({
  label,
  info, // texto corto: que es y como se calcula (opcional, muestra un icono "i")
  value, // texto estatico (se usa si no se pasa countTo, ej. "REELS")
  countTo, // numero real a animar (opcional)
  countDecimals = 0,
  countSuffix = "",
  countFormat, // (n) => string, tiene prioridad sobre countSuffix
  badge, // { label, chip } ej. { label: "Excelente", chip: "bg-sky-500/15 text-sky-600" }
  sub,
  deltaPct, // numero real ya calculado; se omite el badge de delta si es undefined
  sparkline, // array de numeros (opcional)
  sparklineColor = "#1E40AF",
  icon: Icon, // se muestra centrado cuando no hay sparkline
  iconTone = "bg-accent/15 text-accent-light",
}) {
  const hasDelta = typeof deltaPct === "number" && !Number.isNaN(deltaPct);
  const positive = deltaPct >= 0;
  const gradientId = `spark-${String(label).replace(/[^a-z0-9]+/gi, "-")}`;

  const isAnimated = typeof countTo === "number" && !Number.isNaN(countTo);
  const animated = useCountUp(isAnimated ? countTo : 0, { duration: 1200, decimals: countDecimals });
  const displayValue = isAnimated ? (countFormat ? countFormat(animated) : `${animated}${countSuffix}`) : value;

  return (
    <div className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-sm p-4 transition hover:-translate-y-0.5 hover:border-accent/40 print-card">
      <div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">{label}</span>
          {info && <InfoTooltip text={info} />}
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-2xl font-extrabold text-slate-900">{displayValue}</span>
          {hasDelta && (
            <span className={`flex items-center gap-0.5 text-xs font-semibold ${positive ? "text-sana" : "text-quemada"}`}>
              {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              {positive ? "+" : ""}
              {deltaPct}%
            </span>
          )}
        </div>
        {badge && <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${badge.chip}`}>{badge.label}</span>}
        {sub && <div className="mt-1 text-[11px] text-slate-500">{sub}</div>}
      </div>

      <div className="mt-3 h-28 shrink-0">
        {sparkline?.length > 1 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkline.map((v, i) => ({ i, v }))} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={sparklineColor} stopOpacity={0.6} />
                  <stop offset="100%" stopColor={sparklineColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke={sparklineColor}
                strokeWidth={3}
                fill={`url(#${gradientId})`}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive
                animationDuration={1100}
                animationEasing="ease-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : Icon ? (
          <div className="flex h-full items-center justify-center">
            <span className={`flex h-14 w-14 items-center justify-center rounded-full transition group-hover:scale-110 ${iconTone}`}>
              <Icon size={26} />
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
