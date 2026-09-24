// Tabla "Rendimiento por categoria": ordenable, con barra de ER y tendencia
// (mitad reciente vs. mas antigua de posts). Clic en una fila selecciona la
// categoria que se muestra en el panel de detalle.
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { categoryIcon, categoryColor } from "../../lib/categoryVisuals.js";
import { fmtNumber } from "../../lib/categoryStats.js";
import { tx } from "../../lib/i18n.js";

const SORTS = {
  avgER: { label: () => "Engagement Rate", key: (c) => c.avgER },
  avgReach: { label: () => tx("Alcance promedio", "Avg. reach"), key: (c) => c.stats.avgReach },
  totalInteractions: { label: () => tx("Interacciones totales", "Total interactions"), key: (c) => c.stats.totalInteractions },
  count: { label: () => "Posts", key: (c) => c.count },
};

function exportCsv(rows) {
  const header = [tx("Categoria", "Category"), "Posts", tx("Alcance promedio", "Avg. reach"), "Engagement Rate", tx("Interacciones totales", "Total interactions"), tx("Tendencia", "Trend")];
  const lines = rows.map((c) =>
    [c.nombre, c.count, Math.round(c.stats.avgReach), `${c.avgER}%`, c.stats.totalInteractions, c.stats.trendPct != null ? `${c.stats.trendPct}%` : ""]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(","),
  );
  const csv = [header.join(","), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = tx("categorias.csv", "categories.csv");
  a.click();
  URL.revokeObjectURL(url);
}

function TrendBadge({ pct }) {
  if (pct == null) return <span className="text-xs text-slate-500">—</span>;
  const positive = pct >= 0;
  return (
    <span className={`text-xs font-bold ${positive ? "text-sana" : "text-quemada"}`}>
      {positive ? "▲" : "▼"} {positive ? "+" : ""}
      {pct}%
    </span>
  );
}

export default function CategoryTable({ categorias, selectedId, onSelect }) {
  const [sortKey, setSortKey] = useState("avgER");

  const rows = useMemo(() => {
    const sortFn = SORTS[sortKey].key;
    return [...categorias].sort((a, b) => sortFn(b) - sortFn(a));
  }, [categorias, sortKey]);

  const maxER = Math.max(1, ...categorias.map((c) => c.avgER));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm print-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4">
        <h2 className="text-base font-bold text-slate-900">{tx("Rendimiento por categoría", "Performance by category")}</h2>
        <div className="no-print flex items-center gap-2">
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white shadow-sm px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            {Object.entries(SORTS).map(([key, s]) => (
              <option key={key} value={key}>
                {s.label()}
              </option>
            ))}
          </select>
          <button
            onClick={() => exportCsv(rows)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white shadow-sm px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Download size={13} /> {tx("Exportar", "Export")}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-2">{tx("Categoría", "Category")}</th>
              <th className="px-3 py-2 text-right">Posts</th>
              <th className="px-3 py-2 text-right">{tx("Alcance prom.", "Avg. reach")}</th>
              <th className="px-3 py-2">Engagement Rate</th>
              <th className="px-3 py-2 text-right">{tx("Interacciones", "Interactions")}</th>
              <th className="px-3 py-2 text-right">{tx("Tendencia", "Trend")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const Icon = categoryIcon(c.nombre);
              const tone = categoryColor(c.id);
              const active = c.id === selectedId;
              return (
                <tr
                  key={c.id}
                  onClick={() => onSelect(c.id)}
                  className={`cursor-pointer border-t border-slate-200 transition ${
                    active ? "bg-accent/10" : "hover:bg-slate-50"
                  }`}
                >
                  <td className="max-w-[260px] px-4 py-3">
                    <div className="flex items-start gap-2.5">
                      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone.bg} ${tone.text}`}>
                        <Icon size={15} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-800">{c.nombre}</div>
                        {c.descripcion && <div className="truncate text-xs text-slate-500">{c.descripcion}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right text-slate-600">{c.count}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{fmtNumber(c.stats.avgReach)}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className="w-12 shrink-0 font-bold text-slate-900">{c.avgER}%</span>
                      <div className="h-1.5 w-full max-w-[110px] overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${Math.min(100, (c.avgER / maxER) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right text-slate-600">{fmtNumber(c.stats.totalInteractions)}</td>
                  <td className="px-3 py-3 text-right">
                    <TrendBadge pct={c.stats.trendPct} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
        {tx(`Mostrando ${rows.length} de ${rows.length} categorías`, `Showing ${rows.length} of ${rows.length} categories`)}
      </div>
    </div>
  );
}
