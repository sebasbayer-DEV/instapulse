// Mini-grafico de tendencia por fila de la tabla de hooks.
// OJO: el contenedor tiene alto FIJO (no flex-1/min-h) para evitar el bug de
// ResponsiveContainer height="100%" dentro de un flex que crece sin limite.
import { AreaChart, Area, ResponsiveContainer } from "recharts";

export default function HookTrendSpark({ posts, positive }) {
  const data = [...posts]
    .filter((p) => p.timestamp && p.insights && typeof p.insights.reach === "number")
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .map((p, i) => ({ i, v: p.engagementRate ?? 0 }));

  if (data.length < 2) return <span className="text-xs text-slate-600">—</span>;

  const color = positive ? "#22c55e" : "#ef4444";
  const gradientId = `hook-spark-${positive ? "pos" : "neg"}-${data.length}-${data[0].v}`;

  return (
    <div className="h-8 w-24 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.5} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.75} fill={`url(#${gradientId})`} dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
