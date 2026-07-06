// Ecuacion visual de la formula ganadora: hook + contenido + formato + hora = engagement.
// Todo derivado de datos reales: winningFormula (receta deterministica sobre tu
// top 25% de posts) + el mejor hook/categoria segun la categorizacion con IA.
import { HelpCircle, FileText, Clapperboard, Clock, Trophy } from "lucide-react";

function confidence(topCount) {
  if (topCount >= 8) return { label: "Confianza alta", tone: "bg-sana/15 text-sana" };
  if (topCount >= 4) return { label: "Confianza media", tone: "bg-alerta/15 text-alerta" };
  return { label: "Confianza baja", tone: "bg-quemada/15 text-quemada" };
}

function Piece({ icon: Icon, label, value, tone }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <span className={`flex h-14 w-14 items-center justify-center rounded-full ${tone}`}>
        <Icon size={22} />
      </span>
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
        <div className="max-w-[9rem] text-sm font-bold text-slate-900">{value}</div>
      </div>
    </div>
  );
}

export default function WinningFormulaCard({ winningFormula, bestHook, bestCategoria }) {
  if (!winningFormula || !winningFormula.ok) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 text-sm text-slate-600 print-card">
        {winningFormula?.reason || "Aún no hay suficientes publicaciones para hallar tu fórmula ganadora."}
      </div>
    );
  }

  const r = winningFormula.receta;
  const conf = confidence(winningFormula.topCount);
  const horaLabel = r.dia ? `${r.dia}${r.hora ? ` · ${r.hora}` : ""}` : "Sin patrón claro";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 print-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fórmula ganadora</div>
          <p className="text-xs text-slate-500">Basado en tus {winningFormula.topCount} mejores publicaciones.</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${conf.tone}`}>{conf.label}</span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Piece icon={HelpCircle} label="Hook" value={bestHook?.nombre || "—"} tone="bg-violet-500/15 text-violet-600" />
        <span className="text-xl font-bold text-slate-600">+</span>
        <Piece icon={FileText} label="Contenido" value={bestCategoria?.nombre || "—"} tone="bg-sky-500/15 text-sky-600" />
        <span className="text-xl font-bold text-slate-600">+</span>
        <Piece icon={Clapperboard} label="Formato" value={r.formato} tone="bg-emerald-500/15 text-emerald-600" />
        <span className="text-xl font-bold text-slate-600">+</span>
        <Piece icon={Clock} label="Hora" value={horaLabel} tone="bg-amber-500/15 text-amber-600" />
        <span className="text-xl font-bold text-slate-600">=</span>
        <Piece icon={Trophy} label="Máximo engagement" value={`+${winningFormula.lift}%`} tone="bg-accent/20 text-accent-light" />
      </div>

      <p className="mt-4 text-center text-xs text-slate-500">
        ER {winningFormula.topER}% en tus mejores posts vs. {winningFormula.baselineER}% de tu promedio general.
      </p>

      <ol className="mt-4 space-y-1 border-t border-slate-200 pt-4 text-sm text-slate-600">
        {winningFormula.template.map((t, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-sana">{i + 1}.</span> {t}
          </li>
        ))}
      </ol>
    </div>
  );
}
