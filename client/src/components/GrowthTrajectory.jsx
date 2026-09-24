// Fase 7: trayectoria de crecimiento de seguidores + proyeccion.
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";
import { tx, locale } from "../lib/i18n.js";

export default function GrowthTrajectory({ growth }) {
  if (!growth || !growth.ok) {
    return <p className="text-slate-600">{tx("Aún no hay datos de crecimiento (se necesitan varios días de historial).", "No growth data yet (a few days of history are needed).")}</p>;
  }

  const { daily = [], currentFollowers, totals, avgWeeklyNet, projection, trend } = growth;

  // Reconstruye el total acumulado de seguidores a lo largo de los dias
  // netos, terminando en el total actual.
  const netSum = daily.reduce((s, d) => s + d.net, 0);
  let running = currentFollowers - netSum;
  const data = daily.map((d) => {
    running += d.net;
    return {
      fecha: new Date(d.date + "T00:00:00").toLocaleDateString(locale(), { day: "2-digit", month: "2-digit" }),
      seguidores: running,
      neto: d.net,
    };
  });

  const pos = (totals?.last30 ?? 0) >= 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Mini label={tx("Seguidores hoy", "Followers today")} value={currentFollowers?.toLocaleString(locale())} />
        <Mini label={tx("Últimos 30 días", "Last 30 days")} value={`${pos ? "+" : ""}${totals?.last30?.toLocaleString(locale())}`} tone={pos ? "text-sana" : "text-quemada"} />
        <Mini label={tx("Ritmo semanal", "Weekly pace")} value={`${avgWeeklyNet >= 0 ? "+" : ""}${avgWeeklyNet}`} sub={tx("seguidores/semana", "followers/week")} />
        <Mini label={tx("Ritmo mensual", "Monthly pace")} value={`${projection?.monthlyRate >= 0 ? "+" : ""}${projection?.monthlyRate ?? "–"}`} sub={tx("proyectado", "projected")} />
      </div>

      {data.length >= 2 ? (
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="growthFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22c55e" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="fecha" stroke="#64748b" fontSize={11} minTickGap={20} />
            <YAxis stroke="#64748b" fontSize={11} width={55} domain={["dataMin - 50", "dataMax + 50"]} tickFormatter={(v) => v.toLocaleString(locale())} />
            <Tooltip
              contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, color: "#0f172a" }}
              labelStyle={{ color: "#94a3b8" }}
              formatter={(v, name) => (name === "seguidores" ? [v.toLocaleString(locale()), tx("Seguidores", "Followers")] : [v, tx("Neto del día", "Daily net")])}
            />
            <Area type="monotone" dataKey="seguidores" stroke="#22c55e" strokeWidth={2.5} fill="url(#growthFill)" />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <p className="text-slate-600">{tx("Historial insuficiente para graficar. Vuelve en unos días.", "Not enough history to chart yet. Check back in a few days.")}</p>
      )}

      {projection?.texto && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2 text-sm text-sky-200">
          🎯 {projection.texto}
        </div>
      )}

      {trend?.alert && (
        <div className={`rounded-lg border px-4 py-2 text-sm ${trend.decelerating ? "border-quemada/40 bg-quemada/10 text-quemada" : "border-sana/40 bg-sana/10 text-sana"}`}>
          {trend.decelerating ? "⚠️ " : "🚀 "}
          {trend.alert}
        </div>
      )}
    </div>
  );
}

function Mini({ label, value, sub, tone = "text-slate-900" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-slate-600">{label}</div>
      <div className={`text-lg font-bold ${tone}`}>{value ?? "–"}</div>
      {sub && <div className="text-[11px] text-slate-500">{sub}</div>}
    </div>
  );
}
