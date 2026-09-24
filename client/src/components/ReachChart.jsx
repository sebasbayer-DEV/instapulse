// Grafica de evolucion del alcance en el tiempo (recharts).
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { tx, locale } from "../lib/i18n.js";

export default function ReachChart({ posts }) {
  // Ordena cronologicamente (viejo -> nuevo) y arma la serie.
  const data = [...posts]
    .filter((p) => p.insights && typeof p.insights.reach === "number")
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .map((p) => ({
      fecha: new Date(p.timestamp).toLocaleDateString(locale(), { day: "2-digit", month: "2-digit" }),
      alcance: p.insights.reach,
    }));

  if (data.length < 2) {
    return <p className="text-slate-600">{tx("No hay suficientes posts para graficar la tendencia.", "Not enough posts to chart the trend.")}</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="fecha" stroke="#64748b" fontSize={11} />
        <YAxis stroke="#64748b" fontSize={11} width={45} />
        <Tooltip
          contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, color: "#0f172a" }}
          labelStyle={{ color: "#94a3b8" }}
          formatter={(v) => [v.toLocaleString(locale()), tx("Alcance", "Reach")]}
        />
        <Line type="monotone" dataKey="alcance" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
