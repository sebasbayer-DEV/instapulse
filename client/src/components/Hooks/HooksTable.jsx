// Tabla "Rendimiento de hooks": ranking, filtro por formato, orden y export CSV.
import { Fragment, useMemo, useState } from "react";
import { Download, ChevronDown, ChevronRight } from "lucide-react";
import { hookIcon, hookColor } from "../../lib/hookVisuals.js";
import { fmtNumber, formatLabel } from "../../lib/categoryStats.js";
import { hookExamples } from "../../lib/hookExamples.js";
import HookTrendSpark from "./HookTrendSpark.jsx";
import { tx, locale } from "../../lib/i18n.js";

const SORTS = {
  avgER: { label: () => "Engagement Rate", key: (h) => h.avgER },
  avgReach: { label: () => tx("Alcance promedio", "Avg. reach"), key: (h) => h.stats.avgReach },
  avgInteractions: { label: () => tx("Interacciones promedio", "Avg. interactions"), key: (h) => h.stats.avgInteractions },
  count: { label: () => tx("Uso", "Uses"), key: (h) => h.count },
};

const RANK_TONE = ["bg-accent text-white", "bg-sky-500 text-white", "bg-emerald-500 text-white", "bg-slate-200 text-slate-700", "bg-slate-200 text-slate-700"];

function exportCsv(rows) {
  const header = ["Hook", tx("Uso", "Uses"), "Engagement Rate", tx("Alcance promedio", "Avg. reach"), tx("Interacciones promedio", "Avg. interactions"), tx("Tendencia", "Trend")];
  const lines = rows.map((h) =>
    [h.nombre, h.count, `${h.avgER}%`, Math.round(h.stats.avgReach), Math.round(h.stats.avgInteractions), h.stats.trendPct != null ? `${h.stats.trendPct}%` : ""]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(","),
  );
  const csv = [header.join(","), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "hooks.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function tipoLabel(post) {
  if (post.mediaProductType === "REELS") return "Reel";
  if (post.mediaProductType === "STORY") return tx("Historia", "Story");
  return "Post";
}

function ExamplesRow({ hook, colSpan }) {
  const examples = hookExamples(hook.stats.bestPosts, 3);

  return (
    <tr className="border-t border-slate-200 bg-slate-50">
      <td colSpan={colSpan} className="px-4 py-3">
        {hook.descripcion && <p className="mb-2 text-xs text-slate-500">{hook.descripcion}</p>}
        {examples.length ? (
          <div className="space-y-2">
            {examples.map(({ text, post }) => {
              const date = post.timestamp ? new Date(post.timestamp).toLocaleDateString(locale(), { day: "2-digit", month: "short", year: "2-digit" }) : "";
              const href = post.permalink && post.permalink !== "https://instagram.com" ? post.permalink : null;
              return (
                <div key={post.id} className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2">
                  <p className="text-sm italic text-slate-800">&ldquo;{text}&rdquo;</p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                    <span>
                      {tipoLabel(post)} · {date} · ER {post.engagementRate != null ? `${post.engagementRate}%` : "-"}
                    </span>
                    {href && (
                      <a href={href} target="_blank" rel="noreferrer" className="text-sky-600 underline">
                        {tx("Ver ↗", "View ↗")}
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500">{tx("No se encontraron ejemplos de texto para este hook.", "No text examples found for this hook.")}</p>
        )}
      </td>
    </tr>
  );
}

export default function HooksTable({ hooks, baselineER, formats, highlightId }) {
  const [sortKey, setSortKey] = useState("avgER");
  const [formatFilter, setFormatFilter] = useState("all");
  const [expanded, setExpanded] = useState(() => new Set());

  const toggleExpanded = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const rows = useMemo(() => {
    const sortFn = SORTS[sortKey].key;
    return [...hooks].sort((a, b) => sortFn(b) - sortFn(a));
  }, [hooks, sortKey]);

  const visibleRows = useMemo(() => {
    if (formatFilter === "all") return rows;
    return rows.filter((h) => h.stats.posts.some((p) => (p.mediaProductType || "OTRO") === formatFilter));
  }, [rows, formatFilter]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm print-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4">
        <h2 className="text-base font-bold text-slate-900">{tx("Rendimiento de hooks", "Hook performance")}</h2>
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
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white shadow-sm px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="all">{tx("Todos los formatos", "All formats")}</option>
            {formats.map((f) => (
              <option key={f} value={f}>
                {formatLabel(f)}
              </option>
            ))}
          </select>
          <button
            onClick={() => exportCsv(visibleRows)}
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
              <th className="w-6 px-2 py-2" />
              <th className="px-2 py-2">Hook</th>
              <th className="px-3 py-2 text-right">{tx("Uso", "Uses")}</th>
              <th className="px-3 py-2 text-right">Engagement Rate</th>
              <th className="px-3 py-2 text-right">{tx("Alcance prom.", "Avg. reach")}</th>
              <th className="px-3 py-2 text-right">{tx("Interacc. prom.", "Avg. interact.")}</th>
              <th className="px-3 py-2">{tx("Tendencia", "Trend")}</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((h, idx) => {
              const Icon = hookIcon(h.nombre);
              const tone = hookColor(h.id);
              const aboveBaseline = h.avgER >= baselineER;
              const isOpen = expanded.has(h.id);
              const example = hookExamples(h.stats.bestPosts, 1)[0];
              return (
                <Fragment key={h.id}>
                  <tr
                    id={`hook-row-${h.id}`}
                    onClick={() => toggleExpanded(h.id)}
                    className={`cursor-pointer border-t border-slate-200 transition hover:bg-slate-50 ${
                      highlightId === h.id ? "bg-accent/15" : ""
                    }`}
                  >
                    <td className="px-2 py-3 text-slate-500">
                      {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </td>
                    <td className="max-w-[320px] px-2 py-3">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${RANK_TONE[idx] || "bg-slate-200 text-slate-700"}`}
                        >
                          {idx + 1}
                        </span>
                        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone.bg} ${tone.text}`}>
                          <Icon size={15} />
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800">{h.nombre}</div>
                          {example ? (
                            <div className="line-clamp-2 text-xs italic text-slate-500">&ldquo;{example.text}&rdquo;</div>
                          ) : (
                            h.descripcion && <div className="truncate text-xs text-slate-500">{h.descripcion}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">{h.count}</td>
                    <td className={`px-3 py-3 text-right font-bold ${aboveBaseline ? "text-sana" : "text-quemada"}`}>{h.avgER}%</td>
                    <td className="px-3 py-3 text-right text-slate-600">{fmtNumber(h.stats.avgReach)}</td>
                    <td className="px-3 py-3 text-right text-slate-600">{fmtNumber(h.stats.avgInteractions)}</td>
                    <td className="px-3 py-3">
                      <HookTrendSpark posts={h.stats.posts} positive={(h.stats.trendPct ?? 0) >= 0} />
                    </td>
                  </tr>
                  {isOpen && <ExamplesRow hook={h} colSpan={7} />}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
        {tx(`Mostrando ${visibleRows.length} de ${hooks.length} hooks`, `Showing ${visibleRows.length} of ${hooks.length} hooks`)}
      </div>
    </div>
  );
}
