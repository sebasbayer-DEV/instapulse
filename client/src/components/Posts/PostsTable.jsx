// Tabla ordenable de publicaciones: miniatura+titulo, tipo, categoria, fecha,
// alcance, engagement (color real del post = concepto "Termometro"), likes,
// comentarios, guardados, compartidos. Paginacion 100% cliente.
import { useEffect, useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import { fmtNumber } from "../../lib/categoryStats.js";
import { COLOR_STYLES } from "./PostGrid.jsx";
import { tx, locale } from "../../lib/i18n.js";

const TIPO_LABEL = () => ({ REELS: "Reel", FEED: "Post", STORY: tx("Historia", "Story") });
const ENGAGEMENT_COLOR = { verde: "#22c55e", amarillo: "#f59e0b", rojo: "#ef4444", gris: "#64748b" };
const ENGAGEMENT_TEXT = { verde: "text-sana", amarillo: "text-alerta", rojo: "text-quemada", gris: "text-slate-600" };
const PAGE_SIZES = [10, 25, 50];

function interactionsOf(p) {
  return p.insights?.likes ?? p.likeCount ?? 0;
}
function commentsOf(p) {
  return p.insights?.comments ?? p.commentsCount ?? 0;
}

export default function PostsTable({ rows, categoriaByPostId, onSelect }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => setPage(1), [rows, pageSize]);

  const maxReach = Math.max(1, ...rows.map((p) => p.insights?.reach || 0));
  const maxER = Math.max(1, ...rows.map((p) => p.engagementRate || 0));

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pageRows = useMemo(() => rows.slice((page - 1) * pageSize, page * pageSize), [rows, page, pageSize]);

  const pageNumbers = useMemo(() => {
    const nums = new Set([1, totalPages, page, page - 1, page + 1]);
    return [...nums].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b);
  }, [page, totalPages]);

  if (!rows.length) {
    return <p className="text-slate-600">{tx("No hay publicaciones que coincidan con estos filtros.", "No posts match these filters.")}</p>;
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print-card">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-2">{tx("Publicación", "Post")}</th>
              <th className="px-3 py-2">{tx("Tipo", "Type")}</th>
              <th className="px-3 py-2">{tx("Categoría", "Category")}</th>
              <th className="px-3 py-2">{tx("Fecha", "Date")}</th>
              <th className="px-3 py-2">{tx("Alcance", "Reach")}</th>
              <th className="px-3 py-2">Engagement</th>
              <th className="px-3 py-2 text-right">{tx("Me gusta", "Likes")}</th>
              <th className="px-3 py-2 text-right">{tx("Comentarios", "Comments")}</th>
              <th className="px-3 py-2 text-right">{tx("Guardados", "Saves")}</th>
              <th className="px-3 py-2 text-right">{tx("Compartidos", "Shares")}</th>
              <th className="w-8 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {pageRows.map((p) => {
              const s = COLOR_STYLES[p.color] || COLOR_STYLES.gris;
              const date = p.timestamp ? new Date(p.timestamp) : null;
              const categoria = categoriaByPostId[p.id];
              const reach = p.insights?.reach;
              const href = p.permalink && p.permalink !== "https://instagram.com" ? p.permalink : null;
              return (
                <tr
                  key={p.id}
                  onClick={() => onSelect?.(p)}
                  className="cursor-pointer border-t border-slate-200 transition hover:bg-slate-50"
                >
                  <td className="max-w-[260px] px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      {p.thumbnailUrl ? (
                        <img src={p.thumbnailUrl} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] text-slate-500">
                          {TIPO_LABEL()[p.mediaProductType] || "Post"}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-800">{p.caption ? p.caption.split("\n")[0].slice(0, 60) : tx("(sin título)", "(untitled)")}</div>
                        {p.caption && <div className="truncate text-xs text-slate-500">{p.caption.replace(/\s+/g, " ").slice(0, 70)}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-slate-600" title={p.reason || ""}>
                      <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${s.dot}`} />
                      {TIPO_LABEL()[p.mediaProductType] || "Post"}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    {categoria ? (
                      <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{categoria}</span>
                    ) : (
                      <span className="text-xs text-slate-600">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-600">
                    {date ? date.toLocaleDateString(locale(), { day: "2-digit", month: "short" }) : "—"}
                    {date && <div className="text-[10px] text-slate-600">{date.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}</div>}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className="w-12 shrink-0 font-semibold text-slate-700">{fmtNumber(reach)}</span>
                      <div className="h-1.5 w-full max-w-[90px] overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-sky-500" style={{ width: `${Math.min(100, ((reach || 0) / maxReach) * 100)}%` }} />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className={`w-12 shrink-0 font-bold ${ENGAGEMENT_TEXT[p.color] || "text-slate-600"}`}>
                        {p.engagementRate != null ? `${p.engagementRate}%` : "—"}
                      </span>
                      <div className="h-1.5 w-full max-w-[90px] overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(100, ((p.engagementRate || 0) / maxER) * 100)}%`, background: ENGAGEMENT_COLOR[p.color] || "#64748b" }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right text-slate-600">{fmtNumber(interactionsOf(p))}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{fmtNumber(commentsOf(p))}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{fmtNumber(p.insights?.saved)}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{fmtNumber(p.insights?.shares)}</td>
                  <td className="px-2 py-3 text-right">
                    {href && (
                      <a href={href} target="_blank" rel="noreferrer" title={tx("Ver en Instagram", "View on Instagram")} onClick={(e) => e.stopPropagation()} className="no-print text-slate-500 hover:text-accent-light">
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
        <span>
          {tx(
            `Mostrando ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, rows.length)} de ${rows.length} publicaciones`,
            `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, rows.length)} of ${rows.length} posts`
          )}
        </span>
        <div className="flex items-center gap-1">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-30">
            {tx("← Anterior", "← Previous")}
          </button>
          {pageNumbers.map((n, i) => (
            <span key={n} className="flex items-center">
              {i > 0 && n - pageNumbers[i - 1] > 1 && <span className="px-1 text-slate-600">…</span>}
              <button
                onClick={() => setPage(n)}
                className={`rounded-lg px-2.5 py-1 font-semibold ${n === page ? "bg-accent text-white" : "border border-slate-300 text-slate-600 hover:bg-slate-100"}`}
              >
                {n}
              </button>
            </span>
          ))}
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-30">
            {tx("Siguiente →", "Next →")}
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          {tx("Por página:", "Per page:")}
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white shadow-sm px-2 py-1 font-semibold text-slate-700">
            {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            <option value={rows.length}>{tx("Todas", "All")}</option>
          </select>
        </div>
      </div>
    </div>
  );
}
