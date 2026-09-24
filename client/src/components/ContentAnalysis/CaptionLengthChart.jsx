// Rendimiento por longitud de caption (sustituye la duracion de Reels del
// mockup: no tenemos duracion de video en los datos de la Graph API, pero
// longitud de caption es una senal real y comparable que si tenemos).
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from "recharts";
import { Type } from "lucide-react";
import { tx } from "../../lib/i18n.js";

const LABELS = () =>
  tx(
    { corto: "Cortos (<100c)", medio: "Medios (100-300c)", largo: "Largos (300c+)" },
    { corto: "Short (<100c)", medio: "Medium (100-300c)", largo: "Long (300c+)" }
  );

export default function CaptionLengthChart({ length }) {
  if (!length) return null;

  const data = Object.entries(length)
    .map(([key, v]) => ({ key, label: LABELS()[key], ...v }))
    .filter((d) => d.count > 0);

  if (data.length < 2) return null;

  const best = [...data].sort((a, b) => (b.count >= 2 ? 1 : 0) - (a.count >= 2 ? 1 : 0) || b.avgER - a.avgER)[0];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <h3 className="text-sm font-bold text-slate-900">{tx("Rendimiento por longitud de caption", "Performance by caption length")}</h3>
      <p className="mb-3 text-xs text-slate-500">{tx("Engagement Rate promedio según qué tan largo escribes.", "Average engagement rate by how long you write.")}</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <XAxis dataKey="label" stroke="#64748b" fontSize={10} interval={0} />
              <YAxis stroke="#64748b" fontSize={11} width={36} tickFormatter={(v) => `${v}%`} />
              <Bar dataKey="avgER" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {data.map((d) => (
                  <Cell key={d.key} fill={d.key === best.key ? "#1E40AF" : "#94a3b8"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 sm:w-44">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-accent-light">
            <Type size={13} /> {tx("Longitud ideal", "Ideal length")}
          </div>
          <div className="mt-1 text-base font-extrabold text-slate-900">{best.label}</div>
          <div className="text-xs text-slate-600">{best.avgER}% {tx("ER promedio", "avg. ER")}</div>
          <div className="mt-1 text-[11px] text-slate-500">{tx(`${best.count} posts analizados`, `${best.count} posts analyzed`)}</div>
        </div>
      </div>
    </div>
  );
}
