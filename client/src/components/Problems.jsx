// Problemas detectados con SOLUCIONES accionables (expandibles).
import { useState } from "react";
import { tx } from "../lib/i18n.js";

function sevStyle(sev) {
  if (sev >= 67) return { chip: "bg-quemada/15 text-quemada", border: "border-quemada/40" };
  if (sev >= 40) return { chip: "bg-alerta/15 text-alerta", border: "border-alerta/40" };
  return { chip: "bg-sana/15 text-sana", border: "border-sana/40" };
}

function ProblemCard({ problem, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const s = sevStyle(problem.severity);
  const sol = problem.solution;

  return (
    <li className={`rounded-xl border ${s.border} bg-white shadow-sm print-card`}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="font-semibold text-slate-800">{sol?.what || problem.text}</span>
        <span className="flex shrink-0 items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${s.chip}`}>{tx("gravedad", "severity")} {problem.severity}</span>
          <span className="text-slate-500 no-print">{open ? "−" : "+"}</span>
        </span>
      </button>

      {open && sol && (
        <div className="space-y-3 px-4 pb-4 text-sm">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx("Por qué ocurre", "Why it happens")}</div>
            <p className="text-slate-600">{sol.why}</p>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx("Qué hacer", "What to do")}</div>
            <ul className="mt-1 space-y-1.5">
              {sol.actions.map((a, i) => (
                <li key={i} className="flex gap-2 text-slate-700">
                  <span className="text-sana">✓</span>
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <span className="rounded-lg bg-sky-500/10 px-2.5 py-1 text-xs text-sky-600">
              📈 {tx("Impacto", "Impact")}: {sol.impact}
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600">⏱️ {sol.time}</span>
          </div>
        </div>
      )}
    </li>
  );
}

export default function Problems({ problems }) {
  if (!problems?.length) {
    return <p className="text-slate-600">{tx("No se detectaron problemas graves.", "No serious issues detected.")} 🎉</p>;
  }
  return (
    <ol className="space-y-3">
      {problems.map((p, i) => (
        <ProblemCard key={i} problem={p} defaultOpen={i === 0} />
      ))}
    </ol>
  );
}
