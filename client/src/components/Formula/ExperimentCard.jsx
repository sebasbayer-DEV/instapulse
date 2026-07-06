// Tarjeta de experimento A/B (comparacion real de dos grupos de tus posts).
// OJO: no simulamos "dias restantes" ni "progreso" porque no hay un experimento
// corriendo de verdad; son comparaciones retrospectivas sobre tu historial.
import { FlaskConical } from "lucide-react";

function OptionBar({ option, isWinner, max }) {
  const width = max > 0 ? Math.max(6, (option.avgER / max) * 100) : 0;
  return (
    <div className={`rounded-xl border p-3 ${isWinner ? "border-sana/40 bg-sana/10" : "border-slate-200 bg-slate-100"}`}>
      <div className={`text-lg font-extrabold ${isWinner ? "text-sana" : "text-slate-600"}`}>{option.avgER}%</div>
      <div className="text-[11px] text-slate-500">
        {option.label} ({option.count})
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${isWinner ? "bg-sana" : "bg-slate-600"}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export default function ExperimentCard({ test }) {
  const max = Math.max(test.optionA.avgER, test.optionB.avgER, 0.01);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-light">
            <FlaskConical size={15} />
          </span>
          <span className="text-sm font-bold text-slate-900">{test.test}</span>
        </div>
        <span className="rounded-full bg-sana/15 px-2 py-0.5 text-[11px] font-bold text-sana">+{test.lift}%</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <OptionBar option={test.optionA} isWinner={test.ganador === "A"} max={max} />
        <OptionBar option={test.optionB} isWinner={test.ganador === "B"} max={max} />
      </div>
      <p className="mt-3 text-xs text-sky-600">🧪 {test.recomendacion}</p>
    </div>
  );
}
