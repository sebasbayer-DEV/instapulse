// Mejores dias y horas para publicar: barras de ER por dia + heatmap por hora
// (timing.heatmap, ya calculado en content-intelligence.js). Reemplaza al viejo
// BestTimes.jsx (barras horizontales) por un bar chart vertical mas cercano a
// la referencia, y reutiliza HourlyHeatmap.jsx tal cual.
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from "recharts";
import HourlyHeatmap from "../Dashboard/HourlyHeatmap.jsx";
import { tx } from "../../lib/i18n.js";

function capitalize(s = "") {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const DAY_SHORT = () =>
  tx(
    { lunes: "Lun", martes: "Mar", miercoles: "Mié", jueves: "Jue", viernes: "Vie", sabado: "Sáb", domingo: "Dom" },
    { lunes: "Mon", martes: "Tue", miercoles: "Wed", jueves: "Thu", viernes: "Fri", sabado: "Sat", domingo: "Sun" }
  );

function DayBars({ byDay, bestDays }) {
  const bestSet = new Set((bestDays || []).map((d) => d.day));
  const data = byDay.map((d) => ({ ...d, label: DAY_SHORT()[d.day] || capitalize(d.day) }));

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
        <YAxis stroke="#64748b" fontSize={11} width={36} tickFormatter={(v) => `${v}%`} />
        <Tooltip
          contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, color: "#0f172a" }}
          labelStyle={{ color: "#94a3b8" }}
          formatter={(v, _n, p) => [`${v}% ER (${p.payload.count} post${p.payload.count === 1 ? "" : "s"})`, tx("Actividad", "Activity")]}
        />
        <Bar dataKey="avgER" radius={[4, 4, 0, 0]}>
          {data.map((d) => <Cell key={d.day} fill={bestSet.has(d.day) ? "#22c55e" : "#475569"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function BestTimesSection({ timing }) {
  if (!timing || (!timing.byDay?.length && !timing.heatmap?.length)) {
    return <p className="text-slate-600">{tx("No hay suficientes publicaciones para analizar horarios.", "Not enough posts to analyze posting times.")}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold text-slate-600">{tx("📅 Actividad por día", "📅 Activity by day")}</h3>
          {timing.byDay?.length ? (
            <DayBars byDay={timing.byDay} bestDays={timing.bestDays} />
          ) : (
            <p className="text-sm text-slate-500">{tx("Sin datos suficientes.", "Not enough data.")}</p>
          )}
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold text-slate-600">{tx("🕐 Actividad por hora", "🕐 Activity by hour")}</h3>
          <HourlyHeatmap timing={timing} />
        </div>
      </div>

      <p className="text-xs text-slate-500">
        {tx(
          "Barras y celdas = engagement rate promedio. En verde/blanco tus mejores momentos (más de una publicación cuando es posible).",
          "Bars and cells = average engagement rate. Green/white marks your best times (more than one post when possible)."
        )}{" "}
        {tx("Zona horaria:", "Time zone:")} {timing.timeZone}.
      </p>
    </div>
  );
}
