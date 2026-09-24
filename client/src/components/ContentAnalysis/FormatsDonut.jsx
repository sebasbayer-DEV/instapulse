// Rendimiento por formato: donut de ER + leyenda con barras + callout del mejor formato.
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Trophy } from "lucide-react";
import { formatColor } from "../../lib/formatVisuals.js";
import { tx } from "../../lib/i18n.js";

export default function FormatsDonut({ formatos }) {
  if (!formatos?.length) return <p className="text-slate-600">{tx("Sin datos de formatos.", "No format data.")}</p>;

  const best = formatos[0]; // ya viene ordenado desc por avgER
  const maxER = Math.max(...formatos.map((f) => f.avgER), 0.01);
  const worst = formatos[formatos.length - 1];
  const upliftVsWorst = worst.avgER > 0 ? Math.round((best.avgER / worst.avgER - 1) * 100) : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <h3 className="text-sm font-bold text-slate-900">{tx("Rendimiento por formato", "Performance by format")}</h3>
      <p className="mb-3 text-xs text-slate-500">{tx("Comparativa de tus formatos de contenido.", "How your content formats compare.")}</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
        <div className="relative mx-auto h-36 w-36 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={formatos} dataKey="avgER" nameKey="formato" innerRadius={42} outerRadius={64} paddingAngle={2} isAnimationActive={false}>
                {formatos.map((f) => (
                  <Cell key={f.formato} fill={formatColor(f.formato).solid} stroke="none" />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-extrabold text-slate-900">{best.avgER}%</span>
            <span className="text-[10px] text-slate-500">{tx("ER promedio", "avg. ER")}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          {formatos.map((f) => (
            <div key={f.formato} className="flex items-center gap-2 text-xs">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: formatColor(f.formato).solid }} />
              <span className="w-24 shrink-0 text-slate-600">{f.formato}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full" style={{ width: `${(f.avgER / maxER) * 100}%`, background: formatColor(f.formato).solid }} />
              </div>
              <span className="w-12 shrink-0 text-right font-semibold text-slate-700">{f.avgER}%</span>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 sm:w-40">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-accent-light">
            <Trophy size={13} /> {tx("Mejor formato", "Top format")}
          </div>
          <div className="mt-1 text-lg font-extrabold text-slate-900">{best.formato}</div>
          <div className="text-xs text-slate-600">{best.avgER}% {tx("ER promedio", "avg. ER")}</div>
          {formatos.length > 1 && <div className="mt-1 text-[11px] text-sana">{tx(`+${upliftVsWorst}% sobre tu formato más débil`, `+${upliftVsWorst}% over your weakest format`)}</div>}
        </div>
      </div>
    </div>
  );
}
