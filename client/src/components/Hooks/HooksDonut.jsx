// Donut de distribucion de posts por tipo de hook.
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { hookColor } from "../../lib/hookVisuals.js";
import { tx } from "../../lib/i18n.js";

export default function HooksDonut({ hooks }) {
  const total = hooks.reduce((s, h) => s + h.count, 0) || 1;
  const data = hooks.map((h) => ({ id: h.id, nombre: h.nombre, value: h.count, pct: (h.count / total) * 100 }));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <h3 className="mb-3 text-sm font-bold text-slate-900">{tx("Tipos de hook más usados", "Most used hook types")}</h3>
      <div className="flex items-center gap-4">
        <div className="relative h-40 w-40 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="nombre" innerRadius={48} outerRadius={72} paddingAngle={2} isAnimationActive={false}>
                {data.map((d) => (
                  <Cell key={d.id} fill={hookColor(d.id).solid} stroke="none" />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-extrabold text-slate-900">{total}</span>
            <span className="text-[10px] text-slate-500">Total</span>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          {data.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: hookColor(d.id).solid }} />
                <span className="truncate">{d.nombre}</span>
              </span>
              <span className="shrink-0 font-semibold text-slate-700">{d.pct.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
