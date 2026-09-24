// Fila de 5 stat cards del resumen de Categorias (analogas a MetricCard de Resumen,
// version compacta con icono a la derecha en vez de sparkline).
import { Layers, TrendingUp, Target, Trophy, TrendingDown } from "lucide-react";
import { categoryIcon, categoryColor } from "../../lib/categoryVisuals.js";
import { fmtCompactNumber } from "../../lib/categoryStats.js";
import { tx } from "../../lib/i18n.js";

function Card({ label, value, delta, deltaTone, icon: Icon, iconTone, sub }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">{label}</div>
        <div className="mt-1 truncate text-2xl font-extrabold text-slate-900">{value}</div>
        {delta && <div className={`mt-1 text-xs font-semibold ${deltaTone}`}>{delta}</div>}
        {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
      </div>
      {Icon && (
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${iconTone}`}>
          <Icon size={20} />
        </span>
      )}
    </div>
  );
}

export default function CategoryStatCards({ categorias, globalStats, best, worst }) {
  const bestIcon = best ? categoryIcon(best.nombre) : Trophy;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <Card
        label={tx("Categorías analizadas", "Categories analyzed")}
        value={categorias.length}
        icon={Layers}
        iconTone="bg-accent/15 text-accent-light"
      />
      <Card
        label={tx("Engagement promedio", "Avg. engagement")}
        value={`${mean2(categorias.map((c) => c.avgER))}%`}
        delta={
          globalStats.erTrendPp != null
            ? `${globalStats.erTrendPp >= 0 ? "+" : ""}${globalStats.erTrendPp}pp ${tx("reciente", "recent")}`
            : null
        }
        deltaTone={globalStats.erTrendPp >= 0 ? "text-sana" : "text-quemada"}
        icon={TrendingUp}
        iconTone="bg-sana/15 text-sana"
      />
      <Card
        label={tx("Alcance promedio", "Avg. reach")}
        value={fmtCompactNumber(globalStats.avgReach)}
        delta={
          globalStats.reachTrendPct != null
            ? `${globalStats.reachTrendPct >= 0 ? "+" : ""}${globalStats.reachTrendPct}% ${tx("reciente", "recent")}`
            : null
        }
        deltaTone={globalStats.reachTrendPct >= 0 ? "text-sana" : "text-quemada"}
        icon={Target}
        iconTone="bg-sky-500/15 text-sky-600"
      />
      <Card
        label={tx("Mejor categoría", "Best category")}
        value={best?.nombre || "-"}
        sub={best ? `ER ${best.avgER}%` : null}
        icon={bestIcon}
        iconTone={best ? `${categoryColor(best.id).bg} ${categoryColor(best.id).text}` : "bg-slate-100 text-slate-600"}
      />
      <Card
        label={tx("Peor categoría", "Worst category")}
        value={worst?.nombre || "-"}
        sub={worst ? `ER ${worst.avgER}%` : null}
        icon={TrendingDown}
        iconTone="bg-quemada/15 text-quemada"
      />
    </div>
  );
}

function mean2(arr) {
  const v = arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  return v.toFixed(2);
}
