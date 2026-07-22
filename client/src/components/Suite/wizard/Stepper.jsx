// Stepper circular reusado por el wizard de creacion de informes.
// steps: string[] (ids, solo se usa la longitud) — currentStep: 1-indexado.
import { Check } from "lucide-react";

export default function Stepper({ steps, currentStep }) {
  return (
    <div className="flex items-center">
      {steps.map((id, i) => {
        const n = i + 1;
        const done = n < currentStep;
        const active = n === currentStep;
        const last = n === steps.length;
        return (
          <div key={id} className={`flex items-center ${last ? "" : "flex-1"}`}>
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                done
                  ? "bg-accent text-white"
                  : active
                    ? "bg-accent text-white ring-4 ring-accent/20"
                    : "border-2 border-slate-300 bg-white text-slate-400"
              }`}
            >
              {done ? <Check size={15} strokeWidth={3} /> : n}
            </div>
            {!last && <div className={`mx-2 h-0.5 flex-1 rounded-full transition ${n < currentStep ? "bg-accent" : "bg-slate-200"}`} />}
          </div>
        );
      })}
    </div>
  );
}
