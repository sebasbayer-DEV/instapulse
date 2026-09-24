// Banner de insight destacado: texto generado a partir del hook con mejor lift real.
import { Sparkles } from "lucide-react";
import { tx } from "../../lib/i18n.js";

export default function HooksInsightBanner({ best, baselineER, onFocusBest }) {
  if (!best || best.lift < 10) return null;
  const factor = (best.avgER / (baselineER || 1)).toFixed(1);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-gradient-to-r from-accent/15 to-accent/5 px-5 py-4 print-card">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent-light">
          <Sparkles size={17} />
        </span>
        <div>
          <div className="text-sm font-bold text-slate-900">{tx("Insight destacado", "Key insight")}</div>
          <p className="text-sm text-slate-600">
            {tx("Los hooks de ", "")}
            <b className="text-slate-900">«{best.nombre}»</b>
            {tx(
              ` generan ${factor}x más engagement que tu promedio general (${baselineER}%).`,
              ` hooks drive ${factor}x more engagement than your overall average (${baselineER}%).`,
            )}
          </p>
        </div>
      </div>
      <button onClick={onFocusBest} className="no-print shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
        {tx("Ver hook en la tabla →", "See hook in table →")}
      </button>
    </div>
  );
}
