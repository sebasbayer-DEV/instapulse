// "Vamos a construirlo juntos": las 2-3 decisiones que el copiloto necesita
// confirmar antes de escribir. Cada pregunta llega con la opción respaldada
// por datos ya marcada; "Hazlo por mí" le deja decidir todo al copiloto.
import { useState } from "react";
import { Flag, Sparkles, Bot, CalendarCheck, Info, Check } from "lucide-react";

export default function GuidedSetup({ setup, active, onSubmit, onAuto }) {
  const questions = setup?.questions || [];
  const [choice, setChoice] = useState(() =>
    Object.fromEntries(questions.map((q) => [q.id, (q.options.find((o) => o.recommended) || q.options[0])?.value]))
  );
  const [idea, setIdea] = useState(setup?.centralIdea || "");

  const submit = () => {
    const lines = questions.map((q) => {
      const o = q.options.find((x) => x.value === choice[q.id]);
      return `${q.label} → ${o?.label || choice[q.id]}`;
    });
    onSubmit(`Estas son mis decisiones:\n${lines.join("\n")}${idea.trim() ? `\nIdea central: ${idea.trim()}` : ""}\nGenera el primer borrador del guion.`);
  };

  const stepNames = [...questions.map((q) => q.id === "objective" ? "Objetivo" : q.id === "format" ? "Formato" : q.id === "tone" ? "Tono" : q.label.replace(/[¿?]/g, "").split(" ").slice(0, 2).join(" ")), "Generar"];

  return (
    <div className="space-y-3">
      {setup?.allowAutomaticChoice && active && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
          <CalendarCheck size={18} className="text-ambar-dark" />
          <p className="min-w-0 flex-1 text-sm text-slate-700">Puedo decidir por ti usando tus datos</p>
          <button onClick={onAuto} className="flex items-center gap-2 rounded-lg bg-ambar px-3.5 py-2 text-xs font-extrabold text-carbon hover:brightness-95"><Sparkles size={14} /> Usar recomendaciones automáticas</button>
        </div>
      )}

      <div className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${active ? "" : "opacity-70"}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <p className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Flag size={17} className="text-ambar-dark" /> Vamos a construirlo juntos</p>
          <ol className="hidden items-center gap-2 text-xs font-semibold text-slate-500 lg:flex">
            {stepNames.map((n, i) => (
              <li key={n + i} className="flex items-center gap-2">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${i === 0 ? "bg-ambar text-carbon" : "bg-slate-100 text-slate-600"}`}>{i + 1}</span>
                <span className={i === 0 ? "text-slate-900" : ""}>{n}</span>
                {i < stepNames.length - 1 && <span className="h-px w-6 bg-slate-200" />}
              </li>
            ))}
          </ol>
        </div>
        {setup?.message && <p className="mt-3 text-sm text-slate-600">{setup.message}</p>}

        <div className="mt-3 space-y-4">
          {questions.map((q, qi) => {
            const rec = q.options.find((o) => o.recommended);
            return (
              <div key={q.id}>
                <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-slate-900">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ambar/20 text-[11px] font-extrabold text-ambar-dark">{qi + 1}</span>
                  {q.label}
                  {rec && <span className="flex items-center gap-1 rounded-full bg-sana/10 px-2 py-0.5 text-[10px] font-bold text-sana"><Sparkles size={10} /> Recomendado para tu cuenta</span>}
                </p>
                <div className={`mt-2 grid gap-2 ${q.options.length >= 4 ? "sm:grid-cols-4" : q.options.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                  {q.options.map((o) => {
                    const on = choice[q.id] === o.value;
                    return (
                      <button
                        key={o.value}
                        disabled={!active}
                        onClick={() => setChoice((c) => ({ ...c, [q.id]: o.value }))}
                        className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${on ? "border-ambar bg-ambar/10 ring-1 ring-ambar" : "border-slate-200 hover:border-slate-300"}`}
                      >
                        <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-ambar-dark" : "border-slate-300"}`}>{on && <span className="h-2 w-2 rounded-full bg-ambar-dark" />}</span>
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-900">{o.label}{o.recommended && <span className="rounded bg-sana/10 px-1.5 text-[10px] font-bold text-sana">Recomendado</span>}</span>
                          {o.description && <span className="mt-0.5 block text-xs leading-snug text-slate-500">{o.description}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {rec?.reason && <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500"><Info size={12} /> {rec.reason}</p>}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-bold text-slate-800">Idea central</span>
            <input value={idea} onChange={(e) => setIdea(e.target.value)} disabled={!active} placeholder="En una frase, ¿de qué va el video?" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-ambar focus:outline-none" />
          </div>
          <p className="text-[11px] text-slate-500">Puedes cambiar cualquier decisión ahora o después.</p>
        </div>

        {active ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button onClick={submit} className="flex items-center gap-2 rounded-xl bg-ambar px-5 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95"><Sparkles size={15} /> Generar primer borrador</button>
            <button onClick={onAuto} className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"><Bot size={15} /> Hazlo por mí</button>
            <span className="ml-auto text-[11px] text-slate-500">Siempre podrás editar el guion por partes.</span>
          </div>
        ) : (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><Check size={13} className="text-sana" /> Decisiones enviadas</p>
        )}
      </div>
    </div>
  );
}
