// Ranking "Top hooks por engagement": mini tarjetas numeradas.
import { tx } from "../../lib/i18n.js";
const RANK_BG = ["bg-accent", "bg-sky-500", "bg-emerald-500", "bg-amber-500", "bg-pink-500"];

export default function TopHooksCards({ hooks }) {
  const top = [...hooks].sort((a, b) => b.avgER - a.avgER).slice(0, 5);
  if (!top.length) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <h3 className="mb-3 text-sm font-bold text-slate-900">{tx("Top hooks por engagement", "Top hooks by engagement")}</h3>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {top.map((h, idx) => (
          <div key={h.id} className="rounded-xl border border-slate-200 bg-slate-100 p-3">
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-slate-900 ${RANK_BG[idx]}`}>{idx + 1}</span>
            <div className="mt-2 line-clamp-2 text-xs font-semibold text-slate-700">{h.nombre}</div>
            <div className="mt-2 text-base font-extrabold text-slate-900">
              {h.avgER}% <span className="text-[10px] font-medium text-slate-500">ER</span>
            </div>
            <div className="text-[11px] text-slate-500">{tx(`${h.count} usos`, `${h.count} uses`)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
