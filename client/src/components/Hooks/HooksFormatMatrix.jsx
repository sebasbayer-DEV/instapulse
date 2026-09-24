// Tabla cruzada: ER promedio de cada hook segun el formato en que se uso.
import { hookColor } from "../../lib/hookVisuals.js";
import { formatLabel } from "../../lib/categoryStats.js";
import { tx } from "../../lib/i18n.js";

function heatTone(value, max) {
  if (value == null) return "text-slate-600";
  const ratio = max > 0 ? value / max : 0;
  if (ratio >= 0.85) return "text-sana font-bold";
  if (ratio >= 0.5) return "text-emerald-600/80";
  if (ratio >= 0.25) return "text-slate-600";
  return "text-slate-500";
}

export default function HooksFormatMatrix({ matrix }) {
  const { formats, rows } = matrix;
  if (!formats.length || !rows.length) return null;

  const max = Math.max(...rows.flatMap((r) => Object.values(r.cells)), ...rows.map((r) => r.total || 0));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <h3 className="mb-1 text-sm font-bold text-slate-900">{tx("Conexión entre hooks y formatos", "Hooks by format")}</h3>
      <p className="mb-3 text-xs text-slate-500">{tx("Engagement Rate promedio de cada hook según el formato.", "Average engagement rate of each hook by format.")}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <th className="w-[40%] px-2 py-2">Hook</th>
              {formats.map((f) => (
                <th key={f} className="px-2 py-2 text-right">
                  {formatLabel(f)}
                </th>
              ))}
              <th className="px-2 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const tone = hookColor(r.id);
              return (
                <tr key={r.id} className="border-t border-slate-200">
                  <td className="w-[40%] px-2 py-2">
                    <span className="flex min-w-0 items-center gap-1.5 font-medium text-slate-700">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tone.solid }} />
                      <span className="truncate">{r.nombre}</span>
                    </span>
                  </td>
                  {formats.map((f) => (
                    <td key={f} className={`px-2 py-2 text-right ${heatTone(r.cells[f], max)}`}>
                      {r.cells[f] != null ? `${r.cells[f]}%` : "—"}
                    </td>
                  ))}
                  <td className={`px-2 py-2 text-right font-bold ${heatTone(r.total, max)}`}>{r.total}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] text-slate-500">{tx("Valores en Engagement Rate promedio.", "Values are average engagement rate.")}</p>
    </div>
  );
}
