// Las 2-3 decisiones que el copiloto necesita antes de escribir. Cada
// pregunta viene con la opción recomendada ya marcada; "Hazlo por mí" le
// deja decidir todo al copiloto.
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { tx } from "../../lib/i18n.js";

export default function GuidedSetup({ setup, active, onSubmit, onAuto }) {
  const questions = setup?.questions || [];
  const [choice, setChoice] = useState(() =>
    Object.fromEntries(questions.map((q) => [q.id, (q.options.find((o) => o.recommended) || q.options[0])?.value]))
  );
  const [idea, setIdea] = useState(setup?.centralIdea || "");

  const submit = () => {
    const lines = questions.map((q) => `${q.label} ${q.options.find((x) => x.value === choice[q.id])?.label || choice[q.id]}`);
    onSubmit(`${lines.join("\n")}${idea.trim() ? `\n${tx("Idea central", "Core idea")}: ${idea.trim()}` : ""}\n${tx("Genera el guion.", "Write the script.")}`);
  };

  return (
    <div className={`rounded-xl border border-slate-200 bg-white px-5 py-4 ${active ? "" : "opacity-60"}`}>
      {setup?.message && <p className="mb-3 text-sm text-slate-600">{setup.message}</p>}
      <div className="space-y-4">
        {questions.map((q) => {
          const rec = q.options.find((o) => o.recommended);
          return (
            <div key={q.id}>
              <p className="text-sm font-extrabold text-slate-900">{q.label}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {q.options.map((o) => {
                  const on = choice[q.id] === o.value;
                  return (
                    <button
                      key={o.value}
                      disabled={!active}
                      onClick={() => setChoice((c) => ({ ...c, [q.id]: o.value }))}
                      title={o.description || ""}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? "border-carbon bg-carbon text-white" : "border-slate-300 text-slate-700 hover:border-slate-400"}`}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
              {rec?.reason && <p className="mt-1.5 text-[11px] text-slate-500"><strong className="text-slate-600">{tx("Recomendado", "Recommended")}: {rec.label}.</strong> {rec.reason}</p>}
            </div>
          );
        })}
        <div>
          <p className="text-sm font-extrabold text-slate-900">{tx("Idea central", "Core idea")}</p>
          <input value={idea} onChange={(e) => setIdea(e.target.value)} disabled={!active} placeholder={tx("En una frase, ¿de qué va?", "In one sentence, what’s it about?")} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-ambar focus:outline-none" />
        </div>
      </div>
      {active && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button onClick={submit} className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon hover:brightness-95"><Sparkles size={14} /> {tx("Generar guion", "Write script")}</button>
          <button onClick={onAuto} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">{tx("Hazlo por mí", "Do it for me")}</button>
        </div>
      )}
    </div>
  );
}
