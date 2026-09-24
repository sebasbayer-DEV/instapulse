// Plan de rehabilitacion derivado de los datos reales de la cuenta.
import { tx } from "../lib/i18n.js";
export default function RehabPlan({ plan }) {
  if (!plan?.length) {
    return <p className="text-slate-600">{tx("Sin recomendaciones: tu cuenta va bien.", "No recommendations: your account is doing well.")}</p>;
  }
  return (
    <ol className="space-y-2">
      {plan.map((step, i) => (
        <li key={i} className="flex gap-3 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm print-card">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sana/20 text-sm font-bold text-sana">
            {i + 1}
          </span>
          <span className="text-slate-700">{step}</span>
        </li>
      ))}
    </ol>
  );
}
